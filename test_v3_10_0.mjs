// ExtracTerre v3.10.0 — « Voir la page » d'un document de l'import massif : fichier relu dans Box à la demande, puis libéré.
// Arborescence Box FICTIVE (faux handles File System Access).
import assert from 'node:assert/strict';
import {APP_VERSION} from './js/config.js';
import {boxOpenFile} from './js/box-folder.js';
import {readFileSync} from 'node:fs';
let n=0; const eq=(a,b,m)=>{ assert.deepEqual(a,b,m); n++; }; const ok=(v,m)=>{ assert.ok(v,m); n++; };
eq(APP_VERSION,'3.13.2','version');
const file=name=>({kind:'file',name,async getFile(){ return {name,size:42}; }});
const dir=(name,kids)=>{ const m=new Map(kids.map(k=>[k.name,k])); return {kind:'directory',name,
  async *entries(){ yield* m.entries(); },
  async getDirectoryHandle(n){ const h=m.get(n); if(h?.kind!=='directory') throw new Error('NotFound'); return h; },
  async getFileHandle(n){ const h=m.get(n); if(h?.kind!=='file') throw new Error('NotFound'); return h; }}; };
const op=dir('00009010 - 75 - Opération fictive',[dir('Evaluation',[dir('CCTP',[file('CCTP_fictif.pdf')])])]);
const arch=dir('00009020 - 13 - Archivée fictive',[dir('Evaluation',[dir('Etude thermique',[file('RSET_fictif.pdf')])])]);
const root=dir('1 BEE Contrats',[op,dir('00 - Certifications réalisées - Archivage',[arch])]);
eq((await boxOpenFile(root,{folder:op.name,rel:'Evaluation/CCTP/CCTP_fictif.pdf'}))?.name,'CCTP_fictif.pdf','chemin import massif');
eq((await boxOpenFile(root,{folder:arch.name,rel:'Evaluation/Etude thermique/RSET_fictif.pdf'}))?.name,'RSET_fictif.pdf','dossier archivé');
eq((await boxOpenFile(root,{folder:'ancien nom',rel:'Evaluation/CCTP/CCTP_fictif.pdf',contract:'9010'}))?.name,'CCTP_fictif.pdf','dossier renommé : retrouvé par le contrat');
eq((await boxOpenFile(root,{rel:`${op.name}/Evaluation/CCTP/CCTP_fictif.pdf`}))?.name,'CCTP_fictif.pdf','chemin relatif (Charger depuis Box)');
eq(await boxOpenFile(root,{folder:op.name,rel:'Evaluation/CCTP/absent.pdf'}),null,'fichier absent');
const app=readFileSync('js/app.js','utf8');
ok(/function releaseBoxLoadedFiles/.test(app)&&/closeBetaErrorDialog\(\)\{[^\n]*releaseBoxLoadedFiles\(\)/.test(app),'libéré à la fermeture');
ok(/addEventListener\('close',\(\)=>\{ disposeBetaPdfPreview\(\); releaseBoxLoadedFiles\(\); \}\)/.test(app),'libéré aussi avec Échap');
console.log(`test_v3_10_0 : ${n} vérifications OK`);
