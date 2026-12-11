// v3.6.0 / v3.8.0 — import massif : « Analyser seulement » (onglets choisis) et comptage des RSEE au format XML. Données fictives.
import fs from 'fs'; import os from 'os'; import path from 'path'; import {spawn} from 'child_process';
import {inScope} from './js/import-rules.js';
import {APP_VERSION} from './js/config.js';
const fail=(m,x)=>{ console.error('ÉCHEC',m,x??''); process.exit(1); }; const eq=(a,b,m)=>{ if(a!==b) fail(m,`${a} ≠ ${b}`); };
eq(APP_VERSION,'3.12.0','version');
// Règles
eq(inScope({family:'cctp',name:'CCTP Lot 1.pdf'},null,null,[]),true,'sans onglet : tout');
eq(inScope({family:'cctp',name:'CCTP Lot 1.pdf'},null,null,['carbon']),false,'CCTP hors Carbone');
eq(inScope({family:'thermique',name:'x.xml'},null,{re2020:'RSEE'},['carbon']),true,'RSEE XML rangé en thermique → Carbone');
eq(inScope({family:'thermique',name:'x.xml'},null,{re2020:'RSET'},['carbon']),false,'RSET XML hors Carbone');
eq(inScope({family:'thermique',name:'x.xml'},null,{rsenvOnly:true},['carbon']),true,'RS2E sans projet → Carbone');
eq(inScope({family:'thermique',name:'note.pdf'},null,null,['thermal']),true,'étude thermique → Thermique');
eq(inScope({family:'carbone',name:'acv.pdf'},null,null,['thermal']),false,'étude carbone hors Thermique');
// Bout en bout sur un faux Box
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'et-v360-')), root=path.join(tmp,'box'), work=path.join(tmp,'work');
const A=path.join(root,'00002001 - 75 - PARIS - Fictif A'), B=path.join(root,'00002002 - 69 - LYON - Fictif B');
for(const d of [A,B]){ fs.mkdirSync(path.join(d,'CCTP'),{recursive:true}); fs.writeFileSync(path.join(d,'CCTP','CCTP Lot 1 fictif.txt'),'Lot 1 — texte fictif'); fs.mkdirSync(path.join(d,'Etude thermique'),{recursive:true}); }
fs.writeFileSync(path.join(A,'Etude thermique','fictif_rsee.xml'),'<?xml version="1.0"?><projet><RSET></RSET><RSEnv></RSEnv></projet>');
fs.writeFileSync(path.join(B,'Etude thermique','fictif_rset.xml'),'<?xml version="1.0"?><projet><RSET></RSET></projet>');
// v3.9.0 — B : RSEE XML dans une archive ZIP ; C : XML « RS2E » sans racine <projet>
{ const zt=path.join(tmp,'z'); fs.mkdirSync(zt,{recursive:true}); fs.writeFileSync(path.join(zt,'Export RS2E fictif.xml'),'<?xml version="1.0"?><projet><RSEnv></RSEnv></projet>');
  (await import('child_process')).execFileSync('zip',['-qj',path.join(B,'Etude thermique','Xml_RSEE_fictif.zip'),path.join(zt,'Export RS2E fictif.xml')]); }
const C=path.join(root,'00002003 - 13 - MARSEILLE - Fictif C'); fs.mkdirSync(path.join(C,'Etude thermique'),{recursive:true});
fs.writeFileSync(path.join(C,'Etude thermique','RS2E_fictif.xml'),'<?xml version="1.0"?><RSEE><RSEnv></RSEnv></RSEE>');
fs.mkdirSync(work,{recursive:true});
const cfg=JSON.parse(fs.readFileSync('tools/import/import.config.json','utf8'));
Object.assign(cfg,{racine:root,racinesSupplementaires:[],dossierTravail:work,boxSilenceSecondes:20,relancerBoxSiBloque:false,ocr:false});
const cfgPath=path.join(tmp,'config.json'); fs.writeFileSync(cfgPath,JSON.stringify(cfg));
const list=path.join(tmp,'contrats.txt'); fs.writeFileSync(list,'2001\n2002\n2003\n');
const run=extra=>new Promise(res=>{ const p=spawn(process.execPath,['tools/import/extracterre-import.mjs','--local','--config',cfgPath,'--contrats',list,'--statut',path.join(tmp,'s.json'),'--dossier-travail',work,...extra]);
  let out=''; p.stdout.on('data',d=>out+=d); p.stderr.on('data',d=>out+=d); p.on('exit',c=>res({c,out})); });
const report=out=>{ const dir=(out.match(/rapports : (.+)/)||[])[1]?.trim(); if(!dir) fail('rapport introuvable',out.slice(-800));
  const [h,...rows]=fs.readFileSync(path.join(dir,'rapport-final.csv'),'utf8').replace(/^﻿/,'').trim().split(/\r?\n/).map(l=>l.split(/;/).map(x=>x.replace(/^"|"$/g,'')));
  return Object.fromEntries(rows.map(r=>[r[0].replace(/^0+/,''),Object.fromEntries(h.map((k,i)=>[k,r[i]]))])); };
const r1=await run(['--onglets','carbon']); if(r1.c) fail('code de sortie',r1.out.slice(-800));
if(!/analyse limitée à : Carbone/.test(r1.out)) fail('périmètre non annoncé',r1.out.slice(0,600));
if(!/opérations avec un RSEE XML : 3 \/ 3/.test(r1.out)) fail('total RSEE',r1.out.slice(-600));
const p1=report(r1.out); eq(p1['2001']['RSEE XML'],'1','A : 1 RSEE XML'); eq(p1['2002']['RSEE XML'],'0','B : pas de RSEE XML à plat'); eq(p1['2002']['ZIP contenant un RSEE XML'],'1','B : RSEE XML dans un ZIP'); eq(p1['2002']['RSEE XML présent'],'oui','B présent'); eq(p1['2003']['RSEE XML'],'1','C : RS2E sans <projet>');
eq(p1['2001']['hors onglets choisis'],'0','A : RSEE lu (le .txt est ignoré avant)'); eq(p1['2002']['hors onglets choisis'],'1','B : RSET non lu');
// Analyse complète ensuite : rien n'est sauté (l'analyse partielle ne compte pas comme complète)
const r2=await run([]); if(r2.c) fail('code de sortie 2',r2.out.slice(-800));
const p2=report(r2.out); if(/inchangé/.test(p2['2001']['résultat'])) fail('opération partielle sautée à tort'); eq(p2['2001']['hors onglets choisis'],'0','analyse complète : tout lu');
// Troisième passage complet : opération inchangée sautée, RSEE XML toujours compté depuis le registre
const r3=await run([]); const p3=report(r3.out); if(!/inchangé/.test(p3['2001']['résultat'])) fail('3e passage non sauté',p3['2001']['résultat']); eq(p3['2001']['RSEE XML'],'1','RSEE compté sur opération inchangée'); eq(p3['2002']['RSEE XML présent'],'oui','ZIP compté sur opération inchangée');
fs.rmSync(tmp,{recursive:true,force:true});
console.log('test_v3_6_0 : OK');
