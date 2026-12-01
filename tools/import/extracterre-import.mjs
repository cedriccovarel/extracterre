#!/usr/bin/env node
// ExtracTerre — import massif et suivi incrémental des documents d'opérations (lecture seule sur les dossiers).
// Aide : node extracterre-import.mjs --aide
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import {fileURLToPath} from 'url';
import {parseContractList,matchContracts,rankVersions,classifyImportFile,documentKey,fileExtension,cctpLotDecision,rereadForTabs,inScope,REREAD_TABS} from '../../js/import-rules.js';
import {listOperationFolders,ignoredDirLabel} from './lib/scan.mjs';
import {guardedScan} from './lib/scan-guard.mjs';
import {restartBox} from './lib/box.mjs';
import {Registry,SupabaseStore,openKeys} from './lib/registry.mjs';
import {sha256File} from './lib/crypto.mjs';
import {withRetry} from './lib/retry.mjs';
import {writeCsv,Progress,stamp} from './lib/report.mjs';

const HERE=path.dirname(fileURLToPath(import.meta.url));
const AIDE=`
ExtracTerre — import massif (lecture seule sur vos dossiers)

  node extracterre-import.mjs [options]

Sélection
  --contrats <fichier>     TXT (un numéro par ligne) ou CSV ; sans cette option : tout le dossier racine
  --colonne <nom|n°>       colonne du CSV qui contient les numéros (défaut : 1re)
  --operation <numéro>     un seul contrat (tests)
  --all-subfolders         ne pas filtrer les sous-dossiers (tous les fichiers lisibles)

Modes
  --check-only             rapport de correspondance seulement (dossiers, sous-dossiers), puis arrêt
  --dry-run                sélection + classement + versions, sans extraction ni écriture du registre
  --sans-contenu           (dry-run) ne pas lire la 1re page des PDF (plus rapide, classement par dossier et nom)
  (aucun)                  traitement réel : extraction des nouveaux fichiers / fichiers modifiés, reprise automatique

Options
  --with-ai                IA locale (Ollama) sur les documents incomplets ; propositions à valider dans l'appli
  --max-ia <n>             plafond d'appels IA (défaut : configuration)
  --parallelisme <n>       documents lus en même temps (défaut : configuration)
  --sans-ocr               ne pas faire l'OCR des PDF scannés (plus rapide)
  --lots-cctp <a,b,c>      lots de CCTP à lire (les autres lots ne sont pas lus) ; vide = tous
  --sans-ocr-contrats <a,b> pas d'OCR pour ces contrats (posé par le service après un plantage)
  --exclure <a,b>          contrats mis de côté (plantages répétés, posé par le service)
  --reextraire             relire même les fichiers déjà connus (après une mise à jour des parseurs)
  --reextraire-depuis <date ISO>  avec --reextraire : fichiers déjà ré-extraits depuis cette date repris tels quels (reprise)
  --relire-onglets <a,b>   relire seulement les documents déjà connus liés à ces onglets (generic, thermal, carbon,
                           envelope, economics, searches) ; les autres gardent leur extraction
  --lots-recherches <a,b>  lots de CCTP des grilles de Recherches (onglet searches)
  --lots-enveloppe <a,b>   lots de CCTP d'enveloppe (onglet envelope)
  --local                  ne pas utiliser Supabase (registre local seulement)
  --racine <dossier>       dossier racine (défaut : configuration)
  --dossier-travail <dos.> rapports, résultats et registre local (défaut : ~/ExtracTerre-import)
  --config <fichier>       autre fichier de configuration
  --statut <fichier>       avancement en JSON (utilisé par le service et l'appli)
`;

function parseArgs(argv){
  const a={}; const flags=new Set(['check-only','dry-run','all-subfolders','with-ai','reextraire','local','sans-contenu','sans-ocr','aide','help']);
  for(let i=0;i<argv.length;i++){
    const k=argv[i].replace(/^--/,'');
    if(!argv[i].startsWith('--')) throw new Error(`Argument inattendu : ${argv[i]}`);
    if(flags.has(k)) a[k]=true; else { const v=argv[++i]; if(v==null) throw new Error(`Valeur manquante pour --${k}`); a[k]=v; }
  }
  return a;
}
const home=p=>String(p||'').replace(/^~(?=\/|$)/,os.homedir());
function loadEnv(file){
  const env={}; if(!fs.existsSync(file)) return env;
  for(const line of fs.readFileSync(file,'utf8').split(/\r?\n/)){ const m=line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if(m) env[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2'); }
  return env;
}
async function askHidden(question){
  if(!process.stdin.isTTY) throw new Error('Phrase secrète introuvable : enregistrez-la dans le Trousseau (voir README, « Service automatique ») ou lancez le script dans Terminal.');
  process.stdout.write(question);
  return new Promise(resolve=>{
    const stdin=process.stdin; let s=''; stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const on=ch=>{
      if(ch==='\r'||ch==='\n'||ch==='\u0004'){ stdin.setRawMode(false); stdin.pause(); stdin.off('data',on); process.stdout.write('\n'); resolve(s); }
      else if(ch==='\u0003'){ process.stdout.write('\n'); process.exit(130); }
      else if(ch==='\u007f'){ s=s.slice(0,-1); }
      else s+=ch;
    };
    stdin.on('data',on);
  });
}
async function pool(items,n,fn){
  const out=new Array(items.length); let i=0;
  await Promise.all(Array.from({length:Math.max(1,Math.min(n,items.length))},async()=>{ while(i<items.length){ const k=i++; out[k]=await fn(items[k],k); } }));
  return out;
}
// --statut <fichier> : avancement lisible par l'appli (bouton « Coller une liste de contrats »).
let STATUS_FILE=null; const STATUS={etat:'en cours',etape:'démarrage',debut:new Date().toISOString()};
function status(patch={}){ Object.assign(STATUS,patch,{majA:new Date().toISOString()}); if(!STATUS_FILE) return; try{ const tmp=`${STATUS_FILE}.tmp`; fs.writeFileSync(tmp,JSON.stringify(STATUS,null,1)); fs.renameSync(tmp,STATUS_FILE); }catch{} }
// Phrase secrète : .env, sinon Trousseau macOS (service « extracterre-import », compte « registre »), sinon saisie masquée.
async function keychainPassphrase(){
  if(process.platform!=='darwin') return '';
  const {execFileSync}=await import('child_process');
  try{ return execFileSync('/usr/bin/security',['find-generic-password','-s','extracterre-import','-a','registre','-w'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim(); }catch{ return ''; }
}
const FAMILY_LABEL=cfg=>Object.fromEntries((cfg.families||[]).map(f=>[f.id,f.label]));

async function main(){
  const args=parseArgs(process.argv.slice(2));
  if(args.statut) STATUS_FILE=path.resolve(home(args.statut));
  if(STATUS_FILE){ try{ const prev=JSON.parse(fs.readFileSync(STATUS_FILE,'utf8')); for(const k of ['tentatives','plantages','sansOcr','exclus','debutDemande','deblocages','dernierDeblocage']) if(prev?.[k]!=null) STATUS[k]=prev[k]; }catch{} }
  if(args.aide||args.help){ console.log(AIDE); return; }
  const cfgPath=path.resolve(args.config||path.join(HERE,'import.config.json'));
  const cfg=JSON.parse(fs.readFileSync(cfgPath,'utf8'));
  const root=home(args.racine||cfg.racine);
  const workDir=home(args['dossier-travail']||cfg.dossierTravail||'~/ExtracTerre-import');
  const parallel=Number(args.parallelisme||cfg.parallelisme||3);
  const cctpLots=String(args['lots-cctp']||'').split(',').map(x=>x.trim()).filter(Boolean);
  // v3.0.6 — relecture ciblée par onglet (dossiers déjà analysés).
  const rrList=k=>String(args[k]||'').split(',').map(x=>x.trim()).filter(Boolean);
  const rereadTabs=rrList('relire-onglets').filter(t=>REREAD_TABS[t]), rereadLots={searchLots:rrList('lots-recherches'),envelopeLots:rrList('lots-enveloppe')};
  // v3.6.0 — analyse limitée à certains onglets (demande « Analyser seulement ») : les autres documents ne sont pas lus
  // (registre inchangé pour eux) ; l'opération n'est pas marquée complète, une analyse complète ultérieure la relira.
  const scopeTabs=rrList('onglets').filter(t=>REREAD_TABS[t]);
  if(scopeTabs.length) console.log(`  analyse limitée à : ${scopeTabs.map(t=>REREAD_TABS[t]).join(', ')}`);
  if(rereadTabs.length) console.log(`  relecture ciblée : ${rereadTabs.map(t=>REREAD_TABS[t]).join(', ')}`);
  const mode=args['check-only']?'check-only':args['dry-run']?'dry-run':'traitement';
  const runDir=path.join(workDir,'rapports',`${stamp()}_${mode}`);
  if(!fs.existsSync(root)) throw new Error(`Dossier racine introuvable : ${root}`);
  console.log(`ExtracTerre — import massif · mode ${mode}\n  racine : ${root}\n  dossier de travail : ${workDir}`);

  // 1. Contrats demandés
  let wanted=null, listInfo=null;
  if(args.operation){ const k=parseContractList(String(args.operation),{width:cfg.contractWidth}); if(!k.keys.length) throw new Error(`Numéro de contrat illisible : ${args.operation}`); wanted=k.keys; }
  else if(args.contrats){
    listInfo=parseContractList(fs.readFileSync(home(args.contrats),'utf8'),{column:args.colonne??null,width:cfg.contractWidth});
    wanted=listInfo.keys;
    console.log(`  contrats demandés : ${wanted.length}${listInfo.invalid.length?` · ${listInfo.invalid.length} ligne(s) illisible(s)`:''}${listInfo.duplicates.length?` · ${listInfo.duplicates.length} doublon(s)`:''}`);
  }

  // 2. Correspondance contrats ↔ dossiers (un seul listage de la racine ; les autres dossiers ne sont pas ouverts)
  // v2.31.2 — « Lecture de Box » : avancement écrit aussi pendant le parcours des dossiers (barre et temps restant dans l'appli).
  status({etape:'lecture',lecture:{fait:0,total:0,courant:'liste des dossiers de la racine Box'}});
  const folders=await listOperationFolders(root,cfg.racinesSupplementaires||[]);
  const match=matchContracts(folders,wanted,cfg);
  console.log(`  dossiers dans la racine : ${folders.length} · trouvés : ${match.found.length} · sans dossier : ${match.missing.length} · plusieurs dossiers (à vérifier) : ${match.multiple.length}${match.onlyCancelled.length?` · seulement annulés : ${match.onlyCancelled.length}`:''}`);

  let stopping=false;
  // 3. Parcours des dossiers d'opération (noms et tailles seulement).
  // v3.3.0 — chaque dossier est parcouru dans un processus à part (lib/scan-guard.mjs) : un dossier que Box ne liste plus
  // (aucun signe de vie pendant boxSilenceSecondes) est arrêté et relégué en fin de parcours au lieu de bloquer toute l'analyse.
  // L'analyse des documents démarre dès qu'une opération est parcourue (file d'attente), sans attendre la fin de la lecture de Box.
  // Parcours déjà faits gardés dans <demande>.parcours.json : une reprise (relance, déblocage) ne relit pas Box pour eux.
  const scans=new Map();
  const uniqueFolders=[...new Set(match.found.map(f=>f.folder))];
  const opsByFolder=new Map(); for(const f of match.found){ if(!opsByFolder.has(f.folder)) opsByFolder.set(f.folder,[]); opsByFolder.get(f.folder).push(f); }
  const silence=Number(cfg.boxSilenceSecondes??120)*1000, silenceEnd=Number(cfg.boxSilenceFinSecondes??300)*1000;
  const cacheFile=STATUS_FILE?STATUS_FILE.replace(/\.statut\.json$/,'')+'.parcours.json':null, cacheMaxMs=Number(cfg.parcoursCacheHeures??12)*3600000;
  const cache=(()=>{ try{ const o=JSON.parse(fs.readFileSync(cacheFile,'utf8')); return new Map(Object.entries(o.dossiers||{}).filter(([,v])=>Date.now()-Date.parse(v.at)<cacheMaxMs)); }catch{ return new Map(); } })();
  let cacheDirty=0, cacheSavedAt=0;
  const saveCache=(force=false)=>{ if(!cacheFile||!cacheDirty||(!force&&Date.now()-cacheSavedAt<60000)) return; cacheSavedAt=Date.now(); cacheDirty=0;
    try{ const tmp=`${cacheFile}.tmp`; fs.writeFileSync(tmp,JSON.stringify({format:'extracterre-parcours',dossiers:Object.fromEntries(cache)})); fs.renameSync(tmp,cacheFile); }catch(err){ console.warn(`  ⚠ parcours non enregistré : ${err?.message||err}`); } };
  if(cache.size) console.log(`  parcours repris de la session précédente : ${[...cache.keys()].filter(k=>opsByFolder.has(k)).length} dossier(s)`);
  async function scanFolder(name,silenceMs){
    const c=cache.get(name); if(c){ scans.set(name,c.scan); return true; }
    const r=await guardedScan(path.join(root,name),cfgPath,{allSubfolders:!!args['all-subfolders'],silenceMs});
    if(r.ok){ scans.set(name,r.scan); cache.set(name,{at:new Date().toISOString(),scan:r.scan}); cacheDirty++; saveCache(); return true; }
    console.log(`  ⏭ ${name} : ${r.error} — relégué en fin de parcours`); return false;
  }
  const lecture={fait:0,total:uniqueFolders.length,differes:0,courant:''};
  status({etape:mode==='check-only'?'lecture':'extraction',pipeline:true,parOp:{},debutLecture:new Date().toISOString(),lecture:{...lecture},
    correspondance:{demandes:wanted?.length??null,trouves:match.found.length,sansDossier:match.missing,plusieursDossiers:match.multiple.map(m=>m.contract),annules:match.onlyCancelled.map(m=>m.contract),illisibles:(listInfo?.invalid||[]).map(x=>x.value)}});
  const ready=[]; let wake=null, scanDone=false, idleWake=null, consumerIdle=false; const deferred=[];
  const push=name=>{ ready.push(name); const w=wake; wake=null; w?.(); };
  const pr=new Progress(uniqueFolders.length,'Parcours');
  // Producteur : parcours (4 à la fois), puis dossiers relégués une fois tout le reste analysé (Box relancé avant si option).
  const producer=(async()=>{
    let lastStatus=0;
    // v3.4.3 — 2 parcours à la fois (parallelismeParcours) : à 4, Box saturait (dossiers relégués, analyse des documents ralentie).
    await pool(uniqueFolders,Number(cfg.parallelismeParcours??2),async name=>{ if(stopping) return;
      lecture.courant=name; const ok=await scanFolder(name,silence); pr.tick(name);
      if(ok){ lecture.fait++; push(name); } else { deferred.push(name); lecture.differes=deferred.length; for(const f of opsByFolder.get(name)) STATUS.parOp[f.contract]={r:'differe'}; }
      if(Date.now()-lastStatus>1500){ lastStatus=Date.now(); status({lecture:{...lecture}}); } });
    pr.end(); status({lecture:{...lecture}});
    if(deferred.length&&!stopping){
      if(mode!=='check-only'){ await new Promise(r=>{ if(!ready.length&&consumerIdle) return r(); idleWake=r; }); }
      console.log(`\nDossiers relégués (Box ne répondait pas) : ${deferred.length} — nouvel essai${cfg.relancerBoxSiBloque!==false?' après relance de Box':''}.`);
      if(cfg.relancerBoxSiBloque!==false){ status({lecture:{...lecture,courant:'relance de Box Drive'}}); await restartBox(); }
      const again=deferred.splice(0);
      for(const name of again){ if(stopping) break; lecture.courant=name; status({lecture:{...lecture}});
        if(await scanFolder(name,silenceEnd)){ lecture.fait++; for(const f of opsByFolder.get(name)) if(STATUS.parOp) delete STATUS.parOp[f.contract]; push(name); }
        else { deferred.push(name); for(const f of opsByFolder.get(name)) if(STATUS.parOp) STATUS.parOp[f.contract]={r:'bloque'}; }
        lecture.differes=deferred.length; status({lecture:{...lecture}}); }
    }
    saveCache(true); scanDone=true; lecture.courant=''; status({lecture:{...lecture}}); const w=wake; wake=null; w?.();
  })();
  async function* readyFolders(){
    for(;;){
      if(ready.length){ consumerIdle=false; yield ready.shift(); continue; }
      if(scanDone||stopping) return;
      consumerIdle=true; const iw=idleWake; idleWake=null; iw?.();
      await new Promise(r=>{ wake=r; });
    }
  }
  function writeCorrespondance(){
  const famLabel=FAMILY_LABEL(cfg);
    const corr=[], ignored=new Map(), noFamily=[];
    for(const f of match.found){
      const s=scans.get(f.folder);
      if(!s){ corr.push([f.contract,'dossier Box bloqué (non lu, non traité)',f.folder,f.sharedWith.join(' + '),'',0,0,'Box n’a pas répondu, même en fin de parcours : relancer l’analyse plus tard','dossier bloqué']); continue; }
      const fams=s.retained.map(r=>`${r.relDir} → ${famLabel[r.family]||r.family}${r.container?' (fichiers directs)':''}`);
      const kept=s.files.filter(x=>!x.ignoreReason).length;
      if(!s.retained.length&&!args['all-subfolders']) noFamily.push(f.contract);
      corr.push([f.contract,'trouvé',f.folder,f.sharedWith.join(' + '),fams.join(' | '),kept,s.files.length-kept,!s.retained.length&&!args['all-subfolders']?'aucun sous-dossier de famille':'',s.errors.length?`${s.errors.length} dossier(s) illisible(s)`:'']);
      for(const n of s.ignoredDirs){ const k=ignoredDirLabel(n); const e=ignored.get(k)||{n:0,ops:new Set(),example:n}; e.n++; e.ops.add(f.contract); ignored.set(k,e); }
    }
    for(const m of match.multiple) corr.push([m.contract,'plusieurs dossiers — à vérifier (non traité)',m.folders.join(' | '),'','',0,0,'','']);
    for(const k of match.missing) corr.push([k,'aucun dossier','','','',0,0,'','']);
    for(const m of match.onlyCancelled) corr.push([m.contract,'seulement un dossier « Annulé » (non traité)',m.folders.join(' | '),'','',0,0,'','']);
    for(const x of listInfo?.invalid||[]) corr.push([x.value,`ligne ${x.line} du fichier de contrats illisible`,'','','',0,0,'','']);
    writeCsv(path.join(runDir,'correspondance.csv'),['contrat','statut','dossier','dossier commun avec','sous-dossiers retenus (famille)','fichiers lisibles','fichiers ignorés','alerte','erreurs'],corr);
    const ign=[...ignored].sort((a,b)=>b[1].n-a[1].n);
    writeCsv(path.join(runDir,'sous-dossiers-ignores.csv'),['nom (normalisé)','exemple de nom','occurrences','opérations'],ign.map(([k,e])=>[k,e.example,e.n,e.ops.size]));
    console.log(`\nCorrespondance\n  contrats sans sous-dossier de famille : ${noFamily.length}${noFamily.length?` (${noFamily.slice(0,10).join(', ')}${noFamily.length>10?'…':''})`:''}`);
    if(match.multiple.length) console.log(`  plusieurs dossiers : ${match.multiple.slice(0,10).map(m=>m.contract).join(', ')}`);
    if(match.missing.length) console.log(`  sans dossier : ${match.missing.slice(0,15).join(', ')}${match.missing.length>15?'…':''}`);
    { const bad=match.found.filter(f=>scans.get(f.folder)?.errors.length); if(bad.length) console.log(`  ATTENTION : ${bad.length} opération(s) avec des dossiers illisibles (Box) — fichiers non lus, relancer l'analyse : ${bad.slice(0,10).map(f=>f.contract).join(', ')}${bad.length>10?'…':''}`); }
    console.log(`  sous-dossiers ignorés les plus fréquents : ${ign.slice(0,12).map(([k,e])=>`${k} (${e.n})`).join(' · ')||'aucun'}`);
    console.log(`  rapports : ${runDir}`);
    status({correspondance:{demandes:wanted?.length??null,trouves:match.found.length,sansDossier:match.missing,plusieursDossiers:match.multiple.map(m=>m.contract),annules:match.onlyCancelled.map(m=>m.contract),illisibles:(listInfo?.invalid||[]).map(x=>x.value),sansSousDossier:noFamily,bloques:match.found.filter(f=>!scans.get(f.folder)).map(f=>f.contract)},rapports:runDir});
  }
  if(mode==='check-only'){ for await (const _ of readyFolders()){} await producer; writeCorrespondance(); status({etat:'terminé',etape:'terminé'}); return; }

  // 4. Registre, décisions, phrase secrète
  const env={...loadEnv(path.join(HERE,'.env')),...process.env};
  let store=null,keys=null;
  const useSupabase=!args.local&&mode==='traitement'&&env.SUPABASE_URL&&env.SUPABASE_SERVICE_ROLE_KEY;
  if(useSupabase){
    store=new SupabaseStore({url:env.SUPABASE_URL,serviceKey:env.SUPABASE_SERVICE_ROLE_KEY});
    const pass=env.EXTRACTERRE_PASSPHRASE||await keychainPassphrase()||await askHidden('Phrase secrète du registre (non affichée) : ');
    const k=await openKeys(store,pass); keys=k.keys;
    console.log(k.created?'  registre Supabase créé (chiffré avec votre phrase secrète — conservez-la : elle n’est enregistrée nulle part).':'  registre Supabase ouvert (chiffré).');
  } else if(mode==='traitement') console.log('  Supabase non configuré (ou --local) : registre local seulement.');
  const reg=await new Registry({workDir,store,keys}).load();
  const decisionsFile=path.join(workDir,'decisions.json');
  const decisions=fs.existsSync(decisionsFile)?(JSON.parse(fs.readFileSync(decisionsFile,'utf8')).files||{}):{};

  let extract=null;
  const needsContent=mode==='traitement'||!args['sans-contenu'];
  if(needsContent) extract=await import('./lib/extract.mjs');
  const {classifyDocument}=await import('../../js/classifier.js');
  const {APP_VERSION}=await import('../../js/config.js');

  // v2.25.0 — OCR des scans (même moteur que l'appli).
  let ocrOn=false;
  if(mode==='traitement'&&cfg.ocr!==false&&!args['sans-ocr']){ ocrOn=!!extract?.enableOcr?.(cfg.parallelismeOcr??2); console.log(ocrOn?'  OCR des PDF scannés : activé':'  OCR indisponible (bibliothèques absentes : npm install).'); }
  const listArg=k=>new Set(String(args[k]||'').split(',').map(x=>x.trim()).filter(Boolean));
  const noOcr=listArg('sans-ocr-contrats'), excluded=listArg('exclure');
  if(noOcr.size) console.log(`  Sans OCR après plantage : ${[...noOcr].join(', ')}`);
  if(excluded.size) console.log(`  Mis de côté après plantages répétés : ${[...excluded].join(', ')}`);
  process.on('SIGINT',()=>{ if(stopping) process.exit(130); stopping=true; console.log('\nArrêt demandé : fin du document en cours, registre enregistré, puis arrêt (relancer reprendra ici).'); });

  const totals={ops:0,opsSkipped:0,files:0,extracted:0,reused:0,ignored:0,review:0,errors:0,missing:0,ai:0,aiProposals:0,outOfScope:0,rseeXml:0,rseeZip:0};
  const inventory=[], finalRows=[];
  const aiMax=Number(args['max-ia']??cfg.ia?.maxAppels??30);
  const ops=match.found;
  const prOps=new Progress(ops.length,mode==='dry-run'?'Simulation':'Opérations');
  // v2.31.0 — suivi visuel : début de l'extraction (temps restant) et résultat de chaque opération (cases colorées dans l'appli).
  status({etape:'extraction',operations:{fait:0,total:ops.length,courante:''},contrats:ops.map(o=>o.contract),debutExtraction:new Date().toISOString(),parOp:{...(STATUS.parOp||{})}});

  const processOp=async op=>{
    if(stopping) return;
    const s=scans.get(op.folder); const contract=op.contract;
    const fp=crypto.createHash('sha256').update(JSON.stringify([APP_VERSION,cctpLots,...(cfg.ignoreNamePatterns?.length?[cfg.ignoreNamePatterns]:[]),s.files.map(f=>[f.relPath,f.size,f.mtimeMs]).sort(),Object.entries(decisions).filter(([k])=>k.startsWith(`${contract}|`)).sort()])).digest('hex');
    const prev=reg.operation(contract);
    // v2.39.1 — plantages répétés sur une opération : le service la relance sans OCR, puis la met de côté.
    if(excluded.has(contract)){ STATUS.parOp[contract]={r:'erreurs',exclu:true}; status({operations:{fait:STATUS.operations.fait+1,total:ops.length,courante:''}}); finalRows.push([contract,op.folder,'mis de côté (plantages répétés)',0,0,0,0,0,0,0]); prOps.tick(`${contract} mis de côté`); return; }
    const ocrOp=ocrOn&&!noOcr.has(contract);
    if(mode==='traitement'&&!args.reextraire&&!rereadTabs.length&&prev?.status==='complet'&&prev.fingerprint===fp&&!(prev.counts?.errors)&&(prev.families||[]).length){ totals.opsSkipped++; prOps.tick(`${contract} inchangé`); STATUS.parOp[contract]={r:'inchangé'}; status({operations:{fait:STATUS.operations.fait+1,total:ops.length,courante:contract}}); { const fl=reg.filesOf(contract).filter(x=>!x.missing), nx=fl.filter(x=>x.isCurrent&&x.ext==='xml'&&/RSEE/.test(x.importType||x.docType||'')).length, nz=fl.filter(x=>x.ext==='zip'&&/RSEE XML dans l’archive/.test(x.reason||'')).length; finalRows.push([contract,op.folder,'inchangé (sauté)',0,0,0,0,0,0,0,0,0,nx,nz,nx+nz>0?'oui':'non']); } return; }
    totals.ops++;
    status({operations:{fait:STATUS.operations.fait,total:ops.length,courante:`${contract} · ${op.folder}`,contratCourant:contract,debutOp:new Date().toISOString()}});
    const c={files:0,extracted:0,reused:0,ignored:0,review:0,errors:0,missing:0,ai:0,outOfScope:0,rseeXml:0,rseeZip:0};
    // v2.29.0 — lots de CCTP hors thèmes des Recherches : non lus (liste transmise par l'appli, option --lots-cctp).
    if(cctpLots.length) for(const f of s.files){ if(f.family!=='cctp'||f.ignoreReason) continue; const d=cctpLotDecision(f.name,cctpLots); if(!d.read) f.ignoreReason=d.reason; }
    const kept=s.files.filter(f=>!f.ignoreReason);
    const ranks=rankVersions(kept.map(f=>({id:f.relPath,family:f.family,relDir:f.relDir,name:f.name,mtimeMs:f.mtimeMs})),cfg);
    // Choix de version imposé dans l'appli (« À vérifier »)
    for(const f of kept){ const dec=decisions[`${contract}|${f.relPath}`]; if(dec?.current){ const g=ranks.get(f.relPath).group; for(const [id,r] of ranks) if(r.group===g){ r.current=id===f.relPath; r.ambiguous=false; r.reason=''; } } }
    const now=new Date().toISOString();
    const seen=new Set(); const reread=[];

    const handle=async f=>{
      if(stopping) return;
      seen.add(f.relPath); c.files++;
      // v2.28.0 — avancement par document (l'OCR d'une opération peut durer plusieurs minutes).
      fileDone++; if(Date.now()-lastFileStatus>1500||fileDone===fileTotal){ lastFileStatus=Date.now(); status({fichiers:{fait:fileDone,total:fileTotal,courant:f.name}}); }
      const dec=decisions[`${contract}|${f.relPath}`]||{};
      const old=reg.file(contract,f.relPath);
      // v3.4.5 — « ré-extraire tout » : une seule fois par demande. À la reprise, un fichier déjà ré-extrait depuis la
      // création de la demande, inchangé dans Box, est repris tel quel au lieu d'être relu (et ré-OCRisé) à nouveau.
      const reextraitDeja=!!args['reextraire-depuis']&&!!old?.processedAt&&old.processedAt>=String(args['reextraire-depuis'])&&old.size===f.size&&old.mtimeMs===f.mtimeMs;
      const force=(!!args.reextraire&&!reextraitDeja)||(rereadTabs.length>0&&rereadForTabs(f,old,rereadTabs,rereadLots));
      const base={contract,folder:op.folder,relPath:f.relPath,relDir:f.relDir,name:f.name,ext:fileExtension(f.name),family:f.family,size:f.size,mtimeMs:f.mtimeMs,
        firstSeenAt:old?.firstSeenAt||now,missing:false,missingSince:null,decision:Object.keys(dec).length?dec:null};
      // v3.6.1 — RSEE XML dans une archive ZIP des sous-dossiers thermique / carbone : compté (l'archive reste non lue).
      if(f.ignoreReason&&fileExtension(f.name)==='zip'&&['thermique','carbone'].includes(f.family)&&f.size<300e6&&extract?.zipRseeEntries){
        try{ const z=await extract.zipRseeEntries(f.abs); if(z.length){ c.rseeZip++; f.ignoreReason+=` ; RSEE XML dans l’archive : ${z.slice(0,3).join(', ')}`; } }catch{} }
      if(f.ignoreReason||dec.ignore){
        c.ignored++;
        const e={...base,status:'ignoré',reason:dec.ignore?'ignoré dans l’appli':f.ignoreReason,isCurrent:false,sha256:old?.sha256||null,resultFile:null};
        if(mode==='dry-run') inventory.push(invRow(e,{})); else reg.putFile(e);
        return;
      }
      const r=ranks.get(f.relPath);
      const ver={docKey:documentKey(f.name,cfg),versionGroup:r.group,versionLabel:r.label,versionRank:r.rank,versionCount:r.count,isCurrent:r.current};
      if(!r.current){
        const e={...base,...ver,status:r.ambiguous?'à vérifier':'ignoré',reason:r.ambiguous?r.reason:'version antérieure (historique)',sha256:old?.sha256||null,docType:old?.docType||null,method:old?.method||null,resultFile:null};
        if(r.ambiguous) c.review++; else c.ignored++;
        if(mode==='dry-run') inventory.push(invRow(e,{})); else reg.putFile(e);
        return;
      }
      // Classement (règles a → e)
      const ext=fileExtension(f.name);
      let xml=null,text;
      try{
        if(ext==='xml'&&extract) xml=await extract.probeXml(f.abs);
        if(ext==='pdf'&&mode==='dry-run'&&extract) text=await extract.firstPageText(f.abs);
      }catch(err){ text=undefined; }
      if(xml?.re2020==='RSEE'||xml?.rsenvOnly) c.rseeXml++; // v3.6.0 — RSEE au format XML (version courante) compté dans le rapport final
      if(scopeTabs.length&&!inScope(f,old,xml,scopeTabs,rereadLots)){ c.outOfScope++; return; }
      if(xml?.other==='epdc'){ c.ignored++;
        const e={...base,...ver,status:'ignoré',reason:`FDES configurée (${xml.configurator||'configurateur'}) : composant de l’ACV, rien à lire`,docType:null,method:'structure XML',sha256:old?.sha256||null,resultFile:null};
        if(mode==='dry-run') inventory.push(invRow(e,{})); else reg.putFile(e);
        return; }
      if(mode==='dry-run'){
        const k=classifyImportFile({family:f.family,name:f.name,xml,text},classifyDocument,cfg);
        const known=old&&old.size===f.size&&old.mtimeMs===f.mtimeMs&&old.resultFile;
        const status=r.ambiguous?'à vérifier':k.status==='à vérifier'?'à vérifier':known?'traité (inchangé)':'à traiter';
        if(status.startsWith('à vérifier')) c.review++;
        inventory.push(invRow({...base,...ver,docType:k.type,method:k.method,status,reason:[r.reason,k.doubt].filter(Boolean).join(' ; ')},k));
        return;
      }
      // Traitement réel
      // Statut d'un document lu (nouveau ou déjà extrait) : règles actuelles de classement et de statut, sans relire Box.
      const judge=(doc,meta,sha)=>{
        const scan=!!meta?.scan;
        const ds=extract.docStatus(doc,{scan});
        const k=dec.family?{type:doc.type,method:'choix dans l’appli',status:'à traiter',doubt:'',note:''}:classifyImportFile({family:f.family,name:f.name,xml:xml||meta?.xml,text:doc.read?.plan?undefined:scan?'':firstPageOf(doc),appType:doc.type},classifyDocument,cfg);
        const {status,reason}=combine({...ds,scan},k,r,dec);
        const forcedNote=meta?.forcedFamily?`famille imposée : ${k.type}`:'';
        return {k,status,reason:[forcedNote,reason].filter(Boolean).join(' ; '),fields:ds.fields,completeness:ds.completeness};
      };
      try{
        const scanWas=e=>/scan/.test(e?.reason||'');
        const unchanged=old&&old.size===f.size&&old.mtimeMs===f.mtimeMs&&old.sha256&&old.resultFile&&fs.existsSync(path.join(workDir,old.resultFile))&&!dec.reprocess&&!force&&(old.decisionFamily||null)===(dec.family||null)&&(old.decisionAccept||false)===!!dec.accept&&!(ocrOp&&scanWas(old));
        const oldRes=unchanged?extract.readResult(workDir,old.resultFile):null;
        if(unchanged&&!extract.staleForPatches(oldRes)){
          const res=oldRes; const j=judge(res.doc,res.meta,old.sha256);
          c.reused++; if(j.status==='à vérifier') c.review++;
          reg.putFile({...old,...base,...ver,docType:res.doc.type,importType:j.k.type,method:j.k.method,status:j.status,reason:j.reason,fields:j.fields,completeness:j.completeness}); return;
        }
        const sha=await withRetry(()=>sha256File(f.abs));
        const twin=!force&&!dec.reprocess&&!dec.family?reg.byHash(sha):null;
        if(twin&&fs.existsSync(path.join(workDir,twin.resultFile))&&!(ocrOp&&scanWas(twin))&&!extract.staleForPatches(extract.readResult(workDir,twin.resultFile))){
          // Même contenu déjà extrait : résultat réutilisé, mais le classement dépend du sous-dossier et du nom de CE fichier.
          const res=extract.readResult(workDir,twin.resultFile); const j=judge(res.doc,res.meta,sha);
          c.reused++; if(j.status==='à vérifier') c.review++;
          reg.putFile({...base,...ver,sha256:sha,docType:res.doc.type,importType:j.k.type,method:j.k.method,status:j.status,reason:j.reason,resultFile:twin.resultFile,processedAt:twin.processedAt,completeness:j.completeness,fields:j.fields,pages:twin.pages,reusedFrom:twin.contract===contract?null:twin.contract,decisionAccept:!!dec.accept});
          return;
        }
        const opts={familyOverride:dec.family||null,ocr:ocrOp,ocrOptions:{ocrMaxPages:Number(cfg.ocrMaxPagesParDocument??40),ocrFullScale:Number(cfg.ocrEchelle??2),ocrFullMaxPixels:Number(cfg.ocrPixelsMax??4500000),scale:Math.min(1.85,Number(cfg.ocrEchelle??2))}};
        let x=await extract.extractFile(f,opts);
        let meta={scan:x.scan,xml};
        let j=judge(x.d,meta,sha);
        // Type confirmé par les indices, mais détection automatique de l'appli incompatible avec le sous-dossier (ex. CCTP pris
        // pour un RSET à égalité de points) : on impose la famille, comme le choix « Famille » d'un document dans l'appli.
        let forced=null;
        const famCfg=(cfg.families||[]).find(y=>y.id===f.family);
        if(!dec.family&&j.k.status==='à traiter'&&!j.k.note&&j.k.method!=='sous-dossier'&&!x.d.read?.plan&&famCfg&&!famCfg.compatibleTypes.includes(x.d.type)){
          const fam=extract.familyForType(j.k.type);
          if(fam&&!extract.autoAgrees(x.d.type,fam)){ forced={family:fam,auto:x.d.type}; x=await extract.extractFile(f,{...opts,familyOverride:fam}); meta={scan:x.scan,xml,forcedFamily:fam}; j=judge(x.d,meta,sha); }
        }
        let status=j.status, reason=j.reason;
        if(forced) reason=reason.replace(`famille imposée : ${j.k.type}`,`famille imposée : ${j.k.type} (détection automatique : ${forced.auto})`);
        // IA locale sur les documents sans donnée (jamais sur les scans ni les erreurs)
        if(args['with-ai']&&!x.scan&&status!=='erreur'&&!j.fields&&totals.ai<aiMax){
          for(let attempt=1;attempt<=(cfg.ia?.essais||3);attempt++){
            totals.ai++; c.ai++;
            try{ const ai=await extract.askLocalAi(x.d,{model:cfg.ia?.modele}); x.d.llmProposals=ai.accepted; totals.aiProposals+=ai.accepted.length; if(ai.accepted.length){ status='à vérifier'; reason+=` ; IA : ${ai.accepted.length} proposition(s) à valider`; } break; }
            catch(err){ if(attempt>=(cfg.ia?.essais||3)||totals.ai>=aiMax){ reason+=` ; IA indisponible (${err.message})`; break; } await new Promise(r=>setTimeout(r,(cfg.ia?.pauseMs||1500)*attempt)); }
          }
        }
        const fullMeta={sha256:sha,contract,relPath:f.relPath,family:f.family,importType:j.k.type,method:j.k.method,status,reason,extractStatus:x.status,extractReason:x.reason,scan:x.scan,xml,forcedFamily:forced?.family||null,ocrPages:x.d.read?.ocr?.pages?.length||0};
        const resultFile=extract.writeResult(workDir,sha,extract.serializeDoc(x.d,fullMeta));
        c.extracted++; if(status==='à vérifier') c.review++; if(status==='erreur') c.errors++;
        reg.putFile({...base,...ver,sha256:sha,docType:x.d.type,importType:j.k.type,method:j.k.method,status,reason,resultFile,processedAt:new Date().toISOString(),completeness:j.completeness,pages:x.pages,fields:j.fields,ocrPages:fullMeta.ocrPages,forcedFamily:forced?.family||null,decisionFamily:dec.family||null,decisionAccept:!!dec.accept});
        if(dec.reprocess) reread.push(`${contract}|${f.relPath}`);
      }catch(err){
        c.errors++;
        reg.putFile({...base,...ver,status:'erreur',reason:`lecture impossible : ${err?.message||err}`,sha256:old?.sha256||null,resultFile:null});
      }
    };
    const queue=kept.concat(s.files.filter(f=>f.ignoreReason)); let fileDone=0,lastFileStatus=0; const fileTotal=queue.length;
    status({fichiers:{fait:0,total:fileTotal,courant:''}});
    // v2.39.1 — registre enregistré tous les 10 documents : un plantage ne fait plus perdre toute l'opération en cours.
    let sinceFlush=0;
    await pool(queue,parallel,async f=>{ await handle(f); if(mode==='traitement'&&++sinceFlush>=10){ sinceFlush=0; await reg.flush(); } });

    if(mode==='traitement'){
      // v2.25.0 — contrôle par opération : une famille dont aucun document lisible n'a donné de valeur est signalée une fois.
      const alerts=[];
      if(!stopping) for(const fam of cfg.families||[]){
        const docs=reg.filesOf(contract).filter(e=>e.family===fam.id&&e.isCurrent&&!e.missing&&e.status!=='ignoré'&&!/scan/.test(e.reason||''));
        if(docs.length&&!docs.some(e=>(e.fields||0)>0)) alerts.push(`${fam.label} : aucune donnée extraite de ${docs.length} document(s)`);
      }
      if(!stopping) for(const old of reg.filesOf(contract)) if(!seen.has(old.relPath)&&!old.missing){ c.missing++; reg.putFile({...old,missing:true,missingSince:now,isCurrent:false}); }
      reg.putOperation({contract,folder:op.folder,sharedWith:op.sharedWith,status:stopping?'interrompu':c.errors?'avec erreurs':!s.retained.length?'sans sous-dossier':scopeTabs.length?'partiel (onglets)':'complet',fingerprint:stopping||c.errors||!s.retained.length||scopeTabs.length?null:fp,scope:scopeTabs.length?scopeTabs:null,lastRunAt:now,appVersion:APP_VERSION,counts:c,alerts,
        families:s.retained.map(x=>({relDir:x.relDir,family:x.family,container:x.container}))});
      await reg.flush();
    }
    for(const k of Object.keys(c)) totals[k]+=c[k];
    if(reread.length&&mode==='traitement') consumeReprocess(decisionsFile,reread);
    finalRows.push([contract,op.folder,stopping?'interrompu':mode==='dry-run'?'simulé':'traité',c.files,c.extracted,c.reused,c.ignored,c.review,c.errors,c.missing,c.ai,c.outOfScope,c.rseeXml,c.rseeZip,c.rseeXml+c.rseeZip>0?'oui':'non']);
    prOps.tick(`${contract} · ${c.files} fichier(s)`); STATUS.parOp[contract]={r:stopping?'interrompu':c.errors?'erreurs':!s.retained.length?'vide':'ok',f:c.files,x:c.extracted,v:c.review,e:c.errors}; status({operations:{fait:STATUS.operations.fait+1,total:ops.length,courante:''},totaux:{...totals}});
  };
  for await (const name of readyFolders()) for(const op of opsByFolder.get(name)||[]){ if(stopping) break; await processOp(op); }
  await producer;
  for(const name of deferred) for(const op of opsByFolder.get(name)||[]){ STATUS.parOp[op.contract]={r:'bloque'}; finalRows.push([op.contract,op.folder,'dossier Box bloqué (non traité)',0,0,0,0,0,0,0]); }
  if(deferred.length) status({operations:{fait:STATUS.operations.fait+deferred.reduce((n,d)=>n+(opsByFolder.get(d)?.length||0),0),total:ops.length,courante:''}});
  writeCorrespondance();
  prOps.end();

  if(mode==='dry-run') writeCsv(path.join(runDir,'simulation.csv'),['contrat','sous-dossier','famille','fichier','extension','taille (octets)','type détecté','méthode','clé de famille','version','rang','courante','statut prévu','motif'],inventory);
  writeCsv(path.join(runDir,'rapport-final.csv'),['contrat','dossier','résultat','fichiers','extraits','réutilisés','ignorés','à vérifier','erreurs','disparus','appels IA','hors onglets choisis','RSEE XML','ZIP contenant un RSEE XML','RSEE XML présent'],finalRows);
  const withRsee=finalRows.filter(r=>r[14]==='oui').length;
  console.log(`\nRésultat (${mode})\n  opérations : ${totals.ops}${totals.opsSkipped?` · inchangées sautées : ${totals.opsSkipped}`:''}\n  fichiers : ${totals.files} · extraits : ${totals.extracted} · réutilisés : ${totals.reused} · ignorés : ${totals.ignored} · à vérifier : ${totals.review} · erreurs : ${totals.errors}${totals.missing?` · disparus : ${totals.missing}`:''}${args['with-ai']?`\n  appels IA : ${totals.ai} · propositions : ${totals.aiProposals}`:''}\n  opérations avec un RSEE XML : ${withRsee} / ${finalRows.length}${totals.outOfScope?` · documents hors onglets choisis : ${totals.outOfScope}`:''}\n  rapports : ${runDir}`);
  if(stopping) console.log('  Interrompu : relancez la même commande pour reprendre.');
  status({etat:stopping?'interrompu':'terminé',etape:'terminé',totaux:{...totals},finA:new Date().toISOString()});
}

function firstPageOf(d){ const p=d?.read?.pages?.[0]; return (p?.lines||[]).map(l=>l.text).join('\n')||String(p?.text||''); }
// Statut final : extraction (x), classement a → e (k), versions (r), choix de l'utilisateur (dec).
function combine(x,k,r,dec){
  let status=x.status, reason=[x.reason,k.note].filter(Boolean).join(' ; ');
  if(status==='traité'&&k.status==='à vérifier'&&!(x.scan&&/scan/.test(k.doubt))){ status='à vérifier'; reason=[reason,k.doubt].filter(Boolean).join(' ; '); }
  else if(k.doubt&&!reason.includes(k.doubt)&&!(x.scan&&/scan/.test(k.doubt))) reason=[reason,k.doubt].filter(Boolean).join(' ; ');
  if(r.ambiguous){ status=status==='erreur'?status:'à vérifier'; reason=[r.reason,reason].filter(Boolean).join(' ; '); }
  if(dec.accept&&status==='à vérifier') status='traité';
  return {status,reason};
}

function invRow(e,k){ return [e.contract,e.relDir,e.family,e.name,e.ext,e.size,e.docType||'',e.method||'',e.docKey||'',e.versionLabel||'',e.versionRank||'',e.isCurrent?'oui':'non',e.status,e.reason||'']; }

// v2.31.4 — une erreur isolée dans un document (rendu PDF, OCR) ne doit jamais arrêter toute l'analyse : elle est notée et l'analyse continue.
// v2.33.0 — « Relancer » (onglet À vérifier) : une fois le document relu, la demande est retirée de decisions.json (relu à
// l'instant, pour ne pas écraser un choix fait dans l'appli pendant l'analyse).
function consumeReprocess(file,keys){
  try{ const o=JSON.parse(fs.readFileSync(file,'utf8')); let n=0;
    for(const k of keys){ const d=o.files?.[k]; if(d?.reprocess){ delete d.reprocess; n++; if(!Object.keys(d).some(x=>x!=='at')) delete o.files[k]; } }
    if(n){ const tmp=`${file}.tmp`; fs.writeFileSync(tmp,JSON.stringify(o,null,1)); fs.renameSync(tmp,file); } }
  catch(err){ console.warn(`  ⚠ decisions.json non mis à jour : ${err?.message||err}`); }
}
process.on('unhandledRejection',err=>{ console.warn(`\n  ⚠ Erreur isolée ignorée (l'analyse continue) : ${err?.message||err}`); });
main().catch(err=>{ console.error(`\nErreur : ${err?.message||err}`); status({etat:'erreur',erreur:String(err?.message||err)}); process.exit(1); });
