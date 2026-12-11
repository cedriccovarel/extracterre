// ExtracTerre v3.13.1 — opération rouverte SANS liste de documents (archives : valeurs Salesforce) : la fenêtre de correction
// liste les PDF du dossier Box de l'opération (Évaluation › CCTP / carbone / thermique), lecture seule, rien de sauvegardé.
// « Voir la page » retrouve aussi la pièce par son nom. Données FICTIVES, Box simulé.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {APP_VERSION} from './js/config.js';
let n=0; const eq=(a,b,m)=>{ assert.deepEqual(a,b,m); n++; }; const ok=(v,m)=>{ assert.ok(v,m); n++; };
eq(APP_VERSION,'3.13.2','version');
const app=fs.readFileSync('js/app.js','utf8'), html=fs.readFileSync('index.html','utf8');
ok(/pdf\.js\/3\.11\.174\/pdf\.min\.js/.test(html),'pdf.js inchangé');
const grab=name=>{ const i=app.indexOf(`function ${name}(`); assert.ok(i>=0,name); let d=0,j=app.indexOf('{',app.indexOf(')',i)); for(;j<app.length;j++){ if(app[j]==='{') d++; else if(app[j]==='}'&&--d===0) break; } return app.slice(app.lastIndexOf('\n',i)+1,j+1); };
const src="let betaBoxExtra={projectId:'',docs:[],state:''};let betaGoSourceLast=null;let betaSearch={key:'',hits:[],i:-1};\n"+['betaValuePattern','betaNormText','betaBoxReadable','betaLearningDocs','betaLoadBoxOperationDocs','betaSetGoSource'].map(grab).join('\n');
const pdf=name=>({name,file:{name}}), toasts=[];
const make=({docs=[],contract='00099999',root={name:'1 BEE Contrats'},access=true,op={name:'75 - 9999 - Opération fictive'},items=[{kind:'thermique',name:'Etude thermique.pdf',path:'EVAL/THERMIQUE/Etude thermique.pdf',file:{}},{kind:'cctp',name:'CCTP.pdf',path:'EVAL/CCTP/CCTP.pdf',file:{}},{kind:'cctp',name:'DPGF.xlsx',path:'EVAL/CCTP/DPGF.xlsx',file:{}}],picked=null}={})=>{
  const btn={dataset:{},hidden:true,title:''}; const proj={id:'p1',docs,importContract:contract};
  const env={betaLearningIsPdf:d=>/\.pdf$/i.test(d.name||''),$:()=>btn,activeProject:()=>proj,boxSupported:()=>true,boxContractKey:c=>String(c||''),projectIdentity:()=>({contract}),betaPdfStatus:()=>{},toast:t=>toasts.push(t),
    boxSavedRoot:async()=>root,boxEnsureAccess:async()=>access,boxPickRoot:async()=>{ if(!picked) throw Object.assign(new Error('x'),{name:'AbortError'}); return picked; },
    boxFindOperation:async()=>op,boxListEvaluation:async()=>({evaluation:'EVAL',items}),BOX_KINDS:[['cctp','CCTP'],['carbone','Étude carbone'],['thermique','Étude thermique']]};
  const f=new Function(...Object.keys(env),src+';return {betaLearningDocs,betaLoadBoxOperationDocs,betaSetGoSource,get extra(){return betaBoxExtra;}};')(...Object.values(env));
  f.btn=btn; return f; };
// opération sans document → PDF du dossier Box
let t=make(); eq(t.betaLearningDocs().length,0,'avant chargement : rien');
eq(await t.betaLoadBoxOperationDocs(),true,'chargement Box');
eq(t.betaLearningDocs().map(d=>[d.name,d.type]),[['Etude thermique.pdf','Étude thermique'],['CCTP.pdf','CCTP']],'PDF listés (pas le tableur), type d’après le sous-dossier');
ok(t.betaLearningDocs().every(d=>d._boxExtra&&d.file),'fichiers prêts à lire');
// « Voir la page » : pièce retrouvée par son nom
t.betaSetGoSource({fileName:'CCTP.pdf'}); eq([t.btn.hidden,t.btn.dataset.docId],[false,t.betaLearningDocs()[1].id],'bouton : pièce trouvée par son nom');
t.betaSetGoSource({fileName:'Autre.pdf'}); eq(t.btn.hidden,true,'nom inconnu → masqué');
// opération qui a déjà ses documents → Box non utilisé
const own={id:'d1',name:'RSET.pdf',status:'ready',read:{pages:[{page:1}]}}; t=make({docs:[own]}); await t.betaLoadBoxOperationDocs(); eq(t.betaLearningDocs().map(d=>d.id),['d1'],'documents de l’opération prioritaires');
// échecs : message clair, aucun document
t=make({op:null}); eq(await t.betaLoadBoxOperationDocs(),false,'dossier absent'); ok(/Aucun dossier pour le contrat 00099999/.test(t.extra.error),'message dossier absent : '+t.extra.error);
t=make({access:false}); eq(await t.betaLoadBoxOperationDocs(),false,'choix du dossier annulé'); eq(t.extra.error,'Choix du dossier Box annulé.','message annulation');
t=make({items:[]}); await t.betaLoadBoxOperationDocs(); ok(/Aucun PDF/.test(t.extra.error),'dossier sans PDF');
t=make({contract:''}); eq(await t.betaLoadBoxOperationDocs(),false,'sans contrat : pas de recherche');
// rien n'est ajouté à l'opération
t=make(); await t.betaLoadBoxOperationDocs(); ok(!/betaBoxExtra/.test(fs.readFileSync('js/persistence.js','utf8')),'liste Box non sauvegardée');
ok(app.includes("if(betaBoxExtra.state!=='loading')betaBoxExtra={projectId:'',docs:[],state:''}"),'liste libérée à la fermeture');
console.log(`test_v3_13_1 : ${n} vérifications OK`);
