// ExtracTerre v3.14.0 — regroupement des bâtiments écrits différemment selon les documents. Noms FICTIFS.
import assert from 'node:assert/strict';
import {APP_VERSION} from './js/config.js';
import {buildBuildingGrouping} from './js/engine.js';
let n=0; const eq=(a,b,m)=>{ assert.deepEqual(a,b,m); n++; }; const ok=(v,m)=>{ assert.ok(v,m); n++; };
eq(APP_VERSION,'3.14.0','version');
const run=(byType,manual={},pinned=[])=>{ const docs=Object.entries(byType).map(([type,names])=>({type,buildings:{names}})); const occ=docs.flatMap(d=>d.buildings.names.map(b=>({building:b,pinnedBuilding:pinned.includes(b)}))); const g=buildBuildingGrouping(docs,occ,manual); const groups={}; for(const [s,t] of Object.entries(g.aliasMap)) (groups[t]=groups[t]||[]).push(s); return {g,groups,count:Object.keys(groups).length}; };
// cas type (opération de maisons : RSENV « Bâtiment N » et « Bâtiment N (détail) », RSET recollé)
const names=[]; const rsenv=[], rset=[];
for(let i=1;i<=4;i++){ const det=`Bâtiment ${i} (${i}*T4 B) LOT ${i}`; rsenv.push(`Bâtiment ${i}`,det); rset.push(`Bâtiment ${i} ${i} T4 B LOT ${i}`,`Bâtiment ${i}${i} T4 BLOT ${i}`); names.push(det); }
let r=run({'RSENV / RSNV':rsenv,'RSET RE2020':rset,'Étude thermique':['Bâtiment COLLECTIF']});
eq(r.count,5,'4 bâtiments + collectif');
for(let i=1;i<=4;i++) eq((r.groups[`Bâtiment ${i} (${i}*T4 B) LOT ${i}`]||[]).length,4,`bâtiment ${i} : 4 écritures regroupées sous le nom détaillé`);
ok(r.g.aliases.some(a=>a.mode==='auto-ecriture')&&r.g.aliases.some(a=>a.mode==='auto-identifiant'),'modes tracés');
eq(r.g.suggestions.filter(s=>/Bâtiment 1 /.test(s.a+' ')&&/Bâtiment 10?/.test(s.b)).length,0,'pas de rapprochement 1 ↔ autre numéro');
// garde-fous
eq(run({'RSET RE2020':['Bâtiment 1-2','Bâtiment 12']}).count,2,'« 1-2 » et « 12 » restent distincts (trop court)');
eq(run({'RSENV / RSNV':['Bâtiment E','Bâtiment E-F']}).count,2,'« E » ne rejoint pas le groupe « E-F »');
eq(run({'CCTP':['Bâtiment E','Bâtiment E - HIBISCUS 00032']}).count,2,'précision sans parenthèses → pas automatique');
eq(run({'RSENV / RSNV':['Bâtiment 2','Bâtiment 2 (T4) LOT 3','Bâtiment 2 (T5) LOT 4']}).count,3,'deux versions détaillées → rien');
r=run({'RSENV / RSNV':['Bâtiment 2','Bâtiment 2 (T4) LOT 3']},{'Bâtiment 2':'Bâtiment 2'}); eq(r.count,2,'fusion manuelle respectée');
r=run({'RSENV / RSNV':['Bâtiment 2','Bâtiment 2 (T4) LOT 3']},{},['Bâtiment 2']); eq(r.count,2,'bâtiment collé (Salesforce) jamais rattaché');
r=run({'RSET RE2020':['Bâtiment AB12 T4 CLOT 3','Bâtiment AB1 (2 T4 C) LOT 3']},{},['Bâtiment AB12 T4 CLOT 3']); eq(r.count,2,'collage exclu de la règle d’écriture');
// propositions : numéros différents écartés, mêmes numéros gardés
r=run({'Étude thermique':['Bâtiment MI 01-02','Bâtiment MI 10-11']}); eq(r.g.suggestions.length,0,'MI 01-02 ↔ MI 10-11 non proposé');
r=run({'Étude thermique':['Bâtiment LOT 18 MAISON','Bâtiment LOT 59 MAISON']}); eq(r.g.suggestions.length,0,'LOT 18 ↔ LOT 59 non proposé');
r=run({'Étude thermique':['Bâtiment A - 27 LOGTS','Bâtiment A - 27 LOGTS - GENERALITES']}); ok(r.g.suggestions.length===1||r.count===1,'même numéro : proposé ou regroupé');
console.log(`test_v3_14_0 : ${n} vérifications OK`);
