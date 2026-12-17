import {APP_VERSION,STRUCTURE_CLASS_FIELDS,structuralClass,DOC_TYPES,FIELD_DEFS,FIELD_MAP,FAMILIES,ANALYSIS_MODES,DEFAULT_ANALYSIS_MODE,MIN_REVIEW_CONFIDENCE,matchFieldByHeader,matchFieldByHeaderDetailed} from './config.js';
import {classifyDocument} from './classifier.js';
import {classifyForSelectedFamily} from './doc-pipeline.js';
import {IMPORT_SPACE,LEGACY_IMPORT_URL,ssSupported,ssUnblockRequest,ssSavedWorkDir,ssPickWorkDir,ssEnsure,ssReadRegistry,ssReadResult,ssReadDecisions,ssWriteDecisions,ssReasonCategory,ssOperations,ssLoadableFiles,ssOperationName,ssCompareLinked,ssParseContractPaste,ssWriteRequest,ssReadStatus,ssServiceState,ssListRequests,ssStopRequest,ssDeleteRequest,ssRequestDone,ssContractsToLoad,ssProgressModel,ssDuration,SS_STEPS,SS_TILE_LABEL} from './suivi-sources.js';
import {BOX_KINDS,boxSupported,boxSavedRoot,boxPickRoot,boxEnsureAccess,boxFindOperation,boxListEvaluation,boxContractKey,boxOpenFile} from './box-folder.js';
import {readFile,readSpreadsheet,tightenSheetRef,makeDocumentRecord,compactReadForRetention,setOcrConcurrencyLimit,ocrPoolStatus} from './readers.js';
import {detectBuildings,DH_READ,BLD_READ} from './buildings.js';
import {ENV_READ} from './envelope-rules.js';
import {loadSourceRules,saveSourceRules,resetSourceRules} from './routing.js';
import {analyzeDocuments,catchUpDocument,freeSearch,runSelfTests,buildBuildingGrouping,applyComparisonBases} from './engine.js';
import {exportExcel,exportProjectsExcel,createExcelCollector,EXCEL_OCCURRENCES_MAX_PROJECTS} from './exporter.js';
import {reliabilityTable,reliabilityCounts,setCalibration,RELIABILITY,sameValue} from './qualite.js';
import {escapeHtml,formatValue,parseFrNumber,normLower,normalizeGlazingType,downloadBlob} from './utils.js';
import {geocodeQuery,geocodeAddress,mapLink,GEOCODE_FIELDS,folderCommune,geocodeCommune,throttledFetch,geoDepOf} from './geocode.js';
import {oddValue} from './sanity.js';
import {isPlanDoc,PLAN_QUANTITY_FIELDS,PLAN_KIND,planRowField,planOccurrences,defaultPlanBuilding} from './plans.js';
import {INSULATION_LIBRARY_VARIANT_COUNT,CORE_INSULATION_VARIANT_COUNT} from './insulation-library.js';
import {buildProjectTags,PROJECT_TAG_LIBRARY} from './tags.js';
import {parseFreePaste,freePasteValues,freePastePrompt,applyFreePasteAi,looksLikeFreeText} from './collage-libre.js';
import {sfxHeaderRow,sfxParseHtmlTable,sfxColumns,sfxFiche} from './sf-export.js';
import {sfPerimeterMap,sfPerimeter,sfSplitGroup,SFP_MODES} from './sf-perimeter.js';
import {sfConfront,sfCheckCounts,SF_CHECK_LABELS} from './confrontation.js';
import {canonicalBuilding} from './buildings.js';
import {analyzeEconomicData,ECONOMIC_FIELDS,ECONOMIC_FIELD_MAP,ECONOMIC_GROUPS,COST_CATEGORIES} from './economics.js';
import {parseDocument,DOCUMENT_FAMILIES,resolveDocumentFamilies,autoFamiliesForType,documentExpectedFields,normalizeFamilyKey} from './parsers.js';
import {getLlmConfig,saveLlmConfig,setLlmDirectKey,llmHasDirectKey,llmConsentGiven,setLlmConsent,runLlmAssist,checkOllama,llmComplete,LLM_MODES,LLM_PROVIDERS} from './llm-assist.js';
import {REREAD_TABS} from './import-rules.js';
import {CCTP_ENVELOPE_LOTS,gridCctpLots,withEnvelopeLots,normalizeGrid,runSearchGrid,searchCellValue,SECURITY_GRID,SEARCH_KINDS,SEARCH_ABSENCE,SEARCH_STATUS,keywordPrompt,gridPrompt,parseLlmObject,ASHTON_CHECKS,hasAshtonCheck} from './recherches.js';
import {initializeImprovementPatches,getImprovementPatches,importImprovementPatchFile,removeLocalImprovementPatch} from './patches.js';
import {saveWorkspaceSnapshot,loadWorkspaceSnapshot,peekWorkspace,IMPORT_DB,serializeProjectMeta,archiveStoredProjects,saveDocumentCheckpoint,loadDocumentReads,unloadDocumentRead,docReadLoaded,serializeProjectFull,serializeProjectFullParts,hydrateProjectFull,deleteDocumentCheckpoint,clearWorkspaceSnapshot,getWorkspaceStorageInfo,requestPersistentStorage} from './persistence.js';
import {recordLearningEvent,flushLearningJournal,getLearningJournalOverview,getRemoteJournalConfig,saveRemoteJournalConfig,clearRemoteJournalConfig,testRemoteJournalConnection,downloadLearningImprovementPack,pullRemoteLearningMemoryEvents} from './journal.js';
import {initializeLearningMemory,reinforceLearningLocation,penalizeLearningLocation,importRemoteLearningEvents,listLearningProfiles,getLearningMemoryStats,setLearningProfileEnabled,clearLearningMemory} from './learning-memory.js';
import {CLOUD_MODES,getCloudConfig,saveCloudConfig,resetCloudConfig,cloudConfigured,getCloudSession,cloudSignIn,cloudSignOut,getExecutionMode,setExecutionMode,shouldUseCloudForFile,cloudReasonForFile,analyzePdfInCloud,invokeLlmCloudFunction} from './cloud.js';

function createProject(index=1){ return {sessionTab:(typeof state==='object'&&state?.activeSessionTab)||'',id:`project-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,label:`Projet ${index}`,customTitle:'',operationName:'',docs:[],result:null,buildingOverrides:{},deletedBuildings:[],manualTags:[],projectTags:[],manualValues:{},manualSources:{},manualPasteRaw:'',manualPasteRows:[],manualPasteColumns:[],retainedOccurrences:[],uncertainRejectedKeys:[],manualEconomics:{},economic:null,resultView:'review',profile:'',expanded:true}; }
const state={sessionTabs:[],activeSessionTab:'',projects:[],activeProjectId:null,rules:loadSourceRules(),selfTests:runSelfTests(),activeTab:'summary',resultWorkspaceMode:'overview'};

// v2.3 — une seule dropzone : la famille documentaire est détectée à la lecture, modifiable par fichier.
// Options proposées dans la liste des fichiers (valeur = familles séparées par « + »).
const FAMILY_CHOICES=Object.freeze([
  ['rset','RSET RE2020 — thermique'],
  ['rset+carbone','RSEE RE2020 — thermique + carbone'],
  ['rt2012','RSET RT2012'],
  ['thcex','THCex / RT Existant'],
  ['carbone','Carbone — RSENV / ACV'],
  ['cctp','CCTP'],
  ['dpgf','DPGF'],
  ['dpe','DPE / 3CL'],
  ['plan','📐 Plan — non analysé, ouvert dans Ashton'],
  ['annex','🛠 Moteur libre — sans liste blanche']
]);
function familiesLabel(list){ return (list||[]).map(f=>DOCUMENT_FAMILIES[f]?.short||f).join(' + '); }
function specializedConfig(family){ const k=normalizeFamilyKey(family)||'annex'; return {label:DOCUMENT_FAMILIES[k]?.label||'Annexe',type:DOCUMENT_FAMILIES[k]?.type||null}; }
function documentCompleteness(doc){
  if(!Array.isArray(doc.cachedOccurrences)||isPlanDoc(doc)) return null;
  const expected=documentExpectedFields(doc); if(!expected.length) return null;
  const found=new Set(doc.cachedOccurrences.map(o=>o?.field).filter(Boolean));
  const ok=e=>Array.isArray(e)?e.some(k=>found.has(k)):found.has(e);
  const name=e=>Array.isArray(e)?e.map(k=>FIELD_MAP[k]?.label||k).join(' ou '):(FIELD_MAP[e]?.label||e);
  const hits=expected.filter(ok), missing=expected.filter(e=>!ok(e));
  return {hits:hits.length,total:expected.length,missing:missing.map(name),missingKeys:missing.flatMap(e=>Array.isArray(e)?e:[e]),ratio:hits.length/expected.length};
}
function familySelectHtml(d){
  const detected=d.classification?autoFamiliesForType(d.classification.automaticType||d.classification.type):null;
  const current=d.familyMode==='manual'&&Array.isArray(d.families)?d.families.join('+'):'auto';
  const autoLabel=detected?`Auto · ${familiesLabel(d.read?.re2020?['rset','carbone']:resolveDocumentFamilies(d))}`:'Auto (détection à la lecture)';
  const choices=/\.pdf$/i.test(d.name||'')?FAMILY_CHOICES:FAMILY_CHOICES.filter(([v])=>v!=='plan');
  return `<select class="family-select" data-id="${d.id}" title="Famille documentaire : pilote les parseurs et la liste blanche de champs ; « Plan » : non analysé, ouvert dans Ashton">${[['auto',autoLabel],...choices].map(([v,l])=>`<option value="${v}" ${v===current?'selected':''}>${escapeHtml(l)}</option>`).join('')}</select>`;
}
async function changeDocumentFamily(id,value){
  const d=state.docs.find(x=>x.id===id); if(!d) return;
  if(value==='auto'){ d.familyMode='auto'; d.families=null; }
  else { d.familyMode='manual'; d.families=value.split('+').map(normalizeFamilyKey).filter(Boolean); }
  d.specializedFamily=null;
  // Invalidation : les occurrences en cache venaient de l'ancienne famille.
  d.cachedOccurrences=null; d.analysisCachedAt=null;
  // v2.18.0 — « Plan » : plus aucune donnée extraite de ce document, bouton Ashton dans la liste. Quitter « Plan » sur un
  // document jamais lu (lu comme plan) le remet en attente : il sera lu et analysé au prochain « Analyser ».
  const toPlan=value==='plan';
  if(toPlan&&d.status!=='reading'||d.status==='ready'&&d.read?.plan){
    // Un plan n'a pas besoin d'être lu : il est prêt tout de suite, sans analyse (même s'il n'a jamais été lu).
    if(toPlan){ d.read={...(d.read||{kind:'pdf',pages:[],text:''}),plan:d.read?.plan||{format:'choisi manuellement'}}; d.status='ready'; d.error=null; d.classification=classifyForSelectedFamily(d); d.type=d.classification.type; d.cachedOccurrences=[]; d.analysisCachedAt=Date.now(); }
    else if(!d.read.pages?.length){ d.status='pending'; d.read=null; d.classification=null; d.type='En attente'; d.buildings=null; }
    else { const {plan,...rest}=d.read; d.read=rest; }
    if(toPlan||d.status==='pending'){ await checkpointDocument(activeProject(),d).catch(()=>{});
      learn('family_change',{docId:d.id,fileName:d.name,familyMode:d.familyMode,families:d.families||[],detectedType:d.classification?.automaticType||''},activeProject());
      if(state.result) recomputeProject(toPlan?`${d.name} : plan, non analysé — ouvrez-le dans Ashton.`:`${d.name} : remis en attente, cliquez sur Analyser pour le lire.`);
      else { renderAll(); toast(toPlan?`${d.name} : plan, non analysé.`:`${d.name} : à analyser.`,'success'); }
      return; }
  }
  if(d.status==='ready'&&d.read?.text){
    try{
      d.classification=classifyForSelectedFamily(d); d.type=d.classification.type; d.buildings=detectBuildings(d);
      d.cachedOccurrences=parseDocument(d); d.analysisCachedAt=Date.now();
      await checkpointDocument(activeProject(),d);
      learn('family_change',{docId:d.id,fileName:d.name,familyMode:d.familyMode,families:d.families||resolveDocumentFamilies(d),detectedType:d.classification.automaticType},activeProject());
      if(state.result) recomputeProject(`Famille modifiée pour ${d.name} : document réanalysé et consolidation recalculée.`);
      else { renderAll(); toast(`Famille modifiée pour ${d.name}.`,'success'); }
    }catch(err){ toast(`Réanalyse impossible : ${err?.message||err}`,'error'); }
  } else { renderFiles(); scheduleWorkspaceCheckpoint('famille documentaire',80); }
}


// v1.1.20 — contrôle coopératif de l'analyse + remplissage progressif
const analysisControl={running:false,paused:false,stopRequested:false,controllers:new Map(),pauseWaiters:[]};
// v2.22.0 — tous les boutons pause / arrêt (barre des résultats, carte « Analyse du projet », file d'analyse) sont reliés.
function syncAnalysisControlUi(){
  const run=analysisControl.running, paused=analysisControl.paused, stopping=analysisControl.stopRequested;
  $$('[data-analysis-pause]').forEach(b=>{ const long=b.classList.contains('btn'); b.hidden=!run; b.disabled=!run||stopping;
    b.textContent=paused?(long?'▶ Reprendre':'▶'):(long?'⏸ Pause':'⏸'); b.title=paused?'Reprendre l’analyse':'Mettre l’analyse en pause'; b.classList.toggle('active',paused); });
  $$('[data-analysis-stop]').forEach(b=>{ b.hidden=!run; b.disabled=!run||stopping; });
}
function resolveAnalysisPause(){ const waits=analysisControl.pauseWaiters.splice(0); for(const r of waits) try{r();}catch{} }
async function waitForAnalysisGate(){
  while(analysisControl.running&&analysisControl.paused&&!analysisControl.stopRequested){
    setStatus('Analyse en pause — résultats déjà trouvés conservés');
    await new Promise(resolve=>analysisControl.pauseWaiters.push(resolve));
  }
  return !analysisControl.stopRequested;
}
function toggleAnalysisPause(){
  if(!analysisControl.running) return;
  analysisControl.paused=!analysisControl.paused;
  if(!analysisControl.paused){ resolveAnalysisPause(); toast('Analyse reprise.','info'); setStatus('Analyse reprise'); }
  else { toast('Pause : chaque document s’arrête à la fin de la page en cours.','info'); setStatus('Pause demandée — fin de la page en cours'); }
  syncAnalysisControlUi(); renderAnalysisQueue();
}
function stopAnalysis(){
  if(!analysisControl.running) return;
  analysisControl.stopRequested=true; analysisControl.paused=false; resolveAnalysisPause();
  for(const c of analysisControl.controllers.values()) try{c.abort('analysis-stop');}catch{}
  setStatus('Arrêt demandé — conservation des résultats déjà trouvés'); syncAnalysisControlUi(); renderAnalysisQueue();
}
const analysisStoppedError=()=>{ const e=new Error('Analyse arrêtée par l’utilisateur.'); e.name='AnalysisStopped'; return e; };

state.projects.push(createProject(1)); state.activeProjectId=state.projects[0].id;
function activeProject(){ return state.projects.find(p=>p.id===state.activeProjectId)||state.projects[0]; }
for(const key of ['docs','result','buildingOverrides','deletedBuildings','manualTags','projectTags','manualValues','manualSources','manualPasteRaw','manualPasteRows','manualPasteColumns','retainedOccurrences','uncertainRejectedKeys','manualEconomics','economic']) Object.defineProperty(state,key,{get(){return activeProject()[key]},set(v){activeProject()[key]=v}});
function projectTitle(p){ return (p.customTitle||p.operationName||p.result?.operation||p.label||'Projet').trim(); }
// v2.27.0 — périmètre Salesforce : bâtiments des documents rapprochés des bâtiments Salesforce (table de correspondance).
function sfDetectedNames(p){
  const names=new Set();
  for(const d of p.docs||[]){ for(const n of d.buildings?.names||[]) names.add(n); for(const o of d.cachedOccurrences||[]) if(o?.building) names.add(o.building); }
  for(const o of manualPasteOccurrences(p)) if(o?.building) names.add(o.building);
  for(const r of p.retainedOccurrences||[]) if(r?.building) names.add(r.building);
  return [...names];
}
// v2.43.0 — noms lus avec leur nombre de résultats (Bbio, Cep, DH, Tic, Ic…) : sert à choisir les N bâtiments quand Salesforce ne les nomme pas.
const SF_RESULT_FIELDS=new Set(['bbio','cep','cepnr','cep_nr','dh','dh_zt','dh_znt','tic','ic_construction','ic_energy','ubat_after','shab','housing_count']);
function sfDetected(p){
  const res=new Map(); for(const n of sfDetectedNames(p)) res.set(n,new Set());
  for(const d of p.docs||[]) for(const o of d.cachedOccurrences||[]) if(o?.building&&SF_RESULT_FIELDS.has(o.field)) (res.get(o.building)||res.set(o.building,new Set()).get(o.building)).add(o.field);
  return [...res].map(([name,f])=>({name,results:f.size}));
}
// Total bâtiments Salesforce (export « Suivi tous contrats » ou fiche) ; null si inconnu.
function sfTotal(p){ const v=p?.sfBuildingTotal; return v===undefined||v===null||v===''?null:Number(v); }
function sfPerimeterOn(p){ return !!(p&&!p.sfPerimeterOff&&((Array.isArray(p.sfBuildings)&&p.sfBuildings.length)||sfTotal(p)!==null)); }
function sfPerimeterOf(p){ if(!sfPerimeterOn(p)) return null; const m=sfPerimeter({names:p.sfBuildings,total:sfTotal(p),detected:sfDetected(p),manual:p.sfBuildingMap||{}}); p._sfMap=m; return m; }
function effectiveBuildingOverrides(p=activeProject()){
  const base=p?.buildingOverrides||{}; if(!sfPerimeterOn(p)) return base;
  const m=sfPerimeterOf(p);
  // v2.39.1 — Salesforce fait foi : un bâtiment Salesforce (même nom exact) est aussi passé, tel quel, pour qu'aucune règle
  // automatique (regroupement par résultats, bâtiment sans résultat) ne l'absorbe ni ne l'écarte.
  const out={}; for(const [d,t] of Object.entries(m.map)) if(t&&d!=='Bâtiment unique') out[d]=t;
  return {...out,...base};
}
function applySfPerimeter(project){
  const r=project?.result; if(!r||!sfPerimeterOn(project)) { if(r){ r.sfExcluded=[]; r.sfUnassigned=[]; } return; }
  const m=sfPerimeterOf(project); const S=m.sf, inS=b=>S.includes(b)||S.includes(canonicalBuilding(b||''));
  // Un seul bâtiment Salesforce : les valeurs « Bâtiment unique » des documents le complètent.
  if(S.length===1&&Array.isArray(r.rows)){ const u=r.rows.find(x=>x.building==='Bâtiment unique'), t=r.rows.find(x=>x.building===S[0]);
    if(u&&t&&u!==t){ for(const [k,v] of Object.entries(u)) if(k!=='building'&&(t[k]===undefined||t[k]===null||t[k]==='')) t[k]=v; for(const o of r.finals||[]) if(o.building==='Bâtiment unique'&&!(r.finals||[]).some(x=>x.building===S[0]&&x.field===o.field)) o.building=S[0]; }
    else if(u&&!t){ u.building=S[0]; for(const o of r.finals||[]) if(o.building==='Bâtiment unique') o.building=S[0]; } }
  // v2.44.2 — prompt maître §8.3 : incohérence interne Salesforce (noms ≠ total) signalée, jamais arbitrée par les documents ;
  // identités manquantes signalées (total sans noms, ou moins de bâtiments identifiés que le total).
  r.alerts=(r.alerts||[]).filter(a=>!a.sfPerimeter);
  if(m.source==='noms'&&sfTotal(project)!==null&&m.named.length!==m.total) r.alerts.push({level:'warning',sfPerimeter:true,message:`Incohérence interne Salesforce : la fiche nomme ${m.named.length} bâtiment(s) (${m.named.join(', ')}) pour un « Total bâtiments » de ${m.total}. ${m.named.length>m.total?`Seuls ${m.total} sont gardés ; ${m.sfExtra.join(', ')} sont rattachés comme des noms de documents.`:`Complété par les documents : ${S.filter(x=>!m.named.includes(x)).join(', ')||'aucun nom disponible'}.`} À corriger dans Salesforce.`});
  if(m.source==='nombre'&&m.total>1) r.alerts.push({level:'warning',sfPerimeter:true,message:`Salesforce donne ${m.total} bâtiments sans les nommer : noms pris dans les documents (${S.join(', ')||'aucun'}).${S.length<m.total?` Seulement ${S.length} identifié(s) sur ${m.total} : ${m.total-S.length} bâtiment(s) sans identité.`:''}`});
  const excluded=[...new Set((r.rows||[]).map(x=>x.building).filter(b=>!inS(b)))];
  r.sfExcluded=excluded; r.sfUnassigned=[]; if(!excluded.length) return;
  // v2.43.0 — aucune valeur n'est perdue. Valeur sans bâtiment (« Bâtiment unique ») ou d'une liste de bâtiments Salesforce
  // (« Bâtiment A et B ») : elle complète chacun de ces bâtiments (jamais à la place d'une valeur propre).
  // Autre bâtiment non rattaché : ses valeurs sont « non affectées » et proposées à vérifier sur chaque bâtiment Salesforce.
  const rowOf=b=>(r.rows||[]).find(x=>x.building===b), empty=v=>v===undefined||v===null||v==='';
  const listTargets=b=>{ if(b==='Bâtiment unique') return S.length>1?S:[]; const parts=sfSplitGroup(b); if(parts.length<2) return [];
    const mm=sfPerimeterMap(S,parts,{}).map, t=parts.map(x=>mm[x]);
    return t.every(Boolean)?[...new Set(t)]:[]; };
  const added=[], unassigned=[];
  for(const b of excluded){ const src=rowOf(b), targets=listTargets(b), finals=(r.finals||[]).filter(o=>o.building===b);
    if(targets.length){ for(const tg of targets){ const row=rowOf(tg); if(!row) continue;
        for(const o of finals){ if(!empty(row[o.field])||(r.finals||[]).some(x=>x.building===tg&&x.field===o.field)) continue; row[o.field]=src?.[o.field]??o.value;
          added.push({...o,building:tg,originalBuilding:o.originalBuilding||b,provenanceNote:`${o.provenanceNote?o.provenanceNote+' ':''}Valeur lue pour « ${b} » : appliquée à chacun de ces bâtiments.`}); } }
      continue; }
    for(const o of finals){ unassigned.push({...o,originalBuilding:o.originalBuilding||b});
      for(const tg of S) added.push({...o,building:tg,originalBuilding:o.originalBuilding||b,sfUnassigned:true,sourceTier:'unrouted',status:'à vérifier',provenanceNote:`Valeur non affectée : lue pour « ${b} », bâtiment absent de Salesforce. À rattacher à la main si elle concerne ce bâtiment.`}); }
  }
  r.sfUnassigned=unassigned;
  const keep=o=>inS(o?.building);
  if(Array.isArray(r.rows)) r.rows=r.rows.filter(x=>inS(x?.building));
  if(Array.isArray(r.finals)) r.finals=[...r.finals.filter(keep),...added.filter(o=>!o.sfUnassigned)];
  if(Array.isArray(r.detailed)) r.detailed=r.detailed.filter(keep);
  if(Array.isArray(r.uncertain)) r.uncertain=[...r.uncertain.filter(keep),...added.filter(o=>o.sfUnassigned)];
  if(Array.isArray(r.buildings)) r.buildings=r.buildings.filter(b=>inS(typeof b==='string'?b:b?.name));
}
function applyDeletedBuildings(project=activeProject()){
  applySfPerimeter(project);
  const r=project?.result, deleted=new Set(project?.deletedBuildings||[]); if(!r||!deleted.size) return;
  const isDeleted=o=>deleted.has(o?.building)||deleted.has(o?.originalBuilding);
  if(Array.isArray(r.rows)) r.rows=r.rows.filter(x=>!deleted.has(x?.building));
  if(Array.isArray(r.finals)) r.finals=r.finals.filter(o=>!isDeleted(o));
  if(Array.isArray(r.detailed)) r.detailed=r.detailed.filter(o=>!isDeleted(o));
  if(Array.isArray(r.uncertain)) r.uncertain=r.uncertain.filter(o=>!isDeleted(o));
  if(Array.isArray(r.buildings)) r.buildings=r.buildings.filter(b=>!deleted.has(typeof b==='string'?b:(b?.building||b?.name)));
  if(Array.isArray(r.authoritativeBuildings)) r.authoritativeBuildings=r.authoritativeBuildings.filter(b=>!deleted.has(b));
  if(Array.isArray(r.buildingAliases)) r.buildingAliases=r.buildingAliases.filter(a=>!deleted.has(a?.source)&&!deleted.has(a?.target));
  if(Array.isArray(r.buildingSuggestions)) r.buildingSuggestions=r.buildingSuggestions.filter(x=>!deleted.has(x?.a)&&!deleted.has(x?.b));
  if(Array.isArray(r.alerts)) r.alerts=r.alerts.filter(a=>!deleted.has(a?.building));
}
let pendingBuildingDeletion=null;
function showBuildingDeletionUndo(names,previousDeleted){
  if(pendingBuildingDeletion?.timer) clearTimeout(pendingBuildingDeletion.timer);
  const el=document.createElement('div'); el.className='toast success building-undo-toast';
  el.innerHTML=`<span>${names.length} bâtiment${names.length>1?'s':''} supprimé${names.length>1?'s':''} de l’analyse.</span><button type="button">Annuler</button>`;
  $('#toasts').appendChild(el);
  const timer=setTimeout(()=>{el.remove(); if(pendingBuildingDeletion?.el===el) pendingBuildingDeletion=null;},8000);
  pendingBuildingDeletion={el,timer,projectId:activeProject().id,names:[...names],previousDeleted:[...previousDeleted]};
  el.querySelector('button').onclick=()=>{
    const info=pendingBuildingDeletion; if(!info) return; clearTimeout(info.timer); el.remove(); pendingBuildingDeletion=null;
    const project=state.projects.find(p=>p.id===info.projectId); if(!project) return;
    project.deletedBuildings=[...info.previousDeleted];
    if(project.id===state.activeProjectId) rerunWithBuildingLinks('Suppression annulée : bâtiments restaurés.');
    else { rebuildProjectFromCheckpoints(project); renderAll(); scheduleWorkspaceCheckpoint('annulation suppression bâtiments',50); }
  };
}
function deleteSelectedBuildings(names){
  names=[...new Set((names||[]).filter(Boolean))]; if(!names.length){ toast('Sélectionnez au moins un bâtiment.','warn'); return; }
  if(!confirm(`Supprimer ${names.length} bâtiment${names.length>1?'s':''} de l’analyse ?

Les fichiers sources resteront chargés.`)) return;
  const project=activeProject(), previous=[...(project.deletedBuildings||[])];
  project.deletedBuildings=[...new Set([...previous,...names])]; applyDeletedBuildings(project); renderAll(); scheduleWorkspaceCheckpoint('suppression bâtiments',40); showBuildingDeletionUndo(names,previous);
}

function syncProjectInput(){ const p=activeProject(); const el=$('#operationName'); if(el) el.value=p.operationName||p.result?.operation||''; syncProjectContract(p); }
// v2.25.0 — encart « Projet actuel » : l'opération est identifiée par son numéro de contrat (obligatoire). Venu des données
// (tableau, Salesforce, questionnaire, import massif) il est affiché verrouillé ; sinon il est saisi ici.
function contractDisplay(c){ const s=String(c||'').replace(/\s/g,''); return /^\d+$/.test(s)?s.replace(/^0+/,'').padStart(8,'0'):String(c||'').trim(); }
function syncProjectContract(p=activeProject()){
  const el=$('#projectContract'); if(!el) return;
  const fromData=(()=>{ const saved=p.contractNumber; p.contractNumber=''; const c=projectIdentity(p).contract; p.contractNumber=saved; return c; })();
  el.value=contractDisplay(fromData||p.contractNumber||'');
  el.readOnly=!!fromData; el.classList.toggle('locked',!!fromData); el.classList.toggle('missing',!el.value);
  el.title=fromData?'Numéro de contrat lu dans les données de l’opération':'Numéro de contrat de l’opération (obligatoire) : saisissez-le';
}

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const RESULT_VIEWS = Object.freeze({
  review:{label:'Revue',groups:[]},
  generic:{label:'Données générales',groups:[
    {title:'Administration',families:['Administration']},
    {title:'Projet & programme',families:['Programme']},
    {title:'Localisation (adresse & carte)',families:['Localisation']},
    {title:'Référentiel & contexte',keys:['reference_name','reference_version','mentions','performance','selected_profile','built_before_1948','built_after_1948','renovation','anru_zone','no_mention','environmental_performance','specific_profile']},
    {title:'Mentions, labels & dérogations',keys:['mention_building_performance','mention_bee_plus','mention_tfpb','mention_ec','derogation_ec','mention_bbca','derogation_bbca','mention_neutrality_contribution','mention_effinergie','effinergie_energy_carbon_level','mention_biosourced_building','derogation_biosourced','mention_habitat_quality','mention_charge_assessment','mention_buildability_bonus','mention_air_quality','mention_acoustic','mention_circular_economy','mention_eu_taxonomy','mention_zero_carbon','mention_biodiversity']},
    {title:'Niveaux de certification',keys:['dpe_ges_label','energy_level','passive_level','cep_level','cepnr_level','bbio_level','ic_construction_level','ic_energy_level','enhanced_performance','biosourced_2013']}
  ]},
  thermal:{label:'Thermique',groups:[
    {title:'Confort d’été',keys:['dh_zt','dh_znt','dh_max','tic','tic_ref','cross_ventilated','non_cross_ventilated','fan_presence','fan_count','fan_type']},
    {title:'Systèmes & énergies',keys:['heating_vector_before','heating_vector_after','heating_mode_after','ecs_vector_before','ecs_vector_after','ecs','cooling','cooling_active','ventilation_before','ventilation','enr','enr_type']},
    {title:'Performance réglementaire',keys:['bbio','bbio_max','bbio_gain','cep','cep_max','cep_gain','cepnr','cepnr_max','cepnr_gain']},
    {title:'Rénovation — avant / après',keys:['ubat_before','ubat_after','cep_before','cep_after_final','dpe_energy_before','dpe_ges_before','dpe_energy_after','dpe_ges_after']},
    {title:'Consommations par poste / énergie',keys:['cep_cooling','cep_lighting','cep_aux_vent','cep_aux_dist','cep_mobility','cep_electricity','cep_gas','cep_district','cep_biomass']}
  ]},
  carbon:{label:'Carbone',groups:[
    {title:'IC composants & chantier',keys:['ic_components','ic_site','stock_c_per_m2','ic_lot_1','ic_lot_2','ic_lot_3','ic_lot_4','ic_lot_5','ic_lot_6','ic_lot_7','ic_lot_8','ic_lot_9','ic_lot_10','ic_lot_11','ic_lot_12','ic_lot_13']},
    {title:'IC construction & seuils',keys:['ic_construction','ic_construction_max','ic_construction_max_2028','ic_energy','ic_energy_max','ic_energy_max_2028']},
    {title:'Eges (E+C- / BBCA Rénovation)',keys:['eges_pce','eges_pcena','eges_energy','eges_site','eges_water','eges_total','eges_pce_max','eges_pcena_max','eges_energy_max','eges_site_max','eges_water_max','eges_total_max']},
    {title:'IC énergie — postes',keys:['ic_energy_heating','ic_energy_cooling','ic_energy_ecs','ic_energy_aux_vent','ic_energy_aux_dist','ic_energy_mobility']}
  ]},
  economics:{label:'Économie',groups:[]},
  searches:{label:'Recherches',groups:[]},
  plans:{label:'Plans',groups:[]},
  envelope:{label:'Structure & enveloppe',groups:[
    {title:'Structure & isolation',keys:['structure','roof_structure','roof_insulation','roof_insulation_thickness','roof_insulation_r','wall_structure','wall_insulation','wall_insulation_thickness','wall_insulation_r','wall_ite','wall_iti','wall_iti_insulation','wall_iti_thickness','wall_iti_r','wall_ite_insulation','wall_ite_thickness','wall_ite_r','floor_structure','floor_insulation','floor_insulation_thickness','floor_insulation_r']},
    {title:'Menuiseries',keys:['window_material','window_glazing','window_shading']}
  ]}
});
const RESULT_VIEW_ALIASES=Object.freeze({thermalNew:'thermal',thermalReno:'thermal',carbonNew:'carbon',carbonReno:'carbon'});
function normalizedResultViewKey(key){ return RESULT_VIEW_ALIASES[key]||key||'review'; }
function currentResultView(){ const p=activeProject(); const key=normalizedResultViewKey(p.resultView); if(p.resultView!==key) p.resultView=key; return RESULT_VIEWS[key]||RESULT_VIEWS.generic; }
function fieldsForResultGroup(group){
  const prof=projectProfile();
  if(group.keys) return group.keys.map(k=>FIELD_MAP[k]).filter(f=>f&&fieldInProfile(f.key,prof));
  const families=new Set(group.families||[]); return FIELD_DEFS.filter(f=>f.key!=='building'&&!f.hidden&&families.has(f.family)&&fieldInProfile(f.key,prof));
}
function fieldsForCurrentResultView(){ return [...new Map(currentResultView().groups.flatMap(fieldsForResultGroup).map(f=>[f.key,f])).values()]; }
function syncResultTabs(){ const key=normalizedResultViewKey(activeProject().resultView); $$('.result-tab').forEach(b=>b.classList.toggle('active',b.dataset.resultView===key)); }
function syncStickyResultTabs(){ const key=normalizedResultViewKey(activeProject().resultView); $$('.sticky-result-tab').forEach(b=>b.classList.toggle('active',b.dataset.stickyResultView===key)); const ov=$('#stickyOverviewBtn'); if(ov) ov.classList.toggle('active',state.resultWorkspaceMode==='overview'); }
function projectResultStats(p){ if(p?.pendingRebuild&&p.tileCache?.stats) return {...p.tileCache.stats,docs:(p.docs||[]).length}; const r=p?.result; return {docs:(p?.docs||[]).length,buildings:r?.rows?.length||0,values:r?.finals?.length||0,candidates:(r?.uncertain||[]).filter(o=>!Object.prototype.hasOwnProperty.call(p.manualValues||{},`${o.building}|${o.field}`)&&!(p.uncertainRejectedKeys||[]).includes(uncertainKey(o))).length,alerts:r?.alerts?.length||0}; }
function renderResultNavigator(){
  const nav=$('#resultNavigator'); if(!nav) return;
  const hasAny=state.projects.some(p=>(p.docs||[]).length||p.result); nav.hidden=!hasAny;
  if(!hasAny){ nav.innerHTML=''; return; }
  nav.innerHTML=`<div class="result-nav-head"><strong>Projets</strong><span class="result-nav-count">${state.projects.length}</span></div><div class="result-quick-drop" id="resultQuickDrop"><small>Déposer d’autres pièces</small><div class="result-quick-actions"><label for="fileInput">＋ Fichiers</label><label for="folderInput">▱ Dossier</label></div></div><div class="result-project-list">${state.projects.map(p=>{const st=projectResultStats(p);return `<div class="result-project-row"><button class="result-project-item ${p.id===state.activeProjectId&&state.resultWorkspaceMode==='detail'?'active':''}" data-result-project="${p.id}" type="button" title="${escapeHtml(projectTitle(p))}"><strong>${escapeHtml(projectTitle(p))}</strong><small>${st.docs} doc · ${st.buildings} bât. · ${st.values} valeurs</small><span class="nav-alert ${st.alerts?'':'ok'}">${st.alerts||'✓'}</span></button><button class="result-project-delete" data-result-project-delete="${p.id}" type="button" title="Supprimer le projet" aria-label="Supprimer le projet ${escapeHtml(projectTitle(p))}">×</button></div>`;}).join('')}</div>`;
  $$('#resultNavigator [data-result-project]').forEach(b=>b.onclick=()=>activateProject(b.dataset.resultProject));
  $$('#resultNavigator [data-result-project-delete]').forEach(b=>b.onclick=e=>{e.stopPropagation();deleteProject(b.dataset.resultProjectDelete);});
  const q=$('#resultQuickDrop'); if(q){ for(const ev of ['dragenter','dragover']) q.addEventListener(ev,e=>{e.preventDefault();e.stopPropagation();q.classList.add('drag');}); q.addEventListener('dragleave',e=>{e.preventDefault();e.stopPropagation();if(!q.contains(e.relatedTarget)) q.classList.remove('drag');}); q.addEventListener('drop',async e=>{e.preventDefault();e.stopPropagation();q.classList.remove('drag');try{const fs=await filesFromDrop(e.dataTransfer);if(fs?.length)addFiles(fs);}catch(err){toast(`Import impossible : ${err?.message||err}`,'error');}}); }
}
function renderResultWorkspaceControls(){
  const sel=$('#stickyProjectSelect'); if(sel){ sel.innerHTML=state.projects.map(p=>`<option value="${p.id}" ${p.id===state.activeProjectId?'selected':''}>${escapeHtml(projectTitle(p))}</option>`).join(''); }
  const i=Math.max(0,state.projects.findIndex(p=>p.id===state.activeProjectId)); const prev=$('#stickyPrevProject'),next=$('#stickyNextProject'); if(prev) prev.disabled=i<=0; if(next) next.disabled=i>=state.projects.length-1;
  const sticky=$('#resultStickyBar'); if(sticky) sticky.hidden=!state.projects.some(p=>(p.docs||[]).length||p.result);
  syncStickyResultTabs(); renderResultNavigator();
}
// v2.6.0 — page principale en tuiles : une tuile par opération (n° de contrat a minima), regroupées en macro-tuiles par
// maître d'ouvrage dès qu'un maître d'ouvrage est connu (import Excel / copier-coller, contrat, livret…).
const NO_OWNER='Maître d’ouvrage non renseigné', FAV_GROUP='★ Favoris';
function projectIdentity(p){
  if(p?.pendingRebuild&&p.tileCache?.identity) return {...p.tileCache.identity,name:p.tileCache.identity.name||p.operationName||'',owner:String(p.ownerName||p.tileCache.identity.owner||'').trim()};
  const rows=p?.result?.rows||[], paste=(p?.manualPasteRows||[]).map(r=>r.values||{}), ev=p?.economic?.values||{};
  const pick=(...keys)=>{ for(const k of keys) for(const r of [...paste,...rows]){ const v=r?.[k]; if(v!==undefined&&v!==null&&String(v).trim()&&v!=='non précisé') return String(v).trim(); } return ''; };
  return {contract:pick('contract_number')||ev.fin_contract||p?.importContract||p?.contractNumber||'',code:pick('internal_code')||ev.fin_operation_code||'',name:pick('operation_name')||p?.operationName||'',owner:String(p?.ownerName||pick('owner_company','owner_main_company')||'').trim()};
}
function projectCompletion(p){
  if(p?.pendingRebuild&&p.tileCache) return p.tileCache.completion||0;
  const rows=p?.result?.rows||[]; if(!rows.length) return 0; const prof=projectProfile(p);
  const defs=REVIEW_GROUPS.filter(g=>!g.admin&&g.optional!==prof).flatMap(g=>reviewFields(g,prof)); if(!defs.length) return 0;
  const ratios=rows.map(r=>defs.filter(d=>!isBlank(r[d.key])).length/defs.length);
  return Math.round(ratios.reduce((a,b)=>a+b,0)/ratios.length*100);
}
const tileTone=pct=>pct>=90?'high':pct>=50?'mid':'low';
// v2.16.1 — tri des tuiles d'opérations par état du dossier : complet (100 %), partiellement complété (> 10 %), incomplet.
// v2.16.4 — tri par % de remplissage (croissant / décroissant) et alphabétique (nom, sinon contrat), aussi pour les maîtres d'ouvrage.
const TILE_SORTS={'':'Ordre par défaut',pctDesc:'Remplissage décroissant',pctAsc:'Remplissage croissant',alpha:'Ordre alphabétique',complete:'Complets d’abord',partial:'Partiellement complétés d’abord',incomplete:'Incomplets d’abord'};
const tileStatus=pct=>pct>=100?'complete':pct>10?'partial':'incomplete';
function sortTileItems(xs,mode){
  if(!mode||!TILE_SORTS[mode]) return xs;
  const fav=(a,b)=>!!b.p.favorite-!!a.p.favorite, label=x=>String(x.id?.name||x.id?.contract||'').trim();
  if(mode==='pctDesc'||mode==='pctAsc') return [...xs].sort((a,b)=>(mode==='pctDesc'?b.pct-a.pct:a.pct-b.pct)||fav(a,b));
  if(mode==='alpha') return [...xs].sort((a,b)=>(!label(a))-(!label(b))||label(a).localeCompare(label(b),'fr',{numeric:true,sensitivity:'base'})||fav(a,b));
  const order={complete:['complete','partial','incomplete'],partial:['partial','complete','incomplete'],incomplete:['incomplete','partial','complete']}[mode];
  return [...xs].sort((a,b)=>order.indexOf(tileStatus(a.pct))-order.indexOf(tileStatus(b.pct))||(mode==='complete'?b.pct-a.pct:a.pct-b.pct)||!!b.p.favorite-!!a.p.favorite);
}
const projectIsEmpty=p=>!(p.docs||[]).length&&!p.result&&!(p.manualPasteRows||[]).length&&!(p.freePasteRows||[]).length;
// v2.20.7 — Salesforce : opérations « remplies » (au moins un import Salesforce intégré), bâtiments qui n'existent que par
// un import Salesforce (en rouge), compteur et liste des opérations remplies par les documents seuls.
const SF_SRC=/salesforce/i;
const isBoxCctpType=t=>[DOC_TYPES.CCTP,DOC_TYPES.DPGF,DOC_TYPES.NOTICE,DOC_TYPES.PROJECT_DESCRIPTION,DOC_TYPES.CONTRACT].includes(t);
// v2.33.0 — origine d'une valeur retenue : 'sf' (collage libre d'une fiche Salesforce ou export .xlsx), 'doc' (analyse d'un
// document), '' (saisie, géolocalisation, bibliothèque). Couleur de cellule : vert Salesforce > jaune inhabituelle > bleu documents.
function valueOrigin(o,p=activeProject()){
  if(!o) return ''; if(o.method==='manual:free-paste'||SF_SRC.test(o.fileName||'')) return 'sf';
  if(o.libraryDerived||String(o.method||'').startsWith('geocode:')) return '';
  return o.removedDocument||(p?.docs||[]).some(d=>d.id===o.docId)?'doc':'';
}
function cellTone(o,odd,p){ const k=valueOrigin(o,p); return k==='sf'?'v-sf':odd?'odd':k==='doc'?'v-doc':''; }
const TONE_LEGEND='<div class="tone-legend"><span><i class="v-sf"></i>Salesforce (collage libre ou export .xlsx)</span><span><i class="odd"></i>Valeur inhabituelle, à vérifier</span><span><i class="v-doc"></i>Lue dans les documents</span></div><div class="tone-legend rel-legend"><b>Fiabilité (liseré)</b><span><i class="rel-certifiee"></i>Certifiée (Salesforce)</span><span><i class="rel-sure"></i>Sûre</span><span><i class="rel-probable"></i>Probable</span><span><i class="rel-averifier"></i>À vérifier</span></div>';
function sfImports(p){ const xs=p?.salesforceImports||[]; if(xs.length) return xs; return Object.values(p?.manualSources||{}).some(m=>SF_SRC.test(m?.fileName||''))?[{at:0}]:[]; }
const sfDayKey=t=>{ const d=new Date(t); return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`; };
function sfAddedBuildings(p){
  const r=p?.result; if(!r?.rows?.length) return new Set();
  // Bâtiment connu par une autre source (documents, tableau collé) : pas « ajouté depuis Salesforce ».
  const fromDocs=new Set((r.detailed||[]).filter(o=>o?.docId&&!String(o.docId).startsWith('free-paste-')).map(o=>o.building));
  const src=Object.entries(p.manualSources||{}).filter(([,m])=>SF_SRC.test(m?.fileName||'')).map(([k])=>k.slice(0,k.lastIndexOf('|')));
  return new Set(r.rows.map(x=>x.building).filter(b=>!fromDocs.has(b)&&src.includes(b)));
}
function sfStats(){
  const ops=state.projects.filter(p=>!projectIsEmpty(p)&&(!state.activeSessionTab||p.sessionTab===state.activeSessionTab)), today=sfDayKey(Date.now());
  // v2.20.7 — « traitées aujourd'hui » : un import Salesforce ou une analyse horodatée ce jour.
  const isToday=t=>t&&sfDayKey(t)===today;
  const filled=ops.filter(p=>sfImports(p).length), todayOps=ops.filter(p=>sfImports(p).some(i=>isToday(i.at))||(p.analysisRuns||[]).some(r=>isToday(r.at)));
  const docsOnly=ops.filter(p=>!sfImports(p).length&&(p.docs||[]).length);
  return {total:ops.length,filled:filled.length,today:todayOps.length,docsOnly};
}
function sfStatsHtml(){
  const s=sfStats(); if(!s.total) return '';
  const item=p=>{ const id=projectIdentity(p); return `<li><button type="button" data-sf-open="${escapeHtml(p.id)}"><strong>${escapeHtml(id.contract||id.code||projectTitle(p))}</strong><span>${escapeHtml(id.name||projectTitle(p))}</span><small>${(p.docs||[]).length} doc.</small></button></li>`; };
  return `<section class="sf-stats" aria-label="Compteur des opérations">
<div class="sf-kpis"><div><b>${s.total}</b><span>${state.activeSessionTab?`opération(s) dans l’onglet « ${escapeHtml(activeSessionTabName())} »`:'opération(s) dans ExtracTerre'}</span></div><div class="today"><b>${s.today}</b><span>traitée(s) aujourd’hui</span><small>analyse ou import Salesforce</small></div><div class="filled"><b>${s.filled}</b><span>remplie(s) (import Salesforce)</span></div><div class="docs"><b>${s.docsOnly.length}</b><span>documents seuls, sans Salesforce</span></div></div>
${s.docsOnly.length?`<details class="sf-short"${state.sfShortOpen?' open':''}><summary>Opérations remplies par les documents seuls, sans import Salesforce (${s.docsOnly.length})</summary><ul>${s.docsOnly.map(item).join('')}</ul></details>`:''}</section>`;
}
// v3.1.0 — onglets de session : « Toutes » (comportement d'avant : toutes les opérations, export complet) et des onglets
// nommés (Logement neuf, Rénovation, Tertiaire…). Une opération appartient à un onglet au plus (p.sessionTab = id) ;
// un onglet nommé n'affiche, ne cherche et n'exporte que ses opérations. Une opération créée dans un onglet y est rangée.
const sessionTabOf=p=>state.sessionTabs.some(t=>t.id===p?.sessionTab)?p.sessionTab:'';
const inSessionTab=p=>!state.activeSessionTab||sessionTabOf(p)===state.activeSessionTab;
const activeSessionTabName=()=>state.sessionTabs.find(t=>t.id===state.activeSessionTab)?.name||'';
const newSessionTabId=()=>`tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,6)}`;
function ensureSessionTab(name){ const n=String(name||'').trim(); if(!n) return '';
  const hit=state.sessionTabs.find(t=>t.name.localeCompare(n,'fr',{sensitivity:'base'})===0); if(hit) return hit.id;
  const t={id:newSessionTabId(),name:n}; state.sessionTabs.push(t); return t.id; }
function sessionTabsHtml(){
  const count=id=>state.projects.filter(p=>!projectIsEmpty(p)&&(!id||sessionTabOf(p)===id)).length;
  const tab=(id,name,extra='')=>`<button type="button" role="tab" class="session-tab${state.activeSessionTab===id?' on':''}" aria-selected="${state.activeSessionTab===id}" data-stab="${escapeHtml(id)}">${escapeHtml(name)}<small>${count(id)}</small>${extra}</button>`;
  const cur=state.sessionTabs.find(t=>t.id===state.activeSessionTab);
  return `<nav class="session-tabs" aria-label="Onglets de session"><div role="tablist">${tab('','Toutes')}${state.sessionTabs.map(t=>tab(t.id,t.name)).join('')}</div><button type="button" class="session-tab add" data-stab-add title="Nouvel onglet de session">＋ Onglet</button>${cur?`<span class="session-tab-tools"><button type="button" data-stab-recompute title="Recalculer les résultats des opérations de l’onglet « ${escapeHtml(cur.name)} » avec les règles actuelles (sans relire les documents)">↻ Recalculer</button><button type="button" data-stab-rename title="Renommer l’onglet « ${escapeHtml(cur.name)} »">✎ Renommer</button><button type="button" data-stab-delete title="Supprimer l’onglet (les opérations restent dans « Toutes »)">× Supprimer l’onglet</button></span>`:''}</nav>`;
}
function wireSessionTabs(wrap,rerender){
  wrap.querySelectorAll('[data-stab]').forEach(b=>b.onclick=()=>{ if(state.activeSessionTab===b.dataset.stab) return; state.activeSessionTab=b.dataset.stab; state.overviewOwner=''; state.homeQuery=''; rerender(); scheduleWorkspaceCheckpoint('onglet de session'); });
  wrap.querySelector('[data-stab-add]')?.addEventListener('click',()=>{ const n=prompt('Nom du nouvel onglet de session (ex. Logement neuf, Logement rénovation, Tertiaire) :'); if(!n||!n.trim()) return;
    if(state.sessionTabs.some(t=>t.name.localeCompare(n.trim(),'fr',{sensitivity:'base'})===0)){ toast(`L’onglet « ${n.trim()} » existe déjà.`,'warn'); state.activeSessionTab=ensureSessionTab(n); }
    else state.activeSessionTab=ensureSessionTab(n);
    state.overviewOwner=''; state.homeQuery=''; rerender(); scheduleWorkspaceCheckpoint('onglet de session créé'); });
  // v3.5.0 — recalcul des résultats d'un onglet avec les règles actuelles (ex. nouvelle règle DH), sans relire les documents.
  wrap.querySelector('[data-stab-recompute]')?.addEventListener('click',async e=>{ const t=state.sessionTabs.find(x=>x.id===state.activeSessionTab); if(!t) return;
    const btn=e.currentTarget; if(btn.disabled) return; const ps=state.projects.filter(p=>sessionTabOf(p)===t.id&&(p.docs||[]).some(d=>d.status==='ready'));
    if(!ps.length){ toast(`Aucune opération analysée dans « ${t.name} ».`,'warn'); return; }
    btn.disabled=true; let k=0;
    try{ for(const p of ps){ k++; btn.textContent=`↻ ${k}/${ps.length}…`; const was=projectReadsLoaded(p); await ensureProjectReads(p); computeProjectResult(p); if(!was&&p!==activeProject()) releaseProjectReads(p); await new Promise(r=>setTimeout(r,0)); } }
    finally{ btn.disabled=false; btn.textContent='↻ Recalculer'; }
    if(ps.includes(activeProject())) recomputeProject(`Onglet « ${t.name} » recalculé.`);
    toast(`${ps.length} opération(s) de « ${t.name} » recalculée(s).`,'success'); rerender(); renderAll(); scheduleWorkspaceCheckpoint('onglet de session recalculé'); });
  wrap.querySelector('[data-stab-rename]')?.addEventListener('click',()=>{ const t=state.sessionTabs.find(x=>x.id===state.activeSessionTab); if(!t) return; const n=prompt('Nouveau nom de l’onglet :',t.name); if(!n||!n.trim()||n.trim()===t.name) return;
    if(state.sessionTabs.some(x=>x!==t&&x.name.localeCompare(n.trim(),'fr',{sensitivity:'base'})===0)){ toast(`L’onglet « ${n.trim()} » existe déjà.`,'warn'); return; }
    t.name=n.trim(); rerender(); scheduleWorkspaceCheckpoint('onglet de session renommé'); });
  wrap.querySelector('[data-stab-delete]')?.addEventListener('click',()=>{ const t=state.sessionTabs.find(x=>x.id===state.activeSessionTab); if(!t) return; const n=state.projects.filter(p=>sessionTabOf(p)===t.id).length;
    if(!confirm(`Supprimer l’onglet « ${t.name} » ?${n?`\nSes ${n} opération(s) ne sont pas supprimées : elles restent dans « Toutes ».`:''}`)) return;
    for(const p of state.projects) if(p.sessionTab===t.id) p.sessionTab=''; state.sessionTabs=state.sessionTabs.filter(x=>x!==t); state.activeSessionTab=''; rerender(); scheduleWorkspaceCheckpoint('onglet de session supprimé'); });
  const move=wrap.querySelector('[data-tile-move]'); if(move) move.onchange=()=>{ const v=move.value; if(v==='') return; let to=v==='__none'?'':v;
    if(v==='__new'){ const n=prompt('Nom du nouvel onglet :'); if(!n||!n.trim()){ move.value=''; return; } to=ensureSessionTab(n); }
    const ps=state.projects.filter(p=>state.tileSelected.has(p.id)); for(const p of ps) p.sessionTab=to;
    const name=state.sessionTabs.find(t=>t.id===to)?.name; toast(`${ps.length} opération(s) ${to?`rangée(s) dans « ${name} »`:'retirée(s) de leur onglet (visibles dans « Toutes »)'}.`,'success');
    state.tileSelected.clear(); rerender(); scheduleWorkspaceCheckpoint('opérations rangées dans un onglet'); };
}
function renderTiles(wrap,{home=false}={}){
  const rerender=()=>home?renderHome():renderSummary();
  // v2.16.0 — favoris : en tête des listes, et regroupés dans une tuile « ★ Favoris » au-dessus des maîtres d'ouvrage.
  const items=state.projects.filter(p=>(!home||!projectIsEmpty(p))&&inSessionTab(p)).map(p=>({p,id:projectIdentity(p),pct:projectCompletion(p),st:projectResultStats(p)})).sort((a,b)=>!!b.p.favorite-!!a.p.favorite);
  const favs=items.filter(x=>x.p.favorite);
  const dups=contractDuplicates(); warnContractDuplicates(dups); const isDup=id=>dups.has(contractKey(id.contract));
  // Accueil : la recherche (contrat, nom, code, maître d'ouvrage ; sans accents) liste à plat les tuiles qui correspondent.
  const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(), q=home?fold(state.homeQuery).trim():'';
  // v2.22.2 — liste collée (« 4794, 4808 … » ; virgules, points-virgules ou retours à la ligne) : une tuile par élément trouvé.
  // Un nombre = numéro de contrat exact (zéros de tête ignorés) ; un autre terme = recherche dans contrat, nom, code, MOA.
  const blob=x=>fold([x.id.contract,x.id.name,projectTitle(x.p),x.id.code,x.id.owner].join(' '));
  const terms=/[,;]/.test(q)?[...new Set(q.split(/[,;\s]+/).filter(Boolean))]:null;
  const hit=(x,t)=>/^\d+$/.test(t)?contractKey(x.id.contract)===(t.replace(/^0+/,'')||'0'):blob(x).includes(t);
  const found=!q?null:terms?items.filter(x=>terms.some(t=>hit(x,t))):items.filter(x=>blob(x).includes(q));
  let missing=terms?terms.filter(t=>!items.some(x=>hit(x,t))):[];
  const arHits=home&&q?arFind(state.homeQuery):[];
  // v3.7.1 — un contrat retrouvé dans les archives de l'ordinateur n'est pas « non trouvé ».
  if(arHits.length) missing=missing.filter(t=>!arHits.some(e=>/^\d+$/.test(t)?contractKey(e.contract)===(t.replace(/^0+/,'')||'0'):fold([e.contract,e.code,e.name,e.owner].join(' ')).includes(t)));
  const grouped=!q&&items.some(x=>x.id.owner); const ownerOf=x=>x.id.owner||NO_OWNER;
  if(state.overviewOwner&&!(state.overviewOwner===FAV_GROUP?favs.length:items.some(x=>ownerOf(x)===state.overviewOwner))) state.overviewOwner='';
  const bar=pct=>`<div class="op-progress ${tileTone(pct)}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>`;
  let sortCtl='',body='',title='Synthèse des opérations',sub=`${items.length} opération(s)`,shown=items.length;
  // v2.24.6 — sélection multiple : cases à cocher sur les tuiles, « Décharger la sélection ».
  if(!(state.tileSelected instanceof Set)) state.tileSelected=new Set();
  for(const id of [...state.tileSelected]) if(!state.projects.some(p=>p.id===id)) state.tileSelected.delete(id);
  const sel=!!state.tileSelect; let visibleIds=[];
  // v3.8.0 — C : liste de travail (par défaut à l'accueil) ; les tuiles restent disponibles (« Tuiles »).
  const listMode=home&&state.tileView!=='tiles'; let listRows=null;
  if(listMode){ const L=listHtml(found||items); listRows=L.rows; visibleIds=L.ids; body=L.html;
    if(found){ sub=terms?`${found.length} opération(s) trouvée(s) pour ${terms.length} élément(s) de la liste`:`${found.length} opération(s) trouvée(s) sur ${items.length}`; shown=found.length; } else sub=`${items.length} opération(s)`; }
  else if(grouped&&!state.overviewOwner){
    let owners=[...new Set(items.map(ownerOf))].sort((a,b)=>a===NO_OWNER?1:b===NO_OWNER?-1:a.localeCompare(b,'fr'));
    const ownerItems=owners.map(o=>{ const xs=items.filter(x=>ownerOf(x)===o); return {o,id:{name:o===NO_OWNER?'':o},p:{},pct:Math.round(xs.reduce((a,x)=>a+x.pct,0)/xs.length)}; });
    owners=sortTileItems(ownerItems,state.tileSort).map(x=>x.o);
    sortCtl=owners.length>1?`<select class="op-sort" data-tile-sort aria-label="Trier les maîtres d’ouvrage">${Object.entries(TILE_SORTS).map(([k,l])=>`<option value="${k}"${(state.tileSort||'')===k?' selected':''}>${l}</option>`).join('')}</select>`:'';
    sub=`${owners.length} maître(s) d’ouvrage · ${items.length} opération(s)`;
    body=(favs.length?`<button type="button" class="op-tile macro fav" data-tile-owner="${FAV_GROUP}"><span class="op-tile-k">Favoris</span><strong>★ ${favs.length} opération(s)</strong><span class="op-tile-meta">${escapeHtml(favs.slice(0,3).map(x=>x.id.contract||x.id.name||projectTitle(x.p)).join(' · '))}${favs.length>3?' …':''}</span>${bar(Math.round(favs.reduce((a,x)=>a+x.pct,0)/favs.length))}<span class="op-pct">${Math.round(favs.reduce((a,x)=>a+x.pct,0)/favs.length)} % complété en moyenne</span></button>`:'')+owners.map(o=>{ const xs=items.filter(x=>ownerOf(x)===o); const avg=Math.round(xs.reduce((a,x)=>a+x.pct,0)/xs.length); const done=xs.filter(x=>x.pct>=100).length, partial=xs.filter(x=>x.pct>10&&x.pct<100).length;
      return `<button type="button" class="op-tile macro" data-tile-owner="${escapeHtml(o)}"><span class="op-tile-k">Maître d’ouvrage</span><strong>${escapeHtml(o)}</strong><span class="op-tile-meta">${xs.length} opération(s) · ${done} dossier(s) complet(s)${partial?` · ${partial} dossier(s) partiellement complété(s)`:''}${xs.some(x=>isDup(x.id))?` · <b class="op-dup">${xs.filter(x=>isDup(x.id)).length} doublon(s)</b>`:''}${xs.some(x=>lastImported.has(x.p.id))?` · <b class="op-new">${xs.filter(x=>lastImported.has(x.p.id)).length} nouvelle(s)</b>`:''}</span>${bar(avg)}<span class="op-pct">${avg} % complété en moyenne</span></button>`; }).join('');
  } else {
    const xs=sortTileItems(found||(grouped?(state.overviewOwner===FAV_GROUP?favs:items.filter(x=>ownerOf(x)===state.overviewOwner)):items),state.tileSort);
    sortCtl=xs.length>1?`<select class="op-sort" data-tile-sort aria-label="Trier les opérations">${Object.entries(TILE_SORTS).map(([k,l])=>`<option value="${k}"${(state.tileSort||'')===k?' selected':''}>${l}</option>`).join('')}</select>`:'';
    if(found){ sub=terms?`${xs.length} opération(s) trouvée(s) pour ${terms.length} élément(s) de la liste`:`${xs.length} opération(s) trouvée(s) sur ${items.length}`; shown=xs.length; }
    if(grouped){ title=state.overviewOwner; sub=`${xs.length} opération(s)`; shown=xs.length; }
    visibleIds=xs.map(x=>x.p.id);
    body=xs.map(({p,id,pct,st})=>`<article class="op-tile ${p.id===state.activeProjectId?'current':''}${isDup(id)?' dup':''}${sel&&state.tileSelected.has(p.id)?' selected':''}">${sel?`<label class="op-tile-check" title="Sélectionner"><input type="checkbox" data-tile-check="${p.id}"${state.tileSelected.has(p.id)?' checked':''} aria-label="Sélectionner ${escapeHtml(id.contract||projectTitle(p))}"></label>`:''}<button type="button" class="op-tile-main" ${sel?`data-tile-toggle="${p.id}"`:`data-tile-open="${p.id}"`}><span class="op-tile-k">Contrat${isDup(id)?' <b class="op-dup">doublon</b>':''}${lastImported.has(p.id)?' <b class="op-new">nouvelle</b>':''}</span><strong>${escapeHtml(id.contract||'non renseigné')}</strong>
      <span class="op-tile-name">${escapeHtml(id.name||projectTitle(p))}</span><span class="op-tile-meta">${escapeHtml([id.code,grouped?'':id.owner].filter(Boolean).join(' · ')||'—')}</span>${bar(pct)}<span class="op-pct">${pct} % complété</span>
      <span class="op-tile-foot">${st.docs} doc. · ${st.buildings} bât. · ${st.values} valeurs${st.alerts?` · <b>${st.alerts} alerte(s)</b>`:''}</span></button>
      <button type="button" class="op-tile-fav${p.favorite?' on':''}" data-tile-fav="${p.id}" aria-pressed="${!!p.favorite}" title="${p.favorite?'Retirer des favoris':'Ajouter aux favoris'}" aria-label="${p.favorite?'Retirer des favoris':'Ajouter aux favoris'} : ${escapeHtml(id.contract||projectTitle(p))}">${p.favorite?'★':'☆'}</button>
      <button type="button" class="op-tile-del" data-tile-delete="${p.id}" title="Supprimer l’opération" aria-label="Supprimer l’opération ${escapeHtml(id.contract||projectTitle(p))}">×</button></article>`).join('');
  }
  // Accueil : tuiles d'action (créer une opération, coller ou importer un tableau d'opérations).
  const actions=home&&!q&&!(grouped&&state.overviewOwner)?`<button type="button" class="op-tile action" data-home-act="new"><span class="op-tile-plus" aria-hidden="true">＋</span><strong>Nouvelle opération</strong><span class="op-tile-meta">Déposer les documents d’une opération</span></button>
    <button type="button" class="op-tile action" data-home-act="paste"><span class="op-tile-plus" aria-hidden="true">⌨</span><strong>Coller un tableau</strong><span class="op-tile-meta">Zone Excel copiée avec ses en-têtes (contrat, n° d’opération, maître d’ouvrage…)</span></button>
    <button type="button" class="op-tile action" data-home-act="sfx"><span class="op-tile-plus" aria-hidden="true">☁</span><strong>Export Salesforce</strong><span class="op-tile-meta">Évaluations « Opérations (détails) » : données techniques par bâtiment</span></button>
    <label class="op-tile action" for="homeImport"><span class="op-tile-plus" aria-hidden="true">⇪</span><strong>Importer un Excel</strong><span class="op-tile-meta">Classeur listant plusieurs opérations</span></label>`:'';
  if(home&&!items.length) sub=state.activeSessionTab?'Aucune opération dans cet onglet : créez-en ici, ou depuis « Toutes » cochez des opérations (☑ Sélectionner) puis « Ranger dans l’onglet… »':'Aucune opération pour le moment';
  wrap.innerHTML=`<div class="result-overview">${sessionTabsHtml()}<div class="result-overview-intro"><div>${grouped&&state.overviewOwner?'<button type="button" class="op-back" data-tile-back>← Tous les maîtres d’ouvrage</button>':''}<h3>${escapeHtml(home&&!(grouped&&state.overviewOwner)?(activeSessionTabName()||'Opérations'):title)}</h3><p>${escapeHtml(sub)}${items.length?' · cliquez sur une tuile pour l’ouvrir':''}</p></div>${home&&items.length?`<input type="search" class="op-search" data-home-search placeholder="Filtrer cette liste (contrat, nom, code, MOA, ou liste de contrats)" aria-label="Filtrer la liste des opérations ouvertes dans Chrome" value="${escapeHtml(state.homeQuery||'')}">`:''}${sortCtl}${shown?`<span class="badge doc">${shown} opération(s)</span>`:''}${items.length?'<button type="button" class="btn light" data-synth-open title="Une ligne par opération : données cruciales manquantes, valeurs inhabituelles, géolocalisation">▦ Tableau de synthèse</button>':''}${items.length&&!listMode?`<button type="button" class="btn light op-select-toggle" data-tile-select>${sel?'Terminer la sélection':'☑ Sélectionner'}</button>`:''}${home&&items.length?`<span class="view-toggle" role="group" aria-label="Affichage"><button type="button" data-tile-view="list" aria-pressed="${listMode}">Liste</button><button type="button" data-tile-view="tiles" aria-pressed="${!listMode}">Tuiles</button></span>`:''}</div>${sel||(listMode&&state.tileSelected.size)?`<div class="op-select-bar"><b>${state.tileSelected.size} opération(s) sélectionnée(s)</b>${visibleIds.length?`<button type="button" class="btn light" data-tile-selall>Tout sélectionner (${visibleIds.length} affichée(s))</button>`:'<span class="op-select-hint">Ouvrez un maître d’ouvrage ou faites une recherche pour cocher les opérations.</span>'}${state.tileSelected.size?`<button type="button" class="btn light" data-tile-selnone>Tout décocher</button><select class="op-sort" data-tile-move aria-label="Ranger la sélection dans un onglet"><option value="">Ranger dans l’onglet…</option>${state.sessionTabs.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('')}<option value="__new">＋ Nouvel onglet…</option>${state.sessionTabs.length?'<option value="__none">Aucun onglet (seulement « Toutes »)</option>':''}</select><button type="button" class="btn light" data-tile-archive title="Écrire sur l’ordinateur (dossier de travail / archives) puis retirer de Chrome">Archiver la sélection</button><button type="button" class="btn primary danger-fill" data-tile-unload>Décharger la sélection</button>`:''}</div>`:''}${sfStatsHtml()}${missing.length?`<p class="op-missing">Non trouvé(s) (${missing.length}) : ${escapeHtml(missing.join(', '))}</p>`:''}${arHits.length?`<div class="ar-hits"><p><b>Dans les archives de l’ordinateur (${arHits.length})</b>${arHits.length>1?` <button type="button" class="btn light" data-ar-reopen="${escapeHtml(arHits.slice(0,50).map(e=>e.id).join(' '))}">Rouvrir ${Math.min(arHits.length,50)}</button>`:''}</p>${arHits.slice(0,20).map(e=>`<div class="ar-hit"><span><b>${escapeHtml(e.contract||'—')}</b> ${escapeHtml(e.name||'')}<small>${escapeHtml([e.code,e.owner].filter(Boolean).join(' · '))}</small></span><button type="button" class="btn primary" data-ar-reopen="${escapeHtml(e.id)}">Rouvrir</button></div>`).join('')}${arHits.length>20?`<small>${arHits.length-20} autre(s) : précisez la recherche ou utilisez « Archives ».</small>`:''}</div>`:''}${listMode?`${actions?`<div class="list-actions">${actions}</div>`:''}${body}`:`<div class="op-tiles">${body||(q?'<p class="op-none">Aucune opération ne correspond à cette recherche.</p>':'')}${actions}</div>`}</div>`;
  wireSessionTabs(wrap,rerender);
  wrap.querySelectorAll('[data-tile-view]').forEach(b=>b.onclick=()=>{ state.tileView=b.dataset.tileView; try{ localStorage.setItem('extracterre.tileView',state.tileView); }catch{} rerender(); });
  if(listMode){ wrap.querySelector('[data-tile-sort]')?.remove();
    wrap.querySelectorAll('[data-list-sort]').forEach(b=>b.onclick=()=>{ const k=b.dataset.listSort, cur=state.listSort||{}; state.listSort={k,dir:cur.k===k?-cur.dir:1}; rerender(); });
    wrap.querySelectorAll('[data-list-filter]').forEach(b=>b.onclick=()=>{ state.listFilter=b.dataset.listFilter; rerender(); });
    wrap.querySelector('[data-list-all]')?.addEventListener('change',e=>{ visibleIds.forEach(id=>e.target.checked?state.tileSelected.add(id):state.tileSelected.delete(id)); rerender(); });
    wrap.querySelector('[data-list-export]')?.addEventListener('click',()=>exportListXlsx(listRows.filter(r=>visibleIds.includes(r.x.p.id))));
    wrap.querySelectorAll('[data-list-row]').forEach(tr=>tr.addEventListener('click',e=>{ if(e.target.closest('input,button,a,label')) return; activateProject(tr.dataset.listRow); })); }
  const search=wrap.querySelector('[data-home-search]');
  if(search){ search.oninput=()=>{ state.homeQuery=search.value; rerender(); const s=wrap.querySelector('[data-home-search]'); s.focus(); s.setSelectionRange(s.value.length,s.value.length); }; search.onkeydown=e=>{ if(e.key==='Escape'&&search.value){ search.value=''; search.oninput(); } };
    // Liste collée depuis Excel ou un texte (une valeur par ligne) : les retours à la ligne deviennent des virgules.
    search.onpaste=e=>{ const t=e.clipboardData?.getData('text')||''; const parts=t.split(/[\r\n\t,;]+/).map(v=>v.trim()).filter(Boolean); if(parts.length<2) return;
      e.preventDefault(); search.value=parts.join(', '); search.oninput(); }; }
  const sortSel=wrap.querySelector('[data-tile-sort]'); if(sortSel) sortSel.onchange=()=>{ state.tileSort=sortSel.value; rerender(); };
  wrap.querySelectorAll('[data-tile-owner]').forEach(b=>b.onclick=()=>{ state.overviewOwner=b.dataset.tileOwner; rerender(); });
  wrap.querySelector('[data-synth-open]')?.addEventListener('click',()=>openSynthesis());
  wrap.querySelector('[data-tile-back]')?.addEventListener('click',()=>{ state.overviewOwner=''; rerender(); });
  wrap.querySelectorAll('[data-home-act]').forEach(b=>b.onclick=()=>{ if(b.dataset.homeAct==='sfx') openSfxDialog(); else if(b.dataset.homeAct==='paste') openManualDataDialog(); else { const cur=activeProject(); if(projectIsEmpty(cur)){ cur.sessionTab=state.activeSessionTab; setHomeMode(false); syncProjectInput(); renderAll(); } else addNewProject(); } });
  wrap.querySelectorAll('[data-tile-open]').forEach(b=>b.onclick=()=>activateProject(b.dataset.tileOpen));
  const toggleSel=id=>{ if(state.tileSelected.has(id)) state.tileSelected.delete(id); else state.tileSelected.add(id); rerender(); };
  wrap.querySelectorAll('[data-tile-toggle]').forEach(b=>b.onclick=()=>toggleSel(b.dataset.tileToggle));
  wrap.querySelectorAll('[data-tile-check]').forEach(c=>c.onchange=()=>toggleSel(c.dataset.tileCheck));
  wrap.querySelector('[data-tile-select]')?.addEventListener('click',()=>{ state.tileSelect=!state.tileSelect; if(!state.tileSelect) state.tileSelected.clear(); rerender(); });
  wrap.querySelector('[data-tile-selall]')?.addEventListener('click',()=>{ visibleIds.forEach(id=>state.tileSelected.add(id)); rerender(); });
  wrap.querySelector('[data-tile-selnone]')?.addEventListener('click',()=>{ state.tileSelected.clear(); rerender(); });
  wrap.querySelector('[data-tile-unload]')?.addEventListener('click',()=>unloadSelectedProjects().then(rerender));
  wrap.querySelector('[data-tile-archive]')?.addEventListener('click',()=>archiveSelectedProjects().then(rerender));
  wrap.querySelectorAll('[data-ar-reopen]').forEach(b=>b.onclick=async()=>{ b.disabled=true; await reopenArchived(b.dataset.arReopen.split(' ')); rerender(); });
  wrap.querySelectorAll('[data-sf-open]').forEach(b=>b.onclick=()=>activateProject(b.dataset.sfOpen));
  wrap.querySelector('.sf-short')?.addEventListener('toggle',e=>{ state.sfShortOpen=e.currentTarget.open; });
  wrap.querySelectorAll('[data-tile-delete]').forEach(b=>b.onclick=()=>deleteProject(b.dataset.tileDelete));
  wrap.querySelectorAll('[data-tile-fav]').forEach(b=>b.onclick=()=>{ const p=state.projects.find(x=>x.id===b.dataset.tileFav); if(!p) return; p.favorite=!p.favorite; rerender(); scheduleWorkspaceCheckpoint(p.favorite?'favori ajouté':'favori retiré'); });
}
// v2.6.1 — écran d'accueil : uniquement les tuiles ; une opération ouverte affiche l'espace d'analyse habituel.
function setHomeMode(on){ state.homeView=!!on; if(!on&&pendingExternalText){ const x=pendingExternalText; setTimeout(()=>openExternalText(x.text,x.source),0); } document.body.classList.toggle('home-mode',state.homeView); const h=$('#homeView'); if(h) h.hidden=!state.homeView; $$('.tab').forEach(b=>b.classList.toggle('active',state.homeView?b.dataset.tab==='summary':b.dataset.tab===state.activeTab)); if(state.homeView){ renderHome(); window.scrollTo?.(0,0); } }
function renderHome(){ const h=$('#homeView'); if(h&&state.homeView) renderTiles(h,{home:true}); }
// Tableau d'opérations (Excel importé ou collé) : une opération par n° de contrat / code interne / nom d'opération.
function operationKey(v={}){ return String(v.contract_number||v.internal_code||v.operation_name||'').trim(); }
function computeProjectResult(p){ const valid=(p.docs||[]).filter(d=>d.status==='ready'); p.result=analyzeDocuments(valid,state.rules,p.operationName||'',effectiveBuildingOverrides(p),manualPasteOccurrences(p)); applyDeletedBuildings(p); p.result.documentsCount=valid.length; applyManualValuesToProject(p); }
// Opérations du dernier import de tableau : marquées « nouveau » sur leurs tuiles et sur celle de leur maître d'ouvrage.
let lastImported=new Set();
function importOperationRows(rows,{columns=[],source='copier-coller'}={}){
  const groups=new Map(); for(const r of rows||[]){ const k=operationKey(r.values); if(!k) continue; if(!groups.has(k)) groups.set(k,[]); groups.get(k).push(r); }
  // v2.12.1 — depuis l'accueil, une seule opération collée crée (ou met à jour) sa tuile au lieu de remplir l'opération ouverte.
  if(groups.size<2&&!(state.homeView&&groups.size===1)) return false;
  let created=0,updated=0; const fresh=new Set(), conflicts=[];
  // Opération existante : les lignes collées s'ajoutent à son tableau manuel (même bâtiment = même ligne) ; une valeur déjà
  // collée n'est remplacée qu'après validation.
  const sameRow=(a,b)=>String(a.values?.building||'').trim()===String(b.values?.building||'').trim();
  const merge=(p,rs)=>{ const rows=(p.manualPasteRows||[]).map(r=>({...r,values:{...r.values}}));
    // Ligne sans bâtiment collée sur une opération décrite par bâtiment : comparée à chaque bâtiment.
    for(const r of rs){ const same=rows.filter(x=>sameRow(x,r)), targets=same.length?same:(!String(r.values?.building||'').trim()&&rows.length?rows:[]); if(!targets.length){ rows.push(r); continue; }
      for(const cur of targets) for(const [f,val] of Object.entries(r.values||{})){ const old=cur.values[f]; if(old===undefined||old===null||old==='') cur.values[f]=val; else if(String(old)!==String(val)) conflicts.push({p,row:cur,f,val,text:`${projectIdentity(p).contract||projectIdentity(p).code||projectTitle(p)}${cur.values.building?` · ${cur.values.building}`:''} · ${FIELD_MAP[f]?.label||f} : « ${formatValue(old)} » → « ${formatValue(val)} »`}); } }
    return rows; };
  for(const [k,rs] of groups){
    let p=state.projects.find(x=>{ const id=projectIdentity(x); return id.contract===k||id.code===k||(!id.contract&&!id.code&&id.name===k); });
    if(p) updated++; else { p=state.projects.find(x=>projectIsEmpty(x)&&!Object.keys(x.manualValues||{}).length); if(!p){ p=createProject(state.projects.length+1); state.projects.push(p); } p.sessionTab=state.activeSessionTab; created++; } fresh.add(p.id);
    const v=rs[0].values||{}; const known=new Set((p.manualPasteColumns||[]).map(c=>c.key||c.header));
    p.manualPasteRows=merge(p,rs); p.manualPasteColumns=[...(p.manualPasteColumns||[]),...columns.filter(c=>!known.has(c.key||c.header))]; p.manualPasteRaw='';
    if(!p.operationName) p.operationName=String(v.operation_name||v.project||k); const owner=String(v.owner_main_company||v.owner_company||'').trim(); if(owner) p.ownerName=owner; // v2.33.0 — groupe principal d'abord ; le tableau collé fait foi
  }
  if(conflicts.length&&confirm(`⚠️ ${conflicts.length} donnée(s) déjà collée(s) seraient modifiée(s) :\n${conflicts.slice(0,12).map(x=>x.text).join('\n')}${conflicts.length>12?'\n…':''}\n\nOK = remplacer · Annuler = conserver les valeurs existantes (les autres valeurs collées sont intégrées).`)) for(const x of conflicts){ x.row.values[x.f]=x.val; if(['owner_company','owner_main_company'].includes(x.f)) x.p.ownerName=String(x.row.values.owner_main_company||x.row.values.owner_company||'').trim(); }
  for(const id of fresh) computeProjectResult(state.projects.find(p=>p.id===id));
  lastImported=fresh; state.resultWorkspaceMode='overview'; state.overviewOwner=''; syncProjectInput(); switchTab('summary'); setHomeMode(true); renderAll(); scheduleWorkspaceCheckpoint('import opérations',80);
  learn('manual_paste',{rows:rows.length,operations:groups.size,created,updated,source,split:true},activeProject());
  toast(`${groups.size} opération(s) importée(s) (${source}) : ${created} créée(s), ${updated} mise(s) à jour.`,'success'); return true;
}
// Classeur Excel : s'il liste plusieurs opérations (contrat / code interne), il est réparti en opérations au lieu d'être lu comme un document.
async function addSpreadsheetOrOperations(file,specializedFamily,opts){
  try{
    const read=await readSpreadsheet(file);
    for(const page of read.pages||[]){
      const tsv=(page.lines||[]).map(l=>(Array.isArray(l.cells)?l.cells:[l.text]).map(c=>String(c??'').replace(/[\t\r\n]+/g,' ')).join('\t')).join('\n');
      const parsed=parseManualClipboard(tsv); const keys=new Set(parsed.rows.map(r=>operationKey(r.values)).filter(Boolean));
      if(keys.size>=2&&parsed.columns.some(c=>['contract_number','internal_code'].includes(c.def?.key))&&importOperationRows(parsed.rows,{columns:parsed.columns.map(c=>({header:c.header,key:c.def?.key||null,matchMode:c.matchMode||''})),source:file.name})) return;
    }
  }catch{}
  addFiles([file],specializedFamily,{...opts,skipOperationCheck:true});
}
function showProjectsOverview(){ state.resultWorkspaceMode='overview'; switchTab('summary'); setHomeMode(true); renderSummary(); renderResultWorkspaceControls(); scheduleWorkspaceCheckpoint('vue synthèse'); }
function moveProject(delta){ const i=state.projects.findIndex(p=>p.id===state.activeProjectId),p=state.projects[i+delta]; if(p) activateProject(p.id); }


let persistenceReady=false,restoringWorkspace=false,workspaceSaveChain=Promise.resolve(),workspaceSaveTimer=null,lastLocalSaveAt=null;
let lastJournalSyncAt=null,journalUiTimer=null;
function learningPayloadBase(project=activeProject()){ return {operation:project?.operationName||project?.result?.operation||'',projectLabel:projectTitle(project)}; }
function learn(type,payload={},project=activeProject()){
  recordLearningEvent(type,{...learningPayloadBase(project),...payload},project).then(()=>scheduleJournalUiRefresh()).catch(err=>console.warn('Learning journal event failed',err));
}
function scheduleJournalUiRefresh(delay=250){ if(journalUiTimer) clearTimeout(journalUiTimer); journalUiTimer=setTimeout(()=>{journalUiTimer=null;refreshJournalUi();},delay); }
function accessRole(){ try{return globalThis.__extracterreGetAccessContext?.()?.role||'';}catch{return '';} }
function ownerBetaEnabled(){ return accessRole()==='owner'; }
function betaSourceFor(building,field){ const r=state.result; if(!r) return null; return r.finals.find(x=>x.field===field&&(x.building===building||x.building==='Bâtiment unique'))||null; }
function betaResultContext(building,field){ const row=state.result?.rows?.find(r=>r.building===building); return {row,source:betaSourceFor(building,field),value:row?.[field]}; }
async function refreshJournalUi(){
  try{
    const stats=await getLearningJournalOverview(),status=$('#journalRemoteStatus'),count=$('#journalEventCount'),syncTime=$('#journalSyncTime');
    if(count) count.textContent=String(stats.total||0);
    if(status){ status.textContent=stats.remoteConfigured?(stats.unsynced?`Partagé · ${stats.unsynced} à synchroniser`:'Partagé · à jour'):'Local uniquement'; status.className=stats.remoteConfigured?'ok':'warn'; }
    if(syncTime) syncTime.textContent=lastJournalSyncAt?new Date(lastJournalSyncAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'—';
    const betaStat=$('#betaJournalStat'),betaCount=$('#betaErrorCount');
    if(betaStat) betaStat.hidden=!ownerBetaEnabled();
    if(betaCount) betaCount.textContent=String(stats.byType?.beta_result_error||0);
  }catch(err){ const status=$('#journalRemoteStatus'); if(status){status.textContent='Journal indisponible';status.className='warn';} }
}
async function renderLearningMemoryUi(){
  const stats=getLearningMemoryStats(),count=$('#learningMemoryProfiles'),strong=$('#learningMemoryStrong'),signals=$('#learningMemorySignals'),body=$('#learningMemoryRows');
  if(count) count.textContent=String(stats.activeProfiles||0); if(strong) strong.textContent=String(stats.strongProfiles||0); if(signals) signals.textContent=String(stats.signals||0);
  if(!body) return;
  const profiles=listLearningProfiles().slice(0,120);
  body.innerHTML=profiles.length?profiles.map(p=>`<tr><td>${escapeHtml(FIELD_MAP[p.field]?.label||p.field)}</td><td>${escapeHtml(p.docType||'')}</td><td>${p.confirmations}</td><td>${p.rejections}</td><td>${Math.round((p.reliability||0)*100)} %</td><td>${Math.round((p.boost||0)*1000)/10} pt</td><td><button class="btn light learning-toggle" data-learning-key="${escapeHtml(p.key)}">${p.disabled?'Réactiver':'Désactiver'}</button></td></tr>`).join(''):'<tr><td colspan="7" class="empty-small">La mémoire se remplira à mesure que vous corrigerez ou renseignerez des données par surlignage.</td></tr>';
  [...body.querySelectorAll('.learning-toggle')].forEach(btn=>btn.onclick=async()=>{const p=listLearningProfiles().find(x=>x.key===btn.dataset.learningKey);if(!p)return;await setLearningProfileEnabled(p.key,p.disabled);renderLearningMemoryUi();});
}
async function syncLearningMemoryFromRemote(showToast=false){
  const cfg=getRemoteJournalConfig(); if(!cfg.configured){await renderLearningMemoryUi();return {added:0};}
  const remote=await pullRemoteLearningMemoryEvents();
  if(remote.unsupported){ if(showToast) toast('La mémoire locale fonctionne. Pour le partage multi-ordinateurs, appliquez la migration Supabase v1.1.23.','info'); await renderLearningMemoryUi(); return {added:0,unsupported:true}; }
  const added=await importRemoteLearningEvents(remote.events||[]); if(showToast&&added) toast(`${added} apprentissage(s) distant(s) intégrés à la mémoire.`, 'success'); await renderLearningMemoryUi(); return {added};
}
async function syncLearningJournalNow(showToast=true){
  const cfg=getRemoteJournalConfig(); if(!cfg.configured){ if(showToast) toast('Journal partagé non configuré. Le journal local continue à être conservé.','info'); await refreshJournalUi(); return; }
  const btn=$('#journalSyncBtn'); if(btn) btn.disabled=true;
  try{ const result=await flushLearningJournal(); lastJournalSyncAt=Date.now(); await syncLearningMemoryFromRemote(false); if(showToast) toast(`${result?.sent||0} observation(s) synchronisée(s) avec le journal partagé.`, 'success'); }
  catch(err){ if(showToast) toast(`Synchronisation du journal impossible : ${err?.message||err}`,'warn'); }
  finally{ if(btn) btn.disabled=false; await refreshJournalUi(); }
}

function openJournalConfigDialog(){
  const dlg=$('#journalConfigDialog'); if(!dlg) return;
  const cfg=getRemoteJournalConfig();
  $('#journalSupabaseUrl').value=cfg.supabaseUrl||''; $('#journalSupabaseKey').value=cfg.supabaseAnonKey||'';
  const fb=$('#journalConfigFeedback'); if(fb){fb.textContent=cfg.configured?'Configuration détectée. Utilisez « Tester » pour vérifier la connexion.':'Aucune base partagée configurée : le journal reste actuellement limité à ce navigateur.';fb.className='journal-config-feedback';}
  dlg.showModal();
}
async function saveJournalConfigFromDialog(){
  const cfg=saveRemoteJournalConfig({supabaseUrl:$('#journalSupabaseUrl')?.value||'',supabaseAnonKey:$('#journalSupabaseKey')?.value||''});
  const fb=$('#journalConfigFeedback'); if(!cfg.configured){ if(fb){fb.textContent='Configuration incomplète.';fb.className='journal-config-feedback error';} return; }
  if(fb){fb.textContent='Configuration enregistrée sur cet ordinateur. Test de connexion…';fb.className='journal-config-feedback';}
  try{ await testRemoteJournalConnection(); if(fb){fb.textContent='Connexion réussie. Le journal peut maintenant être synchronisé.';fb.className='journal-config-feedback ok';} await syncLearningJournalNow(false); toast('Journal partagé configuré et synchronisé.','success'); }
  catch(err){ if(fb){fb.textContent=`Configuration enregistrée, mais le test a échoué : ${err?.message||err}`;fb.className='journal-config-feedback error';} toast('La configuration a été conservée pour correction.','warn'); }
  await refreshJournalUi();
}
async function testJournalConfigFromDialog(){
  saveRemoteJournalConfig({supabaseUrl:$('#journalSupabaseUrl')?.value||'',supabaseAnonKey:$('#journalSupabaseKey')?.value||''});
  const fb=$('#journalConfigFeedback'); if(fb){fb.textContent='Test de connexion…';fb.className='journal-config-feedback';}
  try{ const result=await testRemoteJournalConnection(); if(fb){fb.textContent=`Connexion réussie${result?.events!==undefined?` · ${result.events} événement(s) distant(s)`:''}.`;fb.className='journal-config-feedback ok';} }
  catch(err){ if(fb){fb.textContent=`Échec : ${err?.message||err}`;fb.className='journal-config-feedback error';} }
}
async function performJournalPackDownload(packProof=''){
  const btn=$('#journalPackBtn'); if(btn) btn.disabled=true;
  try{
    const cfg=getRemoteJournalConfig();
    if(cfg.configured) await syncLearningJournalNow(false);
    const result=await downloadLearningImprovementPack({packProof});
    toast(`Pack d’amélioration généré · ${result?.manifest?.events||0} observation(s).`,'success');
  }catch(err){
    const cfg=getRemoteJournalConfig();
    if(cfg.configured&&confirm(`Le journal partagé n’est pas joignable ou refuse l’export. Télécharger uniquement le journal présent sur cet ordinateur ?\n\n${err?.message||err}`)){
      try{ const result=await downloadLearningImprovementPack({packProof,skipRemote:true}); toast(`Pack local généré · ${result?.manifest?.events||0} observation(s).`,'warn'); }
      catch(localErr){toast(`Pack impossible : ${localErr?.message||localErr}`,'error');}
    }else toast(`Pack impossible : ${err?.message||err}`,'error');
  }finally{ if(btn) btn.disabled=false; await refreshJournalUi(); }
}
async function requestJournalPackDownload(){
  const role=accessRole();
  if(role==='owner'){ await performJournalPackDownload(''); return; }
  if(role!=='team'){ toast('Profil d’accès introuvable. Verrouillez puis reconnectez-vous.','error'); return; }
  const dlg=$('#journalPackPasswordDialog'); if(!dlg) return;
  $('#journalPackPassword').value=''; $('#journalPackPasswordError').textContent=''; dlg.showModal(); setTimeout(()=>$('#journalPackPassword')?.focus(),50);
}
async function submitJournalPackPassword(){
  const input=$('#journalPackPassword'),error=$('#journalPackPasswordError'),button=$('#journalPackPasswordSubmit'); if(!input||!button) return;
  const candidate=input.value; if(!candidate) return;
  button.disabled=true; error.textContent='Vérification…';
  try{
    const result=await globalThis.__extracterreVerifyPackPassword?.(candidate);
    input.value='';
    if(!result?.ok){error.textContent='Clé incorrecte.';return;}
    error.textContent=''; $('#journalPackPasswordDialog')?.close(); await performJournalPackDownload(result.proof||'');
  }catch(err){error.textContent=err?.message||'Vérification impossible.';}
  finally{button.disabled=false;}
}

function meaningfulWorkspace(projects=[]){ return projects.some(p=>(p.docs||[]).length||p.result||(p.manualPasteRows||[]).length||Object.keys(p.manualValues||{}).length||String(p.operationName||p.customTitle||'').trim())||projects.length>1; }
function formatBytes(bytes=0){ const n=Number(bytes)||0; if(n<1024*1024) return `${Math.round(n/1024)} Ko`; if(n<1024*1024*1024) return `${(n/1024/1024).toFixed(1).replace('.',',')} Mo`; return `${(n/1024/1024/1024).toFixed(2).replace('.',',')} Go`; }
function setLocalSaveUi(status,time=lastLocalSaveAt,detail=''){
  const st=$('#localSaveStatus'),tm=$('#localSaveTime'),dt=$('#localSaveDetail');
  if(st) st.textContent=status;
  if(tm) tm.textContent=time?new Date(time).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'—';
  if(dt&&detail) dt.textContent=detail;
}
async function refreshLocalStorageInfo(){
  try{ const info=await getWorkspaceStorageInfo(); const detail=$('#localSaveDetail'); if(detail){ detail.textContent=info.supported?(info.quota?`${formatBytes(info.usage)} utilisés · ${formatBytes(info.quota)} disponibles${info.persisted?' · stockage persistant':''}`:'Stockage local du navigateur actif'):'IndexedDB indisponible'; } }catch{}
}
// v2.19.2 — résumé de tuile (identité, complétude, compteurs) enregistré avec le projet : affiché dès le démarrage, avant
// que le projet soit recalculé en arrière-plan. Un projet pas encore recalculé garde son résumé précédent.
function refreshTileCache(p){ if(p.pendingRebuild) return; p.tileCache={identity:projectIdentity(p),completion:projectCompletion(p),stats:projectResultStats(p)}; }
// v2.39.1 — mémoire : ~5 Mo par opération recalculée, toutes gardées → l'onglet (limite ~4,4 Go) plantait vers la 550e opération
// (recalcul au démarrage, exports). Au-delà de 120 opérations, le résultat d'une opération fermée est libéré une fois ses tuiles
// mises en cache ; il est recalculé à l'ouverture de l'opération ou à l'export (rebuildProject).
const FREE_RESULTS_ABOVE=120;
function freeProjectResult(p){ if(!p?.result||p.pendingRebuild||p.id===state.activeProjectId||analysisControl.running||state.projects.length<=FREE_RESULTS_ABOVE) return false;
  refreshTileCache(p); p.result=null; p.pendingRebuild=true; return true; }
function workspacePayload(){ for(const p of state.projects) refreshTileCache(p); return {projects:state.projects,activeProjectId:state.activeProjectId,activeTab:state.activeTab,resultWorkspaceMode:state.resultWorkspaceMode,sessionTabs:state.sessionTabs,activeSessionTab:state.activeSessionTab}; }
function checkpointWorkspace(reason='mise à jour',silent=true){
  if(!persistenceReady||restoringWorkspace) return Promise.resolve(null);
  const payload=workspacePayload(); setLocalSaveUi('Sauvegarde…');
  workspaceSaveChain=workspaceSaveChain.catch(()=>null).then(()=>saveWorkspaceSnapshot(payload)).then(info=>{ lastLocalSaveAt=info?.savedAt||Date.now(); setLocalSaveUi('Sauvegardé',lastLocalSaveAt); refreshLocalStorageInfo(); if(!arSyncing) arScheduleSync(); return info; }).catch(err=>{ console.warn('IndexedDB workspace save failed',err); setLocalSaveUi('Sauvegarde indisponible'); if(!silent) toast(`Sauvegarde locale impossible : ${err?.message||err}`,'warn'); return null; });
  return workspaceSaveChain;
}
function scheduleWorkspaceCheckpoint(reason='mise à jour',delay=650){
  if(!persistenceReady||restoringWorkspace) return;
  if(workspaceSaveTimer) clearTimeout(workspaceSaveTimer);
  workspaceSaveTimer=setTimeout(()=>{ workspaceSaveTimer=null; checkpointWorkspace(reason,true); },delay);
}
async function checkpointDocument(project,doc,{quiet=false}={}){
  if(!persistenceReady||!project||!doc) return null;
  try{
    setLocalSaveUi('Sauvegarde document…');
    const info=await saveDocumentCheckpoint(project.id,doc); doc.persistenceMode=info?.mode||null;
    // v3.7.2 — réouverture depuis les archives (quiet) : liste enregistrée une fois à la fin, pas après chaque document.
    if(!quiet) await checkpointWorkspace(`document ${doc.name}`,true);
    // v3.7.2 — « compact » est le mode normal depuis v2.20.7 : plus de message « quota local » à chaque document enregistré.
    if(info?.mode==='results-only') toast(`${doc.name} : résultats sauvegardés, mais l’index texte est trop volumineux pour le quota local.`,'warn');
    return info;
  }catch(err){ console.warn('IndexedDB document checkpoint failed',err); setLocalSaveUi('Sauvegarde partielle'); toast(`Checkpoint local impossible pour ${doc.name} : ${err?.message||err}`,'warn'); return null; }
}

function setStatus(text,pct=null){ const status=$('#statusText'); if(status){status.textContent=text;status.title=text;} const mirrorStatus=$('#projectMirrorStatus'); if(mirrorStatus){mirrorStatus.textContent=text;mirrorStatus.title=text;} if(pct!==null){ const safe=Math.max(0,Math.min(100,pct)); $('#progress').hidden=false; $('#progressBar').style.width=`${safe}%`; const pctEl=$('#projectMirrorPct'); if(pctEl) pctEl.textContent=`${Math.round(safe)}%`; const ring=$('#projectMirrorRing'); if(ring) ring.style.setProperty('--pct',`${safe*3.6}deg`); } refreshMiniWindow(); }
// v3.8.0 — E : information et réussite dans l'indicateur d'activité ; avertissements et erreurs restent affichés.
function toast(msg,type='info'){ activity.log.unshift({msg:String(msg),type,at:Date.now()}); if(activity.log.length>40) activity.log.length=40;
  if(type==='error'||type==='warn'){ const el=document.createElement('div'); el.className=`toast ${type}`; el.textContent=msg; $('#toasts')?.appendChild(el); setTimeout(()=>el.remove(),6000); }
  else { activity.flash={msg:String(msg),type}; clearTimeout(activity.timer); activity.timer=setTimeout(()=>{ activity.flash=null; activityRender(); },5000); }
  activityRender(); }
function libraryCheck(){ const issues=[]; if(!globalThis.pdfjsLib) issues.push('PDF.js'); if(!globalThis.XLSX) issues.push('SheetJS'); const ocrMissing=!globalThis.Tesseract; if(issues.length){ $('#libWarning').hidden=false; $('#libWarning').innerHTML=`<strong>Bibliothèque non chargée :</strong> ${issues.join(', ')}. Rechargez la page avec une connexion internet.`; } else if(ocrMissing){ $('#libWarning').hidden=false; $('#libWarning').innerHTML="<strong>OCR indisponible :</strong> Tesseract.js n'a pas pu être chargé. La lecture PDF classique reste disponible, mais les pages scannées ne bénéficieront pas du secours OCR."; } else $('#libWarning').hidden=true; }

let previewObjectUrl=null;
function closeFilePreview(){
  const frame=$('#filePreviewFrame');
  if(frame) frame.src='about:blank';
  if(previewObjectUrl){ try{URL.revokeObjectURL(previewObjectUrl);}catch{} previewObjectUrl=null; }
  const body=$('#filePreviewBody'); if(body) body.innerHTML='';
}
function previewFileMeta(doc){
  const bits=[`${(Number(doc.size||0)/1024/1024).toFixed(2)} Mo`];
  if(doc.type&&doc.type!=='En attente') bits.push(doc.type);
  if(doc.read?.pageCount) bits.push(`${doc.read.pageCount} page${doc.read.pageCount>1?'s':''}`);
  return bits.join(' · ');
}
function renderSpreadsheetPreview(workbook,sheetName){
  const body=$('#filePreviewBody'); if(!body||!workbook) return;
  const names=workbook.SheetNames||[]; const selected=names.includes(sheetName)?sheetName:names[0];
  const ws=workbook.Sheets?.[selected];
  if(!ws){ body.innerHTML='<div class="file-preview-empty">Aucune feuille lisible dans ce classeur.</div>'; return; }
  const rows=globalThis.XLSX.utils.sheet_to_json(tightenSheetRef(ws),{header:1,defval:'',blankrows:false,raw:false}).slice(0,100).map(r=>r.slice(0,40));
  const maxCols=Math.min(40,Math.max(0,...rows.map(r=>r.length)));
  const table=rows.length?`<div class="file-preview-sheet-scroll"><table class="file-preview-sheet"><tbody>${rows.map((row,ri)=>`<tr>${Array.from({length:maxCols},(_,ci)=>`<${ri===0?'th':'td'}>${escapeHtml(row[ci]??'')}</${ri===0?'th':'td'}>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<div class="file-preview-empty">Cette feuille est vide.</div>';
  body.innerHTML=`${names.length>1?`<div class="file-preview-sheetbar"><label>Feuille <select id="filePreviewSheetSelect">${names.map(n=>`<option value="${escapeHtml(n)}" ${n===selected?'selected':''}>${escapeHtml(n)}</option>`).join('')}</select></label><small>Aperçu limité aux 100 premières lignes et 40 colonnes.</small></div>`:`<div class="file-preview-sheetbar"><strong>${escapeHtml(selected||'Feuille')}</strong><small>Aperçu limité aux 100 premières lignes et 40 colonnes.</small></div>`}${table}`;
  const select=$('#filePreviewSheetSelect'); if(select) select.onchange=()=>renderSpreadsheetPreview(workbook,select.value);
}
async function openFilePreview(id){
  const doc=state.docs.find(x=>x.id===id); if(!doc) return;
  if(!doc.file){ toast('Ce fichier a été restauré depuis la sauvegarde locale. Redéposez-le pour afficher son aperçu.','info'); return; }
  const dlg=$('#filePreviewDialog'),body=$('#filePreviewBody'),title=$('#filePreviewTitle'),meta=$('#filePreviewMeta');
  if(!dlg||!body) return;
  closeFilePreview();
  if(title) title.textContent=doc.name; if(meta) meta.textContent=previewFileMeta(doc);
  body.innerHTML='<div class="file-preview-loading"><span class="spinner"></span>Préparation de l’aperçu…</div>';
  if(!dlg.open) dlg.showModal();
  try{
    if(/\.pdf$/i.test(doc.name)){
      previewObjectUrl=URL.createObjectURL(doc.file);
      body.innerHTML='<iframe id="filePreviewFrame" class="file-preview-frame" title="Aperçu PDF"></iframe>';
      $('#filePreviewFrame').src=`${previewObjectUrl}#toolbar=1&navpanes=0&view=FitH`;
      return;
    }
    if(/\.xml$/i.test(doc.name)){
      const raw=await doc.file.text(),limit=500000,truncated=raw.length>limit;
      let shown=raw.slice(0,limit);
      try{ const parsed=new DOMParser().parseFromString(shown,'application/xml'); if(!parsed.querySelector('parsererror')) shown=new XMLSerializer().serializeToString(parsed); }catch{}
      body.innerHTML=`${truncated?'<div class="file-preview-notice">Aperçu limité aux 500 000 premiers caractères pour préserver la mémoire.</div>':''}<pre class="file-preview-text">${escapeHtml(shown)}</pre>`;
      return;
    }
    if(/\.xlsx?$/i.test(doc.name)||/\.xls$/i.test(doc.name)){
      if(!globalThis.XLSX) throw new Error('SheetJS n’est pas disponible. Rechargez la page avec une connexion internet.');
      const data=await doc.file.arrayBuffer();
      const workbook=globalThis.XLSX.read(data,{type:'array',dense:true,cellFormula:false,cellHTML:false,cellStyles:false});
      renderSpreadsheetPreview(workbook,workbook.SheetNames?.[0]);
      return;
    }
    body.innerHTML='<div class="file-preview-empty">Aperçu non disponible pour ce format.</div>';
  }catch(err){ console.error('File preview error',err); body.innerHTML=`<div class="file-preview-empty error">Aperçu impossible : ${escapeHtml(err?.message||String(err))}</div>`; }
}

function renderFiles(){
  const box=$('#fileList'); if(!state.docs.length){ box.innerHTML='<div class="empty-small">Aucun fichier ajouté.</div>'; return; }
  box.innerHTML=state.docs.map(d=>{
    const isPdf=/\.pdf$/i.test(d.name); const targetedRunning=d.targetedStatus==='running'; const plan=isPlanDoc(d); const showTarget=d.status==='ready'&&isPdf&&!plan; const canTarget=showTarget&&!!d.file&&!!state.result; const canPreview=!!d.file;
    const targetedMeta=d.targetedLastAt?` · crible fin${Number.isFinite(d.targetedLastProposals)?` ${d.targetedLastProposals} proposition(s)`:''}`:'';
    const unloaded=d.status==='ready'&&!d.file?' · restauré localement — redéposez le fichier seulement pour une nouvelle lecture/OCR':d.status==='missing'?' · fichier à redéposer':'';
    const cloudMeta=d.remoteAnalysis?.status==='completed'?' · ☁ distant':d.cloudFallback?' · ☁ indisponible → local':String(d.liveStage||'').startsWith('cloud-')?' · ☁ traitement distant':'';
    const isManualFree=d.familyMode==='manual'&&(d.families||[]).includes('annex'); const spec=(d.read?.re2020?'<span class="file-specialized-badge xml">XML structuré</span>':'')+(isManualFree?'<span class="file-specialized-badge manual" title="Moteur libre : tous les parseurs pertinents, sans liste blanche de champs">🛠 Moteur libre</span>':''); const completeness=documentCompleteness(d); const comp=completeness?`<span class="file-completeness ${completeness.ratio>=.75?'ok':'warn'}" title="Manquants : ${escapeHtml(completeness.missing.join(', ')||'aucun')}">${completeness.hits}/${completeness.total} attendus</span>`:''; const famSel=familySelectHtml(d); const mismatch=d.familyMode==='manual'&&!(d.families||[]).includes('annex')&&d.classification&&!(autoFamiliesForType(d.classification.automaticType).includes('annex'))&&(Number(d.classification.confidence)||0)>=.75&&!autoFamiliesForType(d.classification.automaticType).some(f=>(d.families||[]).includes(f))?`<span class="file-family-warning" title="Type détecté : ${escapeHtml(d.classification.automaticType||'')}">⚠ ≠ détection</span>`:''; const canLlm=d.status==='ready'&&!!d.read?.pages?.length&&!d.read?.re2020&&!!state.result; const llmBtn=d.status==='ready'&&!d.read?.re2020&&!plan?`<button class="btn light llm-file" data-id="${d.id}" ${canLlm&&d.llmStatus!=='running'?'':'disabled'} title="Proposer les champs manquants avec l’IA ; chaque proposition est vérifiée mot pour mot puis soumise à ✓ / ✕">${d.llmStatus==='running'?'IA…':'🤖 IA'}</button>`:'';
    const liveLabel=d.status==='reading'&&d.liveStage==='paused'?'En pause':d.status==='reading'&&String(d.liveStage||'').startsWith('cloud-')?'Cloud…':d.status==='reading'?'Lecture parallèle…':null;
    return `<div class="file-row"><div class="file-icon">${d.name.split('.').pop().toUpperCase().slice(0,4)}</div><div class="file-main"><div class="file-name" title="${escapeHtml(d.relativePath||d.name)}">${escapeHtml(d.name)}</div><div class="file-meta">${(d.size/1024/1024).toFixed(2)} Mo · ${escapeHtml(d.status==='ready'?d.type:d.status==='missing'?'À redéposer':d.status==='error'?'Erreur':d.status==='timeout'?'À relancer · délai dépassé':liveLabel||'En attente')}${d.status==='ready'&&d.buildings?` · ${d.buildings.expectedCount?`${d.buildings.names.length}/${d.buildings.expectedCount}`:d.buildings.names.length} bâtiment(s)`:''}${d.read?.ocr?.used?` · OCR ${d.read.ocr.pages.length} p.`:''}${Array.isArray(d.cachedOccurrences)?(isPlanDoc(d)?' · non analysé (plan à mesurer dans Ashton)':' · analysé'):''}${escapeHtml(cloudMeta)}${escapeHtml(targetedMeta)}${escapeHtml(unloaded)}</div></div><div class="file-tags">${d.classification?`<span class="badge doc">${escapeHtml(d.type)}</span>`:''}${spec}${famSel}${mismatch}${comp}</div><div class="file-actions">${isPlanDoc(d)?`<button class="btn light ashton-file" data-id="${d.id}" ${d.file?'':'disabled'} title="${d.file?'Mesurer ce plan dans Ashton : longueurs, largeurs, surfaces et quantités, renvoyées dans l’onglet Plans':'Redéposez ce plan pour l’ouvrir dans Ashton'}">Ashton ${KUTCH_ICON}</button>`:''}<button class="btn light preview-file" ${plan?'hidden':''} data-id="${d.id}" ${canPreview?'':'disabled'} title="${canPreview?'Afficher ce fichier dans ExtracTerre sans ouvrir de nouvel onglet':'Redéposez ce fichier pour afficher son aperçu'}">👁 Aperçu</button>${llmBtn}${showTarget||targetedRunning?`<button class="btn light targeted-file" data-id="${d.id}" ${targetedRunning||!canTarget?'disabled':''} title="${!d.file?'Redéposez ce PDF pour réactiver le crible fin ; les résultats déjà sauvegardés seront conservés.':!state.result?'Terminez d’abord la première consolidation du projet.':'Repasser ce PDF au crible fin avec OCR maximal, sans retraiter les autres documents'}">${targetedRunning?'Crible fin…':'🔎 Crible fin'}</button>`:''}${d.status==='timeout'?`<button class="btn light retry-file" data-id="${d.id}">↻ Relancer sans limite</button>`:''}<button class="icon-btn remove-file" data-id="${d.id}" aria-label="Supprimer">×</button></div></div>`;
  }).join('');
  $$('.remove-file').forEach(b=>b.onclick=()=>removeDocuments([b.dataset.id]));
  $$('.retry-file').forEach(b=>b.onclick=()=>retryTimedOutDocument(b.dataset.id));
  $$('.targeted-file').forEach(b=>b.onclick=()=>targetedReanalysis(b.dataset.id));
  $$('.family-select').forEach(sel=>{ sel.onchange=()=>changeDocumentFamily(sel.dataset.id,sel.value); sel.onclick=e=>e.stopPropagation(); });
  $$('.llm-file').forEach(b=>b.onclick=()=>llmAssistDocument(b.dataset.id));
  $$('.preview-file').forEach(b=>b.onclick=()=>openFilePreview(b.dataset.id));
  $$('.ashton-file').forEach(b=>b.onclick=()=>openAshton(b.dataset.id));
  renderAnalysisQueue();
}
// v2.3.7 — retirer un document ne supprime plus les données qu'il a déjà fournies : elles restent dans la consolidation.
// v2.22.0 — plusieurs à la fois ; pendant une analyse, un document en cours est interrompu, un document en attente est sauté
// (la consolidation de fin d'analyse tient compte du retrait).
async function removeDocuments(ids){
  const docs=ids.map(id=>state.docs.find(d=>d.id===id)).filter(Boolean); if(!docs.length) return;
  let kept=0;
  for(const doc of docs){
    if(analysisControl.running){ doc.removed=true; const c=analysisControl.controllers.get(doc.id); if(c) try{c.abort('analysis-remove');}catch{} }
    if(analysisControl.running) resolveAnalysisPause();
    kept+=retainRemovedDocument(activeProject(),doc)||0;
    state.docs=state.docs.filter(d=>d!==doc); try{await deleteDocumentCheckpoint(doc.id);}catch{}
  }
  const label=docs.length===1?(docs[0].name||'Document'):`${docs.length} documents`;
  const msg=kept?`${label} retiré(s) de la liste : ${kept} valeur(s) extraite(s) conservée(s).`:`${label} retiré(s) de la liste.`;
  if(analysisControl.running){ renderFiles(); toast(msg,'info'); }
  else if(state.result&&(state.docs.some(d=>d.status==='ready')||hasRetainedData()||state.manualPasteRows.length)) recomputeProject(msg);
  else { renderAll(); if(kept) toast(msg,'success'); }
  scheduleWorkspaceCheckpoint('suppression document',50);
}
// v2.22.0 — file d'analyse : documents en cours de lecture et en attente, retrait individuel ou groupé, pause / arrêt.
const QUEUE_SKIP=new Set(['ready','timeout','reading','missing']);
function analysisQueueDocs(){
  const active=state.docs.filter(d=>d.status==='reading');
  const waiting=state.docs.filter(d=>!!d.file&&!QUEUE_SKIP.has(d.status));
  return {active,waiting};
}
const queueSelection=new Set();
const QUEUE_STAGES={paused:'en pause',reading:'lecture',pdf:'lecture PDF','page-done':'lecture PDF',ocr:'OCR','ocr-wait':'attente OCR','ocr-init':'initialisation OCR',classification:'classement',parsing:'extraction',checkpoint:'enregistrement'};
function renderAnalysisQueue(){
  const {active,waiting}=analysisQueueDocs(), n=active.length+waiting.length;
  const count=$('#analysisQueueCount'); if(count){ count.hidden=!n; count.textContent=String(n); }
  const dlg=$('#analysisQueueDialog'); if(!dlg?.open) return;
  const ids=new Set([...active,...waiting].map(d=>d.id)); for(const id of [...queueSelection]) if(!ids.has(id)) queueSelection.delete(id);
  const run=analysisControl.running, st=!run?'Aucune analyse en cours':analysisControl.stopRequested?'Arrêt en cours…':analysisControl.paused?'Analyse en pause':'Analyse en cours';
  const row=(d,isActive)=>{ const stage=isActive?(QUEUE_STAGES[d.liveStage]||(String(d.liveStage||'').startsWith('cloud')?'Cloud':'lecture')):d.status==='error'?'erreur précédente, sera relu':'en attente';
    return `<label class="box-row aq-row"><input type="checkbox" data-aq-pick="${d.id}"${queueSelection.has(d.id)?' checked':''}><span class="box-name">${escapeHtml(d.name)}<small>${((d.size||0)/1024/1024).toFixed(2)} Mo · <span class="aq-stage${d.liveStage==='paused'?' paused':''}">${escapeHtml(stage)}</span></small></span><button type="button" class="icon-btn aq-remove" data-aq-remove="${d.id}" title="Retirer ce document de la liste">✕</button></label>`; };
  const group=(title,list,isActive,empty)=>`<h4>${title}<small>${list.length}</small></h4>${list.length?list.map(d=>row(d,isActive)).join(''):`<div class="empty-small">${empty}</div>`}`;
  const scroll=dlg.querySelector('.box-list')?.scrollTop||0;
  dlg.innerHTML=`<div class="search-integrate-shell"><div class="search-integrate-head"><div><span class="ux-eyebrow">Analyse du projet</span><h3>File d’analyse</h3><p>${escapeHtml(st)} · ${n} document(s). Retirer un document en cours l’interrompt ; les valeurs déjà extraites d’un document sont conservées.</p></div><button class="icon-btn" type="button" data-aq="close" aria-label="Fermer">×</button></div>
    <div class="box-list aq-list">${group('En cours d’analyse',active,true,run?'Aucun document en lecture en ce moment.':'Aucune analyse en cours.')}${group('En attente d’analyse',waiting,false,'Aucun document en attente.')}</div>
    <div class="search-integrate-foot box-foot"><span data-aq="msg">${queueSelection.size?`${queueSelection.size} sélectionné(s)`:''}</span>
      <button class="btn light" type="button" data-analysis-pause hidden>⏸ Pause</button><button class="btn light danger" type="button" data-analysis-stop hidden>⏹ Arrêter</button>
      <button class="btn light" type="button" data-aq="all"${n?'':' disabled'}>${n&&queueSelection.size===n?'Tout décocher':'Tout cocher'}</button>
      <button class="btn primary" type="button" data-aq="remove"${queueSelection.size?'':' disabled'}>Retirer la sélection</button></div></div>`;
  const list=dlg.querySelector('.box-list'); if(list) list.scrollTop=scroll;
  dlg.querySelectorAll('[data-aq-pick]').forEach(b=>b.onchange=()=>{ if(b.checked) queueSelection.add(b.dataset.aqPick); else queueSelection.delete(b.dataset.aqPick); renderAnalysisQueue(); });
  dlg.querySelectorAll('[data-aq-remove]').forEach(b=>b.onclick=e=>{ e.preventDefault(); queueSelection.delete(b.dataset.aqRemove); removeDocuments([b.dataset.aqRemove]); });
  dlg.querySelector('[data-aq="close"]').onclick=()=>dlg.close();
  dlg.querySelector('[data-aq="all"]').onclick=()=>{ const all=[...active,...waiting].map(d=>d.id); if(queueSelection.size===all.length) queueSelection.clear(); else all.forEach(id=>queueSelection.add(id)); renderAnalysisQueue(); };
  dlg.querySelector('[data-aq="remove"]').onclick=()=>{ const sel=[...queueSelection]; queueSelection.clear(); removeDocuments(sel); };
  dlg.querySelectorAll('[data-analysis-pause]').forEach(b=>b.onclick=toggleAnalysisPause);
  dlg.querySelectorAll('[data-analysis-stop]').forEach(b=>b.onclick=stopAnalysis);
  syncAnalysisControlUi();
}
function openAnalysisQueue(){
  let dlg=$('#analysisQueueDialog');
  if(!dlg){ dlg=document.createElement('dialog'); dlg.id='analysisQueueDialog'; dlg.className='search-integrate-dialog box-dialog analysis-queue-dialog'; document.body.appendChild(dlg);
    dlg.addEventListener('close',()=>queueSelection.clear()); }
  if(!dlg.open) dlg.showModal(); renderAnalysisQueue();
}

// v2.5.0 — paquet complet du questionnaire financier (.zip) : seul l'export « _questionnaire.json » est importé (il reprend
// la synthèse PDF et les montants des DPGF joints, qui feraient doublon).
// v2.16.2 — autre archive (export RSEE / RSET d'un logiciel : « Xml_RSEE_….xml.zip ») : XML et PDF à la racine ; les sous-dossiers
// (fiches de composants : « Chape 6 cm….xml ») ne sont pas des documents de l'opération.
function zipDocEntries(files){
  const q=files.filter(f=>!f.dir&&/_questionnaire\.json$/i.test(f.name));
  return q.length?q:files.filter(f=>!f.dir&&!f.name.includes('/')&&/\.(xml|pdf)$/i.test(f.name));
}
async function addQuestionnaireZip(file,specializedFamily,opts){
  try{
    if(!globalThis.JSZip) throw new Error('JSZip non chargé');
    const zip=await globalThis.JSZip.loadAsync(file);
    const entries=zipDocEntries(Object.values(zip.files));
    if(!entries.length){ toast(`Aucun document lisible (export « _questionnaire.json », XML ou PDF) dans ${file.name}.`,'warn'); return; }
    const type=n=>/\.json$/i.test(n)?'application/json':/\.pdf$/i.test(n)?'application/pdf':'text/xml';
    const files=await Promise.all(entries.map(async f=>new File([await f.async('blob')],f.name.split('/').pop(),{type:type(f.name)})));
    addFiles(files,specializedFamily,opts);
  }catch(err){ toast(`Paquet illisible : ${file.name} (${err?.message||err})`,'error'); }
}
function addFiles(fileList,specializedFamily=null,opts={}){
  const allowed=/\.(pdf|xml|xlsx?|xls|csv|json)$/i; let added=0,rehydrated=0;
  for(const file of fileList){
    if(/\.zip$/i.test(file.name)){ addQuestionnaireZip(file,specializedFamily,opts); continue; }
    if(/\.xlsx?$/i.test(file.name)&&!opts.skipOperationCheck){ addSpreadsheetOrOperations(file,specializedFamily,opts); continue; }
    if(!allowed.test(file.name)){ toast(`Format ignoré : ${file.name}`,'warn'); continue; }
    const rel=file._relativePath||file.webkitRelativePath||file.name;
    const existing=state.docs.find(d=>(d.relativePath||d.name)===rel&&d.size===file.size);
    if(existing){
      if(!existing.file){ existing.file=file; existing.relativePath=rel; if(['missing','error'].includes(existing.status)) existing.status='pending'; rehydrated++; continue; }
      toast(`Déjà ajouté : ${rel}`,'warn'); continue;
    }
    // Fichier redéposé : ses valeurs conservées sont remplacées par la nouvelle lecture.
    if(hasRetainedData()) activeProject().retainedOccurrences=retainedOccurrences().filter(o=>o.fileName!==file.name);
    const rec=makeDocumentRecord(file); rec.relativePath=rel; rec.familyMode='auto'; rec.families=null; rec.specializedFamily=null; if(file._boxKind) rec.boxKind=file._boxKind;
    const forced=normalizeFamilyKey(specializedFamily); if(forced&&forced!=='annex'){ rec.familyMode='manual'; rec.families=[forced]; }
    // v2.3.2 — Analyse manuelle : moteur libre (famille « annex » imposée), sans liste blanche de champs.
    if(opts.manualAnalysis){ rec.familyMode='manual'; rec.families=['annex']; }
    state.docs.push(rec); added++; if(state.homeView) setHomeMode(false);
  }
  if(rehydrated) toast(`${rehydrated} fichier(s) rechargé(s) pour permettre une nouvelle analyse OCR.`,'success');
  if(added) toast(state.result?`${added} nouveau${added>1?'x':''} document${added>1?'s':''} ajouté${added>1?'s':''} — prêt${added>1?'s':''} à compléter l’analyse.`:`${added} fichier${added>1?'s':''} ajouté${added>1?'s':''}`,'success');
  renderAll(); scheduleWorkspaceCheckpoint('ajout fichiers');
}

function attachRelativePath(file,path){
  if(!file) return file;
  try{ Object.defineProperty(file,'_relativePath',{value:path||file.name,configurable:true}); }
  catch{ try{ file._relativePath=path||file.name; }catch{} }
  return file;
}
async function filesFromEntry(entry,prefix=''){
  if(!entry) return [];
  if(entry.isFile) return await new Promise(resolve=>entry.file(f=>resolve([attachRelativePath(f,`${prefix}${f.name}`)]),()=>resolve([])));
  if(!entry.isDirectory) return [];
  const reader=entry.createReader(); const children=[];
  while(true){ const batch=await new Promise(resolve=>reader.readEntries(resolve,()=>resolve([]))); if(!batch.length) break; children.push(...batch); }
  const nested=await Promise.all(children.map(ch=>filesFromEntry(ch,`${prefix}${entry.name}/`))); return nested.flat();
}
async function filesFromHandle(handle,prefix=''){
  if(!handle) return [];
  if(handle.kind==='file'){
    try{ const f=await handle.getFile(); return [attachRelativePath(f,`${prefix}${f.name}`)]; }catch{return [];}
  }
  if(handle.kind!=='directory') return [];
  const out=[]; const nextPrefix=`${prefix}${handle.name}/`;
  try{
    for await(const child of handle.values()) out.push(...await filesFromHandle(child,nextPrefix));
  }catch{}
  return out;
}
async function filesFromDrop(dt){
  const items=[...(dt?.items||[])].filter(i=>!i.kind||i.kind==='file');
  // API moderne (Chrome/Edge en contexte sécurisé), puis fallback Finder historique.
  if(items.some(i=>typeof i.getAsFileSystemHandle==='function')){
    try{
      const handles=(await Promise.all(items.map(i=>i.getAsFileSystemHandle?.().catch?.(()=>null) ?? null))).filter(Boolean);
      if(handles.length){ const nested=await Promise.all(handles.map(h=>filesFromHandle(h,''))); const out=nested.flat(); if(out.length) return out; }
    }catch{}
  }
  const entries=items.map(i=>i.webkitGetAsEntry?.()).filter(Boolean);
  if(entries.length){
    try{ const nested=await Promise.all(entries.map(e=>filesFromEntry(e,''))); const out=nested.flat(); if(out.length) return out; }catch{}
  }
  return [...(dt?.files||[])].map(f=>attachRelativePath(f,f.webkitRelativePath||f.name));
}
function unloadProjectFiles(p){
  for(const d of p.docs||[]){ if(['ready','error'].includes(d.status)){ d.file=null; } }
}
function addNewProject(){
  const current=activeProject(); current.operationName=$('#operationName').value.trim()||current.result?.operation||current.operationName||current.label; current.expanded=false; unloadProjectFiles(current);
  const p=createProject(state.projects.length+1); state.projects.push(p); state.activeProjectId=p.id; setHomeMode(false); syncProjectInput(); renderAll(); switchTab('summary'); toast(`${projectTitle(current)} conservé. Nouveau projet prêt à recevoir ses documents.`,'success'); scheduleWorkspaceCheckpoint('nouveau projet',80);
}
function activateProject(id){ const p=state.projects.find(x=>x.id===id); if(!p)return; p.lastOpenedAt=Date.now(); setHomeMode(false); window.scrollTo?.(0,0); activeProject().operationName=$('#operationName').value.trim(); state.activeProjectId=id; state.resultWorkspaceMode='detail'; if(!p.result||p.pendingRebuild) rebuildProjectFromCheckpoints(p); p.expanded=true; syncProjectInput(); switchTab('summary'); renderAll(); scheduleWorkspaceCheckpoint('projet actif');
  // v2.20.7 — texte de l'opération ouverte rechargé (recherches, relecture, surlignage) ; celui de la précédente est libéré.
  if(!projectReadsLoaded(p)) ensureProjectReads(p).then(()=>{ if(state.activeProjectId===p.id) renderAll(); }); }
function toggleProject(id){ const p=state.projects.find(x=>x.id===id); if(!p)return; p.expanded=!p.expanded; renderSummary(); scheduleWorkspaceCheckpoint('affichage projet'); }
async function deleteProject(id){ const p=state.projects.find(x=>x.id===id); if(!p)return; const title=projectTitle(p); const docs=(p.docs||[]).length;
  if(!confirm(`Supprimer le projet « ${title} » de la liste ?${docs?`\n${docs} document(s) et leurs analyses seront retirés de la session.`:''}\nLe journal d’amélioration et les règles de sources sont conservés.`)) return;
  if(p.archive?.file) await arTrash([p.archive.key||p.id]);
  await removeProject(p); renderAll(); toast(`Projet « ${title} » supprimé${p.archive?.file?' (son fichier d’archive est dans « archives/corbeille »)':''}.`,'success'); scheduleWorkspaceCheckpoint('suppression projet',80); }

// v2.24.6 — décharge plusieurs opérations de l'espace ouvert (documents et analyses retirés de cet espace seulement ; Box, registre
// et résultats de l'import massif intacts). Espace import : les contrats déchargés ne reviennent pas avec « Charger toutes les opérations ».
const IMPORT_UNLOADED_KEY='extracterre.import.unloaded';
function importUnloaded(){ try{ return new Set(JSON.parse(localStorage.getItem(IMPORT_UNLOADED_KEY)||'[]')); }catch{ return new Set(); } }
function setImportUnloaded(set){ try{ localStorage.setItem(IMPORT_UNLOADED_KEY,JSON.stringify([...set])); }catch{} }
async function unloadSelectedProjects(){
  const ps=state.projects.filter(p=>state.tileSelected.has(p.id)); if(!ps.length) return;
  const docs=ps.reduce((n,p)=>n+(p.docs||[]).length,0);
  if(!confirm(`Décharger ${ps.length} opération(s) de cet espace ?${docs?`\n${docs} document(s) et leurs analyses seront retirés de la session.`:''}${IMPORT_SPACE?'\nLe registre et les résultats de l’import massif sont conservés : « Charger » dans Suivi des sources les remet.':''}`)) return;
  const off=importUnloaded();
  for(const p of ps){ if(IMPORT_SPACE&&p.importContract) off.add(p.importContract); await removeProject(p); }
  if(IMPORT_SPACE) setImportUnloaded(off);
  state.tileSelected.clear(); state.tileSelect=false;
  renderAll(); toast(`${ps.length} opération(s) déchargée(s).`,'success'); scheduleWorkspaceCheckpoint('déchargement d’opérations',80);
}
async function removeProject(p){ const id=p.id;
  for(const d of p.docs||[]){ try{await deleteDocumentCheckpoint(d.id);}catch{} }
  const i=state.projects.findIndex(x=>x.id===id); if(i<0) return; state.projects.splice(i,1);
  if(!state.projects.length) state.projects.push(createProject(1));
  if(state.activeProjectId===id){ state.activeProjectId=(state.projects[Math.min(i,state.projects.length-1)]||state.projects[0]).id; if(state.projects.length>1) state.resultWorkspaceMode='overview'; const np=activeProject(); if(!np.result) rebuildProjectFromCheckpoints(np); syncProjectInput(); } }
// ---------- v3.7.0 — archives sur l'ordinateur (dossier de travail / archives) ----------
// Une opération archivée est écrite dans un fichier (même format qu'un export de session : « Importer une session » et TotalRecoll
// le lisent), puis retirée de Chrome. La recherche de l'accueil retrouve les opérations archivées (index gardé dans le navigateur)
// et « Rouvrir » recharge l'opération seule depuis le fichier. Au démarrage, une session trop lourde (ou un démarrage précédent
// interrompu : « Code d'erreur : 5 ») propose d'archiver avant de charger.
const ARCHIVE_DIR='archives', ARCHIVE_INDEX='index.json', STARTUP_MAX=200, AR_SPACE='session';
// v3.8.0 — un seul espace : l'index des archives gardé par l'ancien espace « Import massif » est fusionné une fois.
try{ const old=JSON.parse(localStorage.getItem('extracterre.archives.import')||'null'); if(old){ const cur=JSON.parse(localStorage.getItem('extracterre.archives.session')||'{}')||{}; localStorage.setItem('extracterre.archives.session',JSON.stringify({...old,...cur})); localStorage.removeItem('extracterre.archives.import'); } }catch{}
try{ if(typeof state!=='undefined'&&!state.tileView) state.tileView=localStorage.getItem('extracterre.tileView')||'list'; }catch{}
const AR_BOOT_KEY=`extracterre.boot.${AR_SPACE}`, AR_INDEX_KEY=`extracterre.archives.${AR_SPACE}`;
const arSlug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w\- ]+/g,' ').replace(/\s+/g,' ').trim().slice(0,60);
function arLocal(){ try{ return JSON.parse(localStorage.getItem(AR_INDEX_KEY)||'{}')||{}; }catch{ return {}; } }
function arSetLocal(items){ try{ localStorage.setItem(AR_INDEX_KEY,JSON.stringify(items)); }catch(e){ console.warn('Index des archives non gardé dans le navigateur',e); } }
async function arDir(){
  let dir=ss.dir||await ssSavedWorkDir();
  if(dir&&!(await ssEnsure(dir,'readwrite'))) dir=null;
  if(!dir){ toast('Choisissez le dossier de travail (ExtracTerre-import) : les archives y sont rangées dans « archives ».','info'); dir=await ssPickWorkDir(); }
  if(!ss.dir) ss.dir=dir;
  return dir.getDirectoryHandle(ARCHIVE_DIR,{create:true});
}
async function arReadIndex(ad){ let items={}; try{ const o=JSON.parse(await (await (await ad.getFileHandle(ARCHIVE_INDEX)).getFile()).text()); items=o?.items||{}; }catch{} return {format:'extracterre-archives',items}; }
async function arWriteIndex(ad,idx){ const w=await (await ad.getFileHandle(ARCHIVE_INDEX,{create:true})).createWritable(); await w.write(JSON.stringify(idx)); await w.close(); arSetLocal(idx.items); }
function arIdentity(p){ const a=p.tileCache?.identity||{}, b=projectIdentity(p); const o={...a}; for(const [k,v] of Object.entries(b)) if(v) o[k]=v; return o; }
// Empreinte d'une opération (données saisies et analysées, sans les caches recalculés à l'ouverture) : une opération rouverte
// puis rangée sans modification n'est pas réécrite.
function arFingerprint(p){
  const m=serializeProjectMeta(p); for(const k of ['tileCache','searchCache','geocodes','lastOpenedAt','expanded','archive','label']) delete m[k];
  m.docs=(p.docs||[]).map(d=>[d.id,d.name,d.status,d.analysisCachedAt||0,Array.isArray(d.cachedOccurrences)?d.cachedOccurrences.length:-1,d.type||'']);
  const t=JSON.stringify(m); let h=2166136261; for(let i=0;i<t.length;i++){ h^=t.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(36)+'.'+t.length;
}
async function arWriteProject(ad,p,{tabName=''}={}){
  const id=arIdentity(p), key=p.archive?.key||p.id, file=p.archive?.file||`${arSlug(id.contract)||'sans contrat'} - ${arSlug(id.name||projectTitle(p))||'operation'} - ${arSlug(key)}.json`, sig=arFingerprint(p);
  const w=await (await ad.getFileHandle(file,{create:true})).createWritable();
  try{
    const h=JSON.stringify({format:'extracterre-session',schema:1,appVersion:APP_VERSION,exportedAt:new Date().toISOString(),archive:true,...(tabName?{sessionTab:{name:tabName}}:{}),grids:[],operations:[]},null,1);
    await w.write(h.slice(0,h.lastIndexOf('}')).replace(/\s+$/,'')+',\n "workspaceFormat": "lines-v1",\n "workspace": {"projects": [\n');
    const keep=p.id===state.activeProjectId;
    for(const part of serializeProjectFullParts(p,{before:async d=>{ if(!docReadLoaded(d)) await loadDocumentReads([d]); },after:d=>{ if(!keep) unloadDocumentRead(d); }})) await w.write(typeof part==='string'?part:await part);
    await w.write('\n]}\n}\n'); await w.close();
  }catch(err){ try{ await w.abort(); }catch{} throw err; }
  p.archive={key,file,sig,at:Date.now()};
  return {id:key,file,contract:id.contract||'',code:id.code||'',name:id.name||projectTitle(p)||'',owner:id.owner||'',tab:tabName,docs:(p.docs||[]).length,importContract:p.importContract||'',at:Date.now()};
}
// À jour sur le disque = déjà archivée et non modifiée depuis.
const arUpToDate=p=>!!p.archive?.file&&p.archive.sig===arFingerprint(p);
const arTabName=p=>state.sessionTabs.find(t=>t.id===p.sessionTab)?.name||'';
// Corbeille : fichier déplacé dans archives/corbeille (rien n'est effacé définitivement) et retiré de l'index.
async function arTrash(keys){
  let ad; try{ ad=await arDir(); }catch(err){ toast(`Dossier de travail inaccessible : ${err?.message||err}`,'error'); return 0; }
  const idx=await arReadIndex(ad), bin=await ad.getDirectoryHandle('corbeille',{create:true}); let n=0;
  for(const k of keys){ const e=idx.items[k]||arLocal()[k]; if(!e) continue;
    try{ const f=await (await ad.getFileHandle(e.file)).getFile(); const w=await (await bin.getFileHandle(e.file,{create:true})).createWritable(); await w.write(f); await w.close(); await ad.removeEntry(e.file); }catch(err){ console.warn('Corbeille',e.file,err); }
    delete idx.items[k]; n++; }
  await arWriteIndex(ad,idx); return n;
}
// Enregistrement automatique : chaque opération nouvelle ou modifiée est écrite dans le dossier (elle reste chargée). Sans accès
// au dossier (Chrome redemande l'autorisation après redémarrage), le bouton « Archives » signale ce qui reste à enregistrer.
let arSyncTimer=null, arSyncing=false;
function arPending(){ return state.projects.filter(p=>!projectIsEmpty(p)&&!p.pendingRebuild&&!arUpToDate(p)); }
async function arGrantedDir(){ const dir=ss.dir||await ssSavedWorkDir(); if(!dir) return null; try{ return await dir.queryPermission({mode:'readwrite'})==='granted'?dir:null; }catch{ return null; } }
function arBadge(){ const b=$('#archivesBtn'); if(!b) return; const n=arPending().length; b.querySelector('span:last-child').textContent=n?`Archives (${n} à enregistrer)`:'Archives'; b.classList.toggle('ar-due',!!n); activityRender(); }
function arScheduleSync(delay=4000){ clearTimeout(arSyncTimer); arSyncTimer=setTimeout(()=>arSync().catch(err=>console.warn('Enregistrement des archives',err)),delay); }
async function arSync({ask=false}={}){
  if(arSyncing||analysisControl.running){ if(!ask) arScheduleSync(15000); arBadge(); return 0; }
  const todo=arPending(); if(!todo.length){ arBadge(); return 0; }
  let ad=null; if(ask) ad=await arDir(); else { const dir=await arGrantedDir(); if(dir){ if(!ss.dir) ss.dir=dir; ad=await dir.getDirectoryHandle(ARCHIVE_DIR,{create:true}); } }
  if(!ad){ arBadge(); return 0; }
  arSyncing=true; let n=0;
  try{ const idx=await arReadIndex(ad);
    for(const p of todo){ if(analysisControl.running) break; if(!state.projects.includes(p)) continue;
      idx.items[p.archive?.key||p.id]=await arWriteProject(ad,p,{tabName:arTabName(p)}); n++; await new Promise(r=>setTimeout(r,0)); }
    await arWriteIndex(ad,idx);
  } finally { arSyncing=false; }
  if(n){ checkpointWorkspace('enregistrement des archives',true); if(state.homeView) renderHome(); }
  arBadge(); return n;
}
async function archiveSelectedProjects(){
  const ps=state.projects.filter(p=>state.tileSelected.has(p.id)); if(!ps.length) return;
  if(!confirm(`Archiver ${ps.length} opération(s) sur l’ordinateur ?\nChaque opération est écrite dans le dossier de travail (« ${ARCHIVE_DIR} »), puis retirée de Chrome. La recherche de l’accueil la retrouve et « Rouvrir » la recharge.`)) return;
  let ad; try{ ad=await arDir(); }catch(err){ toast(`Dossier de travail inaccessible : ${err?.message||err}`,'error'); return; }
  const idx=await arReadIndex(ad), off=importUnloaded(); let n=0, same=0;
  for(const p of ps){ setLocalSaveUi(`Archivage ${n+1}/${ps.length}…`);
    try{ if(arUpToDate(p)) same++; else idx.items[p.archive?.key||p.id]=await arWriteProject(ad,p,{tabName:arTabName(p)});
      if(IMPORT_SPACE&&p.importContract) off.add(p.importContract); await removeProject(p); n++;
      if(n%10===0){ await arWriteIndex(ad,idx); await checkpointWorkspace('archivage d’opérations',true); } }
    catch(err){ console.error(err); toast(`Archivage arrêté sur « ${projectTitle(p)} » : ${err?.message||err}`,'error'); break; } }
  await arWriteIndex(ad,idx); if(IMPORT_SPACE) setImportUnloaded(off);
  state.tileSelected.clear(); state.tileSelect=false; await checkpointWorkspace('archivage d’opérations',true); renderAll();
  toast(`${n} opération(s) archivée(s) sur l’ordinateur (dossier « ${ARCHIVE_DIR} »)${same?` dont ${same} déjà à jour (non réécrite(s))`:''} et retirée(s) de Chrome.`,'success');
}
// Recherche dans l'index : mêmes règles que les tuiles (nombre = contrat exact ; sinon contrat, code, nom, MOA).
function arFind(q){
  const fold=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase(); q=fold(q).trim(); if(!q) return [];
  const loaded=new Set(state.projects.flatMap(p=>[p.id,p.archive?.key].filter(Boolean))), terms=/[,;]/.test(q)?[...new Set(q.split(/[,;\s]+/).filter(Boolean))]:[q];
  const hit=(e,t)=>/^\d+$/.test(t)?contractKey(e.contract)===(t.replace(/^0+/,'')||'0'):fold([e.contract,e.code,e.name,e.owner].join(' ')).includes(t);
  return Object.values(arLocal()).filter(e=>!loaded.has(e.id)&&terms.some(t=>hit(e,t)));
}
// v3.7.1 — liste de contrats collée (Suivi des sources) : contrats déjà analysés et rangés dans les archives de l'ordinateur.
function arByContracts(contracts){ const keys=new Set((contracts||[]).map(contractKey)), loaded=new Set(state.projects.flatMap(p=>[p.id,p.archive?.key].filter(Boolean)));
  return Object.values(arLocal()).filter(e=>!loaded.has(e.id)&&(keys.has(contractKey(e.contract))||(e.importContract&&keys.has(contractKey(e.importContract))))); }
async function reopenArchived(ids){
  let ad; try{ ad=await arDir(); }catch(err){ toast(`Dossier de travail inaccessible : ${err?.message||err}`,'error'); return 0; }
  const idx=await arReadIndex(ad), off=importUnloaded(); let n=0, i=0;
  // Une seule fenêtre de chargement pour toute la liste (au lieu d'un message et d'un affichage par opération).
  const ui=exportProgress('Chargement depuis les archives');
  try{
  for(const id of ids){ const e=idx.items[id]||arLocal()[id]; i++; if(!e) continue;
    ui.set(`Opération ${i} / ${ids.length}`,(i-1)/ids.length,[e.contract,e.name].filter(Boolean).join(' — '));
    if(state.projects.some(p=>p.archive?.key===id||p.id===id)) continue;
    let file; try{ file=await (await ad.getFileHandle(e.file)).getFile(); }catch{ toast(`Fichier d’archive introuvable : ${e.file}`,'error'); continue; }
    const got=await importSessionJson(file,{quiet:true,keepTab:false}); if(!got?.length) continue;
    // Le fichier reste la référence : l'opération rouverte n'est réécrite que si elle est modifiée.
    for(const p of got) p.archive={key:id,file:e.file,sig:arFingerprint(p),at:e.at||Date.now()};
    if(e.importContract) off.delete(e.importContract); n++; }
  if(IMPORT_SPACE) setImportUnloaded(off);
  ui.set('Enregistrement…',1); await checkpointWorkspace('réouverture depuis les archives',true); setHomeMode(true); renderAll();
  ui.done(`${n} opération(s) rouverte(s)`,'depuis les archives de l’ordinateur');
  }catch(err){ ui.close(); throw err; }
  return n;
}
function openArchivesDialog(){
  const dlg=$('#archivesDialog'); if(!dlg) return; const sel=new Set();
  const draw=()=>{ const q=$('#archivesSearch').value, all=Object.values(arLocal()), xs=(q.trim()?arFind(q):all).sort((a,b)=>String(a.contract).localeCompare(String(b.contract),'fr',{numeric:true}));
    $('#archivesInfo').textContent=`${all.length} opération(s) archivée(s) sur l’ordinateur${q.trim()?` · ${xs.length} trouvée(s)`:''}`;
    $('#archivesList').innerHTML=xs.length?xs.slice(0,300).map(e=>`<label class="box-row"><input type="checkbox" data-ar-id="${escapeHtml(e.id)}"${sel.has(e.id)?' checked':''}><span><b>${escapeHtml(e.contract||'—')}</b> ${escapeHtml(e.name||'')}<small>${escapeHtml([e.code,e.owner,e.tab&&`onglet « ${e.tab} »`,`${e.docs} document(s)`].filter(Boolean).join(' · '))}</small></span></label>`).join('')+(xs.length>300?`<p class="ss-empty">${xs.length-300} autre(s) : précisez la recherche.</p>`:''):'<p class="ss-empty">Aucune opération archivée ne correspond.</p>';
    $('#archivesList').querySelectorAll('[data-ar-id]').forEach(c=>c.onchange=()=>{ c.checked?sel.add(c.dataset.arId):sel.delete(c.dataset.arId); $('#archivesOpen').textContent=`Rouvrir la sélection (${sel.size})`; });
    $('#archivesOpen').textContent=`Rouvrir la sélection (${sel.size})`; const due=arPending().length; $('#archivesSave').textContent=due?`Enregistrer maintenant (${due})`:'Tout est à jour'; $('#archivesSave').disabled=!due; };
  $('#archivesSearch').oninput=draw; $('#archivesClose').onclick=()=>dlg.close();
  $('#archivesTrash').onclick=async()=>{ if(!sel.size) return; if(!confirm(`Supprimer ${sel.size} opération(s) archivée(s) ?\nLeurs fichiers sont déplacés dans « ${ARCHIVE_DIR}/corbeille » (récupérables depuis le Finder).`)) return; const n=await arTrash([...sel]); sel.clear(); toast(`${n} opération(s) mise(s) à la corbeille des archives.`,'success'); draw(); };
  $('#archivesSave').onclick=async()=>{ const b=$('#archivesSave'); b.disabled=true; try{ const n=await arSync({ask:true}); toast(n?`${n} opération(s) enregistrée(s) dans les archives.`:'Toutes les opérations ouvertes sont déjà à jour dans les archives.','success'); draw(); } catch(err){ toast(`Enregistrement impossible : ${err?.message||err}`,'error'); } finally { b.disabled=false; } };
  $('#archivesOpen').onclick=async()=>{ if(!sel.size) return; const b=$('#archivesOpen'); b.disabled=true; try{ await reopenArchived([...sel]); sel.clear(); dlg.close(); } finally { b.disabled=false; } };
  draw(); dlg.showModal(); setTimeout(()=>$('#archivesSearch')?.focus(),50);
}
// Démarrage : session trop lourde, ou démarrage précédent interrompu → choix avant de charger quoi que ce soit.
function startupArchiveChoice(peek,crashed,{dbName,merge=false}={}){
  return new Promise(resolve=>{
    const ps=peek.projects, tabs=Array.isArray(peek.sessionTabs)?peek.sessionTabs:[], docs=ps.reduce((n,p)=>n+(p.docs||[]).length,0);
    const groups=[...tabs.map(t=>({k:'t:'+t.id,label:`Onglet « ${t.name} »`,ids:ps.filter(p=>p.sessionTab===t.id).map(p=>p.id)})),
      {k:'fav',label:'Favoris',ids:ps.filter(p=>p.favorite).map(p=>p.id)},
      {k:'none',label:'Sans onglet',ids:ps.filter(p=>!p.sessionTab||!tabs.some(t=>t.id===p.sessionTab)).map(p=>p.id)}].filter(g=>g.ids.length);
    const dlg=document.createElement('dialog'); dlg.className='search-integrate-dialog box-dialog'; dlg.id='startupArchiveDialog';
    if(merge) groups.length=0;
    dlg.innerHTML=merge?`<div class="search-integrate-shell"><div class="search-integrate-head"><div><span class="ux-eyebrow">Un seul espace</span><h3>Fusion des espaces</h3>
      <p>ExtracTerre n’a plus qu’un seul espace : l’import massif et le suivi des sources sont maintenant disponibles partout. Les <b>${ps.length}</b> opération(s) de l’ancien espace « Import massif » vont être rangées dans les archives de l’ordinateur (<code>ExtracTerre-import/${ARCHIVE_DIR}</code>) ; la barre de recherche en haut les retrouve et les rouvre une à une.</p></div></div>
      <div class="box-list"><p class="sa-count"></p><p class="sa-progress" aria-live="polite"></p></div>
      <div class="search-integrate-foot box-foot"><button type="button" class="btn light" data-sa-skip>Plus tard</button><span></span><button type="button" class="btn primary" data-sa-go>Ranger dans les archives</button></div></div>`:`<div class="search-integrate-shell"><div class="search-integrate-head"><div><span class="ux-eyebrow">Démarrage</span><h3>Session trop lourde pour Chrome</h3>
      <p>${crashed?'Le dernier démarrage n’a pas abouti (onglet fermé ou « Code d’erreur : 5 »). ':''}La session compte <b>${ps.length}</b> opération(s) et ${docs} document(s). Les opérations archivées sont écrites sur l’ordinateur, dans le dossier de travail (<code>ExtracTerre-import/${ARCHIVE_DIR}</code>), puis retirées de Chrome : la recherche de l’accueil les retrouve et « Rouvrir » recharge une opération à la fois.</p></div></div>
      <div class="box-list"><p>Garder chargé dans Chrome (rien de coché = tout archiver) :</p>${groups.map(g=>`<label class="box-row"><input type="checkbox" data-sa="${escapeHtml(g.k)}"><span><b>${escapeHtml(g.label)}</b><small>${g.ids.length} opération(s)</small></span></label>`).join('')}<p class="sa-count"></p><p class="sa-progress" aria-live="polite"></p></div>
      <div class="search-integrate-foot box-foot"><button type="button" class="btn light" data-sa-skip>Ouvrir sans archiver</button><span></span><button type="button" class="btn primary" data-sa-go>Archiver et ouvrir</button></div></div>`;
    document.body.appendChild(dlg);
    const keep=()=>{ const k=new Set(); dlg.querySelectorAll('[data-sa]:checked').forEach(c=>groups.find(g=>g.k===c.dataset.sa)?.ids.forEach(id=>k.add(id))); return k; };
    const count=()=>{ const k=keep().size; if(merge){ dlg.querySelector('.sa-count').textContent=`${ps.length} opération(s) à ranger`; return; } dlg.querySelector('.sa-count').textContent=`${ps.length-k} opération(s) archivée(s) · ${k} gardée(s) dans Chrome${k>STARTUP_MAX?` — au-delà d’environ ${STARTUP_MAX}, Chrome risque encore de manquer de mémoire`:''}`; };
    dlg.querySelectorAll('[data-sa]').forEach(c=>c.onchange=count); count();
    const end=()=>{ dlg.close(); dlg.remove(); resolve(); };
    dlg.querySelector('[data-sa-skip]').onclick=end;
    dlg.addEventListener('cancel',e=>e.preventDefault());
    dlg.querySelector('[data-sa-go]').onclick=async()=>{
      const k=keep(), ids=ps.filter(p=>!k.has(p.id)).map(p=>p.id), prog=dlg.querySelector('.sa-progress');
      dlg.querySelectorAll('button,input').forEach(b=>b.disabled=true);
      try{
        const ad=await arDir(), idx=await arReadIndex(ad), off=importUnloaded(); let n=0;
        await archiveStoredProjects(ids,async(project,raw)=>{ if(!arUpToDate(project)) idx.items[project.archive?.key||project.id]=await arWriteProject(ad,project,{tabName:tabs.find(t=>t.id===raw.sessionTab)?.name||''});
          if(IMPORT_SPACE&&raw.importContract) off.add(raw.importContract); if(++n%25===0){ await arWriteIndex(ad,idx); if(IMPORT_SPACE) setImportUnloaded(off); } },
          {onProgress:(i,t,raw)=>{ prog.textContent=`Archivage ${i} / ${t} — ${raw.operationName||raw.customTitle||raw.importContract||''}`; },batch:25,...(dbName?{dbName}:{})});
        await arWriteIndex(ad,idx); if(IMPORT_SPACE) setImportUnloaded(off);
        toast(`${n} opération(s) archivée(s) sur l’ordinateur (dossier « ${ARCHIVE_DIR} »).`,'success'); end();
      }catch(err){ console.error(err); prog.textContent=`Archivage interrompu : ${err?.message||err}. Ce qui est déjà archivé est conservé ; relancez pour continuer.`; dlg.querySelectorAll('button,input').forEach(b=>b.disabled=false); }
    };
    dlg.showModal();
  });
}
// ---------- v3.8.0 — E : un seul indicateur d'activité (bas à droite) ----------
// Les messages d'information et de réussite passent dans l'indicateur (journal au clic) ; seuls les avertissements et les
// erreurs restent affichés en message. L'avancement de l'analyse (import massif) est affiché au même endroit.
const activity={log:[],flash:null,timer:null};
function initActivityDock(){
  const pill=$('#activityPill'); if(!pill) return;
  pill.onclick=()=>{ const log=$('#activityLog'); log.hidden=!log.hidden; if(!log.hidden) renderActivityLog(); };
  document.addEventListener('click',e=>{ const log=$('#activityLog'); if(log&&!log.hidden&&!e.target.closest('#activityDock')) log.hidden=true; });
  activityRender();
}
function activityRender(){
  const pill=$('#activityPill'); if(!pill) return; let txt='', cls='';
  if(activity.flash){ txt=activity.flash.msg; cls=activity.flash.type; }
  else if(arSyncing){ txt='Enregistrement sur l’ordinateur…'; cls='busy'; }
  else { const n=arPending().length; if(n){ txt=`${n} opération(s) à enregistrer sur l’ordinateur`; cls='due'; } }
  pill.hidden=!txt&&!activity.log.length; pill.className=`activity-pill ${cls}`;
  pill.innerHTML=`<span class="act-dot" aria-hidden="true"></span><span class="act-txt">${escapeHtml(txt||'Activité')}</span>`;
  const log=$('#activityLog'); if(log&&!log.hidden) renderActivityLog();
}
function renderActivityLog(){
  const log=$('#activityLog'); if(!log) return; const due=arPending().length;
  const t=d=>new Date(d).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
  log.innerHTML=`<div class="act-head"><b>Activité</b>${due?`<button type="button" class="btn light" data-act-save>Enregistrer ${due} opération(s)</button>`:''}</div>${activity.log.length?`<ul>${activity.log.map(e=>`<li class="${e.type}"><time>${t(e.at)}</time>${escapeHtml(e.msg)}</li>`).join('')}</ul>`:'<p class="act-empty">Rien pour le moment.</p>'}`;
  log.querySelector('[data-act-save]')?.addEventListener('click',async e=>{ e.target.disabled=true; try{ await arSync({ask:true}); }catch(err){ toast(`Enregistrement impossible : ${err?.message||err}`,'error'); } renderActivityLog(); });
}
// ---------- v3.8.0 — A : barre de commande (contrat, nom, maître d'ouvrage, ou liste collée) ----------
function cmdParse(raw){ const parts=String(raw||'').split(/[\r\n\t,;]+/).map(x=>x.trim()).filter(Boolean); return {parts,list:parts.length>1,nums:parts.filter(x=>/^\d{3,10}$/.test(x)),text:String(raw||'').trim()}; }
function cmdResolve(raw){
  const q=cmdParse(raw); if(!q.parts.length) return null;
  const fold=x=>String(x||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
  const live=state.projects.filter(p=>!projectIsEmpty(p)), loaded=new Set(live.flatMap(p=>[p.id,p.archive?.key].filter(Boolean))), idx=Object.values(arLocal()).filter(e=>!loaded.has(e.id));
  const pk=p=>contractKey(projectIdentity(p).contract||p.importContract||p.contractNumber);
  if(q.list||(q.nums.length===1&&q.parts.length===1)){
    const chrome=[], arch=[], todo=[], seen=new Set();
    for(const n of q.nums){ const k=contractKey(n); if(seen.has(k)) continue; seen.add(k);
      const p=live.find(p=>pk(p)===k); if(p){ chrome.push(p); continue; }
      const e=idx.find(e=>contractKey(e.contract)===k||(e.importContract&&contractKey(e.importContract)===k)); if(e){ arch.push(e); continue; }
      todo.push(n); }
    return {list:true,count:seen.size,chrome,arch,todo,query:q.nums.join(', ')};
  }
  const t=fold(q.text), blob=p=>{ const id=projectIdentity(p); return fold([id.contract,id.name,projectTitle(p),id.code,id.owner].join(' ')); };
  return {list:false,count:0,chrome:live.filter(p=>blob(p).includes(t)),arch:arFind(q.text),todo:[],query:q.text};
}
function initCommandBar(){
  const inp=$('#cmdInput'), panel=$('#cmdPanel'); if(!inp||!panel) return; let timer=null, res=null;
  const close=()=>{ panel.hidden=true; };
  const row=(lbl,sub,act,id,btn)=>`<div class="cmd-row"><button type="button" class="cmd-main" data-cmd="${act}" data-id="${escapeHtml(id)}"><b>${escapeHtml(lbl||'—')}</b><span>${escapeHtml(sub||'')}</span></button>${btn||''}</div>`;
  const draw=()=>{ res=cmdResolve(inp.value); if(!res){ close(); return; }
    const {chrome,arch,todo}=res, id=p=>projectIdentity(p);
    let h=res.list?`<p class="cmd-sum"><b>${res.count}</b> contrat(s) : <b>${chrome.length}</b> dans Chrome · <b>${arch.length}</b> sur l’ordinateur · <b>${todo.length}</b> jamais analysé(s)</p>`:'';
    if(chrome.length) h+=`<section><h4>Dans Chrome <small>${chrome.length}</small>${chrome.length>1?'<button type="button" class="btn light" data-cmd="show">Afficher dans la liste</button>':''}</h4>${chrome.slice(0,8).map(p=>row(id(p).contract||projectTitle(p),[id(p).name||projectTitle(p),id(p).owner].filter(Boolean).join(' · '),'open',p.id)).join('')}${chrome.length>8?`<small class="cmd-more">${chrome.length-8} autre(s) : « Afficher dans la liste »</small>`:''}</section>`;
    if(arch.length) h+=`<section><h4>Sur l’ordinateur (archives) <small>${arch.length}</small>${arch.length>1?`<button type="button" class="btn light" data-cmd="reopenAll">Rouvrir ${Math.min(arch.length,100)}</button>`:''}</h4>${arch.slice(0,8).map(e=>row(e.contract,[e.name,e.owner].filter(Boolean).join(' · '),'reopen',e.id,`<button type="button" class="btn light" data-cmd="reopen" data-id="${escapeHtml(e.id)}">Rouvrir</button>`)).join('')}${arch.length>8?`<small class="cmd-more">${arch.length-8} autre(s)</small>`:''}</section>`;
    if(todo.length) h+=`<section><h4>Jamais analysés <small>${todo.length}</small><button type="button" class="btn primary" data-cmd="analyse">Analyser…</button></h4><p class="cmd-chips">${todo.slice(0,40).map(n=>`<span>${escapeHtml(n)}</span>`).join('')}${todo.length>40?` … +${todo.length-40}`:''}</p></section>`;
    if(!chrome.length&&!arch.length&&!todo.length) h+=`<p class="cmd-empty">Aucune opération ne correspond, ni dans Chrome ni sur l’ordinateur.</p>`;
    panel.innerHTML=h; panel.hidden=false; };
  inp.addEventListener('input',()=>{ clearTimeout(timer); timer=setTimeout(draw,120); });
  inp.addEventListener('focus',()=>{ if(inp.value.trim()) draw(); });
  inp.addEventListener('paste',e=>{ const t=e.clipboardData?.getData('text')||''; const parts=t.split(/[\r\n\t,;]+/).map(v=>v.trim()).filter(Boolean); if(parts.length<2) return; e.preventDefault(); inp.value=parts.join(', '); draw(); });
  inp.addEventListener('keydown',e=>{ if(e.key==='Escape'){ if(inp.value){ inp.value=''; close(); } else inp.blur(); return; }
    if(e.key==='Enter'&&res){ e.preventDefault(); const one=res.chrome.length+res.arch.length===1&&!res.todo.length;
      if(one&&res.chrome.length) act('open',res.chrome[0].id); else if(one) act('reopen',res.arch[0].id); else if(res.chrome.length) act('show'); } });
  document.addEventListener('keydown',e=>{ if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){ e.preventDefault(); inp.focus(); inp.select(); } });
  document.addEventListener('click',e=>{ if(!e.target.closest('.cmdbar')) close(); });
  const act=async(a,id)=>{
    if(a==='open'){ close(); setHomeMode(false); activateProject(id); }
    else if(a==='show'){ close(); state.homeQuery=res.list?res.chrome.map(p=>projectIdentity(p).contract).filter(Boolean).join(', '):res.query; state.activeSessionTab=''; setHomeMode(true); renderAll(); }
    else if(a==='reopen'||a==='reopenAll'){ close(); await reopenArchived(a==='reopen'?[id]:res.arch.slice(0,100).map(e=>e.id)); if(a==='reopen'){ const p=state.projects.find(p=>p.archive?.key===id); if(p&&res.chrome.length+res.arch.length===1){ setHomeMode(false); activateProject(p.id); } } else { state.homeQuery=res.query; setHomeMode(true); renderAll(); } }
    else if(a==='analyse'){ close(); ss.pendingPaste=res.todo.join('\n'); ss.tab='new'; await openSourcesView(); const ta=$('#sourcesDialog [data-ss-paste]'); if(ta&&ss.pendingPaste){ ta.value=ss.pendingPaste; ss.pendingPaste=''; ssPasteInfo(); } }
  };
  panel.addEventListener('click',e=>{ const b=e.target.closest('[data-cmd]'); if(!b) return; act(b.dataset.cmd,b.dataset.id); });
}
// ---------- v3.8.0 — C / D / F : liste de travail, état de chaque opération, export de la liste affichée ----------
// D — état : analyse en cours, enregistrée sur l'ordinateur, modifiée (à enregistrer), dans Chrome seulement.
function opState(p){
  if(analysisControl.running&&(p.docs||[]).some(d=>['reading','pending','queued'].includes(d.status))) return ['busy','Analyse en cours'];
  if(!p.archive?.file) return ['local','Dans Chrome seulement'];
  return arUpToDate(p)?['saved','Enregistrée sur l’ordinateur']:['due','Modifiée — à enregistrer'];
}
const opHasRsee=p=>(p.docs||[]).some(d=>/RSEE/i.test(String(d.type||''))||/RSEE/i.test(String(d.specializedLabel||'')));
const LIST_COLS=[['contract','Contrat'],['name','Opération'],['owner','Maître d’ouvrage'],['state','État'],['pct','Complété'],['docs','Docs'],['rsee','RSEE'],['opened','Ouverte le']];
function listRowData(x){ const {p,id,pct,st}=x, s=opState(p); return {contract:id.contract||'',name:id.name||projectTitle(p),code:id.code||'',owner:id.owner||'',state:s[1],stateKey:s[0],pct,docs:st.docs,rsee:opHasRsee(p)?'oui':'',opened:p.lastOpenedAt||0,tab:state.sessionTabs.find(t=>t.id===p.sessionTab)?.name||''}; }
function listSort(rows){ const {k='',dir=1}=state.listSort||{}; if(!k) return rows;
  return [...rows].sort((a,b)=>{ const x=a.d[k], y=b.d[k]; return (typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'fr',{numeric:true}))*dir; }); }
function listHtml(xs){
  const rows=listSort(xs.map(x=>({x,d:listRowData(x)}))), MAX=500, f=state.listFilter||'';
  const shown=f?rows.filter(r=>r.d.stateKey===f||(f==='rsee'&&r.d.rsee)):rows;
  const cnt=k=>rows.filter(r=>r.d.stateKey===k).length, chip=(k,l,n)=>`<button type="button" class="list-chip${f===k?' on':''}" data-list-filter="${k}">${l}${n!=null?` <small>${n}</small>`:''}</button>`;
  const sk=state.listSort||{}, th=(k,l)=>`<th><button type="button" data-list-sort="${k}">${l}${sk.k===k?(sk.dir>0?' ▲':' ▼'):''}</button></th>`;
  const allOn=shown.length&&shown.every(r=>state.tileSelected.has(r.x.p.id));
  return {ids:shown.map(r=>r.x.p.id),rows:shown,html:`<div class="list-tools">${chip('','Toutes',rows.length)}${chip('due','À enregistrer',cnt('due'))}${chip('local','Dans Chrome seulement',cnt('local'))}${chip('saved','Enregistrées',cnt('saved'))}${chip('busy','Analyse en cours',cnt('busy'))}${chip('rsee','Avec RSEE',rows.filter(r=>r.d.rsee).length)}<span></span><button type="button" class="btn light" data-list-export title="Excel de la liste telle qu’affichée (filtre, recherche, tri)">⇩ Exporter ce que je vois</button></div>
  <div class="list-wrap"><table class="op-list"><thead><tr><th class="ck"><input type="checkbox" data-list-all${allOn?' checked':''} aria-label="Tout sélectionner"></th>${LIST_COLS.map(([k,l])=>th(k,l)).join('')}</tr></thead><tbody>${shown.slice(0,MAX).map(({x,d})=>`<tr class="${x.p.id===state.activeProjectId?'current':''}${state.tileSelected.has(x.p.id)?' selected':''}" data-list-row="${x.p.id}"><td class="ck"><input type="checkbox" data-tile-check="${x.p.id}"${state.tileSelected.has(x.p.id)?' checked':''} aria-label="Sélectionner ${escapeHtml(d.contract||d.name)}"></td><td class="c">${escapeHtml(d.contract||'—')}${x.p.favorite?' <span class="fav">★</span>':''}</td><td>${escapeHtml(d.name)}${d.code?`<small>${escapeHtml(d.code)}</small>`:''}</td><td>${escapeHtml(d.owner)}</td><td><span class="st-pill ${d.stateKey}">${escapeHtml(d.state)}</span></td><td class="n"><span class="pct-bar"><i style="width:${d.pct}%"></i></span>${d.pct} %</td><td class="n">${d.docs}</td><td>${d.rsee?'<span class="st-pill saved">RSEE</span>':''}</td><td class="n">${d.opened?new Date(d.opened).toLocaleDateString('fr-FR'):''}</td></tr>`).join('')}</tbody></table>${shown.length>MAX?`<p class="op-select-hint">${shown.length-MAX} autre(s) : précisez la recherche ou le filtre.</p>`:''}${!shown.length?'<p class="op-select-hint">Aucune opération pour ce filtre.</p>':''}</div>`};
}
function exportListXlsx(rows){
  if(!globalThis.XLSX){ toast('Export Excel indisponible : bibliothèque non chargée.','error'); return; }
  const H=['Contrat','Opération','Code opération','Maître d’ouvrage','Onglet','État','Complété (%)','Documents','RSEE trouvé','Ouverte le'];
  const aoa=[H,...rows.map(({d})=>[d.contract,d.name,d.code,d.owner,d.tab,d.state,d.pct,d.docs,d.rsee,d.opened?new Date(d.opened).toLocaleDateString('fr-FR'):''])];
  const wb=XLSX.utils.book_new(), ws=XLSX.utils.aoa_to_sheet(aoa); ws['!cols']=[14,40,16,30,16,24,12,10,10,12].map(w=>({wch:w}));
  XLSX.utils.book_append_sheet(wb,ws,'Opérations'); XLSX.writeFile(wb,`ExtracTerre_liste_${new Date().toISOString().slice(0,10)}.xlsx`);
  toast(`Liste exportée : ${rows.length} opération(s).`,'success');
}
function renameProject(id){ const p=state.projects.find(x=>x.id===id); if(!p)return; const current=projectTitle(p); const raw=prompt('Renommer le projet',current); if(raw===null)return; const name=raw.trim(); if(!name){ toast('Le nom du projet ne peut pas être vide.','warn'); return; } p.customTitle=name; renderSummary(); toast(`Projet renommé : ${name}`,'success'); scheduleWorkspaceCheckpoint('renommage projet'); }


// Excel met entre guillemets une cellule qui contient un retour à la ligne : elle est remise sur une ligne pour ne pas couper sa rangée.
const excelTsv=raw=>String(raw||'').replace(/\r/g,'').replace(/(^|[\t\n])"((?:[^"]|"")*)"(?=[\t\n]|$)/g,(m,pre,c)=>/[\t\n]/.test(c)?pre+c.replace(/""/g,'"').replace(/\s*[\t\n]\s*/g,' ').trim():m);
// Tableau d'opérations (colonne contrat ou code interne et au moins deux colonnes) : jamais lu comme un collage libre, même à 2 colonnes.
const looksLikeOperationTable=raw=>{ const p=parseManualClipboard(raw); return p.columns.length>=2&&p.columns.some(c=>['contract_number','internal_code'].includes(c.def?.key))&&p.rows.some(r=>operationKey(r.values)); };
function parseManualClipboard(raw=''){
  const lines=excelTsv(raw).split('\n').filter(line=>line.trim().length);
  if(!lines.length) return {rows:[],columns:[],unrecognized:[],recognized:0};
  const split=line=>line.includes('\t')?line.split('\t'):(line.includes(';')?line.split(';'):[line]);
  let best={index:-1,count:0,cells:[],defs:[]};
  for(let i=0;i<Math.min(lines.length,8);i++){
    const cells=split(lines[i]); const matches=cells.map(c=>matchFieldByHeaderDetailed(c)); const defs=matches.map(m=>m?.def||null); const count=defs.filter(Boolean).length;
    if(count>best.count) best={index:i,count,cells,defs,matches};
  }
  if(best.index<0||best.count===0) return {rows:[],columns:[],unrecognized:best.cells||[],recognized:0};
  const columns=best.cells.map((header,i)=>({header:String(header||'').trim(),def:best.defs[i]||null,index:i,matchMode:best.matches?.[i]?.mode||'',matchScore:best.matches?.[i]?.score||0}));
  const rows=[];
  for(let i=best.index+1;i<lines.length;i++){
    const cells=split(lines[i]); const values={}; let nonEmpty=0;
    for(const col of columns){ if(!col.def) continue; const rawValue=String(cells[col.index]??'').trim(); if(!rawValue) continue; nonEmpty++; let value=rawValue; if(col.def.type==='number'){ const n=parseFrNumber(rawValue); if(n===null) continue; value=n; } if(col.def.key==='window_glazing') value=normalizeGlazingType(value)||value; values[col.def.key]=value; }
    if(nonEmpty&&Object.keys(values).length) rows.push({sourceRow:i+1,values});
  }
  return {rows,columns,unrecognized:columns.filter(c=>!c.def&&c.header).map(c=>c.header),recognized:columns.filter(c=>c.def).length};
}
// v2.3.7 — valeurs extraites des documents retirés de la liste : conservées dans le projet et réinjectées
// dans chaque consolidation (traçabilité intacte, mention « document retiré »).
function retainedOccurrences(project=activeProject()){ return Array.isArray(project.retainedOccurrences)?project.retainedOccurrences:[]; }
function hasRetainedData(project=activeProject()){ return retainedOccurrences(project).length>0; }
function retainRemovedDocument(project,doc){
  if(!doc||!Array.isArray(doc.cachedOccurrences)||!doc.cachedOccurrences.length) return 0;
  const kept=doc.cachedOccurrences.filter(Boolean).map(o=>({...o,docId:o.docId||doc.id,fileName:o.fileName||doc.name,removedDocument:true,provenanceNote:[o.provenanceNote,'Document retiré de la liste : valeur extraite conservée.'].filter(Boolean).join(' ')}));
  project.retainedOccurrences=[...retainedOccurrences(project).filter(o=>o.docId!==doc.id),...kept];
  return kept.length;
}
function manualPasteOccurrences(project=activeProject()){
  const out=[...retainedOccurrences(project),...planOccurrences(project)]; let n=0;
  for(const r of project.freePasteRows||[]) for(const [field,value] of Object.entries(r.values||{})) if(FIELD_MAP[field]) out.push({field,value,building:r.building?canonicalBuilding(r.building):'Bâtiment unique',docId:`free-paste-${project.id}`,fileName:'Collage libre',docType:DOC_TYPES.MANUAL,userValidated:true,manualDefinitive:true,page:'',pinnedBuilding:!!r.building,excerpt:String(r.sources?.[field]||'').slice(0,420),confidence:.995,method:'manual:free-paste',unit:'',origin:'Entrée manuelle — collage libre',provenanceNote:'Donnée collée : prioritaire sur les documents.'});
  for(const row of project.manualPasteRows||[]){
    const building=String(row.values?.building||'Bâtiment unique').trim()||'Bâtiment unique';
    for(const [field,value] of Object.entries(row.values||{})){
      if(field==='building'||value===null||value===undefined||value==='') continue;
      const def=FIELD_MAP[field]; if(!def) continue;
      out.push({field,value,building,docId:`manual-paste-${project.id}`,fileName:'Données manuelles — copier-coller Excel',docType:DOC_TYPES.MANUAL,userValidated:true,manualDefinitive:true,page:row.sourceRow||++n,excerpt:`${def.label} = ${String(value)}`.slice(0,420),confidence:.995,method:'manual:excel-paste',unit:'',origin:'Entrée manuelle — copier-coller Excel',provenanceNote:'Valeur fournie dans l’encart Données manuelles : définitive, prioritaire sur les documents.'});
    }
  }
  return out;
}
function recomputeProject(message='Consolidation recalculée.'){
  const valid=state.docs.filter(d=>d.status==='ready');
  const operation=$('#operationName').value.trim(); activeProject().operationName=operation;
  state.result=analyzeDocuments(valid,state.rules,operation,effectiveBuildingOverrides(),manualPasteOccurrences()); applyDeletedBuildings(activeProject());
  state.result.documentsCount=valid.length; applyManualValues(); refreshEconomic(); state.projectTags=buildProjectTags(valid,state.result,state.manualTags); state.selfTests=runSelfTests(); renderAll(); scheduleWorkspaceCheckpoint('consolidation',80); if(message) toast(message,'success');
}
function openManualDataDialog(){
  const dlg=$('#manualDataDialog'); if(!dlg) return;
  $('#manualDataPaste').value=state.manualPasteRaw||''; freePaste=null; onManualPasteInput(); dlg.showModal();
}
function renderManualPastePreview(parsed){
  const box=$('#manualDataPreview'); if(!box) return;
  if(!parsed.recognized){ box.innerHTML='<div class="empty-small">Collez au minimum une ligne d’en-têtes puis une ligne de données.</div>'; return; }
  const recognized=parsed.columns.filter(c=>c.def).map(c=>({label:c.def.label,mode:c.matchMode||'exact'}));
  const flexible=recognized.filter(x=>x.mode!=='exact').length;
  box.innerHTML=`<div class="manual-preview-stats"><span><b>${parsed.recognized}</b> colonne(s) reconnue(s)</span>${flexible?`<span><b>${flexible}</b> rapprochement(s) souple(s)</span>`:''}<span><b>${parsed.rows.length}</b> ligne(s) de données</span>${parsed.unrecognized.length?`<span class="warn"><b>${parsed.unrecognized.length}</b> en-tête(s) non reconnu(s)</span>`:''}</div><div class="manual-chip-wrap">${recognized.slice(0,28).map(x=>`<span title="${x.mode==='exact'?'Intitulé exact':'Intitulé rapproché automatiquement'}">${escapeHtml(x.label)}${x.mode==='exact'?'':' ≈'}</span>`).join('')}${recognized.length>28?`<span>+${recognized.length-28}</span>`:''}</div>${parsed.unrecognized.length?`<small>Non reconnus (aucun équivalent existant suffisamment fiable) : ${escapeHtml(parsed.unrecognized.join(' · '))}</small>`:''}`;
}
// v2.7.0 — collage libre (« Bâtiment G : / Cep = 37,7 … ») : chaque ligne est rangée dans une colonne ; les valeurs
// appliquées priment sur toutes les données extraites des documents (comme une correction manuelle).
let freePaste=null;
// v2.8.0 — texte reçu du bouton de favoris « → ExtracTerre » (page Salesforce) ou lu par OCR : aperçu du collage libre, sans fichier.
let pendingExternalText=null;
function openExternalText(text,source){
  if(!String(text||'').trim()){ toast(`${source} : aucun texte lu.`,'warn'); return; }
  // v2.12.1 — depuis l'accueil : l'opération dont l'OPE ou le contrat figure dans le texte est ouverte, sinon une nouvelle est créée.
  if(state.homeView){ pendingExternalText=null; const p=projectForText(text);
    if(p) activateProject(p.id); else { const cur=activeProject(); if(projectIsEmpty(cur)){ cur.sessionTab=state.activeSessionTab; setHomeMode(false); syncProjectInput(); renderAll(); } else addNewProject(); }
    toast(p?`${source} reçu : opération ${projectIdentity(p).contract||projectIdentity(p).code||projectTitle(p)} ouverte.`:`${source} reçu : aucune opération ne correspond, nouvelle opération créée.`,'info'); }
  pendingExternalText=null; const dlg=$('#manualDataDialog'), ta=$('#manualDataPaste'); if(!dlg||!ta) return;
  // Fiche Évaluation Salesforce : la zone montre le texte déjà converti (« libellé = valeur » par bâtiment), modifiable.
  freePaste=parseFreePaste(text); ta.value=freePaste.text||text; freePaste.sourceLabel=source; renderFreePastePreview(); if(!dlg.open) dlg.showModal(); refreshMiniWindow();
}
// Les onglets Salesforce ouverts (« 00005424 | Contrat ») ne désignent pas la fiche : ignorés ; l'OPE de la fiche prime sur le contrat.
function projectForText(text){ const t=String(text||'').replace(/^\s*\d{8}\s*\|\s*Contra[ct]t?\s*$/gim,''), ope=(t.match(/\bOPE[\s_-]*(\d{6})\b/i)||[])[1], cs=[...t.matchAll(/\b0{2,}\d{4,6}\b/g)].map(m=>contractKey(m[0]));
  const id=p=>projectIdentity(p);
  return (ope&&state.projects.find(p=>String(id(p).code).toUpperCase().replace(/[\s_]/g,'-')===`OPE-${ope}`))||state.projects.find(p=>id(p).contract&&cs.includes(contractKey(id(p).contract)))||null; }
// v2.12.1 — « Charger depuis Box » : dossier du contrat dans « 1 BEE Contrats » (Box Drive), sous-dossiers d'évaluation
// CCTP / Étude carbone / Étude thermique ; les plus récents sont cochés, l'utilisateur choisit ce qui est chargé.
async function openBoxDialog(changeRoot=false){
  if(!boxSupported()){ toast('Le couplage Box nécessite Chrome ou Edge (accès aux dossiers du poste).','error'); return; }
  let root=changeRoot?null:await boxSavedRoot();
  if(!root||!(await boxEnsureAccess(root))){ toast('Choisissez le dossier « 1 BEE Contrats » (Box › 2 PRODUCTION EVALUATION).','info'); try{ root=await boxPickRoot(); }catch{ return; } }
  let contract=boxContractKey(projectIdentity(activeProject()).contract);
  if(!contract){ contract=boxContractKey(prompt('Numéro de contrat de l’opération :','')||''); if(!contract){ toast('Numéro de contrat manquant : chargement Box annulé.','warn'); return; } }
  setStatus(`Box : recherche du dossier ${contract}…`);
  let op, list;
  try{ op=await boxFindOperation(root,contract); if(!op){ setStatus('Prêt'); toast(`Aucun dossier pour le contrat ${contract} dans « ${root.name} » (ni dans l’archive).`,'warn'); return; }
    if(op.cancelled){ setStatus('Prêt'); toast(`Le seul dossier du contrat ${contract} est annulé : « ${op.name} ».`,'warn'); return; }
    if(op.others?.length) toast(`Plusieurs dossiers pour le contrat ${contract} : « ${op.name} » est utilisé (aussi : ${op.others.join(', ')}).`,'info');
    setStatus(`Box : lecture de ${op.name}…`); list=await boxListEvaluation(op); if(!activeProject().boxFolder) activeProject().boxFolder=op.name; }
  catch(err){ setStatus('Prêt'); toast(`Box illisible : ${err?.message||err}`,'error'); return; }
  setStatus('Prêt');
  if(!list.evaluation){ toast(`« ${op.name} » n’a pas de dossier Évaluation.`,'warn'); return; }
  if(!list.items.length){ toast(`Aucun document dans CCTP, Étude carbone ou Étude thermique de « ${op.name} ».`,'warn'); return; }
  const loaded=new Set((state.docs||[]).map(d=>`${d.name}|${d.size}`)); const items=list.items.map(it=>loaded.has(`${it.name}|${it.size}`)?{...it,checked:false,loaded:true}:it);
  const dlg=$('#boxDialog'), box=$('#boxList'), btn=$('#boxLoad');
  $('#boxInfo').textContent=`${op.name} › ${list.evaluation} — les documents les plus récents de chaque dossier sont cochés.`;
  const day=t=>t?new Date(t).toLocaleDateString('fr-FR'):'—';
  box.innerHTML=BOX_KINDS.map(([k,label])=>{ const xs=items.map((it,i)=>({it,i})).filter(x=>x.it.kind===k); if(!xs.length) return `<section><h4>${escapeHtml(label)}</h4><p class="box-empty">Aucun document.</p></section>`;
    return `<section><h4>${escapeHtml(label)} <small>${xs.length} document(s)</small></h4>${xs.map(({it,i})=>`<label class="box-row${it.loaded?' loaded':''}"><input type="checkbox" data-box-i="${i}" ${it.checked?'checked':''} ${it.loaded?'disabled':''}><span class="box-name">${escapeHtml(it.name)}<small>${escapeHtml(it.path.split('/').slice(2,-1).join(' › '))}</small></span><span class="box-date">${it.loaded?'déjà chargé':day(it.lastModified)}</span><span class="box-size">${formatBytes(it.size)}</span></label>`).join('')}</section>`; }).join('');
  const count=()=>{ const n=box.querySelectorAll('[data-box-i]:checked').length; btn.textContent=`Charger la sélection (${n})`; btn.disabled=!n; };
  box.onchange=count; count();
  $('#boxAll').onclick=()=>{ box.querySelectorAll('[data-box-i]:not(:disabled)').forEach(c=>c.checked=true); count(); };
  $('#boxNone').onclick=()=>{ box.querySelectorAll('[data-box-i]').forEach(c=>c.checked=false); count(); };
  $('#boxRoot').onclick=()=>{ dlg.close(); openBoxDialog(true); };
  $('#boxClose').onclick=()=>dlg.close();
  btn.onclick=()=>{ const files=[...box.querySelectorAll('[data-box-i]:checked')].map(c=>{ const it=items[Number(c.dataset.boxI)]; const f=attachRelativePath(it.file,`${op.name}/${it.path}`); try{ f._boxKind=it.kind; }catch{} return f; });
    dlg.close(); if(files.length){ addFiles(files); toast(`${files.length} document(s) chargé(s) depuis Box (${op.name}).`,'success'); } };
  dlg.showModal();
}
function receiveBookmarkletText(){
  const h=location.hash; if(!h.startsWith('#sf=')) return; let t='';
  try{ t=decodeURIComponent(h.slice(4)); }catch{ toast('Texte Salesforce reçu illisible.','error'); }
  history.replaceState(null,'',location.pathname+location.search); if(t) openExternalText(t,'Salesforce');
}
// v2.8.1 — le favori ouvre un petit relais (même site qu'ExtracTerre) qui transmet le texte à l'onglet ExtracTerre déjà ouvert.
function bookmarkletHref(){ const relay=location.origin+location.pathname.replace(/[^/]*$/,'')+'relay.html'; return `javascript:(()=>{const s=String(getSelection()).trim();const t=(s||document.body.innerText).slice(0,150000);window.open('${relay}#sf='+encodeURIComponent(t),'extracterre_relay','popup,width=440,height=700');})()`; }
let importTitle='';
function listenImportRelay(){
  if(typeof BroadcastChannel!=='function') return; const bc=new BroadcastChannel('extracterre-import'); relayBc=bc;
  bc.onmessage=e=>{ const m=e.data;
    if(m?.type==='action'&&m.id&&m.id===relayImportId){ miniCheckAction(String(m.kind||''),String(m.ref||''),String(m.value||'')); return; }
    if(m?.type!=='import'||!m.text) return; bc.postMessage({type:'ack',id:m.id,check:true}); relayImportId=String(m.id||''); relaySig=''; relayOutcome='';
    if(!importTitle){ importTitle=document.title; document.title=`● ${m.source||'Salesforce'} reçu — ${importTitle}`; document.addEventListener('visibilitychange',function back(){ if(document.visibilityState==='visible'){ document.title=importTitle; importTitle=''; document.removeEventListener('visibilitychange',back); } }); }
    openExternalText(m.text,m.source||'Salesforce'); };
}
// Image → canvas agrandi en niveaux de gris : Tesseract lit mieux un texte d'écran grossi.
async function ocrCanvas(image){
  const src=image instanceof HTMLCanvasElement?image:await createImageBitmap(image); const k=Math.min(3,Math.max(1,2400/Math.max(1,src.width)));
  const c=document.createElement('canvas'); c.width=Math.round(src.width*k); c.height=Math.round(src.height*k); const g=c.getContext('2d'); g.filter='grayscale(1) contrast(1.25)'; g.imageSmoothingQuality='high'; g.drawImage(src,0,0,c.width,c.height); return c;
}
async function ocrToFreePaste(image,source='Capture d’écran (OCR)'){
  if(!globalThis.Tesseract?.createWorker){ toast('Le moteur OCR n’est pas chargé (connexion internet requise).','error'); return; }
  const btn=$('#captureOcrBtn'); if(btn) btn.disabled=true; toast('Lecture OCR de la zone…','info'); let worker;
  try{ const c=await ocrCanvas(image); worker=await globalThis.Tesseract.createWorker('fra+eng',1); const {data}=await worker.recognize(c); openExternalText(String(data?.text||'').trim(),source); }
  catch(err){ toast(`OCR impossible : ${err?.message||err}`,'error'); }
  finally{ try{ await worker?.terminate(); }catch{} if(btn) btn.disabled=false; }
}
// Choix de la zone à lire sur l'image capturée (rectangle tracé à la souris) → canvas recadré, ou null si annulé.
function pickOcrZone(canvas){ return new Promise(resolve=>{
  const dlg=document.createElement('dialog'); dlg.className='ocr-zone-dialog';
  dlg.innerHTML=`<div class="ocr-zone-head"><div><b>Tracez la zone à lire</b><span>Encadrez les champs utiles, idéalement une seule colonne de libellés et valeurs.</span></div><div><button type="button" class="btn light" data-z="cancel">Annuler</button><button type="button" class="btn light" data-z="all">Toute l’image</button><button type="button" class="btn primary" data-z="ok" disabled>Lire la zone</button></div></div><div class="ocr-zone-wrap"><div class="ocr-zone-rect" hidden></div></div>`;
  const wrap=dlg.querySelector('.ocr-zone-wrap'), rectEl=dlg.querySelector('.ocr-zone-rect'), ok=dlg.querySelector('[data-z="ok"]'); canvas.className='ocr-zone-img'; wrap.prepend(canvas);
  let a=null, r=null; const pt=e=>{ const b=canvas.getBoundingClientRect(); return {x:Math.max(0,Math.min(b.width,e.clientX-b.left)),y:Math.max(0,Math.min(b.height,e.clientY-b.top))}; };
  const draw=()=>{ rectEl.hidden=!r; if(r) Object.assign(rectEl.style,{left:`${canvas.offsetLeft+r.x}px`,top:`${canvas.offsetTop+r.y}px`,width:`${r.w}px`,height:`${r.h}px`}); ok.disabled=!(r&&r.w>8&&r.h>8); };
  canvas.onpointerdown=e=>{ e.preventDefault(); canvas.setPointerCapture(e.pointerId); a=pt(e); r={x:a.x,y:a.y,w:0,h:0}; draw(); };
  canvas.onpointermove=e=>{ if(!a) return; const p=pt(e); r={x:Math.min(a.x,p.x),y:Math.min(a.y,p.y),w:Math.abs(p.x-a.x),h:Math.abs(p.y-a.y)}; draw(); };
  canvas.onpointerup=()=>{ a=null; };
  const finish=v=>{ dlg.close(); dlg.remove(); resolve(v); };
  dlg.addEventListener('cancel',e=>{ e.preventDefault(); finish(null); });
  dlg.querySelector('[data-z="cancel"]').onclick=()=>finish(null);
  dlg.querySelector('[data-z="all"]').onclick=()=>finish(canvas);
  ok.onclick=()=>{ const k=canvas.width/canvas.getBoundingClientRect().width, c=document.createElement('canvas'); c.width=Math.round(r.w*k); c.height=Math.round(r.h*k); c.getContext('2d').drawImage(canvas,r.x*k,r.y*k,c.width,c.height,0,0,c.width,c.height); finish(c); };
  document.body.append(dlg); dlg.showModal();
}); }
// L'image reste en mémoire : jamais enregistrée sur l'ordinateur. Le sélecteur de Chrome s'ouvre sur les onglets.
async function captureTabOcr(){
  if(!navigator.mediaDevices?.getDisplayMedia){ toast('Capture d’écran non disponible dans ce navigateur.','error'); return; }
  let stream; try{ stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:false,selfBrowserSurface:'exclude',surfaceSwitching:'include',preferCurrentTab:false}); }catch{ return; }
  const c=document.createElement('canvas');
  try{ const v=document.createElement('video'); v.muted=true; v.srcObject=stream; await v.play(); await new Promise(r=>setTimeout(r,400)); c.width=v.videoWidth; c.height=v.videoHeight; c.getContext('2d').drawImage(v,0,0); }
  finally{ stream.getTracks().forEach(t=>t.stop()); }
  if(!c.width) return; const zone=await pickOcrZone(c); if(zone) await ocrToFreePaste(zone);
}
function onManualPasteInput(){ const raw=$('#manualDataPaste')?.value||'', keep=freePaste?.sourceLabel; if(raw.trim()&&(keep||looksLikeFreeText(excelTsv(raw))&&!looksLikeOperationTable(raw))){ freePaste=parseFreePaste(raw); if(keep) freePaste.sourceLabel=keep; renderFreePastePreview(); } else { freePaste=null; renderManualPastePreview(parseManualClipboard(raw)); } }
function freeFieldSelect(cur,attrs){ return `<select ${attrs}><option value="">— ignorer</option>${FIELD_DEFS.filter(f=>f.key!=='building').map(f=>`<option value="${f.key}" ${f.key===cur?'selected':''}>${escapeHtml(f.label)}</option>`).join('')}</select>`; }
function renderFreePastePreview(){
  const box=$('#manualDataPreview'); if(!box||!freePaste) return; const fp=freePaste;
  const rows=fp.buildings.flatMap((b,bi)=>b.items.map((it,ii)=>({b,bi,it,ii}))); const n=rows.filter(r=>r.it.field).length;
  box.innerHTML=`<div class="manual-preview-stats"><span><b>Collage libre</b></span><span><b>${fp.buildings.filter(b=>b.items.length&&b.name!=='*').length||1}</b> bâtiment(s)</span>${fp.buildings.some(b=>b.name==='*')?`<span><b>${fp.buildings.find(b=>b.name==='*').items.length}</b> valeur(s) pour toute l’opération</span>`:''}<span><b>${n}</b> valeur(s) rangée(s)</span>${fp.unmatched.length?`<span class="warn"><b>${fp.unmatched.length}</b> ligne(s) non reconnue(s)</span>`:''}</div>
  ${fp.salesforce?`<p class="manual-free-note">Fiche Évaluation Salesforce convertie : une section par bâtiment de « Performance thermique », enveloppe et systèmes pour toute l’opération (sous-sections « Notes » ignorées).</p>`:''}${fp.notes?.length?`<ul class="manual-free-warn">${fp.notes.map(n=>`<li>⚠ ${escapeHtml(n)}</li>`).join('')}</ul>`:''}
  <p class="manual-free-note">Ces valeurs <b>priment sur les documents</b>. Vérifiez la colonne de chaque ligne ; « — ignorer » écarte une ligne.${rows.some(r=>r.it.dhZone)?' DH : DH ZT et DH ZNT gardent chacun la zone la plus défavorable de leur type, les types de zones sont notés.':''}</p>
  <div class="table-scroll"><table class="free-paste-table"><thead><tr><th>Bâtiment</th><th>Ligne collée</th><th>Colonne ExtracTerre</th><th>Valeur</th></tr></thead><tbody>
  ${rows.map(({b,bi,it,ii})=>`<tr class="${it.ai?'ai':''}"><td>${b.name==='*'?`<i>Toute l’opération</i><small> → tous les bâtiments${state.result?.rows?.length?` (${state.result.rows.length})`:''}</small>`:escapeHtml(b.name||'—')}</td><td>${escapeHtml(it.line)}</td><td>${freeFieldSelect(it.field,`data-fp-b="${bi}" data-fp-i="${ii}"`)}${it.ai?' <small>✨ IA</small>':''}</td><td><b>${escapeHtml(formatValue(it.value))}</b></td></tr>`).join('')}
  ${fp.unmatched.map((u,ui)=>`<tr class="unmatched"><td>${escapeHtml(u.building||'—')}</td><td>${escapeHtml(u.line)}</td><td>${freeFieldSelect('',`data-fp-u="${ui}"`)}</td><td><small>non reconnue</small></td></tr>`).join('')}
  </tbody></table></div>${freePasteTargetsHtml(fp)}${fp.unmatched.length?`<button type="button" class="btn secondary" id="freePasteAi">✨ Ranger les ${fp.unmatched.length} ligne(s) non reconnue(s) avec l’IA</button><small class="llm-hint"> Seules les lignes collées sont envoyées (Ollama en local si activé dans 🤖 IA) ; la valeur reste celle de la ligne.</small>`:''}`;
  box.querySelectorAll('[data-fp-b]').forEach(sel=>sel.onchange=()=>{ const it=fp.buildings[Number(sel.dataset.fpB)].items[Number(sel.dataset.fpI)]; it.field=sel.value||null; it.dhZone=null; if(it.field){ const tmp={buildings:[],unmatched:[{building:'_',line:it.line,label:it.label,raw:it.raw}]}; applyFreePasteAi(tmp,{lines:[{n:1,field:it.field,value:it.raw}]}); const v=tmp.buildings[0]?.items[0]?.value; if(v===undefined){ toast('Aucune valeur exploitable dans cette ligne pour cette colonne.','warn'); it.field=null; } else it.value=v; } renderFreePastePreview(); });
  box.querySelectorAll('[data-fp-u]').forEach(sel=>sel.onchange=()=>{ if(!sel.value) return; const u=fp.unmatched[Number(sel.dataset.fpU)]; const tmp={buildings:fp.buildings,unmatched:[u]}; if(!applyFreePasteAi(tmp,{lines:[{n:1,field:sel.value,value:u.raw||u.line}]})) toast('Aucune valeur exploitable dans cette ligne pour cette colonne.','warn'); else { fp.unmatched=fp.unmatched.filter(x=>x!==u); const last=fp.buildings.find(x=>x.name===u.building)?.items.slice(-1)[0]; if(last) last.ai=false; } renderFreePastePreview(); });
  box.querySelectorAll('[data-fp-target]').forEach(sel=>sel.onchange=()=>{ fp.targets=fp.targets||{}; fp.targets[sel.dataset.fpTarget]=sel.value; });
  $('#freePasteAi')?.addEventListener('click',async e=>{ const btn=e.currentTarget; btn.disabled=true; btn.textContent='IA en cours…';
    try{ const pr=freePastePrompt(fp.unmatched); const added=applyFreePasteAi(fp,parseLlmObject(await llmComplete({system:pr.system,user:pr.user,maxTokens:1500},{invokeFunction:invokeLlmCloudFunction}))); toast(added?`${added} ligne(s) rangée(s) par l’IA : vérifiez les colonnes.`:'L’IA n’a trouvé aucune colonne adaptée.',added?'success':'warn'); learn('free_paste_ai',{lines:pr.user.split('\n').length,added},activeProject()); }
    catch(err){ toast(`IA indisponible : ${err?.message||err}`,'error'); }
    renderFreePastePreview(); });
  refreshMiniWindow();
}
// Bâtiment de l'analyse qui reçoit chaque section collée : correspondance automatique, modifiable dans l'aperçu.
function freePasteAutoTarget(name){ const rows=state.result?.rows||[]; const aliases=state.result?.buildingAliases||[]; if(!name) return rows.length===1?rows[0].building:'Bâtiment unique'; const c=canonicalBuilding(name);
  return aliases.find(a=>a.source===name||a.source===c)?.target||rows.find(r=>r.building===name||r.building===c||normLower(r.building)===normLower(c))?.building||''; }
function freePasteTargetsHtml(fp){
  const named=fp.buildings.filter(b=>b.name!=='*'); const rows=(state.result?.rows||[]).map(r=>r.building); if(!named.length&&!rows.length) return '';
  fp.targets=fp.targets||{};
  return `<div class="free-paste-targets"><strong>Bâtiments de l’analyse</strong>${(named.length?named:[{name:''}]).map(b=>{ const auto=fp.targets[b.name]??freePasteAutoTarget(b.name); fp.targets[b.name]=auto;
    return `<label><span>${escapeHtml(b.name||'Texte sans bâtiment')} →</span><select data-fp-target="${escapeHtml(b.name)}">${rows.map(r=>`<option value="${escapeHtml(r)}" ${r===auto?'selected':''}>${escapeHtml(r)}</option>`).join('')}<option value="" ${auto?'':'selected'}>Nouveau bâtiment « ${escapeHtml(b.name?canonicalBuilding(b.name):'Bâtiment unique')} »</option></select></label>`; }).join('')}</div>`;
}
function applyFreePaste(){
  if(state.homeView){ toast('Texte libre : ouvrez d’abord la tuile de l’opération concernée, puis Compléments → Données manuelles → Coller.','warn'); return; }
  const p=activeProject(); const vals=freePasteValues(freePaste).filter(v=>Object.keys(v.values).length); const srcName=freePaste.sourceLabel?`Collage libre — ${freePaste.sourceLabel}`:'Collage libre';
  // Valeurs « Toute l'opération » (texte descriptif) : reportées sur tous les bâtiments de l'analyse, documents compris.
  const allItems=freePaste.buildings.find(b=>b.name==='*')?.items||[]; let allVals=allItems.length?freePasteValues({buildings:[{name:'',items:allItems}]})[0]:null;
  const ownFields=Object.fromEntries((freePaste.buildings||[]).filter(b=>b.name!=='*').map(b=>[b.name,new Set(b.items.map(i=>i.field).filter(Boolean))]));
  if(!vals.length){ toast('Aucune valeur rangée dans une colonne.','warn'); return; }
  // v2.12.1 — valeurs de la fiche hors bloc de bâtiment (enveloppe, systèmes, identité) : pour chaque bâtiment, sauf valeur propre,
  // au lieu d'un « Bâtiment unique » à part dès qu'il y a plusieurs bâtiments (fiche ou analyse).
  const common=vals.find(v=>!v.building);
  if(common&&(vals.some(v=>v.building)||(state.result?.rows||[]).length>1)){ vals.splice(vals.indexOf(common),1); allVals={values:{...common.values,...allVals?.values},sources:{...common.sources,...allVals?.sources}}; }
  // Lignes conservées (bâtiments créés si besoin) puis appliquées comme corrections manuelles, prioritaires.
  const chosen=freePaste.targets||{}; for(const v of vals){ const t=chosen[v.building]; if(t) v.building=t; }
  if(/salesforce/i.test(freePaste.sourceLabel||'')){ const names=[...new Set(vals.filter(v=>v.building).map(v=>canonicalBuilding(v.building)))]; if(names.length) p.sfBuildings=names; }
  const prev=p.freePasteRows||[]; p.freePasteRows=[...prev.filter(r=>!vals.some(v=>v.building===r.building)),...vals];
  const before=new Set((p.result?.rows||[]).map(r=>r.building));
  // Un bâtiment collé explicitement est recréé même s'il avait été supprimé lors d'un essai précédent.
  const pastedNames=new Set(vals.flatMap(v=>v.building?[v.building,canonicalBuilding(v.building)]:[])); if((p.deletedBuildings||[]).some(b=>pastedNames.has(b))) p.deletedBuildings=p.deletedBuildings.filter(b=>!pastedNames.has(b));
  recomputeProject('');
  const rows=state.result?.rows||[]; const aliases=state.result?.buildingAliases||[];
  const target=name=>{ if(!name) return rows.length===1?rows[0].building:'Bâtiment unique'; const c=canonicalBuilding(name); return aliases.find(a=>a.source===name||a.source===c)?.target||rows.find(r=>r.building===name||r.building===c||normLower(r.building)===normLower(c))?.building||c; };
  let n=0; const ownByTarget={}; for(const v of vals){ const own=ownFields[v.building]; if(own) ownByTarget[target(v.building)]=own; }
  let nAll=0; const allRows=allVals?(state.result?.rows||[]).map(r=>r.building):[];
  // Données manuelles déjà présentes et différentes : validation explicite avant remplacement.
  const conflicts=[], diff=(b,f,val)=>{ const c=manualCurrent(b,f); if(c&&String(c.value)!==String(val)) conflicts.push({key:`${b}|${f}`,text:`${b.replace(/^Bâtiment\s+/,'')} · ${FIELD_MAP[f]?.label||f} : « ${formatValue(c.value)} » → « ${formatValue(val)} »`}); };
  for(const v of vals){ const b=target(v.building); for(const [f,val] of Object.entries(v.values)) diff(b,f,val); }
  for(const b of allRows) for(const [f,val] of Object.entries(allVals.values)) if(!ownByTarget[b]?.has(f)) diff(b,f,val);
  const keepOld=conflicts.length>0&&!confirm(`⚠️ ${conflicts.length} donnée(s) manuelle(s) existante(s) seraient modifiée(s) :\n${conflicts.slice(0,12).map(c=>c.text).join('\n')}${conflicts.length>12?'\n…':''}\n\nOK = remplacer · Annuler = conserver les valeurs manuelles existantes (les autres valeurs collées sont intégrées).`);
  const skip=new Set(keepOld?conflicts.map(c=>c.key):[]);
  for(const v of vals){ const b=target(v.building); for(const [field,value] of Object.entries(v.values)){ const key=`${b}|${field}`; if(skip.has(key)) continue; state.manualValues[key]=value; state.manualSources[key]={docId:'',fileName:srcName,page:'',excerpt:v.sources[field]||'',method:'manual:free-paste',provenanceNote:'Données collées : prioritaires sur les documents'}; n++; } }
  for(const b of allRows) for(const [field,value] of Object.entries(allVals.values)){ if(ownByTarget[b]?.has(field)) continue; const key=`${b}|${field}`; if(skip.has(key)) continue; state.manualValues[key]=value; state.manualSources[key]={docId:'',fileName:`${srcName} — toute l’opération`,page:'',excerpt:allVals.sources[field]||'',method:'manual:free-paste',provenanceNote:'Donnée collée pour toute l’opération : prioritaire sur les documents'}; nAll++; }
  // v2.20.7 — import Salesforce daté (compteur « remplies » de l'accueil).
  if(/salesforce/i.test(freePaste.sourceLabel||'')&&(n||nAll)) p.salesforceImports=[...(p.salesforceImports||[]),{at:Date.now(),values:n+nAll}].slice(-50);
  applyManualValues(); $('#manualDataDialog')?.close(); freePaste=null; renderAll(); scheduleWorkspaceCheckpoint('collage libre',80);
  const nb=new Set([...vals.map(v=>target(v.building)),...allRows]).size;
  const created=(state.result?.rows||[]).map(r=>r.building).filter(b=>!before.has(b)&&b!=='Bâtiment unique');
  // Montrer le résultat : revue du premier bâtiment collé, champs renseignés (« À compléter » masque les champs remplis).
  const first=target(vals.find(v=>v.building)?.building||''); if(first){ reviewState.building=first; reviewState.filter='done'; reviewState.editing=''; activeProject().resultView='review'; state.resultWorkspaceMode='detail'; renderSummary(); setTimeout(()=>$('#workspaceSection')?.scrollIntoView({behavior:'smooth',block:'start'}),50); }
  learn('manual_paste',{mode:'free',buildings:nb,created:created.length,values:n+nAll},p);
  toast(`${n+nAll} valeur(s) appliquée(s) sur ${nb} bâtiment(s)${created.length?` · créé(s) : ${created.map(b=>b.replace(/^Bâtiment\s+/,'')).join(', ')}`:''}${allRows.length?` · « toute l’opération » sur les ${allRows.length} bâtiments`:''} — prioritaires sur les documents.`,'success');
}
function applyManualPaste(){
  if(freePaste){ applyFreePaste(); return; }
  const raw=$('#manualDataPaste')?.value||''; const parsed=parseManualClipboard(raw);
  if(!parsed.recognized||!parsed.rows.length){ toast('Aucune ligne de données exploitable. Vérifiez les en-têtes et collez au moins une ligne de valeurs.','warn'); renderManualPastePreview(parsed); return; }
  if(importOperationRows(parsed.rows,{columns:parsed.columns.map(c=>({header:c.header,key:c.def?.key||null,matchMode:c.matchMode||''})),source:'copier-coller'})){ $('#manualDataDialog')?.close(); return; }
  if((state.manualPasteRows||[]).length&&raw.trim()!==String(state.manualPasteRaw||'').trim()&&!confirm('⚠️ Un tableau de données manuelles est déjà intégré à ce projet.\nLe remplacer par ce nouveau collage ? Les valeurs de l’ancien tableau seront remplacées.\n\nOK = remplacer · Annuler = conserver le tableau actuel.')) return;
  state.manualPasteRaw=raw; state.manualPasteRows=parsed.rows; state.manualPasteColumns=parsed.columns.map(c=>({header:c.header,key:c.def?.key||null,matchMode:c.matchMode||''}));
  // Si le nom de l'opération est fourni manuellement et que le champ Projet actuel est vide, on le reprend comme titre de travail.
  const first=parsed.rows[0]?.values||{}; if(!$('#operationName').value.trim()&&(first.operation_name||first.operation)){ const op=String(first.operation_name||first.operation); $('#operationName').value=op; activeProject().operationName=op; }
  $('#manualDataDialog')?.close();
  learn('manual_paste',{rows:parsed.rows.length,recognizedColumns:parsed.columns.filter(c=>c.def).map(c=>({header:c.header,field:c.def.key,label:c.def.label,matchMode:c.matchMode||'exact',matchScore:c.matchScore||1})),unrecognizedHeaders:parsed.unrecognized||[]},activeProject());
  recomputeProject(`${parsed.rows.length} ligne(s) manuelle(s) intégrée(s) · ${parsed.recognized} colonne(s) reconnue(s).`);
}
function clearManualPaste(){
  state.manualPasteRaw=''; state.manualPasteRows=[]; state.manualPasteColumns=[]; activeProject().freePasteRows=[]; for(const [k,m] of Object.entries(state.manualSources||{})) if(m?.method==='manual:free-paste'){ delete state.manualValues[k]; delete state.manualSources[k]; } freePaste=null; const ta=$('#manualDataPaste'); if(ta) ta.value=''; renderManualPastePreview({rows:[],columns:[],unrecognized:[],recognized:0}); if(state.result) recomputeProject('Données manuelles copiées-collées supprimées.');
}
function uncertainKey(o){ return [o.building,o.field,String(o.value),o.docId,o.page].join('|'); }
function visibleUncertain(){ const rejected=new Set(state.uncertainRejectedKeys||[]); return (state.result?.uncertain||[]).filter(o=>!rejected.has(uncertainKey(o))&&!Object.prototype.hasOwnProperty.call(state.manualValues||{},`${o.building}|${o.field}`)); }
function showUncertainReview(){
  const dlg=$('#uncertainReviewDialog'),list=$('#uncertainReviewList'),apply=$('#uncertainReviewApply'); if(!dlg||!list||!apply) return;
  const candidates=visibleUncertain(), decisions=new Map();
  const groupKey=c=>`${c.building}|${c.field}`;
  const visibleIndexes=()=>candidates.map((c,i)=>({c,i})).filter(({c,i})=>{ const accepted=[...decisions.entries()].find(([j,d])=>d==='accept'&&groupKey(candidates[j])===groupKey(c)); return !accepted||accepted[0]===i; });
  const render=()=>{
    const shown=visibleIndexes();
    list.innerHTML=shown.length?shown.map(({c,i})=>{const d=decisions.get(i)||''; return `<article class="targeted-proposal ${d?`decision-${d}`:''}"><div class="targeted-proposal-main"><div class="targeted-field"><span>${escapeHtml(c.building)}</span><strong>${escapeHtml(FIELD_MAP[c.field]?.label||c.field)}</strong></div><div class="targeted-new-value">${escapeHtml(formatValue(c.value))}</div><div class="targeted-source">${escapeHtml(c.fileName)} · p.${c.page} · ${Math.round(c.confidence*100)} %</div><div class="targeted-excerpt">${escapeHtml(c.excerpt||'')}</div></div><div class="targeted-actions"><button data-u-accept="${i}" class="targeted-accept">✓</button><button data-u-reject="${i}" class="targeted-reject">✕</button></div></article>`;}).join(''):'<div class="empty-small">Aucun candidat entre 65 et 89 % à vérifier.</div>';
    const a=[...decisions.values()].filter(x=>x==='accept').length,r=[...decisions.values()].filter(x=>x==='reject').length; $('#uncertainReviewCount').textContent=`${a} acceptée(s) · ${r} refusée(s) · ${shown.filter(({i})=>!decisions.has(i)).length} à décider`; apply.disabled=a+r===0;
    $$('#uncertainReviewList [data-u-accept]').forEach(b=>b.onclick=()=>{ const i=Number(b.dataset.uAccept),g=groupKey(candidates[i]); for(const [j,d] of [...decisions]) if(j!==i&&d==='accept'&&groupKey(candidates[j])===g) decisions.delete(j); decisions.set(i,'accept'); render(); });
    $$('#uncertainReviewList [data-u-reject]').forEach(b=>b.onclick=()=>{decisions.set(Number(b.dataset.uReject),'reject');render();});
  };
  apply.onclick=()=>{
    let accepted=0;
    for(const [i,d] of decisions){
      const c=candidates[i]; if(!c) continue;
      learn('uncertain_decision',{decision:d,building:c.building,field:c.field,label:FIELD_MAP[c.field]?.label||c.field,value:c.value,confidence:c.confidence,source:{fileName:c.fileName,docType:c.docType||'',page:c.page,method:c.method||'',excerpt:c.excerpt||''}},activeProject());
      if(d==='reject'){ state.uncertainRejectedKeys=[...new Set([...(state.uncertainRejectedKeys||[]),uncertainKey(c)])]; continue; }
      if(d==='accept'){
        const key=`${c.building}|${c.field}`; state.manualValues[key]=c.value;
        state.manualSources[key]={docId:c.docId,fileName:c.fileName,page:c.page,excerpt:c.excerpt,method:'manual:uncertain-candidate-validated',provenanceNote:`Candidat ${Math.round(c.confidence*100)} % explicitement validé par l’utilisateur.`}; accepted++;
      }
    }
    applyManualValues(); dlg.close(); renderSummary(); renderOccurrences(); updateUxMirrors(); scheduleWorkspaceCheckpoint('validation candidats',80); toast(`${accepted} candidat(s) validé(s). Les candidats concurrents du même champ sont maintenant masqués.`,'success');
  };
  $('#uncertainReviewClose').onclick=()=>dlg.close(); render(); dlg.showModal();
}

function getAnalysisProfile(){
  const key=$('#analysisMode')?.value||DEFAULT_ANALYSIS_MODE;
  return ANALYSIS_MODES[key]||ANALYSIS_MODES[DEFAULT_ANALYSIS_MODE];
}

function executionModeFromUi(){
  const value=$('#executionMode')?.value||getExecutionMode();
  return CLOUD_MODES[value]?value:'auto';
}
function syncCloudModeUi(){
  const mode=executionModeFromUi(), cfg=CLOUD_MODES[mode]||CLOUD_MODES.auto;
  const detail=$('#cloudModeDetail'); if(detail) detail.textContent=mode==='auto'?'Calcul hybride automatique':mode==='remote'?'Calcul PDF sur serveur':'Calcul local uniquement';
  const status=$('#cloudExecutionStatus'); if(status) status.textContent=cfg.label;
}
async function refreshCloudUi(showError=false){
  const status=$('#cloudConnectionStatus'),detail=$('#cloudConnectionDetail'),btn=$('#cloudConnectionBtn');
  try{
    const session=await getCloudSession();
    if(status){ status.textContent=!session.configured?'Non configuré':session.connected?'Connecté':'Déconnecté'; status.classList.toggle('cloud-ok',!!session.connected); }
    if(detail){ detail.textContent=session.connected?`${session.user?.email||'Utilisateur Cloud'} · PDF temporaires supprimés après récupération.`:session.error?`Cloud indisponible : ${session.error}`:'Connectez un compte Supabase autorisé pour activer le traitement distant.'; }
    if(btn) btn.textContent=session.connected?'☁ Cloud connecté':'☁ Connexion Cloud';
    const signOut=$('#cloudSignOutBtn'),signIn=$('#cloudSignInBtn'); if(signOut) signOut.hidden=!session.connected; if(signIn) signIn.textContent=session.connected?'Reconnecter':'Se connecter';
    return session;
  }catch(err){
    if(status) status.textContent='Indisponible'; if(detail) detail.textContent=err?.message||String(err); if(showError) toast(`Cloud : ${err?.message||err}`,'warn');
    return {configured:cloudConfigured(),connected:false,user:null,error:err?.message||String(err)};
  }finally{ syncCloudModeUi(); }
}
async function openCloudDialog(){
  const dlg=$('#cloudDialog'); if(!dlg) return;
  const cfg=getCloudConfig(); $('#cloudSupabaseUrl').value=cfg.supabaseUrl||''; $('#cloudSupabaseKey').value=cfg.supabasePublishableKey||''; $('#cloudPassword').value=''; $('#cloudDialogFeedback').textContent='';
  const session=await refreshCloudUi(false); if(session?.user?.email&&!$('#cloudEmail').value) $('#cloudEmail').value=session.user.email;
  dlg.showModal();
}
async function signInCloudFromDialog(){
  const fb=$('#cloudDialogFeedback'); if(fb) fb.textContent='Connexion…';
  try{
    const email=$('#cloudEmail').value.trim(),password=$('#cloudPassword').value;
    if(!email||!password) throw new Error('Renseignez votre e-mail et votre mot de passe Cloud.');
    await cloudSignIn(email,password); $('#cloudPassword').value=''; if(fb){fb.textContent='Connexion Cloud réussie.';fb.className='journal-config-feedback success';} await refreshCloudUi(); toast('Cloud ExtracTerre connecté.','success');
  }catch(err){ if(fb){fb.textContent=err?.message||String(err);fb.className='journal-config-feedback error';} }
}
async function signOutCloudFromDialog(){
  try{ await cloudSignOut(); $('#cloudPassword').value=''; const fb=$('#cloudDialogFeedback'); if(fb){fb.textContent='Session Cloud fermée.';fb.className='journal-config-feedback';} await refreshCloudUi(); toast('Cloud ExtracTerre déconnecté.','info'); }
  catch(err){ toast(`Déconnexion Cloud impossible : ${err?.message||err}`,'error'); }
}
function saveCloudConfigFromDialog(){
  const cfg=saveCloudConfig({supabaseUrl:$('#cloudSupabaseUrl').value,supabasePublishableKey:$('#cloudSupabaseKey').value});
  const fb=$('#cloudDialogFeedback'); if(fb){fb.textContent=cfg.supabaseUrl&&cfg.supabasePublishableKey?'Configuration Cloud enregistrée.':'Configuration Cloud incomplète.';fb.className='journal-config-feedback';} refreshCloudUi();
}
function resetCloudConfigFromDialog(){
  const cfg=resetCloudConfig(); $('#cloudSupabaseUrl').value=cfg.supabaseUrl||''; $('#cloudSupabaseKey').value=cfg.supabasePublishableKey||''; const fb=$('#cloudDialogFeedback'); if(fb){fb.textContent='Configuration Cloud par défaut restaurée.';fb.className='journal-config-feedback';} refreshCloudUi();
}
function formatAnalysisDuration(seconds){
  const s=Math.max(0,Math.round(Number(seconds)||0));
  if(s<45) return `${Math.max(1,s)} s`;
  const minutes=Math.round(s/60);
  if(minutes<60) return `${minutes} min`;
  const hours=Math.floor(minutes/60), mins=minutes%60;
  return mins?`${hours} h ${String(mins).padStart(2,'0')}`:`${hours} h`;
}
function formatEtaClock(timestamp){
  try{return new Date(timestamp).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});}catch{return '—';}
}
function createEtaTracker(totalDocs,progressByDoc,profileKey,ocrMode){
  const startedAt=performance.now();
  const storageKey='extracterre-analysis-history-v1';
  let smoothedTotalSeconds=null,lastUiAt=0;
  try{
    const history=JSON.parse(localStorage.getItem(storageKey)||'{}');
    const historic=Number(history?.[`${profileKey}|${ocrMode}`]);
    if(Number.isFinite(historic)&&historic>0&&totalDocs>0) smoothedTotalSeconds=historic*totalDocs;
  }catch{}
  const snapshot=(force=false)=>{
    const now=performance.now();
    if(!force&&now-lastUiAt<350) return null;
    lastUiAt=now;
    const elapsed=Math.max(.001,(now-startedAt)/1000);
    const work=[...progressByDoc.values()].reduce((a,v)=>a+Math.max(0,Math.min(1,Number(v)||0)),0);
    const fraction=totalDocs?Math.max(0,Math.min(1,work/totalDocs)):1;
    if(elapsed>=4&&work>=0.15){
      const rawTotal=elapsed/Math.max(.001,fraction);
      smoothedTotalSeconds=smoothedTotalSeconds==null?rawTotal:(smoothedTotalSeconds*.72+rawTotal*.28);
    }
    const total=smoothedTotalSeconds;
    const remaining=total==null?null:Math.max(0,total-elapsed);
    return {elapsed,fraction,total,remaining,finishAt:remaining==null?null:Date.now()+remaining*1000,learning:elapsed<4||work<0.15};
  };
  const persist=(completedDocs)=>{
    if(!completedDocs) return;
    const elapsed=Math.max(.001,(performance.now()-startedAt)/1000);
    const observedPerDoc=elapsed/completedDocs;
    try{
      const history=JSON.parse(localStorage.getItem(storageKey)||'{}');
      const key=`${profileKey}|${ocrMode}`,previous=Number(history[key]);
      history[key]=Number.isFinite(previous)&&previous>0?previous*.65+observedPerDoc*.35:observedPerDoc;
      localStorage.setItem(storageKey,JSON.stringify(history));
    }catch{}
  };
  return {startedAt,snapshot,persist};
}
function updateEtaUi(eta,done,total,active,profile){
  const el=$('#analysisEtaDetail');
  if(!el) return;
  if(!total){ el.textContent='Aucun document en attente'; return; }
  if(!eta||eta.total==null){ el.textContent=`Temps estimé : calcul en cours · ${done}/${total} terminé(s) · ${active} actif(s)`; return; }
  const remaining=eta.remaining<=3?'quelques secondes':formatAnalysisDuration(eta.remaining);
  el.textContent=`Temps total estimé ≈ ${formatAnalysisDuration(eta.total)} · restant ≈ ${remaining} · fin vers ${formatEtaClock(eta.finishAt)}`;
  el.title=`Estimation dynamique fondée sur la vitesse réellement observée. Profil ${profile.label} : ${profile.description}.`;
}
async function yieldToBrowser(){
  if(globalThis.scheduler?.yield){ try{ await globalThis.scheduler.yield(); return; }catch{} }
  await new Promise(resolve=>setTimeout(resolve,0));
}

async function refreshProgressiveResults(reason='progression'){
  const valid=state.docs.filter(d=>d.status==='ready'&&Array.isArray(d.cachedOccurrences));
  if(!valid.length) return;
  const operation=$('#operationName')?.value?.trim?.()||activeProject().operationName||'';
  activeProject().operationName=operation;
  state.result=analyzeDocuments(valid,state.rules,operation,effectiveBuildingOverrides(),manualPasteOccurrences());
  applyDeletedBuildings(activeProject());
  state.result.documentsCount=valid.length;
  applyManualValues(); refreshEconomic(); state.projectTags=buildProjectTags(valid,state.result,state.manualTags);
  renderSummary(); renderResultWorkspaceControls(); updateUxMirrors();
  scheduleWorkspaceCheckpoint(`résultats progressifs · ${reason}`,350);
  await yieldToBrowser();
}

async function analyze(onlyIds=null,manualUnlimited=false){
  if(!state.docs.length&&!state.manualPasteRows.length&&!hasRetainedData()){ toast('Ajoutez au moins un document ou collez des données manuelles.','warn'); return; }
  $('#analyzeBtn').disabled=true;
  analysisControl.running=true; analysisControl.paused=false; analysisControl.stopRequested=false; analysisControl.controllers.clear(); resolveAnalysisPause(); syncAnalysisControlUi();
  const previouslyAnalyzed=state.docs.filter(d=>Array.isArray(d.cachedOccurrences)).length;
  const pendingDocs=state.docs.filter(d=>!!d.file&&d.status!=='ready'&&d.status!=='timeout'&&(!onlyIds||onlyIds.includes(d.id)));
  const alreadyReady=state.docs.length-pendingDocs.length;
  const ocrMode=$('#ocrMode')?.value||'auto';
  const executionMode=executionModeFromUi();
  const profile=getAnalysisProfile();
  const documentConcurrency=Math.max(1,Math.min(profile.documents,pendingDocs.length||1));
  let cloudFallbackWarned=false;
  syncCloudModeUi();
  setOcrConcurrencyLimit(profile.ocr);
  const progressByDoc=new Map(pendingDocs.map(d=>[d.id,0]));
  const activeIds=new Set();
  const etaTracker=createEtaTracker(pendingDocs.length,progressByDoc,profile.key,ocrMode);
  let done=0,cursor=0;
  const analysisDetail=$('#analysisModeDetail');
  if(analysisDetail) analysisDetail.textContent=`Mode ${profile.label.toLowerCase()} · ${profile.description}`;
  updateEtaUi(etaTracker.snapshot(true),done,pendingDocs.length,0,profile);

  const updateParallelStatus=(doc=null,meta=null,forceEta=false)=>{
    const work=[...progressByDoc.values()].reduce((a,v)=>a+Math.max(0,Math.min(1,Number(v)||0)),0);
    const totalDocs=Math.max(1,state.docs.length);
    const overall=(alreadyReady+work)/totalDocs;
    const pool=ocrPoolStatus();
    const page=meta?.page?` · p.${meta.page}${meta.totalPages?`/${meta.totalPages}`:''}`:'';
    const stage=meta?.stage==='ocr'?'OCR':meta?.stage==='ocr-wait'?'attente OCR':meta?.stage==='ocr-init'?'initialisation OCR':meta?.stage==='cloud-wait'?'Cloud · attente':meta?.stage==='cloud-create'?'Cloud · préparation':meta?.stage==='cloud-upload'?'Cloud · envoi':meta?.stage==='cloud-queue'||meta?.stage==='cloud-queued'?'Cloud · file GitHub':meta?.stage==='cloud-processing'?'Cloud · PDF/OCR':meta?.stage==='cloud-download'?'Cloud · récupération':meta?.stage==='cloud-done'?'Cloud · terminé':meta?.stage==='classification'?'classification':meta?.stage==='parsing'?'extraction métier':meta?.stage==='checkpoint'?'sauvegarde':'lecture';
    const latest=doc?` · ${doc.name} · ${stage}${page}`:'';
    setStatus(`${done}/${pendingDocs.length} terminés · ${activeIds.size} actifs · OCR ${pool.active}/${pool.max}${pool.waiting?` (+${pool.waiting} en file)`:''}${latest}`,Math.round(Math.max(0,Math.min(1,overall))*62));
    const eta=etaTracker.snapshot(forceEta);
    if(eta) updateEtaUi(eta,done,pendingDocs.length,activeIds.size,profile);
  };

  const processDocument=async d=>{
    activeIds.add(d.id); d.status='reading'; d.error=null; renderFiles(); updateParallelStatus(d,null,true);
    const controller=new AbortController(); analysisControl.controllers.set(d.id,controller);
    const noLimit=manualUnlimited||d.retryUnlimited===true; let timeoutTriggered=false, timeoutId=null;
    const started=performance.now();
    try{
      const remotePlanned=shouldUseCloudForFile(d.file,executionMode,ocrMode);
      d.remotePlanned=remotePlanned;
      d.processingLocation=null;
      d.cloudFallback=null;
      d.remoteAnalysis=null;
      // v2.16.3 — délai d'inactivité : il repart à chaque avancée et reste suspendu pendant l'attente dans la file OCR
      // (un document en file derrière un long OCR n'est plus interrompu sans avoir travaillé).
      let rejectTimeout=null;
      const armTimeout=(ms)=>{ if(timeoutId) clearTimeout(timeoutId); timeoutId=ms&&rejectTimeout?setTimeout(()=>{ timeoutTriggered=true; controller.abort('analysis-timeout'); const e=new Error(`Analyse interrompue : aucune avancée pendant ${d.analysisTimeoutMinutes} minutes.`); e.name='TimeoutError'; rejectTimeout(e); },ms):null; };
      // v2.22.0 — point de pause : délai d'inactivité suspendu pendant la pause ; document retiré ou arrêt → sortie.
      let reading=true;
      const gate=async()=>{
        if(d.removed||analysisControl.stopRequested) throw analysisStoppedError();
        if(!analysisControl.paused) return;
        armTimeout(0); const stage=d.liveStage; d.liveStage='paused'; renderFiles();
        setStatus('Analyse en pause — résultats déjà trouvés conservés');
        while(analysisControl.paused&&!analysisControl.stopRequested&&!d.removed) await new Promise(r=>analysisControl.pauseWaiters.push(r));
        if(analysisControl.stopRequested||d.removed) throw analysisStoppedError();
        d.liveStage=stage; renderFiles(); if(reading&&rejectTimeout) armTimeout(d.analysisTimeoutMinutes*60*1000);
      };
      const progress=(p,meta)=>{
        if(rejectTimeout) armTimeout(meta?.stage==='ocr-wait'?0:d.analysisTimeoutMinutes*60*1000);
        progressByDoc.set(d.id,Math.max(0,Math.min(1,p||0)));
        d.liveStage=meta?.stage||'reading'; updateParallelStatus(d,meta,false);
      };
      const readPromise=(async()=>{
        if(remotePlanned){
          const session=await getCloudSession();
          if(session.connected){
            try{
              d.processingLocation='remote';
              const remote=await analyzePdfInCloud(d.file,{ocrMode,onProgress:progress,signal:controller.signal});
              d.remoteAnalysis=remote.cloud;
              return remote.read;
            }catch(cloudErr){
              if(executionMode==='remote') throw cloudErr;
              d.cloudFallback=cloudErr?.message||String(cloudErr);
              d.processingLocation='local-fallback';
              if(!cloudFallbackWarned){ cloudFallbackWarned=true; toast(`Cloud indisponible : bascule locale automatique (${d.cloudFallback}).`,'warn'); }
              progress(.02,{stage:'reading',message:'Cloud indisponible · bascule locale'});
            }
          } else if(executionMode==='remote') {
            throw new Error('Mode Serveur sélectionné mais aucun compte Cloud n’est connecté.');
          } else {
            d.cloudFallback=session.error||'Compte Cloud non connecté';
            d.processingLocation='local-fallback';
          }
        }
        d.processingLocation=d.processingLocation||'local';
        return readFile(d.file,progress,{mode:ocrMode,lang:'fra+eng',signal:controller.signal,pauseGate:gate,detectPlan:d.familyMode!=='manual',forcePlan:d.familyMode==='manual'&&(d.families||[]).includes('plan')});
      })();
      const timeoutMinutes=remotePlanned?30:5; d.analysisTimeoutMinutes=timeoutMinutes;
      if(noLimit) d.read=await readPromise;
      else d.read=await Promise.race([readPromise,new Promise((_,reject)=>{ rejectTimeout=reject; armTimeout(timeoutMinutes*60*1000); })]);
      reading=false; if(timeoutId){ clearTimeout(timeoutId); timeoutId=null; }
      progressByDoc.set(d.id,Math.max(progressByDoc.get(d.id)||0,.86));
      await gate();
      d.liveStage='classification'; updateParallelStatus(d,{stage:'classification'},true); await yieldToBrowser();
      d.classification=classifyForSelectedFamily(d);
      // v2.34.0 — fichier du sous-dossier CCTP de Box classé dans un type incompatible (ex. CCTP pris pour un RSET : « 176
      // logements » du programme) : famille CCTP imposée, comme dans l'import massif. Thermique et carbone restent automatiques.
      if(d.boxKind==='cctp'&&d.familyMode!=='manual'&&!isBoxCctpType(d.classification.type)&&!d.read?.plan){ d.familyMode='manual'; d.families=['cctp']; d.boxForced=d.classification.type; d.classification=classifyForSelectedFamily(d); }
      d.type=d.classification.type;
      d.buildings=detectBuildings(d);
      await yieldToBrowser();
      await gate();
      d.status='ready'; d.retryUnlimited=false;
      if(d.read?.ocr?.warnings?.length) d.ocrWarnings=d.read.ocr.warnings;
      try{
        progressByDoc.set(d.id,Math.max(progressByDoc.get(d.id)||0,.91));
        d.liveStage='parsing'; updateParallelStatus(d,{stage:'parsing'},true); await yieldToBrowser();
        // v2.15.0 — un plan n'est lu par aucun parseur : ses quantités viennent de Ashton (onglet Plans).
        d.cachedOccurrences=d.read?.plan?[]:parseDocument(d); d.analysisCachedAt=Date.now();
        await yieldToBrowser();
        d.read=compactReadForRetention(d.read);
      }catch(parseErr){ console.warn('Pré-extraction checkpoint impossible',parseErr); d.cachedOccurrences=null; }
      d.analysisDurationMs=Math.round(performance.now()-started);
      progressByDoc.set(d.id,Math.max(progressByDoc.get(d.id)||0,.97));
      d.liveStage='checkpoint'; updateParallelStatus(d,{stage:'checkpoint'},true); await yieldToBrowser();
      if(d.removed) throw analysisStoppedError();
      await checkpointDocument(activeProject(),d);
      const extractedFields=[...new Set((d.cachedOccurrences||[]).map(o=>o.field).filter(Boolean))];
      const structuredThermalEvidence=(d.cachedOccurrences||[]).filter(o=>o.baoBreakdown||o.baoGes).map(o=>({field:o.field,value:o.value,page:o.page,breakdown:o.baoBreakdown||null,ges:o.baoGes||null,checks:o.baoChecks||null})).slice(0,12);
      learn('analysis_document',{docId:d.id,fileName:d.name,relativePath:d.relativePath||d.name,docType:d.type,sizeBytes:d.size,pageCount:d.read?.pageCount||0,durationMs:d.analysisDurationMs,ocrMode,executionMode,processingLocation:d.processingLocation||'local',cloudJobId:d.remoteAnalysis?.jobId||null,cloudWorkerVersion:d.remoteAnalysis?.workerVersion||null,cloudFallback:d.cloudFallback||null,ocrUsed:!!d.read?.ocr?.used,ocrPages:d.read?.ocr?.pages?.length||0,fieldsFound:extractedFields,fieldCount:extractedFields.length,occurrences:(d.cachedOccurrences||[]).length,...(structuredThermalEvidence.length?{structuredThermalEvidence}: {})},activeProject());
      // Les champs de ce document sont visibles immédiatement pendant que les autres continuent.
      await refreshProgressiveResults(d.name);
    }catch(e){
      const stopped=e?.name==='AnalysisStopped'||controller.signal.reason==='analysis-stop'||controller.signal.reason==='analysis-remove'||analysisControl.stopRequested||d.removed;
      const timedOut=!stopped&&(timeoutTriggered||(controller.signal.aborted&&controller.signal.reason==='analysis-timeout'));
      if(stopped){ d.status=Array.isArray(d.cachedOccurrences)?'ready':'pending'; d.error=null; }
      else if(timedOut){ d.status='timeout'; d.error=`Analyse interrompue : aucune avancée pendant ${d.analysisTimeoutMinutes||5} minutes. Relance manuelle disponible sans limite de temps.`; d.retryUnlimited=false; }
      else { d.status='error'; d.error=e?.message||String(e); }
      learn('analysis_error',{docId:d.id,fileName:d.name,relativePath:d.relativePath||d.name,status:d.status,error:d.error||e?.message||String(e),ocrMode,elapsedMs:Math.round(performance.now()-started)},activeProject());
    }finally{
      if(timeoutId) clearTimeout(timeoutId);
      analysisControl.controllers.delete(d.id);
      progressByDoc.set(d.id,1); delete d.liveStage; activeIds.delete(d.id); done++; renderFiles();
      if(d.status!=='ready'&&!d.removed) await checkpointWorkspace(`état ${d.name}`,true);
      updateParallelStatus(d,{stage:d.status==='ready'?'done':'error'},true);
      // Petit créneau pour permettre au navigateur de récupérer les canvases/ArrayBuffer détruits.
      await new Promise(r=>setTimeout(r,30));
    }
  };

  try{
    if(pendingDocs.length){
      // Pool borné : 1, 3 ou 5 documents selon le mode choisi. Contrairement à l'ancien
      // Promise.all global, seuls ces workers ouvrent simultanément des PDF.js/ArrayBuffer.
      const worker=async()=>{
        while(true){
          if(!(await waitForAnalysisGate())) return;
          const i=cursor++;
          if(i>=pendingDocs.length||analysisControl.stopRequested) return;
          // v2.22.0 — document retiré de la file pendant l'analyse : sauté.
          if(pendingDocs[i].removed){ progressByDoc.set(pendingDocs[i].id,1); done++; updateParallelStatus(); continue; }
          await processDocument(pendingDocs[i]);
        }
      };
      await Promise.all(Array.from({length:documentConcurrency},()=>worker()));
      if(!analysisControl.stopRequested) etaTracker.persist(pendingDocs.length);
    }
    const valid=state.docs.filter(d=>d.status==='ready');
    if(!valid.length && !state.result) throw new Error('Aucun document n’a pu être lu.');
    if(valid.length){
      const eta=$('#analysisEtaDetail'); if(eta) eta.textContent='Lecture terminée · consolidation des données…';
      setStatus('Extraction métier et consolidation…',72); await yieldToBrowser();
      const operation=$('#operationName').value.trim(); activeProject().operationName=operation; state.result=analyzeDocuments(valid,state.rules,operation,effectiveBuildingOverrides(),manualPasteOccurrences()); applyDeletedBuildings(activeProject()); state.result.documentsCount=valid.length; applyManualValues(); refreshEconomic(); state.projectTags=buildProjectTags(valid,state.result,state.manualTags);
      // v2.20.7 — horodatage de l'analyse : compte dans « traitées aujourd'hui ».
      { const ap=activeProject(); ap.analysisRuns=[...(ap.analysisRuns||[]),{at:Date.now(),docs:valid.length,newDocs:pendingDocs.length}].slice(-50); }
      setStatus('Contrôles de cohérence…',92); await yieldToBrowser();
    }
    renderAll();
    if(analysisControl.stopRequested){ await checkpointWorkspace('analyse arrêtée',true); setStatus('Analyse arrêtée — résultats trouvés conservés'); }
    else { await checkpointWorkspace('analyse terminée',true); setStatus('Analyse terminée',100); }
    const elapsed=(performance.now()-etaTracker.startedAt)/1000;
    const completeness=state.result?.completeness||null;
    const missingFields=[...new Set((completeness?.checks||[]).flatMap(c=>c.missing||[]))];
    learn('analysis_batch',{documents:state.docs.length,readyDocuments:state.docs.filter(d=>d.status==='ready').length,newDocuments:pendingDocs.length,durationMs:Math.round(elapsed*1000),analysisMode:profile.key,analysisProfile:profile.description,executionMode,remoteDocuments:pendingDocs.filter(d=>d.processingLocation==='remote').length,localFallbackDocuments:pendingDocs.filter(d=>d.processingLocation==='local-fallback').length,ocrMode,completeness:completeness?{percent:completeness.percent,found:completeness.found,expected:completeness.expected}:null,missingFields,missingLabels:missingFields.map(k=>FIELD_MAP[k]?.label||k),alerts:state.result?.alerts?.map(a=>({level:a.level,message:a.message,fileName:a.fileName||''})).slice(0,100)||[]},activeProject());
    const eta=$('#analysisEtaDetail'); if(eta) eta.textContent=analysisControl.stopRequested?`Analyse arrêtée après ${formatAnalysisDuration(elapsed)} · résultats partiels conservés`:`Analyse terminée en ${formatAnalysisDuration(elapsed)}`;
    if(!analysisControl.stopRequested) setTimeout(()=>$('#progress').hidden=true,900);
    const timedOut=state.docs.filter(d=>d.status==='timeout').length;
    toast(`${state.result?.newlyParsedCount||0} nouveau${state.result?.newlyParsedCount===1?'':'x'} document${state.result?.newlyParsedCount===1?'':'s'} analysé${state.result?.newlyParsedCount===1?'':'s'} ; ${state.result?.reusedParsedCount||previouslyAnalyzed} document(s) réutilisé(s)${timedOut?` ; ${timedOut} fichier(s) mis de côté après 5 min`:''}.`,timedOut?'warn':'success');
  }catch(e){ toast(e.message||String(e),'error'); setStatus('Analyse interrompue'); const eta=$('#analysisEtaDetail'); if(eta) eta.textContent='Estimation interrompue'; }
  finally{ analysisControl.running=false; analysisControl.paused=false; resolveAnalysisPause(); analysisControl.controllers.clear(); syncAnalysisControlUi(); renderAnalysisQueue(); $('#analyzeBtn').disabled=false; }
}

function retryTimedOutDocument(id){ const d=state.docs.find(x=>x.id===id); if(!d)return; d.status='pending'; d.error=null; d.retryUnlimited=true; toast(`Relance sans limite : ${d.name}`,'info'); analyze([id],true); }

function isMissingTableValue(v){
  if(v===undefined||v===null||v==='') return true;
  if(typeof v==='string'&&/^(?:non\s+precise|non\s+pr[eé]cis[eé]|non\s+renseigne|non\s+renseign[eé]|n\/a|nc)$/i.test(normForMissing(v))) return true;
  return false;
}
function normForMissing(v){ return String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase(); }
function targetedCandidateKey(c){ return [c.building,c.field,typeof c.value==='number'?c.value.toFixed(6):String(c.value),c.page].join('|'); }
function mapTargetedBuilding(raw,grouping,tempDoc){
  if(raw==='Bâtiment unique'){
    if(tempDoc?.buildings?.names?.length===1&&tempDoc.buildings.names[0]!=='Bâtiment unique') raw=tempDoc.buildings.names[0];
    else if(state.result?.rows?.length===1) return state.result.rows[0].building;
  }
  return grouping?.aliasMap?.[raw]||state.buildingOverrides?.[raw]||raw;
}
function buildTargetedCandidates(doc,tempDoc,parsed){
  if(!state.result) return [];
  const valid=state.docs.filter(x=>x.status==='ready');
  const docsForGrouping=valid.map(x=>x.id===doc.id?tempDoc:x);
  if(!docsForGrouping.some(x=>x.id===tempDoc.id)) docsForGrouping.push(tempDoc);
  const rawExisting=docsForGrouping.flatMap(x=>x.id===doc.id?[]:(Array.isArray(x.cachedOccurrences)?x.cachedOccurrences:[]));
  const grouping=buildBuildingGrouping(docsForGrouping,[...rawExisting,...parsed],effectiveBuildingOverrides());
  const rejected=new Set(doc.targetedRejectedKeys||[]), best=new Map();
  for(const o of parsed){
    if(!FIELD_MAP[o.field]||o.confidence<0.72) continue;
    const building=mapTargetedBuilding(o.building,grouping,tempDoc);
    const row=state.result.rows.find(r=>r.building===building)||(state.result.rows.length===1?state.result.rows[0]:null);
    if(!row) continue;
    const manualKey=`${row.building}|${o.field}`;
    if(Object.prototype.hasOwnProperty.call(state.manualValues||{},manualKey)) continue;
    if(!isMissingTableValue(row[o.field])) continue;
    const candidate={...o,building:row.building,originalBuilding:o.building,ocrSource:true};
    if(rejected.has(targetedCandidateKey(candidate))) continue;
    const k=`${candidate.building}|${candidate.field}`; const prev=best.get(k);
    if(!prev||candidate.confidence>prev.confidence||(candidate.confidence===prev.confidence&&String(candidate.excerpt||'').length>String(prev.excerpt||'').length)) best.set(k,candidate);
  }
  return [...best.values()].sort((a,b)=>a.building.localeCompare(b.building,'fr')||String(FIELD_MAP[a.field]?.family||'').localeCompare(String(FIELD_MAP[b.field]?.family||''),'fr')||String(FIELD_MAP[a.field]?.label||a.field).localeCompare(String(FIELD_MAP[b.field]?.label||b.field),'fr'));
}

function showTargetedReview(doc,candidates,ocrMeta,opts={}){
  const dlg=$('#targetedReviewDialog'), list=$('#targetedReviewList'), title=$('#targetedReviewTitle'), sub=$('#targetedReviewSub'), apply=$('#targetedReviewApply'), close=$('#targetedReviewClose');
  if(!dlg||!list) return;
  const decisions=new Map(),logged=new Set();
  title.textContent=opts.title||`Crible fin — ${doc.name}`;
  sub.textContent=opts.sub||`${candidates.length} information(s) nouvelle(s) trouvée(s). OCR maximal sur ${ocrMeta?.pages?.length||0} page(s). Aucune valeur existante n’est remplacée automatiquement : chaque proposition reste soumise à ✓ / ✕.`;
  const render=()=>{
    list.innerHTML=candidates.map((c,i)=>{ const decision=decisions.get(i)||''; const def=FIELD_MAP[c.field]; return `<article class="targeted-proposal ${decision?`decision-${decision}`:''}" data-targeted-index="${i}"><div class="targeted-proposal-main"><div class="targeted-field"><span>${escapeHtml(c.building)}</span><strong>${escapeHtml(def?.label||c.field)}</strong></div><div class="targeted-new-value">${escapeHtml(formatValue(c.value))}${c.unit?` <small>${escapeHtml(c.unit)}</small>`:''}</div><div class="targeted-source">p.${c.page} · confiance moteur ${Math.round((c.confidence||0)*100)} % · ${escapeHtml(c.method||'OCR')}</div><div class="targeted-excerpt">${escapeHtml(c.excerpt||'')}</div></div><div class="targeted-actions"><button class="targeted-accept" data-targeted-accept="${i}" title="Accepter">✓</button><button class="targeted-reject" data-targeted-reject="${i}" title="Refuser">✕</button></div></article>`; }).join('');
    const accepted=[...decisions.values()].filter(x=>x==='accept').length, rejected=[...decisions.values()].filter(x=>x==='reject').length;
    $('#targetedReviewCount').textContent=`${accepted} acceptée(s) · ${rejected} refusée(s) · ${candidates.length-accepted-rejected} à décider`;
    apply.disabled=accepted===0; apply.textContent=accepted?`Appliquer ${accepted} valeur${accepted>1?'s':''} acceptée${accepted>1?'s':''}`:'Appliquer les valeurs acceptées';
    $$('#targetedReviewList [data-targeted-accept]').forEach(b=>b.onclick=()=>{ decisions.set(Number(b.dataset.targetedAccept),'accept'); render(); });
    $$('#targetedReviewList [data-targeted-reject]').forEach(b=>b.onclick=()=>{ decisions.set(Number(b.dataset.targetedReject),'reject'); render(); });
  };
  const logDecision=(c,decision)=>{
    const key=`${targetedCandidateKey(c)}|${decision}`; if(logged.has(key)) return; logged.add(key);
    learn('targeted_decision',{decision,docId:doc.id,fileName:doc.name,docType:doc.type,building:c.building,field:c.field,label:FIELD_MAP[c.field]?.label||c.field,value:c.value,confidence:c.confidence,page:c.page,method:c.method||'',excerpt:c.excerpt||'',ocrPages:ocrMeta?.pages?.length||0},activeProject());
  };
  const persistRejected=()=>{
    const rejected=candidates.filter((_,i)=>decisions.get(i)==='reject');
    if(rejected.length){ doc.targetedRejectedKeys=[...new Set([...(doc.targetedRejectedKeys||[]),...rejected.map(targetedCandidateKey)])]; rejected.forEach(c=>logDecision(c,'reject')); }
  };
  render();
  close.onclick=()=>{ persistRejected(); scheduleWorkspaceCheckpoint('refus réanalyse ciblée',80); dlg.close(); };
  dlg.oncancel=()=>{ persistRejected(); scheduleWorkspaceCheckpoint('refus réanalyse ciblée',80); };
  apply.onclick=async()=>{
    const accepted=candidates.filter((_,i)=>decisions.get(i)==='accept');
    persistRejected(); accepted.forEach(c=>logDecision(c,'accept'));
    if(accepted.length){
      const existing=Array.isArray(doc.cachedOccurrences)?doc.cachedOccurrences:[];
      const additions=accepted.map(c=>({...c,docId:doc.id,fileName:doc.name,docType:doc.type,confidence:1,method:`targeted-ocr:max:user-validated:${c.method||'parser'}`,userValidated:true,targetedOcr:true,origin:`${doc.type} — OCR maximal validé`,provenanceNote:'Valeur issue d’une réanalyse OCR maximale et explicitement acceptée par l’utilisateur.'}));
      const seen=new Set(existing.map(x=>[x.field,x.building,String(x.value),x.page,x.method].join('|')));
      for(const a of additions){ const k=[a.field,a.building,String(a.value),a.page,a.method].join('|'); if(!seen.has(k)){ existing.push(a); seen.add(k); } }
      doc.cachedOccurrences=existing;
      const valid=state.docs.filter(x=>x.status==='ready');
      state.result=analyzeDocuments(valid,state.rules,$('#operationName').value.trim(),effectiveBuildingOverrides(),manualPasteOccurrences()); applyDeletedBuildings(activeProject()); state.result.documentsCount=valid.length; applyManualValues(); refreshEconomic(); state.projectTags=buildProjectTags(valid,state.result,state.manualTags); state.selfTests=runSelfTests();
      toast(`${accepted.length} nouvelle${accepted.length>1?'s':''} valeur${accepted.length>1?'s':''} validée${accepted.length>1?'s':''} et ajoutée${accepted.length>1?'s':''} au tableau.`,'success');
      renderAll(); await checkpointDocument(activeProject(),doc);
    }else scheduleWorkspaceCheckpoint('décisions réanalyse ciblée',80);
    dlg.close();
  };
  dlg.showModal();
}

async function targetedReanalysis(id){
  const doc=state.docs.find(x=>x.id===id); if(!doc||doc.status!=='ready') return;
  if(!state.result){ toast('Le crible fin s’utilise après la première analyse du projet.','warn'); return; }
  if(!/\.pdf$/i.test(doc.name)){ toast('La réanalyse OCR maximale est disponible pour les PDF.','warn'); return; }
  if(!doc.file){ toast('Le fichier a été déchargé. Redéposez le même fichier pour le réactiver sans perdre les résultats existants.','warn'); return; }
  if(!globalThis.Tesseract?.createWorker){ toast('Tesseract.js n’est pas disponible. Rechargez la page avec une connexion internet.','error'); return; }
  doc.targetedStatus='running'; renderFiles(); setStatus(`Crible fin — ${doc.name}`,1);
  try{
    const highRead=await readFile(doc.file,(p,meta)=>{ const pct=Math.max(1,Math.min(96,Math.round((p||0)*96))); setStatus(`Crible fin — ${doc.name}${meta?.page?` · page ${meta.page}`:''}`,pct); },{mode:'max',lang:'fra+eng',scale:3.15,maxPixels:12000000});
    const classification=classifyForSelectedFamily({...doc,read:highRead});
    const tempDoc={...doc,read:highRead,classification,type:classification.type,cachedOccurrences:null}; tempDoc.buildings=detectBuildings(tempDoc);
    const parsed=parseDocument(tempDoc);
    const candidates=buildTargetedCandidates(doc,tempDoc,parsed);
    doc.targetedLastAt=Date.now(); doc.targetedLastProposals=candidates.length; doc.targetedLastOcrPages=highRead.ocr?.pages?.length||0;
    learn('targeted_scan',{docId:doc.id,fileName:doc.name,docType:doc.type,ocrPages:doc.targetedLastOcrPages,proposals:candidates.length,candidateFields:candidates.map(c=>c.field)},activeProject());
    setStatus(`Crible fin terminé — ${candidates.length} proposition(s)`,100); setTimeout(()=>$('#progress').hidden=true,900);
    await checkpointWorkspace('réanalyse ciblée',true);
    if(!candidates.length){ toast('Aucune nouvelle valeur exploitable trouvée pour les champs actuellement vides.','info'); }
    else showTargetedReview(doc,candidates,highRead.ocr);
  }catch(e){ console.error('Fine scan OCR error',e); learn('analysis_error',{scope:'targeted_scan',docId:doc.id,fileName:doc.name,docType:doc.type,error:e?.message||String(e)},activeProject()); toast(`Crible fin impossible : ${e?.message||e}`,'error'); setStatus('Crible fin interrompu'); }
  finally{ doc.targetedStatus=null; renderFiles(); }
}

function projectSectionHeader(p,isActive=false){
  const r=p.result; const title=escapeHtml(projectTitle(p)); const docs=(p.docs||[]).length, bats=r?.rows?.length||0;
  return `<div class="project-section-head"><button class="project-toggle" data-project-toggle="${p.id}" title="Réduire/agrandir">${p.expanded?'▾':'▸'}</button><div class="project-section-title"><strong>${title}</strong><small>${docs} document(s) · ${bats} bâtiment(s)${isActive?' · projet actif':''}</small></div><button class="icon-btn project-rename" data-project-rename="${p.id}" title="Renommer le projet" aria-label="Renommer le projet">✎</button><button class="icon-btn project-delete" data-project-delete="${p.id}" title="Supprimer le projet" aria-label="Supprimer le projet">🗑</button>${isActive?'<span class="badge ok">Actif</span>':`<button class="btn light project-activate" data-project-activate="${p.id}">Ouvrir / modifier</button>`}</div>`;
}
function staticProjectBody(p,fields){
  const r=p.result;
  if(!r) return '<div class="empty-small project-empty">Projet sans analyse.</div>';
  return `<div class="table-scroll project-static-table"><table><thead><tr><th class="sticky building-head">Bâtiment</th>${fields.map(f=>`<th>${escapeHtml(f.label)}</th>`).join('')}</tr></thead><tbody>${r.rows.map(row=>`<tr><td class="sticky strong">${escapeHtml(row.building)}</td>${fields.map(f=>{ const odd=oddValue(f.key,row[f.key]); const o=r.finals.find(x=>x.field===f.key&&(x.building===row.building||x.building==='Bâtiment unique')); const tip=[sfDiffTip(o),sfCheckTip(o),odd].filter(Boolean).join(' · '); return `<td class="${row[f.key]===undefined?'missing':cellTone(o,odd,p)}${sfDiffTip(o)?' sf-diff':''}"${tip?` title="${escapeHtml(tip)}"`:''}>${escapeHtml(formatValue(row[f.key]))}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function decorateProjectSections(wrap,fields){
  const active=activeProject();
  const existing=[...wrap.childNodes]; existing.forEach(n=>n.remove());
  const activeSection=document.createElement('section'); activeSection.className='project-section active-project-section'; activeSection.dataset.projectId=active.id;
  activeSection.innerHTML=projectSectionHeader(active,true)+`<div class="project-section-body" ${active.expanded?'':'hidden'}></div>`;
  const body=activeSection.querySelector('.project-section-body'); existing.forEach(n=>body.appendChild(n));
  for(const p of state.projects){
    if(p.id===active.id){ wrap.appendChild(activeSection); continue; }
    const section=document.createElement('section'); section.className='project-section archived-project-section'; section.dataset.projectId=p.id;
    section.innerHTML=projectSectionHeader(p,false)+`<div class="project-section-body" ${p.expanded?'':'hidden'}>${p.expanded?staticProjectBody(p,fields):''}</div>`; wrap.appendChild(section);
  }
  $$('#summaryView [data-project-toggle]').forEach(b=>b.onclick=()=>toggleProject(b.dataset.projectToggle));
  $$('#summaryView [data-project-rename]').forEach(b=>b.onclick=e=>{e.stopPropagation();renameProject(b.dataset.projectRename);});
  $$('#summaryView [data-project-delete]').forEach(b=>b.onclick=e=>{e.stopPropagation();deleteProject(b.dataset.projectDelete);});
  $$('#summaryView [data-project-activate]').forEach(b=>b.onclick=()=>activateProject(b.dataset.projectActivate));
}



function renderSummary(){
  const r=state.result; const wrap=$('#summaryView'); const sfAdded=sfAddedBuildings(activeProject()); const view=currentResultView(); const groups=view.groups.map(g=>({...g,fields:fieldsForResultGroup(g)})).filter(g=>g.fields.length); const fields=fieldsForCurrentResultView(); syncResultTabs(); syncStickyResultTabs();
  if(state.resultWorkspaceMode==='overview'){ renderTiles(wrap); renderResultWorkspaceControls(); return; }
  if(r&&normalizedResultViewKey(activeProject().resultView)==='review'){ renderProfileSwitch(); renderReview(); return; }
  if(normalizedResultViewKey(activeProject().resultView)==='economics'){ renderEconomic(wrap); renderResultWorkspaceControls(); return; }
  if(normalizedResultViewKey(activeProject().resultView)==='searches'){ renderSearches(wrap); renderResultWorkspaceControls(); return; }
  if(normalizedResultViewKey(activeProject().resultView)==='plans'){ renderPlans(wrap); renderResultWorkspaceControls(); return; }
  if(!r){ wrap.innerHTML='<div class="empty-state"><div class="empty-ico">⌁</div><h3>Nouveau projet prêt à analyser</h3><p>Ajoutez vos PDF, XML ou tableaux Excel, ou collez directement une ligne Excel dans Données manuelles.</p></div>'; renderResultWorkspaceControls(); return; }
  const libraryNotes=r.finals.filter(o=>o.libraryDerived&&o.provenanceNote); const relT=reliabilityTable(r);
  const groupedAliases=(r.buildingAliases||[]).filter(a=>a.source!==a.target);
  const suggestions=(r.buildingSuggestions||[]).slice(0,20); // v3.14.0 : 20 (avant 8) — propositions filtrées (identifiants ou numéros différents écartés)
  const hasManual=Object.keys(state.buildingOverrides||{}).some(k=>state.buildingOverrides[k]&&state.buildingOverrides[k]!==k);
  const groupingInfo=groupedAliases.length?`<div class="building-alias-note"><b>${groupedAliases.length} variante(s) de nom déjà regroupée(s)</b>${groupedAliases.slice(0,10).map(a=>`<span>${escapeHtml(a.source)} → <strong>${escapeHtml(a.target)}</strong></span>`).join('')}${groupedAliases.length>10?`<span>+ ${groupedAliases.length-10} autre(s)</span>`:''}</div>`:'';
  const suggestionInfo=suggestions.length?`<div class="building-suggestions"><b>Rapprochements possibles à vérifier :</b>${suggestions.map(x=>`<button class="building-suggestion" data-a="${escapeHtml(x.a)}" data-b="${escapeHtml(x.b)}">${escapeHtml(x.a)} ↔ ${escapeHtml(x.b)} · ${Math.round(x.score*100)}%</button>`).join('')}</div>`:'';
  state.projectTags=buildProjectTags(state.docs.filter(d=>d.status==='ready'),r,state.manualTags);
  const tagChips=state.projectTags.map((t,i)=>`<span class="project-tag tag-${escapeHtml((t.category||'autre').toLowerCase().replace(/[^a-z0-9]+/g,'-'))}" title="${escapeHtml([t.category,t.building,t.document,t.page?`p.${t.page}`:'',t.excerpt].filter(Boolean).join(' · '))}">${escapeHtml(t.label)}${t.manual?`<button class="remove-project-tag" data-tag-index="${i}" aria-label="Supprimer">×</button>`:''}</span>`).join('');
  const tagPanel=`<section class="project-tags-card"><div class="project-tags-head"><div><h3>Tags projet</h3><p>Signaux descriptifs détectés dans les documents · <b>non exportés dans Excel</b></p></div><span class="badge doc">${state.projectTags.length} tag(s)</span></div><div class="project-tags-wrap">${tagChips||'<span class="empty-small">Aucun signal projet détecté pour le moment.</span>'}</div><div class="project-tag-add"><input id="projectTagInput" list="projectTagLibrary" placeholder="Ajouter un tag manuel…"><datalist id="projectTagLibrary">${PROJECT_TAG_LIBRARY.map(t=>`<option value="${escapeHtml(t.label)}"></option>`).join('')}</datalist><button id="addProjectTagBtn" class="btn light">+ Ajouter</button><small>Bibliothèque automatique : eau, biodiversité, usage, QAI, carbone, énergie, mobilité, labels et performances.</small></div></section>`;
  const uncertainCount=visibleUncertain().length; const comp=r.completeness; const compText=comp?.expected?`${comp.percent}% · ${comp.found}/${comp.expected} champs attendus`:'non calculable';
  wrap.innerHTML=`<div class="project-detail-banner"><div><h3>${escapeHtml(projectTitle(activeProject()))}</h3><small>${(activeProject().docs||[]).length} document(s) · ${r.rows?.length||0} bâtiment(s)</small>${sfPerimeterChip(activeProject())}${sfCheckChip(activeProject())}${sfSwitchButton(activeProject())}</div><button id="detailBackOverview" type="button">← Synthèse projets</button></div><div class="kpis"><div class="kpi"><b>${r.documentsCount}</b><span>documents lus</span></div><div class="kpi"><b>${r.buildings.length}</b><span>bâtiments consolidés</span></div><div class="kpi"><b>${r.finals.length}</b><span>valeurs retenues</span></div><div class="kpi ${r.alerts.length?'alert':''}"><b>${r.alerts.length}</b><span>alertes</span></div></div><div class="completeness-strip"><div><span>Analyse technique terminée</span><strong>Complétude : ${escapeHtml(compText)}</strong></div>${uncertainCount?`<button class="btn secondary" id="reviewUncertainBtn">✓/✕ Vérifier ${uncertainCount} candidat${uncertainCount>1?'s':''} (65–89 %)</button>`:'<span class="badge ok">Aucun candidat incertain</span>'}</div>${tagPanel}<div class="edit-hint"><b>Seuil automatique : 90 %.</b> Les candidats de ${Math.round(MIN_REVIEW_CONFIDENCE*100)} à 89 % sont conservés pour validation ✓/✕. L’ordre des sources est appliqué avant le score de confiance.${ownerBetaEnabled()?' <span class="beta-owner-hint">Mode bêta propriétaire : utilisez ✕ pour signaler un résultat erroné.</span>':''}</div><div class="building-merge-bar"><div class="building-search-row"><input type="search" id="buildingSearch" class="building-search" placeholder="Rechercher un bâtiment… (ex. « 1 est », « aile »)" aria-label="Rechercher un bâtiment" autocomplete="off" value="${escapeHtml(state.buildingSearch||'')}"><button class="btn light" id="selectFoundBuildings" type="button" disabled>☑ Sélectionner les résultats</button><span class="building-search-count" id="buildingSearchCount" aria-live="polite"></span></div><div><button class="btn secondary" id="mergeBuildingsBtn" disabled>⇄ Fusionner les bâtiments sélectionnés</button><button class="btn danger-light" id="deleteBuildingsBtn" disabled>⌫ Supprimer les bâtiments sélectionnés</button><button class="btn light" id="resetBuildingLinksBtn" ${hasManual?'':'disabled'}>Réinitialiser les fusions manuelles</button></div><small>Ex. « Bât A », « Bâtiment A » et « BAT A » sont fusionnés automatiquement, « Bâtiment 1 Est » rejoint « Bâtiment 1 ». « B » et « B1 » nécessitent une validation manuelle : recherchez, sélectionnez, fusionnez.</small></div>${groupingInfo}${suggestionInfo}${TONE_LEGEND}${groups.map((group,groupIndex)=>`<section class="result-data-group"><div class="result-data-group-head"><h3>${escapeHtml(group.title)}</h3><span>${group.fields.length} donnée${group.fields.length>1?'s':''}</span></div><div class="table-scroll"><table><thead><tr><th class="sticky building-head">${groupIndex===0?'<label><input type="checkbox" id="selectAllBuildings"> Bâtiment</label>':'Bâtiment'}</th>${group.fields.map(f=>`<th title="${escapeHtml(f.family)}">${escapeHtml(f.label)}</th>`).join('')}</tr></thead><tbody>${r.rows.map(row=>`<tr data-building-row="${escapeHtml(row.building)}"${sfAdded.has(row.building)?' class="sf-added"':''}><td class="sticky strong building-cell"${sfAdded.has(row.building)?' title="Bâtiment ajouté depuis Salesforce : aucune donnée des documents"':''}>${groupIndex===0?`<label><input type="checkbox" class="building-select" value="${escapeHtml(row.building)}"> <span>${escapeHtml(row.building)}</span>${sfAdded.has(row.building)?' <b class="sf-tag">Salesforce</b>':''}</label>`:escapeHtml(row.building)}</td>${group.fields.map(f=>{const v=row[f.key]; const o=r.finals.find(x=>x.field===f.key&&(x.building===row.building||x.building==='Bâtiment unique')); const title=o?`${o.fileName} · p.${o.page} · confiance ${Math.round(o.confidence*100)}%${o.originalBuilding&&o.originalBuilding!==o.building?' · source : '+o.originalBuilding:''}${o.provenanceNote?' · '+o.provenanceNote:''}${sfCheckTip(o)?' · '+sfCheckTip(o):''}`:'Double-cliquez pour corriger'; return `<td class="summary-value ${sfDiffTip(o)?'sf-diff':''} ${v===undefined?'missing':''} ${o?.libraryDerived?'from-library':''} ${v===undefined?'':cellTone(o,oddValue(f.key,v))} ${v===undefined?'':`rel-${relT[row.building]?.[f.key]||'none'}`}" data-building="${escapeHtml(row.building)}" data-field="${f.key}" title="${escapeHtml([sfDiffTip(o),v===undefined?'':`Fiabilité : ${RELIABILITY[relT[row.building]?.[f.key]]?.label||'—'}`,oddValue(f.key,v),title].filter(Boolean).join(' · '))}">${escapeHtml(formatValue(v))}<button class="cell-edit summary-edit" data-building="${escapeHtml(row.building)}" data-field="${f.key}" title="Modifier manuellement">✎</button>${o&&(o.sfChoice==='doc'||(o.documentValue!==undefined&&SF_SRC.test(o.fileName||'')))?`<button class="cell-sf-switch${o.sfChoice==='doc'?' on-doc':''}" data-sf-switch type="button" title="Écart Salesforce / documents : choisir la valeur retenue">⇄</button>`:''}${ownerBetaEnabled()?`<button class="cell-beta-error ${v===undefined?'cell-beta-missing':''}" data-building="${escapeHtml(row.building)}" data-field="${f.key}" title="${v===undefined?'Renseigner cette donnée depuis un document':'Corriger cette donnée depuis un document'}" aria-label="${v===undefined?'Renseigner une donnée manquante':'Signaler une erreur'}">${v===undefined?'＋':'✕'}</button>`:''}${o?`<span class="mini-conf ${o.confidence>=.9?'high':o.confidence>=.7?'mid':'low'}">${Math.round(o.confidence*100)}%</span>`:''}${o?.libraryDerived?'<span class="library-tag">bibliothèque</span>':''}</td>`;}).join('')}</tr>`).join('')}</tbody></table></div></section>`).join('')}${libraryNotes.length?`<div class="library-notes"><b>Valeurs complétées depuis la bibliothèque isolants</b>${libraryNotes.map(o=>`<div><strong>${escapeHtml(o.building)} — ${escapeHtml(FIELD_MAP[o.field]?.label||o.field)} :</strong> ${escapeHtml(o.provenanceNote)}</div>`).join('')}</div>`:''}`;

  $$('#summaryView .summary-value').forEach(td=>td.ondblclick=()=>manualOverride(td.dataset.building,td.dataset.field)); $$('#summaryView .summary-edit').forEach(b=>b.onclick=e=>{e.stopPropagation();manualOverride(b.dataset.building,b.dataset.field)});
  $$('#summaryView .cell-beta-error').forEach(b=>b.onclick=e=>{e.stopPropagation();openBetaErrorDialog(b.dataset.building,b.dataset.field)});
  const selected=()=>$$('#summaryView .building-select:checked').map(x=>x.value);
  const refreshBuildingActionButtons=()=>{ const n=selected().length, merge=$('#mergeBuildingsBtn'), del=$('#deleteBuildingsBtn'); if(merge) merge.disabled=n<2; if(del) del.disabled=n<1; };
  $$('#summaryView .building-select').forEach(cb=>cb.onchange=refreshBuildingActionButtons);
  // v2.19.0 — recherche manuelle : filtre les lignes bâtiment (tous les mots, sans accents ; « 1 » ne trouve pas « 10 ») ; « Sélectionner les résultats »
  // coche les lignes trouvées pour les fusionner. « Tout cocher » ne coche que les lignes affichées.
  const searchNorm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\bb[aâ]t(?:iment)?\.?\s*/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const visibleSelects=()=>$$('#summaryView .building-select').filter(cb=>!cb.closest('tr')?.hidden);
  const applyBuildingSearch=()=>{ const q=searchNorm(state.buildingSearch); const terms=q?q.split(' '):[]; const hit=new Set();
    for(const row of r.rows||[]){ const t=` ${searchNorm(row.building)} `; if(!terms.length||terms.every(w=>t.includes(/^\d+$/.test(w)?` ${w} `:` ${w}`))) hit.add(row.building); }
    $$('#summaryView tr[data-building-row]').forEach(tr=>{ tr.hidden=!hit.has(tr.dataset.buildingRow); });
    const btn=$('#selectFoundBuildings'), count=$('#buildingSearchCount');
    if(btn){ btn.disabled=!terms.length||!hit.size; btn.textContent=terms.length&&hit.size?(hit.size>1?`☑ Sélectionner les ${hit.size} résultats`:'☑ Sélectionner le résultat'):'☑ Sélectionner les résultats'; }
    if(count) count.textContent=terms.length?`${hit.size} / ${(r.rows||[]).length} bâtiment${(r.rows||[]).length>1?'s':''}`:''; };
  const bSearch=$('#buildingSearch'); if(bSearch){ bSearch.oninput=()=>{ state.buildingSearch=bSearch.value; applyBuildingSearch(); }; bSearch.onkeydown=e=>{ if(e.key==='Escape'){ bSearch.value=''; state.buildingSearch=''; applyBuildingSearch(); } }; }
  const selFound=$('#selectFoundBuildings'); if(selFound) selFound.onclick=()=>{ visibleSelects().forEach(cb=>cb.checked=true); refreshBuildingActionButtons(); };
  applyBuildingSearch();
  const all=$('#selectAllBuildings'); if(all) all.onchange=()=>{ visibleSelects().forEach(cb=>cb.checked=all.checked); refreshBuildingActionButtons(); };
  const merge=$('#mergeBuildingsBtn'); if(merge) merge.onclick=()=>mergeSelectedBuildings(selected());
  const del=$('#deleteBuildingsBtn'); if(del) del.onclick=()=>deleteSelectedBuildings(selected());
  const reset=$('#resetBuildingLinksBtn'); if(reset) reset.onclick=resetBuildingLinks;
  $$('#summaryView .building-suggestion').forEach(b=>b.onclick=()=>mergeSelectedBuildings([b.dataset.a,b.dataset.b]));
  const addTag=()=>{ const inp=$('#projectTagInput'); const label=(inp?.value||'').trim(); if(!label) return; if(!state.manualTags.some(x=>x.toLowerCase()===label.toLowerCase())) state.manualTags.push(label); if(inp) inp.value=''; state.projectTags=buildProjectTags(state.docs.filter(d=>d.status==='ready'),state.result,state.manualTags); renderSummary(); scheduleWorkspaceCheckpoint('tag manuel'); };
  const addTagBtn=$('#addProjectTagBtn'); if(addTagBtn) addTagBtn.onclick=addTag;
  const tagInp=$('#projectTagInput'); if(tagInp) tagInp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addTag();}});
  $$('#summaryView .remove-project-tag').forEach(b=>b.onclick=()=>{ const t=state.projectTags[Number(b.dataset.tagIndex)]; if(t?.manual) state.manualTags=state.manualTags.filter(x=>x!==t.label); state.projectTags=buildProjectTags(state.docs.filter(d=>d.status==='ready'),state.result,state.manualTags); renderSummary(); scheduleWorkspaceCheckpoint('suppression tag'); }); const reviewBtn=$('#reviewUncertainBtn'); if(reviewBtn) reviewBtn.onclick=showUncertainReview; const back=$('#detailBackOverview'); if(back) back.onclick=showProjectsOverview; renderResultWorkspaceControls();
}


// v2.4.0 — Profil d'opération (construction neuve / rénovation) et vue « Revue » : une fiche par bâtiment, lisible champ par
// champ (valeur, état, source), filtrable (à compléter / à vérifier / renseigné), corrigeable sur place, avec les candidats
// proposés et l'accès direct au document. Le profil masque les champs qui n'ont pas de sens pour l'opération ; l'export
// Excel reste complet.
const PROFILE_NEW_ONLY=new Set(['bbio','bbio_max','bbio_gain','cepnr','cepnr_max','cepnr_gain','dh','dh_zt','dh_znt','dh_max','fan_presence','fan_count','fan_type','cep_mobility','ic_components','ic_site','stock_c_per_m2',
  ...Array.from({length:13},(_,i)=>`ic_lot_${i+1}`),'ic_energy','ic_energy_heating','ic_energy_cooling','ic_energy_ecs','ic_energy_aux_vent','ic_energy_aux_dist','ic_energy_mobility','ic_construction','ic_construction_max','ic_construction_max_2028','ic_energy_max','ic_energy_max_2028',
  'bbio_level','cepnr_level','ic_construction_level','ic_energy_level','biosourced_2013','mention_ec','derogation_ec','effinergie_energy_carbon_level']);
const PROFILE_RENO_ONLY=new Set(['ubat_before','ubat_after','cep_before','cep_after_final','dpe_energy_before','dpe_ges_before','dpe_energy_after','dpe_ges_after','heating_vector_before','ecs_vector_before','ventilation_before','ges_before','built_before_1948','built_after_1948','renovation']);
const RENO_DOC_TYPES=new Set([DOC_TYPES.RT_EXISTING,DOC_TYPES.DPE,DOC_TYPES.DIAGNOSTIC]);
const NEW_DOC_TYPES=new Set([DOC_TYPES.RSET_RE2020,DOC_TYPES.RSEE_RE2020,DOC_TYPES.RT2012,DOC_TYPES.RSENV]);
function autoProfile(p=activeProject()){
  const types=(p?.docs||[]).map(d=>d.type); const reno=types.filter(t=>RENO_DOC_TYPES.has(t)).length, neuf=types.filter(t=>NEW_DOC_TYPES.has(t)).length;
  if(reno||neuf) return reno>=neuf?'reno':'neuf';
  const rows=p?.result?.rows||[]; return rows.some(r=>['ubat_before','cep_before','dpe_energy_before'].some(k=>r[k]!==undefined))?'reno':'neuf';
}
function projectProfile(p=activeProject()){ return p?.profile==='neuf'||p?.profile==='reno'?p.profile:autoProfile(p); }
function fieldInProfile(key,profile=projectProfile()){ return profile==='reno'?!PROFILE_NEW_ONLY.has(key):!PROFILE_RENO_ONLY.has(key); }
function setProjectProfile(value){ const p=activeProject(); p.profile=value==='auto'?'':value; renderSummary(); renderProfileSwitch(); scheduleWorkspaceCheckpoint('profil opération',80); }
function renderProfileSwitch(){ const box=$('#profileSwitch'); if(!box) return; const p=activeProject(), cur=projectProfile(p), auto=!p.profile;
  box.innerHTML=`<span class="profile-switch-label">Opération</span>${[['neuf','Neuf'],['reno','Rénovation']].map(([k,l])=>`<button type="button" class="profile-opt ${cur===k?'active':''}" data-profile="${k}" aria-pressed="${cur===k}">${l}</button>`).join('')}<button type="button" class="profile-auto ${auto?'active':''}" data-profile="auto" title="Détecté d’après les documents">${auto?'auto':'auto ↺'}</button>`;
  box.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>setProjectProfile(b.dataset.profile)); }

// Groupes de la revue, dans l'ordre d'usage : technique d'abord, données administratives en fin de fiche.
const REVIEW_GROUPS=Object.freeze([
  {title:'Programme',keys:['housing_count','shab','housing_typologies','construction_year','built_before_1948','built_after_1948','department','structure']},
  {title:'Localisation',families:['Localisation']},
  {title:'Performance énergétique',keys:['cep_before','cep_after_final','cep','cep_max','cep_gain','ubat_before','ubat_after','ubat_ref','ubat_gain','ges_before','ges','ges_ref','ges_gain','bbio','bbio_max','bbio_gain','cepnr','cepnr_max','cepnr_gain']},
  {title:'Étiquettes DPE',keys:['dpe_energy_before','dpe_ges_before','dpe_energy_after','dpe_ges_after']},
  {title:'Confort d’été',keys:['tic','tic_ref','dh_zt','dh_znt','dh_max','cross_ventilated','non_cross_ventilated','fan_presence','fan_count','fan_type']},
  {title:'Systèmes',keys:['heating_vector_before','heating_vector_after','heating_mode_after','ecs_vector_before','ecs_vector_after','ecs','cooling','cooling_active','ventilation_before','ventilation','enr','enr_type']},
  {title:'Enveloppe',keys:['wall_structure','wall_insulation','wall_insulation_thickness','wall_insulation_r','wall_ite','wall_iti','wall_iti_insulation','wall_iti_thickness','wall_iti_r','wall_ite_insulation','wall_ite_thickness','wall_ite_r','roof_structure','roof_insulation','roof_insulation_thickness','roof_insulation_r','floor_structure','floor_insulation','floor_insulation_thickness','floor_insulation_r','window_material','window_glazing','window_shading']},
  {title:'Consommations par poste',keys:['cep_cooling','cep_lighting','cep_aux_vent','cep_aux_dist','cep_mobility','cep_electricity','cep_gas','cep_district','cep_biomass']},
  {title:'Carbone',optional:'reno',keys:['ic_construction','ic_construction_max','ic_construction_max_2028','ic_energy','ic_energy_max','ic_energy_max_2028','ic_components','ic_site','stock_c_per_m2','eges_total','eges_pce','eges_pcena','eges_energy','eges_site','eges_water','eges_total_max']},
  {title:'Données administratives',admin:true,families:['Administration'],keys:['reference_name','reference_version','mentions','performance','selected_profile','specific_profile','renovation','mention_effinergie','mention_bbca','mention_biosourced_building']}
]);
let reviewState={building:'',filter:'todo',query:'',editing:'',openAdmin:false};
const isBlank=v=>v===undefined||v===null||v===''||v==='non précisé';
function reviewFields(group,profile){ const keys=[...(group.keys||[]),...(group.families?FIELD_DEFS.filter(f=>!f.hidden&&group.families.includes(f.family)).map(f=>f.key):[])]; return [...new Set(keys)].map(k=>FIELD_MAP[k]).filter(f=>f&&fieldInProfile(f.key,profile)); }
function reviewEntry(building,def){
  const r=state.result, row=r?.rows?.find(x=>x.building===building); const v=row?.[def.key];
  const src=r?.finals?.find(o=>o.field===def.key&&o.building===building)||r?.finals?.find(o=>o.field===def.key&&o.building==='Bâtiment unique');
  const manual=Object.prototype.hasOwnProperty.call(state.manualValues||{},`${building}|${def.key}`)||!!src?.manualDefinitive;
  const cands=visibleUncertain().filter(o=>o.field===def.key&&(o.building===building||o.building==='Bâtiment unique')).sort((a,b)=>b.confidence-a.confidence);
  if(isBlank(v)&&!(reviewState.dismissed||[]).includes(`${building}|${def.key}`)){ const d=derivedProposal(row,def.key); if(d) cands.unshift({...d,building}); }
  const status=!isBlank(v)?(manual?'manual':'ok'):cands.length?'review':'missing';
  return {def,v,src,manual,cands,status};
}
// v2.9.0 — contrôle visuel du point géocodé (photo aérienne Géoportail, nouvel onglet).
function geoLinkHtml(building){ const row=state.result?.rows?.find(r=>r.building===building); const lat=Number(row?.latitude), lon=Number(row?.longitude);
  return Number.isFinite(lat)&&Number.isFinite(lon)&&row?.latitude!==''?` <a class="rv-maplink" href="${escapeHtml(mapLink(lat,lon))}" target="_blank" rel="noopener">Voir sur la carte ↗</a>`:''; }
// Propositions calculées depuis d'autres champs du même bâtiment (jamais retenues sans validation).
function derivedProposal(row,key){
  if(!row) return null; const y=Number(row.construction_year); const mk=(value,why)=>({synthetic:true,field:key,value,fileName:why,page:'',confidence:1,docId:'',excerpt:why});
  if(key==='built_before_1948'&&y>1000) return mk(y<1948?'Oui':'Non',`Déduit de l’année de construction (${y})`);
  if(key==='built_after_1948'&&y>1000) return mk(y>=1948?'Oui':'Non',`Déduit de l’année de construction (${y})`);
  if(key==='cep_gain'&&Number(row.cep_max)>0&&Number.isFinite(Number(row.cep))) return mk(Math.round((row.cep_max-row.cep)/row.cep_max*1000)/10,`(Cep Ref − Cep) / Cep Ref = (${row.cep_max} − ${row.cep}) / ${row.cep_max}`);
  if(key==='renovation'&&(row.cep_before!==undefined||row.ubat_before!==undefined)) return mk('Oui','Étude avec état initial (Cep / Ubat avant travaux)');
  return null;
}
function reviewBuildings(){ return (state.result?.rows||[]).map(r=>r.building); }
function reviewCompletion(building,profile){ const defs=REVIEW_GROUPS.filter(g=>!g.admin&&g.optional!==profile).flatMap(g=>reviewFields(g,profile)); const filled=defs.filter(d=>!isBlank(state.result?.rows?.find(x=>x.building===building)?.[d.key])).length; return {filled,total:defs.length,pct:defs.length?Math.round(filled/defs.length*100):0}; }
function setManualValue(building,field,raw,meta=null){
  const def=FIELD_MAP[field]; if(!def) return false; let value=String(raw??'').trim();
  if(def.type==='number'){ if(value===''){ return false; } const n=parseFrNumber(value); if(n===null){ toast(`« ${value} » n’est pas un nombre valable pour ${def.label}.`,'error'); return false; } value=n; }
  else if(field==='window_glazing') value=normalizeGlazingType(value)||value;
  if(value==='') return false;
  if(!confirmManualChange(building,field,value)) return false;
  const key=`${building}|${field}`, previous=state.result?.rows?.find(r=>r.building===building)?.[field];
  state.manualValues[key]=value; if(meta) state.manualSources[key]=meta; else delete state.manualSources[key];
  learn('manual_override',{building,field,label:def.label,previousValue:previous??null,newValue:value,source:meta?.method||'review_inline_edit'},activeProject());
  applyManualValues(); return true;
}
// v2.7.6 — seule une suppression manuelle libère un champ saisi/collé : l'analyse documentaire reprend alors la main.
// v2.8.0 — couche de sécurité : modifier ou supprimer une valeur issue d'une donnée manuelle demande une validation explicite.
function manualCurrent(building,field){
  const key=`${building}|${field}`; if(Object.prototype.hasOwnProperty.call(state.manualValues||{},key)) return {value:state.manualValues[key],source:state.manualSources?.[key]?.fileName||'Saisie manuelle'};
  const f=state.result?.finals?.find(o=>o.field===field&&o.building===building&&o.manualDefinitive); return f?{value:f.value,source:f.fileName||'Données manuelles'}:null;
}
function confirmManualChange(building,field,value,remove=false){
  const cur=manualCurrent(building,field); if(!cur||(!remove&&String(cur.value)===String(value))) return true;
  return confirm(`⚠️ Donnée manuelle — ${FIELD_MAP[field]?.label||field} (${building})\n\nValeur actuelle : « ${formatValue(cur.value)} » (${cur.source}).\n${remove?'La supprimer ? L’analyse des documents reprendra ce champ.':`La remplacer par « ${formatValue(value)} » ?`}\n\nOK = valider la modification · Annuler = conserver la valeur manuelle.`);
}
function removeManualValue(building,field){
  const p=activeProject(), key=`${building}|${field}`, same=b=>b===building||canonicalBuilding(b)===building||(b==='Bâtiment unique'&&(p.result?.rows||[]).length<=1);
  delete p.manualValues[key]; delete p.manualSources[key];
  for(const r of p.freePasteRows||[]) if(r.building&&same(r.building)&&r.values) delete r.values[field];
  for(const r of p.manualPasteRows||[]) if(same(String(r.values?.building||'Bâtiment unique').trim()||'Bâtiment unique')&&r.values) delete r.values[field];
  learn('manual_override',{building,field,label:FIELD_MAP[field]?.label||field,newValue:null,source:'manual_removed'},p);
}
function acceptCandidate(c){ if(c.synthetic){ setManualValue(c.building==='Bâtiment unique'?reviewState.building:(c.building||reviewState.building),c.field,c.value,{docId:'',fileName:'Valeur déduite',page:'',excerpt:c.excerpt,method:'manual:derived-validated',provenanceNote:c.excerpt}); return; } const tb=c.building==='Bâtiment unique'?reviewState.building:c.building; if(!confirmManualChange(tb,c.field,c.value)) return; const key=`${tb}|${c.field}`; state.manualValues[key]=c.value;
  state.manualSources[key]={docId:c.docId,fileName:c.fileName,page:c.page,excerpt:c.excerpt,method:'manual:uncertain-candidate-validated',provenanceNote:`Candidat ${Math.round(c.confidence*100)} % validé dans la revue.`};
  learn('uncertain_decision',{decision:'accept',building:c.building,field:c.field,label:FIELD_MAP[c.field]?.label||c.field,value:c.value,confidence:c.confidence,source:{fileName:c.fileName,page:c.page,method:c.method||'',excerpt:c.excerpt||''}},activeProject());
  applyManualValues(); }
function rejectCandidate(c){ if(c.synthetic){ reviewState.dismissed=[...new Set([...(reviewState.dismissed||[]),`${reviewState.building}|${c.field}`])]; return; } state.uncertainRejectedKeys=[...new Set([...(state.uncertainRejectedKeys||[]),uncertainKey(c)])]; learn('uncertain_decision',{decision:'reject',building:c.building,field:c.field,value:c.value,confidence:c.confidence,source:{fileName:c.fileName,page:c.page}},activeProject()); }
function copyToOtherBuildings(building,field){
  const row=state.result?.rows?.find(r=>r.building===building); const v=row?.[field]; if(isBlank(v)) return 0; let n=0;
  for(const b of reviewBuildings()) if(b!==building&&isBlank(state.result.rows.find(r=>r.building===b)?.[field])){ state.manualValues[`${b}|${field}`]=v; state.manualSources[`${b}|${field}`]={docId:'',fileName:'Copie entre bâtiments',page:'',excerpt:`Valeur reprise de ${building}`,method:'manual:copy-building',provenanceNote:`Copié depuis ${building}.`}; n++; }
  if(n){ learn('manual_copy_between_buildings',{field,from:building,count:n,value:v},activeProject()); applyManualValues(); } return n; }
function reviewAfterChange(msg){ renderReview(); renderOccurrences(); updateUxMirrors(); scheduleWorkspaceCheckpoint('revue',80); if(msg) toast(msg,'success'); }

function renderReview(){
  const wrap=$('#summaryView'); const r=state.result; if(!wrap||!r) return;
  const profile=projectProfile(); const buildings=reviewBuildings();
  if(!buildings.includes(reviewState.building)) reviewState.building=buildings[0]||'';
  const B=reviewState.building; const q=normLower(reviewState.query||''); const relB=reliabilityTable(r)[B]||{};
  const groups=REVIEW_GROUPS.map(g=>({...g,entries:reviewFields(g,profile).map(d=>reviewEntry(B,d))})).filter(g=>g.entries.length);
  const all=groups.filter(g=>!g.admin&&g.optional!==profile).flatMap(g=>g.entries); const count=s=>all.filter(e=>s.includes(e.status)).length;
  const pass=e=>(reviewState.filter==='all'||(reviewState.filter==='todo'&&['missing','review'].includes(e.status))||(reviewState.filter==='review'&&e.status==='review')||(reviewState.filter==='done'&&['ok','manual'].includes(e.status)))&&(!q||normLower(e.def.label).includes(q)||normLower(formatValue(e.v)).includes(q));
  const pill={ok:'Retenu',manual:'Saisi',review:'À vérifier',missing:'À compléter'};
  const srcText=e=>e.manual?(state.manualSources?.[`${B}|${e.def.key}`]?.fileName||e.src?.fileName||'Saisie manuelle'):e.src?`${e.src.fileName}${e.src.page?` · p. ${e.src.page}`:''}`:'';
  const conf=e=>e.src&&!e.manual&&Number.isFinite(e.src.confidence)?`<span class="rv-conf ${e.src.confidence>=.9?'high':'mid'}" title="Confiance">${Math.round(e.src.confidence*100)} %</span>`:'';
  const unit=d=>d.unit||(/thickness/.test(d.key)?'mm':/_r$/.test(d.key)?'m².K/W':/^ubat/.test(d.key)?'W/m².K':/^cep(?!_gain)/.test(d.key)?'kWhEP/m².an':/gain/.test(d.key)?'%':/^tic/.test(d.key)?'°C':d.key==='shab'?'m²':'');
  const rowHtml=e=>{ const k=e.def.key, editing=reviewState.editing===k; const u=unit(e.def);
    const value=editing?`<input class="rv-input" data-rv-input="${k}" value="${escapeHtml(isBlank(e.v)?'':String(e.v))}" placeholder="${escapeHtml(e.def.label)}" aria-label="Nouvelle valeur pour ${escapeHtml(e.def.label)}">`:(isBlank(e.v)?`<span class="rv-empty">${e.status==='review'?'Valeur proposée ci-dessous':'—'}</span>`:`<span class="rv-val">${escapeHtml(e.def.key==='construction_year'?String(e.v):formatValue(e.v))}</span>${u?`<span class="rv-unit">${escapeHtml(u)}</span>`:''}${k==='geocode_precision'?geoLinkHtml(B):''}`);
    const cands=e.status==='review'||(!editing&&e.cands.length&&e.status!=='ok'&&e.status!=='manual')?e.cands.slice(0,3).map((c,i)=>`<div class="rv-cand"><span class="rv-cand-val">${escapeHtml(k==='construction_year'?String(c.value):formatValue(c.value))}</span><span class="rv-cand-src">${escapeHtml(c.synthetic?c.fileName:`${c.fileName} · p. ${c.page} · ${Math.round(c.confidence*100)} %`)}</span><button type="button" class="rv-btn rv-accept" data-rv-accept="${k}" data-i="${i}">Valider</button><button type="button" class="rv-btn rv-ghost" data-rv-reject="${k}" data-i="${i}">Écarter</button>${c.synthetic?'':`<button type="button" class="rv-btn rv-ghost" data-rv-goto="${k}" data-i="${i}" title="Ouvrir la page du document">Voir</button>`}</div>`).join(''):'';
    return `<div class="rv-row st-${e.status}" tabindex="0" data-rv-field="${k}"><div class="rv-label">${escapeHtml(e.def.label)}</div><div class="rv-value${!editing&&!isBlank(e.v)?' '+cellTone(e.src,oddValue(k,e.v)):''}"${!editing&&oddValue(k,e.v)?` title="${escapeHtml(oddValue(k,e.v))}"`:''}>${value}</div><div class="rv-meta"><span class="rv-pill p-${e.status}">${pill[e.status]}</span>${!isBlank(e.v)&&relB[k]?`<span class="rv-rel rel-${relB[k]}" title="Fiabilité : ${escapeHtml(RELIABILITY[relB[k]].label)}">${escapeHtml(RELIABILITY[relB[k]].short)}</span>`:''}${conf(e)}<span class="rv-src" title="${escapeHtml(e.src?.provenanceNote||e.src?.excerpt||'')}">${escapeHtml(srcText(e))}</span></div>
      <div class="rv-actions">${editing?`<button type="button" class="rv-btn rv-accept" data-rv-save="${k}">Enregistrer</button><button type="button" class="rv-btn rv-ghost" data-rv-cancel="${k}">Annuler</button>`:`<button type="button" class="rv-btn" data-rv-edit="${k}" title="Saisir ou corriger (Entrée)">${isBlank(e.v)?'Saisir':'Modifier'}</button><button type="button" class="rv-btn rv-ghost" data-rv-doc="${k}" title="Surligner la valeur dans un document (D)">Dans le document</button>${e.manual?`<button type="button" class="rv-btn rv-ghost" data-rv-unset="${k}" title="Supprimer la donnée manuelle : l’analyse des documents reprend ce champ">Supprimer</button>`:''}${!isBlank(e.v)&&buildings.length>1?`<button type="button" class="rv-btn rv-ghost" data-rv-copy="${k}" title="Recopier cette valeur dans les bâtiments où elle manque">Copier aux autres</button>`:''}`}</div>${cands?`<div class="rv-cands">${cands}</div>`:''}</div>`; };
  const tabs=buildings.map(b=>{ const c=reviewCompletion(b,profile); return `<button type="button" class="rv-bld ${b===B?'active':''}" data-rv-building="${escapeHtml(b)}"><span>${escapeHtml(b.replace(/^Bâtiment\s+/,''))}</span><span class="rv-bld-bar" style="--p:${c.pct}%"></span><small>${c.filled}/${c.total}</small></button>`; }).join('');
  const comp=reviewCompletion(B,profile);
  const groupHtml=groups.map(g=>{ const shown=g.entries.filter(pass); if(!shown.length) return ''; const filled=g.entries.filter(e=>['ok','manual'].includes(e.status)).length;
    const body=shown.map(rowHtml).join(''); return g.admin||g.optional===profile?`<details class="rv-group rv-admin" data-rv-group="${escapeHtml(g.title)}" ${(reviewState.open||{})[g.title]||q?'open':''}><summary><h4>${g.title}</h4><span>${filled}/${g.entries.length}</span></summary>${body}</details>`:`<section class="rv-group"><header><h4>${g.title}</h4><span>${filled}/${g.entries.length}</span></header>${body}</section>`; }).join('');
  wrap.innerHTML=`<div class="rv">
    <div class="project-detail-banner"><div><h3>${escapeHtml(projectTitle(activeProject()))}</h3><small>${(activeProject().docs||[]).length} document(s) · ${buildings.length} bâtiment(s) · profil ${profile==='reno'?'rénovation':'construction neuve'}</small>${sfPerimeterChip(activeProject())}${sfCheckChip(activeProject())}${sfSwitchButton(activeProject())}</div><button id="detailBackOverview" type="button">← Synthèse projets</button></div>
    <div class="rv-buildings" role="tablist" aria-label="Bâtiments">${tabs}</div>
    <div class="rv-toolbar">
      <div class="rv-summary"><strong>${escapeHtml(B)}</strong><span>${comp.filled} champ${comp.filled>1?'s':''} renseigné${comp.filled>1?'s':''} sur ${comp.total}</span></div>
      <div class="rv-filters" role="group" aria-label="Filtrer les champs">${[['todo',`À compléter · ${count(['missing','review'])}`],['review',`À vérifier · ${count(['review'])}`],['done',`Renseignés · ${count(['ok','manual'])}`],['all','Tout']].map(([k,l])=>`<button type="button" class="rv-filter ${reviewState.filter===k?'active':''}" data-rv-filter="${k}">${l}</button>`).join('')}</div>
      <input id="rvSearch" class="rv-search" type="search" placeholder="Chercher un champ ou une valeur" value="${escapeHtml(reviewState.query||'')}" aria-label="Chercher un champ">
      <button type="button" class="btn secondary rv-manual" id="rvManualBtn" title="Ouvrir le document et renseigner les champs manquants un par un">Compléter depuis les documents</button>
    </div>
    <div class="rv-groups">${groupHtml||`<div class="rv-done"><strong>${reviewState.filter==='todo'?'Tout est renseigné pour ce bâtiment.':'Aucun champ ne correspond.'}</strong><span>${reviewState.filter==='todo'?'Passez au bâtiment suivant ou affichez « Tout » pour relire.':'Changez de filtre ou de recherche.'}</span></div>`}</div>
    <p class="rv-keys">Clavier : ↑ ↓ pour changer de champ · Entrée pour saisir · D pour le document · V pour valider la proposition · Échap pour annuler.</p>
  </div>`;
  // Tous les groupes affichés, y compris les groupes repliables (administratif, Carbone en rénovation…).
  const find=k=>groups.flatMap(g=>g.entries).find(e=>e.def.key===k);
  $$('#summaryView [data-rv-building]').forEach(b=>b.onclick=()=>{ reviewState.building=b.dataset.rvBuilding; reviewState.editing=''; renderReview(); });
  $$('#summaryView [data-rv-filter]').forEach(b=>b.onclick=()=>{ reviewState.filter=b.dataset.rvFilter; renderReview(); });
  const s=$('#rvSearch'); if(s){ s.oninput=()=>{ reviewState.query=s.value; const pos=s.selectionStart; renderReview(); const n=$('#rvSearch'); n.focus(); n.setSelectionRange(pos,pos); }; }
  $('#rvManualBtn').onclick=()=>openManualAnalysisFor(B,'');
  $$('#summaryView [data-rv-edit]').forEach(b=>b.onclick=()=>{ reviewState.editing=b.dataset.rvEdit; renderReview(); setTimeout(()=>{ const i=$(`#summaryView [data-rv-input="${reviewState.editing}"]`); i?.focus(); i?.select(); },0); });
  $$('#summaryView [data-rv-cancel]').forEach(b=>b.onclick=()=>{ reviewState.editing=''; renderReview(); });
  const save=k=>{ const i=$(`#summaryView [data-rv-input="${k}"]`); if(!i) return; if(setManualValue(B,k,i.value,{docId:'',fileName:'Saisie manuelle',page:'',excerpt:i.value,method:'manual:review-entry',provenanceNote:'Saisi dans la revue'})){ reviewState.editing=''; reviewAfterChange(`${FIELD_MAP[k].label} enregistré pour ${B}.`); focusReviewRow(k,1); } };
  $$('#summaryView [data-rv-save]').forEach(b=>b.onclick=()=>save(b.dataset.rvSave));
  $$('#summaryView [data-rv-input]').forEach(i=>i.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); save(i.dataset.rvInput); } else if(e.key==='Escape'){ e.preventDefault(); reviewState.editing=''; renderReview(); focusReviewRow(i.dataset.rvInput,0); } });
  $$('#summaryView [data-rv-doc]').forEach(b=>b.onclick=()=>{ const e=find(b.dataset.rvDoc); openManualAnalysisFor(B,b.dataset.rvDoc,e?.src?.docId||e?.cands?.[0]?.docId||'',e?.src?.page||e?.cands?.[0]?.page||null); });
  $$('#summaryView [data-rv-unset]').forEach(b=>b.onclick=()=>{ const k=b.dataset.rvUnset; if(!confirmManualChange(B,k,null,true)) return; removeManualValue(B,k); recomputeProject(''); reviewAfterChange(`${FIELD_MAP[k].label} : donnée manuelle supprimée, valeur reprise de l’analyse.`); focusReviewRow(k,0); });
  $$('#summaryView [data-rv-copy]').forEach(b=>b.onclick=()=>{ const n=copyToOtherBuildings(B,b.dataset.rvCopy); if(n) reviewAfterChange(`${FIELD_MAP[b.dataset.rvCopy].label} recopié dans ${n} bâtiment${n>1?'s':''}.`); else toast('Les autres bâtiments ont déjà une valeur pour ce champ.','info'); });
  $$('#summaryView [data-rv-accept]').forEach(b=>b.onclick=()=>{ const k=b.dataset.rvAccept; const c=find(k)?.cands?.[Number(b.dataset.i)];
    if(!c){ toast('Proposition introuvable : rechargez la revue.','warn'); renderReview(); return; }
    // La proposition est validée pour le bâtiment affiché et le champ de la ligne cliquée.
    acceptCandidate({...c,field:k,building:B});
    const applied=!isBlank(state.result?.rows?.find(r=>r.building===B)?.[k]);
    reviewAfterChange(applied?`${FIELD_MAP[k].label} validé : ${formatValue(c.value)}.`:''); if(!applied) toast(`${FIELD_MAP[k].label} : la valeur n’a pas pu être appliquée à ${B}.`,'error'); focusReviewRow(k,1); });
  $$('#summaryView [data-rv-reject]').forEach(b=>b.onclick=()=>{ const c=find(b.dataset.rvReject)?.cands?.[Number(b.dataset.i)]; if(c){ rejectCandidate(c); reviewAfterChange('Proposition écartée.'); focusReviewRow(c.field,0); } });
  $$('#summaryView [data-rv-goto]').forEach(b=>b.onclick=()=>{ const c=find(b.dataset.rvGoto)?.cands?.[Number(b.dataset.i)]; if(c) openManualAnalysisFor(B,c.field,c.docId,c.page); });
  $$('#summaryView .rv-admin').forEach(d=>d.ontoggle=()=>{ reviewState.open={...(reviewState.open||{}),[d.dataset.rvGroup]:d.open}; });
  $$('#summaryView .rv-row').forEach(row=>row.onkeydown=e=>{ if(e.target!==row) return; const k=row.dataset.rvField;
    if(e.key==='ArrowDown'||e.key==='j'){ e.preventDefault(); focusReviewRow(k,1); } else if(e.key==='ArrowUp'||e.key==='k'){ e.preventDefault(); focusReviewRow(k,-1); }
    else if(e.key==='Enter'){ e.preventDefault(); row.querySelector('[data-rv-edit]')?.click(); } else if(e.key==='d'||e.key==='D'){ e.preventDefault(); row.querySelector('[data-rv-doc]')?.click(); }
    else if(e.key==='v'||e.key==='V'){ e.preventDefault(); row.querySelector('[data-rv-accept]')?.click(); } });
  const back=$('#detailBackOverview'); if(back) back.onclick=showProjectsOverview; renderResultWorkspaceControls();
}
function focusReviewRow(field,delta){ setTimeout(()=>{ const rows=$$('#summaryView .rv-row'); let i=rows.findIndex(r=>r.dataset.rvField===field); if(i<0) i=delta>0?-1:0; const t=rows[Math.max(0,Math.min(rows.length-1,i+delta))]; t?.focus(); },0); }
// Analyse manuelle ciblée : bâtiment et champ présélectionnés, document et page de la source (ou du candidat) ouverts.
function openManualAnalysisFor(building,field,docId='',page=null){
  openManualAnalysisDialog(); if(!$('#betaErrorDialog')?.open) return;
  manualAnalysisState.building=building||manualAnalysisState.building; manualAnalysisState.filter='todo';
  if(field){ const sec=Object.entries(MANUAL_ANALYSIS_SECTIONS).find(([,c])=>c.families.has(FIELD_MAP[field]?.family))?.[0]; if(sec) manualAnalysisState.section=sec; manualAnalysisState.field=field; }
  else { const next=manualAnalysisNextField(''); if(next){ manualAnalysisState.section=next.section; manualAnalysisState.field=next.field; } }
  renderManualAnalysisSidebar(); if(docId) syncBetaLearningDocument(docId,page); }

let betaLearningSelection=null;
const betaPdfPreviewState={docId:'',pdf:null,loadingTask:null,renderTask:null,pageNo:1,mode:'native',renderToken:0,ocrWorker:null,ocrWords:[],viewport:null};

const MANUAL_ANALYSIS_SECTIONS={
  general:{label:'Généralités',families:new Set(['Administration','Programme','Localisation','Certification & exigences'])},
  thermal:{label:'Thermique',families:new Set(['Performance énergétique','Confort d’été','Systèmes','DPE','ENR'])},
  carbon:{label:'Carbone',families:new Set(['Carbone'])},
  envelope:{label:'Enveloppe',families:new Set(['Enveloppe'])}
};
let manualAnalysisState={building:'',section:'general',field:'',filter:'todo',chain:true,query:''};
function manualAnalysisMode(){ return $('#betaErrorDialog')?.dataset.mode==='manual'; }
function manualAnalysisBuildings(){
  const fromResult=(state.result?.rows||[]).map(r=>r.building).filter(Boolean);
  if(fromResult.length)return unique(fromResult);
  const fromDocs=state.docs.flatMap(d=>d.buildings?.names||[]).filter(Boolean);
  return unique(fromDocs.length?fromDocs:['Bâtiment unique']);
}
function manualAnalysisSectionOf(field){ const fam=FIELD_MAP[field]?.family; return Object.keys(MANUAL_ANALYSIS_SECTIONS).find(k=>MANUAL_ANALYSIS_SECTIONS[k].families.has(fam)); }
function manualAnalysisFields(section=manualAnalysisState.section,{all=false,search=!all}={}){
  const cfg=MANUAL_ANALYSIS_SECTIONS[section]||MANUAL_ANALYSIS_SECTIONS.general; const prof=projectProfile();
  // v2.4.1 — recherche : toutes les familles, libellé ou synonymes contenant le texte saisi (casse et accents ignorés).
  const q=search?normLower(manualAnalysisState.query||''):'';
  const defs=FIELD_DEFS.filter(f=>f.key!=='building'&&!f.hidden&&(q?manualAnalysisSectionOf(f.key):cfg.families.has(f.family))&&fieldInProfile(f.key,prof)&&(!q||normLower([f.label,...(f.tags||[])].join(' | ')).includes(q)));
  // v2.4.0 — « À compléter » : champs vides ou dont la valeur est seulement proposée (à vérifier), le champ actif restant visible.
  if(all||manualAnalysisState.filter==='all') return defs;
  return defs.filter(f=>f.key===manualAnalysisState.field||manualAnalysisNeeds(manualAnalysisState.building,f.key));
}
function manualAnalysisNeeds(building,field){ return isBlank(manualAnalysisCurrentValue(building,field)); }
function manualAnalysisCandidates(building,field){ return visibleUncertain().filter(o=>o.field===field&&(o.building===building||o.building==='Bâtiment unique')).sort((a,b)=>b.confidence-a.confidence); }
// Champ suivant à compléter (même bâtiment), en parcourant les familles dans l'ordre d'affichage : thermique et enveloppe d'abord.
function manualAnalysisNextField(current=manualAnalysisState.field){
  if(manualAnalysisState.query.trim()){ const list=manualAnalysisFields(manualAnalysisState.section,{all:true,search:true}); const f=list.slice(list.findIndex(x=>x.key===current)+1).find(x=>manualAnalysisNeeds(manualAnalysisState.building,x.key)); return f?{section:manualAnalysisSectionOf(f.key),field:f.key}:null; }
  const order=['thermal','envelope','general','carbon']; const start=Math.max(0,order.indexOf(manualAnalysisState.section)); const seq=[...order.slice(start),...order.slice(0,start)];
  let passed=!current;
  for(const sec of seq){ for(const f of manualAnalysisFields(sec,{all:true})){ if(f.key===current){ passed=true; continue; } if(passed&&manualAnalysisNeeds(manualAnalysisState.building,f.key)) return {section:sec,field:f.key}; } }
  return null;
}
function manualAnalysisCurrentValue(building,field){
  const key=`${building}|${field}`;
  if(Object.prototype.hasOwnProperty.call(state.manualValues||{},key))return state.manualValues[key];
  const row=state.result?.rows?.find(r=>r.building===building);
  return row?.[field];
}
function renderManualAnalysisSidebar(){
  const side=$('#manualAnalysisSidebar'); if(!side)return;
  const buildings=manualAnalysisBuildings();
  if(!buildings.includes(manualAnalysisState.building))manualAnalysisState.building=buildings[0]||'Bâtiment unique';
  if(!MANUAL_ANALYSIS_SECTIONS[manualAnalysisState.section])manualAnalysisState.section='general';
  const fields=manualAnalysisFields();
  if(manualAnalysisState.field&&!fields.some(f=>f.key===manualAnalysisState.field))manualAnalysisState.field='';
  const bt=$('#manualBuildingTabs'),st=$('#manualSectionTabs'),fb=$('#manualFieldButtons'),target=$('#manualSelectedTarget');
  const buildingCount=$('#manualBuildingCount'),direct=$('#manualDirectValue'),directApply=$('#manualDirectApply');
  if(buildingCount)buildingCount.textContent=`${buildings.length} bâtiment${buildings.length>1?'s':''}`;
  if(bt)bt.innerHTML=buildings.map((b,i)=>`<button type="button" class="manual-building-tab ${b===manualAnalysisState.building?'active':''}" data-building="${escapeHtml(b)}" title="${escapeHtml(b)}">${escapeHtml(b||`Bâtiment ${i+1}`)}</button>`).join('');
  if(st)st.innerHTML=Object.entries(MANUAL_ANALYSIS_SECTIONS).map(([key,cfg])=>`<button type="button" class="manual-section-tab ${key===manualAnalysisState.section?'active':''}" data-section="${key}">${escapeHtml(cfg.label)}</button>`).join('');
  if(fb)fb.innerHTML=fields.map(f=>{const v=manualAnalysisCurrentValue(manualAnalysisState.building,f.key),filled=!isBlank(v),cand=!filled&&manualAnalysisCandidates(manualAnalysisState.building,f.key)[0];return `<button type="button" class="manual-field-btn ${manualAnalysisState.field===f.key?'active':''} ${filled?'filled':''} ${cand?'has-cand':''}" data-field="${f.key}"><span>${escapeHtml(f.label)}</span><strong>${filled?escapeHtml(formatValue(v)):cand?`proposé : ${escapeHtml(formatValue(cand.value))}`:'À renseigner'}</strong></button>`;}).join('')||`<div class="empty-small">${manualAnalysisState.query.trim()?`Aucun champ ${manualAnalysisState.filter==='todo'?'à compléter ':''}ne contient « ${escapeHtml(manualAnalysisState.query.trim())} ».`:manualAnalysisState.filter==='todo'?'Tout est renseigné dans cette famille.':'Aucun champ dans cette famille.'}</div>`;
  const bar=$('#manualFilterBar'); if(bar){ const todo=manualAnalysisFields(manualAnalysisState.section,{all:true,search:true}).filter(f=>manualAnalysisNeeds(manualAnalysisState.building,f.key)).length;
    bar.innerHTML=`<div class="manual-filter-chips" role="group" aria-label="Champs affichés"><button type="button" class="manual-filter ${manualAnalysisState.filter==='todo'?'active':''}" data-mfilter="todo">À compléter ${manualAnalysisState.query.trim()?'· recherche':'dans cette famille'} · ${todo}</button><button type="button" class="manual-filter ${manualAnalysisState.filter==='all'?'active':''}" data-mfilter="all">Tous les champs</button></div><label class="manual-chain"><input type="checkbox" id="manualChain" ${manualAnalysisState.chain?'checked':''}> Passer au champ suivant après chaque saisie</label>`;
    bar.querySelectorAll('[data-mfilter]').forEach(b=>b.onclick=()=>{ manualAnalysisState.filter=b.dataset.mfilter; renderManualAnalysisSidebar(); }); const ch=$('#manualChain'); if(ch) ch.onchange=()=>{ manualAnalysisState.chain=ch.checked; }; }
  const cbox=$('#manualCandidates'); if(cbox){ const cs=manualAnalysisState.field&&isBlank(manualAnalysisCurrentValue(manualAnalysisState.building,manualAnalysisState.field))?manualAnalysisCandidates(manualAnalysisState.building,manualAnalysisState.field).slice(0,3):[];
    cbox.hidden=!cs.length; cbox.innerHTML=cs.length?`<span class="manual-cand-title">Proposé par l’analyse</span>${cs.map((c,i)=>`<div class="manual-cand"><strong>${escapeHtml(formatValue(c.value))}</strong><small>${escapeHtml(c.fileName)} · p. ${c.page} · ${Math.round(c.confidence*100)} %</small><button type="button" class="btn light" data-mcand-use="${i}">Utiliser</button><button type="button" class="btn light" data-mcand-go="${i}">Voir la page</button></div>`).join('')}`:'';
    cbox.querySelectorAll('[data-mcand-use]').forEach(b=>b.onclick=()=>{ const c=cs[Number(b.dataset.mcandUse)]; if(!c) return; acceptCandidate({...c,building:manualAnalysisState.building}); renderSummary(); manualAnalysisAdvance(`✓ ${FIELD_MAP[c.field]?.label} = ${formatValue(c.value)}`); });
    cbox.querySelectorAll('[data-mcand-go]').forEach(b=>b.onclick=()=>{ const c=cs[Number(b.dataset.mcandGo)]; if(c) syncBetaLearningDocument(c.docId,c.page); }); }
  const def=FIELD_MAP[manualAnalysisState.field];
  if(target)target.innerHTML=def?`<span>Cible active</span><strong>${escapeHtml(manualAnalysisState.building)} · ${escapeHtml(def.label)}</strong><small>Surlignez la valeur à gauche, cliquez une cellule Excel ou saisissez-la manuellement ci-dessous.</small>`:'<span>Cible active</span><strong>Sélectionnez une donnée à renseigner</strong><small>Puis utilisez le document ou la saisie manuelle.</small>';
  if(direct){
    direct.disabled=!def;
    direct.placeholder=def?`Saisir la valeur exacte pour « ${def.label} »`:'Choisissez d’abord un champ';
    if(def&&document.activeElement!==direct){const current=manualAnalysisCurrentValue(manualAnalysisState.building,manualAnalysisState.field);direct.value=(current!==undefined&&current!==null)?String(current):'';}
    if(!def)direct.value='';
  }
  if(directApply)directApply.disabled=!def;
  bt?.querySelectorAll('.manual-building-tab').forEach(b=>b.onclick=()=>{manualAnalysisState.building=b.dataset.building||'Bâtiment unique';manualAnalysisState.field='';renderManualAnalysisSidebar();});
  st?.querySelectorAll('.manual-section-tab').forEach(b=>b.onclick=()=>{manualAnalysisState.section=b.dataset.section||'thermal';manualAnalysisState.field='';renderManualAnalysisSidebar();});
  // ↑ ↓ : champ précédent / suivant de la liste.
  fb?.querySelectorAll('.manual-field-btn').forEach((b,i,all)=>b.onkeydown=e=>{ if(e.key!=='ArrowDown'&&e.key!=='ArrowUp') return; e.preventDefault(); const t=all[i+(e.key==='ArrowDown'?1:-1)]; if(t){ t.click(); setTimeout(()=>$(`#manualFieldButtons [data-field="${t.dataset.field}"]`)?.focus(),0); } });
  fb?.querySelectorAll('.manual-field-btn').forEach(b=>b.onclick=()=>{manualAnalysisState.field=b.dataset.field||'';manualAnalysisState.section=manualAnalysisSectionOf(manualAnalysisState.field)||manualAnalysisState.section;renderManualAnalysisSidebar();const feedback=$('#manualAnalysisFeedback');if(feedback){const d=FIELD_MAP[manualAnalysisState.field];feedback.textContent=d?`Prêt : surlignez « ${d.label} » dans le document ou saisissez directement la bonne valeur.`:'';feedback.className='manual-analysis-feedback';}setTimeout(()=>$('#manualDirectValue')?.select?.(),0);});
}
function manualAnalysisStoreValue(raw,{location=null,manualEntry=false}={}){
  if(!manualAnalysisMode())return false;
  const feedback=$('#manualAnalysisFeedback'),building=manualAnalysisState.building,field=manualAnalysisState.field,def=FIELD_MAP[field];
  if(!def){if(feedback){feedback.textContent='Choisissez d’abord une donnée à renseigner dans le panneau de droite.';feedback.className='manual-analysis-feedback warn';}return false;}
  const exact=String(raw??'').replace(/\s+/g,' ').trim();
  if(!exact){if(feedback){feedback.textContent='Saisissez ou sélectionnez une valeur avant de l’appliquer.';feedback.className='manual-analysis-feedback warn';}return false;}
  let value=exact;
  if(def.type==='number'){const n=betaParseCorrectedNumber(exact);if(n===null){if(feedback){feedback.textContent=`La valeur « ${exact} » ne contient pas de nombre exploitable pour ${def.label}.`;feedback.className='manual-analysis-feedback error';}return false;}value=n;}
  else if(field==='window_glazing')value=normalizeGlazingType(exact)||exact;
  const key=`${building}|${field}`,previous=manualAnalysisCurrentValue(building,field),loc=location?{...location}:null,doc=betaLearningDoc();
  state.manualValues[key]=value;
  state.manualSources[key]=manualEntry
    ? {docId:'',fileName:'Saisie manuelle',page:'',excerpt:exact,method:'manual:direct-entry',provenanceNote:'Analyse manuelle — valeur saisie directement'}
    : {docId:loc?.docId||doc?.id||'',fileName:loc?.document||doc?.name||'Analyse manuelle',page:loc?.page||Number($('#betaLearningPage')?.value)||1,excerpt:loc?.lineText||loc?.selectedText||exact,method:`manual:${loc?.selectionMode||'document-analysis'}`,provenanceNote:'Analyse manuelle par sélection documentaire'};
  applyManualValues();
  learn('manual_override',{building,field,label:def.label,previousValue:previous,newValue:value,source:manualEntry?'manual_direct_entry':'manual_document_analysis',highlight:loc},activeProject());
  // V2.2.8 — l'analyse manuelle alimente aussi la mémoire d'apprentissage.
  // Une saisie directe est journalisée comme correction fiable, mais n'enseigne pas
  // de position documentaire puisqu'aucune zone du document n'a été désignée.
  if(manualEntry){
    learn('manual_analysis_direct_value',{building,field,fieldLabel:def.label,previousValue:previous,newValue:value,enteredText:exact},activeProject());
  }else if(loc?.docType){
    const learnPayload={
      field,fieldLabel:def.label||field,building,
      docType:loc.docType,document:loc.document||doc?.name||'',page:loc.page||Number($('#betaLearningPage')?.value)||1,
      pageRatio:loc.pageRatio,lineIndex:loc.lineIndex,endLineIndex:loc.endLineIndex,lineRatio:loc.lineRatio,
      lineText:loc.lineText||'',beforeLine:loc.beforeLine||'',afterLine:loc.afterLine||'',selectedText:loc.selectedText||exact,
      selectionMode:loc.selectionMode||'manual-analysis',normalizedRects:loc.normalizedRects||[],bboxNormalized:loc.bboxNormalized||null,
      correctedValue:value,operation:learningPayloadBase(activeProject()).operation,source:'manual_analysis'
    };
    recordLearningEvent('parser_location_learning',learnPayload,activeProject())
      .then(async evt=>{
        await reinforceLearningLocation(learnPayload,{eventId:evt.id,createdAt:evt.createdAt,field,docType:loc.docType,building});
        scheduleJournalUiRefresh();
        renderLearningMemoryUi();
      })
      .catch(err=>console.warn('Manual analysis location learning failed',err));
  }
  scheduleWorkspaceCheckpoint(manualEntry?'analyse manuelle saisie directe':'analyse manuelle documentaire',80);
  renderManualAnalysisSidebar();
  renderSummary(); renderOccurrences();
  manualAnalysisAdvance(`✓ ${def.label} = ${formatValue(value)} · ${building}${manualEntry?' · saisie manuelle':''}`);
  return true;
}
function manualAnalysisAdvance(message){
  const feedback=$('#manualAnalysisFeedback'); let extra='';
  if(manualAnalysisState.chain){ const next=manualAnalysisNextField(); if(next){ manualAnalysisState.section=next.section; manualAnalysisState.field=next.field; extra=` · suivant : ${FIELD_MAP[next.field]?.label}`; } else extra=' · tous les champs de ce bâtiment sont renseignés'; }
  renderManualAnalysisSidebar(); if(feedback){ feedback.textContent=message+extra; feedback.className='manual-analysis-feedback ok'; }
  setTimeout(()=>{ const d=$('#manualDirectValue'); if(d&&!d.disabled){ d.focus(); d.select?.(); } },0);
}
function manualAnalysisAssignSelection(selectedText=betaLearningSelection?.selectedText||''){
  return manualAnalysisStoreValue(selectedText,{location:betaLearningSelection,manualEntry:false});
}
function manualAnalysisApplyDirectValue(){
  const input=$('#manualDirectValue');
  const ok=manualAnalysisStoreValue(input?.value||'',{manualEntry:true});
  if(ok)setTimeout(()=>input?.select?.(),0);
  return ok;
}
function openManualAnalysisDialog(){
  const docs=betaLearningDocs(),dlg=$('#betaErrorDialog');
  if(!dlg)return;
  if(!docs.length){toast('Ajoutez et lisez au moins un PDF ou tableur avant l’analyse manuelle.','warn');return;}
  dlg.dataset.mode='manual'; dlg.dataset.field=''; dlg.dataset.building='';
  $('#betaErrorTitle').textContent='Analyse manuelle du projet';
  $('#betaErrorIntro').textContent='Choisissez un bâtiment et un champ à droite, puis surlignez la valeur dans le PDF ou cliquez une cellule du tableur. La donnée est affectée immédiatement.';
  const correction=$('#betaCorrectionSidebar'),manual=$('#manualAnalysisSidebar'),submit=$('#betaErrorSubmit'),cancel=$('#betaErrorCancel');
  if(correction)correction.hidden=true;if(manual)manual.hidden=false;if(submit)submit.hidden=true;if(cancel)cancel.textContent='Terminer l’analyse manuelle';
  manualAnalysisState={building:manualAnalysisBuildings()[0]||'Bâtiment unique',section:'thermal',field:'',filter:manualAnalysisState.filter||'todo',chain:manualAnalysisState.chain!==false,query:''};
  const search=$('#manualFieldSearch');if(search){search.value='';search.oninput=()=>{manualAnalysisState.query=search.value;renderManualAnalysisSidebar();};search.onkeydown=e=>{if(e.key==='Escape'&&search.value){e.preventDefault();e.stopPropagation();search.value='';search.oninput();}else if(e.key==='Enter'){e.preventDefault();$('#manualFieldButtons .manual-field-btn')?.click();}};}
  const feedback=$('#manualAnalysisFeedback');if(feedback){feedback.textContent='Sélectionnez un champ à droite pour commencer.';feedback.className='manual-analysis-feedback';}
  const direct=$('#manualDirectValue'),directApply=$('#manualDirectApply');
  if(direct){direct.value='';direct.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();manualAnalysisApplyDirectValue();}};}
  if(directApply)directApply.onclick=manualAnalysisApplyDirectValue;
  betaLearningSelection=null;dlg.showModal();renderManualAnalysisSidebar();syncBetaLearningDocument(docs[0]?.id||'',null);
}
function setCorrectionDialogMode(){
  const dlg=$('#betaErrorDialog'),correction=$('#betaCorrectionSidebar'),manual=$('#manualAnalysisSidebar'),submit=$('#betaErrorSubmit'),cancel=$('#betaErrorCancel');
  if(dlg)dlg.dataset.mode='correction';if(correction)correction.hidden=false;if(manual)manual.hidden=true;if(submit)submit.hidden=false;if(cancel)cancel.textContent='Annuler';
}

// v3.13.0 — opérations rouvertes (archives, import massif) : le texte des pages n'est pas conservé ; les PDF retrouvables dans
// Box (clé d'import ou chemin relatif) sont quand même proposés et relus dans Box à l'affichage (fichier libéré à la fermeture).
function betaBoxReadable(d){ return !!d&&/\.pdf$/i.test(d.name||'')&&!d.read?.pages?.length&&(!!d._boxExtra||(boxSupported()&&!!(d.importKey||String(d.relativePath||'').includes('/')))); }
// v3.13.1 — opération rouverte sans liste de documents (cas le plus courant des archives : valeurs Salesforce) : les PDF du
// dossier Box de l'opération (Évaluation › CCTP / carbone / thermique, mêmes règles que « Charger depuis Box ») sont listés à
// l'ouverture de la fenêtre, pour lecture seule ; ils ne sont pas ajoutés à l'opération ni sauvegardés.
let betaBoxExtra={projectId:'',docs:[],state:''};
function betaLearningDocs(){ const p=activeProject(); const own=(p?.docs||[]).filter(d=>(d.status==='ready'&&d.read?.pages?.length)||betaBoxReadable(d)); return own.length||betaBoxExtra.projectId!==p?.id?own:betaBoxExtra.docs; }
async function betaLoadBoxOperationDocs(){
  const p=activeProject(); if(!p||!boxSupported()) return false; if(betaBoxExtra.projectId===p.id&&betaBoxExtra.state) return betaBoxExtra.state==='ok';
  const contract=boxContractKey(projectIdentity(p).contract||p.importContract||''); if(!contract) return false;
  betaBoxExtra={projectId:p.id,docs:[],state:'loading'}; betaPdfStatus(`Box : recherche du dossier du contrat ${contract}…`);
  try{
    let root=await boxSavedRoot(); if(!root||!(await boxEnsureAccess(root))){ toast('Choisissez le dossier « 1 BEE Contrats » (Box › 2 PRODUCTION EVALUATION) pour afficher les documents.','info'); root=await boxPickRoot(); }
    const op=await boxFindOperation(root,contract); if(!op||op.cancelled) throw new Error(`Aucun dossier pour le contrat ${contract} dans Box.`);
    const list=await boxListEvaluation(op); const label=Object.fromEntries(BOX_KINDS.map(k=>[k[0],k[1]]));
    const docs=(list.items||[]).filter(it=>/\.pdf$/i.test(it.name)&&it.file).map((it,i)=>({id:`box-${p.id}-${i}`,name:it.name,type:label[it.kind]||'Document',relativePath:it.path,file:it.file,status:'box',_boxExtra:true}));
    if(!docs.length) throw new Error(`Aucun PDF dans le dossier Évaluation de « ${op.name} ».`);
    betaBoxExtra={projectId:p.id,docs,state:'ok'}; return true;
  }catch(err){ betaBoxExtra={projectId:p.id,docs:[],state:'fail',error:err?.name==='AbortError'?'Choix du dossier Box annulé.':(err?.message||String(err))}; return false; }
}
function betaDocPages(doc){ return doc?.read?.pages?.length?doc.read.pages:(doc?._pdfPages?Array.from({length:doc._pdfPages},(_,i)=>({page:i+1})):[]); }
function betaLearningDoc(){ const id=$('#betaLearningDocument')?.value||''; return betaLearningDocs().find(d=>d.id===id)||null; }
function betaLearningIsPdf(doc){ return !!doc&&/\.pdf$/i.test(doc.name||''); }
function betaLearningIsSpreadsheet(doc){ return !!doc&&(doc.read?.kind==='spreadsheet'||/\.(xlsx?|xls)$/i.test(doc.name||'')); }
function betaExcelColumnLabel(index){ let n=Number(index)||0,out=''; do{out=String.fromCharCode(65+(n%26))+out;n=Math.floor(n/26)-1;}while(n>=0);return out; }
function betaSpreadsheetCellRef(rowIndex,colIndex){ return `${betaExcelColumnLabel(colIndex)}${Number(rowIndex)+1}`; }
function betaPdfStatus(message='',kind=''){ const el=$('#betaPdfStatus'); if(!el)return; el.textContent=message; el.className=`beta-pdf-status${kind?` ${kind}`:''}`; }
async function disposeBetaPdfPreview({keepOcr=false}={}){
  betaPdfPreviewState.renderToken++;
  try{betaPdfPreviewState.renderTask?.cancel?.();}catch{}
  betaPdfPreviewState.renderTask=null;
  if(betaPdfPreviewState.pdf){try{betaPdfPreviewState.pdf.cleanup?.();}catch{}try{await betaPdfPreviewState.pdf.destroy?.();}catch{}}
  else if(betaPdfPreviewState.loadingTask){try{await betaPdfPreviewState.loadingTask.destroy?.();}catch{}}
  betaPdfPreviewState.pdf=null; betaPdfPreviewState.loadingTask=null; betaPdfPreviewState.docId=''; betaPdfPreviewState.viewport=null; betaPdfPreviewState.ocrWords=[]; betaPdfPreviewState.mode='native';
  if(!keepOcr&&betaPdfPreviewState.ocrWorker){try{await betaPdfPreviewState.ocrWorker.terminate?.();}catch{} betaPdfPreviewState.ocrWorker=null;}
}
function betaPageLines(doc,pageNo){ const page=doc?.read?.pages?.find(p=>Number(p.page)===Number(pageNo)); return (page?.lines||[]).filter(l=>String(l.text||'').trim()); }
function betaSelectionContext(doc,pageNo,selectedText){
  const lines=betaPageLines(doc,pageNo),needle=normLower(selectedText).replace(/\s+/g,' ').trim();
  let pos=needle?lines.findIndex(l=>normLower(l.text||'').includes(needle)):-1;
  if(pos<0&&needle){const token=needle.split(/\s+/).find(t=>t.length>=3); if(token)pos=lines.findIndex(l=>normLower(l.text||'').includes(token));}
  const line=pos>=0?lines[pos]:null;
  return {lineIndex:line&&Number.isFinite(line.index)?line.index:(pos>=0?pos:null),lineCount:lines.length,lineText:line?.text||selectedText,beforeLine:pos>0?lines[pos-1]?.text||'':'',afterLine:pos>=0&&pos<lines.length-1?lines[pos+1]?.text||'':'',lineRatio:lines.length&&pos>=0?Math.round(((pos+1)/lines.length)*1000)/1000:null};
}
function betaClearSavedHighlight(){ const layer=$('#betaPdfHighlightLayer'); if(layer)layer.innerHTML=''; }
function betaDrawSavedHighlight(rects=[]){
  const layer=$('#betaPdfHighlightLayer'); if(!layer)return; layer.innerHTML='';
  for(const r of rects||[]){const el=document.createElement('div');el.className='beta-pdf-saved-highlight';el.style.left=`${r.x*100}%`;el.style.top=`${r.y*100}%`;el.style.width=`${r.w*100}%`;el.style.height=`${r.h*100}%`;layer.appendChild(el);}
}
function betaSetTextSpanGeometry(span,{left,top,width,height,angle=0}){
  span.style.left=`${left}px`; span.style.top=`${top}px`; span.style.height=`${Math.max(1,height)}px`; span.style.fontSize=`${Math.max(1,height)}px`; span.style.lineHeight='1'; span.style.transformOrigin='0 0';
  span.style.transform=`rotate(${angle}rad)`; span.style.width='auto';
  requestAnimationFrame(()=>{ if(!span.isConnected)return; const measured=Math.max(1,span.getBoundingClientRect().width); const sx=Math.max(.08,Math.min(12,width/measured)); span.style.transform=`rotate(${angle}rad) scaleX(${sx})`; });
}
function betaRenderNativeTextLayer(content,viewport){
  const layer=$('#betaPdfTextLayer'); if(!layer)return; layer.innerHTML=''; layer.dataset.mode='native';
  const styles=content?.styles||{};
  for(let i=0;i<(content?.items||[]).length;i++){
    const item=content.items[i]; if(!item?.str)continue;
    const tx=globalThis.pdfjsLib?.Util?.transform?globalThis.pdfjsLib.Util.transform(viewport.transform,item.transform):null; if(!tx)continue;
    const height=Math.max(1,Math.hypot(tx[2],tx[3])); const angle=Math.atan2(tx[1],tx[0]); const left=tx[4],top=tx[5]-height; const width=Math.max(1,Number(item.width||0)*viewport.scale);
    const span=document.createElement('span'); span.className='beta-pdf-text-item'; span.textContent=item.str; span.dataset.itemIndex=String(i); span.dataset.source='pdf';
    const font=styles[item.fontName]?.fontFamily; if(font)span.style.fontFamily=font;
    layer.appendChild(span); betaSetTextSpanGeometry(span,{left,top,width,height,angle});
  }
}
function flattenOcrWords(blocks=[]){
  const out=[];
  for(const block of blocks||[])for(const paragraph of block?.paragraphs||[])for(const line of paragraph?.lines||[])for(const word of line?.words||[]){if(String(word?.text||'').trim()&&word?.bbox)out.push(word);}
  return out;
}
function betaRenderOcrTextLayer(words,sourceWidth,sourceHeight,viewport){
  const layer=$('#betaPdfTextLayer'); if(!layer)return; layer.innerHTML=''; layer.dataset.mode='ocr';
  for(let i=0;i<(words||[]).length;i++){
    const word=words[i],b=word?.bbox; if(!b)continue; const text=String(word.text||'').trim(); if(!text)continue;
    const left=(b.x0/sourceWidth)*viewport.width,top=(b.y0/sourceHeight)*viewport.height,width=((b.x1-b.x0)/sourceWidth)*viewport.width,height=((b.y1-b.y0)/sourceHeight)*viewport.height;
    const span=document.createElement('span');span.className='beta-pdf-text-item beta-pdf-ocr-item';span.textContent=text;span.dataset.itemIndex=String(i);span.dataset.source='ocr';span.dataset.confidence=String(Number(word.confidence)||0);layer.appendChild(span);betaSetTextSpanGeometry(span,{left,top,width:Math.max(2,width),height:Math.max(4,height)});
  }
}
// v3.10.0 — documents de l'import massif (fichier non conservé) : relus dans Box au clic sur « Voir la page », puis libérés à la
// fermeture de la fenêtre de vérification (ou au changement de document) pour ne pas encombrer la mémoire.
async function boxLoadDocFile(doc){
  if(doc?.file) return true; if(!boxSupported()) return false;
  const p=state.projects.find(x=>(x.docs||[]).includes(doc))||activeProject();
  const loc=doc.importKey?{folder:p?.importFolder||'',rel:String(doc.importKey).split('|').slice(1).join('|'),contract:p?.importContract||String(doc.importKey).split('|')[0]}:{rel:doc.relativePath||'',contract:p?.importContract||''};
  if(!loc.rel||!loc.rel.includes('/')&&!loc.folder) return false;
  betaPdfStatus('Chargement du document depuis Box…');
  let root=await boxSavedRoot();
  if(!root||!(await boxEnsureAccess(root))){ toast('Choisissez le dossier « 1 BEE Contrats » (Box › 2 PRODUCTION EVALUATION) pour afficher le document.','info'); try{ root=await boxPickRoot(); }catch{ return false; } }
  const f=await boxOpenFile(root,loc); if(!f) return false;
  doc.file=f; doc._boxTransient=true; return true;
}
function releaseBoxLoadedFiles(keepId=''){ for(const p of state.projects) for(const d of p.docs||[]) if(d._boxTransient&&d.id!==keepId){ d.file=null; delete d._boxTransient; } }
async function betaEnsurePdf(doc){
  if(betaPdfPreviewState.pdf&&betaPdfPreviewState.docId===doc?.id)return betaPdfPreviewState.pdf;
  releaseBoxLoadedFiles(doc?.id||'');
  if(!doc?.file&&!(await boxLoadDocFile(doc))) throw new Error(doc?.importKey?'Document introuvable dans Box (dossier « 1 BEE Contrats ») : vérifiez que Box Drive est synchronisé.':'Le PDF doit être redéposé pour permettre le surlignage visuel.');
  if(!globalThis.pdfjsLib) throw new Error('PDF.js n’est pas chargé.');
  if(betaPdfPreviewState.pdf&&betaPdfPreviewState.docId===doc.id)return betaPdfPreviewState.pdf;
  await disposeBetaPdfPreview({keepOcr:true});
  const data=await doc.file.arrayBuffer(); const task=globalThis.pdfjsLib.getDocument({data}); betaPdfPreviewState.loadingTask=task; const pdf=await task.promise; betaPdfPreviewState.pdf=pdf; betaPdfPreviewState.loadingTask=null; betaPdfPreviewState.docId=doc.id; return pdf;
}
async function renderBetaPdfPage({forceMode='native'}={}){
  const doc=betaLearningDoc(),pageNo=Number($('#betaLearningPage')?.value)||1,stage=$('#betaPdfViewport'),pageWrap=$('#betaPdfPage'),canvas=$('#betaPdfCanvas'),textLayer=$('#betaPdfTextLayer'),fallback=$('#betaLearningText');
  betaLearningSelection=null; betaClearSavedHighlight(); const out=$('#betaLearningSelection'); if(out)out.textContent='Aucun surlignage sélectionné.';
  if(!doc||!stage||!pageWrap||!canvas||!textLayer||!fallback)return;
  fallback.hidden=true; fallback.classList.toggle('beta-spreadsheet-mode',betaLearningIsSpreadsheet(doc)); stage.hidden=false; textLayer.innerHTML=''; betaPdfStatus('Préparation de la page…');
  if(!betaLearningIsPdf(doc)){
    stage.hidden=true; fallback.hidden=false; renderBetaLearningTextFallback(doc,pageNo); betaPdfStatus(betaLearningIsSpreadsheet(doc)?'Mode tableur : cliquez une cellule ou sélectionnez son contenu.':'Mode texte : ce document n’est pas un PDF.','ok'); return;
  }
  if(!doc.file){ releaseBoxLoadedFiles(doc.id); let ok=false; try{ ok=await boxLoadDocFile(doc); }catch(err){ console.warn('Chargement Box',err); }
    if(betaLearningDoc()!==doc){ return; }
    if(!ok){ stage.hidden=true; fallback.hidden=false; fallback.innerHTML=`<div class="empty-small">${doc.importKey?'Document introuvable dans Box : vérifiez que Box Drive est synchronisé et que le dossier « 1 BEE Contrats » est bien choisi.':'Le PDF a été restauré depuis une session précédente. Redéposez le fichier pour surligner directement dans la page.'}</div>`; betaPdfStatus(doc.importKey?'Document Box introuvable':'PDF à redéposer','warn'); return; } }
  try{
    try{betaPdfPreviewState.renderTask?.cancel?.();}catch{} betaPdfPreviewState.renderTask=null;
    const pdf=await betaEnsurePdf(doc); const token=++betaPdfPreviewState.renderToken; const p=Math.min(Math.max(1,pageNo),pdf.numPages); betaPdfPreviewState.pageNo=p;
    const page=await pdf.getPage(p); const base=page.getViewport({scale:1}); const available=Math.max(520,Math.min(1500,(stage.clientWidth||1200)-28)); const scale=Math.max(.72,Math.min(2.15,available/base.width)); const viewport=page.getViewport({scale}); betaPdfPreviewState.viewport=viewport;
    const dpr=Math.min(2,globalThis.devicePixelRatio||1); canvas.width=Math.max(1,Math.round(viewport.width*dpr));canvas.height=Math.max(1,Math.round(viewport.height*dpr));canvas.style.width=`${viewport.width}px`;canvas.style.height=`${viewport.height}px`;pageWrap.style.width=`${viewport.width}px`;pageWrap.style.height=`${viewport.height}px`;textLayer.style.width=`${viewport.width}px`;textLayer.style.height=`${viewport.height}px`;const hl=$('#betaPdfHighlightLayer');if(hl){hl.style.width=`${viewport.width}px`;hl.style.height=`${viewport.height}px`;}
    const ctx=canvas.getContext('2d',{alpha:false});ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);const renderViewport=page.getViewport({scale:scale*dpr}); betaPdfPreviewState.renderTask=page.render({canvasContext:ctx,viewport:renderViewport,background:'white'});await betaPdfPreviewState.renderTask.promise;betaPdfPreviewState.renderTask=null;
    if(forceMode==='ocr'&&betaPdfPreviewState.ocrWords.length&&betaPdfPreviewState.mode==='ocr'){
      const dims=betaPdfPreviewState.ocrSourceDims||{width:canvas.width,height:canvas.height}; betaRenderOcrTextLayer(betaPdfPreviewState.ocrWords,dims.width,dims.height,viewport); betaPdfStatus(`OCR actif · ${betaPdfPreviewState.ocrWords.length} mots sélectionnables`,'ok');
    }else{
      const content=await page.getTextContent({includeMarkedContent:true}); betaRenderNativeTextLayer(content,viewport); betaPdfPreviewState.mode='native'; betaPdfPreviewState.ocrWords=[]; betaPdfStatus(`${content.items?.length||0} blocs texte PDF · surlignez directement dans la page`,'ok');
    }
    try{page.cleanup?.();}catch{}
  }catch(err){ if(err?.name==='RenderingCancelledException')return; console.error('Correction PDF preview',err); stage.hidden=true;fallback.hidden=false;renderBetaLearningTextFallback(doc,pageNo);betaPdfStatus(`Aperçu PDF impossible : ${err?.message||err}`,'error'); }
}
function betaSelectSpreadsheetCell(cell){
  if(!cell)return;
  const doc=betaLearningDoc(),pageNo=Number($('#betaLearningPage')?.value)||1,page=doc?.read?.pages?.find(p=>Number(p.page)===Number(pageNo))||doc?.read?.pages?.[0];
  const selectedText=String(cell.dataset.value??cell.textContent??'').trim(); if(!selectedText)return;
  const rowIndex=Number(cell.dataset.rowIndex),colIndex=Number(cell.dataset.colIndex),lineIndex=Number(cell.dataset.lineIndex); const lines=page?.lines||[]; const pos=lines.findIndex(l=>Number(l.index)===lineIndex); const line=pos>=0?lines[pos]:null; const cellRef=cell.dataset.cellRef||betaSpreadsheetCellRef(rowIndex,colIndex);
  $('#betaLearningText')?.querySelectorAll('.beta-spreadsheet-cell-selected').forEach(el=>el.classList.remove('beta-spreadsheet-cell-selected')); cell.classList.add('beta-spreadsheet-cell-selected');
  betaLearningSelection={docId:doc?.id||'',document:doc?.name||'',docType:doc?.type||'',page:pageNo,pageCount:doc?.read?.pages?.length||doc?._pdfPages||0,lineIndex:Number.isFinite(lineIndex)?lineIndex:null,endLineIndex:Number.isFinite(lineIndex)?lineIndex:null,lineCount:lines.length,selectedText,lineText:line?.text||selectedText,beforeLine:pos>0?lines[pos-1]?.text||'':'',afterLine:pos>=0&&pos<lines.length-1?lines[pos+1]?.text||'':'',pageRatio:(doc?.read?.pages?.length?Math.round((pageNo/doc.read.pages.length)*1000)/1000:null),lineRatio:lines.length&&pos>=0?Math.round(((pos+1)/lines.length)*1000)/1000:null,selectionMode:'spreadsheet-cell',cellRef,cellRow:Number.isFinite(rowIndex)?rowIndex+1:null,cellColumn:Number.isFinite(colIndex)?betaExcelColumnLabel(colIndex):'',normalizedRects:[],bboxNormalized:null};
  $('#betaLearningSelection').textContent=`Cellule ${cellRef} : « ${selectedText} » · ${doc?.name||''}${page?.sheet?` · ${page.sheet}`:''}`; betaSetExactValueFromSelection(selectedText); $('#betaErrorFeedback').textContent=''; manualAnalysisAssignSelection(selectedText);
}
function renderBetaSpreadsheetPreview(doc,pageNo){
  const box=$('#betaLearningText'); if(!box)return; const page=doc?.read?.pages?.find(p=>Number(p.page)===Number(pageNo))||doc?.read?.pages?.[0]; if(!page){box.innerHTML='<div class="empty-small">Aucune feuille exploitable.</div>';return;}
  const lines=(page.lines||[]).filter(l=>Array.isArray(l.cells)); if(!lines.length){renderBetaLearningTextFallback(doc,pageNo,true);return;}
  const maxCols=Math.min(120,Math.max(1,...lines.map(l=>Math.max(0,(l.cells||[]).length)))); const maxRows=1500; const shown=lines.slice(0,maxRows);
  const head=Array.from({length:maxCols},(_,c)=>`<th class="beta-sheet-col-head">${betaExcelColumnLabel(c)}</th>`).join('');
  const body=shown.map((line,visibleIndex)=>{const rowIndex=Number.isFinite(Number(line.index))?Number(line.index):visibleIndex; const cells=Array.from({length:maxCols},(_,c)=>{const raw=(line.cells||[])[c]??''; const value=String(raw); const ref=betaSpreadsheetCellRef(rowIndex,c); return `<td class="beta-spreadsheet-cell${value.trim()?'':' is-empty'}" data-row-index="${rowIndex}" data-col-index="${c}" data-line-index="${rowIndex}" data-cell-ref="${ref}" data-value="${escapeHtml(value)}" title="${escapeHtml(ref+(value?` · ${value}`:''))}">${escapeHtml(value)}</td>`;}).join(''); return `<tr><th class="beta-sheet-row-head">${rowIndex+1}</th>${cells}</tr>`;}).join('');
  const truncated=lines.length>maxRows||Math.max(...lines.map(l=>(l.cells||[]).length))>maxCols; box.innerHTML=`<div class="beta-spreadsheet-toolbar"><strong>${escapeHtml(page.sheet||`Feuille ${pageNo}`)}</strong><span>${shown.length} ligne${shown.length>1?'s':''} · ${maxCols} colonne${maxCols>1?'s':''}${truncated?' · aperçu limité':''}</span><small>Cliquez une cellule pour reprendre sa valeur exacte. Vous pouvez aussi sélectionner une partie du texte puis utiliser « Utiliser la sélection ».</small></div><div class="beta-spreadsheet-scroll"><table class="beta-spreadsheet-grid"><thead><tr><th class="beta-sheet-corner"></th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  box.querySelectorAll('.beta-spreadsheet-cell').forEach(cell=>cell.addEventListener('click',e=>{if(globalThis.getSelection?.()?.toString().trim())return;betaSelectSpreadsheetCell(cell);}));
}
function renderBetaLearningTextFallback(doc,pageNo,forceText=false){
  const textBox=$('#betaLearningText'); if(!textBox)return; if(!forceText&&betaLearningIsSpreadsheet(doc)){renderBetaSpreadsheetPreview(doc,pageNo);return;} const page=doc?.read?.pages?.find(p=>Number(p.page)===Number(pageNo))||doc?.read?.pages?.[0]; if(!page){textBox.innerHTML='<div class="empty-small">Aucun texte exploitable.</div>';return;}
  const lines=(page.lines||String(page.text||'').split(/\r?\n/).map((t,index)=>({text:t,index}))).filter(l=>String(l.text||'').trim()); textBox.innerHTML=lines.map((l,i)=>`<div class="beta-learning-line" data-line-index="${Number.isFinite(l.index)?l.index:i}">${escapeHtml(l.text||'')}</div>`).join('')||'<div class="empty-small">Aucun texte exploitable sur cette page.</div>';
}
function updateBetaPageNavState(){
  const select=$('#betaLearningPage'),prev=$('#betaPrevPage'),next=$('#betaNextPage');
  if(!select){if(prev)prev.disabled=true;if(next)next.disabled=true;return;}
  const idx=Math.max(0,select.selectedIndex);
  if(prev)prev.disabled=!select.options.length||idx<=0;
  if(next)next.disabled=!select.options.length||idx>=select.options.length-1;
}
async function changeBetaLearningPage(delta){
  const select=$('#betaLearningPage'); if(!select||!select.options.length)return;
  const idx=Math.max(0,select.selectedIndex),target=Math.min(select.options.length-1,Math.max(0,idx+delta));
  if(target===idx){updateBetaPageNavState();return;}
  select.selectedIndex=target;
  await renderBetaLearningPage();
  const stage=$('#betaPdfViewport'),fallback=$('#betaLearningText'); if(stage&&!stage.hidden)stage.scrollTop=0;if(fallback&&!fallback.hidden)fallback.scrollTop=0;
}
async function renderBetaLearningPage(){
  const doc=betaLearningDoc(),pageSelect=$('#betaLearningPage'),meta=$('#betaLearningMeta'),pdfTools=$('.beta-pdf-tools'); if(!doc||!pageSelect)return;
  if(betaBoxReadable(doc)&&!doc._pdfPages){ betaPdfStatus('Chargement du document depuis Box…'); try{ const pdf=await betaEnsurePdf(doc); doc._pdfPages=pdf.numPages; }catch(err){ if(betaLearningDoc()!==doc) return; const stage=$('#betaPdfViewport'),fb=$('#betaLearningText'); if(stage) stage.hidden=true; if(fb){ fb.hidden=false; fb.innerHTML=`<div class="empty-small">${escapeHtml(err?.message||'Document introuvable dans Box.')}</div>`; } pageSelect.innerHTML=''; betaPdfStatus('Document non chargé','warn'); return; } if(betaLearningDoc()!==doc) return; }
  const pages=betaDocPages(doc); const wanted=Number(pageSelect.dataset.want)||Number(pageSelect.value)||Number(pages[0]?.page)||1; delete pageSelect.dataset.want;
  pageSelect.innerHTML=pages.map(p=>`<option value="${Number(p.page)||1}" ${Number(p.page)===wanted?'selected':''}>${betaLearningIsSpreadsheet(doc)?'Feuille':'Page'} ${Number(p.page)||1}${p.sheet?` · ${escapeHtml(p.sheet)}`:''}</option>`).join(''); if([...pageSelect.options].some(o=>Number(o.value)===wanted))pageSelect.value=String(wanted);
  updateBetaPageNavState(); if(pdfTools)pdfTools.hidden=!betaLearningIsPdf(doc);
  const pageNo=Number(pageSelect.value)||1,page=pages.find(p=>Number(p.page)===pageNo)||pages[0]; if(meta)meta.textContent=betaLearningIsSpreadsheet(doc)?`${doc.name} · ${doc.type||'Tableur'} · feuille ${page?.sheet||pageNo} (${pageNo}/${pages.length})`:`${doc.name} · ${doc.type||'Document'} · page ${pageNo} / ${pages.length}`; betaPdfPreviewState.mode='native';betaPdfPreviewState.ocrWords=[];await renderBetaPdfPage({forceMode:'native'});
}
function syncBetaLearningDocument(preferredDocId='',preferredPage=null){
  const sel=$('#betaLearningDocument'); if(!sel)return; const docs=betaLearningDocs();
  if(!docs.length&&betaBoxExtra.projectId!==activeProject()?.id){ sel.innerHTML=''; betaPdfStatus('Recherche des documents de l’opération dans Box…'); betaLoadBoxOperationDocs().then(()=>{ if($('#betaErrorDialog')?.open){ syncBetaLearningDocument(preferredDocId,preferredPage); betaSetGoSource(betaGoSourceLast); } }); return; }
  if(!docs.length){ const fb=$('#betaLearningText'),stage=$('#betaPdfViewport'); if(stage) stage.hidden=true; if(fb){ fb.hidden=false; fb.innerHTML=`<div class="empty-small">${escapeHtml(betaBoxExtra.state==='fail'?betaBoxExtra.error:'Aucun document lisible pour cette opération.')}</div>`; } betaPdfStatus('Aucun document','warn'); return; } sel.innerHTML=docs.map(d=>`<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)} · ${escapeHtml(d.type||'Document')}${betaBoxReadable(d)?' · Box':''}</option>`).join(''); if(preferredDocId&&docs.some(d=>d.id===preferredDocId))sel.value=preferredDocId;else if(betaGoSourceLast?.fileName&&docs.some(d=>d.name===betaGoSourceLast.fileName))sel.value=docs.find(d=>d.name===betaGoSourceLast.fileName).id;else if(docs.length)sel.value=docs[0].id; const page=$('#betaLearningPage'); if(page&&preferredPage){ page.dataset.want=String(preferredPage); page.value=String(preferredPage); } renderBetaLearningPage(); // v3.12.0 : page voulue mémorisée (avant : perdue tant que la liste des pages n'était pas construite → ouverture en page 1)
}
function betaRangeRects(range,pageWrap){
  const pageRect=pageWrap.getBoundingClientRect(); if(!pageRect.width||!pageRect.height)return []; const rects=[];
  for(const r of range.getClientRects()){ if(r.width<1||r.height<1)continue; const x=Math.max(0,(r.left-pageRect.left)/pageRect.width),y=Math.max(0,(r.top-pageRect.top)/pageRect.height),w=Math.min(1-x,r.width/pageRect.width),h=Math.min(1-y,r.height/pageRect.height); if(w>0&&h>0)rects.push({x:Math.round(x*10000)/10000,y:Math.round(y*10000)/10000,w:Math.round(w*10000)/10000,h:Math.round(h*10000)/10000}); }
  return rects.slice(0,24);
}
function betaExactValueFromHighlight(selectedText,def){
  const exact=String(selectedText??'').replace(/\s+/g,' ').trim();
  if(!exact)return '';
  // « Valeur exacte » doit refléter le surlignage tel quel. La conversion métier
  // d'un champ numérique se fait seulement à la validation.
  return exact;
}
function betaParseCorrectedNumber(raw){
  const direct=parseFrNumber(raw); if(direct!==null)return direct;
  const txt=String(raw??'').replace(/\u00a0/g,' ');
  // Les unités (m², W/m².K, etc.) peuvent contenir d'autres chiffres : on prend
  // le premier nombre réellement surligné au lieu de concaténer tous les chiffres.
  const m=txt.match(/[+\-−]?\s*\d+(?:[\s\u00a0]\d{3})*(?:[.,]\d+)?/);
  if(!m)return null;
  return parseFrNumber(m[0].replace('−','-'));
}
function betaSetExactValueFromSelection(selectedText){
  const input=$('#betaErrorCorrectValue'),hint=$('#betaExactValueHint'),def=FIELD_MAP[$('#betaErrorDialog')?.dataset.field||''];
  if(!input)return;
  const exact=betaExactValueFromHighlight(selectedText,def);
  input.value=exact;
  input.classList.toggle('beta-value-from-highlight',!!exact);
  input.dataset.fromHighlight=exact?'1':'0';
  if(hint){hint.textContent=exact?`Valeur reprise du surlignage : « ${exact} »`:'Aucune valeur sélectionnée.';hint.classList.toggle('ok',!!exact);}
}
function captureBetaLearningSelection(){
  const doc=betaLearningDoc(),pageNo=Number($('#betaLearningPage')?.value)||1,selection=globalThis.getSelection?.(),pdfLayer=$('#betaPdfTextLayer'),fallback=$('#betaLearningText'),pageWrap=$('#betaPdfPage');
  if(!selection||selection.rangeCount<1||selection.isCollapsed){if(betaLearningIsSpreadsheet(doc)&&betaLearningSelection?.selectionMode==='spreadsheet-cell'){betaSetExactValueFromSelection(betaLearningSelection.selectedText);manualAnalysisAssignSelection(betaLearningSelection.selectedText);return;}$('#betaErrorFeedback').textContent=betaLearningIsSpreadsheet(doc)?'Cliquez une cellule ou sélectionnez la donnée correcte dans le tableur.':'Surlignez d’abord la donnée correcte directement dans la page PDF.';return;}
  const range=selection.getRangeAt(0),insidePdf=pdfLayer&&!pdfLayer.hidden&&pdfLayer.contains(range.commonAncestorContainer),insideFallback=fallback&&!fallback.hidden&&fallback.contains(range.commonAncestorContainer); if(!insidePdf&&!insideFallback){$('#betaErrorFeedback').textContent='Le surlignage doit être fait dans l’aperçu du document.';return;}
  const selectedText=selection.toString().replace(/\s+/g,' ').trim(); if(!selectedText){$('#betaErrorFeedback').textContent='Le surlignage est vide.';return;} const ctx=betaSelectionContext(doc,pageNo,selectedText); let rects=[];
  if(insidePdf&&pageWrap)rects=betaRangeRects(range,pageWrap);
  const bbox=rects.length?{x:Math.min(...rects.map(r=>r.x)),y:Math.min(...rects.map(r=>r.y)),x2:Math.max(...rects.map(r=>r.x+r.w)),y2:Math.max(...rects.map(r=>r.y+r.h))}:null;
  betaLearningSelection={docId:doc?.id||'',document:doc?.name||'',docType:doc?.type||'',page:pageNo,pageCount:doc?.read?.pages?.length||doc?._pdfPages||0,lineIndex:ctx.lineIndex,endLineIndex:ctx.lineIndex,lineCount:ctx.lineCount,selectedText,lineText:ctx.lineText,beforeLine:ctx.beforeLine,afterLine:ctx.afterLine,pageRatio:(doc?.read?.pages?.length?Math.round((pageNo/doc.read.pages.length)*1000)/1000:null),lineRatio:ctx.lineRatio,selectionMode:insidePdf?(betaPdfPreviewState.mode==='ocr'?'ocr':'pdf-text'):(betaLearningIsSpreadsheet(doc)?'spreadsheet-text':'text-fallback'),normalizedRects:rects,bboxNormalized:bbox?{x:bbox.x,y:bbox.y,w:Math.max(0,bbox.x2-bbox.x),h:Math.max(0,bbox.y2-bbox.y)}:null};
  if(rects.length)betaDrawSavedHighlight(rects);
  $('#betaLearningSelection').textContent=`Surligné : « ${selectedText} » · ${doc?.name||''} · p.${pageNo}${insidePdf?` · ${betaLearningSelection.selectionMode==='ocr'?'OCR':'texte PDF'}`:''}`;
  betaSetExactValueFromSelection(selectedText);
  manualAnalysisAssignSelection(selectedText);
  $('#betaErrorFeedback').textContent='';
}
async function betaEnsureOcrWorker(){
  if(betaPdfPreviewState.ocrWorker)return betaPdfPreviewState.ocrWorker; if(!globalThis.Tesseract?.createWorker)throw new Error('Tesseract.js n’est pas chargé.'); betaPdfStatus('Initialisation OCR…'); betaPdfPreviewState.ocrWorker=await globalThis.Tesseract.createWorker('fra+eng',1,{logger:m=>{if(m?.status==='recognizing text'&&Number.isFinite(m.progress))betaPdfStatus(`OCR de la page · ${Math.round(m.progress*100)} %`);}}); return betaPdfPreviewState.ocrWorker;
}
async function runBetaPageOcr(){
  const doc=betaLearningDoc(),pageNo=Number($('#betaLearningPage')?.value)||1;if(!doc||!betaLearningIsPdf(doc)){betaPdfStatus('OCR disponible uniquement pour les PDF.','warn');return;} const btn=$('#betaRunPageOcr');if(btn){btn.disabled=true;btn.textContent='OCR en cours…';}
  try{
    const pdf=await betaEnsurePdf(doc),page=await pdf.getPage(pageNo),base=page.getViewport({scale:1}),maxPixels=6500000,scale=Math.min(2.15,Math.sqrt(maxPixels/Math.max(1,base.width*base.height))),vp=page.getViewport({scale:Math.max(1.45,scale)}),ocrCanvas=document.createElement('canvas');ocrCanvas.width=Math.max(1,Math.round(vp.width));ocrCanvas.height=Math.max(1,Math.round(vp.height));const ctx=ocrCanvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,ocrCanvas.width,ocrCanvas.height);await page.render({canvasContext:ctx,viewport:vp,background:'white'}).promise; const worker=await betaEnsureOcrWorker(); betaPdfStatus('OCR de la page…'); const ret=await worker.recognize(ocrCanvas,{}, {text:true,blocks:true}); const words=flattenOcrWords(ret?.data?.blocks||[]); if(!words.length)throw new Error('Aucun mot exploitable détecté par OCR sur cette page.'); betaPdfPreviewState.mode='ocr';betaPdfPreviewState.ocrWords=words;betaPdfPreviewState.ocrSourceDims={width:ocrCanvas.width,height:ocrCanvas.height}; const viewport=betaPdfPreviewState.viewport; if(viewport)betaRenderOcrTextLayer(words,ocrCanvas.width,ocrCanvas.height,viewport);betaPdfStatus(`OCR actif · ${words.length} mots sélectionnables`,'ok');betaLearningSelection=null;betaClearSavedHighlight();$('#betaLearningSelection').textContent='Aucun surlignage sélectionné.';ocrCanvas.width=1;ocrCanvas.height=1;try{page.cleanup?.();}catch{}
  }catch(err){console.error('OCR correction page',err);betaPdfStatus(`OCR impossible : ${err?.message||err}`,'error');}
  finally{if(btn){btn.disabled=false;btn.textContent='OCR cette page';}}
}
async function restoreBetaNativeText(){ betaPdfPreviewState.mode='native';betaPdfPreviewState.ocrWords=[];await renderBetaPdfPage({forceMode:'native'}); }
function openBetaErrorDialog(building,field){
  setCorrectionDialogMode();
  if(!ownerBetaEnabled()||!state.result)return; const def=FIELD_MAP[field],ctx=betaResultContext(building,field),dlg=$('#betaErrorDialog'); if(!def||!ctx.row||!dlg)return; const src=ctx.source||{},missing=ctx.value===undefined||ctx.value===null||ctx.value===''; $('#betaErrorTitle').textContent=missing?'Renseigner une donnée manquante':'Corriger une donnée'; $('#betaErrorIntro').textContent=missing?'Choisissez la pièce puis surlignez directement la donnée correcte dans la page PDF. Utilisez l’OCR uniquement si la couche texte du PDF est mauvaise.':'Choisissez la pièce puis surlignez directement la bonne donnée dans la page PDF. ExtracTerre mémorisera le texte et sa position exacte.'; $('#betaErrorField').textContent=def.label||field;$('#betaErrorBuilding').textContent=building||'Bâtiment unique';$('#betaErrorDetected').textContent=missing?'Donnée vide':formatValue(ctx.value);$('#betaErrorSource').textContent=src.fileName?`${src.fileName}${src.page?` · p.${src.page}`:''}${Number.isFinite(src.confidence)?` · ${Math.round(src.confidence*100)} %`:''}`:'Aucune source retenue';$('#betaErrorExcerpt').textContent=src.excerpt||'Aucun extrait source disponible.';betaSetExactValueFromSelection('');$('#betaErrorReason').value=missing?'missing_data':'wrong_value';$('#betaErrorComment').value='';$('#betaApplyCorrection').checked=true;$('#betaErrorFeedback').textContent='';dlg.dataset.building=building;dlg.dataset.field=field;dlg.dataset.wasMissing=missing?'1':'0';betaLearningSelection=null;dlg.showModal();const gs={...src,_value:missing?null:ctx.value,_label:def.label||field};betaGoSourceLast=gs;betaSearch={key:'',hits:[],i:-1};syncBetaLearningDocument(src.docId||'',src.page||null);betaSetGoSource(gs);
}
// v3.12.0 — « Voir la page » : revient au document et à la page d'où vient la valeur actuelle (bouton masqué sans source).
let betaGoSourceLast=null;
// v3.13.2 — valeur sans document source (export Salesforce : ni pièce ni page connues) : le bouton devient « Chercher la valeur
// dans les documents » ; la valeur est cherchée dans le texte des PDF listés (en local), pages mentionnant le champ en premier,
// puis chaque clic passe à l'occurrence suivante.
let betaSearch={key:'',hits:[],i:-1};
function betaValuePattern(v){
  if(typeof v==='number'&&Number.isFinite(v)){ const neg=v<0, a=Math.abs(v); let [ip,dp='']=String(+a.toFixed(6)).split('.'); const groups=[]; for(let k=ip.length;k>0;k-=3) groups.unshift(ip.slice(Math.max(0,k-3),k));
    const intRe=groups.join('[\\s.\\u00a0\\u202f]?'), decRe=dp?`\\s*[.,]\\s*${dp}0*`:'(?:\\s*[.,]\\s*0+)?';
    return new RegExp(`(?<![\\d.,])${neg?'[-−–]\\s*':''}${intRe}${decRe}(?![\\d])(?![.,]\\d)`); }
  const t=String(v??'').trim(); if(t.length<3) return null; return new RegExp(betaNormText(t).replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s*'),'i');
}
function betaNormText(t){ return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\u00a0\u202f]/g,' ').toLowerCase(); }
async function betaSearchValue(){
  const src=betaGoSourceLast||{}, b=$('#betaErrorGoSource'), docs=betaLearningDocs().filter(d=>betaLearningIsPdf(d)); const re=betaValuePattern(src._value); if(!b||!re||!docs.length) return;
  const key=`${src._value}|${docs.map(d=>d.id).join(',')}`;
  if(betaSearch.key!==key){
    b.disabled=true; const words=betaNormText(src._label).split(/[^a-z0-9]+/).filter(w=>w.length>=4); const hits=[];
    try{ for(const [k,d] of docs.entries()){ b.textContent=`🔎 Recherche… (${k+1}/${docs.length})`; const pdf=await betaEnsurePdf(d);
        for(let pg=1;pg<=Math.min(pdf.numPages,400)&&hits.length<50;pg++){ const tc=await (await pdf.getPage(pg)).getTextContent(); const txt=betaNormText(tc.items.map(x=>x.str).join(' '));
          if(re.test(txt)) hits.push({docId:d.id,page:pg,score:words.filter(w=>txt.includes(w)).length}); } } }
    catch(err){ console.warn('Recherche de la valeur',err); }
    b.disabled=false; hits.sort((x,y)=>y.score-x.score); betaSearch={key,hits,i:-1};
    if(!hits.length){ b.textContent='🔎 Valeur introuvable dans les PDF'; b.title='La valeur n’apparaît telle quelle dans aucun PDF listé (elle peut être calculée, arrondie ou dans un scan).'; toast('Valeur introuvable dans les PDF de l’opération.','warn'); return; } }
  if(!betaSearch.hits.length) return; betaSearch.i=(betaSearch.i+1)%betaSearch.hits.length; const h=betaSearch.hits[betaSearch.i];
  syncBetaLearningDocument(h.docId,h.page); b.textContent=betaSearch.hits.length>1?`🔎 Occurrence ${betaSearch.i+1}/${betaSearch.hits.length} · suivante`:'🔎 Valeur trouvée · revoir la page'; b.title=`Page ${h.page} de ${docs.find(d=>d.id===h.docId)?.name||'la pièce'}`;
}
function betaSetGoSource(src){ betaGoSourceLast=src||null; const b=$('#betaErrorGoSource'); if(!b) return; const docs=betaLearningDocs(); const hit=(src?.docId&&docs.find(d=>d.id===src.docId))||(src?.fileName&&docs.find(d=>d.name===src.fileName))||null; const ok=!!hit; const searchable=!ok&&!!betaValuePattern(src?._value)&&docs.some(d=>betaLearningIsPdf(d)); b.hidden=!ok&&!searchable; b.dataset.mode=ok?'go':(searchable?'search':''); if(searchable){ b.dataset.docId=''; b.dataset.page=''; if(!betaSearch.hits.length) b.textContent='🔎 Chercher la valeur dans les documents'; b.title='La valeur vient de Salesforce : aucune page source connue. Cherche la valeur dans les PDF listés.'; return; } b.textContent='📄 Voir la page'; b.dataset.docId=ok?hit.id:''; b.dataset.page=ok&&src.page?String(src.page):''; b.title=ok?`Afficher ${src.fileName||'le document'}${src.page?` à la page ${src.page}`:''}`:''; }
function closeBetaErrorDialog(){ const dlg=$('#betaErrorDialog');if(dlg?.open)dlg.close();betaLearningSelection=null;disposeBetaPdfPreview();releaseBoxLoadedFiles();if(betaBoxExtra.state!=='loading')betaBoxExtra={projectId:'',docs:[],state:''};setCorrectionDialogMode(); }
async function submitBetaError(){
  if(!ownerBetaEnabled())return; const dlg=$('#betaErrorDialog'),building=dlg?.dataset.building||'',field=dlg?.dataset.field||'',def=FIELD_MAP[field],ctx=betaResultContext(building,field);if(!dlg||!def||!ctx.row)return; const raw=($('#betaErrorCorrectValue')?.value||'').trim();let correctedValue=null,hasCorrection=!!raw;if(hasCorrection){if(def.type==='number'){const n=betaParseCorrectedNumber(raw);if(n===null){$('#betaErrorFeedback').textContent='La bonne valeur doit être numérique pour ce champ.';return;}correctedValue=n;}else correctedValue=field==='window_glazing'?(normalizeGlazingType(raw)||raw):raw;}if(!hasCorrection&&dlg.dataset.wasMissing==='1'){ $('#betaErrorFeedback').textContent='Pour renseigner une donnée vide, surlignez ou saisissez la bonne valeur.';return;} const src=ctx.source||{},chosenDoc=betaLearningDoc(),reason=$('#betaErrorReason')?.value||'other',comment=($('#betaErrorComment')?.value||'').trim(),loc=betaLearningSelection?{...betaLearningSelection}:null;
  const payload={beta:true,learningLocation:true,field,fieldLabel:def.label||field,building,wasMissing:dlg.dataset.wasMissing==='1',detectedValue:ctx.value??null,correctedValue:hasCorrection?correctedValue:null,hasCorrectedValue:hasCorrection,reason,comment,sourceDocument:src.fileName||'',sourceDocId:src.docId||'',sourcePage:src.page||null,sourceConfidence:Number.isFinite(src.confidence)?src.confidence:null,sourceMethod:src.method||'',sourceExcerpt:src.excerpt||'',sourceBuilding:src.originalBuilding||src.building||'',selectedSourceDocument:loc?.document||chosenDoc?.name||'',selectedSourceDocId:loc?.docId||chosenDoc?.id||'',selectedSourceDocType:loc?.docType||chosenDoc?.type||'',selectedSourcePage:loc?.page||Number($('#betaLearningPage')?.value)||null,highlight:loc,operation:activeProject()?.operationName||state.result?.operation||'',resultView:activeProject()?.resultView||'generic'};
  try{
    await recordLearningEvent(dlg.dataset.wasMissing==='1'?'beta_missing_data_location':'beta_result_error',payload,activeProject());
    if(loc){const learnPayload={field,fieldLabel:def.label||field,building,docType:loc.docType,document:loc.document,page:loc.page,pageRatio:loc.pageRatio,lineIndex:loc.lineIndex,lineRatio:loc.lineRatio,lineText:loc.lineText,beforeLine:loc.beforeLine,afterLine:loc.afterLine,selectedText:loc.selectedText,selectionMode:loc.selectionMode,normalizedRects:loc.normalizedRects,bboxNormalized:loc.bboxNormalized,correctedValue:hasCorrection?correctedValue:null,operation:payload.operation};const evt=await recordLearningEvent('parser_location_learning',learnPayload,activeProject());await reinforceLearningLocation(learnPayload,{eventId:evt.id,createdAt:evt.createdAt,field,docType:loc.docType,building});}
    const negativeReasons=new Set(['wrong_source','wrong_building','false_positive']),srcDoc=state.docs.find(d=>d.id===src.docId);if(dlg.dataset.wasMissing!=='1'&&negativeReasons.has(reason)&&src.docId&&srcDoc?.type){const rejectPayload={field,fieldLabel:def.label||field,building,docType:srcDoc.type,document:src.fileName||srcDoc.name,page:src.page||null,lineText:src.excerpt||'',selectedText:String(ctx.value??''),reason,operation:payload.operation};const evt=await recordLearningEvent('parser_location_rejection',rejectPayload,activeProject());await penalizeLearningLocation(rejectPayload,{eventId:evt.id,createdAt:evt.createdAt,field,docType:srcDoc.type,building});}
    if(hasCorrection&&$('#betaApplyCorrection')?.checked&&confirmManualChange(building,field,correctedValue)){const key=`${building}|${field}`,previous=ctx.value;state.manualValues[key]=correctedValue;state.manualSources[key]={docId:loc?.docId||chosenDoc?.id||src.docId||'',fileName:loc?.document||chosenDoc?.name||src.fileName||'Correction bêta',page:loc?.page||Number($('#betaLearningPage')?.value)||src.page||1,excerpt:loc?.lineText||loc?.selectedText||src.excerpt||'',method:`manual:${loc?.selectionMode||'highlight-learning'}`,provenanceNote:`Correction propriétaire par sélection documentaire — ${reason}`};applyManualValues();learn('manual_override',{building,field,previousValue:previous,newValue:correctedValue,source:betaLearningIsSpreadsheet(chosenDoc)?'spreadsheet_selection_learning':'pdf_highlight_learning',reason,highlight:loc},activeProject());refreshEconomic();scheduleWorkspaceCheckpoint('correction par sélection documentaire',80);}
    closeBetaErrorDialog();renderSummary();scheduleJournalUiRefresh();renderLearningMemoryUi();toast(dlg.dataset.wasMissing==='1'?'Donnée ajoutée et emplacement mémorisé.':'Correction appliquée et emplacement mémorisé.','success');
  }catch(err){$('#betaErrorFeedback').textContent=`Enregistrement impossible : ${err?.message||err}`;}
}

function rerunWithBuildingLinks(message='Regroupement des bâtiments mis à jour.'){
  const valid=state.docs.filter(d=>d.status==='ready'); if((!valid.length&&!state.manualPasteRows.length&&!hasRetainedData())||!state.result) return;
  state.result=analyzeDocuments(valid,state.rules,$('#operationName').value.trim(),effectiveBuildingOverrides(),manualPasteOccurrences()); applyDeletedBuildings(activeProject()); state.result.documentsCount=valid.length; applyManualValues(); refreshEconomic(); state.projectTags=buildProjectTags(valid,state.result,state.manualTags); state.selfTests=runSelfTests(); renderAll(); scheduleWorkspaceCheckpoint('regroupement bâtiments',80); toast(message,'success');
}

function mergeSelectedBuildings(names){
  names=[...new Set((names||[]).filter(Boolean))]; if(names.length<2){ toast('Sélectionnez au moins deux lignes bâtiment.','warn'); return; }
  const authoritative=names.find(n=>(state.result?.authoritativeBuildings||[]).includes(n));
  // v2.19.0 — nom proposé : le RSET, sinon le plus court (« Bâtiment 1 » plutôt que « Bâtiment 1 Est »).
  const suggested=authoritative||names.slice().sort((a,b)=>a.length-b.length)[0];
  const raw=prompt(`Fusionner ${names.length} lignes bâtiment en une seule.\nNom de la ligne finale :`,suggested); if(raw===null) return;
  const target=raw.trim(); if(!target){ toast('Le nom du bâtiment final ne peut pas être vide.','error'); return; }
  const authCount=names.filter(n=>(state.result?.authoritativeBuildings||[]).includes(n)).length;
  if(authCount>1 && !confirm('Attention : plusieurs identifiants proviennent directement d’un RSET. Confirmez-vous qu’ils représentent malgré tout le même bâtiment physique ?')) return;
  for(const name of names) state.buildingOverrides[name]=target;
  state.buildingOverrides[target]=target;
  rerunWithBuildingLinks(`${names.join(' + ')} → ${target}. Les données ont été reconsolidées.`);
}

function resetBuildingLinks(){
  state.buildingOverrides={}; rerunWithBuildingLinks('Fusions manuelles de bâtiments réinitialisées.');
}

function manualOverride(building,field){
  if(!state.result) return;
  const def=FIELD_MAP[field],row=state.result.rows.find(r=>r.building===building); if(!row||!def) return;
  const current=row[field]??'', prior=state.result.finals.find(o=>o.field===field&&(o.building===building||o.building==='Bâtiment unique'));
  const raw=prompt(`Corriger ${def.label} — ${building}`,String(current)); if(raw===null) return;
  let value=raw.trim(); if(def.type==='number'){ const n=parseFrNumber(value); if(n===null){ toast('Valeur numérique invalide.','error'); return; } value=n; }
  if(field==='window_glazing') value=normalizeGlazingType(value)||value; if(!value&&def.type!=='number') value='non précisé';
  if(!confirmManualChange(building,field,value)) return;
  state.manualValues[`${building}|${field}`]=value; delete state.manualSources[`${building}|${field}`];
  learn('manual_override',{building,field,label:def.label,previousValue:current,newValue:value,source:prior?{fileName:prior.fileName||'',docType:prior.docType||'',page:prior.page||'',confidence:prior.confidence,method:prior.method||'',excerpt:prior.excerpt||''}:null},activeProject());
  applyManualValues(); state.projectTags=buildProjectTags(state.docs.filter(d=>d.status==='ready'),state.result,state.manualTags); toast(`${def.label} corrigé pour ${building}. La correction sera conservée lors des compléments d’analyse.`,'success'); renderSummary(); renderOccurrences(); scheduleWorkspaceCheckpoint('correction manuelle',80);
}


// v2.36.3 — Salesforce et le document le plus récent diffèrent : les deux valeurs au survol de la cellule.
// Nombres : toute différence au-delà de l'arrondi (916,8 ≠ 916,6) ; textes : comparaison du banc Salesforce.
function sfDocDiffers(field,a,b){ const n=v=>{ const m=String(v??'').replace(/\s/g,'').replace(',','.'); return /^-?\d+(?:\.\d+)?$/.test(m)?Number(m):null; }, x=n(a), y=n(b);
  return x!==null&&y!==null?Math.abs(x-y)>0.051:!sameValue(field,a,b); }
// v2.44.0 — statut de confrontation Salesforce d'une cellule, et résumé de l'opération.
function sfCheckTip(o){ const c=o?.sfCheck; if(!c) return ''; return `Salesforce : ${c.label}${c.docValue!==undefined&&c.status!=='CONFIRMEE'?` (document : ${formatValue(c.docValue)}${c.docFile?' — '+c.docFile:''}${c.docPage?' p.'+c.docPage:''})`:c.docFile?` (${c.docFile})`:''}`; }
function sfCheckChip(p){ const c=sfCheckCounts(p?.result?.sfChecks); const n=Object.values(c).reduce((a,b)=>a+b,0); if(!n) return '';
  const part=(k,l)=>c[k]?`${c[k]} ${l}`:''; const txt=[part('CONFIRMEE','confirmée(s)'),part('DIVERGENCE_DOCUMENTAIRE','divergence(s)'),part('NON_COMPARABLE','non comparable(s)'),part('NON_RETROUVEE','non retrouvée(s)'),part('VERIFICATION_IMPOSSIBLE','sans document'),part('NON_VERIFIEE','non vérifiée(s)')].filter(Boolean).join(' · ');
  return `<span class="sfp-chip sfc-chip" title="Valeurs Salesforce comparées aux documents (Salesforce reste la référence) : ${escapeHtml(Object.entries(c).map(([k,v])=>`${SF_CHECK_LABELS[k]} : ${v}`).join(' ; '))}">☁ Confrontation : ${txt}</span>`; }
function sfDiffTip(o){ if(!o) return '';
  if(o.sfChoice==='doc') return `Valeur des documents retenue (votre choix) — Salesforce : ${formatValue(o.sfValue)} · ⇄ pour revenir à Salesforce`;
  const doc=o.documentValue!==undefined?`Salesforce : ${formatValue(o.value)} — document le plus récent : ${formatValue(o.documentValue)} (${o.documentFile||'document'}${o.documentPage?' p.'+o.documentPage:''})`:'';
  const other=(o.otherManual||[]).length?`Valeur retenue : ${formatValue(o.value)}${SF_SRC.test(o.fileName||'')?' (Salesforce)':''} — autre(s) valeur(s) : ${o.otherManual.map(x=>`${formatValue(x.value)} (${x.from}${x.sf?', Salesforce':''})`).join(' ; ')}`:'';
  return [doc,other].filter(Boolean).join(' · '); }
// v3.1.0 — écarts Salesforce ↔ documents basculables : valeur Salesforce retenue (défaut) avec une valeur différente lue dans
// le document retenu, ou valeur des documents choisie à la place de Salesforce.
function sfSwitchItems(p){ const fin=p?.result?.finals||[];
  return fin.filter(o=>(o.sourceTier==='manual'&&SF_SRC.test(o.fileName||'')&&o.documentValue!==undefined)||o.sfChoice==='doc').map(o=>{ const doc=o.sfChoice==='doc';
    return {key:`${o.building}|${o.field}`,building:o.building,field:o.field,label:FIELD_MAP[o.field]?.label||o.field,sf:doc?o.sfValue:o.value,doc:doc?o.value:o.documentValue,
      docFile:doc?o.fileName:o.documentFile,docPage:doc?o.page:o.documentPage,choice:doc?'doc':'sf'}; })
    .sort((a,b)=>a.building.localeCompare(b.building,'fr',{numeric:true})||a.label.localeCompare(b.label,'fr')); }
function sfSwitchButton(p){ const xs=sfSwitchItems(p); if(!xs.length) return ''; const d=xs.filter(x=>x.choice==='doc').length;
  return `<button type="button" class="sfp-chip sfs-chip" data-sf-switch title="Valeurs Salesforce différentes des documents : choisir, cellule par cellule, la valeur à retenir (Salesforce par défaut)">⇄ Salesforce / documents : ${xs.length} écart(s)${d?` · ${d} sur les documents`:''}</button>`; }
function setSfDocChoice(p,keys,choice){ p.sfDocChoice={...(p.sfDocChoice||{})}; for(const k of keys){ if(choice==='doc') p.sfDocChoice[k]='doc'; else delete p.sfDocChoice[k]; }
  recomputeProject(choice==='doc'?`${keys.length} valeur(s) des documents retenue(s) à la place de Salesforce.`:`${keys.length} valeur(s) Salesforce retenue(s).`); }
function openSfDocSwitch(){
  const p=activeProject(); if(!p) return; $('#sfSwitchDialog')?.remove();
  const dlg=document.createElement('dialog'); dlg.id='sfSwitchDialog'; dlg.className='search-integrate-dialog box-dialog sfs-dialog';
  // v3.14.3 — la liste défile dans la fenêtre ; sa position est gardée quand un choix redessine la fenêtre.
  const draw=()=>{ const xs=sfSwitchItems(p); const keep=dlg.querySelector('.table-scroll')?.scrollTop||0;
    dlg.innerHTML=`<div class="search-integrate-shell"><div class="search-integrate-head"><div><span class="ux-eyebrow">Salesforce ↔ documents</span><h3>${xs.length} écart(s) entre Salesforce et les documents</h3><p>Salesforce reste retenu par défaut. Si les documents ont raison, choisissez « Documents » : la valeur lue est retenue pour cette cellule (tableaux, exports, session, TotalRecoll). Le choix est gardé pour l’opération.</p></div><button class="btn light" type="button" data-sfs="close">Fermer</button></div>
    ${xs.length?`<div class="sfs-bulk"><button type="button" class="btn light" data-sfs-all="sf">Tout sur Salesforce</button><button type="button" class="btn light" data-sfs-all="doc">Tout sur les documents</button></div>
    <div class="table-scroll"><table class="sfs-table"><thead><tr><th>Bâtiment</th><th>Donnée</th><th>☁ Salesforce</th><th>📄 Documents (ExtracTerre)</th><th>Valeur retenue</th></tr></thead><tbody>${xs.map(x=>`<tr class="${x.choice==='doc'?'on-doc':''}"><td>${escapeHtml(x.building)}</td><td>${escapeHtml(x.label)}</td><td class="v-sf">${escapeHtml(formatValue(x.sf))}</td><td class="v-doc">${escapeHtml(formatValue(x.doc))}<small>${escapeHtml([x.docFile,x.docPage?'p. '+x.docPage:''].filter(Boolean).join(' · '))}</small></td>
      <td><span class="sfs-seg" role="group" aria-label="Valeur retenue : ${escapeHtml(x.label)}, ${escapeHtml(x.building)}"><button type="button" data-sfs-key="${escapeHtml(x.key)}" data-v="sf" aria-pressed="${x.choice==='sf'}">Salesforce</button><button type="button" data-sfs-key="${escapeHtml(x.key)}" data-v="doc" aria-pressed="${x.choice==='doc'}">Documents</button></span>${x.choice==='sf'?' <small class="sfs-def">défaut</small>':''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="op-none">Aucun écart : les valeurs Salesforce et celles des documents concordent.</p>'}</div>`;
    dlg.querySelector('[data-sfs="close"]').onclick=()=>{ dlg.close(); dlg.remove(); };
    dlg.querySelectorAll('[data-sfs-key]').forEach(b=>b.onclick=()=>{ const x=xs.find(i=>i.key===b.dataset.sfsKey); if(!x||x.choice===b.dataset.v) return; setSfDocChoice(p,[x.key],b.dataset.v); draw(); });
    dlg.querySelectorAll('[data-sfs-all]').forEach(b=>b.onclick=()=>{ const v=b.dataset.sfsAll, ks=xs.filter(x=>x.choice!==v).map(x=>x.key); if(ks.length){ setSfDocChoice(p,ks,v); draw(); } });
    const sc=dlg.querySelector('.table-scroll'); if(sc&&keep) sc.scrollTop=keep; };
  draw(); dlg.addEventListener('cancel',e=>{ e.preventDefault(); dlg.close(); dlg.remove(); }); document.body.append(dlg); dlg.showModal();
}
document.addEventListener('click',e=>{ if(e.target.closest?.('[data-sf-switch]')) openSfDocSwitch(); });
// v2.43.0 — règle C : gagnant par bâtiment × donnée quand plusieurs valeurs manuelles / Salesforce différentes s'y rattachent.
function manualWinners(project,result,alias){
  const rows=result.rows||[], groups=new Map();
  const target=raw=>rows.find(r=>r.building===raw)?.building||rows.find(r=>r.building===alias[raw])?.building||(raw==='Bâtiment unique'&&rows.length===1?rows[0].building:raw);
  for(const [key,value] of Object.entries(project.manualValues||{})){ const sep=key.indexOf('|'); if(sep<0) continue; const raw=key.slice(0,sep), field=key.slice(sep+1), b=target(raw);
    const g=`${b}|${field}`; if(!groups.has(g)) groups.set(g,[]); groups.get(g).push({key,raw,value,own:raw===b,sf:SF_SRC.test(project.manualSources?.[key]?.fileName||'')}); }
  const out=new Map();
  for(const [g,list] of groups){ if(list.length<2) continue;
    const last=f=>list.filter(f).pop();
    const best=last(x=>x.sf&&x.own)||last(x=>x.sf)||last(x=>x.own)||list[list.length-1];
    const others=list.filter(x=>x!==best&&sfDocDiffers(g.slice(g.indexOf('|')+1),x.value,best.value)).map(x=>({value:x.value,from:x.raw,sf:x.sf}));
    out.set(g,{key:best.key,others}); }
  return out;
}
function applyManualValuesToProject(project){
  const result=project?.result; if(!result) return;
  const deleted=new Set(project.deletedBuildings||[]), alias=Object.fromEntries((result.buildingAliases||[]).map(a=>[a.source,a.target]));
  // v2.43.0 — règle C : plusieurs valeurs saisies / Salesforce arrivent sur un même bâtiment (bâtiments fusionnés) et diffèrent :
  // la valeur Salesforce l'emporte (celle du bâtiment lui-même d'abord), sinon celle saisie sur le bâtiment, sinon la dernière
  // (comme avant). Les autres sont montrées dans l'info-bulle de la cellule.
  const manualWin=manualWinners(project,result,alias);
  // v3.1.0 — écart Salesforce ↔ documents : Salesforce reste retenu par défaut ; project.sfDocChoice['bâtiment|donnée']='doc'
  // garde la valeur lue dans les documents (ExtracTerre) pour cette cellule. La valeur Salesforce reste confrontée et visible.
  const sfKept=[];
  for(let [key,value] of Object.entries(project.manualValues||{})){
    const sep=key.indexOf('|'); if(sep<0) continue; const raw=key.slice(0,sep), field=key.slice(sep+1);
    if(sfPerimeterOn(project)){ const m=project._sfMap||sfPerimeterOf(project), S=m?.sf||[], t=alias[raw]||m?.map?.[raw]||raw;
      if(!S.includes(canonicalBuilding(t))&&!(S.length===1&&t==='Bâtiment unique')){
        // v2.43.0 — correction faite sur un bâtiment hors Salesforce : plus ignorée. Elle reste « non affectée », proposée à vérifier sur chaque bâtiment.
        const meta=project.manualSources?.[key]||{}; result.uncertain=result.uncertain||[]; result.sfUnassigned=result.sfUnassigned||[];
        result.sfUnassigned.push({field,value,building:raw,manual:true});
        for(const tg of S) if(!result.uncertain.some(o=>o.sfUnassigned&&o.building===tg&&o.field===field&&String(o.value)===String(value))) result.uncertain.push({field,value,building:tg,originalBuilding:raw,docId:meta.docId||'manual',fileName:meta.fileName||'Correction utilisateur',docType:'Correction manuelle',page:meta.page||'',excerpt:meta.excerpt||`Correction saisie pour « ${raw} »`,confidence:1,method:'manual:unassigned',unit:meta.unit||'',sourceTier:'unrouted',status:'à vérifier',sfUnassigned:true,provenanceNote:`Correction manuelle non affectée : saisie pour « ${raw} », bâtiment absent de Salesforce. À rattacher si elle concerne ce bâtiment.`});
        continue; } }
    const row=manualRow(result,raw,deleted,alias); if(!row) continue; const building=row.building;
    const win=manualWin.get(`${building}|${field}`); if(win?(win.key!==key):(building!==raw&&Object.prototype.hasOwnProperty.call(project.manualValues,`${building}|${field}`))) continue;
    // v2.36.3 — valeur Salesforce différente de celle du document retenu (le plus récent) : gardée pour l'info-bulle.
    const docFinal=result.finals.find(o=>o.field===field&&o.building===building&&!String(o.method||'').startsWith('manual:')&&o.sourceTier!=='manual');
    if(docFinal&&project.sfDocChoice?.[`${building}|${field}`]==='doc'&&SF_SRC.test(project.manualSources?.[key]?.fileName||'')&&sfDocDiffers(field,value,docFinal.value)){
      Object.assign(docFinal,{sfChoice:'doc',sfValue:value,sfFile:project.manualSources[key].fileName}); sfKept.push({building,field,value,docFinal}); continue; }
    // v3.4.3 — valeur Salesforce / saisie de structure : affichée dans la liste Prestaterre (détail d'origine en info-bulle).
    if(STRUCTURE_CLASS_FIELDS.has(field)){ const c=structuralClass(value); if(c&&c!==value) value=c; }
    row[field]=value; result.finals=result.finals.filter(o=>!(o.field===field&&o.building===building));
    result.detailed=result.detailed.filter(o=>!(o.field===field&&o.building===building&&String(o.method||'').startsWith('manual:')));
    const meta=project.manualSources?.[key]||{}; const manual={field,value,building,docId:meta.docId||'manual',fileName:meta.fileName||'Correction utilisateur',docType:'Correction manuelle',page:meta.page||'',excerpt:meta.excerpt||'Valeur corrigée manuellement dans la synthèse',confidence:1,method:meta.method||'manual:override',unit:meta.unit||'',sourceTier:'manual',status:'retenu',operation:result.operation,provenanceNote:meta.provenanceNote||''}; if(docFinal&&SF_SRC.test(manual.fileName)&&sfDocDiffers(field,value,docFinal.value)) Object.assign(manual,{documentValue:docFinal.value,documentFile:docFinal.fileName,documentPage:docFinal.page}); if(win?.others?.length) manual.otherManual=win.others; result.finals.push(manual); result.detailed.push(manual);
  }
  // v2.44.0 — confrontation Salesforce : chaque valeur Salesforce est comparée aux documents (jamais modifiée).
  { const sfFin=result.finals.filter(o=>o.sourceTier==='manual'&&SF_SRC.test(o.fileName||''));
    result.sfChecks=sfConfront({sf:[...sfFin,...sfKept].map(o=>({building:o.building,field:o.field,value:o.value})),detailed:result.detailed||[],docs:project.docs||[],rules:state.rules||{},differs:sfDocDiffers});
    for(const o of sfFin) o.sfCheck=result.sfChecks[`${o.building}|${o.field}`];
    for(const k of sfKept) k.docFinal.sfCheck=result.sfChecks[`${k.building}|${k.field}`]; }
  applyGeocodes(project);
  applyComparisonBases(result);
}
// v2.9.0 — géolocalisation : réponses IGN mises en cache dans le projet (sauvegardé) et appliquées à chaque consolidation.
// Une valeur saisie, collée ou lue dans un document pour ces champs n'est jamais remplacée.
function applyGeocodes(project){
  const result=project?.result; if(!result) return;
  const pending=[];
  for(const row of result.rows||[]){
    const b=row.building;
    for(const o of result.finals) if(o.building===b&&(o.method==='geocode:ign'||o.method==='geocode:commune')) delete row[o.field];
    if(row.geocode_precision?.startsWith?.('Non géolocalisée')) delete row.geocode_precision;
    result.finals=result.finals.filter(o=>!(o.building===b&&(o.method==='geocode:ign'||o.method==='geocode:commune')));
    const q=geocodeQuery(row); if(!q) continue;
    const g=project.geocodes?.[q]; if(g===undefined){ pending.push(q); continue; }
    const taken=f=>Object.prototype.hasOwnProperty.call(project.manualValues||{},`${b}|${f}`)||result.finals.some(o=>o.building===b&&o.field===f)||!isBlank(row[f]);
    if(!g.ok){ if(!taken('geocode_precision')&&!taken('latitude')) row.geocode_precision=`Non géolocalisée : ${g.reason}`; continue; }
    if(taken('latitude')||taken('longitude')) continue;
    // v2.36.3 — adresse lue hors du département du dossier Box (adresse du bureau d'études, d'une autre opération…) : refusée,
    // la commune du dossier prend le relais (3 opérations sur 217 : dossier en 76 géolocalisé à Salon-de-Provence…).
    { const fd=folderCommune(project?.importFolder||project?.boxFolder||'')?.department, gd=geoDepOf(g.insee);
      if(fd&&gd&&gd!==geoDepOf(fd)){ if(!taken('geocode_precision')) row.geocode_precision=`Non géolocalisée : adresse hors du département du dossier (${g.label})`; continue; } }
    const vals={latitude:g.lat,longitude:g.lon,insee_code:g.insee,geocode_precision:`${g.precision} — ${g.label} (score ${String(g.score).replace('.',',')})`};
    for(const field of GEOCODE_FIELDS){ const value=vals[field]; if(value===''||taken(field)) continue;
      row[field]=value;
      result.finals.push({field,value,building:b,docId:'geocode',fileName:'Géoplateforme IGN — Base Adresse Nationale',docType:'Géocodage',page:'',excerpt:`${q} → ${g.label} (score ${g.score})`,confidence:g.score,method:'geocode:ign',sourceTier:'main',provenanceNote:`Point adresse BAN, coordonnées WGS84 : ${mapLink(g.lat,g.lon)}`}); }
  }
  if(pending.length) geocodePending(project,pending,result.rows);
  applyCommuneFallback(project,pending);
}
// v2.30.0 — secours : aucune position trouvée par l'adresse → centre de la commune lue dans le nom du dossier Box (position approximative).
// Jamais à la place d'une adresse : seulement pour les bâtiments sans latitude, une fois les adresses en attente traitées.
// v2.33.0 — commune d'un bâtiment sans position : ville + code postal (export Salesforce) d'abord, sinon nom du dossier Box.
function rowCommune(project,row){
  const cp=String(row?.postcode||'').replace(/\s/g,''), city=String(row?.city||'').trim();
  if(/^\d{5}$/.test(cp)&&/[a-z]{2}/i.test(city)) return {department:cp.startsWith('97')?cp.slice(0,3):cp.slice(0,2),postcode:cp,city,source:'Salesforce'};
  const fc=folderCommune(project?.importFolder||project?.boxFolder||''); return fc?{...fc,source:'dossier'}:null;
}
const communeKey=fc=>`commune|${fc.department}|${fc.postcode||''}|${fc.city}`;
function communeTargets(project,pending=[]){
  return (project?.result?.rows||[]).filter(r=>isBlank(r.latitude)&&!pending.includes(geocodeQuery(r))).map(row=>{ const fc=rowCommune(project,row); return fc?{row,fc,key:communeKey(fc)}:null; }).filter(Boolean);
}
function applyCommuneFallback(project,pending=[]){
  const result=project?.result; const targets=communeTargets(project,pending); if(!result||!targets.length) return;
  const missing=[...new Map(targets.filter(t=>project.geocodes?.[t.key]===undefined).map(t=>[t.key,t])).values()];
  if(missing.length&&typeof fetch==='function') Promise.allSettled(missing.map(t=>geoLookup(project,t.key,()=>geocodeCommune(t.fc,geoFetch)))).then(rs=>{
    if(!rs.some(x=>x.status==='fulfilled')||!project.result) return; applyGeocodes(project); refreshTileCache(project);
    if(project===activeProject()){ renderSummary(); updateUxMirrors(); } scheduleWorkspaceCheckpoint('géolocalisation',80); });
  for(const {row,fc,key} of targets){ const g=project.geocodes?.[key]; if(!g?.ok) continue; const b=row.building;
    const taken=f=>Object.prototype.hasOwnProperty.call(project.manualValues||{},`${b}|${f}`)||result.finals.some(o=>o.building===b&&o.field===f);
    if(taken('latitude')||taken('longitude')) continue;
    const sf=fc.source==='Salesforce';
    const vals={latitude:g.lat,longitude:g.lon,insee_code:g.insee,geocode_precision:`${g.precision} — ${g.label}`};
    for(const field of GEOCODE_FIELDS){ const value=vals[field]; if(value===''||(field!=='geocode_precision'&&taken(field))) continue;
      row[field]=value;
      result.finals.push({field,value,building:b,docId:'geocode',fileName:sf?'Géoplateforme IGN — commune de l’export Salesforce':'Géoplateforme IGN — commune du nom du dossier',docType:'Géocodage',page:'',excerpt:sf?`${fc.postcode} ${fc.city} → ${g.label}`:`${project.importFolder||project.boxFolder} → ${g.label} (${fc.department})`,confidence:.6,method:'geocode:commune',sourceTier:'secondary',provenanceNote:sf?'Position approximative : centre de la commune (ville et code postal Salesforce), l’adresse n’a pas été trouvée par l’IGN.':'Position approximative : centre de la commune lue dans le nom du dossier Box (aucune adresse géolocalisée).'}); }
  }
}
// Appels IGN partagés : une même adresse demandée par plusieurs consolidations n'est envoyée qu'une fois ; un échec n'est pas
// mémorisé (nouvel essai plus tard), une réponse l'est (dans l'opération, sauvegardée).
const geoFetch=throttledFetch(u=>fetch(u));
const geocodeInflight=new Map();
function geoLookup(project,key,fn){
  if(project.geocodes?.[key]!==undefined) return Promise.resolve(project.geocodes[key]);
  if(!geocodeInflight.has(key)) geocodeInflight.set(key,fn().finally(()=>geocodeInflight.delete(key)));
  return geocodeInflight.get(key).then(v=>{ (project.geocodes||(project.geocodes={}))[key]=v; return v; });
}
async function geocodePending(project,queries,rows){
  const todo=[...new Set(queries)]; if(!todo.length||typeof fetch!=='function') return;
  const rs=await Promise.allSettled(todo.map(q=>geoLookup(project,q,()=>geocodeAddress(q,rows.find(r=>geocodeQuery(r)===q)||{},geoFetch))));
  rs.filter(x=>x.status==='rejected').slice(0,1).forEach(x=>console.warn('Géocodage IGN impossible (nouvel essai à la prochaine consolidation)',x.reason));
  if(!rs.some(x=>x.status==='fulfilled')||!project.result) return;
  applyGeocodes(project); refreshTileCache(project);
  if(project===activeProject()){ renderSummary(); renderOccurrences(); updateUxMirrors(); }
  scheduleWorkspaceCheckpoint('géolocalisation',80);
}
// v2.33.0 — géolocalisation complète d'une opération, attendue (avant un export, après un import Salesforce) : adresses, puis
// centre de la commune pour les bâtiments restés sans position. Renvoie {rows, located}.
async function geocodeProjectNow(p){
  if(p.pendingRebuild) await rebuildProject(p);
  const r=p.result; if(!r||typeof fetch!=='function') return {rows:r?.rows?.length||0,located:0};
  const qs=[...new Set(r.rows.map(geocodeQuery).filter(q=>q&&p.geocodes?.[q]===undefined))];
  await Promise.allSettled(qs.map(q=>geoLookup(p,q,()=>geocodeAddress(q,r.rows.find(x=>geocodeQuery(x)===q)||{},geoFetch))));
  applyGeocodes(p);
  const ts=[...new Map(communeTargets(p,[]).filter(t=>p.geocodes?.[t.key]===undefined).map(t=>[t.key,t])).values()];
  await Promise.allSettled(ts.map(t=>geoLookup(p,t.key,()=>geocodeCommune(t.fc,geoFetch))));
  applyGeocodes(p); refreshTileCache(p);
  const rows=p.result?.rows||[]; return {rows:rows.length,located:rows.filter(x=>!isBlank(x.latitude)).length};
}
let geocodeAllChain=Promise.resolve();
function geocodeProjects(projects,{onStep=null,quiet=false}={}){
  const job=async()=>{ let ops=0,okOps=0,rows=0,located=0; const list=projects.filter(p=>p&&!projectIsEmpty(p));
    for(let i=0;i<list.length;i++){ const p=list[i]; onStep?.(i,list.length,p);
      try{ const x=await geocodeProjectNow(p); if(x.rows){ ops++; rows+=x.rows; located+=x.located; if(x.located===x.rows) okOps++; } }catch(e){ console.warn('Géolocalisation',e); }
      releaseProjectReads(p); if(i%10===9) await yieldToBrowser(); }
    if(ops){ renderAll(); scheduleWorkspaceCheckpoint('géolocalisation',80); }
    if(!quiet&&ops) toast(`Géolocalisation : ${okOps} / ${ops} opération(s) entièrement localisée(s) · ${located} / ${rows} bâtiment(s).`,okOps===ops?'success':'info');
    return {ops,okOps,rows,located}; };
  return geocodeAllChain=geocodeAllChain.then(job,job);
}
// v2.7.6 — une donnée manuelle est définitive : bâtiment fusionné → elle suit sa cible ; bâtiment absent de l'analyse → il est recréé (sauf suppression manuelle).
function manualRow(result,building,deleted,alias){
  const rows=result.rows; let row=rows.find(r=>r.building===building)||rows.find(r=>r.building===alias[building]);
  if(row) return row;
  if(building==='Bâtiment unique') return rows.length===1?rows[0]:null;
  if(deleted.has(building)) return null;
  if(rows.length===1&&rows[0].building==='Bâtiment unique'&&!Object.keys(rows[0]).some(k=>k!=='building'&&k!=='operation'&&k!=='operation_name'&&!isBlank(rows[0][k]))) rows.splice(0,1);
  row={building,operation:result.operation}; rows.push(row); if(Array.isArray(result.buildings)&&!result.buildings.includes(building)) result.buildings.push(building); return row;
}
function applyManualValues(){ applyManualValuesToProject(activeProject()); }
const pendingDocCheckpoints=[]; let docCheckpointTimer=null;
function flushDocCheckpoints(){ if(docCheckpointTimer) return; docCheckpointTimer=setTimeout(async()=>{ docCheckpointTimer=null;
  if(!persistenceReady){ flushDocCheckpoints(); return; }
  while(pendingDocCheckpoints.length){ const [p,d]=pendingDocCheckpoints.shift(); try{ await saveDocumentCheckpoint(p.id,d); }catch(err){ console.warn('Sauvegarde du document après rattrapage impossible',err); } }
  scheduleWorkspaceCheckpoint('rattrapages enregistrés',1500); },1000); }
// v2.19.2 — exports, observatoire, session : tous les projets doivent être recalculés (ceux encore en attente le sont ici).
// v2.20.7 — mémoire : le texte des documents (enregistré en local) n'est chargé que pour l'opération ouverte, ou le temps
// d'un calcul sur une autre opération, puis libéré. Aucun calcul ne se fait sur un texte non chargé : il est rechargé avant.
function projectReadsLoaded(p){ return (p?.docs||[]).every(docReadLoaded); }
async function ensureProjectReads(p){
  if(!p||projectReadsLoaded(p)) return true;
  try{ await loadDocumentReads(p.docs); return true; }
  catch(err){ console.warn('Texte des documents non rechargé',err); p.readsLoadFailed=true; return false; }
}
function releaseProjectReads(p){
  if(!p||p.id===state.activeProjectId||analysisControl.running) return 0;
  let n=0; for(const d of p.docs||[]) if(unloadDocumentRead(d)) n++; return n;
}
function releaseInactiveReads(){ if(analysisControl.running) return; for(const p of state.projects) if(p.id!==state.activeProjectId) releaseProjectReads(p); }
// Exécute fn quand le texte de l'opération est chargé : tout de suite s'il l'est déjà, sinon après rechargement.
function withProjectReads(p,fn){
  if(projectReadsLoaded(p)||p.readsLoadFailed){ fn(); return; }
  ensureProjectReads(p).then(()=>{ fn(); releaseProjectReads(p); });
}
async function rebuildProject(p){ await ensureProjectReads(p); if(p.pendingRebuild||!p.result) rebuildProjectFromCheckpoints(p); }
async function ensureAllRebuilt(onStep=null){ const todo=state.projects.filter(p=>p.pendingRebuild); let i=0; for(const p of todo){ if(onStep){ onStep(i++,todo.length,p); await yieldToBrowser(); } if(p.pendingRebuild){ await rebuildProject(p); releaseProjectReads(p); } } }
function rebuildProjectFromCheckpoints(project){
  if(!projectReadsLoaded(project)&&!project.readsLoadFailed){
    project.pendingRebuild=true;
    ensureProjectReads(project).then(()=>{ if(!project.pendingRebuild) return; rebuildProjectFromCheckpoints(project); releaseProjectReads(project); renderAll(); });
    return;
  }
  project.pendingRebuild=false;
  const valid=(project.docs||[]).filter(d=>d.status==='ready'&&Array.isArray(d.cachedOccurrences));
  if(!valid.length&&!(project.manualPasteRows||[]).length&&!(project.freePasteRows||[]).length&&!hasRetainedData(project)){ project.result=null; return; }
  project.result=analyzeDocuments(valid,state.rules,project.operationName||'',effectiveBuildingOverrides(project),manualPasteOccurrences(project));
  applyDeletedBuildings(project); project.result.documentsCount=valid.length; applyManualValuesToProject(project);
  // v2.19.3 — document modifié par un rattrapage : sauvegardé une fois (sinon le rattrapage recommencerait au démarrage suivant).
  for(const d of project.docs||[]) if(d.needsCheckpoint){ d.needsCheckpoint=false; pendingDocCheckpoints.push([project,d]); }
  if(pendingDocCheckpoints.length) flushDocCheckpoints();
  // Tags et économie calculés précédemment restent sauvegardés ; ils seront recalculés
  // automatiquement dès qu'un document est relu ou qu'une donnée est modifiée.
}
function refreshEconomic(project=activeProject()){
  // v2.24.3 — documents « déchargés » de l'économie : ignorés ici seulement (le questionnaire suivant prend le relais).
  const off=new Set(project.economicExcluded||[]);
  project.economic=analyzeEconomicData((project.docs||[]).filter(d=>!off.has(d.id)),project.result?.operation||project.operationName||'',project.manualEconomics);
  project.economic.excludedDocs=(project.docs||[]).filter(d=>off.has(d.id)).map(d=>({id:d.id,name:d.name}));
  return project.economic; }
// v2.5.0 — onglet Économie : nomenclature du questionnaire financier (2e feuille de l'export), modifiable champ par champ.
let economicShowAll=false;
function economicIdentity(project=activeProject()){
  const rows=project.result?.rows||[], v=project.economic?.values||{}; const first=k=>rows.map(r=>r[k]).find(x=>!isBlank(x));
  return {code:first('internal_code')??v.fin_operation_code??'',name:first('operation_name')??(project.operationName||project.result?.operation||v.fin_operation_label||'')};
}
function economicInput(f,v,manual){
  const shown=v===undefined||v===null?'':f.type==='number'?formatValue(v):String(v);
  return `<input class="eco-input ${manual?'manual':''}" data-eco-key="${f.key}" value="${escapeHtml(shown)}" placeholder="—" aria-label="${escapeHtml(f.label)}"${f.type==='number'?' inputmode="decimal"':''}>`;
}
// v2.24.3 — sources de l'onglet Économie (questionnaire financier ou DPGF) : décharger, remettre, supprimer ; saisies effaçables.
function ecoSourcesHtml(e){
  const src=e.sourceDocs||[], off=e.excludedDocs||[], manual=(e.manualKeys||[]).length;
  if(!src.length&&!off.length&&!manual) return '';
  const row=(d,used)=>`<div class="eco-src-row${used?'':' off'}"><span class="eco-src-name">${used?'📄':'⏸'} ${escapeHtml(d.name)}<small>${used?(d.type==='questionnaire'?'questionnaire financier utilisé':'DPGF utilisé'):'déchargé : ignoré pour l’économie'}</small></span>
    ${used?`<button type="button" class="btn light" data-eco-src="unload" data-eco-id="${escapeHtml(d.id)}" title="Ne plus utiliser ce fichier pour l’économie ; il reste dans l’opération">Décharger</button>`:`<button type="button" class="btn light" data-eco-src="reload" data-eco-id="${escapeHtml(d.id)}">Réutiliser</button>`}
    <button type="button" class="btn light danger-btn" data-eco-src="delete" data-eco-id="${escapeHtml(d.id)}" title="Retirer le document de l’opération">Supprimer</button></div>`;
  return `<section class="eco-group eco-sources"><h4>Fichiers sources</h4>${src.map(d=>row(d,true)).join('')}${off.map(d=>row(d,false)).join('')}
    ${manual?`<div class="eco-src-row"><span class="eco-src-name">✎ ${manual} saisie(s) manuelle(s)<small>prioritaires sur les fichiers</small></span><button type="button" class="btn light danger-btn" data-eco-src="clear-manual" data-eco-id="">Effacer les saisies</button></div>`:''}</section>`;
}

function renderEconomic(wrap=$('#summaryView')){
  if(!wrap) return; const p=activeProject(); const e=refreshEconomic(p); const v=e.values||{}; const manual=new Set(e.manualKeys||[]); const id=economicIdentity(p);
  const filled=ECONOMIC_FIELDS.filter(f=>!isBlank(v[f.key])).length;
  const groups=ECONOMIC_GROUPS.map(g=>({...g,fields:ECONOMIC_FIELDS.filter(f=>f.group===g.id&&(economicShowAll||!isBlank(v[f.key])))})).filter(g=>g.fields.length);
  const lines=(rows,cols)=>`<div class="table-scroll"><table><thead><tr>${cols.map(c=>`<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td>${escapeHtml(formatValue(c[1](r)??''))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  wrap.innerHTML=`<div class="project-detail-banner"><div><h3>${escapeHtml(projectTitle(p))}</h3><small>Données économiques · ${e.source?escapeHtml(e.source):'aucune source économique'}</small></div><button id="detailBackOverview" type="button">← Synthèse projets</button></div>
  <section class="eco-head"><div class="eco-ident"><span>Code interne</span><strong>${escapeHtml(id.code||'—')}</strong></div><div class="eco-ident"><span>Nom opération</span><strong>${escapeHtml(id.name||'—')}</strong></div>
  <div class="manual-filter-chips" role="group" aria-label="Colonnes affichées"><button type="button" class="manual-filter ${economicShowAll?'':'active'}" data-eco-all="0">Colonnes renseignées · ${filled}</button><button type="button" class="manual-filter ${economicShowAll?'active':''}" data-eco-all="1">Toutes les colonnes · ${ECONOMIC_FIELDS.length}</button></div></section>
  ${ecoSourcesHtml(e)}
  ${e.source?'':`<div class="empty-state"><h3>Aucune donnée économique</h3><p>Ajoutez la synthèse PDF du questionnaire financier Prestaterre (ou un DPGF), lancez l’analyse, ou saisissez les valeurs dans « Toutes les colonnes ».</p></div>`}
  ${groups.map(g=>`<section class="eco-group"><h4>${escapeHtml(g.label)}</h4><div class="eco-grid">${g.fields.map(f=>`<label class="eco-field"><span>${escapeHtml(f.label)}</span>${economicInput(f,v[f.key],manual.has(f.key))}</label>`).join('')}</div></section>`).join('')}
  ${e.costs?.length?`<details class="eco-group"><summary>Lignes de coûts lues · ${e.costs.length}</summary>${lines(e.costs,[['Source',r=>r.source],['Lot / poste',r=>r.label],['Catégorie',r=>COST_CATEGORIES.find(c=>c.id===r.category)?.label],['Montant HT',r=>r.amount],['Document',r=>r.document],['Page',r=>r.page]])}</details>`:''}
  ${e.aids?.length?`<details class="eco-group"><summary>Aides lues · ${e.aids.length}</summary>${lines(e.aids,[['Aide',r=>r.label],['Porteur',r=>r.level],['Calcul',r=>r.calc],['Montant',r=>r.amount],['Statut',r=>r.status],['Page',r=>r.page]])}</details>`:''}`;
  $('#detailBackOverview')?.addEventListener('click',showProjectsOverview);
  wrap.querySelectorAll('[data-eco-all]').forEach(b=>b.onclick=()=>{ economicShowAll=b.dataset.ecoAll==='1'; renderEconomic(wrap); });
  // v2.24.3 — sources : décharger (ignorer pour l'économie), remettre, supprimer le document, effacer les saisies.
  wrap.querySelectorAll('[data-eco-src]').forEach(b=>b.onclick=async()=>{
    const id=b.dataset.ecoId, act=b.dataset.ecoSrc, doc=(p.docs||[]).find(d=>d.id===id);
    if(act==='unload'){ p.economicExcluded=[...new Set([...(p.economicExcluded||[]),id])]; toast(`${doc?.name||'Document'} déchargé de l’économie (il reste dans l’opération).`,'success'); }
    else if(act==='reload'){ p.economicExcluded=(p.economicExcluded||[]).filter(x=>x!==id); toast(`${doc?.name||'Document'} de nouveau utilisé pour l’économie.`,'success'); }
    else if(act==='delete'){ if(!confirm(`Supprimer « ${doc?.name||'ce document'} » de l’opération ?\n\nIl est retiré de la liste des documents (les valeurs déjà retenues dans le tableau sont conservées).`)) return;
      p.economicExcluded=(p.economicExcluded||[]).filter(x=>x!==id); await removeDocuments([id]); }
    else if(act==='clear-manual'){ if(!confirm('Effacer toutes les saisies manuelles de l’onglet Économie ?')) return; p.manualEconomics={}; toast('Saisies économiques effacées.','success'); }
    renderEconomic(wrap); scheduleWorkspaceCheckpoint('source économique',50); });
  // Saisie : valeur vide = retour à la valeur lue ; nombres au format français.
  wrap.querySelectorAll('[data-eco-key]').forEach(i=>i.onchange=()=>{ const k=i.dataset.ecoKey, f=ECONOMIC_FIELD_MAP[k], raw=i.value.trim(); p.manualEconomics=p.manualEconomics||{};
    if(!raw) delete p.manualEconomics[k];
    else if(f.type==='number'){ const n=parseFrNumber(raw); if(n===null){ toast(`${f.label} : nombre invalide.`,'error'); i.value=''; return; } p.manualEconomics[k]=n; }
    else p.manualEconomics[k]=raw;
    renderEconomic(wrap); scheduleWorkspaceCheckpoint('donnée économique'); });
}

// v2.6.0 — onglet Recherches : grilles de critères modifiables (stockées sur ce poste), appliquées au projet actif.
const GRIDS_KEY='extracterre.searchGrids.v1', GRID_ACTIVE_KEY='extracterre.searchGrid.active';
let searchUi={editing:false,busy:''};
function loadGrids(){ let g=[]; try{ g=JSON.parse(localStorage.getItem(GRIDS_KEY)||'[]'); }catch{} g=Array.isArray(g)?g.map(normalizeGrid):[]; return g.length?g:[normalizeGrid(SECURITY_GRID)]; }
function saveGrids(gs){ try{ localStorage.setItem(GRIDS_KEY,JSON.stringify(gs)); }catch{ toast('Grilles non enregistrées : stockage local plein.','warn'); } }
function activeGrid(gs=loadGrids()){ let id=''; try{ id=localStorage.getItem(GRID_ACTIVE_KEY)||''; }catch{} return gs.find(g=>g.id===id)||gs[0]; }
function setActiveGrid(id){ try{ localStorage.setItem(GRID_ACTIVE_KEY,id); }catch{} }
function storeGrid(grid){ const gs=loadGrids(); const g=normalizeGrid(grid); const i=gs.findIndex(x=>x.id===g.id); if(i>=0) gs[i]=g; else gs.push(g); saveGrids(gs); setActiveGrid(g.id); return g; }
const searchCell=searchCellValue;
function renderSearchEditor(g){
  const crits=g.criteria, themes=g.themes, opt=(v,cur)=>`<option value="${escapeHtml(v)}" ${v===cur?'selected':''}>`;
  return `<section class="eco-group srch-editor"><h4>Paramétrage de la grille</h4>
  <div class="srch-grid-meta"><label>Nom<input data-g="name" value="${escapeHtml(g.name)}"></label><label>Limiter aux documents dont le nom ou le type contient <small>(virgules ; vide = tous)</small><input data-g="docFilter" value="${escapeHtml(g.docFilter)}" placeholder="ex. CCTP, menuiserie"></label>
  <label class="wide">Lots de CCTP à lire (import massif) <small>(virgules ; vide = déduits des thèmes : ${escapeHtml(gridCctpLots({...g,cctpLots:[]}).join(', ')||'aucun')} ; les lots d’enveloppe — isolation, façade, plâtrerie, charpente, couverture, gros œuvre, menuiseries extérieures — sont toujours lus)</small><input data-g="cctpLots" value="${escapeHtml((g.cctpLots||[]).join(', '))}" placeholder="ex. menuiserie, serrurerie, electricite"></label><label class="wide">Description<textarea data-g="description" rows="2">${escapeHtml(g.description)}</textarea></label></div>
  <h5>Thèmes</h5><div class="table-scroll"><table class="srch-table"><thead><tr><th>Thème</th><th>Critères à trouver (minimum)</th><th>Applicable seulement si</th></tr></thead><tbody>${themes.map((t,i)=>`<tr data-theme-row="${i}"><td><input data-t="name" value="${escapeHtml(t.name)}"></td><td><input data-t="min" type="number" min="0" value="${t.min}"></td><td><select data-t="applicableIf">${opt('',t.applicableIf)}toujours</option>${crits.map(c=>`${opt(c.id,t.applicableIf)}${escapeHtml(c.label.slice(0,70))}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>
  <h5>Critères <small>mots-clés séparés par des virgules ; sans accents ni majuscules obligatoires ; « re: » = expression régulière</small></h5>
  <div class="srch-crits">${crits.map((c,i)=>`<div class="srch-crit" data-crit-row="${i}"><div class="srch-crit-head"><input data-c="theme" list="srchThemes" value="${escapeHtml(c.theme)}" placeholder="Thème"><input data-c="label" value="${escapeHtml(c.label)}" placeholder="Critère"><select data-c="kind">${Object.entries(SEARCH_KINDS).map(([k,l])=>`${opt(k,c.kind)}${l}</option>`).join('')}</select>
    <button type="button" class="btn light" data-srch-ai="${i}" title="Proposer des mots-clés, du contexte et des exclusions avec l’IA">${searchUi.busy===`c${i}`?'…':'✨ Mots-clés IA'}</button><button type="button" class="icon-btn" data-srch-del="${i}" title="Supprimer le critère" aria-label="Supprimer le critère">×</button></div>
    <div class="srch-crit-body">${c.kind==='field'?`<label class="wide">Colonne rappelée <small>(valeur retenue de chaque bâtiment, avec sa source)</small><select data-c="field">${opt('',c.field)}— choisir —</option>${FIELD_DEFS.map(f=>`${opt(f.key,c.field)}${escapeHtml(`${f.family} — ${f.label}`)}</option>`).join('')}</select></label>`:''}<label${c.kind==='field'?' hidden':''}>Mots-clés / synonymes<textarea data-c="keywords" rows="2">${escapeHtml(c.keywords.join(', '))}</textarea></label><label${c.kind==='field'?' hidden':''}>Contexte à proximité <small>(au moins un)</small><textarea data-c="context" rows="2">${escapeHtml(c.context.join(', '))}</textarea></label><label${c.kind==='field'?' hidden':''}>Exclure si la ligne contient<textarea data-c="exclude" rows="2">${escapeHtml(c.exclude.join(', '))}</textarea></label>
    <div class="srch-crit-opts"><label>Fenêtre (lignes)<input data-c="window" type="number" min="0" max="15" value="${c.window}"></label>${c.kind==='number'||c.kind==='stats'||c.kind==='field'?`<label>Unité<input data-c="unit" value="${escapeHtml(c.unit)}" placeholder="m, m2, lux"></label><label>Min<input data-c="min" value="${c.min??''}"></label><label>Max<input data-c="max" value="${c.max??''}"></label>`:''}<label class="chk"><input type="checkbox" data-c="required" ${themes.find(t=>t.name===c.theme)?.required.includes(c.id)?'checked':''}> Obligatoire dans le thème</label><label class="chk"><input type="checkbox" data-c="inverse" ${c.inverse?'checked':''}> Trouvé = indice contraire</label></div>
    ${c.kind==='field'?'':`<div class="srch-crit-opts"><label>Si rien n’est trouvé<select data-c="absence">${Object.entries(SEARCH_ABSENCE).map(([k,l])=>`${opt(k,c.absence)}${escapeHtml(l)}</option>`).join('')}</select></label></div><label>Documents nécessaires pour conclure à l’absence <small>(mots du nom ou du type ; vide = tous les documents lus)</small><input data-c="absenceDocs" value="${escapeHtml(c.absenceDocs.join(', '))}" placeholder="CCTP, notice"></label><label>Mentions d’absence explicite<textarea data-c="negative" rows="1" placeholder="sans brasseur d’air, pas de climatisation">${escapeHtml(c.negative.join(', '))}</textarea></label>`}
    <label>Précisions pour l’IA<input data-c="description" value="${escapeHtml(c.description)}" placeholder="ce que le critère doit couvrir, ce qu’il ne doit pas confondre"></label></div></div>`).join('')}</div>
  <datalist id="srchThemes">${themes.map(t=>`<option value="${escapeHtml(t.name)}">`).join('')}</datalist>
  <div class="srch-actions"><button type="button" class="btn secondary" data-srch="add-crit">+ Critère</button></div>
  <h5>Créer une nouvelle grille avec l’IA</h5><div class="srch-ai-grid"><textarea id="srchAiDesc" rows="3" placeholder="Décrivez la recherche, ex. « surface habitable de chaque logement dans les tableaux de surfaces, en m², avec le type T1 à T5 »"></textarea><button type="button" class="btn primary" data-srch="ai-grid">${searchUi.busy==='grid'?'Création…':'✨ Créer la grille'}</button></div>
  <small class="llm-hint">L’IA (Ollama en local si activé dans 🤖 IA) ne reçoit que la description des critères, jamais le contenu des documents. Vérifiez toujours les mots-clés proposés.</small></section>`;
}
function collectGridFromEditor(root,g){
  const val=(el,k)=>el.querySelector(`[data-${k}]`);
  const next={...g,name:root.querySelector('[data-g="name"]').value,docFilter:root.querySelector('[data-g="docFilter"]').value,description:root.querySelector('[data-g="description"]').value,cctpLots:String(root.querySelector('[data-g="cctpLots"]')?.value||'').split(',').map(x=>x.trim()).filter(Boolean)};
  const themes=[...root.querySelectorAll('[data-theme-row]')].map(r=>({name:r.querySelector('[data-t="name"]').value.trim(),min:r.querySelector('[data-t="min"]').value,applicableIf:r.querySelector('[data-t="applicableIf"]').value,required:[]}));
  // Renommage d'un thème : les critères suivent.
  g.themes.forEach((t,i)=>{ if(themes[i]&&themes[i].name&&themes[i].name!==t.name) for(const c of g.criteria) if(c.theme===t.name) c.theme=themes[i].name; });
  const crits=[...root.querySelectorAll('[data-crit-row]')].map(r=>{ const i=Number(r.dataset.critRow), c=g.criteria[i], f=k=>r.querySelector(`[data-c="${k}"]`);
    return {...c,theme:f('theme').value.trim()||c.theme,label:f('label').value,kind:f('kind').value,field:f('field')?.value??c.field,keywords:f('keywords').value,context:f('context').value,exclude:f('exclude').value,window:f('window').value,unit:f('unit')?.value??c.unit,min:f('min')?f('min').value:c.min,max:f('max')?f('max').value:c.max,inverse:f('inverse').checked,absence:f('absence')?.value??c.absence,absenceDocs:f('absenceDocs')?.value??c.absenceDocs,negative:f('negative')?.value??c.negative,description:f('description').value,_req:f('required').checked}; });
  for(const t of themes) t.required=crits.filter(c=>c._req&&c.theme===t.name).map(c=>c.id);
  return normalizeGrid({...next,themes,criteria:crits});
}
async function searchAiKeywords(i,wrap){
  const g=activeGrid(); const c=g.criteria[i]; if(!c) return; searchUi.busy=`c${i}`; renderSearches(wrap);
  try{ const pr=keywordPrompt(c,g); const o=parseLlmObject(await llmComplete({system:pr.system,user:pr.user,maxTokens:800},{invokeFunction:invokeLlmCloudFunction}));
    const merge=(a,b)=>[...new Set([...a,...(Array.isArray(b)?b:[]).map(x=>String(x).trim()).filter(Boolean)])];
    const before=c.keywords.length+c.context.length+c.exclude.length;
    c.keywords=merge(c.keywords,o.keywords); c.context=merge(c.context,o.context); c.exclude=merge(c.exclude,o.exclude); storeGrid(g);
    toast(`${c.keywords.length+c.context.length+c.exclude.length-before} terme(s) proposé(s) pour « ${c.label} » : vérifiez-les avant d’analyser.`,'success'); learn('search_grid_ai',{grid:g.name,criterion:c.label},activeProject());
  }catch(err){ toast(`IA indisponible : ${err?.message||err}`,'error'); }
  finally{ searchUi.busy=''; renderSearches(wrap); }
}
async function searchAiGrid(desc,wrap){
  if(!desc.trim()){ toast('Décrivez d’abord la recherche à créer.','warn'); return; }
  searchUi.busy='grid'; renderSearches(wrap);
  try{ const pr=gridPrompt(desc.trim()); const o=parseLlmObject(await llmComplete({system:pr.system,user:pr.user,maxTokens:2500},{invokeFunction:invokeLlmCloudFunction}));
    const g=storeGrid({...o,id:`g${Date.now().toString(36)}`,description:desc.trim()}); if(!g.criteria.length) throw new Error('aucun critère proposé');
    searchUi.editing=true; toast(`Grille « ${g.name} » créée (${g.criteria.length} critère(s)) : relisez les mots-clés.`,'success'); learn('search_grid_ai',{grid:g.name,criteria:g.criteria.length},activeProject());
  }catch(err){ toast(`Création impossible : ${err?.message||err}`,'error'); }
  finally{ searchUi.busy=''; renderSearches(wrap); }
}
// v2.15.0 — plans : repérés à la lecture (grand format), non analysés, mesurés dans Ashton (iframe, même origine).
// Ashton renvoie une table de correspondance : longueurs / largeurs / surfaces (min, moy, max) et quantités ; une
// quantité reliée à une colonne (Nombre de brasseurs d'air…) alimente cette colonne comme un document de type Plan.
// Kutch (règle d'architecte triangulaire) : pictogramme d'Ashton, placé après son nom.
const KUTCH_ICON='<svg class="kutch-ico" viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(-30 12 12)" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M1 9h22v6H1z"/><path d="M1 12.5h22" stroke-width="1"/><path d="M4 9v1.8M7 9v1M10 9v1.8M13 9v1M16 9v1.8M19 9v1"/></g></svg>';
let ashtonFrame=null;
// v2.18.0 — check : ouverture depuis une ligne de l'onglet Recherches ; Ashton n'offre alors que l'outil de ce critère et renvoie Oui / Non.
const ASHTON_VERSION='0.7.1';
function openAshton(docId,check=null){
  const p=activeProject(), d=(p.docs||[]).find(x=>x.id===docId); if(!d?.file) return toast('Redéposez ce plan pour l’ouvrir dans Ashton.','warn');
  const dlg=document.createElement('dialog'); dlg.className='ashton-dialog';
  dlg.innerHTML=`<div class="ashton-head"><b>Ashton ${KUTCH_ICON}</b><span>${escapeHtml(check?`${check.label} · ${d.name}`:d.name)}</span><button type="button" class="btn light" data-mt="close">Fermer</button></div><iframe title="Ashton — ${escapeHtml(d.name)}" src="ashton/index.html?embed=1${check?`&check=${encodeURIComponent(check.id)}`:''}&v=${ASHTON_VERSION}"></iframe>`;
  const frame=dlg.querySelector('iframe'); ashtonFrame={dlg,frame,docId,projectId:p.id,received:false,check};
  const close=()=>{ const got=ashtonFrame?.received, chk=ashtonFrame?.check; dlg.close(); dlg.remove(); ashtonFrame=null;
    if(got&&chk){ activeProject().resultView='searches'; renderAll(); return; }
    if(got){ activeProject().resultView='plans'; state.resultWorkspaceMode='detail'; switchTab('summary'); setHomeMode(false); renderAll(); } };
  dlg.querySelector('[data-mt="close"]').onclick=close; dlg.addEventListener('cancel',e=>{ e.preventDefault(); close(); });
  document.body.append(dlg); dlg.showModal();
}
window.addEventListener('message',e=>{ const mt=ashtonFrame; if(!mt||e.origin!==location.origin||e.source!==mt.frame.contentWindow) return; const m=e.data||{};
  const p=state.projects.find(x=>x.id===mt.projectId), d=p?.docs?.find(x=>x.id===mt.docId);
  if(m.type==='ashton:ready'&&d?.file) mt.frame.contentWindow.postMessage({type:'ashton:open',file:d.file,docId:d.id,quantities:PLAN_QUANTITY_FIELDS.map(f=>({key:f.key,label:f.label})),...(mt.check?{check:mt.check}:{})},location.origin);
  // Réponse d'un outil dédié : seul le critère ouvert depuis l'onglet Recherches est accepté.
  if(m.type==='ashton:check'&&p&&mt.check&&m.criterion===mt.check.id&&['Oui','Non'].includes(m.verdict)){
    p.planChecks={...(p.planChecks||{}),[m.criterion]:{verdict:m.verdict,detail:String(m.detail||'').slice(0,400),comment:String(m.comment||'').slice(0,400),proposal:['Oui','Non'].includes(m.proposal)?m.proposal:'',
      docId:mt.docId,docName:d?.name||m.docName||'Plan',page:Number(m.page)||'',sentAt:Date.now()}};
    mt.received=true; scheduleWorkspaceCheckpoint('vérification Ashton',80);
    learn('ashton_check',{criterion:m.criterion,verdict:m.verdict,proposal:m.proposal||''},p);
    toast(`${mt.check.label} : ${m.verdict==='Oui'?'conforme':'non conforme'} (Ashton).`,'success'); }
  if(m.type==='ashton:table'&&p&&m.docId===mt.docId){ const prev=(p.planTables||{})[m.docId]||{};
    p.planTables={...(p.planTables||{}),[m.docId]:{docName:m.docName||d?.name||'Plan',rows:Array.isArray(m.rows)?m.rows:[],uncalibratedPages:m.uncalibratedPages||[],sentAt:m.sentAt||Date.now(),building:prev.building||defaultPlanBuilding(d),refs:prev.refs||{}}};
    mt.received=true; recomputePlans(p,`Plan « ${m.docName||'plan'} » : ${(m.rows||[]).length} ligne(s) reçue(s) de Ashton.`); } });
function recomputePlans(p,msg){ if(p===activeProject()&&(state.docs.some(d=>d.status==='ready')||p.result)) recomputeProject(msg); else withProjectReads(p,()=>{ computeProjectResult(p); renderAll(); if(msg) toast(msg,'success'); }); scheduleWorkspaceCheckpoint('plans Ashton',80); }
function renderPlans(wrap=$('#summaryView')){
  if(!wrap) return; const p=activeProject(), plans=(p.docs||[]).filter(isPlanDoc), tables=p.planTables||{};
  const ids=[...new Set([...plans.map(d=>d.id),...Object.keys(tables)])], buildings=[...new Set((p.result?.rows||[]).map(r=>r.building).filter(b=>b&&b!=='Bâtiment unique'))];
  const n=v=>Number.isFinite(v)?formatValue(Math.round(v*100)/100):'—';
  const card=id=>{ const d=plans.find(x=>x.id===id), t=tables[id], name=d?.name||t?.docName||'Plan';
    const head=`<h4>${escapeHtml(name)} <small>${escapeHtml([d?.read?.plan?.format?`plan ${d.read.plan.format}`:'',d?.read?.pageCount?`${d.read.pageCount} page(s)`:'',d?'':'document retiré de la liste'].filter(Boolean).join(' · '))}</small></h4>
      <div class="plan-bar"><button type="button" class="btn ${t?'light':'primary'}" data-plan-open="${id}" ${d?.file?'':'disabled'} title="${d?.file?'':'Redéposez ce plan pour l’ouvrir'}">Kutcher ${KUTCH_ICON}</button>
      ${t?`<label>Quantités affectées à <select data-plan-building="${id}">${[['Bâtiment unique','Toute l’opération'],...buildings.map(b=>[b,b])].map(([v,l])=>`<option value="${escapeHtml(v)}" ${t.building===v?'selected':''}>${escapeHtml(l)}</option>`).join('')}</select></label><small>Reçu le ${new Date(t.sentAt).toLocaleString('fr-FR')}</small><button type="button" class="btn light danger" data-plan-drop="${id}">Retirer le tableau</button>`:''}</div>`;
    if(!t) return `<section class="eco-group plan-card">${head}<p class="srch-desc">Ouvrez le plan dans Ashton, mesurez puis « Envoyer vers ExtracTerre » : la table de correspondance s’affiche ici.</p></section>`;
    const rows=t.rows.map(r=>{ const field=planRowField(t,r), ref=t.refs?.[r.key]??r.ref; return `<tr><td>${PLAN_KIND[r.kind]||r.kind}</td>
      <td>${r.kind==='quantite'?`<input class="eco-input" list="planQtyList" data-plan-ref="${id}" data-key="${escapeHtml(r.key)}" value="${escapeHtml(ref)}" aria-label="Mot-clé de la quantité">`:escapeHtml(ref)}</td><td>${r.n}</td>
      ${r.kind==='quantite'?`<td colspan="3" class="plan-total">${n(r.total)} u</td><td>${field?`→ ${escapeHtml(FIELD_MAP[field].label)}`:'<span class="muted">aucune colonne : reste dans cet onglet</span>'}</td>`
        :`<td>${n(r.min)}</td><td>${n(r.avg)}</td><td>${n(r.max)}</td><td class="muted">${r.kind==='surface'?'m²':'m'}</td>`}</tr>`; }).join('');
    return `<section class="eco-group plan-card">${head}${t.uncalibratedPages?.length?`<p class="warning">Page(s) ${t.uncalibratedPages.join(', ')} non étalonnée(s) dans Ashton : leurs longueurs et surfaces ne sont pas comptées.</p>`:''}
      ${t.rows.length?`<div class="table-scroll"><table class="plan-table"><thead><tr><th>Type</th><th>Référence</th><th>Mesures</th><th>Min</th><th>Moy</th><th>Max</th><th>Unité / colonne</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="srch-desc">Tableau vide.</p>'}</section>`; };
  wrap.innerHTML=`<div class="project-detail-banner"><div><h3>${escapeHtml(projectTitle(p))}</h3><small>Plans · ${plans.length} plan(s) détecté(s) · mesures Ashton</small></div><button id="detailBackOverview" type="button">← Synthèse projets</button></div>
    <datalist id="planQtyList">${PLAN_QUANTITY_FIELDS.map(f=>`<option value="${escapeHtml(f.label)}">`).join('')}</datalist>
    ${ids.length?ids.map(card).join(''):'<div class="empty-state"><h3>Aucun plan dans ce projet</h3><p>Déposez les plans PDF avec les autres documents : ils sont reconnus à leur format et se mesurent dans Ashton.</p></div>'}
    <small class="llm-hint">Longueurs, largeurs et surfaces : minimum, moyenne et maximum des mesures de chaque référence. Une quantité dont le mot-clé correspond à une colonne (ex. « Brasseur d’air ») renseigne cette colonne dans les autres onglets ; vérifiez le bâtiment affecté.</small>`;
  $('#detailBackOverview')?.addEventListener('click',showProjectsOverview);
  wrap.querySelectorAll('[data-plan-open]').forEach(b=>b.onclick=()=>openAshton(b.dataset.planOpen));
  wrap.querySelectorAll('[data-plan-building]').forEach(sel=>sel.onchange=()=>{ p.planTables[sel.dataset.planBuilding].building=sel.value; recomputePlans(p,'Quantités du plan réaffectées.'); });
  wrap.querySelectorAll('[data-plan-ref]').forEach(inp=>inp.onchange=()=>{ const t=p.planTables[inp.dataset.planRef]; t.refs={...(t.refs||{}),[inp.dataset.key]:inp.value.trim()}; recomputePlans(p,''); });
  wrap.querySelectorAll('[data-plan-drop]').forEach(b=>b.onclick=()=>{ const t={...p.planTables}; delete t[b.dataset.planDrop]; p.planTables=t; recomputePlans(p,'Tableau du plan retiré.'); });
}
// v2.18.0 — bouton Ashton des lignes vérifiables sur plan ; plusieurs plans : choix du plan avant l'ouverture.
function ashtonCheckButtons(p,c){ const plans=(p.docs||[]).filter(d=>isPlanDoc(d)&&d.file), done=(p.planChecks||{})[c.id];
  const title=plans.length?`Vérifier sur le plan dans Ashton (outil « ${ASHTON_CHECKS[c.id]} » seulement)`:'Aucun plan disponible : dans la liste des pièces, choisissez « Plan » pour le document (ou redéposez-le)';
  return `<span class="srch-ashton"><button type="button" class="btn light" data-srch-ashton="${c.id}" ${plans.length?'':'disabled'} title="${escapeHtml(title)}">${done?(done.verdict==='Oui'?'✓ ':'✗ '):''}Ashton ${KUTCH_ICON}</button>${done?`<button type="button" class="btn light danger srch-ashton-clear" data-srch-ashton-clear="${c.id}" title="Retirer la réponse d’Ashton (${escapeHtml(new Date(done.sentAt).toLocaleString('fr-FR'))})" aria-label="Retirer la réponse d’Ashton">×</button>`:''}</span>`; }
function openAshtonCheck(id,g){ const p=activeProject(), c=g.criteria.find(x=>x.id===id); if(!c||!hasAshtonCheck(id)) return;
  const plans=(p.docs||[]).filter(d=>isPlanDoc(d)&&d.file), check={id,label:c.label,tool:ASHTON_CHECKS[id]};
  if(!plans.length) return toast('Aucun plan disponible : choisissez « Plan » pour le document dans la liste des pièces.','warn');
  if(plans.length===1) return openAshton(plans[0].id,check);
  const prev=(p.planChecks||{})[id]?.docId, dlg=document.createElement('dialog'); dlg.className='ashton-pick';
  dlg.innerHTML=`<form method="dialog"><h3>${escapeHtml(c.label)}</h3><p class="srch-desc">Sur quel plan vérifier ce point ?</p>${plans.map(d=>`<button class="btn ${d.id===prev?'primary':'light'}" value="${d.id}">${escapeHtml(d.name)}</button>`).join('')}<button class="btn light" value="">Annuler</button></form>`;
  dlg.addEventListener('close',()=>{ const v=dlg.returnValue; dlg.remove(); if(v) openAshton(v,check); }); document.body.append(dlg); dlg.showModal(); }
// v2.19.1 — critères qui acceptent le statut « Partiel ».
const SRCH_PARTIAL_IDS=new Set(['hall_sas','porte_a2p']); // v2.41.0 — bloc-porte : A2P + équivalent du BP1 = Partiel
function renderSearches(wrap=$('#summaryView')){
  if(!wrap) return; const p=activeProject(); const gs=loadGrids(); const g=activeGrid(gs);
  const ov=(p.searchOverrides||{})[g.id]||{}; const r=runSearchGrid(g,p.docs||[],ov,p.planTables,p.planChecks,p.result);
  const themeHtml=t=>{ const s=r.themes[t.name]||{}; const crits=g.criteria.filter(c=>c.theme===t.name);
    const verdict=s.applicable===false?'<span class="badge muted">Non applicable</span>':s.ok?'<span class="badge ok">Indices suffisants</span>':'<span class="badge warn">Indices insuffisants</span>';
    return `<section class="eco-group srch-theme"><h4>${escapeHtml(t.name)} <small>${s.found??0} / ${t.min} minimum${s.required?` · obligatoire${s.required>1?'s':''} : ${s.requiredOk?'trouvé':'non trouvé'}`:''}</small> ${verdict}</h4>
    ${crits.map(c=>{ const x=r.criteria[c.id]; const cls=x.manual&&!x.partial?'manual':x.partial?'partial':x.found?'ok':x.contrary?'contrary':'none'; const ic={ok:'✓',contrary:'✗',none:'·',manual:'✎',partial:'◐'}[cls];
      return `<div class="srch-row ${cls}"><span class="srch-ic" aria-hidden="true" title="${escapeHtml(`Statut : ${SEARCH_STATUS[x.absence]||'—'}${x.absence==='ABSENT_PAR_INFERENCE'?` (documents lus : ${x.absenceDocsRead.join(', ')})`:''}`)}">${ic}</span><div class="srch-main"><strong>${escapeHtml(c.label)}${t.required.includes(c.id)?' <em>(obligatoire)</em>':''}</strong>${searchCell(c,x)&&searchCell(c,x)!=='Oui'?`<span class="srch-val">${escapeHtml(searchCell(c,x))}</span>`:''}${c.description?`<small>${escapeHtml(c.description)}</small>`:''}
      ${x.evidence.length?`<details><summary>${x.evidence.length} ${c.kind==='field'?`bâtiment${x.evidence.length>1?'s':''} · source${x.evidence.length>1?'s':''}`:'citation(s)'}</summary><ul>${x.evidence.slice(0,80).map(e=>`<li>${e.fromField?`<b>${escapeHtml(e.building)}</b> · ${escapeHtml(e.doc)}${e.page!==''&&e.page!==undefined?` · p. ${escapeHtml(String(e.page))}`:''}${e.ok?'':' (hors seuil)'}<br>${escapeHtml(e.line)}${e.context?`<small>${escapeHtml(e.context)}</small>`:''}</li>`:`<b>${escapeHtml(e.doc)}</b> · p. ${e.page}${c.kind==='number'||c.kind==='stats'?` · ${escapeHtml(e.values.join(' ; '))}${e.ok?'':' (hors seuil)'}`:''}<br>${escapeHtml(e.line)}<small>${escapeHtml(e.context)}</small></li>`}`).join('')}</ul></details>`:c.kind==='field'?`<small class="srch-field-note">${FIELD_MAP[c.field]?`Colonne « ${escapeHtml(FIELD_MAP[c.field].label)} » vide pour ce projet.`:`Colonne inconnue : « ${escapeHtml(c.field||'?')} ».`}</small>`:''}</div>
      <span class="srch-side">${hasAshtonCheck(c.id)?ashtonCheckButtons(p,c):''}<select data-srch-ov="${c.id}" aria-label="Décision pour ${escapeHtml(c.label)}"><option value="">Auto</option>${(SRCH_PARTIAL_IDS.has(c.id)?['Oui','Partiel','Non','Sans objet']:['Oui','Non','Sans objet']).map(o=>`<option ${x.manual===o?'selected':''}>${o}</option>`).join('')}</select></span></div>`; }).join('')}</section>`; };
  wrap.innerHTML=`<div class="project-detail-banner"><div><h3>${escapeHtml(projectTitle(p))}</h3><small>Recherches personnalisées · ${r.documents.length} document(s) lu(s)${g.docFilter?` (filtre : ${escapeHtml(g.docFilter)})`:''}</small></div><button id="detailBackOverview" type="button">← Synthèse projets</button></div>
  <section class="srch-bar"><label>Grille <select id="srchGrid">${gs.map(x=>`<option value="${escapeHtml(x.id)}" ${x.id===g.id?'selected':''}>${escapeHtml(x.name)}</option>`).join('')}</select></label>
    <button type="button" class="btn ${searchUi.editing?'primary':'secondary'}" data-srch="edit">${searchUi.editing?'Fermer le paramétrage':'⚙ Paramétrer'}</button><button type="button" class="btn light" data-srch="new">+ Nouvelle</button><button type="button" class="btn light" data-srch="dup">Dupliquer</button>
    <button type="button" class="btn light" data-srch="export">Exporter (.json)</button><label class="btn light" for="srchImport">Importer</label><input id="srchImport" type="file" accept=".json,application/json" hidden><button type="button" class="btn light danger" data-srch="delete">Supprimer</button></section>
  ${g.description?`<p class="srch-desc">${escapeHtml(g.description)}</p>`:''}
  ${searchUi.editing?renderSearchEditor(g):''}
  ${!r.documents.length&&!r.fieldHits?`<div class="empty-state"><h3>Aucun document à lire</h3><p>Ajoutez et analysez des documents (CCTP, tableaux de surfaces…) dans ce projet${g.docFilter?`, dont le nom ou le type contient « ${escapeHtml(g.docFilter)} »`:''}.</p></div>`:''}
  ${g.themes.map(themeHtml).join('')}
  <small class="llm-hint">Chaque résultat cite le document, la page et la ligne. Les indices relevés ne valent pas conformité : vérifiez les citations ; « Auto » peut être remplacé par votre décision.</small>`;
  $('#detailBackOverview')?.addEventListener('click',showProjectsOverview);
  $('#srchGrid').onchange=e=>{ setActiveGrid(e.target.value); renderSearches(wrap); };
  wrap.querySelectorAll('[data-srch-ashton]').forEach(b=>b.onclick=()=>openAshtonCheck(b.dataset.srchAshton,g));
  wrap.querySelectorAll('[data-srch-ashton-clear]').forEach(b=>b.onclick=()=>{ const id=b.dataset.srchAshtonClear; const c={...(p.planChecks||{})}; delete c[id]; p.planChecks=c; renderSearches(wrap); scheduleWorkspaceCheckpoint('vérification Ashton retirée'); });
  wrap.querySelectorAll('[data-srch-ov]').forEach(sel=>sel.onchange=()=>{ p.searchOverrides=p.searchOverrides||{}; const o=p.searchOverrides[g.id]=p.searchOverrides[g.id]||{}; if(sel.value) o[sel.dataset.srchOv]=sel.value; else delete o[sel.dataset.srchOv]; renderSearches(wrap); scheduleWorkspaceCheckpoint('décision recherche'); });
  const act={edit:()=>{ searchUi.editing=!searchUi.editing; },
    new:()=>{ storeGrid({id:`g${Date.now().toString(36)}`,name:'Nouvelle recherche',themes:[{name:'Critères',min:1}],criteria:[{theme:'Critères',label:'Nouveau critère',keywords:[]}]}); searchUi.editing=true; },
    dup:()=>{ storeGrid({...g,id:`g${Date.now().toString(36)}`,name:`${g.name} (copie)`}); },
    export:()=>{ downloadBlob(new Blob([JSON.stringify(g,null,2)],{type:'application/json'}),`ExtracTerre_recherche_${g.name.replace(/[^\w-]+/g,'_')}.json`); },
    delete:()=>{ if(!confirm(`Supprimer la grille « ${g.name} » de ce poste ?`)) return; saveGrids(gs.filter(x=>x.id!==g.id)); },
    'add-crit':()=>{ const n=collectGridFromEditor(wrap,g); n.criteria.push({id:`c${Date.now().toString(36)}`,theme:n.themes[0]?.name||'Critères',label:'Nouveau critère',kind:'presence',keywords:[],context:[],exclude:[],window:4}); storeGrid(n); },
    'ai-grid':()=>{ searchAiGrid($('#srchAiDesc')?.value||'',wrap); return 'async'; }};
  wrap.querySelectorAll('[data-srch]').forEach(b=>b.onclick=()=>{ if(act[b.dataset.srch]?.()!=='async') renderSearches(wrap); });
  wrap.querySelectorAll('[data-srch-ai]').forEach(b=>b.onclick=()=>{ storeGrid(collectGridFromEditor(wrap,g)); searchAiKeywords(Number(b.dataset.srchAi),wrap); });
  wrap.querySelectorAll('[data-srch-del]').forEach(b=>b.onclick=()=>{ const n=collectGridFromEditor(wrap,g); n.criteria.splice(Number(b.dataset.srchDel),1); storeGrid(n); renderSearches(wrap); });
  const ed=wrap.querySelector('.srch-editor'); if(ed) ed.addEventListener('change',e=>{ if(e.target.id==='srchAiDesc') return; storeGrid(collectGridFromEditor(wrap,g)); renderSearches(wrap); });
  $('#srchImport').onchange=async e=>{ const f=e.target.files?.[0]; if(!f) return; try{ if(f.size>2*1024*1024) throw new Error('fichier trop volumineux'); const o=JSON.parse(await f.text()); const gg=normalizeGrid(o); if(!gg.criteria.length) throw new Error('aucun critère'); if(gs.some(x=>x.id===gg.id)) gg.id=`g${Date.now().toString(36)}`; storeGrid(gg); toast(`Grille « ${gg.name} » importée.`,'success'); }catch(err){ toast(`Grille illisible : ${err?.message||err}`,'error'); } renderSearches(wrap); };
}

// v2.7.0 — export JSON de la session (opérations, valeurs retenues et leurs sources, saisies, économie, recherches) ;
// le contenu des documents n'y figure pas. Version allégée (identité + recherches) pour l'observatoire des recherches.
function compactSearch(r){ return {criteria:Object.fromEntries(r.grid.criteria.map(c=>{ const x=r.criteria[c.id]; return [c.id,{found:x.found,contrary:!!x.contrary,partial:!!x.partial,manual:x.manual||'',absence:x.absence||'',value:searchCellValue(c,x),values:x.values,evidence:x.evidence.slice(0,5).map(e=>({doc:e.doc,page:e.page,line:e.line,ctx:String(e.context||'').slice(0,400),ok:e.ok!==false,...(e.negative?{negative:true}:{})}))}]; })),themes:r.themes,documents:r.documents}; }
// v2.19.1 — flux de l'observatoire des recherches : sans citations ni noms de documents (l'observatoire ne les lit pas ;
// avec une centaine d'opérations, le flux dépassait le stockage local et l'observatoire restait sur l'envoi précédent).
// Le dernier résultat de chaque grille est gardé dans le projet (searchCache) : une opération dont le texte des documents
// n'est plus en mémoire (sauvegarde « résultats seuls », session importée sans documents) reste comptée.
function feedSearch(r){ return {criteria:Object.fromEntries(r.grid.criteria.map(c=>{ const x=r.criteria[c.id]; return [c.id,{found:x.found,contrary:!!x.contrary,partial:!!x.partial,manual:x.manual||'',absence:x.absence||'',value:searchCellValue(c,x),values:(x.values||[]).slice(0,c.kind==='stats'?400:20)}]; })),themes:r.themes,docCount:r.documents.length}; }
// Empreinte de ce dont dépend une recherche : grille, documents lus (et leur date d'analyse), décisions, plans Ashton.
const srchHash=s=>{ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(36); };
function searchSignature(p,g){ const fields=g.criteria.filter(c=>c.kind==='field').map(c=>c.field); return srchHash(JSON.stringify([fields.length?(p.result?.rows||[]).map(r=>[r.building,...fields.map(f=>r[f]??null)]):0,g,(p.docs||[]).filter(d=>d.status==='ready').map(d=>[d.id,d.analysisCachedAt||0,d.persistenceMode||'']),p.searchOverrides?.[g.id]||{},p.planTables||{},p.planChecks||{}])); }
function feedSearches(p,grids){ const out={};
  for(const g of grids){ const sig=searchSignature(p,g), c=p.searchCache?.[g.id];
    if(c&&c.sig===sig){ const {sig:_s,cachedAt:_c,...v}=c; out[g.id]=v; continue; }
    const r=runSearchGrid(g,p.docs||[],p.searchOverrides?.[g.id]||{},p.planTables,p.planChecks,p.result);
    if(r.documents.length||r.fieldHits){ out[g.id]=feedSearch(r); p.searchCache={...(p.searchCache||{}),[g.id]:{...out[g.id],sig,cachedAt:new Date().toISOString()}}; }
    else if(c){ const {sig:_s,cachedAt:_c,...v}=c; out[g.id]=v; }
    else if(Object.keys(p.searchOverrides?.[g.id]||{}).length) out[g.id]=feedSearch(r); }
  return out; }
// v2.20.7 — une opération à la fois : son texte est rechargé pour ses recherches, puis libéré.
async function sessionSnapshot({details=true,onRebuild=null,onStep=null}={}){
  await ensureAllRebuilt(onRebuild); const grids=loadGrids(), operations=[], list=state.projects.filter(p=>!projectIsEmpty(p));
  for(const [i,p] of list.entries()){ if(onStep){ onStep(i,list.length,p); await yieldToBrowser(); } await ensureProjectReads(p); operations.push(sessionOperation(p,grids,details)); releaseProjectReads(p); }
  return {format:'extracterre-session',schema:1,appVersion:APP_VERSION,exportedAt:new Date().toISOString(),grids,operations};
}
function sessionOperation(p,grids,details){ { const id=projectIdentity(p);
      const base={id:p.id,title:projectTitle(p),identity:id,completion:projectCompletion(p),profile:projectProfile(p),documents:(p.docs||[]).map(d=>({name:d.name,type:d.type,size:d.size,status:d.status})),
        searches:details?Object.fromEntries(grids.map(g=>[g.id,runSearchGrid(g,p.docs||[],p.searchOverrides?.[g.id]||{},p.planTables,p.planChecks,p.result)]).filter(([,r])=>r.documents.length||r.fieldHits||Object.keys(p.searchOverrides?.[r.grid.id]||{}).length).map(([k,r])=>[k,compactSearch(r)])):feedSearches(p,grids)}; // opérations sans document lu : pas de résultat de recherche
      if(!details) return base;
      return {...base,rows:p.result?.rows||[],reliability:p.result?reliabilityTable(p.result):{},finals:(p.result?.finals||[]).map(o=>({building:o.building,field:o.field,value:o.value,fileName:o.fileName,docType:o.docType,page:o.page,confidence:o.confidence,method:o.method,excerpt:o.excerpt,
          // v3.1.0 — écart Salesforce ↔ documents (TotalRecoll le propose aussi) : valeur des documents, choix de l'utilisateur.
          ...(o.documentValue!==undefined?{documentValue:o.documentValue,documentFile:o.documentFile||'',documentPage:o.documentPage||''}:{}),...(o.sfChoice==='doc'?{sfChoice:'doc',sfValue:o.sfValue}:{}),...(o.sfCheck?{sfCheck:o.sfCheck.status}:{})})),sfDocChoice:p.sfDocChoice||{},
        manualValues:p.manualValues||{},manualPasteRows:p.manualPasteRows||[],freePasteRows:p.freePasteRows||[],planTables:p.planTables||{},planChecks:p.planChecks||{},favorite:!!p.favorite,economic:p.economic?.values||null,searchOverrides:p.searchOverrides||{}}; }
}
// v2.23.1 — témoin d'avancement de l'export de session : carte flottante (étape, opération en cours, %, taille écrite).
// Trois étapes pesées : recalcul des opérations en attente, recherches de chaque opération, écriture de chaque opération.
function exportProgress(title){
  const el=document.createElement('div'); el.className='export-progress indeterminate'; el.setAttribute('role','status'); el.setAttribute('aria-live','polite');
  el.innerHTML=`<div class="startup-card"><strong>${escapeHtml(title)}</strong><span class="startup-msg">Préparation…</span><span class="startup-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></span><small class="export-detail"></small></div>`;
  document.body.append(el);
  const set=(msg,ratio=null,detail='')=>{ const pct=ratio===null?null:Math.round(Math.max(0,Math.min(1,ratio))*100);
    el.querySelector('.startup-msg').textContent=pct===null?msg:`${msg} · ${pct} %`; el.querySelector('.startup-bar i').style.width=pct===null?'':`${pct}%`;
    el.querySelector('.startup-bar').setAttribute('aria-valuenow',pct===null?'':String(pct)); el.querySelector('.export-detail').textContent=detail; el.classList.toggle('indeterminate',pct===null); };
  return {set,done(msg,detail=''){ set(msg,1,detail); el.classList.add('ok'); setTimeout(()=>el.remove(),3500); },close(){ el.remove(); }};
}
let sessionExportRunning=false;
// v2.39.1 — export de session PAR PAQUETS (300 opérations par fichier) : une session de 800+ opérations faisait planter
// l'onglet pendant le recalcul (vers la 550e) puis à l'écriture. Chaque paquet est recalculé, écrit sur le disque, puis la
// mémoire de ses opérations est libérée avant le paquet suivant. Fichiers « …_partie-1-sur-3.json » : chacun est une session
// complète à lui seul (TotalRecoll et « Importer une session » acceptent plusieurs fichiers et les fusionnent).
const SESSION_EXPORT_CHUNK=300;
// v2.39.2 — texte brut des très gros fichiers non exporté (tableurs ACV Vizcab jusqu'à 70 Mo → 217 Mo de texte stocké, XML RSET
// de 5 à 11 Mo) : il faisait planter l'onglet à l'écriture et ne sert ni à TotalRecoll ni aux valeurs (déjà extraites).
function sessionSkipRead(d){ const ext=String(d?.name||'').toLowerCase().split('.').pop(), size=Number(d?.size)||0;
  return (['xlsx','xlsm','xls','csv'].includes(ext)&&size>2e6)||(ext==='xml'&&size>4e6); }
async function exportSessionJson(){
  if(sessionExportRunning){ toast('Export de la session déjà en cours.','warn'); return; }
  sessionExportRunning=true; const btn=$('#exportSessionBtn'); if(btn) btn.disabled=true;
  // Dossier choisi dès le clic (Chrome l'exige juste après le clic) ; sinon téléchargements successifs.
  let dir=null;
  if(typeof window.showDirectoryPicker==='function'){
    try{ dir=await window.showDirectoryPicker({id:'extracterre-session',mode:'readwrite'}); }
    catch(err){ if(err?.name==='AbortError'){ sessionExportRunning=false; if(btn) btn.disabled=false; return; } console.warn('Choix du dossier impossible, téléchargements',err); dir=null; }
  }
  const ui=exportProgress('Export de la session');
  try{ await exportSessionRun(ui,dir); }
  catch(err){ ui.close(); throw err; }
  finally{ sessionExportRunning=false; if(btn) btn.disabled=false; }
}
async function exportSessionRun(ui,dir=null){
  setLocalSaveUi('Export de la session…');
  // v3.1.0 — onglet nommé : seulement ses opérations ; « Toutes » : toutes (comme avant).
  const tabName=activeSessionTabName(), tabSlug=tabName?'_'+tabName.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,''):'';
  const all=state.projects.filter(p=>!projectIsEmpty(p)&&inSessionTab(p)); if(!all.length){ ui.close(); toast(tabName?`Aucune opération dans l’onglet « ${tabName} ».`:'Aucune opération à exporter.','warn'); setLocalSaveUi('Prêt',lastLocalSaveAt); return; }
  const chunks=[]; for(let i=0;i<all.length;i+=SESSION_EXPORT_CHUNK) chunks.push(all.slice(i,i+SESSION_EXPORT_CHUNK));
  const K=chunks.length, N=all.length, date=new Date().toISOString().slice(0,10), grids=loadGrids();
  const fileName=k=>K===1?`ExtracTerre_session_${date}${tabSlug}.json`:`ExtracTerre_session_${date}${tabSlug}_partie-${k+1}-sur-${K}.json`;
  const heavy=[]; let done=0, totalBytes=0, skipped=0;
  for(const [k,list] of chunks.entries()){
    const tag=K>1?` (fichier ${k+1}/${K})`:'';
    // 1. Recalcul des opérations du paquet seulement.
    const freed=[];
    for(const [i,p] of list.entries()){ ui.set(`Recalcul des opérations ${done+i+1}/${N}${tag}`,(done+i/3)/N,projectTitle(p)||''); await yieldToBrowser();
      if(p.pendingRebuild||!p.result){ await rebuildProject(p); releaseProjectReads(p); } }
    // 2. Tête du fichier (valeurs retenues, recherches) du paquet.
    const operations=[];
    for(const [i,p] of list.entries()){ ui.set(`Préparation des recherches ${done+i+1}/${N}${tag}`,(done+list.length/3+i/3)/N,projectTitle(p)||''); await yieldToBrowser();
      await ensureProjectReads(p); operations.push(sessionOperation(p,grids,true)); releaseProjectReads(p); }
    const snap={format:'extracterre-session',schema:1,appVersion:APP_VERSION,exportedAt:new Date().toISOString(),...(K>1?{part:k+1,parts:K}:{}),...(tabName?{sessionTab:{name:tabName}}:{}),grids,operations};
    // 3. Écriture : sur le disque opération par opération (dossier choisi), sinon fichier en mémoire du seul paquet.
    let w=null, parts=[], bytes=0;
    if(dir){ const fh=await dir.getFileHandle(fileName(k),{create:true}); w=await fh.createWritable(); }
    const put=async x=>{ const b=new Blob([x]); bytes+=b.size; if(w) await w.write(b); else parts.push(b); };
    try{
      const head=JSON.stringify(snap,null,1); operations.length=0;
      await put(head.slice(0,head.lastIndexOf('}')).replace(/\s+$/,'')+',\n "workspaceFormat": "lines-v1",\n "workspace": {"projects": [\n');
      for(const [i,p] of list.entries()){ ui.set(`Écriture des opérations ${done+i+1}/${N}${tag}`,(done+2*list.length/3+i/3)/N,`${projectTitle(p)||''} — ${formatBytes(totalBytes+bytes)} écrits`); await yieldToBrowser();
        // v2.39.1 — une opération écrite document par document (texte chargé, écrit puis libéré un document à la fois) :
        // une opération à très gros documents faisait planter l'onglet (texte + copie + chaîne entière en mémoire).
        const keep=p.id===state.activeProjectId||analysisControl.running;
        await put(i?',':'');
        for(const part of serializeProjectFullParts(p,{
          before:async d=>{ if(!docReadLoaded(d)) await loadDocumentReads([d]); },
          after:d=>{ if(!keep) unloadDocumentRead(d); },
          skipRead:sessionSkipRead,
          tooBig:(d,why)=>{ if(why==='skipped') skipped++; else heavy.push(projectTitle(p)||''); } })) await put(typeof part==='string'?part:await part);
        await put('\n'); releaseProjectReads(p); }
      await put(']}\n}\n');
      if(w) await w.close(); else downloadBlob(new Blob(parts,{type:'application/json'}),fileName(k));
    }catch(err){ try{ await w?.abort?.(); }catch{} throw err; }
    parts=null; totalBytes+=bytes; done+=list.length;
    // 4. Mémoire du paquet libérée (sauf l'opération ouverte) : résultat recalculé à l'ouverture, tuiles gardées en cache.
    for(const p of list) if(freeProjectResult(p)) freed.push(p);
    await yieldToBrowser();
  }
  setLocalSaveUi('Session restaurée',lastLocalSaveAt);
  if(skipped) toast(`${skipped} très gros fichier(s) (tableurs ACV de plus de 2 Mo, XML de plus de 4 Mo) exporté(s) sans leur texte brut : valeurs et lectures gardées.`,'info');
  if(heavy.length) toast(`${heavy.length} opération(s) trop volumineuse(s) exportée(s) sans le texte brut des documents : ${heavy.slice(0,5).join(', ')}${heavy.length>5?'…':''}`,'warn');
  ui.done('Session exportée',`${N} opération(s) · ${K} fichier(s) · ${formatBytes(totalBytes)}${dir?` · dossier « ${dir.name} »`:''}`);
  toast(`Session${tabName?` « ${tabName} »`:''} exportée : ${N} opération(s) en ${K} fichier(s)${K>1?' (à déposer ensemble dans TotalRecoll ou « Importer une session »)':''}.`,'success');
}
// v2.12.1 — import d'une session exportée : les opérations s'ajoutent à la liste. Un export complet (« workspace »)
// restitue documents lus, occurrences et saisies ; un export plus ancien restitue les valeurs retenues (avec leur source),
// les saisies, les collages et l'économie, sans le texte des documents.
// v2.22.1 — lecture en flux, ligne par ligne : la tête (jusqu'à « "projects": [ »), puis une opération à la fois. Format
// "lines-v1" : une opération par ligne ; ancien format (indenté) : une opération va de « {» à « } » en début de ligne. Aucune
// chaîne ne contient tout le fichier, quelle que soit sa taille.
async function readSessionFile(file){
  const MARK=/"projects":\s*\[(\{?)\s*$/; const head=[]; let o=null, projects=null, buf=null, done=false, carry=[], count=0;
  const push=p=>{ projects.push(p); count++; if(count%20===0) setLocalSaveUi(`Import de la session… ${count} opération(s)`); };
  const onLine=line=>{
    if(done) return;
    if(projects===null){ const m=line.match(MARK); if(!m){ head.push(line); return; }
      head.push(line.replace(/\{\s*$/,'')); o=JSON.parse(head.join('\n').replace(/^\uFEFF?[^{]*/,'')+']}}'); head.length=0; projects=[]; if(m[1]) buf=['{']; return; }
    if(buf){ const end=/^\}(,\{|\]\}\s*)?$/.exec(line); if(!end){ buf.push(line); return; } buf.push('}'); push(JSON.parse(buf.join('\n'))); buf=end[1]===',{'?['{']:null; if(end[1]&&end[1]!==',{') done=true; return; }
    const t=line.replace(/^,/,'').trim(); if(!t) return; if(t.startsWith(']')){ done=true; return; }
    if(t==='{'){ buf=['{']; return; }
    push(JSON.parse(t));
  };
  const reader=file.stream().pipeThrough(new TextDecoderStream()).getReader();
  while(!done){ const {value,done:end}=await reader.read(); if(end) break;
    let i=0, j; while((j=value.indexOf('\n',i))>=0){ carry.push(value.slice(i,j)); const line=carry.join(''); carry=[]; onLine(line); if(done) break; i=j+1; }
    if(!done&&i<value.length) carry.push(value.slice(i)); }
  try{ reader.cancel(); }catch{}
  if(carry.length&&!done) onLine(carry.join(''));
  if(o){ o.workspace={...(o.workspace||{}),projects}; return o; }
  // Pas de liste d'opérations complètes (export sans « workspace ») : fichier lu d'un bloc.
  return JSON.parse(head.join('\n').replace(/^\uFEFF?[^{]*/,''));
}
// v3.7.2 — quiet : réouverture depuis les archives (pas de message ni d'affichage par opération) ; keepTab=false : l'opération va
// dans l'onglet ouvert, pas dans son onglet d'origine.
async function importSessionJson(file,{quiet=false,keepTab=true}={}){
  let o; try{ setLocalSaveUi('Import de la session…'); o=await readSessionFile(file); }catch(err){ toast(`Session illisible : ${err?.message||err}`,'error'); setLocalSaveUi('Prêt',lastLocalSaveAt); return []; }
  if(o?.format!=='extracterre-session'||!Array.isArray(o.operations)){ toast('Ce fichier n’est pas une session ExtracTerre.','error'); return []; }
  const date=String(o.exportedAt||'').slice(0,10)||'date inconnue', used=new Set(state.projects.map(p=>p.id)), fresh=()=>createProject(state.projects.length+1).id;
  const projects=o.workspace?.projects?.length?o.workspace.projects.map(hydrateProjectFull):o.operations.map(op=>{ const p=createProject(state.projects.length+1);
    return {...p,id:op.id||p.id,customTitle:op.title||'',operationName:op.identity?.name||op.title||'',ownerName:op.identity?.owner||'',manualValues:op.manualValues||{},manualPasteRows:op.manualPasteRows||[],freePasteRows:op.freePasteRows||[],planTables:op.planTables||{},planChecks:op.planChecks||{},favorite:!!op.favorite,searchOverrides:op.searchOverrides||{},manualEconomics:op.economic||{},
      docs:(op.documents||[]).map((d,i)=>({id:`${op.id||p.id}-doc-${i}`,name:d.name,size:d.size||0,type:d.type||'En attente',status:'missing',file:null,read:null,cachedOccurrences:null})),
      retainedOccurrences:(op.finals||[]).map(f=>({...f,docId:`import-${op.id||p.id}-${f.fileName||''}`,unit:FIELD_MAP[f.field]?.unit||'',removedDocument:true,provenanceNote:`Importé de la session JSON du ${date} (document source non joint).`}))}; });
  // v3.1.0 — session exportée d'un onglet : rangée dans l'onglet du même nom (créé au besoin) ; sinon dans l'onglet ouvert.
  const intoTab=keepTab&&o.sessionTab?.name?ensureSessionTab(o.sessionTab.name):state.activeSessionTab;
  for(const p of projects){ if(used.has(p.id)) p.id=fresh(); used.add(p.id); p.expanded=false; p.sessionTab=intoTab||''; }
  if(intoTab) state.activeSessionTab=intoTab;
  restoringWorkspace=true; try{ for(const p of projects) rebuildProjectFromCheckpoints(p); } finally { restoringWorkspace=false; }
  const cur=activeProject(); if(cur&&projectIsEmpty(cur)) state.projects=state.projects.filter(p=>p!==cur);
  state.projects.push(...projects); if(!state.projects.some(p=>p.id===state.activeProjectId)) state.activeProjectId=projects[0]?.id;
  for(const p of projects) for(const d of p.docs) if(d.status==='ready') await checkpointDocument(p,d,{quiet});
  if(!quiet){ await checkpointWorkspace('import de session',true);
  setHomeMode(true); renderAll(); }
  const docs=projects.reduce((n,p)=>n+p.docs.filter(d=>d.status==='ready').length,0);
  if(!quiet) toast(`Session du ${date} importée${intoTab?` dans l’onglet « ${state.sessionTabs.find(t=>t.id===intoTab)?.name} »`:''} : ${projects.length} opération(s)${o.workspace?` · ${docs} document(s) analysé(s)`:' · valeurs retenues et saisies (export sans documents)'}.`,'success');
  return projects;
}
// v2.12.1 — même numéro de contrat sur plusieurs tuiles : signalé une fois par doublon, et sur les tuiles concernées.
const contractKey=c=>{ const s=String(c||'').replace(/\s/g,''); return /^\d+$/.test(s)?s.replace(/^0+/,''):s.toUpperCase(); };
function contractDuplicates(){ const by=new Map(); for(const p of state.projects){ const k=contractKey(projectIdentity(p).contract); if(k) by.set(k,[...(by.get(k)||[]),p]); } return new Map([...by].filter(([,ps])=>ps.length>1)); }
const warnedDuplicates=new Set(); let dupWatch=false;
const dupSig=(k,ps)=>`${k}|${ps.map(p=>p.id).sort().join(',')}`;
function warnContractDuplicates(dups){ const fresh=[];
  // v2.15.0 — après le chargement, un doublon créé par un ajout (tableau, fiche, session, Box…) ouvre la fenêtre de choix.
  if(dupWatch){ const groups=[...dups].filter(([k,ps])=>!warnedDuplicates.has(dupSig(k,ps))); for(const [k,ps] of groups) warnedDuplicates.add(dupSig(k,ps)); if(groups.length) setTimeout(()=>openDuplicatesDialog(groups),0); return; }
  for(const [k,ps] of dups){ const sig=dupSig(k,ps); if(!warnedDuplicates.has(sig)){ warnedDuplicates.add(sig); fresh.push(ps); } }
  if(fresh.length>3) toast(`Doublons : ${fresh.length} numéros de contrat figurent sur plusieurs opérations (${fresh.slice(0,6).map(ps=>projectIdentity(ps[0]).contract).join(', ')}${fresh.length>6?'…':''}). Les tuiles concernées sont marquées « doublon ».`,'warn');
  else for(const ps of fresh) toast(`Doublon : le contrat ${projectIdentity(ps[0]).contract} figure sur ${ps.length} opérations (${ps.map(p=>projectIdentity(p).name||projectTitle(p)).join(' ; ')}).`,'warn'); }
// Doublons de contrat : une ligne par opération, « Garder » coché sur la plus complète (valeurs, puis documents, puis complétion).
function openDuplicatesDialog(groups){
  if($('#dupDialog')) return;
  const score=p=>{ const st=projectResultStats(p); return [st.values,st.docs,projectCompletion(p)]; };
  const best=ps=>ps.reduce((a,b)=>{ const x=score(a),y=score(b); for(let i=0;i<3;i++) if(x[i]!==y[i]) return y[i]>x[i]?b:a; return a; });
  const dlg=document.createElement('dialog'); dlg.id='dupDialog'; dlg.className='search-integrate-dialog box-dialog';
  dlg.innerHTML=`<div class="search-integrate-shell"><div class="search-integrate-head"><div><span class="ux-eyebrow">Doublons</span><h3>${groups.length>1?`${groups.length} contrats en double`:`Contrat ${escapeHtml(projectIdentity(groups[0][1][0]).contract)} en double`}</h3><p>Cochez les opérations à garder ; les autres sont retirées avec leurs documents. La plus complète est cochée.</p></div><button class="icon-btn" type="button" data-dup="close" aria-label="Fermer">×</button></div>
    <div class="box-list">${groups.map(([k,ps])=>{ const keep=best(ps); return `<h4>Contrat ${escapeHtml(projectIdentity(ps[0]).contract)}<small>${ps.length} opérations</small></h4>${ps.map(p=>{ const id=projectIdentity(p), st=projectResultStats(p);
      return `<label class="box-row"><input type="checkbox" data-dup-keep="${p.id}" data-dup-group="${escapeHtml(k)}"${p===keep?' checked':''}><span class="box-name">${escapeHtml(id.name||projectTitle(p))}${lastImported.has(p.id)?' <b class="op-new">nouvelle</b>':''}<small>${escapeHtml([id.code,id.owner].filter(Boolean).join(' · ')||'—')}</small></span><span class="box-date">${st.docs} doc. · ${st.buildings} bât. · ${st.values} valeurs</span><span class="box-size">${projectCompletion(p)} %</span></label>`; }).join('')}`; }).join('')}</div>
    <div class="search-integrate-foot box-foot"><span data-dup="msg"></span><button class="btn light" type="button" data-dup="close">Tout garder</button><button class="btn primary" type="button" data-dup="apply">Retirer les décochées</button></div></div>`;
  const boxes=[...dlg.querySelectorAll('[data-dup-keep]')], apply=dlg.querySelector('[data-dup="apply"]'), msg=dlg.querySelector('[data-dup="msg"]');
  // Chaque contrat garde au moins une opération.
  const check=()=>{ const empty=groups.filter(([k])=>!boxes.some(b=>b.dataset.dupGroup===k&&b.checked)); const n=boxes.filter(b=>!b.checked).length; apply.disabled=!!empty.length||!n; msg.textContent=empty.length?'Gardez au moins une opération par contrat.':`${n} opération(s) à retirer`; };
  boxes.forEach(b=>b.onchange=check); check();
  const close=()=>{ dlg.close(); dlg.remove(); };
  dlg.querySelectorAll('[data-dup="close"]').forEach(b=>b.onclick=close); dlg.addEventListener('cancel',e=>{ e.preventDefault(); close(); });
  apply.onclick=async()=>{ const drop=boxes.filter(b=>!b.checked).map(b=>state.projects.find(p=>p.id===b.dataset.dupKeep)).filter(Boolean); close();
    for(const p of drop) await removeProject(p);
    for(const [k,ps] of contractDuplicates()) warnedDuplicates.add(dupSig(k,ps));
    renderAll(); toast(`${drop.length} opération(s) en double retirée(s).`,'success'); scheduleWorkspaceCheckpoint('doublons retirés',80); };
  document.body.append(dlg); dlg.showModal();
}
// v2.40.0 — l'observatoire des recherches est passé dans TotalRecoll (onglet Recherches, lu dans les fichiers de session,
// filtrable par référentiel Tous contrats) : boutons, export dédié et page observatoire.html retirés d'ExtracTerre.

// ---------- v2.33.0 — tableau de synthèse des analyses : une ligne par opération, données cruciales et valeurs inhabituelles ----------
// [clé, titre, champs (l'un suffit), profil où la donnée est attendue]
const SYN_COLS=[['geo','Géolocalisation',['latitude']],['shab','SHAB',['shab']],['log','Logements',['housing_count','housing_total']],
  ['bbio','Bbio',['bbio'],'neuf'],['cep','Cep / Cep,nr',['cep','cepnr','cep_after_final']],['ubat','Ubat après travaux',['ubat_after'],'reno'],
  ['ic','IC construction',['ic_construction','ic_components'],'neuf'],['chauf','Chauffage',['heating_vector_after','heating_mode_after']],
  ['ecs','ECS',['ecs','ecs_vector_after']],['vmc','Ventilation',['ventilation']],['murs','Isolant murs',['wall_insulation']]];
const synthUi={q:'',filter:'',owner:''};
function synthLine(p){
  const id=projectIdentity(p), r=p.result, rows=r?.rows||[], prof=projectProfile(p);
  const short=v=>{ const s=formatValue(v); return s.length>22?s.slice(0,21)+'…':s; };
  const cols=SYN_COLS.map(([k,,keys,only])=>{
    if(only&&only!==prof) return {k,st:'na',txt:'—',title:'Non attendu pour ce type d’opération'};
    const has=rows.filter(row=>keys.some(f=>!isBlank(row[f])));
    if(!has.length) return {k,st:'miss',txt:'manque',title:rows.length?'Aucun bâtiment renseigné':'Opération sans analyse'};
    const f0=keys.find(f=>!isBlank(has[0][f])), v0=has[0][f0];
    const o=r.finals.find(x=>x.field===f0&&(x.building===has[0].building||x.building==='Bâtiment unique'));
    const odd=has.map(row=>keys.map(f=>oddValue(f,row[f])).find(Boolean)).find(Boolean)||'';
    const part=has.length<rows.length, approx=k==='geo'&&has.every(row=>/approximative/i.test(String(row.geocode_precision||'')));
    const st=part?'part':odd?'odd':approx?'approx':k==='geo'?'geo':valueOrigin(o,p)==='sf'?'sf':'ok';
    const txt=part?`${has.length} / ${rows.length} bât.`:k==='geo'?(approx?'commune':'adresse'):rows.length>1?`✓ ${rows.length} bât.`:short(v0);
    return {k,st,txt,title:[odd,k==='geo'?has[0].geocode_precision:'',o?`${o.fileName||''}`:''].filter(Boolean).join(' · ')};
  });
  const odds=[]; for(const row of rows) for(const f of FIELD_DEFS){ const why=oddValue(f.key,row[f.key]); if(why) odds.push(`${f.label} = ${formatValue(row[f.key])}${rows.length>1?` (${row.building})`:''} : ${why}`); }
  const missing=cols.filter(c=>c.st==='miss'||c.st==='part').length;
  const rc=r?reliabilityCounts(reliabilityTable(r)):{certifiee:0,sure:0,probable:0,averifier:0}, rn=rc.certifiee+rc.sure+rc.probable+rc.averifier;
  const rel={...rc,n:rn,pct:rn?Math.round((rc.certifiee+rc.sure)/rn*100):null};
  return {p,id,cols,odds,missing,rel,owner:id.owner||NO_OWNER,pct:projectCompletion(p),buildings:rows.length,docs:(p.docs||[]).length,geo:cols[0].st};
}
async function openSynthesis(){
  let dlg=$('#synthDialog'); if(!dlg){ dlg=document.createElement('dialog'); dlg.id='synthDialog'; dlg.className='search-integrate-dialog synth-dialog'; document.body.appendChild(dlg);
    dlg.addEventListener('input',e=>{ if(e.target.matches('[data-synth-q]')){ synthUi.q=e.target.value; renderSynthesis(dlg,{keepFocus:true}); } });
    dlg.addEventListener('change',e=>{ if(e.target.matches('[data-synth-filter]')){ synthUi.filter=e.target.value; renderSynthesis(dlg); } if(e.target.matches('[data-synth-owner]')){ synthUi.owner=e.target.value; renderSynthesis(dlg); } });
    dlg.addEventListener('click',async e=>{
      if(e.target.closest('[data-synth-close]')){ dlg.close(); return; }
      if(e.target.closest('[data-synth-csv]')){ synthCsv(dlg._lines||[]); return; }
      const geo=e.target.closest('[data-synth-geo]'); if(geo){ const todo=(dlg._lines||[]).filter(x=>x.geo!=='geo').map(x=>x.p); geo.disabled=true;
        const res=await geocodeProjects(todo,{onStep:(i,n)=>{ geo.textContent=`Géolocalisation ${i+1} / ${n}…`; }}); renderSynthesis(dlg); if(!res.ops) toast('Aucune adresse ni commune à géolocaliser pour ces opérations.','info'); return; }
      const tr=e.target.closest('[data-synth-go]'); if(tr){ dlg.close(); activateProject(tr.dataset.synthGo); } }); }
  dlg.innerHTML='<div class="search-integrate-shell"><div class="search-integrate-head"><div><span class="ux-eyebrow">Analyses</span><h3>Tableau de synthèse</h3><p data-synth-prep>Préparation des opérations…</p></div><button class="icon-btn" type="button" data-synth-close aria-label="Fermer">×</button></div></div>';
  if(!dlg.open) dlg.showModal();
  await ensureAllRebuilt((i,n)=>{ const el=dlg.querySelector('[data-synth-prep]'); if(el) el.textContent=`Préparation des opérations : ${i+1} / ${n}…`; });
  renderSynthesis(dlg);
}
function renderSynthesis(dlg,{keepFocus=false}={}){
  const all=state.projects.filter(p=>!projectIsEmpty(p)).map(synthLine);
  const owners=[...new Set(all.map(x=>x.owner))].sort((a,b)=>a===NO_OWNER?1:b===NO_OWNER?-1:a.localeCompare(b,'fr'));
  if(synthUi.owner&&!owners.includes(synthUi.owner)) synthUi.owner='';
  const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(); const q=fold(synthUi.q||'').trim();
  const lines=all.filter(x=>(!synthUi.owner||x.owner===synthUi.owner)&&(!q||fold([x.id.contract,x.id.name,projectTitle(x.p),x.id.code,x.owner].join(' ')).includes(q))
    &&(!synthUi.filter||(synthUi.filter==='miss'&&x.missing)||(synthUi.filter==='odd'&&x.odds.length)||(synthUi.filter==='geo'&&x.geo!=='geo')||(synthUi.filter==='rel'&&x.rel.averifier)))
    .sort((a,b)=>(b.missing+2*b.odds.length)-(a.missing+2*a.odds.length)||String(a.id.contract).localeCompare(String(b.id.contract)));
  dlg._lines=lines;
  const n=k=>all.filter(k).length;
  const kpi=`<div class="synth-kpis"><span><b>${all.length}</b>opération(s)</span><span class="${n(x=>x.geo==='miss')?'bad':''}"><b>${n(x=>x.geo==='miss'||x.geo==='part')}</b>sans géolocalisation complète</span><span><b>${n(x=>x.geo==='approx')}</b>localisée(s) à la commune</span><span class="${n(x=>x.missing)?'warn':''}"><b>${n(x=>x.missing)}</b>avec donnée(s) cruciale(s) manquante(s)</span><span class="${n(x=>x.odds.length)?'warn':''}"><b>${n(x=>x.odds.length)}</b>avec valeur(s) inhabituelle(s)</span></div>`;
  const tools=`<div class="synth-tools"><input type="search" data-synth-q placeholder="Contrat, nom, code, maître d’ouvrage" value="${escapeHtml(synthUi.q)}" aria-label="Rechercher">
    <select data-synth-filter aria-label="Filtrer">${[['','Toutes les opérations'],['miss','Données cruciales manquantes'],['odd','Valeurs inhabituelles'],['geo','Sans géolocalisation à l’adresse'],['rel','Valeurs à vérifier (fiabilité)']].map(([v,l])=>`<option value="${v}"${synthUi.filter===v?' selected':''}>${l}</option>`).join('')}</select>
    <select data-synth-owner aria-label="Maître d’ouvrage"><option value="">Tous les maîtres d’ouvrage</option>${owners.map(o=>`<option${o===synthUi.owner?' selected':''}>${escapeHtml(o)}</option>`).join('')}</select>
    <span class="badge doc">${lines.length} affichée(s)</span><button class="btn light" type="button" data-synth-geo title="Interroge l’IGN pour les opérations affichées sans position à l’adresse">⌖ Géolocaliser les manquantes</button><button class="btn light" type="button" data-synth-csv>Exporter (.csv)</button></div>`;
  const head=`<tr><th>Contrat</th><th>Opération</th><th>Maître d’ouvrage</th><th>Bât.</th><th>Docs</th><th>Complétude</th><th title="Part des valeurs certifiées (Salesforce) ou sûres">Fiabilité</th>${SYN_COLS.map(c=>`<th>${escapeHtml(c[1])}</th>`).join('')}<th>Valeurs inhabituelles</th></tr>`;
  const body=lines.slice(0,3000).map(x=>`<tr data-synth-go="${x.p.id}" title="Ouvrir l’opération"><td><b>${escapeHtml(x.id.contract||'—')}</b></td><td class="wrap">${escapeHtml(x.id.name||projectTitle(x.p))}</td><td class="wrap">${escapeHtml(x.owner===NO_OWNER?'—':x.owner)}</td><td>${x.buildings||'—'}</td><td>${x.docs}</td><td>${x.pct} %</td><td class="${x.rel.pct===null?'':x.rel.pct>=80?'c-sf':x.rel.pct>=50?'c-part':'c-miss'}" title="${x.rel.n?`${x.rel.certifiee} certifiée(s) · ${x.rel.sure} sûre(s) · ${x.rel.probable} probable(s) · ${x.rel.averifier} à vérifier`:''}">${x.rel.pct===null?'—':`${x.rel.pct} % fiables`}</td>${x.cols.map(c=>`<td class="c-${c.st}" title="${escapeHtml(c.title||'')}">${escapeHtml(c.txt)}</td>`).join('')}<td class="${x.odds.length?'c-odd wrap':''}" title="${escapeHtml(x.odds.join('\n'))}">${x.odds.length?escapeHtml(x.odds.length===1?x.odds[0]:`${x.odds.length} valeurs : ${x.odds[0]}…`):''}</td></tr>`).join('');
  const legend='<div class="tone-legend"><span><i class="v-sf"></i>Salesforce</span><span><i class="v-doc"></i>Documents</span><span><i class="odd"></i>Inhabituelle</span><span><i style="background:#fff1dc"></i>Partielle (certains bâtiments)</span><span><i style="background:#fde8e6"></i>Manquante</span><span><i style="background:#eef6e9"></i>Position à la commune</span></div>';
  const focus=keepFocus&&document.activeElement?.matches?.('[data-synth-q]'), pos=focus?document.activeElement.selectionStart:0;
  dlg.innerHTML=`<div class="search-integrate-shell"><div class="search-integrate-head"><div><span class="ux-eyebrow">Analyses</span><h3>Tableau de synthèse</h3><p>Données cruciales par opération : vides en rouge, partielles en orange, valeurs inhabituelles en jaune. Cliquez sur une ligne pour ouvrir l’opération.</p></div><button class="icon-btn" type="button" data-synth-close aria-label="Fermer">×</button></div>
    ${kpi}${tools}${legend}<div class="synth-scroll"><table class="synth-table"><thead>${head}</thead><tbody>${body||'<tr><td colspan="20">Aucune opération ne correspond.</td></tr>'}</tbody></table></div></div>`;
  if(focus){ const el=dlg.querySelector('[data-synth-q]'); el.focus(); try{ el.setSelectionRange(pos,pos); }catch{} }
}
function synthCsv(lines){
  const esc=v=>{ const s=String(v??''); return /[;"\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s; };
  const rows=[['Contrat','Opération','Maître d’ouvrage','Bâtiments','Documents','Complétude %','Valeurs fiables %','Valeurs à vérifier',...SYN_COLS.map(c=>c[1]),'Valeurs inhabituelles']]
    .concat(lines.map(x=>[x.id.contract,x.id.name||projectTitle(x.p),x.owner===NO_OWNER?'':x.owner,x.buildings,x.docs,x.pct,x.rel.pct??'',x.rel.averifier,...x.cols.map(c=>c.st==='miss'?'MANQUE':c.txt),x.odds.join(' | ')]));
  downloadBlob(new Blob(['﻿'+rows.map(r=>r.map(esc).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),`ExtracTerre_synthese_${new Date().toISOString().slice(0,10)}.csv`);
}

// v2.6.0 — export Excel : opérations choisies une à une, par maître d'ouvrage, ou l'ensemble d'ExtracTerre.
// v2.39.1 — export Excel opération par opération : recalcul si besoin, texte chargé (recherches, économie), lignes copiées dans
// le classeur, puis texte et résultat libérés (sauf l'opération ouverte). Au-delà de 100 opérations, pas de feuille
// « Occurrences » (plusieurs millions de lignes) : les valeurs retenues restent dans « Traçabilité ».
async function exportExcelStreamed(list){
  const ui=exportProgress('Export Excel'), N=list.length, many=N>EXCEL_OCCURRENCES_MAX_PROJECTS;
  try{
    const col=createExcelCollector(state.rules,{grids:loadGrids(),identity:projectIdentity,withOccurrences:!many});
    let added=0;
    for(const [i,p] of list.entries()){ ui.set(`Opérations ${i+1}/${N}`,i/(N+1),projectTitle(p)||''); await yieldToBrowser();
      const wasPending=p.pendingRebuild||!p.result;
      if(wasPending) await rebuildProject(p);
      try{ await geocodeProjectNow(p); }catch(e){ console.warn('Géolocalisation',e); }
      await ensureProjectReads(p);
      if(col.add(p)) added++;
      releaseProjectReads(p);
      freeProjectResult(p); }
    if(!added){ ui.close(); toast('Aucune opération analysée à exporter.','warn'); return; }
    scheduleWorkspaceCheckpoint('géolocalisation',80);
    ui.set('Création du fichier Excel…',N/(N+1),`${added} opération(s)`); await yieldToBrowser();
    col.write();
    ui.done('Export Excel terminé',`${added} opération(s)${many?' · sans la feuille « Occurrences » (plus de 100 opérations)':''}`);
  }catch(err){ ui.close(); throw err; }
}
async function openExportDialog(){
  // v2.39.1 — plus de recalcul de toutes les opérations avant la fenêtre (647 opérations : page plantée) ; chaque opération
  // choisie est recalculée à son tour au moment de l'export, ajoutée au classeur, puis libérée.
  let dlg=$('#exportDialog'); if(!dlg){ dlg=document.createElement('dialog'); dlg.id='exportDialog'; dlg.className='llm-dialog export-dialog'; document.body.appendChild(dlg); }
  const items=state.projects.map(p=>({p,id:projectIdentity(p),pct:projectCompletion(p)})); const ownerOf=x=>x.id.owner||NO_OWNER;
  const owners=[...new Set(items.map(ownerOf))].sort((a,b)=>a===NO_OWNER?1:b===NO_OWNER?-1:a.localeCompare(b,'fr'));
  dlg.innerHTML=`<form method="dialog" class="llm-form"><header class="llm-head"><h2>⇩ Exporter vers Excel</h2><button value="cancel" class="icon-btn" type="submit" aria-label="Fermer">×</button></header>
  <div class="llm-body"><label class="exp-all"><input type="checkbox" id="expAll"> <strong>Tout ExtracTerre</strong> <small>${items.length} opération(s)</small></label>
  ${owners.map((o,gi)=>`<fieldset class="exp-group"><legend><label><input type="checkbox" data-exp-owner="${gi}"> ${escapeHtml(o)}</label></legend>${items.filter(x=>ownerOf(x)===o).map(x=>`<label class="exp-op ${x.p.result||x.p.pendingRebuild?'':'off'}"><input type="checkbox" data-exp-p="${x.p.id}" data-exp-g="${gi}" ${x.p.result||x.p.pendingRebuild?'':'disabled'} ${x.p.id===state.activeProjectId&&x.p.result?'checked':''}> <span><b>${escapeHtml(x.id.contract||'Contrat non renseigné')}</b> · ${escapeHtml(x.id.name||projectTitle(x.p))}</span><small>${x.p.result?`${x.pct} %`:'non analysée'}</small></label>`).join('')}</fieldset>`).join('')}</div>
  <footer class="llm-foot"><button value="cancel" class="btn light" type="submit">Annuler</button><button id="expGo" class="btn primary" type="button">Exporter</button></footer></form>`;
  const boxes=()=>[...dlg.querySelectorAll('[data-exp-p]:not(:disabled)')];
  const sync=()=>{ const sel=boxes().filter(b=>b.checked); dlg.querySelectorAll('[data-exp-owner]').forEach(g=>{ const bs=boxes().filter(b=>b.dataset.expG===g.dataset.expOwner); g.checked=bs.length>0&&bs.every(b=>b.checked); g.indeterminate=!g.checked&&bs.some(b=>b.checked); });
    const all=$('#expAll'); all.checked=boxes().length>0&&sel.length===boxes().length; all.indeterminate=!all.checked&&sel.length>0; $('#expGo').textContent=`Exporter ${sel.length} opération(s)`; $('#expGo').disabled=!sel.length; };
  $('#expAll').onchange=e=>{ boxes().forEach(b=>b.checked=e.target.checked); sync(); };
  dlg.querySelectorAll('[data-exp-owner]').forEach(g=>g.onchange=()=>{ boxes().filter(b=>b.dataset.expG===g.dataset.expOwner).forEach(b=>b.checked=g.checked); sync(); });
  boxes().forEach(b=>b.onchange=sync);
  $('#expGo').onclick=async()=>{ const ids=new Set(boxes().filter(b=>b.checked).map(b=>b.dataset.expP)); const go=$('#expGo'); go.disabled=true;
    // v2.33.0 — coordonnées complètes dans le fichier (TotalRecoll) : la géolocalisation en attente est terminée d'abord.
    // v2.33.0 — coordonnées complètes (TotalRecoll) : géolocalisation faite opération par opération dans exportExcelStreamed.
    dlg.close();
    try{ await exportExcelStreamed(state.projects.filter(p=>ids.has(p.id))); }catch(e){ console.error(e); toast(e.message,'error'); } };
  sync(); dlg.showModal();
}

function renderOccurrences(){
  const r=state.result, wrap=$('#occView'); if(!r){wrap.innerHTML='<div class="empty-state">Aucune analyse.</div>';return;} const q=($('#occSearch').value||'').toLowerCase(), status=$('#occStatus').value;
  const rows=r.detailed.filter(o=>(!q||`${FIELD_MAP[o.field]?.label} ${o.value} ${o.fileName} ${o.excerpt}`.toLowerCase().includes(q))&&(!status||o.status===status));
  wrap.innerHTML=`<div class="table-scroll"><table><thead><tr><th>Statut</th><th>Donnée</th><th>Valeur</th><th>Bâtiment consolidé</th><th>Nom source</th><th>Document</th><th>Page</th><th>Confiance</th><th>Routage</th><th>Origine</th><th>Extrait</th></tr></thead><tbody>${rows.slice(0,1000).map(o=>`<tr><td><span class="badge ${o.status==='retenu'?'ok':'muted'}">${o.status}</span></td><td>${escapeHtml(FIELD_MAP[o.field]?.label||o.field)}</td><td class="strong">${escapeHtml(formatValue(o.value))}</td><td>${escapeHtml(o.building)}</td><td>${escapeHtml(o.originalBuilding||o.building)}</td><td>${escapeHtml(o.fileName)}</td><td>${o.page}</td><td><span class="confidence ${o.confidence>=.9?'high':o.confidence>=.7?'mid':'low'}">${Math.round(o.confidence*100)}%</span></td><td>${escapeHtml(o.sourceTier)}${o.rejectionReason?`<small class="rejection-reason">${escapeHtml(o.rejectionReason)}</small>`:''}</td><td>${o.libraryDerived?'<span class="library-tag">bibliothèque</span>':'Document'}${o.provenanceNote?`<small class="rejection-reason">${escapeHtml(o.provenanceNote)}</small>`:''}</td><td class="excerpt">${escapeHtml(o.excerpt)}</td></tr>`).join('')}</tbody></table></div><div class="footnote">${rows.length>1000?`Affichage limité aux 1000 premières occurrences sur ${rows.length}.`: `${rows.length} occurrence(s).`}</div>`;
}

function renderDiagnostics(){ const r=state.result, wrap=$('#diagView'); const t=state.selfTests; const testHtml=`<section class="diag-card"><div class="diag-head"><h3>Auto-tests moteur</h3><span class="badge ${t.ok?'ok':'bad'}">${t.passed}/${t.total}</span></div>${t.tests.map(x=>`<div class="test-row"><span>${x.ok?'✓':'✕'}</span><b>${escapeHtml(x.name)}</b><small>${escapeHtml(x.details||'')}</small></div>`).join('')}</section>`; if(!r){wrap.innerHTML=testHtml;return;} const c=r.completeness; const compHtml=c?.expected?`<section class="diag-card"><div class="diag-head"><h3>Complétude structurée</h3><span class="badge ${c.percent>=90?'ok':'warn'}">${c.percent}%</span></div>${c.checks.map(x=>`<div class="test-row"><span>${x.found===x.expected?'✓':'!'}</span><b>${escapeHtml(x.fileName)} · ${escapeHtml(x.building)}</b><small>${x.found}/${x.expected}${x.missing.length?` · manquants : ${escapeHtml(x.missing.map(k=>FIELD_MAP[k]?.label||k).join(', '))}`:''}</small></div>`).join('')}</section>`:''; wrap.innerHTML=`${testHtml}${compHtml}<section class="diag-card"><div class="diag-head"><h3>Alertes analyse</h3><span class="badge ${r.alerts.length?'warn':'ok'}">${r.alerts.length}</span></div>${r.alerts.length?r.alerts.map(a=>`<div class="alert-row ${a.level}"><span>⚠</span><div><b>${escapeHtml(a.message)}</b><small>${escapeHtml(a.fileName||'')}</small></div></div>`).join(''):'<div class="success-box">Aucune alerte bloquante détectée.</div>'}</section>`; }

function renderRules(){ const wrap=$('#rulesView'); wrap.innerHTML=`<div class="rules-note">L’ordre saisi est un ordre de priorité réel : la 1re source principale prime sur la 2e, puis viennent les sources secondaires. Une source interdite est ignorée, même avec une confiance élevée.</div><div class="rules-list">${FIELD_DEFS.filter(f=>f.key!=='building').map(f=>{const r=state.rules[f.key]; return `<div class="rule-row"><div><b>${escapeHtml(f.label)}</b><small>${escapeHtml(f.family)}</small></div><label>Principales<input data-rule="${f.key}" data-part="main" value="${escapeHtml((r?.main||[]).join(' ; '))}"></label><label>Secondaires<input data-rule="${f.key}" data-part="secondary" value="${escapeHtml((r?.secondary||[]).join(' ; '))}"></label><label>Interdites<input data-rule="${f.key}" data-part="forbidden" value="${escapeHtml((r?.forbidden||[]).join(' ; '))}"></label></div>`;}).join('')}</div>`; }

function guessFieldFromSearch(query='',excerpt=''){
  const s=normLower(`${query} ${excerpt}`);
  const aliases=[
    ['shab',/\bshab\b|\bsref\b|\bsurt\b|\bsrt\b|surface\s+(?:habitable|utile|de\s+reference|de\s+référence|du\s+batiment|du\s+bâtiment)/],
    ['cepnr_max',/cep\s*,?\s*nr\s*max/],['cepnr',/cep\s*,?\s*nr/],['cep_max',/\bcep\s*max/],
    ['cep_cooling',/cep.*(?:refroid|clim|froid)/],['cep_lighting',/cep.*(?:eclairage|éclairage)/],['cep_aux_vent',/cep.*aux.*vent/],['cep_aux_dist',/cep.*aux.*dist/],['cep_mobility',/cep.*(?:deplacement|déplacement|ascenseur)/],['cep',/\bcep\b/],
    ['ic_components',/ic\s*composant/],['ic_site',/ic\s*chantier/],['ic_energy_heating',/ic\s*(?:energie|énergie).*chauffage/],['ic_energy_cooling',/ic\s*(?:energie|énergie).*(?:refroid|froid)/],['ic_energy_ecs',/ic\s*(?:energie|énergie).*(?:ecs|eau\s+chaude)/],['ic_energy_aux_vent',/ic\s*(?:energie|énergie).*aux.*vent/],['ic_energy_aux_dist',/ic\s*(?:energie|énergie).*aux.*dist/],['ic_energy_mobility',/ic\s*(?:energie|énergie).*(?:deplacement|déplacement|ascenseur)/],['ic_energy',/ic\s*(?:energie|énergie)/],
    ['bbio_max',/bbio\s*max/],['bbio',/\bbbio\b/],['dh_max',/\bdh\s*max/],['dh',/\bdh\b|degres?[- ]heures?/],['tic_ref',/tic\s*(?:ref|reference|référence)/],['tic',/\btic\b/],['housing_count',/nombre\s+de\s+logements?|logements?/]
  ];
  const lot=s.match(/(?:ic\s*composants?[^\n]{0,40})?\blot\s*(1[0-3]|[1-9])\b/); if(lot) return `ic_lot_${lot[1]}`;
  for(const [field,re] of aliases) if(re.test(s)) return field;
  return '';
}
function openSearchIntegration(result,query){
  if(!state.result?.rows?.length){ toast('Lancez d’abord une analyse afin de disposer d’un bâtiment de destination.','warn'); return; }
  const dlg=$('#searchIntegrateDialog'), fieldSel=$('#searchIntegrateField'), buildingSel=$('#searchIntegrateBuilding'), valueInp=$('#searchIntegrateValue'), source=$('#searchIntegrateSource');
  if(!dlg||!fieldSel||!buildingSel||!valueInp) return;
  fieldSel.innerHTML=FIELD_DEFS.filter(f=>f.key!=='building').map(f=>`<option value="${escapeHtml(f.key)}">${escapeHtml(f.family)} — ${escapeHtml(f.label)}</option>`).join('');
  buildingSel.innerHTML=state.result.rows.map(r=>`<option value="${escapeHtml(r.building)}">${escapeHtml(r.building)}</option>`).join('');
  const guessed=guessFieldFromSearch(query,result.excerpt); if(guessed&&FIELD_MAP[guessed]) fieldSel.value=guessed;
  if(result.building&&result.building!=='À vérifier'&&state.result.rows.some(r=>r.building===result.building)) buildingSel.value=result.building;
  valueInp.value=result.numericValue!==null&&result.numericValue!==undefined?String(result.numericValue):String(result.value==='—'?'':result.value);
  source.textContent=`${result.document} · p.${result.page} · ${result.excerpt}`;
  dlg._searchResult=result;
  if(typeof dlg.showModal==='function') dlg.showModal(); else dlg.setAttribute('open','');
}
function applySearchIntegration(){
  const dlg=$('#searchIntegrateDialog'), result=dlg?._searchResult, field=$('#searchIntegrateField')?.value, building=$('#searchIntegrateBuilding')?.value, raw=($('#searchIntegrateValue')?.value||'').trim();
  if(!result||!field||!building||!FIELD_MAP[field]) return;
  let value=raw; const def=FIELD_MAP[field];
  if(def.type==='number'){ const n=parseFrNumber(raw); if(n===null){ toast('La valeur choisie doit être numérique pour ce champ.','error'); return; } value=n; }
  else if(!value) value='non précisé';
  if(!confirmManualChange(building,field,value)) return;
  const key=`${building}|${field}`; state.manualValues[key]=value; state.manualSources[key]={docId:result.docId||'search',fileName:result.document,page:result.page,excerpt:result.excerpt,method:'manual:free-search-validated',provenanceNote:'Valeur intégrée manuellement depuis Recherche libre après validation utilisateur.'};
  learn('free_search_validation',{decision:'accept',building,field,label:def.label,value,source:{fileName:result.document,page:result.page,confidence:result.confidence,excerpt:result.excerpt||''}},activeProject());
  applyManualValues(); state.projectTags=buildProjectTags(state.docs.filter(d=>d.status==='ready'),state.result,state.manualTags); renderSummary(); renderOccurrences(); updateUxMirrors();
  if(dlg?.open) dlg.close(); scheduleWorkspaceCheckpoint('intégration recherche',80); toast(`${def.label} intégré au résultat pour ${building}.`,'success');
}
function renderSearchResults(){
  const q=$('#freeSearchInput').value.trim(), wrap=$('#searchResults'); if(!q){wrap.innerHTML='<div class="empty-small">Saisissez une donnée à rechercher.</div>';return;}
  const res=freeSearch(state.docs.filter(d=>d.status==='ready'),q); window.__freeSearchResults=res;
  wrap.innerHTML=res.length?`<div class="search-help-note">Les valeurs proposées ne sont jamais injectées automatiquement. Utilisez <b>Intégrer au résultat</b> pour choisir le champ et le bâtiment, puis validez.</div><div class="table-scroll"><table><thead><tr><th>Valeur probable</th><th>Document</th><th>Page</th><th>Bâtiment</th><th>Extrait</th><th>Confiance</th><th></th></tr></thead><tbody>${res.map((x,i)=>`<tr><td class="strong">${escapeHtml(x.value)}</td><td>${escapeHtml(x.document)}</td><td>${x.page}</td><td>${escapeHtml(x.building)}</td><td class="excerpt">${escapeHtml(x.excerpt)}</td><td>${Math.round(x.confidence*100)}%</td><td><button class="btn secondary search-integrate" data-search-index="${i}" type="button">＋ Intégrer au résultat</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty-small">Aucun passage suffisamment pertinent.</div>';
  $$('#searchResults .search-integrate').forEach(b=>b.onclick=()=>{ const x=res[Number(b.dataset.searchIndex)]; if(x) openSearchIntegration(x,q); });
}


// v2.20.0 — Mini-fenêtre flottante : reste au premier plan quand on passe sur Salesforce (Document Picture-in-Picture,
// Chrome / Edge). Strict minimum : opération active, avancement, état, dépôt de fichiers et bouton d'analyse.
// Même page, même mémoire : rien n'est stocké ni envoyé ailleurs. Sans cette API, petite fenêtre séparée (pas au premier plan).
var miniWin=null;
const MINI_CSS=`*{box-sizing:border-box}body{margin:0;font:13px/1.35 "IBM Plex Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#18201d;background:#f5f7f5;display:flex;flex-direction:column;height:100vh;overflow:hidden}
.mw-head{display:flex;align-items:center;gap:8px;padding:8px 10px;background:#076246;color:#fff}.mw-head b{font-size:14px}.mw-head small{margin-left:auto;opacity:.75;font-size:11px}
.mw-body{flex:1;min-height:0;display:flex;flex-direction:column;gap:8px;padding:10px;overflow:auto}body.checking .mw-body{overflow:hidden}select{width:100%;padding:6px 8px;border:1px solid #cfd8d3;border-radius:8px;font:inherit;background:#fff;color:inherit}
.mw-id{color:#6c7b74;font-size:11px;min-height:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mw-stats{display:flex;gap:10px;font-size:12px;flex-wrap:wrap}.mw-stats b{color:#173e31}
.mw-bar{height:5px;border-radius:99px;background:#e2eae5;overflow:hidden}.mw-bar i{display:block;height:100%;width:0;background:#245947;transition:width .25s}
.mw-status{font-size:11px;color:#425149;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mw-drop{flex:1;min-height:70px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;border:2px dashed #aebdb4;border-radius:10px;background:#fff;text-align:center;padding:8px;cursor:pointer;transition:.15s}
.mw-drop.drag{border-color:#245947;background:#edf6f1}.mw-drop strong{font-size:13px;color:#173e31}.mw-drop small{color:#6c7b74;font-size:11px}
.mw-check{display:flex;flex-direction:column;gap:6px;flex:1;min-height:0;overflow:auto;border:1px solid #cfe0d6;border-radius:10px;background:#fff;padding:8px}.mw-check[hidden]{display:none}
.mw-check-head{font-size:12px}.mw-target{font-size:11.5px;color:#425149;padding:4px 7px;border-radius:7px;background:#edf6f1}.mw-target b{color:#173e31}.mw-check-head b{color:#173e31}.mw-check-head .w{color:#94610d}.mw-check ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}
.mw-check h4{margin:4px 0 0;font-size:11px;color:#245947;text-transform:uppercase;letter-spacing:.03em}.mw-note{margin:0;font-size:11px;color:#835d18}
.mw-li{display:grid;grid-template-columns:minmax(0,1fr) auto 20px;gap:6px;align-items:start;padding:3px 0;border-bottom:1px solid #eef2ef;font-size:12px}
.mw-li .f{border:0;background:none;padding:0;text-align:left;font:inherit;color:#425149;cursor:pointer;text-decoration:underline dotted #9bb0a5}.mw-li .f small{display:block;color:#8a978f;font-size:10px;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mw-li>b{color:#18201d;max-width:120px;overflow-wrap:anywhere;text-align:right}.mw-li.off{opacity:.45}.mw-li.off>b{text-decoration:line-through}.mw-li.un .f{color:#94610d}
.mw-x{border:0;background:#f1f4f2;border-radius:6px;width:20px;height:20px;padding:0;cursor:pointer;color:#6c7b74;font-size:12px;line-height:20px}.mw-x:hover{background:#fde7e7;color:#a23939}
.mw-li select{grid-column:1/-1;width:100%;font-size:12px;padding:4px}.mw-row{display:flex;gap:6px;position:sticky;bottom:-8px;margin:0 -8px -8px;padding:8px;background:#fff;border-top:1px solid #e3ebe6}.mw-row .mw-go{flex:1}.mw-go.light{background:#fff;color:#173e31;border:1px solid #cfd8d3}
body.checking .mw-drop{flex:0 0 auto;min-height:44px;padding:6px}body.checking .mw-drop small{display:none}body.checking #mwAnalyze{display:none}
.mw-go{border:0;border-radius:9px;padding:9px 10px;font:inherit;font-weight:700;background:#173e31;color:#fff;cursor:pointer}.mw-go:disabled{opacity:.45;cursor:not-allowed}
.mw-go:focus-visible,select:focus-visible,.mw-drop:focus-visible{outline:2px solid #2e8a5f;outline-offset:2px}
@media(prefers-reduced-motion:reduce){.mw-bar i,.mw-drop{transition:none}}`;
function miniWindowHtml(){ return `<div class="mw-head"><b>ExtracTerre</b><small>v${APP_VERSION}</small></div>
<div class="mw-body"><select id="mwProject" aria-label="Opération active"></select><div class="mw-id" id="mwId"></div>
<div class="mw-stats"><span><b id="mwDocs">0</b> doc.</span><span><b id="mwBld">0</b> bât.</span><span><b id="mwPct">0</b> % complété</span></div><div class="mw-bar"><i id="mwBar"></i></div>
<div class="mw-status" id="mwStatus" role="status"></div>
<section class="mw-check" id="mwCheck" aria-label="Contrôle de l’import Salesforce" hidden></section>
<label class="mw-drop" id="mwDrop" tabindex="0"><strong>Déposer ici PDF, XML, Excel, CSV…</strong><small>ou cliquer pour choisir — ajoutés à l’opération active</small><input id="mwFile" type="file" multiple hidden accept=".pdf,.xml,.xls,.xlsx,.csv,.json,.zip"></label>
<button class="mw-go" id="mwAnalyze" type="button"></button></div>`; }
function refreshMiniWindow(){
  pushRelayCheck();
  const w=miniWin; if(!w||w.closed) return; const d=w.document, $m=s=>d.getElementById(s); if(!$m('mwProject')) return;
  const p=activeProject(), st=projectResultStats(p), id=projectIdentity(p), pct=projectCompletion(p);
  const sel=$m('mwProject'), opts=state.projects.map(x=>`<option value="${x.id}"${x.id===p.id?' selected':''}>${escapeHtml(projectTitle(x))}</option>`).join('');
  if(sel.dataset.sig!==opts){ sel.innerHTML=opts; sel.dataset.sig=opts; } sel.value=p.id;
  $m('mwId').textContent=[id.contract&&`Contrat ${id.contract}`,id.code].filter(Boolean).join(' · ');
  $m('mwDocs').textContent=String(state.docs.length); $m('mwBld').textContent=String(st.buildings); $m('mwPct').textContent=String(pct); $m('mwBar').style.width=`${pct}%`;
  const s=$('#statusText')?.textContent||'Prêt'; $m('mwStatus').textContent=s; $m('mwStatus').title=s;
  const a=$('#analyzeBtn'), b=$m('mwAnalyze'); if(a&&b){ b.textContent=a.textContent; b.disabled=a.disabled; }
  renderMiniCheck(d);
}
// v2.20.1 — Contrôle de l'import Salesforce dans la mini-fenêtre : le même aperçu que « Données manuelles » (bâtiment, colonne,
// valeur, lignes non reconnues), sans revenir sur l'onglet ExtracTerre. Chaque action passe par l'aperçu de la page (mêmes règles).
function miniCheckHtml(){
  const fp=freePaste; if(!fp||!$('#manualDataDialog')?.open) return '';
  const label=k=>FIELD_MAP[k]?.label||k, n=fp.buildings.reduce((t,b)=>t+b.items.filter(i=>i.field).length,0), nb=fp.buildings.filter(b=>b.items.length&&b.name!=='*').length||1;
  const li=(cls,attrs,f,line,v,x)=>`<li class="mw-li ${cls}"><button type="button" class="f" ${attrs} title="Changer de colonne">${escapeHtml(f)}<small>${escapeHtml(line)}</small></button><b>${escapeHtml(v)}</b>${x}</li>`;
  const blocks=fp.buildings.map((b,bi)=>b.items.length?`<h4>${b.name==='*'?'Toute l’opération':escapeHtml(b.name||'Opération')}</h4><ul>${b.items.map((it,ii)=>li(it.field?'':'off',`data-mw-col="b:${bi}:${ii}" data-mw-cur="${escapeHtml(it.field||'')}"`,it.field?label(it.field):'— ignorée',it.line,formatValue(it.value),it.field?`<button type="button" class="mw-x" data-mw-ign="${bi}:${ii}" title="Ignorer cette ligne" aria-label="Ignorer cette ligne">✕</button>`:`<button type="button" class="mw-x" data-mw-back="${bi}:${ii}" title="Reprendre cette ligne" aria-label="Reprendre cette ligne">↺</button>`)).join('')}</ul>`:'').join('');
  const un=fp.unmatched.length?`<h4>Non reconnues</h4><ul>${fp.unmatched.map((u,ui)=>li('un',`data-mw-col="u:${ui}"`,'Choisir une colonne…',u.line,'','<span></span>')).join('')}</ul>`:'';
  return `<div class="mw-check-head"><b>${escapeHtml(fp.sourceLabel||'Import')} reçu</b> · ${n} valeur(s) · ${nb} bât.${fp.unmatched.length?` · <span class="w">${fp.unmatched.length} non reconnue(s)</span>`:''}</div>
<div class="mw-target">→ Projet : <b>${escapeHtml(projectTitle(activeProject()))}</b></div>
${(fp.notes||[]).map(t=>`<p class="mw-note">⚠ ${escapeHtml(t)}</p>`).join('')}${blocks}${un}
<div class="mw-row"><button type="button" class="mw-go" data-mw-apply ${n?'':'disabled'}>Intégrer (${n})</button><button type="button" class="mw-go light" data-mw-cancel>Ignorer l’import</button></div>`;
}
function renderMiniCheck(d){
  const box=d.getElementById('mwCheck'); if(!box) return; const html=miniCheckHtml();
  if(box.dataset.sig!==html){ const top=box.scrollTop; box.innerHTML=html; box.dataset.sig=html; box.scrollTop=top; }
  box.hidden=!html; d.body.classList.toggle('checking',!!html);
}
// Sélecteur de l'aperçu principal correspondant à une ligne de la mini-fenêtre.
function miniPreviewSelect(ref){ const [k,a,b]=ref.split(':'); const box=$('#manualDataPreview'); return k==='u'?box?.querySelector(`[data-fp-u="${a}"]`):box?.querySelector(`[data-fp-b="${a}"][data-fp-i="${b}"]`); }
function miniSetColumn(ref,value){ const sel=miniPreviewSelect(ref); if(!sel) return; sel.value=value; sel.dispatchEvent(new Event('change',{bubbles:true})); refreshMiniWindow(); }
// v2.20.5 — actions du contrôle, communes à la mini-fenêtre et à la fenêtre d'import Salesforce (relay.html).
function miniCheckAction(kind,ref='',value=''){
  if(kind==='apply'){ relayOutcome='integrated'; $('#manualDataApply')?.click(); if($('#manualDataDialog')?.open) relayOutcome=''; refreshMiniWindow(); return true; }
  if(kind==='cancel'){ relayOutcome='ignored'; $('#manualDataDialog')?.close(); toast('Import ignoré : rien n’a été intégré.','info'); refreshMiniWindow(); return true; }
  if(kind==='ign'){ const [bi,ii]=ref.split(':'); const it=freePaste?.buildings[bi]?.items[ii]; if(it) it.mwPrev=it.field; miniSetColumn(`b:${ref}`,''); return true; }
  if(kind==='back'){ const [bi,ii]=ref.split(':'); const it=freePaste?.buildings[bi]?.items[ii]; if(!it?.mwPrev) return false; miniSetColumn(`b:${ref}`,it.mwPrev); return true; }
  if(kind==='col'){ miniSetColumn(ref,value); return true; }
  return false;
}
// Fenêtre d'import Salesforce : la petite fenêtre ouverte par le favori (relay.html, même site) affiche le contrôle
// et renvoie les actions par BroadcastChannel. Rien ne quitte le navigateur.
var relayBc=null, relayImportId='', relaySig='', relayOutcome='';
const RELAY_CHECK_CSS=()=>MINI_CSS.split('\n').filter(l=>/mw-check|mw-target|mw-li|mw-x|mw-note|mw-row|mw-go|\*\{box-sizing/.test(l)&&!/body\.checking/.test(l)).join('\n');
function pushRelayCheck(){
  if(!relayBc||!relayImportId) return; const html=miniCheckHtml();
  if(!html){ if(relaySig){ relayBc.postMessage({type:'done',id:relayImportId,outcome:relayOutcome||'closed'}); relayImportId=''; relaySig=''; relayOutcome=''; } return; }
  if(html===relaySig) return; relaySig=html;
  relayBc.postMessage({type:'check',id:relayImportId,html,css:RELAY_CHECK_CSS(),options:freeFieldSelect('','').replace(/^<select\s*>|<\/select>$/g,''),version:APP_VERSION});
}
function onMiniCheckClick(e){
  const t=e.target.closest('button'); if(!t) return; const d=t.ownerDocument;
  if(t.hasAttribute('data-mw-apply')){ miniCheckAction('apply'); return; }
  if(t.hasAttribute('data-mw-cancel')){ miniCheckAction('cancel'); return; }
  if(t.dataset.mwIgn){ miniCheckAction('ign',t.dataset.mwIgn); return; }
  if(t.dataset.mwBack){ if(!miniCheckAction('back',t.dataset.mwBack)) t.closest('li')?.querySelector('.f')?.click(); return; }
  if(t.dataset.mwCol){ const li=t.closest('li'); if(li.querySelector('select')) return; const src=miniPreviewSelect(t.dataset.mwCol); if(!src) return;
    const sel=d.createElement('select'); sel.innerHTML=src.innerHTML; sel.value=src.value; sel.setAttribute('aria-label','Colonne ExtracTerre'); li.appendChild(sel); sel.focus();
    sel.onchange=()=>miniSetColumn(t.dataset.mwCol,sel.value); sel.onblur=()=>setTimeout(()=>sel.isConnected&&sel.remove(),150); }
}

function wireMiniWindow(w){
  const d=w.document, $m=s=>d.getElementById(s);
  const take=async fs=>{ if(fs?.length){ addFiles(fs); refreshMiniWindow(); } };
  $m('mwProject').onchange=e=>{ if(e.target.value!==state.activeProjectId) activateProject(e.target.value); refreshMiniWindow(); };
  $m('mwAnalyze').onclick=()=>{ const a=$('#analyzeBtn'); if(a&&!a.disabled) a.click(); };
  $m('mwFile').onchange=e=>{ take([...(e.target.files||[])]); e.target.value=''; };
  $m('mwCheck').onclick=onMiniCheckClick;
  const z=$m('mwDrop');
  z.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); $m('mwFile').click(); } };
  for(const ev of ['dragenter','dragover']) d.addEventListener(ev,e=>{ e.preventDefault(); z.classList.add('drag'); });
  d.addEventListener('dragleave',e=>{ if(!e.relatedTarget) z.classList.remove('drag'); });
  d.addEventListener('drop',async e=>{ e.preventDefault(); z.classList.remove('drag'); try{ await take(await filesFromDrop(e.dataTransfer)); }catch(err){ toast(`Import impossible : ${err?.message||err}`,'error'); } });
  w.addEventListener('pagehide',()=>{ if(miniWin===w) miniWin=null; $('#miniWindowBtn')?.classList.remove('active'); });
}
async function openMiniWindow(){
  if(miniWin&&!miniWin.closed){ try{ miniWin.focus(); }catch{} return; }
  let w=null;
  try{ if(globalThis.documentPictureInPicture?.requestWindow) w=await documentPictureInPicture.requestWindow({width:320,height:330}); }catch{ w=null; }
  if(!w){
    w=window.open('','extracterre-mini','popup,width=340,height=380');
    if(!w){ toast('Mini-fenêtre bloquée par le navigateur : autorisez les fenêtres surgissantes pour ExtracTerre.','warn'); return; }
    toast('Ce navigateur ne garde pas la mini-fenêtre au premier plan : utilisez Chrome ou Edge pour qu’elle reste au-dessus de Salesforce.','info');
  }
  const d=w.document; d.title='ExtracTerre'; d.head.innerHTML=`<meta charset="utf-8"><title>ExtracTerre</title><style>${MINI_CSS}</style>`; d.body.innerHTML=miniWindowHtml();
  miniWin=w; wireMiniWindow(w); refreshMiniWindow(); $('#miniWindowBtn')?.classList.add('active');
}
// v2.20.3 — encart « Projet actuel » : les 5 derniers projets ouverts (hors projet affiché), cliquables.
function renderRecentProjects(){
  const box=$('#recentProjectsBox'), list=$('#recentProjects'); if(!box||!list) return;
  const xs=state.projects.filter(p=>p.lastOpenedAt&&p.id!==state.activeProjectId).sort((a,b)=>b.lastOpenedAt-a.lastOpenedAt).slice(0,5);
  box.hidden=!xs.length; if(!xs.length){ list.innerHTML=''; return; }
  const html=xs.map(p=>{ const id=projectIdentity(p), sub=[id.contract&&`Contrat ${id.contract}`,id.code].filter(Boolean).join(' · ');
    return `<li><button type="button" data-recent-project="${escapeHtml(p.id)}" title="Ouvrir ${escapeHtml(projectTitle(p))}"><strong>${escapeHtml(projectTitle(p))}</strong>${sub?`<small>${escapeHtml(sub)}</small>`:''}</button></li>`; }).join('');
  if(list.dataset.sig!==html){ list.innerHTML=html; list.dataset.sig=html; }
}
function updateUxMirrors(){ const manualCount=$('#manualDataCount'); if(manualCount){ const free=(activeProject().freePasteRows||[]).length; manualCount.textContent=`${state.manualPasteRows.length} ligne(s) de tableau${free?` · ${free} bâtiment(s) en collage libre`:''}`; } const docs=$('#projectMirrorDocs'); if(docs) docs.textContent=String(state.docs.length); const r=state.result; const values=$('#projectMirrorValues'); if(values) values.textContent=String(r?.finals?.length||0); const buildings=$('#projectMirrorBuildings'); if(buildings) buildings.textContent=String(r?.buildings?.length||r?.rows?.length||0); const alerts=$('#projectMirrorAlerts'); if(alerts) alerts.textContent=String(r?.alerts?.length||0); const status=$('#projectMirrorStatus'); if(status) status.textContent=$('#statusText')?.textContent||'Prêt'; refreshMiniWindow(); renderRecentProjects(); }
function renderAll(){ renderFiles(); renderSummary(); renderHome(); renderResultWorkspaceControls(); renderOccurrences(); renderDiagnostics(); if(state.activeTab==='rules') renderRules(); $('#exportBtn').disabled=!state.projects.some(p=>p.result); const pending=state.docs.filter(d=>!!d.file&&!Array.isArray(d.cachedOccurrences)&&!['error','timeout'].includes(d.status)).length; const missing=state.docs.filter(d=>!d.file&&!Array.isArray(d.cachedOccurrences)&&d.status==='missing').length; const manualRows=state.manualPasteRows.length; const timedOut=state.docs.filter(d=>d.status==='timeout').length; $('#analyzeBtn').textContent=state.result?(pending?`▶ Analyser ${pending} nouveau${pending>1?'x':''} document${pending>1?'s':''} et compléter`:'↻ Recalculer la consolidation'):(manualRows?'▶ Consolider les données manuelles':missing&&!pending?`＋ Redéposer ${missing} fichier${missing>1?'s':''}`:'▶ Lancer l’analyse'); if(timedOut&&!pending&&state.result) $('#analyzeBtn').textContent='↻ Recalculer la consolidation'; $('#analyzeBtn').disabled=!state.result&&!pending&&!manualRows&&missing>0; updateUxMirrors();  releaseInactiveReads(); }
function switchTab(name){ state.activeTab=name; if(name!=='summary'&&state.homeView) setHomeMode(false); $$('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===name)); $$('.view').forEach(v=>v.hidden=v.id!==`${name}Panel`); const resultTabs=$('#resultTabsWrap'); if(resultTabs) resultTabs.hidden=name!=='summary'; const rulesWrap=$('#rulesActionWrap'); if(rulesWrap) rulesWrap.hidden=name!=='rules'; if(name==='rules') renderRules(); scheduleWorkspaceCheckpoint('onglet actif'); }

function renderPatchUi(){
  const list=$('#patchList'), status=$('#patchStatus'); if(!list) return;
  const patches=getImprovementPatches();
  if(status) status.textContent=`${patches.length} patch${patches.length>1?'s':''} actif${patches.length>1?'s':''}`;
  list.innerHTML=patches.length?patches.map(p=>`<div class="patch-row"><div><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(p.version)} · ${p.origin==='local'?'chargé localement':'fourni par le site'}</small></div>${p.origin==='local'?`<button class="btn light patch-remove" data-patch-id="${escapeHtml(p.id)}" type="button">Retirer</button>`:''}</div>`).join(''):'<div class="patch-empty">Aucun patch actif.</div>';
  list.querySelectorAll('.patch-remove').forEach(b=>b.onclick=()=>{removeLocalImprovementPatch(b.dataset.patchId);renderPatchUi();toast('Patch local retiré.','info');});
}
async function reapplyPatchesToReadyDocuments(){
  const project=activeProject();
  const ready=(project.docs||[]).filter(d=>d.status==='ready'&&d.read?.text);
  if(!ready.length) return 0;
  let count=0;
  for(const d of ready){
    try{
      d.classification=classifyForSelectedFamily(d);
      d.type=d.classification.type;
      d.buildings=detectBuildings(d);
      d.cachedOccurrences=parseDocument(d);
      d.analysisCachedAt=Date.now();
      await checkpointDocument(project,d);
      count++;
      await yieldToBrowser();
    }catch(err){ console.warn('Réapplication patch impossible',d?.name,err); }
  }
  if(count){
    const valid=(project.docs||[]).filter(d=>d.status==='ready');
    const operation=$('#operationName')?.value?.trim?.()||project.operationName||'';
    project.operationName=operation;
    project.result=analyzeDocuments(valid,state.rules,operation,effectiveBuildingOverrides(project),manualPasteOccurrences(project));
    applyDeletedBuildings(project);
    project.result.documentsCount=valid.length;
    applyManualValues(); refreshEconomic(); project.projectTags=buildProjectTags(valid,project.result,project.manualTags);
    renderAll();
    await checkpointWorkspace('réapplication patch',true);
  }
  return count;
}
async function handlePatchFile(file){
  if(!file) return;
  try{
    const p=await importImprovementPatchFile(file);
    renderPatchUi();
    const reapplied=await reapplyPatchesToReadyDocuments();
    if(p.pasteRewrites?.length&&!p.extractionRules?.length){ toast(`Patch « ${p.title||p.id} » chargé : il s'applique au prochain collage de données manuelles.`,'success'); return; }
    toast(reapplied?`Patch « ${p.title||p.id} » chargé et appliqué immédiatement à ${reapplied} document(s) déjà analysé(s).`:`Patch « ${p.title||p.id} » chargé. Il sera utilisé à la prochaine analyse.`,'success');
  }catch(err){toast(`Patch refusé : ${err.message||err}`,'error');}
}

// ---------------------------------------------------------------------------
// v2.3 — assistance IA (point 9 de l'audit) : secours sur les champs manquants d'un document.
// Les propositions sont vérifiées mot pour mot (llm-assist.js) puis présentées dans la même
// fenêtre ✓ / ✕ que le Crible fin ; rien n'entre dans le tableau sans validation humaine.
// ---------------------------------------------------------------------------
function ensureLlmDialog(){
  let dlg=$('#llmSettingsDialog'); if(dlg) return dlg;
  dlg=document.createElement('dialog'); dlg.id='llmSettingsDialog'; dlg.className='llm-dialog';
  document.body.appendChild(dlg); return dlg;
}
function openLlmSettings(onReady=null){
  const dlg=ensureLlmDialog(); const cfg=getLlmConfig();
  // v2.3.2 — structure en trois blocs : en-tête fixe, corps défilant, pied fixe (Enregistrer toujours visible).
  dlg.innerHTML=`<form method="dialog" class="llm-form">
  <header class="llm-head"><h2>🤖 Assistance IA — réglages</h2><button value="cancel" class="icon-btn llm-close" type="submit" aria-label="Fermer">×</button></header>
  <div class="llm-body">
    <p class="llm-warning" id="llmWarnCloud"><strong>Confidentialité :</strong> les pages du document qui mentionnent les champs manquants (texte uniquement, ${cfg.maxPages} pages max.) sont envoyées au modèle. N’activez pas cette fonction pour des pièces que le client n’autorise pas à transmettre à un service tiers.</p>
    <p class="llm-warning llm-local-ok" id="llmWarnLocal"><strong>IA locale :</strong> gratuite et sans clé ; le texte des pages est traité par Ollama sur cet ordinateur et n’est envoyé à aucun service extérieur. Plus lente qu’une IA en ligne sans carte graphique.</p>
    <div class="llm-grid">
      <label>Mode<select id="llmMode">${Object.entries(LLM_MODES).map(([k,l])=>`<option value="${k}" ${k===cfg.mode?'selected':''}>${escapeHtml(l)}</option>`).join('')}</select></label>
      <label id="llmProviderWrap">Fournisseur<select id="llmProvider">${Object.entries(LLM_PROVIDERS).filter(([,p])=>!p.local).map(([k,p])=>`<option value="${k}" ${k===cfg.provider?'selected':''}>${escapeHtml(p.label)}</option>`).join('')}</select></label>
      <label>Modèle<input id="llmModel" value="${escapeHtml(cfg.model)}" spellcheck="false"></label>
      <label>Pages max. envoyées<input id="llmMaxPages" type="number" min="1" max="12" value="${cfg.maxPages}"></label>
    </div>
    <small class="llm-hint">Le modèle est modifiable : saisissez l’identifiant exact proposé par le fournisseur.</small>
    <div id="llmLocalWrap" class="llm-local">
      <div class="llm-local-row"><button id="llmOllamaTest" class="btn light" type="button">Tester la connexion</button><span id="llmOllamaState" class="llm-hint" aria-live="polite"></span></div>
      <details><summary>Installer Ollama (une seule fois)</summary><ol>
        <li>Télécharger et installer Ollama : <a href="https://ollama.com/download" target="_blank" rel="noopener">ollama.com/download</a>.</li>
        <li>Dans le Terminal (Mac) ou l’Invite de commandes (Windows), télécharger le modèle (≈ 5 Go) : <code>ollama pull qwen2.5:7b</code></li>
        <li>Autoriser ExtracTerre à interroger Ollama, puis quitter et relancer Ollama :<br>Mac : <code>launchctl setenv OLLAMA_ORIGINS "*"</code><br>Windows : <code>setx OLLAMA_ORIGINS "*"</code></li>
        <li>Cliquer « Tester la connexion ». Un autre modèle installé (mistral, llama3.1…) peut être saisi dans « Modèle ».</li>
      </ol></details>
    </div>
    <label id="llmKeyWrap"><span>Clé API <span id="llmKeyProvider"></span> — conservée pour cette session seulement</span><input id="llmKey" type="password" autocomplete="off"><small id="llmKeyState" class="llm-hint"></small></label>
    <label class="llm-consent"><input id="llmConsent" type="checkbox" ${llmConsentGiven()?'checked':''}> <span>J’ai compris que le texte des pages sélectionnées est transmis au modèle et que chaque proposition devra être validée.</span></label>
  </div>
  <footer class="llm-foot"><button value="cancel" class="btn light" type="submit">Annuler</button><button id="llmSave" value="default" class="btn primary" type="submit">Enregistrer</button></footer></form>`;
  let lastProvider=cfg.provider;
  const sync=()=>{ const local=$('#llmMode').value==='local', prov=local?'ollama':$('#llmProvider').value, p=LLM_PROVIDERS[prov];
    $('#llmKeyWrap').hidden=$('#llmMode').value!=='direct'; $('#llmProviderWrap').hidden=local; $('#llmLocalWrap').hidden=!local;
    $('#llmWarnCloud').hidden=local; $('#llmWarnLocal').hidden=!local;
    $('#llmKeyProvider').textContent=p.label; $('#llmKey').placeholder=p.keyHint;
    $('#llmKeyState').textContent=llmHasDirectKey(prov)?'Une clé est déjà enregistrée pour cette session (laisser vide pour la conserver).':'Aucune clé enregistrée pour cette session.';
    // Changement de fournisseur : on propose son modèle par défaut si l'utilisateur n'a pas personnalisé le champ.
    if(prov!==lastProvider){ const cur=$('#llmModel').value.trim(); if(!cur||cur===LLM_PROVIDERS[lastProvider]?.defaultModel) $('#llmModel').value=p.defaultModel; lastProvider=prov; } };
  $('#llmMode').onchange=sync; $('#llmProvider').onchange=sync; sync();
  $('#llmOllamaTest').onclick=async()=>{ const st=$('#llmOllamaState'), model=$('#llmModel').value.trim()||LLM_PROVIDERS.ollama.defaultModel; st.textContent='Test en cours…';
    const r=await checkOllama(model); st.textContent=!r.ok?r.error:r.hasModel?`✓ Ollama répond, modèle « ${model} » installé.`:`Ollama répond, mais « ${model} » n’est pas installé : ollama pull ${model}${r.models.length?` (installés : ${r.models.join(', ')})`:''}`; };
  $('#llmSave').onclick=e=>{ e.preventDefault(); const mode=$('#llmMode').value; const consent=$('#llmConsent').checked;
    if(mode!=='off'&&!consent){ toast('Cochez la case de consentement pour activer l’assistance IA.','warn'); return; }
    const provider=mode==='local'?'ollama':$('#llmProvider').value;
    saveLlmConfig({mode,provider,model:$('#llmModel').value.trim()||LLM_PROVIDERS[provider].defaultModel,maxPages:Number($('#llmMaxPages').value)||6}); setLlmConsent(consent);
    const key=$('#llmKey')?.value; if(key) setLlmDirectKey(key,provider);
    learn('llm_settings',{mode,provider,model:$('#llmModel').value.trim()},activeProject());
    dlg.close(); toast(mode==='off'?'Assistance IA désactivée.':`Assistance IA activée · ${LLM_PROVIDERS[provider].label}.`,'success'); if(mode!=='off'&&typeof onReady==='function') onReady(); };
  dlg.showModal();
}
async function llmAssistDocument(id){
  const doc=state.docs.find(x=>x.id===id); if(!doc||doc.status!=='ready') return;
  const cfg=getLlmConfig();
  if(cfg.mode==='off'||!llmConsentGiven()){ openLlmSettings(()=>llmAssistDocument(id)); return; }
  if(!state.result){ toast('Lancez d’abord l’analyse du projet.','warn'); return; }
  const docRows=state.result.rows||[];
  const missing=[...new Set(Object.keys(FIELD_MAP).filter(k=>docRows.some(r=>isMissingTableValue(r[k])&&!Object.prototype.hasOwnProperty.call(state.manualValues||{},`${r.building}|${k}`))))];
  doc.llmStatus='running'; renderFiles(); setStatus(`Assistance IA — ${doc.name}`,20);
  try{
    const res=await runLlmAssist(doc,{missingFields:missing,config:cfg,invokeFunction:invokeLlmCloudFunction});
    const candidates=buildTargetedCandidates(doc,doc,res.accepted);
    learn('llm_assist',{docId:doc.id,fileName:doc.name,docType:doc.type,provider:cfg.provider,model:cfg.model,mode:cfg.mode,fields:res.fields?.length||0,pages:res.pages||[],accepted:res.accepted.length,rejected:res.rejected.map(r=>({field:r.proposal?.field,value:r.proposal?.value,page:r.proposal?.page,reason:r.reason})),usage:res.usage||null},activeProject());
    setStatus(`Assistance IA terminée — ${candidates.length} proposition(s) vérifiée(s)`,100); setTimeout(()=>{ const p=$('#progress'); if(p) p.hidden=true; },900);
    if(res.note&&!res.accepted.length&&!res.rejected.length){ toast(res.note,'info'); return; }
    if(!candidates.length){ toast(`Aucune proposition exploitable${res.rejected.length?` (${res.rejected.length} rejetée(s) par la vérification littérale)`:''}.`,'info'); return; }
    showTargetedReview(doc,candidates,{pages:[]},{title:`Assistance IA (${LLM_PROVIDERS[cfg.provider]?.label||cfg.provider}) — ${doc.name}`,sub:`${candidates.length} proposition(s) dont la citation a été retrouvée mot pour mot dans le document${res.rejected.length?` · ${res.rejected.length} rejetée(s) automatiquement (citation introuvable ou valeur absente)`:''}. Confiance plafonnée à 85 % : chaque valeur doit être validée ✓ / ✕.`});
  }catch(err){ learn('analysis_error',{scope:'llm_assist',docId:doc.id,fileName:doc.name,error:err?.message||String(err)},activeProject()); toast(`Assistance IA impossible : ${err?.message||err}`,'error'); setStatus('Assistance IA interrompue'); }
  finally{ doc.llmStatus=null; renderFiles(); }
}

function wire(){
  const dz=$('#dropzone'), fi=$('#fileInput'), folderInput=$('#folderInput');
  $('#llmSettingsBtn')?.addEventListener('click',()=>openLlmSettings());
  // Les labels ouvrent nativement les sélecteurs Finder. Le clic sur le fond de la dropzone
  // ouvre aussi les fichiers, mais on ignore impérativement les inputs/labels : sinon input.click()
  // reboucle sur le gestionnaire parent et le sélecteur peut ne plus s'ouvrir.
  dz.addEventListener('click',e=>{
    if(e.target.closest('.drop-actions,input,button,label,select,a')) return;
    fi.click();
  });
  fi.addEventListener('click',e=>e.stopPropagation());
  folderInput?.addEventListener('click',e=>e.stopPropagation());
  $('#boxLoadBtn')?.addEventListener('click',()=>openBoxDialog());
  for(const ev of ['dragenter','dragover']) dz.addEventListener(ev,e=>{e.preventDefault();e.stopPropagation();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';dz.classList.add('drag');});
  dz.addEventListener('dragleave',e=>{e.preventDefault();e.stopPropagation();if(!dz.contains(e.relatedTarget))dz.classList.remove('drag');});
  dz.addEventListener('drop',async e=>{e.preventDefault();e.stopPropagation();dz.classList.remove('drag');try{const fs=await filesFromDrop(e.dataTransfer);if(fs?.length)addFiles(fs);}catch(err){toast(`Import impossible : ${err?.message||err}`,'error');}});
  dz.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); fi.click(); } });
  fi.addEventListener('change',e=>{ addFiles(e.target.files||[]); fi.value=''; });
  const manualInput=$('#manualFileInput'); if(manualInput){ manualInput.addEventListener('click',e=>e.stopPropagation()); manualInput.addEventListener('change',e=>{ addFiles(e.target.files||[],null,{manualAnalysis:true}); manualInput.value=''; }); }
  if(folderInput) folderInput.addEventListener('change',e=>{ addFiles(e.target.files||[]); folderInput.value=''; });
  // v2.3 — une seule zone de dépôt ; la famille est détectée puis modifiable fichier par fichier.
  // Empêche le navigateur d'ouvrir un PDF/XML si un fichier est lâché hors de la zone.
  window.addEventListener('dragover',e=>{ if(e.dataTransfer?.types?.includes?.('Files')) e.preventDefault(); },true);
  // v2.12.1 — un fichier lâché hors de la zone (accueil compris) n'est plus ignoré : il rejoint l'opération ouverte, ou une nouvelle depuis l'accueil.
  window.addEventListener('drop',async e=>{ if(dz.contains(e.target)||$('#resultQuickDrop')?.contains(e.target)||!e.dataTransfer?.files?.length) return; e.preventDefault();
    try{ const fs=await filesFromDrop(e.dataTransfer); if(!fs?.length) return;
      if(state.homeView){ const cur=activeProject(); if(projectIsEmpty(cur)){ cur.sessionTab=state.activeSessionTab; setHomeMode(false); syncProjectInput(); renderAll(); } else addNewProject(); }
      addFiles(fs); }catch(err){ toast(`Import impossible : ${err?.message||err}`,'error'); } },true);
  $('#analyzeBtn').onclick=()=>analyze();
  $$('[data-analysis-pause]').forEach(b=>b.onclick=toggleAnalysisPause); $$('[data-analysis-stop]').forEach(b=>b.onclick=stopAnalysis);
  { const q=$('#analysisQueueBtn'); if(q) q.onclick=openAnalysisQueue; } const manualAnalysisBtn=$('#manualAnalysisBtn'); if(manualAnalysisBtn) manualAnalysisBtn.onclick=openManualAnalysisDialog; const manualOpen=$('#manualDataBtn'); if(manualOpen) manualOpen.onclick=openManualDataDialog; const manualPaste=$('#manualDataPaste'); if(manualPaste) manualPaste.oninput=onManualPasteInput; const manualApply=$('#manualDataApply'); if(manualApply) manualApply.onclick=applyManualPaste; const sfLink=$('#sfBookmarklet'); if(sfLink){ sfLink.href=bookmarkletHref(); sfLink.onclick=e=>{ e.preventDefault(); toast('Glissez ce bouton dans la barre de favoris de Chrome, puis cliquez-le depuis une fiche Salesforce.','info'); }; } const capBtn=$('#captureOcrBtn'); if(capBtn) capBtn.onclick=captureTabOcr; if(manualPaste) manualPaste.addEventListener('paste',e=>{ const f=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'))?.getAsFile(); if(f){ e.preventDefault(); ocrToFreePaste(f); } }); window.addEventListener('hashchange',receiveBookmarkletText); listenImportRelay(); try{ window.name='extracterre'; }catch{} const manualClear=$('#manualDataClear'); if(manualClear) manualClear.onclick=clearManualPaste; const manualClose=$('#manualDataClose'); if(manualClose) manualClose.onclick=()=>$('#manualDataDialog')?.close(); $('#manualDataDialog')?.addEventListener('close',()=>refreshMiniWindow()); const previewDlg=$('#filePreviewDialog'); const previewClose=$('#filePreviewClose'); if(previewClose) previewClose.onclick=()=>previewDlg?.close(); if(previewDlg){ previewDlg.addEventListener('close',closeFilePreview); previewDlg.addEventListener('cancel',()=>setTimeout(closeFilePreview,0)); } $('#newProjectBtn').onclick=addNewProject; const miniBtn=$('#miniWindowBtn'); if(miniBtn) miniBtn.onclick=openMiniWindow; const recent=$('#recentProjects'); if(recent) recent.onclick=e=>{ const b=e.target.closest('[data-recent-project]'); if(b) activateProject(b.dataset.recentProject); }; const lockBtn=$('#lockBtn'); if(lockBtn) lockBtn.onclick=async()=>{ try{await checkpointWorkspace('verrouillage',true);await syncLearningJournalNow(false);}catch{} globalThis.__lockExtracterre?.(); }; $('#clearBtn').onclick=async()=>{ if(!confirm('Effacer la session locale ExtracTerre ? Les résultats et checkpoints du projet seront supprimés. Le journal d’amélioration et les règles de sources seront conservés.')) return; try{await clearWorkspaceSnapshot();}catch(err){toast(`Impossible d’effacer complètement la sauvegarde locale : ${err?.message||err}`,'warn');} state.projects=[createProject(1)];state.activeProjectId=state.projects[0].id;syncProjectInput();renderAll();lastLocalSaveAt=null;setLocalSaveUi('Session vide',null);await refreshJournalUi();toast('Session locale effacée. Le journal d’amélioration est conservé.','success');};
  const journalSync=$('#journalSyncBtn'); if(journalSync) journalSync.onclick=()=>syncLearningJournalNow(true);
  const learningRefresh=$('#learningMemoryRefresh'); if(learningRefresh) learningRefresh.onclick=()=>syncLearningMemoryFromRemote(true);
  const learningClear=$('#learningMemoryClear'); if(learningClear) learningClear.onclick=async()=>{ if(!confirm('Effacer toute la mémoire d’apprentissage locale de ce navigateur ? Le journal d’amélioration restera intact.')) return; await clearLearningMemory(); await renderLearningMemoryUi(); toast('Mémoire d’apprentissage locale effacée.','success'); };
  const journalPack=$('#journalPackBtn'); if(journalPack) journalPack.onclick=()=>requestJournalPackDownload();
  const journalConfig=$('#journalConfigBtn'); if(journalConfig) journalConfig.onclick=openJournalConfigDialog;
  const journalConfigClose=$('#journalConfigClose'); if(journalConfigClose) journalConfigClose.onclick=()=>$('#journalConfigDialog')?.close();
  const journalConfigSave=$('#journalConfigSave'); if(journalConfigSave) journalConfigSave.onclick=()=>saveJournalConfigFromDialog();
  const journalConfigTest=$('#journalConfigTest'); if(journalConfigTest) journalConfigTest.onclick=()=>testJournalConfigFromDialog();
  const journalConfigClear=$('#journalConfigClear'); if(journalConfigClear) journalConfigClear.onclick=()=>{ clearRemoteJournalConfig(); const cfg=getRemoteJournalConfig(); $('#journalSupabaseUrl').value=cfg.supabaseUrl||''; $('#journalSupabaseKey').value=cfg.supabaseAnonKey||''; const fb=$('#journalConfigFeedback'); if(fb){fb.textContent=cfg.configured?'Configuration du site restaurée.':'Configuration locale supprimée. Aucun journal partagé configuré dans le site.';fb.className='journal-config-feedback';} refreshJournalUi(); };
  const packClose=$('#journalPackPasswordClose'); if(packClose) packClose.onclick=()=>$('#journalPackPasswordDialog')?.close();
  const packSubmit=$('#journalPackPasswordSubmit'); if(packSubmit) packSubmit.onclick=()=>submitJournalPackPassword();
  const betaClose=$('#betaErrorClose'); if(betaClose) betaClose.onclick=closeBetaErrorDialog; const betaGo=$('#betaErrorGoSource'); if(betaGo) betaGo.onclick=()=>{ if(betaGo.dataset.mode==='search'){ betaSearchValue(); return; } if(betaGo.dataset.docId) syncBetaLearningDocument(betaGo.dataset.docId,Number(betaGo.dataset.page)||null); }; const betaCancel=$('#betaErrorCancel'); if(betaCancel) betaCancel.onclick=closeBetaErrorDialog; const betaSubmit=$('#betaErrorSubmit'); if(betaSubmit) betaSubmit.onclick=submitBetaError; const betaDoc=$('#betaLearningDocument'); if(betaDoc) betaDoc.onchange=renderBetaLearningPage; const betaPage=$('#betaLearningPage'); if(betaPage) betaPage.onchange=renderBetaLearningPage; const betaPrev=$('#betaPrevPage'); if(betaPrev) betaPrev.onclick=()=>changeBetaLearningPage(-1); const betaNext=$('#betaNextPage'); if(betaNext) betaNext.onclick=()=>changeBetaLearningPage(1); const betaHighlight=$('#betaUseHighlight'); if(betaHighlight) betaHighlight.onclick=captureBetaLearningSelection; const betaOcr=$('#betaRunPageOcr'); if(betaOcr) betaOcr.onclick=runBetaPageOcr; const betaNative=$('#betaUseNativeText'); if(betaNative) betaNative.onclick=restoreBetaNativeText; const betaLayer=$('#betaPdfTextLayer'); if(betaLayer) betaLayer.addEventListener('mouseup',()=>{const sel=globalThis.getSelection?.(); if(sel&&!sel.isCollapsed&&betaLayer.contains(sel.anchorNode)) captureBetaLearningSelection();}); const betaFallback=$('#betaLearningText'); if(betaFallback) betaFallback.addEventListener('mouseup',()=>{const sel=globalThis.getSelection?.(); if(sel&&!sel.isCollapsed&&betaFallback.contains(sel.anchorNode)) captureBetaLearningSelection();}); const betaExact=$('#betaErrorCorrectValue'); if(betaExact) betaExact.addEventListener('input',()=>{betaExact.classList.remove('beta-value-from-highlight');betaExact.dataset.fromHighlight='0';const hint=$('#betaExactValueHint');if(hint){hint.textContent='Valeur modifiée manuellement.';hint.classList.remove('ok');}}); const betaDlg=$('#betaErrorDialog'); if(betaDlg) betaDlg.addEventListener('click',e=>{if(e.target===betaDlg) closeBetaErrorDialog();}); if(betaDlg) betaDlg.addEventListener('close',()=>{ disposeBetaPdfPreview(); releaseBoxLoadedFiles(); });
  const packInput=$('#journalPackPassword'); if(packInput) packInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submitJournalPackPassword();}});
  window.addEventListener('extracterre-journal-sync',e=>{ lastJournalSyncAt=Date.now(); refreshJournalUi(); });
  $('#exportBtn').onclick=openExportDialog; $('#archivesBtn')?.addEventListener('click',openArchivesDialog); $('#exportSessionBtn')?.addEventListener('click',()=>exportSessionJson().catch(err=>{ console.error(err); toast(`Export de la session impossible : ${err?.message||err}`,'error'); setLocalSaveUi('Prêt',lastLocalSaveAt); })); $('#importSessionInput')?.addEventListener('change',async e=>{ const fs=[...(e.target.files||[])].sort((a,b)=>a.name.localeCompare(b.name,'fr',{numeric:true})); e.target.value=''; for(const f of fs) await importSessionJson(f); /* v2.39.1 — plusieurs parties d'une session */ });
  $$('.tab').forEach(b=>b.onclick=()=>{ switchTab(b.dataset.tab); if(b.dataset.tab==='summary'){ state.overviewOwner=''; setHomeMode(true); } });
  const homeImport=$('#homeImport'); if(homeImport) homeImport.onchange=()=>{ addFiles([...homeImport.files]); homeImport.value=''; }; $$('.result-tab').forEach(b=>b.onclick=()=>{ state.resultWorkspaceMode='detail'; activeProject().resultView=b.dataset.resultView||'generic'; syncResultTabs(); renderSummary(); scheduleWorkspaceCheckpoint('onglet résultat'); }); $$('.sticky-result-tab').forEach(b=>b.onclick=()=>{state.resultWorkspaceMode='detail';activeProject().resultView=b.dataset.stickyResultView||'generic';switchTab('summary');renderSummary();scheduleWorkspaceCheckpoint('onglet résultat sticky');}); const stickyOverview=$('#stickyOverviewBtn'); if(stickyOverview) stickyOverview.onclick=showProjectsOverview; const stickySelect=$('#stickyProjectSelect'); if(stickySelect) stickySelect.onchange=()=>activateProject(stickySelect.value); const stickyPrev=$('#stickyPrevProject'); if(stickyPrev) stickyPrev.onclick=()=>moveProject(-1); const stickyNext=$('#stickyNextProject'); if(stickyNext) stickyNext.onclick=()=>moveProject(1); const stickyAnalyze=$('#stickyAnalyzeBtn'); if(stickyAnalyze) stickyAnalyze.onclick=()=>$('#analyzeBtn')?.click();
  $('#operationName').oninput=e=>{activeProject().operationName=e.target.value; scheduleWorkspaceCheckpoint('nom opération');};
  $('#projectContract')?.addEventListener('change',e=>{ const p=activeProject(); if(e.target.readOnly) return; const raw=String(e.target.value||'').trim();
    if(raw&&!/^\d{1,8}$/.test(raw.replace(/[\s.-]/g,''))){ toast('Numéro de contrat : chiffres uniquement (ex. 00005361).','warn'); syncProjectContract(p); return; }
    p.contractNumber=raw?contractDisplay(raw.replace(/[\s.-]/g,'')):''; syncProjectContract(p); renderAll(); scheduleWorkspaceCheckpoint('numéro de contrat'); });
  $('#occSearch').oninput=renderOccurrences; $('#occStatus').onchange=renderOccurrences; $('#freeSearchBtn').onclick=renderSearchResults; $('#freeSearchInput').addEventListener('keydown',e=>{if(e.key==='Enter')renderSearchResults();});
  const searchApply=$('#searchIntegrateApply'); if(searchApply) searchApply.onclick=applySearchIntegration; const searchClose=$('#searchIntegrateClose'); if(searchClose) searchClose.onclick=()=>$('#searchIntegrateDialog')?.close();
  $('#saveRules').onclick=()=>{ $$('#rulesView input[data-rule]').forEach(inp=>{ const k=inp.dataset.rule,p=inp.dataset.part; state.rules[k][p]=inp.value.split(';').map(s=>s.trim()).filter(Boolean); }); saveSourceRules(state.rules); toast('Règles de sources enregistrées.','success'); if(state.result){ const valid=state.docs.filter(d=>d.status==='ready'); state.result=analyzeDocuments(valid,state.rules,$('#operationName').value.trim(),effectiveBuildingOverrides(),manualPasteOccurrences()); applyDeletedBuildings(activeProject()); state.result.documentsCount=valid.length; applyManualValues(); refreshEconomic(); state.projectTags=buildProjectTags(valid,state.result,state.manualTags); } renderAll(); scheduleWorkspaceCheckpoint('règles de sources',80); };
  $('#resetRules').onclick=()=>{state.rules=resetSourceRules();renderRules();scheduleWorkspaceCheckpoint('règles par défaut',80);toast('Règles par défaut restaurées.','success');};
  const ocrMode=$('#ocrMode'); if(ocrMode){ const saved=localStorage.getItem('prestaterre-ocr-mode'); if(['auto','always','off'].includes(saved)) ocrMode.value=saved; ocrMode.onchange=()=>{localStorage.setItem('prestaterre-ocr-mode',ocrMode.value); const msg=ocrMode.value==='always'?'OCR renforcé : toutes les pages PDF seront vérifiées par Tesseract (plus lent).':ocrMode.value==='off'?'OCR désactivé pour les prochains documents.':'OCR automatique : Tesseract intervient seulement sur les pages difficiles.'; toast(msg,'info');}; }
  const analysisMode=$('#analysisMode'); if(analysisMode){
    const saved=localStorage.getItem('extracterre-analysis-mode'); if(ANALYSIS_MODES[saved]) analysisMode.value=saved; else analysisMode.value=DEFAULT_ANALYSIS_MODE;
    const syncModeInfo=()=>{ const p=ANALYSIS_MODES[analysisMode.value]||ANALYSIS_MODES[DEFAULT_ANALYSIS_MODE]; const detail=$('#analysisModeDetail'); if(detail) detail.textContent=`Mode ${p.label.toLowerCase()} · ${p.description}`; };
    analysisMode.onchange=()=>{ localStorage.setItem('extracterre-analysis-mode',analysisMode.value); syncModeInfo(); const p=ANALYSIS_MODES[analysisMode.value]; toast(p.key==='fast'?`Mode rapide : ${p.description}. Consommation mémoire plus élevée.`:`Mode ${p.label.toLowerCase()} : ${p.description}.`,'info'); };
    syncModeInfo();
  }
  const executionMode=$('#executionMode'); if(executionMode){
    executionMode.value=getExecutionMode();
    executionMode.onchange=()=>{ const mode=setExecutionMode(executionMode.value); executionMode.value=mode; syncCloudModeUi(); const cfg=CLOUD_MODES[mode]; toast(`Calcul ${cfg.label.toLowerCase()} : ${cfg.description}.`,'info'); };
    syncCloudModeUi();
  }
  const cloudBtn=$('#cloudConnectionBtn'); if(cloudBtn) cloudBtn.onclick=openCloudDialog;
  const cloudClose=$('#cloudDialogClose'); if(cloudClose) cloudClose.onclick=()=>$('#cloudDialog')?.close();
  const cloudLogin=$('#cloudSignInBtn'); if(cloudLogin) cloudLogin.onclick=signInCloudFromDialog;
  const cloudLogout=$('#cloudSignOutBtn'); if(cloudLogout) cloudLogout.onclick=signOutCloudFromDialog;
  const cloudSave=$('#cloudConfigSave'); if(cloudSave) cloudSave.onclick=saveCloudConfigFromDialog;
  const cloudReset=$('#cloudConfigReset'); if(cloudReset) cloudReset.onclick=resetCloudConfigFromDialog;
  const cloudPassword=$('#cloudPassword'); if(cloudPassword) cloudPassword.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();signInCloudFromDialog();}});
  const patchBtn=$('#patchLoadBtn'), patchInput=$('#patchFileInput'); if(patchBtn&&patchInput){patchBtn.onclick=()=>patchInput.click();patchInput.onchange=async()=>{await handlePatchFile(patchInput.files?.[0]);patchInput.value='';};}
  renderPatchUi();
  $('#version').textContent=`v${APP_VERSION}`; syncProjectInput(); libraryCheck();
}

// Écran de progression du démarrage (pas d'écran blanc pendant la lecture de la session).
function startupProgress(){
  let el=document.getElementById('startupProgress');
  if(!el){ el=document.createElement('div'); el.id='startupProgress'; el.className='startup-progress'; el.setAttribute('role','status'); el.setAttribute('aria-live','polite');
    el.innerHTML='<div class="startup-card"><strong>ExtracTerre</strong><span class="startup-msg">Démarrage…</span><span class="startup-bar"><i></i></span></div>'; document.body.append(el); }
  return {set(msg,ratio=null){ el.querySelector('.startup-msg').textContent=msg; el.querySelector('.startup-bar i').style.width=ratio===null?'':`${Math.round(Math.min(1,ratio)*100)}%`; el.classList.toggle('indeterminate',ratio===null); },
    done(){ el.remove(); }};
}
// Projets restants recalculés par lots de ~40 ms, l'interface reste utilisable ; progression dans l'indicateur de sauvegarde.
async function rebuildInBackground(){
  const seen=new Set(), todo=()=>state.projects.filter(p=>p.pendingRebuild&&!seen.has(p.id)), total=todo().length; if(!total){ restoredToast(); return; }
  let last=performance.now();
  while(todo().length){ const t0=performance.now();
    for(const p of todo()){
      // v2.20.7 — texte rechargé le temps du recalcul de l'opération, puis libéré (sauf l'opération ouverte).
      if(!projectReadsLoaded(p)) await ensureProjectReads(p);
      // v2.19.3 — rattrapages faits document par document, en rendant la main entre deux (un document relu peut prendre
      // plusieurs secondes : la page ne se fige plus le temps de toute l'opération).
      for(const d of p.docs||[]) if(d.status==='ready'&&Array.isArray(d.cachedOccurrences)&&(!d.rsetAddressRead||!d.dhZonesRead||!(Number(d.fanRead)>=2)||!(Number(d.bldRead)>=BLD_READ)||!(Number(d.dhRead)>=DH_READ)||!(Number(d.envRead)>=ENV_READ))){ // v2.33.2 — règles de noms de bâtiment (BLD_READ)
        catchUpDocument(d,p.buildingOverrides||{}); await new Promise(r=>setTimeout(r,0)); }
      if(!p.pendingRebuild) continue;
      rebuildProjectFromCheckpoints(p); releaseProjectReads(p); if(!p.pendingRebuild){ seen.add(p.id); freeProjectResult(p); } if(performance.now()-t0>40) break; }
    const left=todo().length; setLocalSaveUi(left?`Recalcul des projets… ${total-left} / ${total}`:'Session restaurée',left?null:lastLocalSaveAt);
    if(performance.now()-last>1500||!left){ last=performance.now(); if(state.homeView||state.resultWorkspaceMode==='overview') renderHome(); }
    await new Promise(r=>setTimeout(r,0)); }
  // Doublons trouvés une fois tout recalculé : signalés comme au démarrage (message), sans ouvrir la fenêtre de choix.
  const watch=dupWatch; dupWatch=false; warnContractDuplicates(contractDuplicates()); dupWatch=watch;
  restoredToast(); scheduleWorkspaceCheckpoint('résumés des tuiles',3000);
}
function restoredToast(){ const docs=state.projects.reduce((n,p)=>n+(p.docs||[]).filter(d=>Array.isArray(d.cachedOccurrences)).length,0);
  toast(`Session locale restaurée · ${state.projects.length} projet(s) · ${docs} document(s) déjà analysé(s).`,'success'); setLocalSaveUi('Session restaurée',lastLocalSaveAt); }
async function initializeApp(){
  if(!globalThis.__extracterreAccessPromise) throw new Error('Le contrôle d’accès ExtracTerre n’a pas été initialisé.');
  await globalThis.__extracterreAccessPromise;
  initSpaceChooser();
  try{await initializeLearningMemory();}catch(err){console.warn('Learning memory init failed',err);}
  await initializeImprovementPatches();
  // v2.34.0 — fiabilité mesurée par le banc de vérité Salesforce (statistiques par méthode de lecture).
  try{ const r=await fetch(`./data/fiabilite-calibration.json?v=${APP_VERSION}`,{cache:'no-store'}); if(r.ok) setCalibration(await r.json()); }catch(e){ console.warn('Calibration de fiabilité indisponible',e); }
  wire(); setLocalSaveUi('Recherche de session…');
  try{
    // v2.19.2 — démarrage fluide : écran de progression pendant la lecture, puis l'accueil s'affiche tout de suite (tuiles
    // depuis leur résumé enregistré) ; le projet ouvert est recalculé d'abord, les autres en arrière-plan par petits lots.
    // v3.7.0 — démarrage précédent non terminé (onglet planté) ou session trop lourde : choix d'archiver avant de charger.
    let crashed=false; try{ crashed=!!localStorage.getItem(AR_BOOT_KEY); localStorage.setItem(AR_BOOT_KEY,String(Date.now())); }catch{}
    // v3.8.0 — ancien espace « Import massif » : ses opérations sont rangées dans les archives (une fois).
    { const legacy=await peekWorkspace(IMPORT_DB).catch(()=>null); if(legacy?.projects?.some(p=>(p.docs||[]).length||p.importContract||p.contractNumber)) await startupArchiveChoice(legacy,false,{dbName:IMPORT_DB,merge:true}); }
    { const peek=await peekWorkspace().catch(()=>null); if(peek&&peek.projects.length>1&&(peek.projects.length>STARTUP_MAX||crashed)) await startupArchiveChoice(peek,crashed); }
    const restoreUi=startupProgress(); restoreUi.set('Lecture de la session enregistrée…');
    const restored=await loadWorkspaceSnapshot((n,t)=>restoreUi.set(`Lecture des documents enregistrés… ${n} / ${t}`,n/t));
    if(restored?.projects?.length&&meaningfulWorkspace(restored.projects)){
      state.projects=restored.projects;
      state.sessionTabs=Array.isArray(restored.sessionTabs)?restored.sessionTabs.filter(t=>t?.id&&t?.name):[]; state.activeSessionTab=state.sessionTabs.some(t=>t.id===restored.activeSessionTab)?restored.activeSessionTab:'';
      state.activeProjectId=state.projects.some(p=>p.id===restored.activeProjectId)?restored.activeProjectId:state.projects[0].id; state.resultWorkspaceMode=restored.resultWorkspaceMode||'overview';
      // v2.5.0 — l'ancien onglet latéral « Données économiques » est devenu l'onglet de résultats « Économie ».
      state.activeTab=restored.activeTab==='economics'?'summary':(restored.activeTab||'summary');
      lastLocalSaveAt=restored.savedAt||null;
      for(const p of state.projects) p.pendingRebuild=true;
      const first=activeProject(); restoreUi.set('Préparation du projet ouvert…'); await new Promise(r=>setTimeout(r,0));
      if(first){ await ensureProjectReads(first); rebuildProjectFromCheckpoints(first); }
      restoreUi.done();
      rebuildInBackground();
    }else{ restoreUi.done(); setLocalSaveUi('Prêt',restored?.savedAt||null); }
    persistenceReady=true;
    // Démarrage réussi s'il tient une minute (recalcul en arrière-plan compris).
    // Fermeture ou rechargement normal (pagehide) : pas un plantage.
    setTimeout(()=>{ try{ localStorage.removeItem(AR_BOOT_KEY); }catch{} },60000); arScheduleSync(10000); addEventListener('pagehide',()=>{ try{ localStorage.removeItem(AR_BOOT_KEY); }catch{} });
    requestPersistentStorage().then(()=>refreshLocalStorageInfo());
  }catch(err){
    console.warn('IndexedDB restore failed',err); persistenceReady=false; setLocalSaveUi('Indisponible'); const detail=$('#localSaveDetail'); if(detail) detail.textContent='Le navigateur ne permet pas la restauration locale dans ce contexte.';
  }
  warnContractDuplicates(contractDuplicates()); dupWatch=true;
  syncProjectInput(); renderAll(); switchTab(state.activeTab||'summary'); setHomeMode(true); receiveBookmarkletText(); refreshLocalStorageInfo(); await refreshCloudUi(false); await refreshJournalUi(); await renderLearningMemoryUi(); if(getRemoteJournalConfig().configured) syncLearningJournalNow(false); window.__prestaterreExtractReady=true;
}
// ---------- v2.24.0 — écran d'accueil (choix de l'espace) et espace « Import massif & suivi des sources » ----------
function initSpaceChooser(){
  // v3.8.0 — un seul espace : plus d'écran de choix ; l'ancienne adresse ?espace=import ouvre l'espace unique.
  if(LEGACY_IMPORT_URL){ try{ history.replaceState(null,'',location.pathname+location.hash); }catch{} }
  const chooser=$('#spaceChooser'); if(chooser) chooser.hidden=true;
  $('#sourcesBtn')?.removeAttribute('hidden');
  $('#sourcesBtn')?.addEventListener('click',()=>openSourcesView());
  $('#ssTracker')?.addEventListener('click',()=>{ ss.tab='new'; openSourcesView().then(()=>ssTrackerTick()); }); ssTrackerTick();
  // G — Diagnostics réservé au propriétaire.
  try{ if(globalThis.__extracterreGetAccessContext?.()?.role!=='owner') $$('[data-tab="diag"]').forEach(b=>b.hidden=true); }catch{}
  initCommandBar(); initActivityDock();
}

const ss={dir:null,registry:null,decisions:{files:{}},tab:'new',filter:'',open:null,busy:false,linked:{}};
const SS_FAMILY_LABEL={cctp:'CCTP',thermique:'Note ou étude thermique',carbone:'Carbone / ACV / RSEE'};
async function ssLoadDir(pick=false){
  if(!ssSupported()) throw new Error('Ce navigateur ne permet pas d’ouvrir un dossier : utilisez Chrome ou Edge.');
  let dir=pick?null:await ssSavedWorkDir();
  if(!dir) dir=await ssPickWorkDir();
  if(!await ssEnsure(dir,'readwrite')) throw new Error('Accès au dossier de travail refusé.');
  ss.dir=dir; ss.registry=await ssReadRegistry(dir); ss.decisions=await ssReadDecisions(dir);
}
async function ssDecide(key,patch){
  const cur=ss.decisions.files[key]||{};
  const next={...cur,...patch,at:new Date().toISOString()};
  for(const k of Object.keys(next)) if(next[k]==null||next[k]===false) delete next[k];
  if(Object.keys(next).length>1) ss.decisions.files[key]=next; else delete ss.decisions.files[key];
  await ssWriteDecisions(ss.dir,ss.decisions);
}
function ssStatusChip(f){
  const st=f.missing?'disparu':(f.status==='ignoré'&&f.versionGroup&&!f.isCurrent)?'historique':f.status;
  const cls={'traité':'ok','à vérifier':'warn','erreur':'bad','disparu':'bad','historique':'muted','ignoré':'muted'}[st]||'';
  return `<span class="ss-chip ${cls}">${escapeHtml(st)}</span>`;
}
function ssRenderOps(){
  const ops=ssOperations(ss.registry);
  if(!ops.length) return '<p class="ss-empty">Aucune opération dans le registre : lancez d’abord le script d’import (voir l’aide).</p>';
  return `<table class="ss-table"><thead><tr><th>Contrat</th><th>Dossier</th><th>Dernier passage</th><th>Traités</th><th>À vérifier</th><th>Erreurs</th><th>Historique</th><th>Disparus</th><th></th></tr></thead><tbody>${ops.map(op=>{
    const p=state.projects.find(x=>x.importContract===op.contract), c=op.counts, open=ss.open===op.contract;
    const linked=ss.linked[op.contract];
    return `<tr class="${open?'open':''}"><td><b>${escapeHtml(op.contract)}</b></td><td class="ss-folder">${escapeHtml(op.folder||'')}${op.sharedWith?.length?`<small>dossier commun avec ${escapeHtml(op.sharedWith.join(', '))}</small>`:''}</td><td>${op.lastRunAt?escapeHtml(new Date(op.lastRunAt).toLocaleString('fr-FR')):'—'}${op.status==='interrompu'?' <span class="ss-chip warn">interrompu</span>':''}${(op.alerts||[]).length?` <span class="ss-chip warn" title="${escapeHtml(op.alerts.join('\n'))}">⚠ ${op.alerts.length} alerte(s)</span>`:''}${!p&&importUnloaded().has(op.contract)?' <span class="ss-chip muted">déchargée</span>':''}</td><td>${c.traite}</td><td>${c.review?`<b class="ss-warn">${c.review}</b>`:0}</td><td>${c.errors?`<b class="ss-bad">${c.errors}</b>`:0}</td><td>${c.history}</td><td>${c.missing?`<b class="ss-bad">${c.missing}</b>`:0}</td>
      <td class="ss-actions"><button class="btn light" data-ss-open="${escapeHtml(op.contract)}">${open?'Fermer':'Détail'}</button><button class="btn light" data-ss-load="${escapeHtml(op.contract)}" title="Créer ou mettre à jour l’opération dans ExtracTerre avec les documents traités">${p?'Mettre à jour':'Charger'}</button>${p?`<button class="btn light" data-ss-go="${escapeHtml(p.id)}">Ouvrir</button>`:''}<button class="btn light" data-ss-linked="${escapeHtml(op.contract)}" title="Comparer avec le dossier Box (nouveaux, modifiés, disparus)">⟳ Box</button></td></tr>
      ${linked?`<tr class="ss-detail"><td colspan="9">${linked.error?`<p class="ss-bad">${escapeHtml(linked.error)}</p>${linked.needRoot?`<button class="btn light" data-ss-pickbox="${escapeHtml(op.contract)}">Choisir le dossier « 1 BEE Contrats »</button>`:''}`:`<p><b>Depuis le dernier passage du script :</b> ${linked.added.length} nouveau(x), ${linked.changed.length} modifié(s), ${linked.gone.length} disparu(s).${linked.added.length||linked.changed.length||linked.gone.length?` Relancez <code>node extracterre-import.mjs --operation ${escapeHtml(op.contract)}</code> pour les traiter.`:''}</p>${[...linked.added.map(x=>['nouveau',x]),...linked.changed.map(x=>['modifié',x]),...linked.gone.map(x=>['disparu',x])].slice(0,40).map(([k,x])=>`<div class="ss-line"><span class="ss-chip ${k==='disparu'?'bad':'warn'}">${k}</span> ${escapeHtml(x.relPath)}</div>`).join('')}`}</td></tr>`:''}
      ${open?`<tr class="ss-detail"><td colspan="9">${ssRenderOpDetail(op)}</td></tr>`:''}`; }).join('')}</tbody></table>`;
}
function ssRenderOpDetail(op){
  const alertHtml=(op.alerts||[]).map(a=>`<p class="ss-reason">⚠ ${escapeHtml(a)}</p>`).join('');
  const fams=[...new Set(op.files.map(f=>f.family||'autre'))];
  return alertHtml+(fams.map(fam=>{
    const files=op.files.filter(f=>(f.family||'autre')===fam&&f.status!=='ignoré'||((f.family||'autre')===fam&&f.versionGroup&&!f.isCurrent));
    const groups=new Map(); for(const f of files){ const k=f.versionGroup||f.relPath; if(!groups.has(k)) groups.set(k,[]); groups.get(k).push(f); }
    return `<h4>${escapeHtml(SS_FAMILY_LABEL[fam]||fam)}</h4>${[...groups.values()].map(g=>{ g.sort((a,b)=>(a.missing-b.missing)||((a.versionRank||9)-(b.versionRank||9))); const [cur,...hist]=g;
      const line=(f,h)=>`<div class="ss-line ${h?'ss-hist':''}">${ssStatusChip(f)} <span class="ss-name">${escapeHtml(f.name)}</span> <small>${escapeHtml(f.relDir||'')}${f.versionLabel?` · ${escapeHtml(f.versionLabel)}`:''}${f.docType?` · ${escapeHtml(f.docType)}`:''}${f.completeness?` · ${f.completeness.found}/${f.completeness.expected} champs attendus`:''}</small>${f.reason?`<small class="ss-reason">${escapeHtml(f.reason)}</small>`:''}</div>`;
      return line(cur,false)+(hist.length?`<details class="ss-history"><summary>${hist.length} version(s) antérieure(s) ou disparue(s)</summary>${hist.map(f=>line(f,true)).join('')}</details>`:''); }).join('')}`;
  }).join('')||'<p class="ss-empty">Aucun document retenu.</p>');
}
function ssReviewAll(){ return Object.values(ss.registry?.files||{}).filter(f=>!f.missing&&(f.status==='à vérifier'||f.status==='erreur')); }
const ssRemoved=f=>!!ss.decisions?.files?.[`${f.contract}|${f.relPath}`]?.ignore;
// v2.33.0 — un document retiré quitte la liste tout de suite (il ne sera plus lu) ; « Afficher les retirés » permet d'annuler.
function ssReviewItems(){ return ssReviewAll().filter(f=>ss.showRemoved||!ssRemoved(f)); }
function ssRenderReview(){
  const items=ssReviewItems(); const cats=[...new Set(items.map(f=>ssReasonCategory(f.reason)))].sort();
  const shown=items.filter(f=>!ss.filter||ssReasonCategory(f.reason)===ss.filter);
  const famOpts=Object.entries(DOCUMENT_FAMILIES).filter(([k])=>k!=='annex').map(([k,v])=>`<option value="${k}">${escapeHtml(v.label)}</option>`).join('');
  const nRemoved=ssReviewAll().filter(ssRemoved).length;
  return `<div class="ss-filter"><label>Motif <select data-ss-filter><option value="">Tous (${items.length})</option>${cats.map(c=>`<option ${c===ss.filter?'selected':''}>${escapeHtml(c)}</option>`).join('')}</select></label>${nRemoved?`<label class="chk"><input type="checkbox" data-ss-showremoved${ss.showRemoved?' checked':''}> Afficher les retirés (${nRemoved})</label>`:''}<span>Les choix sont enregistrés dans <code>decisions.json</code> du dossier de travail ; le script les applique au prochain passage.</span></div>
    ${shown.length?shown.map(f=>{ const key=`${f.contract}|${f.relPath}`, dec=ss.decisions.files[key]||{};
      return `<div class="ss-review${dec.reprocess?' rereading':''}" data-ss-key="${escapeHtml(key)}"><div class="ss-review-main">${dec.reprocess?'<small class="ss-rereading">⟳ Relecture demandée : le document quittera la liste s’il est lu correctement</small>':''}${ssStatusChip(f)} <b>${escapeHtml(f.contract)}</b> · <span class="ss-name">${escapeHtml(f.name)}</span><small>${escapeHtml(f.relDir||'')} · ${escapeHtml(f.docType||f.importType||'type inconnu')}${f.versionLabel?` · ${escapeHtml(f.versionLabel)}`:''}</small><small class="ss-reason">${escapeHtml(f.reason||ssReasonCategory(f.reason))}</small>
        ${Object.keys(dec).length>1?`<small class="ss-decided">Choix enregistré : ${escapeHtml([dec.family?`type ${DOCUMENT_FAMILIES[dec.family]?.short||dec.family}`:'',dec.accept?'validé tel quel':'',dec.current?'version choisie':'',dec.ignore?'ignoré':'',dec.reprocess?'à relire':''].filter(Boolean).join(', '))}</small>`:''}</div>
        <div class="ss-review-actions"><select data-ss-family><option value="">Corriger le type…</option>${famOpts}</select>
          <button class="btn light" data-ss-act="accept" title="Garder le type et le résultat : le document est chargé dans l’opération">Valider tel quel</button>
          ${f.versionCount>1?'<button class="btn light" data-ss-act="current" title="Cette version devient la version courante">Choisir cette version</button>':''}
          <button class="btn light" data-ss-act="reprocess" title="Relire ce document maintenant : s’il est lu correctement, il quitte la liste">Relancer</button>
          ${f.status==='à vérifier'&&f.resultFile?'<button class="btn light" data-ss-act="ai" title="Valider, charger dans l’opération et ouvrir les propositions de l’IA locale (✓ / ✕)">🤖 IA</button>':''}
          <button class="btn light" data-ss-act="ignore" title="Retirer de la liste : ce document ne sera plus lu">${dec.ignore?'Retiré':'Retirer'}</button><button class="btn light" data-ss-act="clear" title="Annuler le choix">↺</button></div></div>`; }).join(''):'<p class="ss-empty">Rien à vérifier.</p>'}`;
}
function renderSourcesView(){
  const dlg=$('#sourcesDialog'); if(!dlg) return;
  const body=dlg.querySelector('[data-ss-body]'), info=dlg.querySelector('[data-ss-info]');
  dlg.querySelectorAll('[data-ss-tab]').forEach(b=>b.classList.toggle('active',b.dataset.ssTab===ss.tab));
  const nReview=ss.registry?ssReviewItems().length:0; const tabReview=dlg.querySelector('[data-ss-tab="review"]'); if(tabReview) tabReview.textContent=`À vérifier${nReview?` (${nReview})`:''}`;
  if(!ss.registry&&ss.pendingDir){ info.textContent=''; body.innerHTML=`<div class="ss-start"><p>Chrome redemande l’accès au dossier de travail <b>${escapeHtml(ss.pendingDir.name)}</b> après chaque rechargement de la page.</p><button class="btn primary" data-ss-grant>Autoriser l’accès à « ${escapeHtml(ss.pendingDir.name)} »</button> <button class="btn light" data-ss-pick>Choisir un autre dossier</button></div>`; return; }
  if(!ss.registry){ info.textContent=''; body.innerHTML=`<div class="ss-start"><p>Choisissez le <b>dossier de travail</b> du script d’import (par défaut <code>ExtracTerre-import</code> dans votre dossier personnel). ExtracTerre y lit le registre et les résultats ; vos dossiers Box ne sont jamais modifiés.</p>${ssSupported()?'<button class="btn primary" data-ss-pick>Choisir le dossier de travail</button>':'<p class="ss-bad">Ce navigateur ne permet pas d’ouvrir un dossier local : utilisez Chrome ou Edge.</p>'}</div>`; return; }
  const ops=ssOperations(ss.registry);
  info.textContent=`${ss.dir?.name||''} · registre du ${ss.registry.updatedAt?new Date(ss.registry.updatedAt).toLocaleString('fr-FR'):'—'} · ${ops.length} opération(s)`;
  if(ss.tab==='new'){ ssRenderNew(body); return; }
  body.innerHTML=ss.tab==='review'?ssRenderReview():ssRenderOps();
}
async function openSourcesView(){
  let dlg=$('#sourcesDialog');
  if(!dlg){
    dlg=document.createElement('dialog'); dlg.id='sourcesDialog'; dlg.className='search-integrate-dialog sources-dialog';
    dlg.innerHTML=`<div class="search-integrate-shell"><div class="search-integrate-head"><div><span class="ux-eyebrow">Import massif</span><h3>Suivi des sources</h3><p data-ss-info></p></div><div class="ss-head-actions"><button class="btn light" data-ss-pick title="Changer de dossier de travail">Dossier…</button><button class="btn light" data-ss-refresh>Actualiser</button><button class="btn primary" data-ss-loadall title="Charger les résultats d’analyse des contrats de la dernière liste lancée">Charger ma liste</button><button class="icon-btn" type="button" data-ss-close aria-label="Fermer">×</button></div></div>
      <div class="ss-tabs"><button class="ss-tab" data-ss-tab="new">📋 Nouvelle analyse</button><button class="ss-tab" data-ss-tab="ops">Opérations</button><button class="ss-tab" data-ss-tab="review">À vérifier</button></div><div class="ss-body" data-ss-body></div><div class="ss-status" data-ss-status></div></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('click',e=>ssClick(e).catch(err=>toast(err?.message||String(err),'error')));
    dlg.addEventListener('change',e=>ssChange(e).catch(err=>toast(err?.message||String(err),'error')));
  }
  if(!dlg.open) dlg.showModal();
  if(!ss.registry){ const saved=await ssSavedWorkDir();
    if(saved){ let perm='prompt'; try{ perm=await saved.queryPermission({mode:'readwrite'}); }catch{}
      if(perm==='granted'){ try{ await ssLoadDir(false); }catch(err){ toast(err?.message||String(err),'warn'); } }
      else ss.pendingDir=saved; } }
  renderSourcesView();
}
function ssStatus(t){ const el=$('#sourcesDialog [data-ss-status]'); if(el) el.textContent=t||''; }
async function ssClick(e){
  const t=e.target.closest('button'); if(!t||ss.busy) return;
  if(t.matches('[data-ss-close]')){ $('#sourcesDialog').close(); return; }
  if(t.matches('[data-ss-grant]')){ const dir=ss.pendingDir; let ok=false; try{ ok=await dir.requestPermission({mode:'readwrite'})==='granted'; }catch{}
    if(!ok){ toast('Accès refusé : choisissez le dossier de travail.','warn'); return; }
    ss.pendingDir=null; await ssLoadDir(false); renderSourcesView(); return; }
  if(t.matches('[data-ss-pick]')){ ss.pendingDir=null; await ssLoadDir(true); renderSourcesView(); return; }
  if(t.matches('[data-ss-refresh]')){ await ssLoadDir(false); renderSourcesView(); toast('Registre relu.','success'); return; }
  if(t.dataset.ssTab){ ss.tab=t.dataset.ssTab; renderSourcesView(); return; }
  if(t.dataset.ssLaunch){ await ssLaunch(t.dataset.ssLaunch); return; }
  if(t.dataset.ssUnblock){ t.disabled=true; await ssUnblockRequest(ss.dir,t.dataset.ssUnblock); toast('Déblocage demandé : le service arrête l’analyse figée, relance Box Drive (environ 1 min), puis reprend où elle en était.','info'); ssWatchRequest(); return; }
  if(t.dataset.ssQstop){ await ssStopRequest(ss.dir,t.dataset.ssQstop); toast('Arrêt demandé : le document en cours se termine, puis l’analyse s’arrête.','info'); ssRenderQueue(); return; }
  if(t.dataset.ssQkill){ await ssStopRequest(ss.dir,t.dataset.ssQkill,{immediat:true}); toast('Arrêt immédiat demandé.','info'); ssRenderQueue(); return; }
  if(t.dataset.ssQdel){ await ssDeleteRequest(ss.dir,t.dataset.ssQdel); if(ssCurrentRequest()===t.dataset.ssQdel) ssForgetRequest(); ssRenderQueue(); return; }
  if(t.matches('[data-ss-qclear]')){ for(const r of (await ssListRequests(ss.dir)).filter(r=>ssRequestDone(r.status))){ await ssDeleteRequest(ss.dir,r.id); if(ssCurrentRequest()===r.id) ssForgetRequest(); } toast('Historique des analyses vidé.','success'); ssRenderQueue(); const b=$('#sourcesDialog [data-ss-progress]'); if(b&&!ssCurrentRequest()) b.innerHTML=''; return; }
  if(t.dataset.ssOpen){ ss.open=ss.open===t.dataset.ssOpen?null:t.dataset.ssOpen; renderSourcesView(); return; }
  if(t.dataset.ssGo){ $('#sourcesDialog').close(); activateProject(t.dataset.ssGo); return; }
  if(t.dataset.ssLoad){ await ssRun(()=>loadImportOperations([t.dataset.ssLoad])); return; }
  if(t.matches('[data-ss-loadall]')){ const list=ssWorkList(); if(!list.length){ toast('Aucune liste lancée : collez d’abord votre liste de contrats dans « Nouvelle analyse ».','warn'); return; }
    const reg=new Set(ssOperations(ss.registry).map(o=>o.contract)), all=list.filter(c=>reg.has(c)), keep=all; await ssEnsureTiles(list);
    await ssRun(()=>loadImportOperations(keep)); if(all.length>keep.length) toast(`${all.length-keep.length} opération(s) déchargée(s) non rechargée(s) : utilisez « Charger » sur leur ligne pour les remettre.`,'info'); return; }
  if(t.dataset.ssLinked){ await ssRun(()=>ssLinkedCheck(t.dataset.ssLinked)); return; }
  if(t.dataset.ssPickbox){ const c=t.dataset.ssPickbox; await boxPickRoot(); await ssRun(()=>ssLinkedCheck(c)); return; }
  const act=t.dataset.ssAct; const row=t.closest('[data-ss-key]'); if(!act||!row) return;
  const key=row.dataset.ssKey;
  if(act==='clear'){ delete ss.decisions.files[key]; await ssWriteDecisions(ss.dir,ss.decisions); }
  else if(act==='accept') await ssDecide(key,{accept:true,ignore:null});
  else if(act==='current') await ssDecide(key,{current:true});
  else if(act==='reprocess'){ await ssDecide(key,{reprocess:true,ignore:null}); await ssRequestReread(key.slice(0,key.indexOf('|'))); }
  else if(act==='ignore'){ await ssDecide(key,{ignore:true,accept:null,reprocess:null}); toast('Document retiré de la liste : il ne sera plus lu.','success'); }
  else if(act==='ai'){ await ssDecide(key,{accept:true}); const contract=key.slice(0,key.indexOf('|')); await ssRun(()=>loadImportOperations([contract])); await ssOpenAiProposals(key); return; }
  renderSourcesView();
}
// v2.33.0 — relecture d'un document « À vérifier » : petite demande pour son seul contrat (une par contrat en attente), suivie ici ;
// à la fin, le registre est relu : un document bien lu n'est plus « à vérifier » et quitte la liste.
async function ssRequestReread(contract){
  ss.rereads=ss.rereads||new Map();
  const prev=ss.rereads.get(contract); if(prev&&!(await ssReadStatus(ss.dir,prev))){ toast('Relecture déjà demandée pour ce contrat : ce document est ajouté.','info'); return; }
  const id=await ssWriteRequest(ss.dir,[contract],'traitement',{ocr:true,cctpLots:ssCctpLots()});
  ss.rereads.set(contract,id); toast(`Relecture du contrat ${contract} demandée : le document quittera la liste s’il est lu correctement.`,'success');
  ssWatchRereads();
}
let ssRereadPoll=null;
async function ssWatchRereads(){
  clearTimeout(ssRereadPoll); if(!ss.rereads?.size||!ss.dir) return;
  let finished=false;
  for(const [contract,id] of [...ss.rereads]){ const st=await ssReadStatus(ss.dir,id).catch(()=>null);
    if(st&&ssRequestDone(st)){ ss.rereads.delete(contract); finished=true;
      if(st.etat==='terminé') await ssAutoLoad(ss.dir,{id,status:st,mode:'traitement'},{all:true}); } }
  if(finished){ ss.registry=await ssReadRegistry(ss.dir); ss.decisions=await ssReadDecisions(ss.dir); if($('#sourcesDialog')?.open) renderSourcesView(); }
  if(ss.rereads.size) ssRereadPoll=setTimeout(ssWatchRereads,4000);
}
async function ssChange(e){
  if(e.target.matches('[data-ss-showremoved]')){ ss.showRemoved=e.target.checked; renderSourcesView(); return; }
  if(e.target.matches('[data-ss-filter]')){ ss.filter=e.target.value; renderSourcesView(); return; }
  if(e.target.matches('[data-ss-family]')&&e.target.value){ const key=e.target.closest('[data-ss-key]').dataset.ssKey; await ssDecide(key,{family:e.target.value,reprocess:true}); toast(`Type enregistré : ${DOCUMENT_FAMILIES[e.target.value]?.label}. Relancez le script pour relire ce document.`,'success'); renderSourcesView(); }
}
async function ssRun(fn){ ss.busy=true; $('#sourcesDialog')?.classList.add('busy'); try{ await fn(); } finally { ss.busy=false; $('#sourcesDialog')?.classList.remove('busy'); ssStatus(''); renderSourcesView(); } }
async function ssLinkedCheck(contract){
  const op=(ss.registry.operations||{})[contract]||ssOperations(ss.registry).find(o=>o.contract===contract);
  try{
    if(!boxSupported()) throw new Error('Ce navigateur ne permet pas de lier un dossier : utilisez Chrome ou Edge.');
    let root=await boxSavedRoot(); if(!root) root=await boxPickRoot();
    if(!await boxEnsureAccess(root)) throw new Error('Accès au dossier Box refusé.');
    let h; try{ h=root; for(const part of String(op.folder).split('/').filter(Boolean)) h=await h.getDirectoryHandle(part); }catch{ ss.linked[contract]={error:`Dossier « ${op.folder} » introuvable dans « ${root.name} ». Choisissez le dossier racine des contrats (1 BEE Contrats).`,needRoot:true}; return; }
    ssStatus(`Comparaison avec Box — ${op.folder}…`);
    ss.linked[contract]=await ssCompareLinked(h,ss.registry,contract);
  }catch(err){ ss.linked[contract]={error:err?.message||String(err)}; }
}
// Crée ou met à jour une opération par contrat : documents traités (et validés) du registre ; les documents ajoutés à la main,
// les saisies et collages restent intacts et gardent leur priorité.
// v2.32.0 — une seule tuile par contrat : retrouvée par importContract, sinon par son numéro (liste, Salesforce).
function ssProjectFor(contract){ const k=contractKey(contract);
  return state.projects.find(p=>p.importContract&&contractKey(p.importContract)===k)||state.projects.find(p=>contractKey(projectIdentity(p).contract)===k)||null; }
// Liste de travail : les contrats collés au lancement. Seuls eux ont une tuile ; « Charger ma liste » ne charge qu'eux.
const SS_LIST_KEY='extracterre.import.list';
function ssWorkList(){ try{ return JSON.parse(localStorage.getItem(SS_LIST_KEY)||'null')?.contracts||[]; }catch{ return []; } }
function ssSetWorkList(contracts){ try{ localStorage.setItem(SS_LIST_KEY,JSON.stringify({contracts,at:new Date().toISOString()})); }catch{} }
// Étape 1 : une tuile par contrat de la liste, tout de suite (vide tant que Salesforce et les documents ne l'ont pas remplie).
async function ssEnsureTiles(contracts,owners={}){
  const off=importUnloaded(); let created=0, named=0;
  for(const c of contracts){ off.delete(c); let p=ssProjectFor(c);
    if(!p){ p=createProject(state.projects.length+1); p.customTitle=c; p.expanded=false; state.projects.push(p); created++; }
    if(!p.importContract) p.importContract=c; if(!p.contractNumber) p.contractNumber=c;
    // v2.33.0 — maître d'ouvrage collé avec la liste : il fait foi pour le regroupement des tuiles.
    const o=owners?.[c]; if(o&&p.ownerName!==o){ p.ownerName=o; named++; } }
  setImportUnloaded(off);
  if(created||named){ renderAll(); await checkpointWorkspace('liste de contrats',true); }
  return created;
}
async function loadImportOperations(contracts,{quiet=false}={}){
  { const off=importUnloaded(); let n=off.size; contracts.forEach(c=>off.delete(c)); if(off.size!==n) setImportUnloaded(off); }
  const reg=ss.registry; let created=0,updated=0,added=0,removed=0,kept=0,failed=0;
  for(let i=0;i<contracts.length;i++){
    const contract=contracts[i]; const op=(reg.operations||{})[contract]||{contract,folder:''};
    ssStatus(`Chargement ${i+1}/${contracts.length} — ${contract} ${op.folder||''}`); await yieldToBrowser();
    const files=ssLoadableFiles(reg,contract,ss.decisions.files);
    let p=ssProjectFor(contract); if(p&&!p.importContract) p.importContract=contract;
    if(p&&op.folder&&(!p.customTitle||contractKey(p.customTitle)===contractKey(contract))){ p.customTitle=op.folder; p.operationName=ssOperationName(op.folder); }
    if(!p){ if(!files.length) continue; p=createProject(state.projects.length+1); p.importContract=contract; p.importFolder=op.folder||''; p.customTitle=op.folder||contract; p.operationName=ssOperationName(op.folder||''); p.expanded=false; state.projects.push(p); created++; }
    else updated++;
    const want=new Map(files.map(f=>[`${f.contract}|${f.relPath}`,f]));
    const before=p.docs.length;
    p.docs=p.docs.filter(d=>!d.importKey||(want.has(d.importKey)&&want.get(d.importKey).sha256===d.importSha));
    removed+=before-p.docs.length;
    const fresh=[];
    for(const [key,f] of want){
      if(p.docs.some(d=>d.importKey===key)){ kept++; continue; }
      try{
        const r=await ssReadResult(ss.dir,f.resultFile);
        const d={...r.doc,id:`doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`,file:null,status:'ready',error:null,importKey:key,importSha:f.sha256};
        p.docs.push(d); fresh.push(d); added++;
      }catch(err){ failed++; console.warn('Résultat illisible',f.resultFile,err); }
    }
    p.importFolder=op.folder||p.importFolder; p.importSyncedAt=Date.now();
    rebuildProjectFromCheckpoints(p);
    if(persistenceReady) for(const d of fresh){ try{ const info=await saveDocumentCheckpoint(p.id,d); d.persistenceMode=info?.mode||null; }catch(err){ console.warn('Sauvegarde document',err); } }
    await checkpointWorkspace(`import ${contract}`,true);
    releaseProjectReads(p);
  }
  renderAll(); if(quiet) return {created,updated,added,failed};
  toast(`Import : ${created} opération(s) créée(s), ${updated} mise(s) à jour · ${added} document(s) ajouté(s), ${removed} retiré(s), ${kept} inchangé(s)${failed?` · ${failed} résultat(s) illisible(s)`:''}.`,failed?'warn':'success');
}
// v2.24.1 — « Nouvelle analyse » : liste de contrats collée depuis Excel → demande pour le service d'import, avancement, chargement.
const SS_REQ_KEY='extracterre.import.request';
let ssPoll=null;
function ssCurrentRequest(){ try{ return localStorage.getItem(SS_REQ_KEY)||''; }catch{ return ''; } }
function ssForgetRequest(){ try{ localStorage.setItem(SS_REQ_KEY,''); }catch{} }
function ssPasteInfo(){
  const ta=$('#sourcesDialog [data-ss-paste]'); const r=ssParseContractPaste(ta?.value||''); const el=$('#sourcesDialog [data-ss-paste-info]');
  const nOwners=new Set(Object.values(r.owners||{})).size;
  if(el) el.innerHTML=r.contracts.length?`<b>${r.contracts.length}</b> contrat(s) reconnu(s)${nOwners?` · <b>${nOwners}</b> maître(s) d’ouvrage (regroupement des tuiles)`:''}${r.invalid.length?` · <span class="ss-warn">${r.invalid.length} ligne(s) ignorée(s) : ${escapeHtml(r.invalid.slice(0,5).join(', '))}${r.invalid.length>5?'…':''}</span>`:''}`:'Collez la colonne des numéros de contrat (avec ou sans en-tête).';
  const arch=r.contracts.length?arByContracts(r.contracts):[];
  if(el&&arch.length){ el.insertAdjacentHTML('beforeend',`<div class="ss-arch"><b>${arch.length}</b> contrat(s) déjà analysé(s) et rangé(s) dans les archives de l’ordinateur : ${escapeHtml(arch.slice(0,8).map(e=>e.contract).join(', '))}${arch.length>8?'…':''}
      <label><input type="checkbox" data-ss-arskip${ss.arSkip!==false?' checked':''}> les rouvrir depuis les archives sans relancer leur analyse</label> <button type="button" class="btn light" data-ss-arreopen>Rouvrir maintenant</button></div>`);
    el.querySelector('[data-ss-arskip]').onchange=e=>{ ss.arSkip=e.target.checked; };
    el.querySelector('[data-ss-arreopen]').onclick=async e=>{ e.target.disabled=true; await reopenArchived(arch.map(x=>x.id)); ssPasteInfo(); }; }
  $$('#sourcesDialog [data-ss-launch]').forEach(b=>b.disabled=!r.contracts.length||(b.dataset.ssLaunch==='relecture'&&!ssRereadTabs().length));
  ssRereadMenuSync();
  return r;
}
function ssRenderNew(body){
  const keep=$('#sourcesDialog [data-ss-paste]')?.value||'';
  body.innerHTML=`<div class="ss-new"><p>Collez la colonne Excel des numéros de contrat. ExtracTerre dépose la demande dans le dossier de travail ; le <b>service d’import</b> de votre Mac lit les dossiers Box (lecture seule) et extrait les documents, puis les opérations se chargent ici automatiquement.</p>
    <div data-ss-service class="ss-service">Vérification du service…</div>
    <div class="ss-step"><b>1.</b> Liste des numéros de contrat</div>
    <textarea data-ss-paste rows="8" placeholder="00005361&#10;00004918&#10;…"></textarea><div class="ss-paste-info" data-ss-paste-info></div>
    <div class="ss-step"><b>2.</b> Export Salesforce « Opérations (détails) » <small>(facultatif, recommandé : ses données et ses bâtiments sont appliqués d’abord, aux seuls contrats de la liste)</small></div>
    <input type="file" data-ss-sfx accept=".xls,.xlsx,.csv">
    <div class="ss-step"><b>3.</b> Analyse des documents <small>(études thermiques et carbone ; lots de CCTP utiles aux Recherches : ${escapeHtml(ssCctpLots().slice(0,12).join(', '))}${ssCctpLots().length>12?'…':''})</small></div>
    <details class="ss-tabmenu ss-scope" data-ss-scopemenu><summary class="btn light" title="Par défaut tout est analysé ; cocher des onglets limite l’analyse à leurs documents (plus rapide)">Analyser seulement ▾ <b data-ss-scopecount></b></summary>
      <div class="ss-tabmenu-panel" role="group" aria-label="Onglets à analyser"><p>Analyser seulement les documents liés à (rien de coché = tout analyser) :</p>
        ${Object.entries(REREAD_TABS).map(([k,l])=>`<label class="chk"><input type="checkbox" data-ss-stab value="${k}"> <span>${escapeHtml(l)}<small>${escapeHtml(SS_RTAB_HINT[k]||'')}</small></span></label>`).join('')}
        <p class="muted"><small>Les autres documents ne sont pas lus ; une analyse complète ultérieure les lira. Le rapport final compte aussi les opérations ayant un RSEE au format XML.</small></p></div></details>
    <label class="chk ss-ocr"><input type="checkbox" data-ss-ocr checked> OCR des PDF scannés (plus lent : quelques secondes par page)</label>
    <label class="chk ss-ocr" title="À utiliser après une amélioration des lecteurs de documents : les résultats déjà extraits sont remplacés. Beaucoup plus long."><input type="checkbox" data-ss-reread> Relire tous les documents, même déjà analysés (après une mise à jour d’ExtracTerre ; beaucoup plus long)</label>
    <details class="ss-tabmenu" data-ss-tabmenu><summary class="btn light" title="Dossiers déjà analysés : relire seulement les documents utiles à certains onglets ; les autres gardent leur lecture">⟳ Relire par onglet ▾ <b data-ss-tabcount></b></summary>
      <div class="ss-tabmenu-panel" role="group" aria-label="Onglets dont relire les documents"><p>Relire seulement les documents liés à :</p>
        ${Object.entries(REREAD_TABS).map(([k,l])=>`<label class="chk"><input type="checkbox" data-ss-rtab value="${k}"> <span>${escapeHtml(l)}<small>${escapeHtml(SS_RTAB_HINT[k]||'')}</small></span></label>`).join('')}
        <button class="btn primary" type="button" data-ss-launch="relecture" disabled>▶ Relire ces documents</button></div></details>
    <div class="ss-new-actions"><button class="btn light" data-ss-launch="check-only" disabled title="Rapport de correspondance seulement : contrats trouvés, sans dossier, en double">Vérifier la correspondance</button><button class="btn primary" data-ss-launch="traitement" disabled>▶ Lancer l’analyse</button></div>
    <div data-ss-progress></div><div class="ss-queue" data-ss-queue></div></div>`;
  const ta=body.querySelector('[data-ss-paste]'); ta.value=ss.pendingPaste||keep; ss.pendingPaste=''; ta.addEventListener('input',ssPasteInfo); body.querySelectorAll('[data-ss-rtab],[data-ss-stab]').forEach(x=>x.addEventListener('change',ssPasteInfo)); ssPasteInfo();
  ssRefreshService(); ssWatchRequest(); ssRenderQueue();
}
// v2.28.0 — file des analyses : statut de chaque demande, arrêter / annuler / supprimer, vider l'historique.
// Lots de CCTP utiles : réunion des lots des grilles de Recherches (déduits des thèmes si la grille n'en précise pas).
// v3.0.6 — relecture par onglet : onglets cochés, lots des grilles de Recherches, aide sous chaque case.
const SS_RTAB_HINT={generic:'études thermiques, notices, contrats, programme, questionnaire financier',thermal:'RSET, RSEE, RT2012, RT Existant, études thermiques, DPE',carbon:'RSEE, RSENV, études carbone / ACV',envelope:'études thermiques et CCTP des lots d’enveloppe (isolation, façades, menuiseries…)',economics:'questionnaire financier, DPGF',searches:'CCTP des lots utiles aux grilles de Recherches'};
const ssRereadTabs=()=>$$('#sourcesDialog [data-ss-rtab]:checked').map(b=>b.value);
function ssSearchLots(){ try{ return [...new Set(loadGrids().flatMap(g=>gridCctpLots(g)))]; }catch{ return []; } }
const ssScopeTabs=()=>$$('#sourcesDialog [data-ss-stab]:checked').map(b=>b.value);
function ssRereadMenuSync(){ const n=ssRereadTabs().length, b=$('#sourcesDialog [data-ss-tabcount]'); if(b) b.textContent=n?`(${n})`:''; const sn=ssScopeTabs(), sb=$('#sourcesDialog [data-ss-scopecount]'); if(sb) sb.textContent=sn.length?`: ${sn.map(t=>REREAD_TABS[t]).join(', ')}`:''; }
function ssCctpLots(){ try{ return withEnvelopeLots([...new Set(loadGrids().flatMap(g=>gridCctpLots(g)))]); }catch{ return []; } }
async function ssRenderQueue(){
  const box=$('#sourcesDialog [data-ss-queue]'); if(!box||!ss.dir) return;
  let list=[]; try{ list=await ssListRequests(ss.dir); }catch{ box.innerHTML=''; return; }
  if(!list.length){ box.innerHTML=''; return; }
  const label=r=>{ const st=r.status; if(r.stopAsked&&!ssRequestDone(st)) return ['warn','arrêt demandé…']; if(!st) return ['muted','en attente']; return [{terminé:'ok',erreur:'bad',interrompu:'warn',annulé:'muted'}[st.etat]||'warn',st.etat==='en cours'?`en cours · ${st.operations?.fait??0}/${st.operations?.total??'?'}`:st.etat]; };
  const done=list.filter(r=>ssRequestDone(r.status));
  box.innerHTML=`<div class="ss-queue-head"><b>File des analyses</b>${done.length?`<button class="btn light" type="button" data-ss-qclear>Vider l’historique (${done.length})</button>`:''}</div>${list.slice(0,30).map(r=>{ const [cls,txt]=label(r), running=r.status?.etat==='en cours', waiting=!r.status||r.status.etat==='en attente';
    return `<div class="ss-qrow"><span class="ss-chip ${cls}">${escapeHtml(txt)}</span><span class="ss-qname">${escapeHtml(r.createdAt?new Date(r.createdAt).toLocaleString('fr-FR'):r.id)} · ${r.contracts} contrat(s)${r.mode==='check-only'?' · correspondance':''}${r.ocr?'':' · sans OCR'}${r.reread?' · relecture complète':''}${r.scopeTabs?.length?` · seulement : ${escapeHtml(r.scopeTabs.map(t=>REREAD_TABS[t]||t).join(', '))}`:''}${r.rereadTabs?.length?` · relecture : ${escapeHtml(r.rereadTabs.map(t=>REREAD_TABS[t]||t).join(', '))}`:''}</span>
      ${running&&!r.stopAsked?`<button class="btn light" type="button" data-ss-qstop="${escapeHtml(r.id)}" title="Termine le document en cours, enregistre, puis s’arrête">Arrêter</button>`:''}${running&&r.stopAsked?`<button class="btn light" type="button" data-ss-qkill="${escapeHtml(r.id)}">Arrêt immédiat</button>`:''}${waiting&&!r.stopAsked?`<button class="btn light" type="button" data-ss-qstop="${escapeHtml(r.id)}">Annuler</button>`:''}${ssRequestDone(r.status)?`<button class="icon-btn" type="button" data-ss-qdel="${escapeHtml(r.id)}" title="Supprimer de l’historique" aria-label="Supprimer">×</button>`:''}</div>`; }).join('')}`;
}
async function ssRefreshService(){
  const el=$('#sourcesDialog [data-ss-service]'); if(!el||!ss.dir) return;
  const st=await ssServiceState(ss.dir);
  el.className=`ss-service ${st.alive?'ok':'bad'}`;
  el.innerHTML=st.alive?`● Service d’import actif${st.info?.occupe?' — analyse en cours':''}`:'● Service d’import arrêté : les demandes attendront qu’il démarre. Pour l’installer (une fois), dans Terminal : <code>cd ~/Documents/GitHub/extracterre/tools/import &amp;&amp; ~/.local/node/bin/node installer-service.mjs</code>';
}
// v2.32.1 — choix à plusieurs boutons (remplace confirm() quand « Annuler » serait ambigu). Renvoie la valeur du bouton, ou null (Échap).
function ssChoice(title,text,buttons,note=''){
  return new Promise(resolve=>{
    const dlg=document.createElement('dialog'); dlg.className='search-integrate-dialog ss-choice';
    dlg.innerHTML=`<div class="search-integrate-shell"><div class="search-integrate-head"><div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p>${note?`<p class="muted"><small>${escapeHtml(note)}</small></p>`:''}</div></div>
      <div class="ss-choice-actions">${buttons.map(([v,label,cls])=>`<button class="btn ${cls||'light'}" type="button" data-choice="${escapeHtml(v)}">${escapeHtml(label)}</button>`).join('')}</div></div>`;
    let done=false; const finish=v=>{ if(done) return; done=true; dlg.close(); dlg.remove(); resolve(v); };
    dlg.addEventListener('click',e=>{ const b=e.target.closest('[data-choice]'); if(b) finish(b.dataset.choice); });
    dlg.addEventListener('cancel',e=>{ e.preventDefault(); finish(null); });
    document.body.appendChild(dlg); dlg.showModal(); dlg.querySelector('[data-choice]')?.focus();
  });
}
async function ssLaunch(mode){
  // v3.0.6 — « Relire par onglet » : traitement normal, mais seuls les documents liés aux onglets cochés sont relus.
  const relecture=mode==='relecture'; if(relecture){ if(!ssRereadTabs().length) return; mode='traitement'; }
  const r=ssPasteInfo(); if(!r.contracts.length) return;
  // v3.7.1 — contrats déjà analysés et archivés sur l'ordinateur : rouverts depuis l'archive ; en traitement normal (case cochée),
  // leur analyse n'est pas relancée. Une relecture par onglet les relance quand même (demande explicite).
  const arch=arByContracts(r.contracts); let skip=new Set();
  if(arch.length){ const n=await reopenArchived(arch.map(e=>e.id)); if(n) toast(`${n} opération(s) déjà analysée(s) rouverte(s) depuis les archives de l’ordinateur.`,'success');
    if(mode==='traitement'&&!relecture&&ss.arSkip!==false){ const back=new Set(state.projects.filter(p=>p.archive&&arch.some(e=>e.id===p.archive.key)).map(p=>contractKey(projectIdentity(p).contract||p.importContract)));
      skip=new Set(arch.map(e=>contractKey(e.contract||e.importContract)).filter(k=>back.has(k))); } }
  const toAnalyse=r.contracts.filter(c=>!skip.has(contractKey(c)));
  if(!toAnalyse.length){ toast('Tous les contrats de la liste étaient déjà analysés : rouverts depuis les archives, aucune analyse relancée.','success'); ssPasteInfo(); return; }
  // Une demande à la fois : un double clic ne lance pas deux analyses.
  const cur=ssCurrentRequest(); if(cur){ const st=await ssReadStatus(ss.dir,cur); if(!ssRequestDone(st)&&(st||(await ssListRequests(ss.dir).catch(()=>[])).some(r=>r.id===cur))){ toast('Une analyse est déjà en cours : attendez la fin, ou arrêtez-la dans « File des analyses ».','warn'); return; } }
  $$('#sourcesDialog [data-ss-launch]').forEach(b=>b.disabled=true);
  if(mode==='traitement'){
    const keys=new Set(r.contracts.map(contractKey)), others=state.projects.filter(p=>!keys.has(contractKey(projectIdentity(p).contract||p.importContract)));
    // v2.32.1 — tuiles déjà présentes hors liste : les garder (ajout), ne garder que la nouvelle liste, ou annuler.
    let keepOthers=true;
    if(others.length){
      const choice=await ssChoice('Tuiles déjà présentes',`${others.length} opération(s) affichée(s) ne font pas partie de cette liste de ${r.contracts.length} contrat(s).`,
        [['keep','Garder les tuiles existantes et ajouter la liste','primary'],['replace','Ne garder que la nouvelle liste','light'],['cancel','Annuler le lancement','light']],
        'Le registre et les résultats sont toujours conservés : une tuile retirée peut être rechargée.');
      if(choice!=='keep'&&choice!=='replace'){ ssPasteInfo(); return; }
      keepOthers=choice==='keep';
      if(!keepOthers){ const off=importUnloaded(); for(const p of others){ if(p.importContract) off.add(p.importContract); await removeProject(p); } setImportUnloaded(off); }
    }
    ssSetWorkList(keepOthers?[...new Set([...ssWorkList(),...r.contracts])]:r.contracts);
    const n=await ssEnsureTiles(r.contracts,r.owners); if(n) toast(`${n} tuile(s) créée(s) pour la liste.`,'success');
  }
  // Étape 2 : export Salesforce appliqué d'abord (contrats de la liste seulement ; opérations créées pour eux si absentes).
  const sfFile=$('#sourcesDialog [data-ss-sfx]')?.files?.[0];
  if(sfFile&&mode==='traitement'){ try{ const box=$('#sourcesDialog [data-ss-progress]'); if(box) box.innerHTML='<p class="ss-wait">Export Salesforce : application aux contrats de la liste…</p>';
      const res=await sfxImport(sfFile,{onlyContracts:new Set(r.contracts.map(c=>contractKey(c))),createMissing:true});
      toast(`Salesforce : ${res.updated} opération(s) mises à jour${res.created?`, ${res.created} créée(s)`:''} · ${res.values.toLocaleString('fr-FR')} valeur(s).`,'success'); }
    catch(err){ toast(`Export Salesforce non appliqué : ${err?.message||err}`,'error'); } }
  const tabs=relecture?ssRereadTabs():[];
  const id=await ssWriteRequest(ss.dir,toAnalyse,mode,{ocr:!!$('#sourcesDialog [data-ss-ocr]')?.checked,cctpLots:ssCctpLots(),reread:!!$('#sourcesDialog [data-ss-reread]')?.checked&&!relecture,rereadTabs:tabs,searchLots:ssSearchLots(),envelopeLots:[...CCTP_ENVELOPE_LOTS],scopeTabs:relecture?[]:ssScopeTabs()});
  if(relecture) $('#sourcesDialog [data-ss-tabmenu]')?.removeAttribute('open');
  try{ localStorage.setItem(SS_REQ_KEY,id); }catch{}
  toast(`Demande envoyée : ${toAnalyse.length} contrat(s)${skip.size?` (${skip.size} déjà analysé(s), rouvert(s) depuis les archives)`:''}.`,'success'); ssWatchRequest();
}
// v2.31.0 — suivi visuel : étapes, barre globale (avance aussi document par document), temps écoulé / restant, une case par contrat.
function ssProgressHtml(id,st){
  const m=ssProgressModel(st);
  const stepIdx=SS_STEPS.findIndex(x=>x[0]===m.step);
  const bad=st?.etat==='erreur', stopped=['interrompu','annulé'].includes(st?.etat);
  const steps=`<ol class="ss-steps">${SS_STEPS.map(([k,label],i)=>`<li class="${i<stepIdx||(m.done&&st?.etat==='terminé')?'done':i===stepIdx?(bad?'bad':stopped?'warn':'now'):''}"><i>${i<stepIdx||(m.done&&st?.etat==='terminé')?'✓':i+1}</i><span>${escapeHtml(k==='fin'&&m.done?({terminé:'Terminé',erreur:'Erreur',interrompu:'Interrompu',annulé:'Annulé'}[st.etat]||label):label)}</span></li>`).join('')}</ol>`;
  if(!st) return `<div class="ss-progress">${steps}<p class="ss-wait">Demande ${escapeHtml(id)} déposée : en attente du service d’import…</p></div>`;
  if(st.etat==='en attente') return `<div class="ss-progress">${steps}<p class="ss-wait">${st.reprise?'Analyse coupée (redémarrage du service) : elle reprend où elle s’était arrêtée…':'En attente du service d’import…'}</p></div>`;
  const c=st.correspondance, t=st.totaux;
  const list=(label,xs)=>xs?.length?`<div><b>${label} (${xs.length})</b> : ${escapeHtml(xs.slice(0,30).join(', '))}${xs.length>30?'…':''}</div>`:'';
  const pctTxt=`${String(m.pct).replace('.',',')} %`;
  const times=[Number.isFinite(m.elapsed)?`⏱ ${m.done?'durée':'écoulé'} : ${ssDuration(m.elapsed)}`:'',Number.isFinite(m.eta)?`⏳ reste environ ${ssDuration(m.eta)}`:'',Number.isFinite(m.eta)?`fin vers ${new Date(Date.now()+m.eta).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}`:''].filter(Boolean).join(' · ');
  const legend=Object.entries(m.counts).map(([k,n])=>`<span class="ss-leg"><i class="ss-tile ${k}"></i>${escapeHtml(SS_TILE_LABEL[k]||k)} : <b>${n}</b></span>`).join('');
  const tiles=m.tiles.length?`<div class="ss-tiles" aria-label="État de chaque contrat">${m.tiles.map(x=>`<i class="ss-tile ${x.state}" title="${escapeHtml(x.title)}"></i>`).join('')}</div><div class="ss-legend">${legend}</div>`:'';
  return `<div class="ss-progress ${bad?'is-bad':stopped?'is-warn':m.done?'is-done':'is-run'}">${steps}
    <div class="ss-progress-head"><b>${m.total?`${m.fait} / ${m.total} ${m.unit}`:escapeHtml(m.current||st.etape||'')}</b><span class="ss-pct">${m.total||m.done?pctTxt:''}</span></div>
    <div class="ss-bar"><i style="width:${m.done&&st.etat==='terminé'?100:m.pct}%"></i></div>
    ${times?`<small class="ss-times">${times}</small>`:''}
    ${m.current&&!m.done&&m.total?`<div class="ss-current"><span class="ss-dot"></span><b>${escapeHtml(m.current)}</b>${m.docs?`<div class="ss-subbar"><i style="width:${Math.round(100*m.docs.fait/m.docs.total)}%"></i></div><small>document ${m.docs.fait} / ${m.docs.total}${m.docs.courant?` : ${escapeHtml(m.docs.courant)}`:''}</small>`:''}</div>`:''}
    ${m.scan&&m.scan.fait<m.scan.total?`<small class="ss-times">📂 Lecture de Box en parallèle : ${m.scan.fait} / ${m.scan.total} dossier(s)${m.scan.differes?` · <b>${m.scan.differes}</b> lent(s) relégué(s) en fin de parcours`:''}</small>`:m.scan?.differes?`<small class="ss-times">📂 Dossiers Box lents : ${m.scan.differes} — nouvel essai ${escapeHtml(m.scan.courant==='relance de Box Drive'?'après relance de Box Drive…':'en cours…')}</small>`:''}
    ${m.deblocage?`<p class="ss-wait">🔧 Déblocage : ${escapeHtml(m.deblocage)}</p>`:''}
    ${m.deblocages&&!m.deblocage?`<small class="ss-times">🔧 ${m.deblocages} déblocage(s)${m.dernierDeblocage?` · dernier ${escapeHtml(new Date(m.dernierDeblocage.at).toLocaleString('fr-FR',{weekday:'short',hour:'2-digit',minute:'2-digit'}))} (${escapeHtml(m.dernierDeblocage.cause||'')})`:''}</small>`:''}
    ${m.idleMs!=null&&st.etat==='en cours'?(()=>{ const lv=m.idleMs<2*60000?'ok':m.idleMs<10*60000?'warn':'bad', t=m.idleMs<60000?'à l’instant':`il y a ${ssDuration(m.idleMs)}`;
      return `<p class="ss-health ${lv}"><span class="ss-hdot"></span><b>${lv==='ok'?'L’analyse avance':lv==='warn'?'L’analyse ralentit':'L’analyse semble bloquée'}</b> · dernière activité ${t}${m.opMs!=null&&m.current?` · opération en cours depuis ${escapeHtml(ssDuration(m.opMs)||'moins d’1 min')}`:''}${lv==='bad'?' · déblocage automatique à 30 min, ou bouton ci-dessous':''}</p>`; })():''}
    ${m.stale?'<p class="ss-bad">Aucune nouvelle de l’analyse depuis plus de 10 minutes : Box Drive est probablement figé. Le service débloque seul après 30 min ; vous pouvez le faire tout de suite.</p>':''}
    ${!m.done&&st.etat==='en cours'&&!m.deblocage?`<div class="ss-unblock"><button class="btn ${m.stale?'primary':'light'}" type="button" data-ss-unblock="${escapeHtml(id)}" title="Arrête l’analyse figée, relance Box Drive, puis reprend où elle en était (opérations faites sautées)">🔧 Débloquer</button><small>Box figé ? Arrête l’analyse, relance Box Drive et reprend où elle en était. Rien n’est perdu.</small></div>`:''}
    ${st.erreur?`<p class="ss-bad">${escapeHtml(st.erreur)}</p>`:''}
    ${tiles}
    ${t?`<div class="ss-counters"><span>Fichiers <b>${t.files}</b></span><span>Extraits <b>${t.extracted}</b></span><span>Réutilisés <b>${t.reused}</b></span><span class="${t.review?'warn':''}">À vérifier <b>${t.review}</b></span><span class="${t.errors?'bad':''}">Erreurs <b>${t.errors}</b></span>${t.opsSkipped?`<span>Inchangées <b>${t.opsSkipped}</b></span>`:''}</div>`:''}
    ${c?`<details class="ss-corr"><summary>Correspondance : <b>${c.trouves}</b>${c.demandes!=null?` / ${c.demandes}`:''} contrat(s) trouvé(s) dans Box</summary>${list('Sans dossier',c.sansDossier)}${list('Plusieurs dossiers (à vérifier, non traités)',c.plusieursDossiers)}${list('Seulement un dossier « Annulé »',c.annules)}${list('Sans sous-dossier CCTP / thermique / carbone',c.sansSousDossier)}</details>`:''}</div>`;
}
async function ssWatchRequest(){
  clearTimeout(ssPoll); const id=ssCurrentRequest(); const box=$('#sourcesDialog [data-ss-progress]');
  if(!id||!box||!ss.dir||!$('#sourcesDialog')?.open) return;
  const st=await ssReadStatus(ss.dir,id);
  if(!st&&!(await ssListRequests(ss.dir).catch(()=>[])).some(r=>r.id===id)){ ssForgetRequest(); box.innerHTML=''; ssRenderQueue(); return; }
  box.innerHTML=ssProgressHtml(id,st); ssRefreshService(); ssRenderQueue(); ssTrackerTick();
  if(st&&['terminé','erreur','interrompu','annulé'].includes(st.etat)){
    ssForgetRequest();
    if(st.etat==='terminé'&&Array.isArray(st.contrats)&&st.contrats.length){
      await ssRun(()=>ssAutoLoad(ss.dir,{id,status:st,mode:'traitement'},{all:true}));
      if(ss.tab!=='review') ss.tab='new'; renderSourcesView();
      const b=$('#sourcesDialog [data-ss-progress]'); if(b) b.innerHTML=ssProgressHtml(id,st)+'<p class="ss-ok">Opérations chargées dans ExtracTerre.</p>';
    }
    return;
  }
  ssPoll=setTimeout(ssWatchRequest,3000);
}

// v2.32.0 — chargement au fil de l'eau : dès qu'une opération est analysée, ses résultats remplissent sa tuile (pas de clic).
// Une seule file de chargement (verrou) ; contrats déjà chargés mémorisés par demande (reprise après rechargement de la page).
let ssAutoChain=Promise.resolve(), ssAutoRunning=false;
const SS_AUTO_MAX=30;
const ssLoadedKey=id=>`extracterre.import.loaded.${id}`;
function ssAutoLoad(dir,r,{all=false}={}){
  const job=async()=>{
    if(!dir||!r?.status||r.mode==='check-only'||r.status.etat==='en attente') return 0;
    // v3.6.2 — pas de chargement automatique dans les tuiles pour une analyse limitée à certains onglets ou un lot de plus de
    // SS_AUTO_MAX contrats (304 opérations chargées d'office saturaient l'onglet Chrome : « Code d'erreur : 5 » à chaque ouverture).
    // Ces opérations restent disponibles via « Charger » dans Suivi des sources.
    if((r.status.contrats||[]).length>SS_AUTO_MAX) return 0;
    if(!Array.isArray(r.scopeTabs)){ const q=(await ssListRequests(dir).catch(()=>[])).find(x=>x.id===r.id); r={...r,scopeTabs:q?.scopeTabs||[]}; }
    if(r.scopeTabs.length) return 0;
    let loaded; try{ loaded=new Set(JSON.parse(localStorage.getItem(ssLoadedKey(r.id))||'[]')); }catch{ loaded=new Set(); }
    let todo=ssContractsToLoad(r.status,loaded); if(!todo.length) return 0;
    ssAutoRunning=true; let n=0;
    try{
      ss.dir=ss.dir||dir; ss.registry=await ssReadRegistry(dir); ss.decisions=await ssReadDecisions(dir);
      await ssEnsureTiles(r.status.contrats||[]);
      while(todo.length){ const batch=todo.slice(0,all?20:6);
        await loadImportOperations(batch,{quiet:true}); batch.forEach(c=>loaded.add(c)); n+=batch.length;
        try{ localStorage.setItem(ssLoadedKey(r.id),JSON.stringify([...loaded])); }catch{}
        if(!all) break; todo=ssContractsToLoad(r.status,loaded); }
      if(r.status.etat==='terminé'&&!ssContractsToLoad(r.status,loaded).length){ toast(`Analyse terminée : ${loaded.size} opération(s) chargée(s) dans leurs tuiles.`,'success'); geocodeProjects([...loaded].map(ssProjectFor).filter(Boolean)); }
    }catch(err){ console.warn('Chargement automatique des résultats',err); }
    finally{ ssAutoRunning=false; }
    return n;
  };
  return ssAutoChain=ssAutoChain.then(job,job);
}
// v2.31.0 — indicateur permanent (barre du haut) : avancement de l'analyse en cours, même fenêtre fermée ; clic → Suivi des sources.
let ssTrackerTimer=null, ssTrackerTitle=null;
async function ssTrackerDir(){
  if(ss.dir) return ss.dir;
  const saved=await ssSavedWorkDir(); if(!saved) return null;
  try{ return await saved.queryPermission({mode:'readwrite'})==='granted'?saved:'locked'; }catch{ return 'locked'; }
}
async function ssTrackerTick(){
  clearTimeout(ssTrackerTimer);
  const el=$('#ssTracker'); if(!el||!IMPORT_SPACE) return;
  let html='', cls='', title='';
  try{
    const dir=await ssTrackerDir(), cur=ssCurrentRequest();
    if(dir==='locked'){ if(cur){ html='<b>Analyse</b> · cliquer pour suivre'; cls='muted'; title='Chrome demande l’accès au dossier de travail pour afficher l’avancement.'; } }
    else if(dir){
      const reqs=await ssListRequests(dir).catch(()=>[]);
      const r=reqs.find(x=>x.id===cur)||reqs.find(x=>x.status?.etat==='en cours')||reqs.find(x=>(!x.status||x.status.etat==='en attente')&&!x.stopAsked);
      if(r&&r.status&&!ssAutoRunning&&!ss.busy) ssAutoLoad(dir,r);
      if(r){ const m=ssProgressModel(r.status);
        if(!r.status||r.status.etat==='en attente'){ html=`<span class="ss-dot"></span><b>Analyse</b> · ${r.status?.reprise?'reprise':'en attente du service'} (${r.contracts} contrat(s))`; cls='wait'; }
        else if(!m.done){ html=`<span class="ss-dot"></span><b>${m.total?`${m.fait}/${m.total}`:'Analyse'}</b>${ssAutoRunning?'<small>chargement…</small>':''}<span class="ss-tracker-bar"><i style="width:${m.pct}%"></i></span><span>${m.total?`${Math.floor(m.pct)} %${m.step==='lecture'?' · lecture Box':''}`:escapeHtml(SS_STEPS.find(x=>x[0]===m.step)?.[1]||'')}</span>${Number.isFinite(m.eta)?`<small>reste ~${ssDuration(m.eta)}</small>`:''}`; cls=m.stale?'warn':'run'; title=m.current?`En cours : ${m.current}`:''; }
        else if(r.id===cur){ const ok=r.status.etat==='terminé'; html=ok?(ssAutoRunning?'<span class="ss-dot"></span><b>Analyse terminée</b> · chargement des tuiles…':'✓ <b>Analyse terminée</b> · opérations chargées'):`⚠ <b>Analyse ${escapeHtml(r.status.etat)}</b>`; cls=ok?'ok':'warn'; }
        if(!m.done&&r.status&&m.total) document.title=`(${Math.floor(m.pct)} %) ${ssTrackerTitle||(ssTrackerTitle=document.title.replace(/^\(\d+ %\) /,''))}`;
        else if(ssTrackerTitle){ document.title=ssTrackerTitle; ssTrackerTitle=null; }
      } else if(ssTrackerTitle){ document.title=ssTrackerTitle; ssTrackerTitle=null; }
    }
  }catch(err){ console.warn('Suivi de l’analyse',err); }
  el.innerHTML=html; el.className=`ss-tracker ${cls}`; el.title=title||'Suivi de l’analyse en cours : ouvrir « Suivi des sources »'; el.hidden=!html;
  ssTrackerTimer=setTimeout(ssTrackerTick,html&&!/terminée|Analyse (erreur|interrompu|annulé)/.test(html)?4000:15000);
}

async function ssOpenAiProposals(key){
  const p=state.projects.find(x=>x.docs?.some(d=>d.importKey===key)); const d=p?.docs.find(x=>x.importKey===key);
  if(!p||!d){ toast('Document non chargé dans l’opération.','warn'); return; }
  if(!d.llmProposals?.length){ toast('Aucune proposition de l’IA pour ce document (relancez le script avec --with-ai).','info'); return; }
  $('#sourcesDialog')?.close(); activateProject(p.id); await ensureProjectReads(p); if(p.pendingRebuild||!p.result) rebuildProjectFromCheckpoints(p);
  const candidates=buildTargetedCandidates(d,d,d.llmProposals);
  if(!candidates.length){ toast('Les propositions de l’IA ne complètent aucune case vide de l’opération.','info'); return; }
  showTargetedReview(d,candidates,{pages:[]},{title:`IA locale — ${d.name}`,sub:`${candidates.length} proposition(s) vérifiée(s) mot pour mot dans le document. Confiance plafonnée à 85 % : chaque valeur doit être validée ✓ / ✕.`});
}

// ---------- v2.26.0 — import d'un export Salesforce « Opérations (détails) » : une fiche par ligne, même décodeur que le favori ----------
const SFX_DATE=()=>new Date().toLocaleDateString('fr-FR');
async function sfxReadFile(file){
  const buf=new Uint8Array(await file.arrayBuffer());
  const head=new TextDecoder('latin1').decode(buf.slice(0,600));
  if(/<table|<html|<head/i.test(head)){ const latin=/charset=(iso-8859-1|windows-1252|latin)/i.test(head); const text=new TextDecoder(latin?'windows-1252':'utf-8').decode(buf); return sfxParseHtmlTable(text); }
  if(!globalThis.XLSX) throw new Error('Lecteur Excel indisponible : rechargez la page.');
  const wb=XLSX.read(buf,{type:'array'}); const ws=wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(tightenSheetRef(ws),{header:1,raw:false,defval:''}).map(r=>r.map(v=>String(v??'')));
}
// Applique les valeurs d'une fiche à l'opération p (même logique que le collage d'une fiche Salesforce, sans fenêtre de confirmation).
// Une valeur saisie ou collée à la main (hors Salesforce) est conservée, sauf replaceManual.
function sfxApplyToProject(p,vals,srcName,{replaceManual=false,adminOnly=false}={}){
  // v3.10.0 — « administratif seulement » : les bâtiments Salesforce (noms) sont gardés même sans valeur administrative.
  if(adminOnly){ const keys=sfxAdminKeys(); let dropped=0; for(const k of Object.keys(p.manualValues||{})){ const f=k.slice(k.lastIndexOf('|')+1); if(!keys.has(f)&&/^Salesforce — export/.test(p.manualSources?.[k]?.fileName||'')){ delete p.manualValues[k]; delete p.manualSources[k]; dropped++; } }
    if(dropped){ p.sfTechDropped=(p.sfTechDropped||0)+dropped; computeProjectResult(p); } const names=[...new Set(vals.filter(v=>v.building).map(v=>canonicalBuilding(v.building)))]; if(names.length&&String(names)!==String(p.sfBuildings||[])){ p.sfBuildings=names; computeProjectResult(p); } }
  vals=vals.filter(v=>Object.keys(v.values||{}).length); if(!vals.length) return {applied:0,kept:0};
  // v2.27.0 — périmètre Salesforce posé avant tout calcul : les valeurs communes ne vont qu'aux bâtiments Salesforce.
  { const names=[...new Set(vals.filter(v=>v.building).map(v=>canonicalBuilding(v.building)))]; if(names.length) p.sfBuildings=names; }
  let allVals=null; const common=vals.find(v=>!v.building);
  if(common&&(vals.some(v=>v.building)||(p.result?.rows||[]).length>1)){ vals.splice(vals.indexOf(common),1); allVals=common; }
  const prev=p.freePasteRows||[]; p.freePasteRows=[...prev.filter(r=>!vals.some(v=>v.building===r.building)),...vals];
  const pasted=new Set(vals.flatMap(v=>v.building?[v.building,canonicalBuilding(v.building)]:[])); if((p.deletedBuildings||[]).some(b=>pasted.has(b))) p.deletedBuildings=p.deletedBuildings.filter(b=>!pasted.has(b));
  computeProjectResult(p);
  const rows=p.result?.rows||[], aliases=p.result?.buildingAliases||[];
  const target=name=>{ if(!name) return rows.length===1?rows[0].building:'Bâtiment unique'; const c=canonicalBuilding(name); return aliases.find(a=>a.source===name||a.source===c)?.target||rows.find(r=>r.building===name||r.building===c||normLower(r.building)===normLower(c))?.building||c; };
  p.manualValues=p.manualValues||{}; p.manualSources=p.manualSources||{};
  let applied=0,kept=0; const own={};
  const put=(b,field,value,excerpt,whole)=>{ const key=`${b}|${field}`, cur=p.manualSources[key];
    if(Object.prototype.hasOwnProperty.call(p.manualValues,key)&&String(p.manualValues[key])!==String(value)&&!SF_SRC.test(cur?.fileName||'')&&!replaceManual){ kept++; return; }
    p.manualValues[key]=value; p.manualSources[key]={docId:'',fileName:whole?`${srcName} — toute l’opération`:srcName,page:'',excerpt:excerpt||'',method:'manual:free-paste',provenanceNote:'Export Salesforce : prioritaire sur les documents'}; applied++; };
  for(const v of vals){ const b=target(v.building); own[b]=new Set(Object.keys(v.values)); for(const [f,val] of Object.entries(v.values)) put(b,f,val,v.sources?.[f]); }
  if(allVals) for(const r of rows) for(const [f,val] of Object.entries(allVals.values)) if(!own[r.building]?.has(f)) put(r.building,f,val,allVals.sources?.[f],true);
  if(applied) p.salesforceImports=[...(p.salesforceImports||[]),{at:Date.now(),values:applied}].slice(-50);
  computeProjectResult(p);
  return {applied,kept};
}
// v3.10.0 — option « administratif seulement » : de l'export Salesforce, on ne garde que les données administratives (groupe
// « Données administratives » de la revue), la localisation (adresse, code postal, ville, département) et les bâtiments certifiés
// (noms + « Total bâtiments »). Les valeurs techniques restent celles des documents.
function sfxAdminKeys(){ const g=REVIEW_GROUPS.find(x=>x.admin); return new Set([...(g?.keys||[]),...FIELD_DEFS.filter(f=>['Administration','Localisation'].includes(f.family)).map(f=>f.key),'building_total']); }
async function sfxImport(file,{replaceManual=false,createMissing=false,adminOnly=false,onlyContracts=null,onProgress=()=>{}}={}){
  const adminKeys=adminOnly?sfxAdminKeys():null;
  const table0=await sfxReadFile(file); const hi=sfxHeaderRow(table0), table=table0.slice(hi); if(table.length<2) throw new Error('Fichier vide ou illisible.');
  const cols=sfxColumns(table[0]);
  if(cols.contract<0&&cols.code<0) throw new Error('Colonne « Numéro du contrat » ou « Code interne » introuvable dans l’export.');
  if(!cols.sections.length&&cols.buildingTotal<0) throw new Error('Aucune colonne technique reconnue (Performance thermique, Parois verticales, Chauffage…).');
  const byContract=new Map(), byCode=new Map();
  for(const p of state.projects){ const id=projectIdentity(p); const c=contractKey(id.contract), k=String(id.code||'').toUpperCase(); if(c&&/^\d+$/.test(c)){ if(!byContract.has(c)) byContract.set(c,[]); byContract.get(c).push(p); } if(/^OPE-\d{6}$/.test(k)){ if(!byCode.has(k)) byCode.set(k,[]); byCode.get(k).push(p); } }
  const srcName=`Salesforce — export du ${SFX_DATE()} (${file.name})`;
  const res={rows:table.length-1,technical:0,updated:0,created:0,values:0,kept:0,noOperation:[],empty:0,duplicates:[]}; const touched=new Set();
  const data=table.slice(1);
  for(let i=0;i<data.length;i++){
    const f=sfxFiche(data[i],cols); if(!f.hasTechnical){ res.empty++; if(!f.address&&!f.postcode&&!f.city&&f.buildingTotal===null) continue; } else res.technical++;
    const key=f.contract?contractKey(f.contract):''; if(onlyContracts&&!onlyContracts.has(key)) continue; let ps=(key&&byContract.get(key))||(f.code&&byCode.get(f.code.toUpperCase()))||[];
    if(ps.length>1){ res.duplicates.push(f.contract||f.code); }
    if(!ps.length){ if(!createMissing||!f.contract){ res.noOperation.push(f.contract||f.code); continue; }
      const p=createProject(state.projects.length+1); p.contractNumber=f.contract; if(IMPORT_SPACE) p.importContract=f.contract; p.customTitle=f.contract; p.expanded=false; state.projects.push(p); byContract.set(key,[p]); ps=[p]; res.created++; }
    const parsed=parseFreePaste(f.text); const vals=freePasteValues(parsed);
    const extra={...(f.contract?{contract_number:f.contract}:{}),...(f.evaluationStatus?{evaluation_status:f.evaluationStatus}:{}),...(f.code?{internal_code:f.code}:{}),
      ...(f.rawBuildingTotal?{building_total:f.rawBuildingTotal}:{}),...(f.address?{address:f.address}:{}),...(f.postcode?{postcode:f.postcode}:{}),...(f.city?{city:f.city}:{}),...(f.postcode&&!f.postcode.startsWith('20')?{department:f.postcode.startsWith('97')?f.postcode.slice(0,3):f.postcode.slice(0,2)}:{})};
    if(Object.keys(extra).length){ const c=vals.find(v=>!v.building); if(c) c.values={...extra,...c.values}; else vals.push({building:'',values:extra,sources:{}}); }
    if(adminKeys) for(const v of vals){ const kept=Object.entries(v.values||{}).filter(([k])=>adminKeys.has(k)); res.skippedTechnical=(res.skippedTechnical||0)+Object.keys(v.values||{}).length-kept.length; v.values=Object.fromEntries(kept); }
    for(const p of ps.slice(0,1)){ touched.add(p.id); await ensureProjectReads(p); const d0=p.sfTechDropped||0; if(f.buildingTotal!==null&&p.sfBuildingTotal!==f.buildingTotal){ p.sfBuildingTotal=f.buildingTotal; res.totals=(res.totals||0)+1; computeProjectResult(p); } const r=sfxApplyToProject(p,vals.map(v=>({...v,values:{...v.values}})),srcName,{replaceManual,adminOnly}); res.values+=r.applied; res.kept+=r.kept; res.dropped=(res.dropped||0)+(p.sfTechDropped||0)-d0; if(r.applied||(p.sfTechDropped||0)>d0) res.updated++; releaseProjectReads(p); }
    if(i%10===0){ onProgress(i+1,data.length); await yieldToBrowser(); }
  }
  renderAll(); scheduleWorkspaceCheckpoint('import export Salesforce',80);
  // v2.33.0 — l'adresse vient d'arriver : chaque opération touchée est géolocalisée tout de suite (en arrière-plan, débit limité).
  if(touched.size) geocodeProjects(state.projects.filter(p=>touched.has(p.id)));
  return res;
}
const SFX_ADMIN_KEY='extracterre.sfx.adminOnly';
function openSfxDialog(){
  let dlg=$('#sfxDialog');
  if(!dlg){ dlg=document.createElement('dialog'); dlg.id='sfxDialog'; dlg.className='search-integrate-dialog';
    dlg.innerHTML=`<div class="search-integrate-shell"><div class="search-integrate-head"><div><span class="ux-eyebrow">Salesforce</span><h3>Importer un export d’évaluations</h3><p>Export Salesforce « Opérations (détails) » (.xls, .xlsx ou .csv) avec le numéro de contrat et les champs techniques de l’évaluation, ou « Suivi tous contrats » (colonne « Total bâtiments » : nombre de bâtiments de référence). Chaque ligne est lue comme une fiche ouverte avec le favori : mêmes valeurs, mêmes bâtiments, priorité Salesforce.</p></div><button class="icon-btn" type="button" data-sfx-close aria-label="Fermer">×</button></div>
      <div class="sfx-body"><input type="file" data-sfx-file accept=".xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv">
      <label class="chk"><input type="checkbox" data-sfx-replace> Remplacer aussi les valeurs saisies ou collées à la main (sinon elles sont conservées)</label>
      <label class="chk"><input type="checkbox" data-sfx-admin> N’utiliser l’export que pour les données administratives et le nombre / nom des bâtiments certifiés (les valeurs techniques restent celles des documents)</label>
      <label class="chk"><input type="checkbox" data-sfx-create> Créer les opérations absentes d’ExtracTerre (sinon elles sont seulement listées)</label>
      <div class="sfx-status" data-sfx-status></div></div>
      <div class="search-integrate-foot"><button class="btn light" type="button" data-sfx-close>Fermer</button><button class="btn primary" type="button" data-sfx-go disabled>Importer</button></div></div>`;
    document.body.appendChild(dlg);
    const file=dlg.querySelector('[data-sfx-file]'), go=dlg.querySelector('[data-sfx-go]'), st=dlg.querySelector('[data-sfx-status]');
    file.onchange=()=>{ go.disabled=!file.files?.length; st.textContent=''; };
    dlg.addEventListener('click',async e=>{
      if(e.target.closest('[data-sfx-close]')){ dlg.close(); return; }
      if(!e.target.closest('[data-sfx-go]')||!file.files?.length) return;
      go.disabled=true; st.textContent='Lecture de l’export…';
      try{
        const adminOnly=dlg.querySelector('[data-sfx-admin]').checked; try{ localStorage.setItem(SFX_ADMIN_KEY,adminOnly?'1':''); }catch{}
        const r=await sfxImport(file.files[0],{adminOnly,replaceManual:dlg.querySelector('[data-sfx-replace]').checked,createMissing:dlg.querySelector('[data-sfx-create]').checked,onProgress:(i,n)=>{ st.textContent=`Lignes traitées : ${i} / ${n}`; }});
        const list=(xs,label)=>xs.length?`<details><summary>${label} (${xs.length})</summary><p>${escapeHtml(xs.slice(0,400).join(', '))}${xs.length>400?'…':''}</p></details>`:'';
        st.innerHTML=`<p><b>${r.updated}</b> opération(s) mise(s) à jour · <b>${r.values.toLocaleString('fr-FR')}</b> valeur(s) appliquée(s)${r.created?` · ${r.created} opération(s) créée(s)`:''}${r.skippedTechnical?` · ${r.skippedTechnical.toLocaleString('fr-FR')} valeur(s) technique(s) Salesforce ignorée(s)`:''}${r.dropped?` · ${r.dropped.toLocaleString('fr-FR')} valeur(s) technique(s) d’un export précédent retirée(s)`:''}${r.kept?` · ${r.kept} valeur(s) saisie(s) à la main conservée(s)`:''}${r.totals?` · ${r.totals} « Total bâtiments » appliqué(s) (périmètre des bâtiments)`:''}.</p><p class="muted">${r.rows} ligne(s) dans l’export, ${r.technical} avec des données techniques, ${r.empty} sans.</p>${list(r.noOperation,'Contrats sans opération dans ExtracTerre')}${list(r.duplicates,'Contrats présents sur plusieurs opérations (la première est mise à jour)')}`;
        toast(`Export Salesforce : ${r.updated} opération(s) mise(s) à jour.`,'success');
      }catch(err){ st.innerHTML=`<p class="ss-bad">${escapeHtml(err?.message||String(err))}</p>`; }
      go.disabled=false;
    });
  }
  { const c=dlg.querySelector("[data-sfx-admin]"); if(c){ try{ c.checked=localStorage.getItem(SFX_ADMIN_KEY)==="1"; }catch{} } }
  dlg.showModal();
}

// ---------- v2.27.0 — table de correspondance des bâtiments (périmètre Salesforce) ----------
function sfPerimeterChip(p){
  if(!(Array.isArray(p?.sfBuildings)&&p.sfBuildings.length)&&sfTotal(p)===null) return '';
  const ex=p.result?.sfExcluded||[], na=(p.result?.sfUnassigned||[]).length, nb=p._sfMap?.sf?.length??p.sfBuildings?.length??0;
  return `<button type="button" class="sfp-chip${p.sfPerimeterOff?' off':''}" data-sfp-open title="Bâtiments Salesforce : seule référence de l’opération">☁ ${p.sfPerimeterOff?'Périmètre Salesforce désactivé':`Périmètre Salesforce : ${nb} bâtiment(s)${sfTotal(p)!==null?` (total Salesforce ${Math.max(1,Math.floor(sfTotal(p))||1)})`:''}${ex.length?` · ${ex.length} non rattaché(s)`:''}${na?` · ${na} valeur(s) non affectée(s)`:''}`} · correspondances</button>`;
}
function openSfPerimeterDialog(){
  const p=activeProject(); if(!(p?.sfBuildings?.length||sfTotal(p)!==null)) return;
  const m=sfPerimeter({names:p.sfBuildings,total:sfTotal(p),detected:sfDetected(p),manual:p.sfBuildingMap||{}});
  const S=m.sf, rows=Object.keys(m.map).filter(d=>!(m.modes[d]==='sf')).sort((a,b)=>a.localeCompare(b,'fr'));
  let dlg=$('#sfpDialog'); if(!dlg){ dlg=document.createElement('dialog'); dlg.id='sfpDialog'; dlg.className='search-integrate-dialog'; document.body.appendChild(dlg); }
  const opt=(d)=>{ const cur=m.map[d]||''; return `<select data-sfp-name="${escapeHtml(d)}"><option value=""${cur?'':' selected'}>— Non retenu —</option>${S.map(s=>`<option value="${escapeHtml(s)}"${s===cur?' selected':''}>${escapeHtml(s)}</option>`).join('')}</select>`; };
  dlg.innerHTML=`<div class="search-integrate-shell"><div class="search-integrate-head"><div><span class="ux-eyebrow">Salesforce</span><h3>Correspondance des bâtiments</h3><p>Les bâtiments Salesforce sont la seule référence : <b>${S.map(escapeHtml).join(', ')}</b>${m.source==='nombre'?` (Salesforce ne les nomme pas : ${m.total} bâtiment(s), noms pris dans les documents)`:''}. Chaque bâtiment lu dans les documents est rattaché à l’un d’eux, ou n’est pas rattaché : ses valeurs restent alors « non affectées » et sont proposées à vérifier, jamais perdues.</p></div><button class="icon-btn" type="button" data-sfp-close aria-label="Fermer">×</button></div>
    <div class="sfp-body">${rows.length?`<table class="sfp-table"><thead><tr><th>Dans les documents</th><th>Bâtiment Salesforce</th><th>Règle</th></tr></thead><tbody>${rows.map(d=>`<tr class="${m.map[d]?'':'off'}"><td>${escapeHtml(d)}</td><td>${opt(d)}</td><td><small>${escapeHtml(SFP_MODES[m.modes[d]]||'')}</small></td></tr>`).join('')}</tbody></table>`:'<p class="ss-empty">Les documents n’utilisent que les noms Salesforce : rien à rapprocher.</p>'}
    <label class="chk"><input type="checkbox" data-sfp-off${p.sfPerimeterOff?' checked':''}> Désactiver le périmètre Salesforce pour cette opération (tous les bâtiments des documents sont gardés)</label></div>
    <div class="search-integrate-foot"><button class="btn light" type="button" data-sfp-reset title="Revenir aux rapprochements automatiques">Rapprochements automatiques</button><button class="btn light" type="button" data-sfp-close>Annuler</button><button class="btn primary" type="button" data-sfp-save>Appliquer</button></div></div>`;
  dlg.onclick=e=>{
    if(e.target.closest('[data-sfp-close]')){ dlg.close(); return; }
    if(e.target.closest('[data-sfp-reset]')){ p.sfBuildingMap={}; dlg.close(); recomputeProject('Rapprochements automatiques des bâtiments Salesforce rétablis.'); scheduleWorkspaceCheckpoint('périmètre Salesforce',80); return; }
    if(!e.target.closest('[data-sfp-save]')) return;
    const manual={...(p.sfBuildingMap||{})};
    dlg.querySelectorAll('[data-sfp-name]').forEach(sel=>{ const d=sel.dataset.sfpName, v=sel.value; if((m.map[d]||'')!==v||Object.prototype.hasOwnProperty.call(manual,d)) manual[d]=v; });
    p.sfBuildingMap=manual; p.sfPerimeterOff=!!dlg.querySelector('[data-sfp-off]')?.checked;
    dlg.close(); recomputeProject('Correspondance des bâtiments Salesforce appliquée.'); scheduleWorkspaceCheckpoint('périmètre Salesforce',80);
  };
  dlg.showModal();
}
document.addEventListener('click',e=>{ if(e.target.closest('[data-sfp-open]')) openSfPerimeterDialog(); });

initializeApp();
