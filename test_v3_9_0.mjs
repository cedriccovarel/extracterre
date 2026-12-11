// ExtracTerre v3.9.0 — aides du questionnaire financier : saisie d'origine (unité, valeur, base), noms des « Autres dispositifs »,
// identifiants antérieurs à la V0.54. Questionnaire JSON FICTIF.
import assert from 'node:assert/strict';
import {APP_VERSION,DOC_TYPES} from './js/config.js';
import {analyzeEconomicData,ECONOMIC_FIELDS,ECONOMIC_FIELD_MAP} from './js/economics.js';
import {readFile} from './js/readers.js';
import {classifyDocument} from './js/classifier.js';
let n=0; const eq=(a,b,m)=>{ assert.deepEqual(a,b,m); n++; }; const ok=(v,m)=>{ assert.ok(v,m); n++; };
eq(APP_VERSION,'3.11.1','version');
ok(ECONOMIC_FIELD_MAP.aid_region_unit&&ECONOMIC_FIELD_MAP.aid_region_input.type==='number'&&ECONOMIC_FIELD_MAP.aid_region_base.type==='text','3 colonnes de saisie par aide');
ok(ECONOMIC_FIELD_MAP.aid_other_names,'colonne des autres dispositifs');
const ids=ECONOMIC_FIELDS.map(f=>f.key); eq(ids.indexOf('aid_region_unit'),ids.indexOf('aid_region_status')+1,'saisie juste après le statut');
const L=(o)=>({statut:'Accordée',...o});
const J={operation:{contrat:'00009003',numeroOperation:'OPE-009003',commune:'Ville Fictive'},
  financier:{montantTotalOperation:1000000,lignesValidees:[{source:'Manuel',lot:'Gros œuvre',categorie:'Travaux',montant:800000}]},
  aides:{statut:'yes',nombreLogements:20,referentielAides:'Catalogue Prestaterre V0.56',lignes:[
    L({categorie:'sub',aideId:'region',dispositif:'Région',porteur:'Région',mode:'pct',saisie:'5',base:'travaux',montant:40000,saisieLibelle:'5 % du montant travaux validé'}),
    L({categorie:'sub',aideId:'ap_plai',dispositif:'Aides à la pierre – subvention PLAI',porteur:'État',mode:'lgt',saisie:'12 000',nbLogements:'',montant:240000}),
    L({categorie:'sub',aideId:'departement',dispositif:'Département',porteur:'Département',mode:'pct',saisie:'10',base:'assiette',assiette:'150 000',montant:15000}),
    L({categorie:'sub',aideId:'fonds_vert',dispositif:'Fonds vert',porteur:'État',mode:'eur',saisie:'30 000',montant:30000}),
    L({categorie:'pret',aideId:'eco_pls',dispositif:'Éco-prêt logement social',porteur:'Établissements financiers',mode:'lgt',saisie:'10 000',nbLogements:'10',montant:100000}),
    L({categorie:'pret',aideId:'eco_pls',dispositif:'Éco-prêt logement social',porteur:'Établissements financiers',mode:'lgt',saisie:'15 000',nbLogements:'10',montant:150000,statut:'Demandée'}),
    L({categorie:'cee',aideId:'cee',dispositif:'CEE',porteur:'Acteurs privés',mode:'eur',saisie:'5 000',montant:5000}),
    L({categorie:'cee',aideId:'cee',dispositif:'CEE',porteur:'Acteurs privés',mode:'pct',saisie:'1',base:'total',montant:10000}),
    L({categorie:'revenu',aideId:'marges_locales',dispositif:'Marges locales bonifiées – majoration de loyer',porteur:'Intercommunalité / commune',mode:'marge',saisie:'4',assiette:'60 000',montant:2400,margeLocale:{tauxMajorationLoyer:4,loyerAnnuelReference:60000}}),
    L({categorie:'sub',aideId:'autre',dispositif:'Programme régional fictif',porteur:'Région',mode:'eur',saisie:'7 000',montant:7000}),
    L({categorie:'autre',aideId:'autre',dispositif:'Fondation fictive',porteur:'Acteurs privés',mode:'eur',saisie:'3 000',montant:3000}),
    // Anciens identifiants (≤ V0.53) et dispositif retiré.
    L({categorie:'pret',aideId:'phb',dispositif:'',porteur:'Établissements financiers',montant:50000}),
    L({categorie:'',nature:'CEE / prime',aideId:'cee_cdp_chauffage',dispositif:'',porteur:'',montant:2000}),
    L({categorie:'sub',aideId:'caf',dispositif:'',porteur:'',montant:1000})
  ]}};
const read=await readFile({name:'OPE-009003_questionnaire.json',size:3000,text:async()=>JSON.stringify(J)});
const cl=classifyDocument('OPE-009003_questionnaire.json',read.text,{kind:'json'});
const doc={id:'j3',name:'OPE-009003_questionnaire.json',read,type:cl.type,classification:{...cl,automaticType:cl.type},buildings:{names:['Bâtiment unique']},status:'ready'};
eq(cl.type,DOC_TYPES.FINANCIAL,'classé questionnaire');
const v=analyzeEconomicData([doc],'',{}).values;
eq([v.aid_region_unit,v.aid_region_input,v.aid_region_base],['%',5,'montant travaux validé'],'% du montant travaux');
eq([v.aid_departement_unit,v.aid_departement_input,v.aid_departement_base],['%',10,'assiette spécifique (150 000 €)'],'% d’une assiette');
eq([v.aid_ap_plai_unit,v.aid_ap_plai_input,v.aid_ap_plai_base],['€ / logement',12000,'20 logements'],'€ / logement, logements de l’opération');
eq([v.aid_fonds_vert_unit,v.aid_fonds_vert_input,v.aid_fonds_vert_base],['€',30000,undefined],'montant en €');
eq([v.aid_eco_pls,v.aid_eco_pls_unit,v.aid_eco_pls_input,v.aid_eco_pls_base,v.aid_eco_pls_status],[250000,'€ / logement',25000,'10 logements','Accordée ; Demandée'],'deux tranches même unité : additionnées');
eq([v.aid_cee_unit,v.aid_cee_input,v.aid_cee_base],['Plusieurs unités',undefined,'5 000 € ; 1 % (coût total de l’opération) ; 2 000 €'],'tranches d’unités différentes : détail');
eq([v.aid_marges_locales_unit,v.aid_marges_locales_input,v.aid_marges_locales_base],['% de majoration de loyer',4,'loyer annuel de référence 60 000 €'],'marge locale');
eq(v.aid_other_names,'Programme régional fictif (Région, Subvention) ; Fondation fictive (Acteurs privés, Autre) ; CAF (crèches, EAJE) (Organismes sociaux, Subvention)','noms des autres dispositifs');
eq([v.aid_prets_bdt,v.aid_cee],[50000,17000],'anciens identifiants regroupés (phb → autres prêts BdT, cee_cdp_chauffage → CEE)');
eq(v.aid_autre,11000,'dispositif retiré → Autre');
eq(v.aidcat_cee,17000,'ancienne ligne sans catégorie : nature « CEE / prime »');
// Ancien JSON sans « mode » : relu dans la phrase de calcul.
const J2={...J,aides:{...J.aides,lignes:[L({categorie:'sub',aideId:'region',dispositif:'Région',porteur:'Région',montant:40000,saisieLibelle:'5 % du montant travaux validé'}),
  L({categorie:'sub',aideId:'ap_plus',dispositif:'x',porteur:'État',montant:24000,saisieLibelle:'1 200 € / logement × 20 logement(s)'})]}};
const r2=await readFile({name:'b_questionnaire.json',size:2000,text:async()=>JSON.stringify(J2)});
const v2=analyzeEconomicData([{...doc,id:'j4',read:r2}],'',{}).values;
eq([v2.aid_region_unit,v2.aid_region_input,v2.aid_ap_plus_unit,v2.aid_ap_plus_input,v2.aid_ap_plus_base],['%',5,'€ / logement',1200,'20 logements'],'saisie relue dans la phrase de calcul');
console.log(`v3.11.0 — ${n} vérifications OK (questionnaire fictif)`);
