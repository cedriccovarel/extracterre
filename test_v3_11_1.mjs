// ExtracTerre v3.11.1 — Aide / FAQ : fonctionnement, confidentialité (ce qui sort ou non de la machine), organigramme.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {APP_VERSION} from './js/config.js';
let n=0; const eq=(a,b,m)=>{ assert.deepEqual(a,b,m); n++; }; const ok=(v,m)=>{ assert.ok(v,m); n++; };
eq(APP_VERSION,'3.13.0','version');
const html=fs.readFileSync('index.html','utf8'); const dlg=html.slice(html.indexOf('<dialog id="helpDialog"'),html.indexOf('</dialog>',html.indexOf('<dialog id="helpDialog"')));
ok(/<h2>Aide \/ FAQ<\/h2>/.test(dlg),'titre Aide / FAQ');
eq((dlg.match(/<details/g)||[]).length,5,'5 rubriques');
for(const k of ['Import massif','Page, mode Local','Page, mode Auto','Assistance IA','Journal d’amélioration','Géolocalisation','Registre de l’import massif']) ok(dlg.includes(k),'ligne '+k);
ok(/6 Mo/.test(dlg),'seuil cloud 6 Mo cité');
const href=/href="(docs\/aide\/organigramme-sources-parseurs\.html)"/.exec(dlg)?.[1]; ok(href&&fs.existsSync(href),'organigramme présent');
const orga=fs.readFileSync(href,'utf8'); ok(!/\b0000\d{4}\b/.test(orga.replace(/<script[\s\S]*?<\/script>/g,''))&&!/https?:\/\/(?!www\.w3\.org)/.test(orga.replace(/"[^"]*xmlns[^"]*"/g,'')),'organigramme autonome, sans numéro de contrat ni ressource externe');
ok(/autoRemoteMinBytes: 6 \* 1024 \* 1024/.test(fs.readFileSync('js/cloud-config.js','utf8')),'le seuil affiché correspond à la configuration');
console.log(`test_v3_11_1 : ${n} vérifications OK`);
