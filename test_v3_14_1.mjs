// ExtracTerre v3.14.1 — Clima-Win 4.8, édition « Résultats principaux Th-C-E ex » (étude RT existant multi-bâtiments,
// cadre standardisé par bâtiment, bibliothèque commune « Mur : … (bat.3-5) »). Document FICTIF.
import assert from 'node:assert/strict';
import {APP_VERSION,DEFAULT_SOURCE_RULES} from './js/config.js';
import {classifyDocument} from './js/classifier.js';
import {detectBuildings} from './js/buildings.js';
import {parseDocument} from './js/parsers.js';
import {analyzeDocuments} from './js/engine.js';
import {normalizeText} from './js/utils.js';
import {isClimaWinRtexStudy,climaWinStudyBuildingNames} from './js/climawin-etude.js';

let n=0; const eq=(a,b,m)=>{ assert.deepEqual(a,b,m); n++; }; const ok=(c,m)=>{ assert.ok(c,m); n++; };
eq(APP_VERSION,'3.14.2','version');
const mk=(name,pages)=>{ const ps=pages.map((ls,k)=>{ const lines=ls.map((t,i)=>({index:i,text:normalizeText(t),y:800-i*12,items:[{text:normalizeText(t),x:40}]})); return {page:k+1,text:lines.map(l=>l.text).join('\n'),lines}; });
  const read={kind:'pdf',pages:ps,text:ps.map(p=>p.text).join('\n\f\n'),pageCount:ps.length}; const c=classifyDocument(name,read.text,{kind:'pdf'});
  const d={id:name,name,read,familyMode:'auto',status:'ready',classification:{...c,automaticType:c.type},type:c.type}; d.buildings=detectBuildings(d); d.cachedOccurrences=parseDocument(d); return d; };
const H='Clima-Win 4.8 - licence : BE FICTIF';
const res=(num,shon,u,cep,cons,tic,co2)=>[H,'Étude : RÉSIDENCE DES TILLEULS','Résultats principaux Th-C-E ex','Conformité du bâtiment selon le moteur : 1.0.3',
  'Condition Satisfaite Bâtiment Usage SHONinit (m²) SHONproj. (m²) Surf. utile (m²)',`Cep_p <= Cepmax OUI BÂTIMENT N°${num} - PROJET résidentiel ${shon}`,
  'Calcul initial --- UBâtinit (W/m².K) UBâtproj (W/m².K) UBâtréf (W/m².K) UBâtbase (W/m².K) UBâtmax (W/m².K)',`Garde-fous conformes OUI ${u}`,
  'Tic conforme OUI Cepinit (Kweph/m²) Cepproj (Kweph/m²) Cepréf (Kweph/m²) Cep_p (Kwhep/m²) Cepmax (Kwhep/m²)',cep,
  'Comparatif des consommations en énergie primaire (kWhep/m²)','Chauffage Refroid. ECS Ventil. Aux. Eclair. PhotoV. Total',`projet ${cons}`,
  'Calcul de Tic','Ticinitial (°C) Ticprojet (°C) Ticréf (°C)',`Groupe N°${num}-CE1 ${tic}`];
const lab=(co2)=>[H,'Labels rénovation énergétique','Mention Effinergie Rénovation','Cep Cep corrigé CeprefBBC UBâtMax - 30% UBât','60.10 kWhep/m² 70.00 kWhep/m² 123.00 kWhep/m² 0.60 W/m².K 0.55 W/m².K',
  'Usage Consommation (kWhep/m²) Emissions CO2 (kgCO2/m²) Besoin couvert Enr (%)',...co2];
const cadre=(num,wall,floorCode,lg,energie)=>[`Dossier de contrôle - RÉSIDENCE DES TILLEULS`,`Données sur les parois principales (B_TIMENT N_${num} PROJET)`,'Parois opaques',
  'Type paroi Nature Libellé paroi Epaisseur Résistance Origine de Surface U U Poids U ref ai écart U','cm m .K/W2 alphanum m2 W/m .K2 W/m .K2 % W/m .K2 W/m .K2',
  `Parois mur M2 PROJET - Mur 16 4.8 Th-U ${wall} 0.52 0.19 12 0.36 -0.17`,'verticales extérieur Extérieur + ITE (bat.3-5)',
  'Parois mur M6 INITIAL - Mur 0 0 Th-U 4.10 0 4.27 2 0.36 3.91','verticales extérieur Extérieur non isolé',
  'Planchers rampants P2 PROJET - 20 5.00 Th-U 90.00 0.29 0.17 2 0.2 -0.03','hauts Plafond rampant',
  `Planchers autre ${floorCode} PROJET - 10 3.00 Th-U 200.00 0.67 0.27 9 0.27 -0.004`,`bas Plancher sur sous-sol - Bat.${num}`,
  'Parois vitrées','code avec/sans W/m .K2 - m2 W/m .K2 W/m .K2 % W/m .K2 W/m .K2','Fenêtre avec PROJET - PVC Th-U 120.5 2.75 1 17 1.8 -0.8','MENUISERIES PVC +',`VR - Bat.3-5`,
  'Fenêtre sans PROJET - FENÊTRES bois Th-U 6.1 2.65 1.46 1 1.8 -0.34','DE TOIT','Liaisons',
  `Données sur l'eau chaude sanitaire (B_TIMENT N_${num} PROJET)`,'Nombres d\'unités :','Initial Projet',`Nombre de logement ${lg} ${lg}`,'Type d\'énergie :','Initial Projet',
  `électrique à effet joule ${energie==='joule'?'oui oui':'non non'}`,`gaz ${energie==='gaz'?'oui oui':'non non'}`,'solaire non non','Type de production :',
  '3 - Projet : Nouveaux générateurs mis en place affectés au chauffage et à la production','sanitaire',`Bâtiment ou zones du bâtiment desservies - Tous BÂTIMENT N°${num} - PROJET`,
  'Type d\'énergie - Gaz','Mode de production (chauf/ECS/mixte) - Chauffage seul','Type de générateur - chaudière au gaz ou fioul','Dénomination commerciale du générateur - Chaudière X 200 Nombre de générateurs identiques - 1',
  'Puissance nominale unitaire kW 200','Catégorie de générateur à combustion - Si Générateur à condensation','Catégorie prise en référence - BT pompe à chaleur non'];
const lib=[[H,'2.11. Mur : M2 PROJET - Mur Extérieur + ITE (bat.3-5)','2 Paroi rénovée Rénové','7 Contact L\'extérieur','Composants de la paroi (de l\'intérieur vers l\'extérieur)',
  'Beton Béton plein armé 0.180 2.500 0.072 2160 130 1000','Isolant Polystyrène expansé graphité 0.160 0.033 4.800 16 60 1450',
  '2.24. Rampant : P2 PROJET - Plafond rampant','2 Paroi rénovée Rénové','Isolant Laine de verre 0.200 0.040 5.000 12 1 1030',
  '2.44. Plancher : S3 PROJET - Plancher sur sous-sol - Bat.3','2 Paroi rénovée Rénové','Beton Béton plein 0.160 2.000 0.080 2300 80 1000','Isolant Laine de roche 0.100 0.034 3.000 40 1 1030',
  '3.10. Menuiserie : PROJET - MENUISERIES PVC + VR - Bat.3-5','Type Fenêtre Uf Uf=1.40 W/m².K','Structure Menuiserie en PVC Psig Psig=0.060 W/m.K','Vitrage Double vitrage Référence Vitrage','Protection Volet roulant']];
const doc=mk('Etude RTexistant fictive - Résidence des Tilleuls.pdf',[
  res(3,'800.00 820.00 650.00','1.100 0.550 0.700 0.700 0.880','190.00 50.00 120.00 35.00 110.00','25.000 0.000 20.000 3.000 0.500 7.000 5.500 50.000','24.00 23.50 29.00'),
  lab(['Chauffage 25.00 5.00 0.00','Refroidissement 0.00 0.00 0.00','Production d\'eau chaude sanitaire 20.00 0.30 0.00','Ventilateurs 3.00 0.10 0.00','Eclairage 7.00 0.20 0.00','Auxiliaires 0.50 0.02 0.00']),
  res(5,'900.00 930.00 720.00','1.200 0.600 0.750 0.750 0.940','200.00 52.00 125.00 36.00 110.00','26.000 0.000 21.000 3.100 0.600 7.100 5.800 52.000','24.10 23.60 28.80'),
  lab(['Chauffage 26.00 5.20 0.00','Production d\'eau chaude sanitaire 21.00 0.30 0.00','Ventilateurs 3.10 0.10 0.00','Eclairage 7.10 0.20 0.00']),
  ...lib, cadre(3,'500.00','S3',12,'joule'), cadre(5,'640.00','S4',16,'gaz')]);

ok(isClimaWinRtexStudy(doc),'édition « Résultats principaux » reconnue');
eq(climaWinStudyBuildingNames(doc),['Batiment 3','Batiment 5'],'bâtiments lus sur les pages de résultats');
const r=analyzeDocuments([doc],structuredClone(DEFAULT_SOURCE_RULES));
const g=(b,f)=>r.finals.filter(o=>o.field===f&&o.building===b).map(o=>o.value)[0];
const B3='Bâtiment 3', B5='Bâtiment 5';
eq([g(B3,'cep_before'),g(B3,'cep'),g(B3,'cep_max')],[190,50,120],'Cep bât. 3');
eq([g(B5,'cep_before'),g(B5,'cep'),g(B5,'cep_max')],[200,52,125],'Cep bât. 5 (pas ceux du bât. 3)');
eq([g(B3,'ubat_before'),g(B3,'ubat_after'),g(B3,'ubat_ref')],[1.1,0.55,0.7],'Ubat bât. 3');
eq([g(B3,'tic'),g(B3,'tic_ref'),g(B5,'tic'),g(B5,'tic_ref')],[23.5,29,23.6,28.8],'Tic par bâtiment');
eq([g(B3,'cep_lighting'),g(B3,'cep_aux_vent'),g(B3,'cep_aux_dist')],[7,3,0.5],'postes du projet');
eq(g(B3,'ges'),5.62,'CO2 : somme des usages');
eq([g(B3,'wall_insulation_thickness'),g(B3,'wall_insulation_r'),g(B3,'wall_insulation')],[160,4.8,'PSE'],'mur principal (cadre) + isolant de la bibliothèque');
eq(g(B3,'wall_structure'),'Béton armé','structure du mur');
eq([g(B3,'roof_insulation_thickness'),g(B3,'roof_insulation_r')],[200,5],'toiture : rampant');
eq([g(B3,'floor_insulation_thickness'),g(B3,'floor_insulation_r'),g(B3,'floor_insulation')],[100,3,'Laine de roche'],'plancher bas du bâtiment (S3)');
eq([g(B3,'window_material'),g(B3,'window_shading'),g(B3,'window_glazing')],['PVC','Volet roulant','Double vitrage'],'menuiseries');
eq([g(B3,'housing_count'),g(B5,'housing_count')],[12,16],'logements par bâtiment (cadre ECS)');
eq([g(B3,'ecs_vector_after'),g(B3,'ecs')],['Électricité','Ballon électrique'],'ECS bât. 3 : effet Joule');
eq([g(B5,'ecs_vector_after'),g(B5,'ecs')],['Gaz',undefined],'ECS bât. 5 : gaz, mode non deviné');
eq([g(B3,'heating_vector_after'),g(B3,'heating_mode_after')],['Gaz','Chaudière condensation'],'générateur du projet (ligne « Type de générateur »)');
eq([g(B3,'cep_gas'),g(B3,'cep_electricity')],[25,30.5],'bât. 3 : ECS électrique comptée en électricité');
eq([g(B5,'cep_gas'),g(B5,'cep_electricity')],[47,10.8],'bât. 5 : chauffage + ECS gaz');
ok(!r.finals.some(o=>o.building==='Bâtiment unique'&&/^(cep|ubat|tic)/.test(o.field)),'aucun résultat sur « Bâtiment unique »');
// Édition classique inchangée : « Résultats du Th-C-E Ex » sans « Résultats principaux » → pas de bascule.
const legacy=mk('etude classique.pdf',[[ 'ClimaWin 2020','1. Bâtiment - RT pour l\'existant','Résultats du Th-C-E Ex','Cepinit Cepproj Cepref Cep_p Cepmax','OUI - 150.00 90.00 70.00 130.00']]);
eq(climaWinStudyBuildingNames(legacy),['Batiment'],'édition classique : chapitres « RT pour l’existant »');
console.log(`test_v3_14_1 : ${n} vérifications OK`);
