// ExtracTerre v3.13.0 — fenêtre « Corriger une donnée » sur une opération rouverte (archives / import massif) : les PDF dont le
// texte n'est plus conservé sont proposés et relus dans Box à l'affichage ; nombre de pages lu dans le PDF. Données FICTIVES.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {APP_VERSION} from './js/config.js';
let n=0; const eq=(a,b,m)=>{ assert.deepEqual(a,b,m); n++; }; const ok=(v,m)=>{ assert.ok(v,m); n++; };
eq(APP_VERSION,'3.13.1','version');
const app=fs.readFileSync('js/app.js','utf8'), html=fs.readFileSync('index.html','utf8');
ok(/pdf\.js\/3\.11\.174\/pdf\.min\.js/.test(html),'pdf.js inchangé');
const grab=name=>{ const i=app.indexOf(`function ${name}(`); assert.ok(i>=0,name); let d=0,j=app.indexOf('{',app.indexOf(')',i)); for(;j<app.length;j++){ if(app[j]==='{') d++; else if(app[j]==='}'&&--d===0) break; } return app.slice(app.lastIndexOf('\n',i)+1,j+1); };
const src="let betaBoxExtra={projectId:'',docs:[],state:''};\n"+['betaBoxReadable','betaLearningDocs','betaDocPages','betaLearningDoc','renderBetaLearningPage'].map(grab).join('\n');
const make=(docs,{box=true,ensure}={})=>{ const els={betaLearningDocument:{value:''},betaLearningPage:{value:'',innerHTML:'',dataset:{},get options(){ return [...this.innerHTML.matchAll(/value="(\d+)"/g)].map(m=>({value:m[1]})); }},betaLearningMeta:{textContent:''},betaPdfViewport:{hidden:false},betaLearningText:{hidden:true,innerHTML:''}};
  const $=s=>s.startsWith('#')?els[s.slice(1)]:null; const status=[]; let rendered=0;
  const env={$,activeProject:()=>({id:'p1',docs}),boxSupported:()=>box,betaPdfStatus:(t)=>status.push(t),betaEnsurePdf:ensure||(async()=>({numPages:3})),escapeHtml:s=>String(s),
    betaLearningIsSpreadsheet:()=>false,betaLearningIsPdf:d=>/\.pdf$/i.test(d.name),updateBetaPageNavState:()=>{},betaPdfPreviewState:{},renderBetaPdfPage:async()=>{rendered++;}};
  const f=new Function(...Object.keys(env),src+';return {betaBoxReadable,betaLearningDocs,betaDocPages,renderBetaLearningPage};')(...Object.values(env));
  return {...f,els,status,get rendered(){return rendered;}}; };
const ready={id:'a',name:'RSET.pdf',status:'ready',read:{pages:[{page:1},{page:2}]}};
const boxDoc={id:'b',name:'Etude thermique.pdf',status:'missing',importKey:'00099999|THERMIQUE/Etude thermique.pdf',relativePath:'THERMIQUE/Etude thermique.pdf'};
const looseDoc={id:'c',name:'Notice.pdf',status:'missing',relativePath:'Notice.pdf'};
const xls={id:'d',name:'DPGF.xlsx',status:'missing',importKey:'00099999|DPGF.xlsx'};
let t=make([ready,boxDoc,looseDoc,xls]);
eq(t.betaLearningDocs().map(d=>d.id),['a','b'],'pièces proposées : lue + PDF retrouvable dans Box');
eq([t.betaBoxReadable(ready),t.betaBoxReadable(boxDoc),t.betaBoxReadable(looseDoc),t.betaBoxReadable(xls)],[false,true,false,false],'PDF sans texte + clé ou chemin → Box');
eq(make([boxDoc],{box:false}).betaLearningDocs().length,0,'navigateur sans accès aux dossiers → non proposé');
// affichage : chargement Box puis pages 1..N lues dans le PDF
t=make([boxDoc]); t.els.betaLearningDocument.value='b'; await t.renderBetaLearningPage();
eq(boxDoc._pdfPages,3,'nombre de pages lu dans le PDF'); ok(/Page 1[\s\S]*Page 2[\s\S]*Page 3/.test(t.els.betaLearningPage.innerHTML),'liste des 3 pages'); eq(t.rendered,1,'page affichée'); ok(t.status.some(s=>/Box/.test(s)),'message de chargement Box');
// page demandée (source) conservée
const boxDoc2={...boxDoc,id:'e',_pdfPages:undefined}; t=make([boxDoc2]); t.els.betaLearningDocument.value='e'; t.els.betaLearningPage.dataset.want='2'; await t.renderBetaLearningPage(); eq(t.els.betaLearningPage.value,'2','ouverture sur la page de la source');
// échec Box : message, pas d'affichage
const boxDoc3={...boxDoc,id:'f',_pdfPages:undefined}; t=make([boxDoc3],{ensure:async()=>{ throw new Error('Document introuvable dans Box (dossier « 1 BEE Contrats ») : vérifiez que Box Drive est synchronisé.'); }}); t.els.betaLearningDocument.value='f'; await t.renderBetaLearningPage();
ok(/introuvable dans Box/.test(t.els.betaLearningText.innerHTML)&&t.rendered===0&&!boxDoc3._pdfPages,'échec Box → message clair');
// rien n'est persisté : _pdfPages hors des champs sauvegardés
ok(!/_pdfPages/.test(fs.readFileSync('js/persistence.js','utf8')),'nombre de pages non sauvegardé');
console.log(`test_v3_13_0 : ${n} vérifications OK`);
