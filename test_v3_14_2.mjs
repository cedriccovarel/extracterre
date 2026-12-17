// ExtracTerre v3.14.2 — OCR : rubriques numérotées « 37 Surface habitable 20.18 m² » (contrôle de saisie Clima-Win) lues
// dans la couche texte (plus d'OCR de 224 pages propres) ; moteur OCR non créé → plus d'attente sans fin de la place OCR.
import assert from 'node:assert/strict';
import {APP_VERSION} from './js/config.js';
import {shouldOcrPdfPage} from './js/readers.js';
let n=0; const eq=(a,b,m)=>{ assert.deepEqual(a,b,m); n++; };
eq(APP_VERSION,'3.14.3','version');
const items=t=>t.split('\n').map(str=>({str}));
const page=['Clima-Win 4.8 - licence : BE FICTIF','Controle de la saisie du local: Sejour - Logement 12','No Caracteristique Valeur','1 Type Local chauffe',
  '32 Systeme d\'emission Radiateurs','37 Surface habitable 20.18 m²','38 Volume 50.45 m³','40 Ombrage par les masques Non','41 Inertie Lourde'].join('\n');
eq(shouldOcrPdfPage(page,items(page),'auto'),false,'rubrique numérotée avec valeur : pas d’OCR');
const noVal=page.replace('37 Surface habitable 20.18 m²','37 Surface habitable');
eq(shouldOcrPdfPage(noVal,items(noVal),'auto'),true,'en-tête sans valeur : OCR conservé');
const tab=['Surface habitable du batiment','Zone Logements','Batiment A'].join('\n');
eq(shouldOcrPdfPage(tab,items(tab),'auto'),true,'tableau SHAB sans ligne exploitable : OCR conservé (inchangé)');
console.log(`test_v3_14_2 : ${n} vérifications OK`);
