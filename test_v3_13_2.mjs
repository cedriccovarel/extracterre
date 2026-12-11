// ExtracTerre v3.13.2 — valeur sans document source (export Salesforce) : « Chercher la valeur dans les documents » (PDF listés,
// en local). Motif de recherche des nombres (formats français / anglais, milliers, zéros finaux) et bascule du bouton. Données FICTIVES.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {APP_VERSION} from './js/config.js';
let n=0; const eq=(a,b,m)=>{ assert.deepEqual(a,b,m); n++; }; const ok=(v,m)=>{ assert.ok(v,m); n++; };
eq(APP_VERSION,'3.13.2','version');
const app=fs.readFileSync('js/app.js','utf8');
const grab=name=>{ const i=app.indexOf(`function ${name}(`); assert.ok(i>=0,name); let d=0,j=app.indexOf('{',app.indexOf(')',i)); for(;;j++){ if(app[j]==='{') d++; else if(app[j]==='}'&&--d===0) break; } return app.slice(i,j+1); };
const {betaValuePattern:P,betaNormText:N}=new Function(grab('betaValuePattern')+grab('betaNormText')+';return {betaValuePattern,betaNormText};')();
const t=(v,txt)=>P(v).test(N(txt));
for(const [v,txt] of [[45.2,'Bbio projet : 45,2'],[45.2,'45.20 pts'],[1234.5,'Cep 1 234,5'],[1234.5,'1.234,5'],[1234.5,'1234,5'],[1234.5,'1 234,5'],[0.45,'Ubat 0,45'],[62,'62,0 kWh'],[62,'62 kWh'],[-3.5,'− 3,5'],['Béton armé','BETON  ARME']]) ok(t(v,txt),`trouvé : ${v} dans « ${txt} »`);
for(const [v,txt] of [[45.2,'145,2'],[45.2,'45,21'],[0.45,'10,45'],[62,'162'],[62,'62,5'],[62,'6 2']]) ok(!t(v,txt),`ignoré : ${v} dans « ${txt} »`);
eq(P(''),null,'valeur vide : pas de recherche'); eq(P('ab'),null,'texte trop court : pas de recherche');
// bouton : « Voir la page » si la pièce est connue, sinon recherche (si PDF et valeur), sinon caché
const fn=['betaValuePattern','betaNormText','betaSetGoSource'].map(grab).join('\n');
const run=(src,docs)=>{ const b={dataset:{},hidden:true,title:'',textContent:''}; new Function('$','betaLearningDocs','betaLearningIsPdf','let betaGoSourceLast=null;let betaSearch={key:"",hits:[],i:-1};'+fn+';betaSetGoSource(arguments[3]);')(()=>b,()=>docs,d=>/\.pdf$/i.test(d.name),src); return b; };
const pdfs=[{id:'x',name:'Etude thermique indice B.pdf'}];
let b=run({fileName:'Salesforce — export',_value:45.2},pdfs); eq([b.hidden,b.dataset.mode,/Chercher/.test(b.textContent)],[false,'search',true],'source Salesforce → recherche');
b=run({fileName:'Etude thermique indice B.pdf',page:2,_value:45.2},pdfs); eq([b.hidden,b.dataset.mode,b.textContent],[false,'go','📄 Voir la page'],'pièce connue → Voir la page');
b=run({fileName:'Salesforce',_value:null},pdfs); eq(b.hidden,true,'donnée vide → caché');
b=run({fileName:'Salesforce',_value:45.2},[{id:'y',name:'DPGF.xlsx'}]); eq(b.hidden,true,'aucun PDF → caché');
ok(/betaGo\.dataset\.mode==='search'\)\{ betaSearchValue\(\); return; \}/.test(app),'clic en mode recherche');
ok(fs.readFileSync('js/app.bundle.js','utf8').includes('betaSearchValue'),'bundle reconstruit');
console.log(`test_v3_13_2 : ${n} vérifications OK`);
