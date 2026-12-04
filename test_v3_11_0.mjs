// ExtracTerre v3.11.0 — export Salesforce « administratif seulement » : données administratives, localisation et bâtiments
// certifiés (noms, total) ; valeurs techniques ignorées et celles d'un export précédent retirées. Données FICTIVES.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {APP_VERSION,FIELD_DEFS} from './js/config.js';
let n=0; const eq=(a,b,m)=>{ assert.deepEqual(a,b,m); n++; }; const ok=(v,m)=>{ assert.ok(v,m); n++; };
eq(APP_VERSION,'3.11.0','version');
const app=fs.readFileSync('js/app.js','utf8');
const grab=name=>{ const i=app.indexOf(`function ${name}(`); let d=0,j=app.indexOf('){',i)+1; for(;j<app.length;j++){ if(app[j]==='{') d++; else if(app[j]==='}'&&--d===0) break; } return app.slice(i,j+1); };
const groups=app.slice(app.indexOf('const REVIEW_GROUPS=Object.freeze('),app.indexOf(']);',app.indexOf('const REVIEW_GROUPS=Object.freeze('))+3);
const ctx={FIELD_DEFS,SF_SRC:/salesforce/i,canonicalBuilding:b=>b,normLower:s=>String(s).toLowerCase(),calls:0};
ctx.computeProjectResult=p=>{ ctx.calls++; p.result={rows:(p.sfBuildings||['Bâtiment unique']).map(b=>({building:b})),buildingAliases:[]}; };
vm.createContext(ctx); vm.runInContext(`${groups}\n${grab('sfxAdminKeys')}\n${grab('sfxApplyToProject')}\nthis.K=sfxAdminKeys;this.A=sfxApplyToProject;`,ctx);
const K=ctx.K(); ok(K.has('contract_number')&&K.has('evaluation_status')&&K.has('mention_bbca')&&K.has('address')&&K.has('building_total'),'clés administratives');
ok(!K.has('cep')&&!K.has('wall_insulation')&&!K.has('housing_count'),'clés techniques exclues');
const src='Salesforce — export du 04/12/2026 (fictif.xlsx)';
const p={manualValues:{'Bât A|cep':80,'Bât A|cep_max':100,'Bât A|evaluation_status':'Analyse'},manualSources:{'Bât A|cep':{fileName:src},'Bât A|cep_max':{fileName:'saisie'},'Bât A|evaluation_status':{fileName:src}}};
// valeurs déjà filtrées par sfxImport : bâtiments sans valeur gardés pour leur nom
const r=ctx.A(p,[{building:'Bât A',values:{}},{building:'Bât B',values:{}},{building:'',values:{contract_number:'00009999',evaluation_status:'Visite réalisée'},sources:{}}],src,{adminOnly:true});
eq([...p.sfBuildings],['Bât A','Bât B'],'noms des bâtiments certifiés gardés');
ok(!('Bât A|cep' in p.manualValues),'valeur technique Salesforce précédente retirée');
eq(p.manualValues['Bât A|cep_max'],100,'saisie manuelle conservée');
eq(p.manualValues['Bât B|evaluation_status'],'Visite réalisée','donnée administrative appliquée');
eq(p.sfTechDropped,1,'compteur retirées');
// mode normal inchangé
const q={manualValues:{},manualSources:{}}; ctx.A(q,[{building:'Bât A',values:{}},{building:'Bât C',values:{cep:70}}],src,{});
eq([...q.sfBuildings],['Bât C'],'mode normal : comportement d’avant (bâtiments avec valeurs)'); eq(q.manualValues['Bât C|cep'],70,'mode normal : technique appliqué');
ok(/data-sfx-admin/.test(app)&&/adminKeys\.has\(k\)/.test(app),'case à cocher et filtre dans l’import');
console.log(`test_v3_11_0 : ${n} vérifications OK`);
