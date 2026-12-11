// ExtracTerre v3.12.0 — fenêtre « Corriger une donnée » : bouton « Voir la page » (retour au document et à la page de la
// valeur actuelle) et ouverture directe sur la page de la source (avant : page 1 tant que la liste des pages n'était pas prête).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {APP_VERSION} from './js/config.js';
let n=0; const eq=(a,b,m)=>{ assert.deepEqual(a,b,m); n++; }; const ok=(v,m)=>{ assert.ok(v,m); n++; };
eq(APP_VERSION,'3.14.0','version');
const html=fs.readFileSync('index.html','utf8'), app=fs.readFileSync('js/app.js','utf8'), bundle=fs.readFileSync('js/app.bundle.js','utf8');
ok(/id="betaErrorGoSource"[^>]*hidden/.test(html),'bouton présent, masqué par défaut');
ok(/pdf\.js\/3\.11\.174\/pdf\.min\.js/.test(html),'bibliothèque pdf.js inchangée (3.11.174)');
ok(/syncBetaLearningDocument\(src\.docId\|\|'',src\.page\|\|null\);betaSetGoSource\(gs\)/.test(app),'bouton réglé à l’ouverture (v3.13.2 : source + valeur)');
ok(/betaGo\.onclick=\(\)=>\{ (?:if\(betaGo\.dataset\.mode===.search.\)\{ betaSearchValue\(\); return; \} )?if\(betaGo\.dataset\.docId\) syncBetaLearningDocument\(betaGo\.dataset\.docId,Number\(betaGo\.dataset\.page\)\|\|null\)/.test(app),'clic → document et page de la source');
// betaSetGoSource : masqué sans source ou si la pièce n'est plus lisible
const fn=app.slice(app.indexOf('function betaSetGoSource('),app.indexOf('function closeBetaErrorDialog('));
const btn={dataset:{},hidden:true,title:''}; const run=(src,docs)=>{ new Function('$','betaLearningDocs','betaLearningIsPdf','betaValuePattern',fn+';betaSetGoSource(arguments[4]);')(()=>btn,()=>docs,()=>false,()=>null,src); return {...btn,dataset:{...btn.dataset}}; };
let r=run({docId:'d1',page:2,fileName:'Etude.pdf'},[{id:'d1'}]); eq([r.hidden,r.dataset.docId,r.dataset.page],[false,'d1','2'],'source lisible → visible');
r=run({},[{id:'d1'}]); eq(r.hidden,true,'sans source → masqué');
r=run({docId:'zz',page:3},[{id:'d1'}]); eq(r.hidden,true,'pièce absente → masqué');
// ouverture sur la page voulue même si la liste des pages n'est pas encore construite
ok(app.includes("page.dataset.want=String(preferredPage)")&&app.includes("Number(pageSelect.dataset.want)||Number(pageSelect.value)"),'page voulue mémorisée');
ok(bundle.includes('betaSetGoSource')&&bundle.includes('dataset.want'),'bundle reconstruit');
console.log(`test_v3_12_0 : ${n} vérifications OK`);
