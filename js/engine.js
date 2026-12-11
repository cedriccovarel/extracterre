import {STRUCTURE_CLASS_FIELDS,structuralClass,FIELD_DEFS,FIELD_MAP,FIELD_TAGS,REQUIRED_RSET_FIELDS,REQUIRED_RE2020_RSET_FIELDS,REQUIRED_RT2012_RSET_FIELDS,DOC_TYPES,MIN_RETAINED_CONFIDENCE,MIN_REVIEW_CONFIDENCE,DEFAULT_SOURCE_RULES,matchFieldByHeader} from './config.js';
import {sourceTier,sourceRank} from './routing.js';
import {formatValue,normLower,normalizeText,scoreTokens,unique,numbersIn,maskNonDataNumerics,normalizeGlazingType} from './utils.js';
import {LEARNED_RANKING,learnedPick,learnedFill} from './classement-appris.js';
import {BLD_READ,DH_READ,repairBuildingName,operationNameFromFiles,detectBuildings,isGarbageBuildingName,buildingMergeKey,buildingCoreId,buildingQualifiedCore,buildingSimilarity,canonicalBuilding,buildingForPosition} from './buildings.js';
import {parseDocument,parseRsetOperationAddress,coolingContextKept} from './parsers.js';
import {ENV_READ} from './envelope-rules.js';
import {INSULATION_LIBRARY_VARIANT_COUNT,CORE_INSULATION_VARIANT_COUNT} from './insulation-library.js';
import {buildProjectTags} from './tags.js';
import {classifyDocument} from './classifier.js';
import {shouldOcrPdfPage} from './readers.js';
import {applyLearningBoosts} from './learning-memory.js';
import {applyCoherenceChecks} from './coherence.js';
import {cleanRoofStructure} from './plancher-haut.js';
import {badLabelStructure,sanitizeOccurrence} from './sanity.js';
import {isClimaWinInputReport} from './climawin.js';
import {autoFamiliesForType,resolveDocumentFamilies,DOCUMENT_FAMILIES} from './parsers.js';

const BUILDING_SCOPED_FAMILIES=new Set(['confort d\'ete','performance energetique','carbone','dpe']);
export function isBuildingScopedField(field){
  if(['shab','housing_count','construction_year'].includes(field)) return true;
  // v2.23.3 — un CCTP / descriptif d'opération qui prévoit des brasseurs vaut pour chaque bâtiment sans valeur propre (type et
  // présence) ; le nombre reste propre à chaque bâtiment.
  if(field==='fan_type'||field==='fan_presence') return false;
  const fam=normLower(FIELD_MAP[field]?.family||'');
  return BUILDING_SCOPED_FAMILIES.has(fam);
}
function valueKey(v){ return typeof v==='number'?v.toFixed(6):normLower(v); }
// v2.3.10 — secondarySourceOk : un parseur dédié déclare qu'une valeur précise (ex. « Nom du projet » d'une calculette
// BBCA) vaut source secondaire, même si ce type de document n'est pas listé pour le champ (jamais s'il y est interdit).
// v2.10.0 — parois verticales ITI / ITE : chaque valeur d'isolant de mur est recopiée côté intérieur ou extérieur quand son
// extrait le dit sans ambiguïté (mention explicite ITE/ITI d'abord, indices « doublage » / « bardage » ensuite) ; sinon rien.
const WALL_SIDE_FIELDS={wall_insulation:'insulation',wall_insulation_thickness:'thickness',wall_insulation_r:'r'};
const ITE_STRONG=/\bITE\b|isol(?:ation|ant)s?\s+(?:thermique\s+)?(?:(?:par|a|à|de|depuis)\s+l['’]\s*)?ext[ée]rieur|\bETICS\b|enduit\s+sur\s+isolant|mur\s+manteau/i;
const ITI_STRONG=/\bITI\b|isol(?:ation|ant)s?\s+(?:thermique\s+)?(?:(?:par|a|à|de|depuis)\s+l['’]\s*)?int[ée]rieur/i;
const ITE_WEAK=/bardage|v[êe]ture|v[êe]tage/i, ITI_WEAK=/doublage|contre[- ]cloison|plaque\s+de\s+pl[âa]tre/i;
export function wallInsulationSide(text=''){
  const e=ITE_STRONG.test(text), i=ITI_STRONG.test(text); if(e!==i) return e?'ite':'iti'; if(e&&i) return null;
  const we=ITE_WEAK.test(text), wi=ITI_WEAK.test(text); return we!==wi?(we?'ite':'iti'):null;
}
// L'extrait joint la ligne et ses voisines (« a | b ») : on juge d'abord la seule ligne qui porte la valeur.
function wallSideOf(o){
  const ex=String(o.excerpt||''), v=o.value;
  const has=typeof v==='number'?(seg=>numbersIn(seg).some(x=>Math.abs(x-v)<1e-6||Math.abs(x*10-v)<1e-6)):(seg=>normLower(seg).includes(normLower(v)));
  const own=ex.split(' | ').filter(has);
  if(own.length===1) return wallInsulationSide(own[0]);
  return wallInsulationSide(ex);
}
export function withWallSides(raw){
  const out=[...raw];
  for(const o of raw){ const part=WALL_SIDE_FIELDS[o?.field]; if(!part) continue; const side=wallSideOf(o); if(side) out.push({...o,field:`wall_${side}_${part}`,wallSideFrom:o.field}); }
  return out;
}
// v2.12.1 — un DH lu avec son type de zone (colonne « Trav. » du RSET, XML Is_Traversant, fiche collée) alimente aussi DH ZT / DH ZNT.
export function withDhZones(raw){ return [...raw,...raw.filter(o=>o?.field==='dh'&&(o.dhZone==='zt'||o.dhZone==='znt')).map(o=>({...o,field:`dh_${o.dhZone}`}))]; }
// v2.13.0 — DPE sans phase indiquée (présumé avant travaux) : il décrit l'après quand un autre document du même bâtiment
// est explicitement l'état initial (« Bâtiment J - EI.pdf » et « Bâtiment J.pdf »).
const DPE_AFTER={dpe_energy_before:'dpe_energy_after',dpe_ges_before:'dpe_ges_after',heating_vector_before:'heating_vector_after',ecs_vector_before:'ecs_vector_after',ventilation_before:'ventilation'};
export function withDpePhases(raw){
  const explicit=new Set(raw.filter(o=>o&&!o.dpePhaseGuess&&/^dpe_(?:energy|ges)_before$/.test(o.field)).map(o=>`${o.building}|${o.docId}`));
  const hasBefore=(o)=>[...explicit].some(k=>k.startsWith(`${o.building}|`)&&k!==`${o.building}|${o.docId}`);
  return raw.map(o=>{ if(!o?.dpePhaseGuess||!hasBefore(o)) return o; if(DPE_AFTER[o.field]) return {...o,field:DPE_AFTER[o.field],dpePhaseGuess:false,provenanceNote:`${o.provenanceNote||''} Passé en après travaux : un autre document du bâtiment est l’état initial.`.trim()};
    return o; });
}
export function routeAndDeduplicate(raw,rules){
  // Normalisation transversale : quelle que soit la source (RSET, CCTP, Excel, manuel),
  // le résultat Menuiseries vitrage privilégie la composition technique 4.16.4 Ar.
  const learnedRaw=applyLearningBoosts(withDhZones(withWallSides(withDpePhases(raw))));
  const normalizedRaw=learnedRaw.map(o=>o?.field==='window_glazing'?{...o,value:normalizeGlazingType(o.value)||o.value}:o)
    // v3.4.3 — structure / planchers / parois verticales : valeur de la liste Prestaterre, détail lu gardé en note.
    .map(o=>{ if(!o||!STRUCTURE_CLASS_FIELDS.has(o.field)||o.userValidated) return o; const c=structuralClass(o.value); if(!c) return null; if(c===o.value) return o;
      return {...o,value:c,valueDetail:o.value,provenanceNote:[o.provenanceNote,`Détail lu : ${o.value}.`].filter(Boolean).join(' ')}; }).filter(Boolean);
  // v3.4.3 — parois verticales d'un même bâtiment lues à la fois en maçonnerie et en béton armé : la maçonnerie (façade) passe
  // devant le béton (refends, pignons, voiles des parties communes), comme le retiennent les évaluateurs.
  { const masonry=new Set(normalizedRaw.filter(o=>o.field==='wall_structure'&&o.value==='Maçonnerie'&&!o.userValidated).map(o=>o.building));
    for(let k=0;k<normalizedRaw.length;k++){ const o=normalizedRaw[k]; if(o.field==='wall_structure'&&o.value==='Béton armé'&&!o.userValidated&&masonry.has(o.building)) normalizedRaw[k]={...o,confidence:Math.max(0,(o.confidence||0)-0.08),provenanceNote:[o.provenanceNote,'Maçonnerie lue aussi pour ce bâtiment : retenue en priorité.'].filter(Boolean).join(' ')}; } }
  let routed=normalizedRaw.map(o=>({...o,sourceTier:o.userValidated?'main':(o.secondarySourceOk&&sourceTier(o.field,o.docType,rules)==='unrouted'?'secondary':sourceTier(o.field,o.docType,rules)),sourceRank:o.userValidated?-1:sourceRank(o.field,o.docType,rules)})).map(o=>{ if(o.userValidated) return {...o,confidence:1,sourceTier:'main',sourceRank:o.manualDefinitive?-2:-1}; const adj=o.libraryDerived?(o.sourceTier==='main'?0:o.sourceTier==='secondary'?-0.03:o.sourceTier==='forbidden'?-0.5:-0.10):(o.sourceTier==='main'?0.05:o.sourceTier==='secondary'?-0.03:o.sourceTier==='forbidden'?-0.5:-0.10); return {...o,confidence:Math.max(0,Math.min(1,o.confidence+adj))}; });
  const agreement=new Map();
  for(const o of routed){ const k=[o.field,valueKey(o.value),o.building].join('|'); if(!agreement.has(k)) agreement.set(k,new Set()); agreement.get(k).add(o.docId); }
  routed=routed.map(o=>{ const n=agreement.get([o.field,valueKey(o.value),o.building].join('|'))?.size||1; const boost=n>=3?0.05:n>=2?0.03:0; return {...o,confidence:Math.max(0,Math.min(1,o.confidence+boost)),agreementSources:n}; });
  // v2.3 — la mémoire d'apprentissage peut faire remonter un candidat en tête de la file « À vérifier »,
  // mais elle ne peut jamais être, à elle seule, la raison du franchissement du seuil de remplissage automatique.
  routed=routed.map(o=>{ const b=Number(o.learningBoost)||0; if(b>0&&!o.userValidated&&o.confidence>=MIN_RETAINED_CONFIDENCE&&o.confidence-b<MIN_RETAINED_CONFIDENCE) return {...o,confidence:MIN_RETAINED_CONFIDENCE-0.001,learningCappedForReview:true}; return o; });
  // v2.3.5 — plafond explicite posé par un parseur (valeur à faire valider) : aucun bonus ne le franchit.
  routed=routed.map(o=>Number.isFinite(o.reviewCap)&&!o.userValidated&&o.confidence>o.reviewCap?{...o,confidence:o.reviewCap}:o);
  const seen=new Map();
  for(const o of routed){ const k=[o.field,valueKey(o.value),o.building,o.docId,o.page,o.excerpt].join('|'); const prev=seen.get(k); if(!prev||o.confidence>prev.confidence) seen.set(k,o); }
  return [...seen.values()];
}


function resolveManualBuilding(name,manual={}){
  let cur=name, guard=0;
  while(manual?.[cur] && manual[cur]!==cur && guard++<12) cur=manual[cur];
  return manual?.[cur]||cur;
}

export function buildBuildingGrouping(docs,rawOccurrences=[],manualOverrides={}){
  const docNames=unique(docs.flatMap(d=>d.buildings?.names||[])).filter(Boolean);
  const occNames=unique(rawOccurrences.map(o=>o.building)).filter(Boolean);
  const names=unique([...docNames,...occNames]).filter(b=>b!=='Bâtiment unique');
  const authoritative=unique(docs.filter(d=>[DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSENV].includes(d.type)).flatMap(d=>d.buildings?.names||[])).filter(b=>b&&b!=='Bâtiment unique');
  const aliasMap={}; const modes={};
  // v2.7.5 — bâtiments d'un collage libre : créés tels quels, jamais rattachés automatiquement à un autre bâtiment.
  const pinned=new Set(rawOccurrences.filter(o=>o?.pinnedBuilding&&o.building).map(o=>o.building));

  const authByCore=new Map();
  for(const a of authoritative){ const c=buildingCoreId(a); if(!c) continue; const list=authByCore.get(c)||[]; list.push(a); authByCore.set(c,list); }
  const allByKey=new Map();
  for(const n of names){ const k=buildingMergeKey(n); if(!k) continue; const list=allByKey.get(k)||[]; list.push(n); allByKey.set(k,list); }

  for(const n of names){
    if(pinned.has(n)&&!manualOverrides?.[n]){ aliasMap[n]=n; modes[n]='collage'; continue; }
    let target=n, mode='distinct';
    const core=buildingCoreId(n), key=buildingMergeKey(n);
    const auth=core?authByCore.get(core)||[]:[];
    if(auth.length===1){ target=auth[0]; mode=target===n?'rset-master':'auto-rset'; }
    else if(key && (allByKey.get(key)||[]).length>1){
      const group=allByKey.get(key); const master=group.find(x=>authoritative.includes(x))||group.slice().sort((a,b)=>a.length-b.length)[0];
      target=master; mode=target===n?'auto-master':'auto-exact';
    }
    const manualTarget=manualOverrides?.[n]||manualOverrides?.[target];
    if(manualTarget){ target=resolveManualBuilding(manualTarget,manualOverrides); mode='manual'; }
    aliasMap[n]=target;
    modes[n]=mode;
  }

  // v2.19.0 — « Bâtiment 1 Est » rejoint « Bâtiment 1 » quand ce bâtiment existe tel quel (même identifiant, suivi de mots
  // seulement : orientation, aile, partie…). Sans « Bâtiment 1 » seul, « 1 Est » et « 1 Ouest » restent distincts (proposés).
  { const plain=new Map(); for(const n of names){ const k=buildingMergeKey(n); if(k&&/^(?:[a-z]{1,3}\d{0,3}|\d{1,4})$/.test(k)&&!plain.has(buildingCoreId(n))) plain.set(buildingCoreId(n),n); }
    for(const n of names){ if(modes[n]!=='distinct'||aliasMap[n]!==n) continue; const c=buildingQualifiedCore(n); const p=c?plain.get(c):null;
      if(p&&p!==n){ aliasMap[n]=aliasMap[p]||p; modes[n]='auto-qualificatif'; } } }
  // v3.14.0 — même nom écrit autrement : espaces, parenthèses, « * », « & » perdus ou ajoutés selon le document (« Bâtiment 21 T4
  // ALOT 3 » = « Bâtiment 2 (1*T4 A) LOT 3 »). Regroupés seulement si les lettres et chiffres sont strictement identiques et au
  // moins 6 (« Bâtiment 1-2 » et « Bâtiment 12 » restent distincts). Fusions manuelles et collages jamais modifiés.
  { const fixed=n=>modes[n]==='manual'||modes[n]==='collage';
    const compact=n=>normalizeText(n).toLowerCase().replace(/^\s*(?:identifiant\s+)?(?:batiment|bâtiment|bat|bât)\.?/i,'').replace(/[^a-z0-9]+/g,'');
    const byC=new Map(); for(const n of names){ if(fixed(n)) continue; const t=aliasMap[n]; const c=compact(t); if(c.length<6) continue; const set=byC.get(c)||new Set(); set.add(t); byC.set(c,set); }
    for(const set of byC.values()){ if(set.size<2) continue; const ts=[...set]; const master=ts.find(t=>authoritative.includes(t)&&/[\s(]/.test(t.replace(/^\S+\s+\S+/,'')))||ts.slice().sort((x,y)=>(y.match(/[\s()*&]/g)||[]).length-(x.match(/[\s()*&]/g)||[]).length||x.localeCompare(y))[0];
      for(const n of names){ if(!fixed(n)&&set.has(aliasMap[n])&&aliasMap[n]!==master){ aliasMap[n]=master; modes[n]='auto-ecriture'; } } } }
  // v3.14.0 — « Bâtiment 2 » seul et UNE seule version détaillée du même identifiant (« Bâtiment 2 (1*T4 A) LOT 3 ») : même
  // bâtiment, regroupé sous le nom détaillé quand la précision est entre parenthèses. Plusieurs versions détaillées (« 2 Est », « 2 Ouest ») → rien (rapprochement proposé).
  { const fixed=n=>modes[n]==='manual'||modes[n]==='collage'; const ID=/^(?:[a-z]{1,3}\d{0,3}|\d{1,4})$/;
    const targets=unique(names.map(n=>aliasMap[n]));
    for(const t of targets){ const k=buildingMergeKey(t); if(!k||!ID.test(k)) continue; const id=buildingCoreId(t);
      if(names.some(n=>aliasMap[n]===t&&fixed(n))) continue;
      const det=targets.filter(u=>u!==t&&buildingCoreId(u)===id&&buildingMergeKey(u).startsWith(`${k} `)); if(det.length!==1) continue;
      // précision entre parenthèses juste après l'identifiant (« Bâtiment 2 (1*T4 A) LOT 3 ») : sinon simple proposition
      // (mesure 2 324 opérations : « E - HIBISCUS », « B-D-E-F », « A/B », « 02_03_07 » seraient de faux regroupements).
      const after=String(det[0]).replace(/^\s*(?:identifiant\s+)?(?:b[aâ]timent|b[aâ]t)\.?\s*[:\-]?\s*/i,'').replace(/^[A-Za-z]{0,3}\d{0,4}/,''); if(!/^\s*\([^)]*\)/.test(after)) continue;
      if(names.some(n=>aliasMap[n]===det[0]&&modes[n]==='collage')) continue;
      for(const n of names) if(aliasMap[n]===t){ aliasMap[n]=det[0]; modes[n]='auto-identifiant'; } } }
  // v2.4.0 — logement isolé (« Logement 30 » d'un DPE ou d'un récapitulatif) rattaché au groupe de logements qui le cite
  // (« Logements 30 et 31 », « Logements 28 à 31 ») quand un seul groupe le contient.
  { const one=n=>{ const m=normalizeText(n).match(/^(?:b[aâ]timent\s+)?(?:logement|lgt|maison)s?\.?\s*n?°?\s*(\d+)$/i); return m?Number(m[1]):null; };
    const grp=n=>{ const m=normalizeText(n).match(/^(?:b[aâ]timent\s+)?logements?\s+(\d+)\s*(et|a|à|-)\s*(\d+)$/i); return m?{a:Number(m[1]),b:Number(m[3]),et:/et/i.test(m[2])}:null; };
    const groups=names.map(n=>({n,g:grp(n)})).filter(z=>z.g);
    if(groups.length) for(const n of names){ if(modes[n]==='manual'||aliasMap[n]!==n) continue; const k=one(n); if(k===null) continue;
      const hit=groups.filter(({g})=>g.et?(k===g.a||k===g.b):(k>=Math.min(g.a,g.b)&&k<=Math.max(g.a,g.b))); if(hit.length===1){ aliasMap[n]=hit[0].n; modes[n]='auto-groupe'; } } }
  // Une cible manuelle peut elle-même correspondre à une variante typographique d'un maître RSET.
  for(const [n,t0] of Object.entries(aliasMap)){
    let t=resolveManualBuilding(t0,manualOverrides);
    const core=buildingCoreId(t), auth=core?authByCore.get(core)||[]:[];
    if(modes[n]!=='manual'&&modes[n]!=='collage'&&auth.length===1) t=auth[0];
    aliasMap[n]=t;
  }

  const canonicalNames=unique(names.map(n=>aliasMap[n]||n));
  const suggestions=[];
  for(let i=0;i<canonicalNames.length;i++) for(let j=i+1;j<canonicalNames.length;j++){
    const a=canonicalNames[i], b=canonicalNames[j], score=buildingSimilarity(a,b);
    if(!(score>=.72 && (score<.98||buildingMergeKey(a)!==buildingMergeKey(b)))) continue;
    // v3.14.0 — pas de rapprochement entre identifiants différents (« Bâtiment 1 » ↔ « Bâtiment 10 », « MI 01-02 » ↔ « MI 10-11 »,
    // « LOT 18 » ↔ « LOT 59 ») : les deux noms portent des numéros et aucun des deux jeux de numéros ne contient l'autre.
    const ca=buildingCoreId(a), cb=buildingCoreId(b), ID=/^(?:[a-z]{1,3}\d{0,3}|\d{1,4})$/; if(ID.test(ca)&&ID.test(cb)&&ca!==cb) continue;
    const nums=x=>new Set((normalizeText(x).match(/\d+/g)||[]).map(Number)); const na=nums(a), nb=nums(b);
    if(na.size&&nb.size&&![...na].every(v=>nb.has(v))&&![...nb].every(v=>na.has(v))) continue;
    suggestions.push({a,b,score:Math.min(score,.97)});
  }
  suggestions.sort((a,b)=>b.score-a.score);
  const aliases=names.map(source=>({source,target:aliasMap[source]||source,mode:modes[source]||'distinct'}));
  return {aliasMap,aliases,authoritative,canonicalNames,suggestions,manualOverrides:{...manualOverrides}};
}

// v2.42.0 — règle B (validée 17/11/2026) : à type de document égal, l'indice le plus élevé du nom de fichier l'emporte
// (« ind C » > « ind A », « v1.8 » > « v1.6 ») ; une date dans le nom de fichier n'est pas un critère (souvent la date d'envoi).
export function docIndice(name){
  const n=String(name||'').toUpperCase().replace(/\.[A-Z0-9]{2,4}$/,'');
  let m=n.match(/(?:^|[^A-Z0-9])IND(?:ICE)?[\s._-]*([A-Z])(?![A-Z0-9])/); if(m) return m[1].charCodeAt(0)-64;
  m=n.match(/(?:^|[^A-Z0-9])IND(?:ICE)?[\s._-]*(\d{1,2})(?![0-9])/); if(m) return Number(m[1]);
  m=n.match(/(?:^|[^A-Z0-9])V(\d{1,2})(?:[._](\d{1,2}))?(?![0-9])/); if(m) return Number(m[1])+(m[2]?Number(m[2])/100:0);
  m=n.match(/(?:^|[^A-Z0-9])(\d{1,2})[._](\d{1,2})(?=$|[^0-9A-Z])/); if(m&&/NOTICE|ETUDE|RSET|RSEE|NOTE/.test(n)) return Number(m[1])+Number(m[2])/100;
  return null;
}
// v2.42.0 — règle A (validée 17/11/2026) : document d'ancrage. Pour un bâtiment dont Salesforce (valeurs collées, définitives)
// donne le Bbio ET le Cep, le document dont les valeurs concordent (1 %) est la version retenue par Salesforce : il devient
// la source prioritaire des autres données de ce bâtiment (DH, Tic, IC, Ubât…), parmi les sources principales du champ.
const ANCHOR_FIELDS=['bbio','cep'];
function anchorDocs(occurrences){
  const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=0.011*Math.max(1,Math.abs(b));
  const ref=new Map(), byDoc=new Map();
  for(const o of occurrences){ if(!ANCHOR_FIELDS.includes(o.field)) continue; const b=o.building||'Bâtiment unique', v=Number(o.value);
    if(o.manualDefinitive){ if(!ref.has(b)) ref.set(b,{}); ref.get(b)[o.field]??=v; continue; }
    if(!o.docId) continue; const k=`${b}|${o.docId}`; if(!byDoc.has(k)) byDoc.set(k,{b,docId:o.docId,vals:{}}); (byDoc.get(k).vals[o.field]??=[]).push(v); }
  const out=new Map();
  for(const {b,docId,vals} of byDoc.values()){ const r=ref.get(b)||(ref.size===1&&b==='Bâtiment unique'?[...ref.values()][0]:null); if(!r||!ANCHOR_FIELDS.every(f=>Number.isFinite(r[f]))) continue;
    if(ANCHOR_FIELDS.every(f=>(vals[f]||[]).some(v=>close(v,r[f])))){ if(!out.has(b)) out.set(b,new Set()); out.get(b).add(docId); } }
  return out;
}
function mappedBuilding(name,grouping){
  if(name==='Bâtiment unique') return name;
  return grouping?.aliasMap?.[name]||name;
}

export function consolidate(docs,occurrences,rules,operationName='',grouping=null){
  const operation=operationName||operationNameFromFiles(docs);
  const detected=unique(docs.flatMap(d=>(d.buildings?.names||['Bâtiment unique']).map(b=>mappedBuilding(b,grouping))));
  const fromOcc=unique(occurrences.map(o=>o.building)).filter(Boolean);
  const explicit=unique([...detected,...fromOcc]).filter(b=>b!=='Bâtiment unique');
  const buildings=explicit.length?explicit:['Bâtiment unique'];
  const finals=[]; const rows=[];

  // Index field+bâtiment : l'ancienne consolidation refiltrait toutes les occurrences pour chacun
  // des champs et chacun des bâtiments. Avec plusieurs centaines de dossiers cela pouvait
  // bloquer le thread principal plusieurs secondes.
  const byFieldBuilding=new Map();
  for(const o of occurrences){
    const key=`${o.field}|${o.building||'Bâtiment unique'}`;
    const list=byFieldBuilding.get(key); if(list) list.push(o); else byFieldBuilding.set(key,[o]);
  }
  // v2.3 — une valeur non attribuée à un bâtiment ne remplit plus silencieusement tous les bâtiments.
  // Pour les indicateurs propres à un bâtiment (performance, confort d'été, carbone, DPE, surface,
  // logements), elle est réservée à la file « À vérifier » dès que l'opération compte plusieurs bâtiments.
  // Pour les autres champs (enveloppe, systèmes, administratif), elle reste utilisable mais une valeur
  // attribuée au bâtiment l'emporte toujours, quel que soit le rang de la source.
  const multiBuilding=buildings.length>1;
  const anchors=anchorDocs(occurrences); // règle A
  const indiceOf=new Map(docs.map(d=>[d.id,docIndice(d.name)]));
  const candidatesFor=(field,building)=>{
    const exact=byFieldBuilding.get(`${field}|${building}`)||[];
    if(building==='Bâtiment unique') return exact;
    const global=byFieldBuilding.get(`${field}|Bâtiment unique`)||[];
    if(!global.length) return exact;
    if(multiBuilding&&isBuildingScopedField(field)) return exact;
    return exact.concat(global.map(o=>({...o,_globalCandidate:true})));
  };

  for(const building of buildings){
    const row={building};
    for(const f of FIELD_DEFS){
      if(f.key==='building') continue;
      const candidates=candidatesFor(f.key,building).filter(o=>o.sourceTier!=='forbidden');
      if(!candidates.length) continue;
      const eligible=candidates.filter(o=>o.confidence>=MIN_RETAINED_CONFIDENCE);
      const main=eligible.filter(o=>o.sourceTier==='main'); const secondary=eligible.filter(o=>o.sourceTier==='secondary');
      // v1.1.13 : une source non routée ne remplit plus automatiquement le tableau final.
      // Elle reste disponible dans la file « À vérifier » pour éviter les faux positifs.
      let pool=main.length?main:secondary;
      // v3.0.2 — levier 4 : aucune lecture à 90 % ; lecture d'une source autorisée retenue si sa précision mesurée le permet.
      if(!pool.length&&ENGINE_OPTIONS.classementAppris!==false){ const fill=learnedFill(f.key,candidates.filter(o=>!o.manualDefinitive)); if(fill) pool=[{...fill,learnedFill:true,provenanceNote:`${fill.provenanceNote?fill.provenanceNote+' ':''}Retenue malgré une confiance < 90 % : précision mesurée suffisante sur le banc Salesforce.`}]; }
      if(!pool.length) continue;
      // v2.7.6 — donnée saisie/collée manuellement : définitive, aucune source documentaire ni règle (DH, RSET direct) ne la remplace.
      { const definitive=pool.filter(o=>o.manualDefinitive); if(definitive.length) pool=definitive; }
      const insulationField=/^(?:wall|floor|roof)_insulation(?:_|$)/.test(f.key);
      const directRset=insulationField?pool.filter(o=>!o.libraryDerived&&[DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.RSEE_RE2020].includes(o.docType)):[];
      if(directRset.length) pool=directRset;
      else { const directPool=pool.filter(o=>!o.libraryDerived); if(directPool.length) pool=directPool; }
      pool=[...pool].sort((a,b)=>{
        const ag=a._globalCandidate?1:0, bg=b._globalCandidate?1:0; if(ag!==bg) return ag-bg;
        { const A=anchors.get(building); if(A&&!ANCHOR_FIELDS.includes(f.key)){ const aa=A.has(a.docId)?0:1, ba=A.has(b.docId)?0:1; if(aa!==ba) return aa-ba; } }
        const ar=Number.isFinite(a.sourceRank)?a.sourceRank:sourceRank(f.key,a.docType,rules), br=Number.isFinite(b.sourceRank)?b.sourceRank:sourceRank(f.key,b.docType,rules);
        if(ar!==br) return ar-br;
        const ah=Number.isFinite(a.hierarchyRank)?a.hierarchyRank:50, bh=Number.isFinite(b.hierarchyRank)?b.hierarchyRank:50;
        if(ah!==bh) return ah-bh;
        if(a.docType&&a.docType===b.docType&&a.docId!==b.docId){ const ai=indiceOf.get(a.docId), bi=indiceOf.get(b.docId); if(ai!=null&&bi!=null&&ai!==bi) return bi-ai; } // règle B
        // v2.3.3 — plusieurs versions d'une même étude : la date d'étude la plus récente l'emporte (à rang égal).
        const ad=Date.parse(a.studyDate||''), bd=Date.parse(b.studyDate||''); if(Number.isFinite(ad)&&Number.isFinite(bd)&&Math.abs(ad-bd)>36e5) return bd-ad;
        if(f.key==='shab'){ const ap=Number(a.surfacePriority)||0, bp=Number(b.surfacePriority)||0; if(ap!==bp) return bp-ap; }
        return b.confidence-a.confidence;
      });
      let chosen=pool[0];
      // v3.0.2 — classement appris (banc Salesforce) : départage net mesuré ; jamais sur une valeur saisie / Salesforce ni sur le DH.
      if(ENGINE_OPTIONS.classementAppris!==false&&!chosen.manualDefinitive&&!/^dh/.test(f.key)){
        const unr=candidates.filter(o=>o.sourceTier==='unrouted'&&o.confidence>=MIN_RETAINED_CONFIDENCE&&LEARNED_RANKING.unrouted?.[`${f.key}|${o.method||''}|${o.docType||''}`]);
        const alt=learnedPick(f.key,chosen,[...pool,...unr]); if(alt) chosen={...alt,learnedRanking:true,provenanceNote:`${alt.provenanceNote?alt.provenanceNote+' ':''}Choisie par le classement appris sur le banc Salesforce (précision mesurée plus élevée).`}; }
      if(f.key==='dh'||f.key==='dh_zt'||f.key==='dh_znt') {
        { const A=anchors.get(building); if(A){ const inA=pool.filter(o=>A.has(o.docId)); if(inA.length) pool=inA; } } // règle A : DH lu dans la version retenue par Salesforce
        // v2.3.3 — le DH le plus défavorable se cherche parmi les groupes d'UNE version d'étude : on écarte d'abord les versions plus anciennes.
        const dated=pool.map(o=>Date.parse(o.studyDate||'')).filter(Number.isFinite); const newest=dated.length?Math.max(...dated):null;
        if(newest!==null){ const recent=pool.filter(o=>{ const d=Date.parse(o.studyDate||''); return !Number.isFinite(d)||newest-d<=36e5; }); if(recent.length) pool=recent; }
        // v2.36.1 — le DH se lit dans le RSET : on cherche le groupe le plus défavorable parmi les lectures du meilleur niveau
        // (tableau DH du RSET officiel, puis ligne de tableau DH, puis le reste : sorties logicielles, notes de synthèse).
        const dhTier=o=>{ const m=String(o.method||''); if(o.manualDefinitive||/^manual:/.test(m)) return 0; if(![DOC_TYPES.RSET_RE2020,DOC_TYPES.RSEE_RE2020].includes(o.docType)) return 4;
          if(/^(?:cstb:dh-worst-group|xml:re2020:rset-dh)$/.test(m)) return 1; if(/^(?:rset:dh-row|rset:dh-explicit)$/.test(m)||/^patch:/.test(m)) return 2; return 3; };
        const numeric=pool.filter(o=>typeof o.value==='number'); if(numeric.length){ const best=Math.min(...numeric.map(dhTier)); chosen=numeric.filter(o=>dhTier(o)===best).sort((a,b)=>b.value-a.value)[0]; } }
      // v2.3.16 — valeur compatible plus précise : « VMC simple flux » (fiche RSET) est précisée par « VMC Hygro A / B » (notice).
      if((f.key==='ventilation'||f.key==='ventilation_before')&&/^VMC simple flux$/i.test(String(chosen.value))){ const fine=pool.find(o=>/^VMC Hygro [AB]$/i.test(String(o.value))); if(fine) chosen=fine; }
      // v2.35.0 — occultations : « Volet avec gestion manuelle » (catégorie RSET) précisé par le CCTP (« Volet roulant »,
      // « Volet battant ») quand une lecture le dit (banc Salesforce : l'évaluateur retient le type précis).
      if(f.key==='window_shading'&&/^volet(?:s)?(?:\s+avec\s+gestion\s+(?:manuelle|motoris[ée]e|automatique))?$/i.test(String(chosen.value).trim())){ const fine=pool.find(o=>/^volets?\s+(?:roulants?|battants?|coulissants?)\b/i.test(String(o.value))); if(fine) chosen=fine; }
      { const {_globalCandidate,...clean}=chosen; row[f.key]=chosen.value; finals.push({...clean,status:'retenu',operation,...(_globalCandidate?{appliedFromUnattributed:true}:{})}); }
    }
    if(row.operation===undefined) row.operation=operation;
    if(row.operation_name===undefined&&operationName) row.operation_name=operationName;
    rows.push(row);
  }

  const finalIds=new Set(finals.map(o=>[o.field,o.building,o.docId,o.page,o.excerpt,valueKey(o.value)].join('|')));
  const directFinalExact=new Set(), directFinalGlobal=new Set();
  for(const f of finals){
    if(f.libraryDerived) continue;
    if(f.building==='Bâtiment unique') directFinalGlobal.add(f.field);
    else directFinalExact.add(`${f.field}|${f.building}`);
  }
  const detailed=occurrences.map(o=>{
    const retained=finalIds.has([o.field,o.building,o.docId,o.page,o.excerpt,valueKey(o.value)].join('|'));
    const directWinner=!retained&&o.libraryDerived&&(directFinalGlobal.has(o.field)||directFinalExact.has(`${o.field}|${o.building}`));
    const loneScoped=!retained&&multiBuilding&&o.building==='Bâtiment unique'&&isBuildingScopedField(o.field)&&o.sourceTier!=='forbidden';
    // Chaque bâtiment a déjà sa propre valeur : la valeur de niveau lot n'apporte rien et n'est pas proposée en revue.
    const covered=loneScoped&&rows.length>0&&rows.every(r=>r[o.field]!==undefined&&r[o.field]!==null);
    const unattributed=loneScoped&&!covered;
    return {...o,status:retained?'retenu':'rejeté',...(unattributed?{unattributedScoped:true}:{}),rejectionReason:retained?'':(covered?'Valeur de niveau lot : chaque bâtiment dispose déjà de sa propre valeur':unattributed?'Valeur sans bâtiment identifié dans une opération multi-bâtiments : à attribuer manuellement':o.sourceTier==='unrouted'?'Source non autorisée pour remplissage automatique':o.confidence<MIN_RETAINED_CONFIDENCE?`Confiance < ${Math.round(MIN_RETAINED_CONFIDENCE*100)} %`:directWinner?'Valeur documentaire directe prioritaire sur la bibliothèque':'Non retenu après consolidation')};
  });
  return {operation,buildings,rows,finals,detailed,buildingAliases:grouping?.aliases||[],buildingSuggestions:grouping?.suggestions||[],authoritativeBuildings:grouping?.authoritative||[],buildingOverrides:grouping?.manualOverrides||{}};
}

export function diagnostics(docs,finals,grouping=null){
  const alerts=[];
  for(const d of docs){
    // v2.19.3 — type d'abord : le texte complet n'est lu que pour un RT2012 (avant : pour chaque document, à chaque recalcul).
    if(![DOC_TYPES.RSET_RE2020,DOC_TYPES.RSEE_RE2020,DOC_TYPES.RT2012].includes(d.type)) continue;
    if(d.type===DOC_TYPES.RT2012&&!/recapitulatif\s+standardise\s+d['’]?etude\s+thermique|r[eé]capitulatif\s+standardis[eé]\s+d['’]?etude\s+thermique/i.test(normLower(d.read?.text||''))) continue;
    const rawBs=d.buildings?.names||['Bâtiment unique']; const bs=rawBs.map(b=>mappedBuilding(b,grouping));
    if(d.buildings?.expectedCount && rawBs.length!==d.buildings.expectedCount) alerts.push({level:'error',docId:d.id,fileName:d.name,message:`Découpage bâtiments incomplet : le RSET annonce ${d.buildings.expectedCount} bâtiment(s)/zone(s), mais ${rawBs.length} identifiant(s) bâtiment ont été détectés.`});
    const required=expectedFieldsForDocument(d);
    for(const b of bs){
      let found=0;
      for(const field of required){ const ok=finals.some(o=>o.field===field&&(o.docId===d.id||(d.type!==DOC_TYPES.RT2012&&[DOC_TYPES.RSET_RE2020,DOC_TYPES.RSEE_RE2020].includes(o.docType)))&&(o.building===b||bs.length===1)); if(ok) found++; else alerts.push({level:'warning',docId:d.id,fileName:d.name,building:b,field,message:`RSET incomplet — ${b} : ${FIELD_MAP[field].label} absent ou confiance < ${Math.round(MIN_RETAINED_CONFIDENCE*100)} %`}); }
      if(found<required.length) alerts.push({level:'warning',docId:d.id,fileName:d.name,building:b,message:`Complétude réglementaire ${b} : ${found}/${required.length} champs structurés obligatoires.`});
    }
  }
  // Rapport de saisie ClimaWin : détecté une fois par document et enregistré (climaWinInput), sans relire son texte ensuite.
  for(const d of docs){ if(typeof d.climaWinInput!=='boolean') d.climaWinInput=isClimaWinInputReport(d); if(d.climaWinInput) alerts.push({level:'info',docId:d.id,fileName:d.name,message:`Rapport de saisie ClimaWin (${d.read?.pageCount||'?'} pages) : paramètres d'entrée non exploités par l'extraction automatique. Les résultats et l'enveloppe par bâtiment viennent de la synthèse ClimaWin.`}); }
  // « PDF sans texte » : calculé une fois par document et enregistré (lowText), sans relire tout le texte à chaque recalcul.
  for(const d of docs){ if(d.lowText===undefined&&d.read) d.lowText=d.read.kind==='pdf'&&!/\S(?:\s*\S){39}/.test(d.read.text||''); if(d.lowText) alerts.push({level:'warning',docId:d.id,fileName:d.name,message:'PDF sans couche texte exploitable — OCR probablement nécessaire.'}); if(d.error) alerts.push({level:'error',docId:d.id,fileName:d.name,message:d.error}); }
  return alerts;
}


function expectedFieldsForDocument(doc){
  if(doc.type===DOC_TYPES.RT2012) return [...REQUIRED_RT2012_RSET_FIELDS];
  if([DOC_TYPES.RSET_RE2020,DOC_TYPES.RSEE_RE2020].includes(doc.type)){
    const base=[...REQUIRED_RE2020_RSET_FIELDS];
    // v2.3.6 — les IC ne sont exigés que si ce document en publie réellement (un RSET seul ne contient pas l'ACV,
    // même s'il cite « Ic construction » dans le rappel des exigences).
    const publishesIc=!Array.isArray(doc.cachedOccurrences)||doc.cachedOccurrences.some(o=>/^ic_(?:components|lot_\d+)$/.test(o?.field||''));
    if(publishesIc&&/ic\s*(?:composants?|construction)|(?:1\s*[-–—]\s*vrd)|energie\s*\(\s*ce\s*\)/i.test(normLower(doc?.read?.text||''))) base.push('ic_components','ic_energy','ic_site',...Array.from({length:13},(_,i)=>`ic_lot_${i+1}`));
    return unique(base);
  }
  if([DOC_TYPES.RSENV,DOC_TYPES.CARBON].includes(doc.type)) return ['ic_components','ic_site',...Array.from({length:13},(_,i)=>`ic_lot_${i+1}`),'ic_energy'];
  return [];
}
function buildCompleteness(docs,finals,grouping){
  const checks=[]; let expected=0,found=0;
  for(const d of docs){
    const fields=expectedFieldsForDocument(d); if(!fields.length) continue;
    const rawBs=d.buildings?.names||['Bâtiment unique']; const buildings=rawBs.map(b=>mappedBuilding(b,grouping));
    for(const building of buildings){
      const missing=[]; let ok=0;
      for(const field of fields){
        const hit=finals.some(o=>o.field===field&&(o.building===building||o.building==='Bâtiment unique'||buildings.length===1));
        if(hit) ok++; else missing.push(field);
      }
      expected+=fields.length; found+=ok; checks.push({docId:d.id,fileName:d.name,docType:d.type,building,found:ok,expected:fields.length,missing});
    }
  }
  return {found,expected,missing:Math.max(0,expected-found),percent:expected?Math.round(found/expected*100):null,checks};
}
function buildUncertain(detailed=[]){
  const best=new Map();
  for(const o of detailed){
    if(o.sourceTier==='forbidden'||o.confidence<MIN_REVIEW_CONFIDENCE) continue;
    if(o.unattributedScoped){ const k=`${o.building}|${o.field}|unattributed`; const prev=best.get(k); if(!prev||o.confidence>prev.confidence) best.set(k,o); continue; }
    // Les candidats non routés restent à vérifier même au-dessus de 90 % :
    // une bonne ressemblance textuelle ne remplace pas une source métier autorisée.
    if(o.sourceTier!=='unrouted'&&o.confidence>=MIN_RETAINED_CONFIDENCE) continue;
    const k=`${o.building}|${o.field}`; const prev=best.get(k);
    const rank=o.sourceRank??999, prevRank=prev?.sourceRank??999;
    if(!prev||rank<prevRank||(rank===prevRank&&o.confidence>prev.confidence)) best.set(k,o);
  }
  return [...best.values()].sort((a,b)=>b.confidence-a.confidence);
}

// v2.3 — contrôle « famille choisie / type détecté » : la détection reste un garde-fou visible.
export function familyMismatchAlerts(docs=[]){
  const alerts=[];
  for(const d of docs){
    if(d?.familyMode!=='manual'||!d.classification) continue;
    const detectedType=d.classification.automaticType||d.classification.type; const conf=Number(d.classification.confidence)||0;
    const auto=autoFamiliesForType(detectedType); const chosen=resolveDocumentFamilies(d);
    if(conf<0.75||auto.includes('annex')||chosen.includes('annex')) continue;
    if(!auto.some(f=>chosen.includes(f))) alerts.push({level:'warning',docId:d.id,fileName:d.name,message:`Famille choisie « ${chosen.map(f=>DOCUMENT_FAMILIES[f]?.short||f).join(' + ')} » différente du type détecté « ${detectedType} » (confiance ${Math.round(conf*100)} %). Vérifiez le choix : le parseur et la liste blanche suivent la famille choisie.`});
  }
  return alerts;
}
// v2.19.3 — rattrapages d'un document (exporté : l'application les fait document par document, en rendant la main entre deux).
// Un document à relire (DH sans zone) l'est tout de suite, une seule fois.
export function catchUpDocument(d,buildingOverrides={}){
  // v2.19.3 — les rattrapages ne tournent qu'une fois par document : la marque est enregistrée avec le document
  // (avant, elle était perdue au redémarrage : le texte était relu à chaque recalcul, jusqu'à 15 s par opération).
  // La marque part avec la sauvegarde de l'espace de travail ; un document modifié par un rattrapage est sauvegardé
  // à part (needsCheckpoint, repris par l'application).
  // Adresse « Opération » : bloc des RSET seulement ; les autres documents sont marqués sans relire leur texte.
  if(!d.rsetAddressRead&&![DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.RSEE_RE2020].includes(d.type)) d.rsetAddressRead=true;
  if(!d.rsetAddressRead&&Array.isArray(d.cachedOccurrences)&&d.read?.pages){ d.rsetAddressRead=true; if(!d.cachedOccurrences.some(o=>o?.method==='rset:operation-address')){ const a=parseRsetOperationAddress(d); if(a.length){ d.cachedOccurrences=[...d.cachedOccurrences.filter(o=>!['address','postcode','city'].includes(o?.field)),...a]; d.needsCheckpoint=true; } } }
  // v2.12.1 — rattrapage : un DH lu avant cette version n'a pas son type de zone ; le document est relu une fois.
  if(!d.dhZonesRead&&Array.isArray(d.cachedOccurrences)&&d.cachedOccurrences.some(o=>o?.field==='dh')&&d.read){ d.dhZonesRead=true; if(!d.cachedOccurrences.some(o=>o?.dhZone||o?.field==='dh_zt'||o?.field==='dh_znt')){ d.cachedOccurrences=null; d.needsCheckpoint=true; } }
  // v2.23.3 — faux bâtiments enregistrés (suite de phrase, en-tête de tableau : « Bâtiment REALISES SUR CHANTIERS. ») retirés de la
  // liste du document, les autres noms gardés tels quels ; les lectures qui y étaient rattachées passent en « Bâtiment unique »
  // (sans bâtiment précisé). Aucune relecture du texte ; une valeur validée par l'utilisateur garde son bâtiment.
  if(!d.bldRead){ d.bldRead=1;
    // Garde-fous : un nom utilisé dans un regroupement manuel de bâtiments n'est jamais touché ; un document dont le seul bâtiment
    // a un faux nom le garde (c'est l'identité de son bâtiment, ses valeurs y restent rattachées).
    const manual=new Set(Object.entries(buildingOverrides||{}).flat().map(String));
    const garbage=n=>isGarbageBuildingName(n)&&!manual.has(String(n));
    const names=d.buildings?.names||[], bad=names.length===1&&garbage(names[0])?[]:names.filter(garbage);
    if(bad.length){ const keep=names.filter(n=>!bad.includes(n)); d.buildings={...d.buildings,names:keep.length?keep:['Bâtiment unique'],hits:(d.buildings.hits||[]).filter(h=>!bad.includes(h.building))}; d.needsCheckpoint=true; }
    // Toute lecture rattachée à un faux nom (même si ce nom vient d'ailleurs que la liste du document).
    const own=new Set((d.buildings?.names||[]).map(String)), moved=o=>o&&!o.userValidated&&garbage(o.building)&&!own.has(String(o.building));
    if(Array.isArray(d.cachedOccurrences)&&d.cachedOccurrences.some(moved)){ d.cachedOccurrences=d.cachedOccurrences.map(o=>moved(o)?{...o,building:'Bâtiment unique'}:o); d.needsCheckpoint=true; } 
    // v2.33.2 — fantômes numériques (« Bâtiment 3117.92 », adresse, unités) : retirés même seuls ; lignes de tableau
    // (« Bâtiment 1 COLLECTIF 16 0.60 OUI ») ramenées à leur identifiant. Une valeur validée par l'utilisateur ne bouge pas.
  }
  // v2.36.3 — fiche RSEE CSTB : « CO , … à l'échelle du bâtiment 12 » (indice ₂ de CO₂ glissé) créait un faux « Bâtiment 12 »
  // qui rendait incertaines toutes les valeurs du bâtiment (32 opérations). Bâtiments redétectés une fois, lectures refaites si besoin.
  if((Number(d.bldRead)||0)<3&&d.buildings?.source==='cstb-rsee-sections'&&d.read?.pages){ const nb=detectBuildings(d);
    if(JSON.stringify(nb.names)!==JSON.stringify(d.buildings.names)){ d.buildings=nb; d.cachedOccurrences=null; d.needsCheckpoint=true; } }
  if((Number(d.bldRead)||0)<BLD_READ){ d.bldRead=BLD_READ;
    const manual=new Set(Object.entries(buildingOverrides||{}).flat().map(String));
    { const fix=new Map(); for(const n of new Set([...(d.buildings?.names||[]),...(d.cachedOccurrences||[]).map(o=>o?.building)].filter(Boolean))){ if(manual.has(String(n))) continue; const r=repairBuildingName(n); if(r!==n) fix.set(n,r||'Bâtiment unique'); }
      if(fix.size){ const names=[...new Set((d.buildings?.names||[]).map(n=>fix.get(n)||n))], real=names.filter(n=>n!=='Bâtiment unique');
        if(d.buildings) d.buildings={...d.buildings,names:real.length?real:['Bâtiment unique'],hits:(d.buildings.hits||[]).filter(h=>fix.get(h.building)!=='Bâtiment unique').map(h=>fix.has(h.building)?{...h,building:fix.get(h.building)}:h)};
        if(Array.isArray(d.cachedOccurrences)) d.cachedOccurrences=d.cachedOccurrences.map(o=>o&&!o.userValidated&&fix.has(o.building)?{...o,building:fix.get(o.building)}:o);
        d.needsCheckpoint=true; } } }
  // v2.23.2 — brasseurs d'air : les lectures d'avant (titre de rubrique RSET, sommaire, PSE, suppression lus comme une présence)
  // sont refaites une fois avec les règles actuelles ; seules les lectures « brasseur » du document changent. Un document sans
  // lecture « brasseur » est marqué sans relire son texte (les règles corrigées n'ajoutent une lecture que sur une ligne qui en
  // donnait déjà une).
  const fanOcc=o=>/^comfort:fan/.test(String(o?.method||''));
  // v2.23.3 — marque numérotée (2) : les documents déjà rattrapés en 2.23.2 sont relus une fois de plus (installation décrite
  // dans un document Contrat / Descriptif acceptée). Un document sans lecture « brasseur » n'est toujours pas relu.
  const FAN_READ=2, fanDone=()=>Number(d.fanRead)>=FAN_READ;
  if(!fanDone()&&Array.isArray(d.cachedOccurrences)&&!d.cachedOccurrences.some(fanOcc)) d.fanRead=FAN_READ;
  if(!fanDone()&&Array.isArray(d.cachedOccurrences)&&d.read?.pages){ d.fanRead=FAN_READ; const fresh=parseDocument(d).filter(fanOcc); d.cachedOccurrences=[...d.cachedOccurrences.filter(o=>!fanOcc(o)),...fresh]; d.needsCheckpoint=true; }
  // v2.36.4 — DH des tableaux CSTB (groupe nommé « traversant » marqué Non) et des sorties Pléiades (« Groupe 1 483,4 °C.h ») :
  // les lectures DH de ces documents sont refaites une fois ; une valeur validée par l'utilisateur ne bouge pas.
  if((Number(d.dhRead)||0)<DH_READ&&Array.isArray(d.cachedOccurrences)){ d.dhRead=DH_READ;
    const dhOcc=o=>o&&/^dh(?:_zt|_znt|_max)?$/.test(o.field)&&!o.userValidated;
    if(d.cachedOccurrences.some(o=>dhOcc(o)&&/^(?:cstb|pleiades-sortie):dh|^rset:(?:dh-|fallback-label)/.test(String(o.method||'')))&&d.read?.pages){
      const fresh=parseDocument(d).filter(dhOcc); d.cachedOccurrences=[...d.cachedOccurrences.filter(o=>!dhOcc(o)),...fresh]; d.needsCheckpoint=true; } }
  // v2.38.0 — enveloppe : hiérarchie des lots et exclusions (envelope-rules.js) appliquées une fois aux lectures conservées.
  if((Number(d.envRead)||0)<ENV_READ&&Array.isArray(d.cachedOccurrences)){ d.envRead=ENV_READ;
    const envOcc=o=>o&&!o.userValidated&&/^(?:envelope:|library:insulation|windows:|rset:chapter4)/.test(String(o.method||''));
    if(d.cachedOccurrences.some(envOcc)&&d.read?.pages){ const fresh=parseDocument(d).filter(envOcc); d.cachedOccurrences=[...d.cachedOccurrences.filter(o=>!envOcc(o)),...fresh]; d.needsCheckpoint=true; } }
  if(!Array.isArray(d.cachedOccurrences)&&d.read&&d.status==='ready'&&d.needsCheckpoint){ d.cachedOccurrences=parseDocument(d); d.analysisCachedAt=Date.now(); d.rsetAddressRead=true; d.dhZonesRead=true; d.fanRead=2; d.bldRead=BLD_READ; d.dhRead=DH_READ; d.envRead=ENV_READ; }
}
const engRoofClean=o=>{ if(badLabelStructure(o)&&!o.userValidated) return null; // v2.33.1 — aussi sur les lectures conservées
  if(/^\s*autres?\b/i.test(String(o?.value??''))&&!sanitizeOccurrence(o)) return null; // v2.38.0 — « Autre … » (lectures conservées)
  if(o?.field==='cooling'&&o.value!=='Aucun'&&o.method==='systems:cooling-context'&&!o.userValidated&&!coolingContextKept(o.value,o.excerpt)) return null; // v2.36.6 — aussi sur les lectures conservées
  if(o?.field!=='roof_structure'||o.userValidated||/^manual:/.test(String(o.method||''))) return o; const c=cleanRoofStructure(o.value); return !c?null:c===o.value?o:{...o,value:c}; };
// v2.35.0 — version d'étude de référence = la dernière transmise à l'évaluateur (règle métier) : date du fichier déposé
// (Box), pas la date écrite dans l'étude. À rang de source égal, la lecture du fichier le plus récent l'emporte, et le DH
// le plus défavorable se cherche dans cette version. ENGINE_OPTIONS.versionCutoff (ms) : fichiers postérieurs à
// l'évaluation écartés de ce choix quand la date d'évaluation est connue.
export const ENGINE_OPTIONS={versionByFileDate:true,versionCutoff:null}; // v2.36.0 — règle métier : la date d'ajout du fichier dans le dossier désigne la version (banc : neutre au total, + Cep/Cepnr/gains/IC, − Bbio/DH)
const VERSION_TYPES=new Set([DOC_TYPES.RSET_RE2020,DOC_TYPES.RSEE_RE2020,DOC_TYPES.RT2012,DOC_TYPES.RT_EXISTING,DOC_TYPES.THERMAL,DOC_TYPES.RSENV,DOC_TYPES.CARBON]);
function fileVersionDate(d){
  const t=Number(d?.lastModified); if(!(t>0)) return null;
  const cut=Number(ENGINE_OPTIONS.versionCutoff); if(cut>0&&t>cut+864e5) return null;
  return new Date(t).toISOString();
}

// v2.39.1 — recoupement des bâtiments par leurs résultats.
const RES_KEYS=['tic','dh','dh_zt','ic_construction','ic_energy'];
const RESULT_FIELD=/^(?:bbio|cep|cepnr|tic|dh|ic_|eges|ges|dpe_|ubat)/;
const resNum=v=>{ const n=typeof v==='number'?v:Number(String(v??'').replace(',','.')); return Number.isFinite(n)?n:null; };
export function buildingResultMerges(consolidated,grouping,manual={}){
  const manualNames=new Set(Object.entries(manual||{}).flat().map(String));
  const by=new Map();
  for(const f of consolidated.finals||[]){ if(!RES_KEYS.includes(f.field)||!f.building||f.building==='Bâtiment unique') continue; const n=resNum(f.value); if(n===null||n===0) continue; (by.get(f.building)||by.set(f.building,{}).get(f.building))[f.field]=n; }
  const names=[...by.keys()].filter(n=>!manualNames.has(n)); if(names.length<2) return null;
  const same=(a,b)=>{ let shared=0; for(const k of RES_KEYS){ const x=by.get(a)[k], y=by.get(b)[k]; if(x==null||y==null) continue; if(Math.abs(x-y)>1e-6*Math.max(1,Math.abs(x))) return false; shared++; } return shared>=(ENGINE_OPTIONS.recoupementMin||2); };
  const parent=new Map(names.map(n=>[n,n])); const find=n=>parent.get(n)===n?n:find(parent.get(n));
  for(let i=0;i<names.length;i++) for(let j=i+1;j<names.length;j++) if(same(names[i],names[j])) parent.set(find(names[j]),find(names[i]));
  // Doublon numéroté d'un bâtiment nommé (RSEE : « Bâtiment 2 » Ic énergie 66,1 = « C-D - HIBISCUS » 66,096) : tous ses résultats
  // se retrouvent, à l'arrondi près, dans un seul autre bâtiment plus complet → même bâtiment (banc : 43 confirmés SF, 0 erreur).
  { const dec=x=>{ const s=String(x); return s.includes('.')?s.split('.')[1].replace(/0+$/,'').length:0; };
    const eqr=(x,y)=>{ const m=Math.min(dec(x),dec(y)); return m===0?x===y:Math.abs(Math.round(x*10**m)-Math.round(y*10**m))===0; };
    for(const a of names){ const A=by.get(a), ka=Object.keys(A);
      const cands=names.filter(b=>{ if(b===a) return false; const B=by.get(b); return Object.keys(B).length>ka.length&&ka.every(k=>B[k]!=null&&eqr(A[k],B[k])); });
      if(cands.length===1&&find(a)!==find(cands[0])) parent.set(find(a),find(cands[0])); } }
  const groups=new Map(); for(const n of names){ const r=find(n); (groups.get(r)||groups.set(r,[]).get(r)).push(n); }
  const count=new Map(); for(const f of consolidated.finals||[]) count.set(f.building,(count.get(f.building)||0)+1);
  const auth=new Set(grouping?.authoritative||[]);
  const merge={};
  for(const g of groups.values()){ if(g.length<2) continue;
    const master=g.slice().sort((a,b)=>(auth.has(b)-auth.has(a))||((count.get(b)||0)-(count.get(a)||0))||(a.length-b.length))[0];
    for(const n of g) if(n!==master) merge[n]=master; }
  return merge;
}
function applyResultMerges(grouping,merge){
  for(const [src,t] of Object.entries(grouping.aliasMap||{})) if(merge[t]) grouping.aliasMap[src]=merge[t];
  for(const [n,t] of Object.entries(merge)) if(!grouping.aliasMap[n]) grouping.aliasMap[n]=t;
  for(const a of grouping.aliases||[]) if(merge[a.target]){ a.target=merge[a.target]; a.mode='auto-resultats'; }
  grouping.canonicalNames=unique((grouping.canonicalNames||[]).map(n=>merge[n]||n));
}
export function dropResultlessBuildings(consolidated,manual={}){
  const rows=consolidated.rows||[]; if(rows.length<2) return [];
  const manualNames=new Set(Object.entries(manual||{}).flat().map(String));
  const withRes=new Set((consolidated.finals||[]).filter(f=>RESULT_FIELD.test(f.field)).map(f=>f.building));
  if(!rows.some(r=>withRes.has(r.building))) return []; // aucun bâtiment n'a de résultat (CCTP seuls…) : on ne peut pas trancher
  const drop=rows.filter(r=>r.building&&r.building!=='Bâtiment unique'&&!withRes.has(r.building)&&!manualNames.has(r.building)).map(r=>r.building);
  if(!drop.length) return [];
  const d=new Set(drop);
  consolidated.rows=rows.filter(r=>!d.has(r.building));
  consolidated.buildings=(consolidated.buildings||[]).filter(b=>!d.has(b));
  consolidated.finals=(consolidated.finals||[]).filter(f=>!d.has(f.building));
  consolidated.detailed=(consolidated.detailed||[]).map(o=>d.has(o.building)&&o.status==='retenu'?{...o,status:'rejeté',rejectionReason:'Bâtiment sans aucun résultat (Tic, DH, Bbio, Cep, Ic…) : très probablement un faux bâtiment'}:o);
  return drop;
}
// v3.5.0 — DH : jamais depuis un RSEE (PDF ou XML) ; un RSET XML reste une source ; une étude thermique RT2012 / RT existant / E+C- (sans RE2020) n'a pas de DH.
const DH_FIELDS=new Set(['dh','dh_zt','dh_znt','dh_max']);
export function dhSourceAllowed(d){
  if(!d) return true;
  if(d.type===DOC_TYPES.RSEE_RE2020||d.type===DOC_TYPES.RT2012||d.type===DOC_TYPES.RT_EXISTING) return false;
  // XML : un RSET XML fournit le DH ; un RSEE (RE2020 ou E+C-, « RS2E ») non, même rangé en RSET. d.read n'est lu que pour un XML.
  if(/\.xml$/i.test(String(d.name||''))&&d.read?.re2020?.format==='EC-XML') return false;
  if(d.type===DOC_TYPES.THERMAL){
    // Verdict mémorisé sur le document : le texte n'est lu qu'une fois (recalculs sans relecture, v2.19.2).
    if(d.dhRtStudy!=null) return !d.dhRtStudy;
    const t=String(d.read?.text||'');
    d.dhRtStudy=!/\bRE\s?2020\b/i.test(t)&&/\bRT\s?2012\b|\bRT\s?(?:existant|ex\b|globale?|par\s+éléments?)|\bE\s?\+\s?C\s?[-−–]|\blabel\s+E\s?\+\s?C\b/i.test(t);
    return !d.dhRtStudy;
  }
  return true;
}
// v3.5.1 — « Degrés-Heures Groupe 2 473,6 °C.h » lu 2 473,6 : le numéro de groupe était pris pour les milliers.
// Rattrapage des lectures déjà enregistrées (bouton « Recalculer »), d'après l'extrait conservé.
export function fixDhGroupValue(o){
  if(!o||o.userValidated||!DH_FIELDS.has(o.field)||o.field==='dh_max'||typeof o.value!=='number') return o;
  const m=String(o.excerpt||'').match(/groupe\s*(\d+)\s+(\d{1,3}(?:[ \u00a0.]\d{3})*(?:,\d+)?)/i); if(!m) return o;
  const rest=m[2].replace(/[ \u00a0.]/g,'').replace(',','.'), joined=parseFloat(m[1]+rest), real=parseFloat(rest);
  if(!(Math.abs(o.value-joined)<0.01)||!isFinite(real)) return o;
  return {...o,value:real,provenanceNote:[o.provenanceNote,`DH corrigé : « Groupe ${m[1]} » n'est pas le chiffre des milliers (lu ${o.value}).`].filter(Boolean).join(' ')};
}
const dhFilter=d=>{ if(dhSourceAllowed(d)) return o=>fixDhGroupValue(o); return o=>o&&DH_FIELDS.has(o.field)&&!o.userValidated?null:fixDhGroupValue(o); };
export function analyzeDocuments(docs,rules,operationName='',buildingOverrides={},extraOccurrences=[]){
  const raw=[...(extraOccurrences||[])]; let newlyParsedCount=0, reusedParsedCount=0;
  for(const d of docs){
    // v2.10.1 — rattrapage : un document analysé avant cette version reçoit l'adresse du bloc « Opération » de son RSET.
    catchUpDocument(d,buildingOverrides);
    // v2.20.2 — lectures conservées d'avant : « Planchers hauts » = matériau, plus le statut de la toiture.
    const vd=ENGINE_OPTIONS.versionByFileDate&&VERSION_TYPES.has(d.type)?fileVersionDate(d):null; const dated=o=>vd&&o&&!o.studyDate?{...o,studyDate:vd,versionFromFile:true}:o;
    if(Array.isArray(d.cachedOccurrences)){ const keep=dhFilter(d); for(const o of d.cachedOccurrences){ const c=keep(engRoofClean(o)); if(c) raw.push(dated(c)); } reusedParsedCount++; continue; }
    const parsed=parseDocument(d); d.cachedOccurrences=parsed; d.analysisCachedAt=Date.now(); d.rsetAddressRead=true; d.dhZonesRead=true; d.fanRead=2; d.bldRead=BLD_READ; d.dhRead=DH_READ; d.envRead=ENV_READ; { const keep=dhFilter(d); for(const o of parsed){ const c=keep(o); if(c) raw.push(dated(c)); } } newlyParsedCount++;
  }
  const grouping=buildBuildingGrouping(docs,raw,buildingOverrides);
  const pass=()=>{ const remappedRaw=raw.map(o=>{ const mapped=mappedBuilding(o.building,grouping); return {...o,originalBuilding:o.originalBuilding||o.building,building:mapped}; });
    const occ=routeAndDeduplicate(remappedRaw,rules); return {occurrences:occ,consolidated:consolidate(docs,occ,rules,operationName,grouping)}; };
  let {occurrences,consolidated}=pass();
  // v2.39.1 — recoupement des bâtiments par leurs résultats (règle Prestaterre) : des bâtiments qui ont les mêmes Tic / DH / Ic
  // sont un seul bâtiment (noms différents d'un même bâtiment selon les documents) ; un bâtiment sans aucun résultat est un faux.
  const resMerge=ENGINE_OPTIONS.recoupementBatiments!==false?buildingResultMerges(consolidated,grouping,buildingOverrides):null;
  if(resMerge&&Object.keys(resMerge).length){ applyResultMerges(grouping,resMerge); ({occurrences,consolidated}=pass()); }
  const dropped=ENGINE_OPTIONS.recoupementBatiments!==false?dropResultlessBuildings(consolidated,buildingOverrides):[];
  const alerts=diagnostics(docs,consolidated.finals,grouping);
  if(resMerge&&Object.keys(resMerge).length) alerts.push({level:'info',message:`Bâtiments regroupés (mêmes résultats Tic / DH / Ic) : ${Object.entries(resMerge).map(([a,b])=>`${a} → ${b}`).join(' ; ')}.`});
  if(dropped.length) alerts.push({level:'info',message:`Bâtiment(s) sans aucun résultat écarté(s) : ${dropped.join(', ')}.`});
  if(grouping.suggestions?.length) alerts.push({level:'warning',message:`${grouping.suggestions.length} rapprochement(s) de bâtiments ambigu(s) sont proposés à la vérification manuelle.`});
  alerts.push(...familyMismatchAlerts(docs));
  // Versions multiples d'une même étude pour un bâtiment : on indique laquelle est retenue.
  { const seen=new Map(); for(const o of consolidated.detailed||[]){ if(o.field!=='bbio'||!o.studyDate) continue; const k=o.building; if(!seen.has(k)) seen.set(k,new Map()); seen.get(k).set(o.docId,{file:o.fileName,date:o.studyDate,retained:o.status==='retenu'}); }
    for(const [b,m] of seen){ if(m.size<2) continue; const list=[...m.values()].sort((a,c)=>Date.parse(c.date)-Date.parse(a.date)); alerts.push({level:'warning',building:b,message:`Plusieurs versions d'étude pour ${b} : ${list.map(x=>`${x.file} (${String(x.date).slice(0,10)})`).join(' ; ')}. La plus récente est retenue ; vérifiez qu'elle est bien la version de référence.`}); } }
  const unattributedCount=consolidated.detailed.filter(o=>o.unattributedScoped).length;
  if(unattributedCount) alerts.push({level:'warning',message:`${unattributedCount} valeur(s) d'indicateur sans bâtiment identifié n'ont pas été recopiées sur chaque bâtiment : elles sont proposées dans « À vérifier ».`});
  // v2.3 — contrôles de cohérence métier : une valeur incohérente avec ses voisines quitte le tableau
  // et part en revue ; les valeurs structurées (XML) et les validations utilisateur ne sont jamais retirées.
  applyComparisonBases(consolidated);
  const coherence=applyCoherenceChecks(consolidated);
  alerts.push(...coherence.alerts);
  const completeness=buildCompleteness(docs,consolidated.finals,grouping);
  const uncertain=[...coherence.demoted,...buildUncertain(consolidated.detailed)];
  // v2.20.7 — « occurrences » n'est plus gardé dans le résultat : « detailed » en contient chacune (avec son statut).
  return {...consolidated,alerts,grouping,completeness,uncertain,coherence:coherence.checks,newlyParsedCount,reusedParsedCount};
}

// v2.4.0 — référence de comparaison des gains : en rénovation l'état initial (Cep / Ubat / GES avant travaux) quand il
// est calculé, sinon la référence du document ; en neuf (pas d'état initial) la référence. Le gain est recalculé sur la base
// retenue ; une référence ou un gain saisis à la main ne sont jamais remplacés. La référence du document reste en revue.
const COMPARISON_BASES=[['cep_before','cep_max','cep_gain',['cep','cep_after_final']],['ubat_before','ubat_ref','ubat_gain',['ubat_after']],['ges_before','ges_ref','ges_gain',['ges']]];
const isManualFinal=o=>!!(o&&(o.userValidated||/^manual:/.test(String(o.method||''))||/^(?:Correction|Entrée) manuelle$/.test(o.docType||'')));
const numOrNull=v=>v===undefined||v===null||v===''||!Number.isFinite(Number(v))?null:Number(v);
export function applyComparisonBases(result){
  for(const row of result?.rows||[]){ const b=row.building; const fin=f=>result.finals.find(o=>o.building===b&&o.field===f);
    for(const [init,ref,gain,values] of COMPARISON_BASES){
      const v=numOrNull(row[init]), src=fin(init), prev=fin(ref); if(v===null||!src||!(v>0)||isManualFinal(prev)) continue;
      // v2.34.0 — la référence (Cep réf, Ubat réf, GES réf) reste celle du document, comme dans Salesforce (évaluateurs :
      // Cep réf ≠ état initial sur 38 fiches / 38, Ubat réf sur 58 / 60) ; seul le gain est calculé sur l'état initial (26 / 38).
      const vf=values.find(f=>numOrNull(row[f])!==null), g=fin(gain); if(!vf||isManualFinal(g)) continue;
      const calc=Math.round((v-Number(row[vf]))/v*1000)/10; if(numOrNull(row[gain])===calc) continue;
      result.finals=result.finals.filter(o=>o!==g);
      result.finals.push({...fin(vf),field:gain,value:calc,unit:'%',method:'derive:gain-etat-initial',derivedFromDocument:true,excerpt:`${FIELD_MAP[init]?.label||init} = ${v} ; ${FIELD_MAP[vf]?.label||vf} = ${row[vf]} → gain = (état initial − valeur) / état initial = ${calc} %`,provenanceNote:`Gain calculé sur l’état initial${g?` ; gain lu dans le document : ${g.value}`:''}.`});
      row[gain]=calc;
    }
    // v2.6.0 — période de construction déduite de l'année lue (proposition validée 46 fois sur 46 dans le pack du 26/10/2026).
    const y=numOrNull(row.construction_year), ys=fin('construction_year');
    if(y>1000&&ys) for(const [f,val] of [['built_before_1948',y<1948?'Oui':'Non'],['built_after_1948',y>=1948?'Oui':'Non']]){
      if(!(row[f]===undefined||row[f]===null||row[f]===''||row[f]==='non précisé')) continue;
      result.finals.push({...ys,field:f,value:val,unit:'',method:'derive:annee-construction',derivedFromDocument:true,excerpt:`Année de construction = ${y}`,provenanceNote:`Déduit de l’année de construction (${y}) lue dans le document.`}); row[f]=val; }
    // v2.12.1 — colonnes Oui / Non et DH par type de zone, déduites des colonnes lues ; une valeur déjà présente (saisie) est gardée.
    const empty=f=>row[f]===undefined||row[f]===null||row[f]===''||row[f]==='non précisé';
    const derive=(f,val,from,note)=>{ const src=fin(from); if(val===null||!src||!empty(f)) return; result.finals.push({...src,field:f,value:val,unit:f.startsWith('dh_')?'°C.h':'',method:'derive:'+f,derivedFromDocument:true,provenanceNote:note}); row[f]=val; };
    const yes=f=>!empty(f)&&!/^(?:non|aucun|0)$/i.test(String(row[f]));
    // v2.36.3 — un DH lu pour un type de zone (pas déduit d'un DH sans zone) atteste que le bâtiment a ce type de logements,
    // comme sur les fiches Salesforce (« DH ZT = … » → Logement traversant Oui) : 20 « traversant » manquants sur 37 au banc.
    for(const [dhf,f,lab] of [['dh_zt','cross_ventilated','traversantes'],['dh_znt','non_cross_ventilated','non traversantes']]){
      const s=fin(dhf); if(!empty(dhf)&&s&&!String(s.method||'').startsWith('derive:')) derive(f,'Oui',dhf,`DH des zones ${lab} lu dans le document.`); }
    // DH sans type de zone : DH ZT si le bâtiment n'a que des zones traversantes, sinon DH ZNT (choix métier, v2.12.1).
    // v2.36.4 — maison individuelle (« MAISONS », « VILLA 2 »…) : DH ZT, comme pour les fiches Salesforce (v2.22.3).
    if(empty('dh_zt')&&empty('dh_znt')&&!empty('dh')){ const house=/^(?:B[aâ]timent\s+)?(?:maisons?|villas?|pavillons?)\b/i.test(String(row.building||''))&&!yes('non_cross_ventilated');
      const onlyZt=house||yes('cross_ventilated')&&!yes('non_cross_ventilated');
      derive(onlyZt?'dh_zt':'dh_znt',row.dh,'dh',house?'Maison individuelle : DH du bâtiment reporté en DH ZT (comme les fiches Salesforce).':onlyZt?'Le bâtiment n’a que des zones traversantes : DH du bâtiment.':'DH lu sans type de zone : reporté en DH ZNT.'); }
    const ITE=['wall_ite_insulation','wall_ite_thickness','wall_ite_r'], ITI=['wall_iti_insulation','wall_iti_thickness','wall_iti_r'];
    for(const [f,own,other,lab] of [['wall_ite',ITE,ITI,'ITE'],['wall_iti',ITI,ITE,'ITI']]){ const a=own.find(k=>!empty(k)), o=other.find(k=>!empty(k));
      if(a) derive(f,'Oui',a,`Isolant ${lab} renseigné (${FIELD_MAP[a].label}).`); else if(o) derive(f,'Non',o,`Seule l’isolation ${lab==='ITE'?'ITI':'ITE'} est décrite pour les parois verticales.`); }
    // v2.39.0 — complexe d'isolation (règle métier) : l'évaluateur retient l'ensemble des isolants. ITE 120 + ITI 10 = 130 mm. Épaisseurs et R additionnés quand les deux parts sont connues ; jamais à la
    // place d'une valeur Salesforce, saisie ou validée.
    for(const [tot,parts,lab] of [['wall',['wall_ite','wall_iti'],'ITE + ITI']]){
      for(const kind of ['thickness','r']){
        const ks=parts.map(p=>`${p}_${kind}`), vals=ks.map(k=>numOrNull(row[k]));
        if(vals.some(v=>v===null||v<=0)) continue;
        const tf=`${tot}_insulation_${kind}`, sum=Math.round(vals.reduce((x,y)=>x+y,0)*100)/100, src=fin(ks[0]), cur=fin(tf);
        if(!src||numOrNull(row[tf])===sum||(cur&&(cur.userValidated||/^manual:/.test(String(cur.method||''))))) continue;
        result.finals=result.finals.filter(o=>!(o.building===b&&o.field===tf));
        result.finals.push({...src,field:tf,value:sum,unit:kind==='r'?'m².K/W':'mm',method:'derive:complexe-isolant',derivedFromDocument:true,provenanceNote:`Complexe d’isolation ${lab} : ${vals.map(v=>String(v).replace('.',',')).join(' + ')} = ${String(sum).replace('.',',')}.`});
        row[tf]=sum; } }
    const fc=numOrNull(row.fan_count);
    // v2.23.3 — « 0 brasseur » lu pour le bâtiment (RSET) prime sur un type lu pour toute l'opération.
    if(fc===0) derive('fan_presence','Non','fan_count','Nombre de brasseurs d’air = 0.');
    else if(fc>0) derive('fan_presence','Oui','fan_count','Brasseurs d’air lus dans le document.');
    else if(!empty('fan_type')&&empty('fan_presence')){ // type lu pour le bâtiment, ou pour toute l'opération (CCTP) et appliqué au bâtiment
      const src=fin('fan_type')||result.finals.find(o=>o.field==='fan_type'&&o.appliedFromUnattributed&&String(o.value)===String(row.fan_type));
      if(src){ result.finals.push({...src,building:b,field:'fan_presence',value:'Oui',unit:'',method:'derive:fan_presence',derivedFromDocument:true,provenanceNote:src.building===b?'Brasseurs d’air lus dans le document.':'Brasseurs d’air prévus pour toute l’opération (document sans bâtiment précisé).'}); row.fan_presence='Oui'; } }
    // v2.36.4 — Oui seulement pour un vrai système de froid ; « Ventouse ou conduit », « Poêle », « • autres »… ne disent rien (case vide).
    if(!empty('cooling')){ const cv=normalizeText(String(row.cooling)).toLowerCase();
      const ca=/^(?:aucun|non|sans|pas de)\b/.test(cv)?'Non':/clim|split|r[eé]versible|rafra[iî]chiss|froid|adiabatique|geocooling|free[\s-]?cooling|\bvrv\b|\bdrv\b|ventilo[\s-]?convecteur|thermo[\s-]?frigo/.test(cv)?'Oui':null;
      if(ca) derive('cooling_active',ca,'cooling',`Refroidissement : ${row.cooling}.`); }
  }
  return result;
}

export function freeSearch(docs,query){
  const rawQuery=query.trim(); if(!rawQuery) return [];
  const qlow=normLower(rawQuery);
  const surfaceQuery=/\b(?:shab|sref|surt|srt|surface)\b/.test(qlow);
  const cepQuery=/\bcep\b|cep\s*,?\s*nr/.test(qlow);
  const icEnergyQuery=/\bic\s*(?:energie|énergie)\b|icenergie/.test(qlow);
  const icComponentsQuery=/\bic\s*composants?\b|iccomposant/.test(qlow);
  const icQuery=icEnergyQuery||icComponentsQuery||/^\s*ic\s*$/.test(qlow);

  let variants=[rawQuery];
  if(surfaceQuery) variants.push('shab','sref','surface habitable','surface de référence','surface utile','surt','srt','surface du bâtiment');
  else {
    const synonymGroups={
      toiture:['toiture','plancher haut','combles'],facade:['facade','mur','paroi verticale'],chaudiere:['chaudiere','chauffage'],isolation:['isolation','isolant','thermique']
    };
    for(const [key,arr] of Object.entries(synonymGroups)) if(qlow.includes(key)) variants.push(...arr);
  }
  if(cepQuery) variants.push('cep','coefficient cep','consommations annuelles par poste');
  if(icEnergyQuery) variants.push('ic énergie','ic energie','energie ce','énergie ce');
  else if(icComponentsQuery) variants.push('ic composants','iccomposant');
  else if(icQuery) variants.push('ic','carbone','acv');
  const uniqueVariants=[...new Set(variants.map(v=>normLower(v)).filter(Boolean))];

  const variantScore=(variant,text)=>{
    const vt=variant.split(/[^a-z0-9]+/).filter(x=>x.length>1||x==='ic'); if(!vt.length) return 0;
    const tt=new Set(normLower(text).split(/[^a-z0-9]+/).filter(Boolean));
    return vt.reduce((n,t)=>n+(tt.has(t)?1:0),0)/vt.length;
  };
  const surfacePositive=t=>/\bshab\b|\bs\s*ref\b|\bsref\b|\bsurt\b|\bsrt\b|\bshonrt\b|surface\s+(?:habitable|utile|r[eé]glementaire|thermique|totale\s+(?:du\s+)?b[aâ]timent|(?:de\s+)?reference|(?:de\s+)?référence|(?:totale\s+)?du\s+batiment|(?:totale\s+)?du\s+bâtiment|de\s+plancher)/i.test(t);
  const surfaceNoise=t=>/ratio\s*1\s*\/\s*6|surface\s+(?:de\s+)?(?:parcelle|vegetalis|végétalis|arrosee|arrosée|impermeabilis|imperméabilis|facade|façade|baie|paroi|plancher\s+(?:haut|bas)|toiture|mur|isolant)|temperature\s+de\s+surface|température\s+de\s+surface|surface\s+(?:totale\s+)?d[eé]perditive|(?:kwhep|kwh|w|kg[^|]{0,12})\s*\/\s*m(?:2|²)\s*(?:shab|sref|surt|srt)\b/i.test(t);
  const surfaceRelevant=t=>surfacePositive(t)&&!surfaceNoise(t);
  const surfaceDataSegment=t=>surfaceRelevant(t)
    && /(?:m(?:2|²)|[:=]\s*[-+]?\d)/i.test(t)
    && !/(?:w\s*\/|kwh\s*\/|kg\s*(?:eq\.?\s*)?co2\s*\/|ratio|q4pa|d[eé]perdition|coefficient|seuil|max(?:imum)?\b)/i.test(t);
  const intentRelevant=t=>{
    if(surfaceQuery) return String(t).split('|').some(seg=>surfaceRelevant(seg));
    if(icEnergyQuery) return /\bic\s*(?:energie|énergie)\b|icenergie|energie\s*\(\s*ce\s*\)|énergie\s*\(\s*ce\s*\)/i.test(t);
    if(icComponentsQuery) return /\bic\s*composants?\b|iccomposant/i.test(t);
    if(icQuery) return /\bic\b|iccomposant|icenergie|\bacv\b|kg\s*(?:eq\.?\s*)?co2/i.test(t);
    if(cepQuery) return /\bcep\b|consommations?\s+annuelles?\s+par\s+poste/i.test(t);
    return true;
  };
  const probableNumber=(current,context)=>{
    const segments=String(context).split('|').map(x=>x.trim()).filter(Boolean);
    const safeCurrent=maskNonDataNumerics(current), safeContext=maskNonDataNumerics(context);
    let nums=numbersIn(safeCurrent); if(!nums.length) nums=numbersIn(safeContext);
    if(surfaceQuery){
      // Prendre la valeur sur le segment portant réellement le libellé de surface,
      // pas un numéro d'article situé sur la ligne voisine.
      const surfaceSegment=segments.find(seg=>surfaceDataSegment(seg)&&numbersIn(maskNonDataNumerics(seg)).some(v=>v>20&&v<250000));
      if(!surfaceSegment) return null;
      const clean=normalizeText(maskNonDataNumerics(surfaceSegment));
      const explicitPatterns=[
        /\bshab(?:\s*(?:\/|ou)\s*(?:su|surt))?\s*(?:m(?:2|²))?\s*[:=]?\s*([-+]?\d+(?:[\s.]\d{3})*(?:[,.]\d+)?)/i,
        /\bs\s*ref(?:\s*\/\s*usage\s+principal)?\s*(?:m(?:2|²))?\s*[:=]?\s*([-+]?\d+(?:[\s.]\d{3})*(?:[,.]\d+)?)/i,
        /\bsref(?:\s*\/\s*usage\s+principal)?\s*(?:m(?:2|²))?\s*[:=]?\s*([-+]?\d+(?:[\s.]\d{3})*(?:[,.]\d+)?)/i,
        /surface\s+(?:habitable|utile|r[eé]glementaire|thermique|(?:totale\s+)?du\s+b[aâ]timent|de\s+plancher|(?:de\s+)?r[eé]f[eé]rence)[^0-9]{0,35}([-+]?\d+(?:[\s.]\d{3})*(?:[,.]\d+)?)/i,
        /\b(?:surt|srt|shonrt)\b\s*(?:m(?:2|²))?\s*[:=]?\s*([-+]?\d+(?:[\s.]\d{3})*(?:[,.]\d+)?)/i
      ];
      for(const re of explicitPatterns){ const m=clean.match(re); if(m){ const v=Number(String(m[1]).replace(/\s/g,'').replace(',','.')); if(v>20&&v<250000) return v; } }
      const vals=numbersIn(clean).filter(v=>v>20&&v<250000);
      return vals[0]??null;
    }
    if(cepQuery){
      const wantsNr=/cep\s*,?\s*nr|cepnr/.test(qlow), wantsMax=/\bmax\b/.test(qlow);
      const coeffLine=segments.find(x=>/coefficients?\s+cep\s*\/\s*cep\s*(?:max)?/i.test(x));
      const coeffNums=numbersIn(maskNonDataNumerics(coeffLine||'')).filter(v=>v>=-100&&v<5000);
      if(coeffLine && coeffNums.length>=4){
        if(wantsNr&&wantsMax) return coeffNums[3];
        if(wantsNr) return coeffNums[2];
        if(wantsMax) return coeffNums[1];
        return coeffNums[0];
      }
      // Lignes de synthèse RE2020 : « Cep 45,5 80,5 43,48 » / « Cep,nr 45,5 59 22,88 ».
      const rowRe=wantsNr?/^\s*cep\s*,?\s*nr\b/i:/^\s*cep\b(?!\s*,?\s*nr)/i;
      const row=segments.find(x=>rowRe.test(normalizeText(x)));
      if(row){
        const vals=numbersIn(maskNonDataNumerics(row)).filter(v=>v>=-100&&v<5000);
        if(vals.length){ if(wantsMax&&vals.length>=2) return vals[1]; return vals[0]; }
      }
      // Recherche par poste : refroidissement, éclairage, auxiliaires, déplacements...
      const postPatterns=[];
      if(/refroid|clim|froid/.test(qlow)) postPatterns.push(/refroid|clim|froid/i);
      if(/eclairage|éclairage/.test(qlow)) postPatterns.push(/eclairage|éclairage/i);
      if(/aux.*vent|ventilat/.test(qlow)) postPatterns.push(/aux.*vent|ventilat/i);
      if(/aux.*dist|distribution/.test(qlow)) postPatterns.push(/aux.*dist|distribution/i);
      if(/deplacement|déplacement|ascenseur|mobilite|mobilité/.test(qlow)) postPatterns.push(/deplacement|déplacement|ascenseur|mobilite|mobilité/i);
      if(postPatterns.length){
        const rowPost=segments.find(x=>postPatterns.some(re=>re.test(x))&&numbersIn(maskNonDataNumerics(x)).length);
        if(rowPost){ const vals=numbersIn(maskNonDataNumerics(rowPost)).filter(v=>v>=0&&v<5000); if(vals.length) return vals[vals.length-1]; }
      }
      // Sans ligne Cep explicite, ne pas prendre un numéro d'article, une surface ou un millésime voisin.
      return null;
    }
    if(icComponentsQuery){
      const explicit=normalizeText(context).match(/\bic\s*composants?\s*(?:=|:)?\s*([-+]?\d+(?:[,.]\d+)?)/i)||normalizeText(context).match(/\biccomposant\s*(?:=|:)?\s*([-+]?\d+(?:[,.]\d+)?)/i);
      if(explicit) return parseFloat(explicit[1].replace(',','.'));
    }
    if(icEnergyQuery){
      const explicit=normalizeText(context).match(/\bic\s*(?:energie|énergie)\s*(?:=|:)?\s*([-+]?\d+(?:[,.]\d+)?)/i)||normalizeText(context).match(/\bicenergie\s*(?:=|:)?\s*([-+]?\d+(?:[,.]\d+)?)/i);
      if(explicit) return parseFloat(explicit[1].replace(',','.'));
      // Dans les tableaux ACV, l'intitulé « Energie (CE) » est souvent sur la ligne précédente
      // et la valeur du poste sur la ligne courante : le dernier nombre de la ligne est le total.
      const rowVals=numbersIn(safeCurrent).filter(v=>v>=0&&v<100000); if(rowVals.length) return rowVals[rowVals.length-1];
    }
    return nums.length?nums[nums.length-1]:null;
  };

  const results=[];
  for(const d of docs){
    for(const page of d.read?.pages||[]){
      const lines=page.lines||[];
      for(let i=0;i<lines.length;i++){
        const line=lines[i], text=line.text||'';
        // Une fenêtre élargie est nécessaire pour les tableaux PDF où l'intitulé de section
        // (ex. « ENERGIE (CE) » / « IC composants » / « SRef ») est séparé de la ligne de valeur.
        // On reste local à la page afin d'éviter de mélanger des tableaux éloignés.
        const context=lines.slice(Math.max(0,i-4),Math.min(lines.length,i+5)).map(x=>x.text||'').filter(Boolean).join(' | ');
        if(!intentRelevant(context)) continue;
        if(cepQuery && /chapitre\s+\d+.*cep/i.test(normLower(context)) && !/coefficients?\s+cep|consommations?\s+annuelles?/i.test(normLower(context))) continue;
        const baseScore=Math.max(0,...uniqueVariants.map(v=>variantScore(v,context))); if(baseScore<0.5) continue;
        const low=normLower(text); const headingLike=/^(?:chapitre|section|partie)\s+\d+\b|^\d+(?:\.\d+){1,}\.?\s+|logiciel\s+et\s+version|version\s*:/i.test(low);
        // En ACV, une ligne voisine peut contenir « IC énergie » alors que la ligne courante
        // n'est qu'un identifiant/numéro de section. On ne garde que les vraies lignes de
        // données énergie (libellé IC, poste, total, ou section Energie (CE)).
        if(icEnergyQuery && !/(?:\bic\s*(?:energie|énergie)\b|icenergie|energie\s*\(\s*ce\s*\)|énergie\s*\(\s*ce\s*\)|chauffage|refroidissement|\becs\b|eclairage|éclairage|auxiliaires?|ventilat(?:eur|ion)|distribution|deplacements?|déplacements?|ascenseur|parking|total\s+(?:lot|:))/i.test(text)) continue;
        const probable=headingLike?null:probableNumber(text,context);
        if(surfaceQuery && probable!==null){
          const validCarrier=String(context).split('|').map(x=>x.trim()).filter(Boolean).some(seg=>surfaceDataSegment(seg)&&numbersIn(maskNonDataNumerics(seg)).some(v=>Math.abs(v-probable)<1e-6));
          if(!validCarrier) continue;
        }
        if((surfaceQuery||cepQuery||icQuery) && probable===null) continue;
        if((cepQuery||icQuery) && headingLike && probable===null) continue;
        const numericBonus=probable!==null?.08:0, exactBonus=variantScore(qlow,context)>=.99?.06:0;
        const rank=baseScore+numericBonus+exactBonus-(headingLike?.18:0);
        const confidence=Math.min(.98,.46+baseScore*.46+numericBonus+exactBonus); if(confidence<MIN_RETAINED_CONFIDENCE) continue;
        results.push({value:probable??'—',numericValue:probable,document:d.name,docId:d.id,page:page.page,building:buildingForPosition(d,page.page,line.index),excerpt:normalizeText(context).slice(0,420),confidence,score:rank});
      }
    }
  }
  const seen=new Set();
  return results.sort((a,b)=>b.score-a.score||b.confidence-a.confidence).filter(x=>{ const k=`${x.docId}|${x.page}|${x.building}|${x.value}`; if(seen.has(k)) return false; seen.add(k); return true; }).slice(0,150);
}


export function runSelfTests(){
  const tests=[]; const assert=(name,ok,details='')=>tests.push({name,ok:!!ok,details});
  const mk=(text,type=DOC_TYPES.RSET_RE2020)=>({id:'test',name:'RSET_TEST.pdf',type,read:{pages:[{page:1,lines:text.split('\n').map((text,index)=>({text,index})),text}],text},buildings:{names:['Bâtiment A'],hits:[{building:'Bâtiment A',page:1,line:0}]}});
  const r=parseDocument(mk('Bâtiment A\nCoefficient Bbio | 43,8 | 65,9 | 33,5\nCoefficients Cep / Cepmax - Cep,nr / Cep,nrmax | 65 | 82,3 | 65 | 67,8 | 21 | 4,1\nDH = 988,2'));
  const get=f=>r.find(o=>o.field===f)?.value;
  assert('RSET Bbio',get('bbio')===43.8,`obtenu ${get('bbio')}`); assert('RSET Bbio Max',get('bbio_max')===65.9); assert('RSET Cep',get('cep')===65); assert('RSET Cep Max',get('cep_max')===82.3); assert('RSET Cepnr',get('cepnr')===65); assert('RSET Cepnr Max',get('cepnr_max')===67.8); assert('RSET DH',get('dh')===988.2);
  const t=parseDocument(mk('Bâtiment A\nT2 T3 T4',DOC_TYPES.RSET_RE2020)); assert('Typologies interdites dans parseur RSET',!t.some(o=>o.field==='housing_typologies'));
  assert('Colonnes numériques non concaténées',JSON.stringify(numbersIn('505 212 162 116'))===JSON.stringify([505,212,162,116]));
  assert('Vitrage Climawin feuilleté 8/16(argon)/44.2',normalizeGlazingType('8/16(argon)/44.2 Si')==='8.16.44.2 Ar');
  assert('Vitrage Climawin feuilleté 44.2/16(argon)/4',normalizeGlazingType('44.2/16(argon)/4')==='44.2.16.4 Ar');
  const dhTable=parseDocument(mk('Bâtiment A\nZone / Groupes SRef Indicateur degrés-heures (DH) en °C.h\nNb heures inconfort\nOui | 663,4 | 505 | 212 | 162 | 116 | Conforme\nNon | 475,1 | 791,4 | 266 | 211 | 164 | Conforme',DOC_TYPES.RSET_RE2020)); assert('Tableau DH réel',dhTable.some(o=>o.field==='dh'&&o.value===791.4)); assert('SHAB jamais calculée depuis le tableau DH',!dhTable.some(o=>o.field==='shab'));
  const shabDoc=mk('Bâtiment : Batiment A\nZone(s) du bâtiment Usage zone S (m²) Surface utile SU ou surf. hab. SHAB Nombre de groupes\nZone traversante\n604,1 604,1 1\nZone non traversante\n914,1 914,1 1\nNombre de logements 25',DOC_TYPES.RSET_RE2020); const shabParsed=parseDocument(shabDoc); assert('SHAB Chapitre 2 = somme colonne SHAB',shabParsed.some(o=>o.field==='shab'&&Math.abs(o.value-1518.2)<0.001),String(shabParsed.find(o=>o.field==='shab')?.value));
  const namedBuilding=mk('Bâtiment : BAT Fa - Bat de 3 MI accolés\nIdentifiant Bâtiment \"BAT Fa - Bat de 3 MI accolés\"',DOC_TYPES.RSET_RE2020); namedBuilding.buildings=detectBuildings(namedBuilding); assert('Nom bâtiment RSET descriptif conservé',namedBuilding.buildings.names.includes('Bâtiment FA - BAT DE 3 MI ACCOLES'),namedBuilding.buildings.names.join(', '));
  const detailDoc=mk('Bâtiment : Batiment B\nCoefficient Bbio | 50 | 70 | 28,6\nCoefficients Cep / Cepmax - Cep,nr / Cep,nrmax | 72 | 89,1 | 72 | 73,4 | 19,2 | 1,9\nBatiment B S : 1138,5 Consommations et productions annuelles du bâtiment par poste et par type d’énergie exprimée en énergie finale\nGaz FOD Bois Electricité Réseau de chaleur\nPoste de consommation Chauffage 0 0 0 16,8 0\nRefroidissement 0 0 0 1,1 0\nECS 0 0 0 9,3 0\nEclairage 1,9\nAuxiliaires VMC 0,5\nAuxiliaires distribution 0\nDéplacement 1,7\nS Consommations annuelles par poste en énergie finale\nCH FR ECS Eclairage Aux. ventilation Aux. distribution Déplacements Mobilier Prod. photovoltaïque Prod. cogénération Total annuel\nBâtiment (Batiment B) 1138,5 16,8 1,1 9,3 1,9 0,5 0 1,7 24,8 0 0 56,1\nS Consommations annuelles par poste en énergie finale\nGaz FOD Bois Electricité Réseau chaleur Prod. photovoltaïque Prod. cogénération Total annuel\nBâtiment (Batiment B) 1138,5 0 0 0 31,3 0 0 0 31,3',DOC_TYPES.RSET_RE2020); const detailParsed=parseDocument(detailDoc); assert('RSET sorties détaillées -> Cep éclairage',detailParsed.some(o=>o.field==='cep_lighting'&&Math.abs(o.value-4.37)<0.001),String(detailParsed.find(o=>o.field==='cep_lighting')?.value)); assert('RSET sorties détaillées -> Cep refroidissement',detailParsed.some(o=>o.field==='cep_cooling'&&Math.abs(o.value-2.53)<0.001),String(detailParsed.find(o=>o.field==='cep_cooling')?.value)); assert('RSET sorties détaillées -> Cep électricité',detailParsed.some(o=>o.field==='cep_electricity'&&Math.abs(o.value-71.99)<0.001),String(detailParsed.find(o=>o.field==='cep_electricity')?.value));
  const d=parseDocument(mk('Bâtiment A\nFaçade : laine de roche 160 mm R = 4,50',DOC_TYPES.CCTP)); assert('Isolant façade normalisé',d.some(o=>o.field==='wall_insulation'&&o.value==='Laine de roche')); assert('Épaisseur façade',d.some(o=>o.field==='wall_insulation_thickness'&&o.value===160)); assert('R façade',d.some(o=>o.field==='wall_insulation_r'&&o.value===4.5));
  const thresholdDoc={id:'threshold-test',name:'TEST.pdf',type:DOC_TYPES.CCTP,buildings:{names:['Bâtiment A']}};
  const thresholdOcc=[
    {field:'structure',value:'Sous seuil',building:'Bâtiment A',docId:'threshold-test',fileName:'TEST.pdf',docType:DOC_TYPES.CCTP,page:1,excerpt:'test 89%',confidence:0.89,method:'test',sourceTier:'main'},
    {field:'ventilation',value:'Au seuil',building:'Bâtiment A',docId:'threshold-test',fileName:'TEST.pdf',docType:DOC_TYPES.CCTP,page:1,excerpt:'test 90%',confidence:0.90,method:'test',sourceTier:'main'}
  ];
  const thresholdResult=consolidate([thresholdDoc],thresholdOcc,DEFAULT_SOURCE_RULES,'Test seuil');
  assert('Confiance < 90 % exclue',thresholdResult.rows[0].structure===undefined);
  assert('Confiance >= 90 % retenue',thresholdResult.rows[0].ventilation==='Au seuil');
  const rich=parseDocument(mk('Façade extérieure : doublage ITE ROCKMUR ép. 160 mm résistance thermique R = 4,50\nVentilation : VMC simple flux hygro B\nChauffage projet : chaudière gaz à condensation\nECS : chauffe-eau thermodynamique CET\nMenuiseries extérieures : châssis aluminium double vitrage faible émissivité, volets roulants',DOC_TYPES.CCTP));
  assert('Alias isolant produit -> Laine de roche',rich.some(o=>o.field==='wall_insulation'&&o.value==='Laine de roche'));
  assert('Contexte ITE épaisseur',rich.some(o=>o.field==='wall_insulation_thickness'&&o.value===160));
  assert('VMC hygro B élargie',rich.some(o=>o.field==='ventilation'&&o.value==='VMC Hygro B'));
  assert('Chaudière condensation élargie',rich.some(o=>o.field==='heating_mode_after'&&o.value==='Chaudière condensation'));
  assert('CET élargi',rich.some(o=>o.field==='ecs'&&o.value==='Chauffe-eau thermodynamique'));
  assert('Menuiserie alu élargie',rich.some(o=>o.field==='window_material'&&o.value==='Aluminium'));
  assert('Vitrage VIR élargi',rich.some(o=>o.field==='window_glazing'&&o.value==='Double vitrage VIR'));
  const program=parseDocument(mk('Construction de 53 logements\nA 001 T4 - 79,22 m²\nB 001 T3 - 65,74 m²\nB 004 T2 - 45,26 m²',DOC_TYPES.PLAN));
  assert('Nombre logements formulation construction de',program.some(o=>o.field==='housing_count'&&o.value===53));
  assert('Typologies plan agrégées',program.some(o=>o.field==='housing_typologies'&&/T2/.test(o.value)&&/T3/.test(o.value)&&/T4/.test(o.value)));
  const mixedText='Bâtiment A\nToiture terrasse : isolant TMS ép. 120 mm R = 5,45\nPlancher bas sur parking : laine de verre GR32 100 mm R = 3,15\nChauffage projet : chaudière gaz à condensation - gaz naturel\nECS projet : chauffe-eau thermodynamique CET - électricité';
  const mixedDoc=mk(mixedText,DOC_TYPES.CCTP); mixedDoc.name='CCTP_TEST.pdf';
  const mixedParsed=parseDocument(mixedDoc);
  assert('Contexte voisin sans contamination toiture/plancher',mixedParsed.some(o=>o.field==='roof_insulation'&&o.value==='PUR')&&!mixedParsed.some(o=>o.field==='roof_insulation'&&o.value==='Laine de verre'));
  assert('Bibliothèque cœur = 150 variantes demandées',CORE_INSULATION_VARIANT_COUNT===150,String(CORE_INSULATION_VARIANT_COUNT));
  assert('Bibliothèque isolants totale = 173 variantes',INSULATION_LIBRARY_VARIANT_COUNT===173,String(INSULATION_LIBRARY_VARIANT_COUNT));
  const mixedResult=analyzeDocuments([mixedDoc],structuredClone(DEFAULT_SOURCE_RULES),'Test vocabulaire');
  assert('Détections contextuelles conservées à >= 90 %',mixedResult.rows[0].roof_insulation==='PUR'&&mixedResult.rows[0].heating_mode_after==='Chaudière condensation');
  const libDoc=mk('Façade extérieure ITE : Isover GR32 ép. 120 mm',DOC_TYPES.CCTP); libDoc.name='CCTP_LIBRARY.pdf'; const libResult=analyzeDocuments([libDoc],structuredClone(DEFAULT_SOURCE_RULES),'Test bibliothèque');
  const libR=libResult.finals.find(o=>o.field==='wall_insulation_r'); assert('Fallback R bibliothèque avec produit + épaisseur',libR?.value===3.75&&libR?.libraryDerived===true,`${libR?.value} ${libR?.method}`);
  const directLibDoc=mk('Façade extérieure ITE : Isover GR32 ép. 120 mm R = 3,80',DOC_TYPES.CCTP); directLibDoc.name='CCTP_DIRECT.pdf'; const directLibResult=analyzeDocuments([directLibDoc],structuredClone(DEFAULT_SOURCE_RULES),'Test priorité directe'); const directR=directLibResult.finals.find(o=>o.field==='wall_insulation_r'); assert('R direct prioritaire sur bibliothèque',directR?.value===3.8&&!directR?.libraryDerived,`${directR?.value} ${directR?.method}`);
  const sourcePriorityDocR={id:'rset-priority',name:'RSET.pdf',type:DOC_TYPES.RSET_RE2020,buildings:{names:['Bâtiment A']}};
  const sourcePriorityDocC={id:'cctp-priority',name:'CCTP.pdf',type:DOC_TYPES.CCTP,buildings:{names:['Bâtiment A']}};
  const sourcePriorityResult=consolidate([sourcePriorityDocR,sourcePriorityDocC],[{field:'wall_insulation_r',value:3.7,building:'Bâtiment A',docId:'rset-priority',fileName:'RSET.pdf',docType:DOC_TYPES.RSET_RE2020,page:1,excerpt:'RSET R=3,7',confidence:.91,method:'test:rset-direct',sourceTier:'main'},{field:'wall_insulation_r',value:3.8,building:'Bâtiment A',docId:'cctp-priority',fileName:'CCTP.pdf',docType:DOC_TYPES.CCTP,page:1,excerpt:'CCTP R=3,8',confidence:.99,method:'test:cctp-direct',sourceTier:'main'}],DEFAULT_SOURCE_RULES,'Test priorité RSET');
  assert('Isolation directe RSET prioritaire',sourcePriorityResult.rows[0].wall_insulation_r===3.7,String(sourcePriorityResult.rows[0].wall_insulation_r));
  const fuzzyDoc=mk('Façade extérieure ITE : Pavaflx Confort ép. 120 mm',DOC_TYPES.CCTP); fuzzyDoc.name='CCTP_FUZZY.pdf'; const fuzzyResult=analyzeDocuments([fuzzyDoc],structuredClone(DEFAULT_SOURCE_RULES),'Test fuzzy');
  assert('Nom produit proche / faute légère reconnu',fuzzyResult.rows[0].wall_insulation==='Fibre de bois'&&fuzzyResult.rows[0].wall_insulation_r===3.15,`${fuzzyResult.rows[0].wall_insulation} / ${fuzzyResult.rows[0].wall_insulation_r}`);
  const noThicknessDoc=mk('Façade extérieure ITE : Isover GR32',DOC_TYPES.CCTP); noThicknessDoc.name='CCTP_NO_THICKNESS.pdf'; const noThicknessResult=analyzeDocuments([noThicknessDoc],structuredClone(DEFAULT_SOURCE_RULES),'Test pas invention');
  assert('Produit sans épaisseur : aucun R bibliothèque inventé',noThicknessResult.rows[0].wall_insulation_r===undefined,String(noThicknessResult.rows[0].wall_insulation_r));
  assert('ECS ne récupère pas le vecteur chauffage voisin',mixedResult.rows[0].ecs_vector_after==='Électricité');

  // RSET RT2012 multi-bâtiments : le registre Chapitre 2 doit créer exactement une ligne par identifiant.
  const multiText=`Nombre de bâtiments/zones du projet 4 ( Bât. 1 : 2 zones. Bât. 2 : 2 zones. Bât. 3 : 1 zone. Bât. 4 : 3 zones. )
Identifiant Bâtiment Bat 100
Identifiant Bâtiment Bat 200
Identifiant Bâtiment Bat 300
Identifiant Bâtiment Bat 400`;
  const multiDoc={id:'multi-rt',name:'RSET_RT2012.pdf',type:DOC_TYPES.RT2012,read:{pages:[{page:1,text:multiText,lines:multiText.split('\n').map((text,index)=>({text,index}))}],text:multiText}};
  multiDoc.buildings=detectBuildings(multiDoc);
  assert('RT2012 registre maître = 4 bâtiments',multiDoc.buildings.names.length===4&&multiDoc.buildings.expectedCount===4,multiDoc.buildings.names.join(', '));
  const multiConsolidated=consolidate([multiDoc],[],DEFAULT_SOURCE_RULES,'Multi');
  assert('RT2012 4 bâtiments = 4 lignes export',multiConsolidated.rows.length===4,String(multiConsolidated.rows.length));

  // En RT2012, les sorties détaillées sont déjà exprimées en énergie primaire : aucune conversion ×2,3.
  const epText=`Identifiant Bâtiment Bat 100
Résultats sorties détaillées
Bat 100
Consommations et productions annuelles du bâtiment par poste et par type d'énergie exprimée en énergie primaire (kWh ep/m2 SRT)
Gaz FOD Charbon Bois Electricité Réseau de chaleur
Chauffage 25,5 0 0 0 0,6 0
ECS 22,5 0 0 0 0,5 0
Eclairage 4,1
Auxiliaires VMC 1,3
Auxiliaires distribution 1,6
SRT m2 Consommations annuelles par poste en énergie primaire (kWh ep/m2 SRT)
Chauffage Refroid. ECS Eclairage Auxiliaires VMC Aux. distribution Prod. photov. Prod. cogénération Total annuel
Bâtiment (Bat 100) 947,3 26,1 0 23 4,1 1,3 1,6 0 0 56,1
SRT m2 Consommations annuelles par poste en énergie primaire (kWh ep/m2 SRT)
Gaz FOD Charbon Bois Electricité Réseau chaleur Prod. photov. Prod. cogénération Total annuel
Bâtiment (Bat 100) 947,3 48 0 0 0 8,2 0 0 0 56,2`;
  const epDoc={id:'ep-rt',name:'RSET_RT2012_EP.pdf',type:DOC_TYPES.RT2012,read:{pages:[{page:1,text:epText,lines:epText.split('\n').map((text,index)=>({text,index,items:[]}))}],text:epText}}; epDoc.buildings=detectBuildings(epDoc);
  const epParsed=parseDocument(epDoc);
  assert('RT2012 Cep détaillé primaire lu sans reconversion',epParsed.some(o=>o.field==='cep_lighting'&&o.value===4.1)&&epParsed.some(o=>o.field==='cep_electricity'&&o.value===8.2),`${epParsed.find(o=>o.field==='cep_lighting')?.value}/${epParsed.find(o=>o.field==='cep_electricity')?.value}`);

  // RE2020 : tableaux PDF fréquemment éclatés sur plusieurs lignes.
  const reSplitText=`Identifiant Bâtiment Batiment A
Résultats sorties détaillées - (Batiment A)
S Consommations annuelles par poste en énergie finale
CH FR ECS Eclairage Aux. ventilation Aux. distribution Déplacements Mobilier Prod. photovoltaïque Prod. cogénération Total annuel
Bâtiment
(Batiment A)
1169,1 10,4 4,7 7,8 2 0,6 0 0,1 24,8 0 0 50,4
S Consommations annuelles par poste en énergie finale
Gaz FOD Bois Electricité Réseau chaleur Prod. photovoltaïque Prod. cogénération Total annuel
Bâtiment (Batiment A) 1169,1 0 0 0 25,6 0 0 0 25,6
Bâtiment / Zone(s) S Coefficient Cep Coefficient Cep,nr
Bâtiment (Batiment A) 1169,1 72,3 59,6
Cep,nr Cep,nr_Max Gain en %
Cep,nr 59,6 67,5 11,7`;
  const reSplitDoc={id:'re-split',name:'RSET_RE2020_SPLIT.pdf',type:DOC_TYPES.RSET_RE2020,read:{pages:[{page:1,text:reSplitText,lines:reSplitText.split('\n').map((text,index)=>({text,index,items:[]}))}],text:reSplitText}}; reSplitDoc.buildings=detectBuildings(reSplitDoc);
  const reSplitParsed=parseDocument(reSplitDoc);
  assert('RE2020 ligne bâtiment éclatée -> Cep refroidissement',reSplitParsed.some(o=>o.field==='cep_cooling'&&Math.abs(o.value-10.81)<.001),String(reSplitParsed.find(o=>o.field==='cep_cooling')?.value));
  assert('RE2020 ligne bâtiment éclatée -> Cep éclairage',reSplitParsed.some(o=>o.field==='cep_lighting'&&Math.abs(o.value-4.6)<.001),String(reSplitParsed.find(o=>o.field==='cep_lighting')?.value));
  assert('RE2020 ligne bâtiment éclatée -> Cep auxiliaire ventilation',reSplitParsed.some(o=>o.field==='cep_aux_vent'&&Math.abs(o.value-1.38)<.001),String(reSplitParsed.find(o=>o.field==='cep_aux_vent')?.value));
  assert('RE2020 ligne bâtiment éclatée -> Cep auxiliaire distribution = 0',reSplitParsed.some(o=>o.field==='cep_aux_dist'&&o.value===0),String(reSplitParsed.find(o=>o.field==='cep_aux_dist')?.value));
  assert('RE2020 ligne bâtiment éclatée -> Cep déplacement occupants',reSplitParsed.some(o=>o.field==='cep_mobility'&&Math.abs(o.value-.23)<.001),String(reSplitParsed.find(o=>o.field==='cep_mobility')?.value));
  assert('RE2020 tableau coefficient -> Cep,nr',reSplitParsed.some(o=>o.field==='cepnr'&&o.value===59.6),String(reSplitParsed.find(o=>o.field==='cepnr')?.value));
  assert('RE2020 récapitulatif -> Cep,nr max',reSplitParsed.some(o=>o.field==='cepnr_max'&&o.value===67.5),String(reSplitParsed.find(o=>o.field==='cepnr_max')?.value));

  // Deux bâtiments successifs : les identifiants courts A/B ne doivent jamais se contaminer.
  const multiReText=`Identifiant Bâtiment Batiment A
Coefficients Cep / Cepmax - Cep,nr / Cep,nrmax 82,7 88,9 35,3 73,2 7 51,8
Résultats sorties détaillées - (Batiment A)
S Consommations annuelles par poste en énergie finale
CH FR ECS Eclairage Aux. ventilation Aux. distribution Déplacements Mobilier Prod. photovoltaïque Prod. cogénération Total annuel
Bâtiment (Batiment A) 1169,1 10,4 4,7 7,8 2 0,6 0 0,1 24,8 0 0 50,4
Identifiant Bâtiment Batiment B
Coefficients Cep / Cepmax - Cep,nr / Cep,nrmax 84,4 86,3 35,7 71,1 2,2 49,8
Résultats sorties détaillées - (Batiment B)
S Consommations annuelles par poste en énergie finale
CH FR ECS Eclairage Aux. ventilation Aux. distribution Déplacements Mobilier Prod. photovoltaïque Prod. cogénération Total annuel
Bâtiment (Batiment B) 1323,3 10,1 4,6 7,6 2 0,6 0 0,1 24,8 0 0 49,8`;
  const multiReDoc={id:'multi-re',name:'RSET_MULTI.pdf',type:DOC_TYPES.RSET_RE2020,read:{pages:[{page:1,text:multiReText,lines:multiReText.split('\n').map((text,index)=>({text,index,items:[]}))}],text:multiReText}}; multiReDoc.buildings=detectBuildings(multiReDoc);
  const multiReParsed=parseDocument(multiReDoc);
  const val=(b,f)=>multiReParsed.find(o=>o.building===b&&o.field===f&&o.method==='rset:cep-table')?.value;
  assert('RSET multi-bâtiments : Cep,nr A conservé sur A',val('Bâtiment A','cepnr')===35.3,String(val('Bâtiment A','cepnr')));
  assert('RSET multi-bâtiments : Cep,nr B conservé sur B',val('Bâtiment B','cepnr')===35.7,String(val('Bâtiment B','cepnr')));
  const postVal=(b,f)=>multiReParsed.find(o=>o.building===b&&o.field===f&&o.method==='rset:detailed-output-cep')?.value;
  assert('RSET multi-bâtiments : refroidissement B rattaché au bon bâtiment',Math.abs((postVal('Bâtiment B','cep_cooling')??0)-10.58)<.001,String(postVal('Bâtiment B','cep_cooling')));

  // Analyse incrémentale : un document déjà extrait réutilise son cache et n'est pas reparsé.
  const thermalFixture=mk(`ETUDE ÉNERGÉTIQUE TH-CEx\nÉtat Existant Bâtiment\nUbat du bâtiment 1,580\nCoefficient Cep Existant (kWh énergie primaire / m² Shon) 198,0\nÉtat projeté Scénario 2\nUbat du bâtiment 0,660\nCoefficient Cep Projet (kWh énergie primaire / m² Shon) 97,7\nCoefficient Cep Réf. (kWh énergie primaire / m² Shon) 157,7\nECLAIRAGE\nTotal Energie primaire (kWh EP /m²Shon) 27,8\nAUXILIAIRES\nVent - Total Energie primaire (kwh EP /m²Shon) 5,1`,DOC_TYPES.THERMAL);
  const thermalParsed=parseDocument(thermalFixture);
  assert('Étude thermique -> Ubat avant',thermalParsed.some(o=>o.field==='ubat_before'&&o.value===1.58),String(thermalParsed.find(o=>o.field==='ubat_before')?.value));
  assert('Étude thermique -> Ubat projet',thermalParsed.some(o=>o.field==='ubat_after'&&o.value===0.66),String(thermalParsed.find(o=>o.field==='ubat_after')?.value));
  assert('Étude thermique -> Cep projet',thermalParsed.some(o=>o.field==='cep'&&o.value===97.7),String(thermalParsed.find(o=>o.field==='cep')?.value));
  assert('Étude thermique -> Cep référence',thermalParsed.some(o=>o.field==='cep_max'&&o.value===157.7),String(thermalParsed.find(o=>o.field==='cep_max')?.value));
  assert('Étude thermique -> Cep éclairage',thermalParsed.some(o=>o.field==='cep_lighting'&&o.value===27.8),String(thermalParsed.find(o=>o.field==='cep_lighting')?.value));
  assert('Étude thermique -> Cep auxiliaire ventilation',thermalParsed.some(o=>o.field==='cep_aux_vent'&&o.value===5.1),String(thermalParsed.find(o=>o.field==='cep_aux_vent')?.value));
  const cachedDoc={id:'cached-doc',name:'ancien.pdf',type:DOC_TYPES.CCTP,buildings:{names:['Bâtiment A']},cachedOccurrences:[{field:'structure',value:'Béton',building:'Bâtiment A',docId:'cached-doc',fileName:'ancien.pdf',docType:DOC_TYPES.CCTP,page:1,excerpt:'Béton',confidence:.96,method:'cached'}]};
  const cachedResult=analyzeDocuments([cachedDoc],DEFAULT_SOURCE_RULES,'Cache');
  assert('Analyse incrémentale réutilise les documents déjà analysés',cachedResult.reusedParsedCount===1&&cachedResult.newlyParsedCount===0&&cachedResult.rows[0].structure==='Béton armé',`${cachedResult.reusedParsedCount}/${cachedResult.newlyParsedCount}`);
  const newText='Mur extérieur PSE R=3.8';
  const newDoc={id:'new-doc',name:'nouveau.txt',type:DOC_TYPES.CCTP,read:{pages:[{page:1,text:newText,lines:[{text:newText,index:0,items:[]}]}],text:newText},buildings:{names:['Bâtiment A']}};
  const incremented=analyzeDocuments([cachedDoc,newDoc],DEFAULT_SOURCE_RULES,'Cache');
  assert('Analyse incrémentale ne parse que le nouveau document',incremented.reusedParsedCount===1&&incremented.newlyParsedCount===1,`${incremented.reusedParsedCount}/${incremented.newlyParsedCount}`);

  const tagText='Résidence sénior avec traitement des eaux grises, démarche biodiversité et suivi de la qualité de l air intérieur.';
  const tagDoc={id:'tag-doc',name:'notice.pdf',type:DOC_TYPES.NOTICE,read:{pages:[{page:1,text:tagText,lines:[{text:tagText,index:0}]}],text:tagText},buildings:{names:['Bâtiment unique']}};
  const tags=buildProjectTags([tagDoc],{rows:[{building:'Bâtiment unique',cep:40,cep_max:100}]},[]);
  assert('Tags projet : eaux grises / biodiversité / sénior',tags.some(t=>/eaux grises/i.test(t.label))&&tags.some(t=>/biodiversit/i.test(t.label))&&tags.some(t=>/sénior/i.test(t.label)),tags.map(t=>t.label).join(', '));
  assert('Tag dynamique performance CEP',tags.some(t=>/Performance CEP -60/.test(t.label)),tags.map(t=>t.label).join(', '));

  // Regroupement bâtiments : variantes évidentes automatiques, identifiants ambigus uniquement sur validation manuelle.
  const aliasDocs=[
    {id:'rset-a',name:'RSET A.pdf',type:DOC_TYPES.RT2012,buildings:{names:['Bâtiment A']}},
    {id:'cctp-a',name:'CCTP A.pdf',type:DOC_TYPES.CCTP,buildings:{names:['Bât A']}}
  ];
  const aliasGrouping=buildBuildingGrouping(aliasDocs,[{building:'BAT A'}],{});
  assert('Bât A / Bâtiment A / BAT A fusionnés automatiquement',aliasGrouping.aliasMap['Bât A']==='Bâtiment A'&&aliasGrouping.aliasMap['BAT A']==='Bâtiment A',JSON.stringify(aliasGrouping.aliasMap));

  const ambiguousDocs=[
    {id:'b',name:'B.pdf',type:DOC_TYPES.CCTP,buildings:{names:['Bâtiment B']}},
    {id:'b1',name:'B1.pdf',type:DOC_TYPES.CCTP,buildings:{names:['Bâtiment B1']}}
  ];
  const ambiguousGrouping=buildBuildingGrouping(ambiguousDocs,[],{});
  assert('B et B1 restent distincts sans validation',ambiguousGrouping.canonicalNames.length===2,ambiguousGrouping.canonicalNames.join(', '));
  assert('B et B1 proposés comme rapprochement possible',ambiguousGrouping.suggestions.some(x=>[x.a,x.b].includes('Bâtiment B')&&[x.a,x.b].includes('Bâtiment B1')),JSON.stringify(ambiguousGrouping.suggestions));

  const manualGrouping=buildBuildingGrouping(ambiguousDocs,[],{'Bâtiment B1':'Bâtiment B'});
  const mergeRaw=[
    {field:'structure',value:'Béton',building:'Bâtiment B',docId:'b',fileName:'B.pdf',docType:DOC_TYPES.CCTP,page:1,excerpt:'structure',confidence:.95,method:'test'},
    {field:'ventilation',value:'VMC Hygro B',building:'Bâtiment B1',docId:'b1',fileName:'B1.pdf',docType:DOC_TYPES.CCTP,page:1,excerpt:'ventilation',confidence:.95,method:'test'}
  ].map(o=>({...o,originalBuilding:o.building,building:mappedBuilding(o.building,manualGrouping)}));
  const mergeOcc=routeAndDeduplicate(mergeRaw,DEFAULT_SOURCE_RULES);
  const mergeResult=consolidate(ambiguousDocs,mergeOcc,DEFAULT_SOURCE_RULES,'Fusion',manualGrouping);
  assert('Fusion manuelle = une seule ligne avec données cumulées',mergeResult.rows.length===1&&mergeResult.rows[0].structure==='Béton armé'&&mergeResult.rows[0].ventilation==='VMC Hygro B',JSON.stringify(mergeResult.rows));

  const carbonDetailText=`Bâtiment A
1-VRD
Total : 1 2 3 4 25,58 0 0 25,58
6-Façades et menuiseries extérieures
Total : 27,82 1,80 16,99 0,4438092 43,73 0,0 0,0 43,73
8-CVC
Total : 38,97 3,06 90,14 5,78 125,7 0,0 0,0 125,7
Total Lot : 279,3 48,24 208,2 33,44 547,3 0,0 0,0 547,3
Energie (CE)
Chauffage
Total : 0 0 0 0 28,12 0 0 28,12
Ecs
Total : 0 0 0 0 15,42 0 0 15,42
Refroidissement
Total : 0 0 0 0 2,53 0 0 2,53
Eclairage
Total : 0 0 0 0 5,73 0 0 5,73
Auxiliaires Ventilateurs
Total : 0 0 0 0 3,80 0 0 3,80
Auxiliaires Distribution
Total : 0 0 0 0 0,2530752 0 0 0,2530752
Ascenseur / parking
Total : 0 0 0 0 0,5061504 0 0 0,5061504
Total Lot : 0 0 0 0 56,35 0 0 56,35
Eau (CRE)
Total Lot : 0 0 54,81 0 54,81 0 0 54,81
Chantier (Cha)
Total Lot : 0 0 0 0 7,55 0 0 7,55`;
  const carbonDetailDoc=mk(carbonDetailText,DOC_TYPES.RSET_RE2020); const carbonDetail=parseDocument(carbonDetailDoc); const cval=f=>carbonDetail.find(o=>o.field===f&&String(o.method||'').startsWith('rset:carbon'))?.value;
  assert('RSEE détaillé -> IC composants lot 1',cval('ic_lot_1')===25.58,String(cval('ic_lot_1')));
  assert('RSEE détaillé -> IC composants lot 6',cval('ic_lot_6')===43.73,String(cval('ic_lot_6')));
  assert('RSEE détaillé -> IC composants lot 8',cval('ic_lot_8')===125.7,String(cval('ic_lot_8')));
  assert('RSEE détaillé -> IC composants bâtiment',cval('ic_components')===547.3,String(cval('ic_components')));
  assert('RSEE détaillé -> IC énergie chauffage',cval('ic_energy_heating')===28.12,String(cval('ic_energy_heating')));
  assert('RSEE détaillé -> IC énergie refroidissement',cval('ic_energy_cooling')===2.53,String(cval('ic_energy_cooling')));
  assert('RSEE détaillé -> IC énergie auxiliaires ventilation',cval('ic_energy_aux_vent')===3.8,String(cval('ic_energy_aux_vent')));
  assert('RSEE détaillé -> IC énergie auxiliaires distribution',Math.abs((cval('ic_energy_aux_dist')??0)-.2530752)<1e-9,String(cval('ic_energy_aux_dist')));
  assert('RSEE détaillé -> IC énergie déplacements',Math.abs((cval('ic_energy_mobility')??0)-.5061504)<1e-9,String(cval('ic_energy_mobility')));
  assert('RSEE détaillé -> IC énergie bâtiment',cval('ic_energy')===56.35,String(cval('ic_energy')));
  assert('RSEE détaillé -> IC chantier',cval('ic_site')===7.55,String(cval('ic_site')));

  const validated=routeAndDeduplicate([{field:'cep_cooling',value:4.2,building:'Bâtiment A',docId:'ocr',fileName:'RSET.pdf',docType:DOC_TYPES.RSET_RE2020,page:9,excerpt:'OCR',confidence:.73,method:'ocr',userValidated:true}],DEFAULT_SOURCE_RULES);
  assert('Validation utilisateur OCR -> confiance 100 % et source principale',validated[0]?.confidence===1&&validated[0]?.sourceTier==='main',JSON.stringify(validated[0]));

  // v1.0.19 : tolérance aux rapports logiciels mono-bâtiment dont les titres génériques
  // ressemblent à tort à des identifiants bâtiment.
  const genericBuildingText=`1.1. Bâtiment : BÂTIMENT
Bâtiment : Bâtiment (RE2020)
Bâtiment : Bâtiment - bâtiment neuf Consommations
ICcomposant = 547,3 kg eq.CO2/m² SRef`;
  const genericBuildingDoc={id:'generic-building',name:'RSENV_TEST.pdf',type:DOC_TYPES.RSET_RE2020,read:{pages:[{page:1,text:genericBuildingText,lines:genericBuildingText.split('\n').map((text,index)=>({text,index,items:[]}))}],text:genericBuildingText}};
  genericBuildingDoc.buildings=detectBuildings(genericBuildingDoc);
  assert('Rapport mono-bâtiment : titres RE2020/Consommations non créés comme bâtiments',genericBuildingDoc.buildings.names.length===1&&genericBuildingDoc.buildings.names[0]==='Bâtiment unique',genericBuildingDoc.buildings.names.join(', '));

  const rsenvClass=classifyDocument('Mon_projet_RSENV.pdf','Indicateur de changement climatique ICcomposant = 547,3 kg eq.CO2/m² SRef RE2020');
  assert('Nom de fichier RSENV reconnu comme source RSENV',rsenvClass.type===DOC_TYPES.RSENV,`${rsenvClass.type} ${JSON.stringify(rsenvClass.reason)}`);
  const rseeClass=classifyDocument('Mon_projet_RSEE.pdf','Récapitulatif standardisé d’étude énergétique et environnementale RE2020 Cep,nr DH IC composants');
  assert('RSEE distingué du RSET dans le routage',rseeClass.type===DOC_TYPES.RSEE_RE2020,`${rseeClass.type} ${JSON.stringify(rseeClass.reason)}`);

  const regTokenNumbers=numbersIn('IC énergie est inférieure à IC énergie max conformément à la RE2020');
  assert('RE2020 jamais interprété comme valeur numérique',regTokenNumbers.length===0,JSON.stringify(regTokenNumbers));
  const falseIcDoc=mk('IC énergie est inférieure à IC énergie max conformément à la RE2020',DOC_TYPES.RSET_RE2020);
  const falseIc=parseDocument(falseIcDoc);
  assert('Phrase réglementaire RE2020 ne crée pas de faux IC énergie',!falseIc.some(o=>o.field==='ic_energy'),JSON.stringify(falseIc.filter(o=>o.field==='ic_energy')));

  const shabFallbackText=`Bâtiment : Bâtiment A
Résultats sorties détaillées
SHAB ou SURT : 1 138,5 m²`;
  const shabFallbackDoc=mk(shabFallbackText,DOC_TYPES.RSET_RE2020);
  const shabFallback=parseDocument(shabFallbackDoc);
  assert('SHAB explicite de secours récupérée hors tableau Chapitre 2',shabFallback.some(o=>o.field==='shab'&&Math.abs(o.value-1138.5)<.001),String(shabFallback.find(o=>o.field==='shab')?.value));
  const surfaceSref=parseDocument(mk('Bâtiment : Bâtiment A\nSRef / usage principal 1 323,3 m2 / Logement collectif',DOC_TYPES.RSET_RE2020));
  assert('Surface bâtiment depuis SRef / usage principal',surfaceSref.some(o=>o.field==='shab'&&Math.abs(o.value-1323.3)<.001),String(surfaceSref.find(o=>o.field==='shab')?.value));
  const surfaceInline=parseDocument(mk('Type de travaux : Bâtiment neuf Sref : 330,8 m²',DOC_TYPES.RSET_RE2020));
  assert('Surface bâtiment depuis Sref inline',surfaceInline.some(o=>o.field==='shab'&&Math.abs(o.value-330.8)<.001),String(surfaceInline.find(o=>o.field==='shab')?.value));
  const surfaceBuilding=parseDocument(mk('Surface du bâtiment : 330,80 m²',DOC_TYPES.RSET_RE2020));
  assert('Surface bâtiment depuis libellé Surface du bâtiment',surfaceBuilding.some(o=>o.field==='shab'&&Math.abs(o.value-330.8)<.001),String(surfaceBuilding.find(o=>o.field==='shab')?.value));
  const surfaceHab=parseDocument(mk('Surface habitable 5 110,25 m²',DOC_TYPES.THERMAL));
  assert('Surface bâtiment depuis Surface habitable',surfaceHab.some(o=>o.field==='shab'&&Math.abs(o.value-5110.25)<.001),String(surfaceHab.find(o=>o.field==='shab')?.value));
  const surfaceShabSu=parseDocument(mk('Bâtiment 1 - SHAB/SU : 5110 m² - Année 1983',DOC_TYPES.THERMAL));
  assert('Surface bâtiment depuis SHAB/SU inline',surfaceShabSu.some(o=>o.field==='shab'&&Math.abs(o.value-5110)<.001),String(surfaceShabSu.find(o=>o.field==='shab')?.value));
  const surfaceNoFalse=parseDocument(mk('La surface de façade est inférieure à la moitié de la surface habitable du bâtiment. Éclairage naturel 1/6 SHAB',DOC_TYPES.RSET_RE2020));
  assert('Surface bâtiment : aucune valeur tirée des règles 1/6 ou surfaces de façade',!surfaceNoFalse.some(o=>o.field==='shab'),String(surfaceNoFalse.find(o=>o.field==='shab')?.value));
  const surfaceSplitSref=parseDocument(mk('Bâtiment : Bâtiment A\nSRef / usage principal\n1 518,3 m² / Logement collectif',DOC_TYPES.RSET_RE2020));
  assert('Surface bâtiment depuis Sref scindée sur 2 lignes',surfaceSplitSref.some(o=>o.field==='shab'&&Math.abs(o.value-1518.3)<.001),String(surfaceSplitSref.find(o=>o.field==='shab')?.value));
  const surfaceShabUnitFirst=parseDocument(mk('Bâtiment : Bâtiment A\nShab m² 5 110,25',DOC_TYPES.THERMAL));
  assert('Surface bâtiment depuis ligne Shab m² valeur',surfaceShabUnitFirst.some(o=>o.field==='shab'&&Math.abs(o.value-5110.25)<.001),String(surfaceShabUnitFirst.find(o=>o.field==='shab')?.value));
  const surfaceSplitSrt=parseDocument(mk('Bâtiment : Bat 100\nSRT 2\n947,3 m',DOC_TYPES.RT2012));
  assert('Surface bâtiment secours depuis SRT scindée',surfaceSplitSrt.some(o=>o.field==='shab'&&Math.abs(o.value-947.3)<.001),String(surfaceSplitSrt.find(o=>o.field==='shab')?.value));
  const searchSurface=freeSearch([mk('Bâtiment A\nSRef / usage principal 1 323,3 m2 / Logement collectif',DOC_TYPES.RSET_RE2020)],'surface bâtiment');
  assert('Recherche libre surface reconnaît SRef',searchSurface.some(x=>Math.abs((x.numericValue??0)-1323.3)<.001),JSON.stringify(searchSurface.slice(0,2)));
  const searchNoRe=freeSearch([mk('IC énergie conforme à la RE2020',DOC_TYPES.RSET_RE2020)],'IC énergie');
  assert('Recherche libre ne propose jamais 2020 depuis RE2020',!searchNoRe.some(x=>x.numericValue===2020),JSON.stringify(searchNoRe));

  const wrappedCarbonText=`Bâtiment A
1-VRD
Total : 1 2 3 4 25,58 0 0 25,58
10-Réseaux d’énergie
Total : 1 2 3 4 98,00 0 0 98,00
11-Réseaux de
communication (courant faible)
Total : 1 0 0,9964836 0 2,00 0 0 2,00
12-Appareils élévateurs et
autres équipements de transport intérieur
Total : 0 0 0 0 0 0 0 0
13-Equipements de
production locale d’électricité
Total : 0 0 0 0 0 0 0 0
Total Lot : 279,3 48,24 208,2 33,44 547,3 0 0 547,3`;
  const wrappedCarbonDoc=mk(wrappedCarbonText,DOC_TYPES.RSET_RE2020);
  const wrappedCarbon=parseDocument(wrappedCarbonDoc);
  const wc=f=>wrappedCarbon.find(o=>o.field===f&&String(o.method||'').startsWith('rset:carbon'))?.value;
  assert('IC lot 11 récupéré malgré intitulé sur plusieurs lignes',wc('ic_lot_11')===2,String(wc('ic_lot_11')));
  assert('IC lot 13 à zéro conservé',wc('ic_lot_13')===0,String(wc('ic_lot_13')));

  const searchSurfaceNoise=freeSearch([mk('Article 22 : coefficient 0,50 W/(m2 SRef.K)\nSurface de façade : 1062 m2\nSRef / usage principal 1 323,3 m2 / Logement collectif',DOC_TYPES.RSET_RE2020)],'surface bâtiment');
  assert('Recherche libre surface privilégie la surface bâtiment et ignore ratios/parois',searchSurfaceNoise[0]?.numericValue===1323.3,JSON.stringify(searchSurfaceNoise.slice(0,3)));
  const searchIcEnergyRows=freeSearch([mk('17.1.2.1.2. ENERGIE (CE)\nML23015163\nChauffage\nTotal : 0 0 0 0 28,12 0 0 28,12',DOC_TYPES.RSET_RE2020)],'IC énergie');
  assert('Recherche libre IC énergie ignore les identifiants de section voisins',!searchIcEnergyRows.some(x=>x.numericValue===2)&&searchIcEnergyRows.some(x=>Math.abs((x.numericValue??0)-28.12)<.001),JSON.stringify(searchIcEnergyRows));

  const criticalCepText=`Résultats détaillés des consommations annuelles par poste pour le bâtiment
Consommations annuelles par poste en énergie finale
CH FR ECS Eclairage Aux. ventilation Aux. distribution Déplacements`;
  const richItems=Array.from({length:80},(_,i)=>({str:i%2?'texte':'123'}));
  assert('OCR auto renforcé sur tableau Cep critique incomplet',shouldOcrPdfPage(criticalCepText,richItems,'auto')===true);
  const criticalCarbonText=`Détail des émissions de gaz à effet de serre ICcomposant
1-VRD
Total Lot : 547,3`;
  assert('OCR auto renforcé sur tableau IC critique mal reconstruit',shouldOcrPdfPage(criticalCarbonText,richItems,'auto')===true);

  // Contrat de schéma v2.4.0 : 192 colonnes exactes (168 historiques + 5 IC v2.3.5 + 12 Eges v2.3.11 + 7 v2.4.0 : ventilation avant travaux, Ubat Ref / gain, GES, ajoutées en fin), chacune avec des tags reconnus.
  // v2.7.0 : + Q4Pa-surf (193) ; v2.9.0 : + localisation (200) ; v2.10.0 : + ITI / ITE (206), ajoutées en fin ; v2.12.1 : DH → DH ZT / DH ZNT, + ITE, ITI, Brasseur d’air, Climatisation active (212).
  assert('Schéma métier = 212 champs (211 colonnes + DH interne)',FIELD_DEFS.length===212,String(FIELD_DEFS.length));
  assert('Chaque colonne possède au moins un tag',FIELD_DEFS.every(f=>Array.isArray(FIELD_TAGS[f.key])&&FIELD_TAGS[f.key].length>0),FIELD_DEFS.filter(f=>!FIELD_TAGS[f.key]?.length).map(f=>f.label).join(', '));
  assert('Tous les intitulés exacts sont reconnus comme en-têtes',FIELD_DEFS.every(f=>matchFieldByHeader(f.label)?.key===f.key),FIELD_DEFS.filter(f=>matchFieldByHeader(f.label)?.key!==f.key).map(f=>f.label).join(', '));
  const contractTagged=parseDocument(mk('Code interne : OPE-009999\nNom opération : Résidence Test',DOC_TYPES.CONTRACT));
  assert('Tags contrat -> Code interne',contractTagged.some(o=>o.field==='internal_code'&&o.value==='OPE-009999'));
  assert('Tags contrat -> Nom opération',contractTagged.some(o=>o.field==='operation_name'&&o.value==='Résidence Test'));
  const sourceOrderOccurrences=routeAndDeduplicate([
    {field:'reference_name',value:'Contrat prioritaire',building:'Bâtiment unique',docId:'c',fileName:'contrat.pdf',docType:DOC_TYPES.CONTRACT,page:1,excerpt:'Référentiel',confidence:.90,method:'test'},
    {field:'reference_name',value:'Livret plus confiant',building:'Bâtiment unique',docId:'l',fileName:'livret.pdf',docType:DOC_TYPES.OPERATION_BOOKLET,page:1,excerpt:'Référentiel',confidence:.99,method:'test'}
  ], DEFAULT_SOURCE_RULES);
  const sourceOrderResult=consolidate([], sourceOrderOccurrences, DEFAULT_SOURCE_RULES, 'Test sources');
  assert('Ordre des sources prime sur la confiance',sourceOrderResult.rows[0]?.reference_name==='Contrat prioritaire',String(sourceOrderResult.rows[0]?.reference_name));
  const rseeVsRset=consolidate([],routeAndDeduplicate([
    {field:'housing_total',value:24,building:'Bâtiment unique',docId:'rsee',fileName:'RSEE.pdf',docType:DOC_TYPES.RSEE_RE2020,page:1,excerpt:'24 logements',confidence:.90,method:'test'},
    {field:'housing_total',value:25,building:'Bâtiment unique',docId:'rset',fileName:'RSET.pdf',docType:DOC_TYPES.RSET_RE2020,page:1,excerpt:'25 logements',confidence:.99,method:'test'}
  ],DEFAULT_SOURCE_RULES),DEFAULT_SOURCE_RULES,'Test ordre RSEE RSET');
  assert('Bloc programme : RSEE peut primer sur RSET selon la hiérarchie',rseeVsRset.rows[0]?.housing_total===24,String(rseeVsRset.rows[0]?.housing_total));

  // v1.1.4 : le vitrage doit ressortir sous forme de composition technique lorsqu'elle existe.
  assert('Vitrage 4/16/4 Argon normalisé',normalizeGlazingType('4/16/4 Argon')==='4.16.4 Ar',String(normalizeGlazingType('4/16/4 Argon')));
  assert('Vitrage 4-16Ar-4 normalisé',normalizeGlazingType('4-16Ar-4')==='4.16.4 Ar',String(normalizeGlazingType('4-16Ar-4')));
  const glazingDoc=mk('Menuiseries extérieures : châssis aluminium, double vitrage 4/16/4 gaz argon, volets roulants',DOC_TYPES.CCTP);
  const glazingParsed=parseDocument(glazingDoc);
  assert('Parseur menuiseries privilégie la composition vitrage',glazingParsed.some(o=>o.field==='window_glazing'&&o.value==='4.16.4 Ar'),JSON.stringify(glazingParsed.filter(o=>o.field==='window_glazing')));

  // v1.1.8 : rapport Bao Evolution / rénovation.
  const baoClass=classifyDocument('Rapport Bao Evolution SED.pdf','ETAT INITIAL : CALCUL du COEFFICIENT UBAT\nEtat après travaux');
  assert('Bao Evolution classé en étude thermique',baoClass.type===DOC_TYPES.THERMAL,baoClass.type);
  const baoBefore=parseDocument(mk('Bao Evolution\nETAT INITIAL : CALCUL du COEFFICIENT UBAT\nTempérature intérieure : 20 °C\nCOEFFICIENT UBAT = 0,428',DOC_TYPES.THERMAL));
  assert('Bao Ubat état initial',baoBefore.some(o=>o.field==='ubat_before'&&Math.abs(o.value-.428)<1e-9),JSON.stringify(baoBefore.filter(o=>/ubat/.test(o.field))));
  assert('Bao Ubat état initial utilise le parseur dédié',baoBefore.some(o=>o.field==='ubat_before'&&o.method==='bao:ubat-before-explicit'),JSON.stringify(baoBefore.filter(o=>/ubat/.test(o.field))));
  assert('Température intérieure Bao jamais confondue avec Tic',!baoBefore.some(o=>o.field==='tic'),JSON.stringify(baoBefore.filter(o=>o.field==='tic')));
  const baoAfter=parseDocument(mk('Bao Evolution\nModification n° 1 : CALCUL du COEFFICIENT UBAT\nEtat après travaux\nCOEFFICIENT UBAT = 0,526',DOC_TYPES.THERMAL));
  assert('Bao Ubat état après travaux',baoAfter.some(o=>o.field==='ubat_after'&&Math.abs(o.value-.526)<1e-9),JSON.stringify(baoAfter.filter(o=>/ubat/.test(o.field))));
  assert('Bao Ubat après travaux utilise le parseur dédié',baoAfter.some(o=>o.field==='ubat_after'&&o.method==='bao:ubat-after-explicit'),JSON.stringify(baoAfter.filter(o=>/ubat/.test(o.field))));
  assert('Bao vitrage Double +15mm normalisé sans invention',normalizeGlazingType('Double +15mm')==='Double vitrage — lame 15 mm',String(normalizeGlazingType('Double +15mm')));


  // v1.1.10 : Bao Evolution — bilan énergétique par poste, GES et garde-fous contextuels.
  const baoEnergyBeforeText=`Bao Evolution
ETAT INITIAL
Système de refroidissement : Sans système de refroidissement
Détails des consommations Energie finale Energie primaire Dépense
CHAUFFAGE
Electricité 2682,51 26,99 0,00
REFROIDISSEMENT 0,00
ECS
Electricité 3979,14 40,04 0,00
ECLAIRAGE 1466,61 14,76 0,00
AUXILIAIRES 168,06 1,69 0,00
VENTILATEURS 1243,92 12,52 0,00
AUTRES USAGES
Electrique 4899,79 49,30
TOTAL 14 440,0 145,3 0,0
Bilan Energétique Bilan CO2
TOTAL MWhEP/an : 37,26 TOTAL (tonnes) : ,953
TOTAL kWhEP/m².an : 145,3 TOTAL (kg/m²) : 3,72`;
  const baoEnergyBefore=parseDocument(mk(baoEnergyBeforeText,DOC_TYPES.THERMAL));
  const baoBeforeCep=baoEnergyBefore.find(o=>o.field==='cep_before'&&o.method==='bao:primary-energy-total-before');
  assert('Bao Cep avant depuis bilan énergie primaire',Math.abs((baoBeforeCep?.value??0)-145.3)<.001,String(baoBeforeCep?.value));
  assert('Bao chauffage/ECS/autres conservés dans le bilan par poste',Math.abs((baoBeforeCep?.baoBreakdown?.heating??0)-26.99)<.001&&Math.abs((baoBeforeCep?.baoBreakdown?.ecs??0)-40.04)<.001&&Math.abs((baoBeforeCep?.baoBreakdown?.other??0)-49.3)<.001,JSON.stringify(baoBeforeCep?.baoBreakdown));
  assert('Bao GES surfacique conservé sans faux mapping DPE/IC',Math.abs((baoBeforeCep?.baoGes?.kgM2??0)-3.72)<.001&&!baoEnergyBefore.some(o=>/^dpe_|^ic_/.test(o.field)),JSON.stringify(baoBeforeCep?.baoGes));
  assert('Bao contrôle somme des postes = total',baoBeforeCep?.baoChecks?.crossOk===true,JSON.stringify(baoBeforeCep?.baoChecks));

  const baoEnergyAfterText=`Bao Evolution
Etat après travaux
Système de refroidissement : Sans système de refroidissement
Détails des consommations Energie finale Energie primaire Dépense
CHAUFFAGE
Electricité 3670,89 36,94 0,00
REFROIDISSEMENT 0,00
ECS
Electricité 3979,14 40,04 0,00
ECLAIRAGE 1466,61 14,76 0,00
AUXILIAIRES 96,75 0,97 0,00
VENTILATEURS 1243,92 12,52 0,00
AUTRES USAGES
Electrique 4899,79 49,30
TOTAL 15 357,1 154,53 0,0
Bilan Energétique Bilan CO2
TOTAL MWhEP/an : 39,62 TOTAL (tonnes) : 1,128
TOTAL kWhEP/m².an : 154,53 TOTAL (kg/m²) : 4,4`;
  const baoEnergyAfter=parseDocument(mk(baoEnergyAfterText,DOC_TYPES.THERMAL));
  const baoAfterCep=baoEnergyAfter.find(o=>o.field==='cep_after_final'&&o.method==='bao:primary-energy-total-after');
  assert('Bao Cep final depuis bilan énergie primaire',Math.abs((baoAfterCep?.value??0)-154.53)<.001,String(baoAfterCep?.value));
  assert('Bao Cep détaillé éclairage/auxiliaires/ventilateurs',baoEnergyAfter.some(o=>o.field==='cep_lighting'&&Math.abs(o.value-14.76)<.001)&&baoEnergyAfter.some(o=>o.field==='cep_aux_dist'&&Math.abs(o.value-.97)<.001)&&baoEnergyAfter.some(o=>o.field==='cep_aux_vent'&&Math.abs(o.value-12.52)<.001),JSON.stringify(baoEnergyAfter.filter(o=>o.method?.startsWith('bao:primary-energy-post'))));
  assert('Bao Cep électricité agrégé quand le bilan est mono-énergie',baoEnergyAfter.some(o=>o.field==='cep_electricity'&&Math.abs(o.value-154.53)<.001),JSON.stringify(baoEnergyAfter.filter(o=>o.field==='cep_electricity')));

  const baoGlazing=parseDocument(mk(`Bao Evolution
Etat après travaux
Modification n° 1 : CATALOGUE DES VITRAGES
FE1 Menuiserie 0.9x1.8 0,90 1,80 Volet Roulant Alu
+15mm
Double`,DOC_TYPES.THERMAL));
  assert('Bao vitrage scindé Double + 15 mm reconstitué',baoGlazing.some(o=>o.field==='window_glazing'&&o.value==='Double vitrage — lame 15 mm'),JSON.stringify(baoGlazing.filter(o=>o.field==='window_glazing')));
  assert('Alu du volet Bao jamais pris pour matériau de menuiserie',!baoGlazing.some(o=>o.field==='window_material'&&o.value==='Aluminium'),JSON.stringify(baoGlazing.filter(o=>o.field==='window_material')));
  const baoOptionList=parseDocument(mk(`Bao Evolution
Etat après travaux
Type de chauffage : Autre (Thermodynamique, Gaz, Fioul, Bois, Réseau,...)`,DOC_TYPES.THERMAL));
  assert('Liste d’exemples Bao jamais interprétée comme vecteur chauffage',!baoOptionList.some(o=>o.field==='heating_vector_after'),JSON.stringify(baoOptionList.filter(o=>o.field==='heating_vector_after')));
  const baoYearRange=parseDocument(mk(`Bao Evolution
Année de construction : Entre 1948 et 1974`,DOC_TYPES.THERMAL));
  assert('Période de construction Bao jamais convertie en année exacte',!baoYearRange.some(o=>o.field==='construction_year'),JSON.stringify(baoYearRange.filter(o=>o.field==='construction_year')));
  const baoCritical=`Détails des consommations Energie finale Energie primaire Dépense\nCHAUFFAGE\nECS\nTOTAL`;
  assert('OCR ciblé sur tableau Bao énergie primaire incomplet',shouldOcrPdfPage(baoCritical,richItems,'auto')===true);
  assert('OCR ciblé sur page Ubat Bao sans valeur reconstruite',shouldOcrPdfPage('Modification n° 1 : CALCUL du COEFFICIENT UBAT\nEtat après travaux',richItems,'auto')===true);
  const baoCollective=parseDocument(mk(`Bao Evolution\nEtude thermique 4 logements Romorantin\nDONNEES TECHNIQUES\nType de bâtiment : Logements collectifs\nBATIMENT : Bâtiment n°1`,DOC_TYPES.THERMAL));
  assert('Bao bâtiment collectif unique -> 1 bâtiment collectif',baoCollective.some(o=>o.field==='housing_collective_buildings'&&o.value===1),JSON.stringify(baoCollective.filter(o=>o.field==='housing_collective_buildings')));
  // v1.1.13 - bibliothèque documentaire stricte / anti-faux-positifs.
  const rtNarrative=mk("Article 7 Respect des exigences\nl - 2° Le Coefficient Bbio du bâtiment est inférieur ou égal au coefficient maximal Bbiomax Conforme\nCoefficient Bbio 53,6 72 25,6\nl - 3° la température Tic est inférieure ou égale à Ticréf Conforme\nZone : Z / Groupe : G 673,8 26 30,8 -4,8 Conforme",DOC_TYPES.RT2012);
  const rtNarrativeParsed=parseDocument(rtNarrative);
  assert('RT2012 : numéro d’article jamais pris pour Bbio',!rtNarrativeParsed.some(o=>o.field==='bbio'&&o.value===2),JSON.stringify(rtNarrativeParsed.filter(o=>o.field==='bbio')));
  assert('RT2012 : tableau Bbio explicite conservé',rtNarrativeParsed.some(o=>o.field==='bbio'&&o.value===53.6),JSON.stringify(rtNarrativeParsed.filter(o=>o.field==='bbio')));
  const betaTicNoise=mk(`Synthese Tic :
Tic Projet TIC Max RT2012
Tic Projet < Tic Max RT2012`,DOC_TYPES.THERMAL);
  const betaTicNoiseParsed=parseDocument(betaTicNoise);
  assert('Journal bêta : RT2012 jamais interprété comme Tic=2012',!betaTicNoiseParsed.some(o=>(o.field==='tic'||o.field==='tic_ref')&&o.value===2012),JSON.stringify(betaTicNoiseParsed.filter(o=>/^tic/.test(o.field))));
  const betaCepHeading=mk(`Récapitulatif Standardisé d'Etude Thermique
Coefficient Cep max du bâtiment -Bat.1
Coefficient Cep 41,30 55,00 24,91`,DOC_TYPES.RT2012);
  const betaCepHeadingParsed=parseDocument(betaCepHeading);
  assert('Journal bêta : identifiant Bât.1 jamais interprété comme Cep',!betaCepHeadingParsed.some(o=>o.field==='cep'&&o.value===1),JSON.stringify(betaCepHeadingParsed.filter(o=>/^cep/.test(o.field))));
  assert('Journal bêta : vraie ligne Cep RT2012 conservée',betaCepHeadingParsed.some(o=>o.field==='cep'&&Math.abs(o.value-41.3)<.001),JSON.stringify(betaCepHeadingParsed.filter(o=>/^cep/.test(o.field))));
  const betaUbatToc=mk(`INDEX
1.6.- Justification du calcul des Coefficients de déperdition par transmission à travers les parois du bâtiment
1.6.1.- Coefficient moyen de déperdition par transmission à travers les parois du bâtiment, Ubât 6
Etat initial`,DOC_TYPES.THERMAL);
  const betaUbatTocParsed=parseDocument(betaUbatToc);
  assert('Journal bêta : numéro de chapitre Ubat jamais interprété comme Ubat avant',!betaUbatTocParsed.some(o=>o.field==='ubat_before'&&o.value===6),JSON.stringify(betaUbatTocParsed.filter(o=>/^ubat/.test(o.field))));
  const dpeRecommendations=mk("DPE NEUF diagnostic de performance énergétique\nProduction d’énergies renouvelables\nD'autres solutions d'énergies renouvelables existent : pompe à chaleur chauffe eau thermodynamique panneaux solaires thermiques chauffage au bois réseau de chaleur vertueux géothermie\nSi climatisation, température recommandée en été -> 28°C",DOC_TYPES.DPE);
  const dpeNoiseParsed=parseDocument(dpeRecommendations);
  assert('DPE : recommandations ENR jamais prises pour installation réelle',!dpeNoiseParsed.some(o=>o.field==='enr'||o.field==='enr_type'),JSON.stringify(dpeNoiseParsed.filter(o=>/^enr/.test(o.field))));
  assert('DPE : recommandation climatisation jamais prise pour refroidissement',!dpeNoiseParsed.some(o=>o.field==='cooling'),JSON.stringify(dpeNoiseParsed.filter(o=>o.field==='cooling')));
  const carbonHeading=mk("Indicateurs principaux, à l'échelle du bâtiment, contribution Composant, par lot\nLOT : 08 - CVC\nIndicateur CO Dynamique kg CO2 39,09",DOC_TYPES.CARBON);
  const carbonHeadingParsed=parseDocument(carbonHeading);
  assert('Carbone : titre LOT 08 jamais pris pour IC lot 8',!carbonHeadingParsed.some(o=>o.field==='ic_lot_8'),JSON.stringify(carbonHeadingParsed.filter(o=>o.field==='ic_lot_8')));
  const carbonExplicit=mk("IC composants lot 8 = 39,09 kg eq.CO2/m²",DOC_TYPES.CARBON);
  assert('Carbone : libellé IC lot explicite accepté',parseDocument(carbonExplicit).some(o=>o.field==='ic_lot_8'&&Math.abs(o.value-39.09)<.001));
  const unroutedDoc={id:'unrouted-test',name:'DPE.pdf',type:DOC_TYPES.DPE,read:{pages:[],text:''},buildings:{names:['Bâtiment A']}};
  const unroutedResult=analyzeDocuments([unroutedDoc],structuredClone(DEFAULT_SOURCE_RULES),'Strict',{},[{field:'cep',value:777,building:'Bâtiment A',docId:'unrouted-test',fileName:'DPE.pdf',docType:DOC_TYPES.DPE,page:1,excerpt:'Cep 777',confidence:.99,method:'test'}]);
  assert('Source non routée : jamais injectée au résultat final',unroutedResult.rows[0]?.cep===undefined,String(unroutedResult.rows[0]?.cep));
  assert('Source non routée : candidate conservée À vérifier',unroutedResult.uncertain.some(o=>o.field==='cep'&&o.value===777),JSON.stringify(unroutedResult.uncertain));
  const ticGroupTable=mk(`ZONE 1 Logement collectif 3790,80
Groupe Refroidissement Categorie Tic Tic Ref.
9 Groupe non refroidi CE1 24,76 30,92`,DOC_TYPES.THERMAL);
  const ticGroupParsed=parseDocument(ticGroupTable);
  assert('Journal bêta v1.1.17 : numéro de groupe ignoré dans tableau Tic',ticGroupParsed.some(o=>o.field==='tic'&&Math.abs(o.value-24.76)<.001)&&!ticGroupParsed.some(o=>o.field==='tic'&&o.value===9),JSON.stringify(ticGroupParsed.filter(o=>/^tic/.test(o.field))));
  assert('Journal bêta v1.1.17 : TicRef appariée à la même ligne',ticGroupParsed.some(o=>o.field==='tic_ref'&&Math.abs(o.value-30.92)<.001),JSON.stringify(ticGroupParsed.filter(o=>/^tic/.test(o.field))));


  return {tests,passed:tests.filter(t=>t.ok).length,total:tests.length,ok:tests.every(t=>t.ok)};
}
