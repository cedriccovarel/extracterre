export const APP_VERSION='3.12.0';
export const MIN_RETAINED_CONFIDENCE = 0.90;
export const MIN_REVIEW_CONFIDENCE = 0.65;
export const ANALYSIS_MODES = Object.freeze({
  safe:Object.freeze({key:'safe',label:'Sécurisé',documents:1,ocr:1,description:'1 document / 1 OCR'}),
  balanced:Object.freeze({key:'balanced',label:'Équilibré',documents:3,ocr:1,description:'3 documents / 1 OCR'}),
  fast:Object.freeze({key:'fast',label:'Rapide',documents:5,ocr:2,description:'5 documents / 2 OCR'})
});
export const DEFAULT_ANALYSIS_MODE = 'balanced';
// Compatibilité avec les modules/tests existants : ces constantes représentent le profil par défaut.
export const MAX_OCR_WORKERS = ANALYSIS_MODES[DEFAULT_ANALYSIS_MODE].ocr;
export const MAX_DOCUMENT_CONCURRENCY = ANALYSIS_MODES[DEFAULT_ANALYSIS_MODE].documents;

export const DOC_TYPES = {
  RSET_RE2020: 'RSET RE2020',
  RSEE_RE2020: 'RSEE RE2020',
  RSENV: 'RSENV / RSNV',
  RT2012: 'RT2012',
  RT_EXISTING: 'RT Existant',
  THERMAL: 'Étude thermique',
  CONTRACT: 'Contrat',
  OPERATION_BOOKLET: "Livret d'opération",
  DESIGN_REPORT: 'CR de conception',
  ENV_REPORT: 'CR environnemental',
  REQUIREMENTS: 'Choix des exigences',
  PROJECT_DESCRIPTION: 'Descriptif du projet',
  CCTP: 'CCTP',
  DPGF: 'DPGF',
  FINANCIAL: 'Questionnaire financier',
  PLAN: 'Plan architectural',
  SURFACE: 'Tableau de surfaces',
  NOTICE: 'Notice architecturale / pièce écrite architecte',
  PERMIT: 'Permis / pièce administrative',
  DIAGNOSTIC: 'Diagnostic',
  AIRTIGHTNESS: "Rapport d'imperméabilité",
  DPE: 'DPE',
  CARBON: 'Étude carbone / ACV',
  MANUAL: 'Entrée manuelle',
  UNKNOWN: 'Document inconnu'
};

export const FIELD_DEFS = [
  {key:"internal_code",label:"Code interne",family:"Administration",type:"text",tags:["Code interne", "code opération", "code interne opération", "n° opération", "numero operation", "Code projet", "code du projet"] ,presence:false},
  {key:"operation_name",label:"Nom opération",family:"Administration",type:"text",tags:["Nom opération", "nom de l'opération", "nom de l operation", "opération interne"] ,presence:false},
  {key:"contract_status",label:"Contrat: Statut",family:"Administration",type:"text",tags:["Contrat: Statut", "Contrat Statut", "Statut Contrat", "état contrat"] ,presence:false},
  {key:"evaluation_status",label:"Évaluation: Statut",family:"Administration",type:"text",tags:["Évaluation: Statut", "Évaluation Statut", "Statut Évaluation", "état évaluation"] ,presence:false},
  {key:"case_stage",label:"Affaire: Étape",family:"Administration",type:"text",tags:["Affaire: Étape", "Affaire Étape", "Étape Affaire", "phase affaire"] ,presence:false},
  {key:"client_program_name",label:"Nom du programme (client)",family:"Administration",type:"text",tags:["Nom du programme (client)", "Nom du programme", "nom programme client", "programme client"] ,presence:false},
  {key:"owner_company",label:"Maître d'ouvrage: Nom de la société",family:"Administration",type:"text",tags:["Maître d'ouvrage: Nom de la société", "Maître d'ouvrage Nom de la société", "Nom de la société Maître d'ouvrage", "maître d'ouvrage", "maitre d ouvrage", "MOA", "client", "société maître d’ouvrage", "societe maitre d ouvrage"] ,presence:false},
  {key:"owner_main_company",label:"Maître d'ouvrage: Société principale: Nom de la société",family:"Administration",type:"text",tags:["Groupe MOA", "groupe maître d’ouvrage", "Maître d'ouvrage: Société principale: Nom de la société", "Maître d'ouvrage Société principale: Nom de la société", "Société principale: Nom de la société Maître d'ouvrage", "société principale du maître d’ouvrage", "societe principale du maitre d ouvrage", "MOA société principale", "Maître d'ouvrage: Groupe principal Nom", "Groupe principal Nom", "Groupe principal", "Maître d'ouvrage: Groupe principal"] ,presence:false},
  {key:"owner_hierarchy",label:"Maître d'ouvrage: Hiérarchie",family:"Administration",type:"text",tags:["Maître d'ouvrage: Hiérarchie", "Maître d'ouvrage Hiérarchie", "Hiérarchie Maître d'ouvrage", "hiérarchie maître d’ouvrage", "hierarchie maitre d ouvrage", "hiérarchie MOA"] ,presence:false},
  {key:"stage",label:"Étape",family:"Administration",type:"text",tags:["Étape", "phase", "étape projet"] ,presence:false},
  {key:"creation_date",label:"Date de création",family:"Administration",type:"text",tags:["Date de création", "créé le", "date création"] ,presence:false},
  {key:"case_name",label:"Affaire: Nom de l'affaire",family:"Administration",type:"text",tags:["Affaire: Nom de l'affaire", "Affaire Nom de l'affaire", "Nom de l'affaire Affaire", "nom affaire", "affaire", "intitulé affaire"] ,presence:false},
  {key:"case_creation_date",label:"Affaire: Date de création",family:"Administration",type:"text",tags:["Affaire: Date de création", "Affaire Date de création", "Date de création Affaire", "date création affaire"] ,presence:false},
  {key:"case_accepted_date",label:"Affaire: Accepté le",family:"Administration",type:"text",tags:["Affaire: Accepté le", "Affaire Accepté le", "Accepté le Affaire", "date acceptation affaire", "affaire acceptée le"] ,presence:false},
  {key:"case_amount_ht",label:"Montant HT affaire",family:"Administration",type:"number",tags:["Montant HT affaire", "montant affaire HT", "montant HT de l’affaire", "montant HT de l affaire"] ,presence:false},
  {key:"contract_number",label:"Contrat: Numéro du contrat",family:"Administration",type:"text",tags:["Contrat: Numéro du contrat", "Contrat Numéro du contrat", "Numéro du contrat Contrat", "numéro contrat", "n° contrat", "référence contrat"] ,presence:false},
  {key:"contract_creation_date",label:"Contrat: Date de création",family:"Administration",type:"text",tags:["Contrat: Date de création", "Contrat Date de création", "Date de création Contrat", "date création contrat"] ,presence:false},
  {key:"contract_activation_date",label:"Contrat: Date d'activation",family:"Administration",type:"text",tags:["Contrat: Date d'activation", "Contrat Date d'activation", "Date d'activation Contrat", "date activation contrat", "contrat activé le"] ,presence:false},
  {key:"order_amount_ht",label:"Montant HT commande",family:"Administration",type:"number",tags:["Montant HT commande", "montant commande HT", "montant HT de la commande"] ,presence:false},
  {key:"evaluation_internal_code",label:"Évaluation: Code interne",family:"Administration",type:"text",tags:["Évaluation: Code interne", "Évaluation Code interne", "Code interne Évaluation", "code évaluation"] ,presence:false},
  {key:"evaluation_creation_date",label:"Évaluation: Date de création",family:"Administration",type:"text",tags:["Évaluation: Date de création", "Évaluation Date de création", "Date de création Évaluation", "date création évaluation"] ,presence:false},
  {key:"certification_ap_date",label:"Certification: Date de décision AP",family:"Administration",type:"text",tags:["Certification: Date de décision AP", "Certification Date de décision AP", "Date de décision AP Certification", "date décision AP", "décision AP"] ,presence:false},
  {key:"certification_cd_date",label:"Certification: Date de décision CD",family:"Administration",type:"text",tags:["Certification: Date de décision CD", "Certification Date de décision CD", "Date de décision CD Certification", "date décision CD", "décision CD"] ,presence:false},
  {key:"work_type",label:"Ouvrage",family:"Programme",type:"text",tags:["Ouvrage", "type ouvrage", "type d’ouvrage", "type d ouvrage", "usage ouvrage", "type de bâtiment"] ,presence:false},
  {key:"housing_individual_scattered",label:"Individuel diffus (maison individuelle)",family:"Programme",type:"number",tags:["Individuel diffus (maison individuelle)", "Individuel diffus", "maison individuelle", "maisons individuelles", "MI diffus"] ,presence:false},
  {key:"housing_grouped_units",label:"Individuel groupé - Nombre de logements",family:"Programme",type:"number",tags:["Individuel groupé - Nombre de logements", "logements individuels groupés", "nb logements individuel groupé", "nombre logements IG"] ,presence:false},
  {key:"housing_grouped_buildings",label:"Individuel groupé - Nombre de bâtiments",family:"Programme",type:"number",tags:["Individuel groupé - Nombre de bâtiments", "bâtiments individuels groupés", "nb bâtiments individuel groupé", "nombre bâtiments IG"] ,presence:false},
  {key:"housing_collective_units",label:"Logement collectif - Nombre de logements",family:"Programme",type:"number",tags:["Logement collectif - Nombre de logements", "nombre logements collectifs", "nb logements collectifs", "logements collectifs"] ,presence:false},
  {key:"housing_collective_buildings",label:"Logement collectif - Nombre de bâtiments",family:"Programme",type:"number",tags:["Logement collectif - Nombre de bâtiments", "nombre bâtiments collectifs", "nb bâtiments collectifs"] ,presence:false},
  {key:"housing_community_units",label:"Hab. communautaire - Nombre de logements",family:"Programme",type:"number",tags:["Hab. communautaire - Nombre de logements", "habitat communautaire logements", "nombre logements habitat communautaire", "résidence communautaire logements"] ,presence:false},
  {key:"housing_uncertified",label:"Logements non certifiés",family:"Programme",type:"number",tags:["Logements non certifiés", "nombre logements non certifiés", "logements hors certification"] ,presence:false},
  {key:"housing_total",label:"Total logements",family:"Programme",type:"number",tags:["Total logements", "nombre total de logements", "nb total logements", "total des logements"] ,presence:false},
  {key:"building_total",label:"Total bâtiments",family:"Programme",type:"number",tags:["Total bâtiments", "nombre total de bâtiments", "nb total bâtiments", "total des bâtiments"] ,presence:false},
  {key:"reference_name",label:"Référentiel: Nom du référentiel",family:"Certification & exigences",type:"text",tags:["Référentiel: Nom du référentiel", "Référentiel Nom du référentiel", "Nom du référentiel Référentiel", "nom du référentiel", "référentiel applicable", "référentiel"] ,presence:false},
  {key:"reference_version",label:"Version du référentiel applicable: Version",family:"Certification & exigences",type:"text",tags:["Version du référentiel applicable: Version", "Version du référentiel applicable Version", "Version Version du référentiel applicable", "version du référentiel", "version referentiel", "millésime référentiel", "version applicable"] ,presence:false},
  {key:"mentions",label:"Mentions",family:"Certification & exigences",type:"text",tags:["Mentions", "mentions retenues", "mentions choisies", "labels et mentions"] ,presence:false},
  {key:"performance",label:"Performance",family:"Certification & exigences",type:"text",tags:["Performance", "niveau de performance", "performances retenues", "performance retenue"] ,presence:false},
  {key:"selected_profile",label:"Profil choisi",family:"Certification & exigences",type:"text",tags:["Profil choisi", "profil", "profil retenu", "profil sélectionné"] ,presence:false},
  {key:"built_before_1948",label:"Bâtiment construit avant 1948",family:"Certification & exigences",type:"text",tags:["Bâtiment construit avant 1948", "avant 1948", "construction avant 1948"] ,presence:true},
  {key:"built_after_1948",label:"Bâtiment construit après 1948",family:"Certification & exigences",type:"text",tags:["Bâtiment construit après 1948", "après 1948", "construction après 1948"] ,presence:true},
  {key:"renovation",label:"Rénovation",family:"Certification & exigences",type:"text",tags:["Rénovation", "opération de rénovation", "rénovation bâtiment"] ,presence:true},
  {key:"anru_zone",label:"Zone ANRU",family:"Certification & exigences",type:"text",tags:["Zone ANRU", "ANRU", "zone de rénovation urbaine", "NPNRU"] ,presence:true},
  {key:"no_mention",label:"Sans mention",family:"Certification & exigences",type:"text",tags:["Sans mention", "aucune mention", "sans label", "aucun label"] ,presence:true},
  {key:"environmental_performance",label:"Performance environnementale",family:"Certification & exigences",type:"text",tags:["Performance environnementale", "performance env", "niveau environnemental"] ,presence:false},
  {key:"mention_building_performance",label:"Mention Bâtiment Performance",family:"Certification & exigences",type:"text",tags:["Mention Bâtiment Performance", "bâtiment performance"] ,presence:true},
  {key:"mention_bee_plus",label:"Mention BEE+",family:"Certification & exigences",type:"text",tags:["Mention BEE+", "BEE+", "BEE +"] ,presence:true},
  {key:"mention_tfpb",label:"Mention Option TFPB",family:"Certification & exigences",type:"text",tags:["Mention Option TFPB", "option TFPB", "TFPB"] ,presence:true},
  {key:"mention_ec",label:"Mention Label E+C-",family:"Certification & exigences",type:"text",tags:["Mention Label E+C-", "label E+C-", "E+C-", "E+C−", "énergie carbone"] ,presence:true},
  {key:"derogation_ec",label:"Dérogation E+C-",family:"Certification & exigences",type:"text",tags:["Dérogation E+C-", "dérogation label E+C-"] ,presence:true},
  {key:"mention_bbca",label:"Mention Label BBCA",family:"Certification & exigences",type:"text",tags:["Mention Label BBCA", "label BBCA", "BBCA"] ,presence:true},
  {key:"derogation_bbca",label:"Dérogation BBCA",family:"Certification & exigences",type:"text",tags:["Dérogation BBCA", "dérogation label BBCA"] ,presence:true},
  {key:"mention_neutrality_contribution",label:"Mention option Contribution Neutralité",family:"Certification & exigences",type:"text",tags:["Mention option Contribution Neutralité", "Contribution Neutralité", "option neutralité"] ,presence:true},
  {key:"mention_effinergie",label:"Mention Label Effinergie",family:"Certification & exigences",type:"text",tags:["Mention Label Effinergie", "label Effinergie", "Effinergie"] ,presence:true},
  {key:"effinergie_energy_carbon_level",label:"Niveau Énergie Carbone Effinergie 2017",family:"Certification & exigences",type:"text",tags:["Niveau Énergie Carbone Effinergie 2017", "Énergie Carbone Effinergie 2017", "niveau E+C Effinergie 2017"] ,presence:false},
  {key:"mention_biosourced_building",label:"Mention Label Bâtiment Biosourcé",family:"Certification & exigences",type:"text",tags:["Mention Label Bâtiment Biosourcé", "label bâtiment biosourcé", "bâtiment biosourcé"] ,presence:true},
  {key:"derogation_biosourced",label:"Dérogation Biosourcé",family:"Certification & exigences",type:"text",tags:["Dérogation Biosourcé", "dérogation bâtiment biosourcé"] ,presence:true},
  {key:"mention_habitat_quality",label:"Mention Habitat Qualité",family:"Certification & exigences",type:"text",tags:["Mention Habitat Qualité", "Habitat Qualité"] ,presence:true},
  {key:"mention_charge_assessment",label:"Mention Évaluation des charges",family:"Certification & exigences",type:"text",tags:["Mention Évaluation des charges", "Évaluation des charges"] ,presence:true},
  {key:"mention_buildability_bonus",label:"Mention Bonus de constructibilité",family:"Certification & exigences",type:"text",tags:["Mention Bonus de constructibilité", "Bonus de constructibilité"] ,presence:true},
  {key:"mention_air_quality",label:"Mention Qualité de l'air",family:"Certification & exigences",type:"text",tags:["Mention Qualité de l'air", "Qualité de l'air", "QAI"] ,presence:true},
  {key:"mention_acoustic",label:"Mention Acoustique renforcée",family:"Certification & exigences",type:"text",tags:["Mention Acoustique renforcée", "Acoustique renforcée"] ,presence:true},
  {key:"mention_circular_economy",label:"Mention Économie circulaire",family:"Certification & exigences",type:"text",tags:["Mention Économie circulaire", "Économie circulaire", "réemploi"] ,presence:true},
  {key:"mention_eu_taxonomy",label:"Mention Taxinomie européenne",family:"Certification & exigences",type:"text",tags:["Mention Taxinomie européenne", "Taxinomie européenne", "Taxonomie européenne"] ,presence:true},
  {key:"mention_zero_carbon",label:"Mention Horizon Zéro Carbone",family:"Certification & exigences",type:"text",tags:["Mention Horizon Zéro Carbone", "Horizon Zéro Carbone", "HZC"] ,presence:true},
  {key:"mention_biodiversity",label:"Mention Biodiversité",family:"Certification & exigences",type:"text",tags:["Mention Biodiversité", "Biodiversité"] ,presence:true},
  {key:"specific_profile",label:"Profil spécifique",family:"Certification & exigences",type:"text",tags:["Profil spécifique"] ,presence:false},
  {key:"dpe_ges_label",label:"Étiquette DPE & GES",family:"Certification & exigences",type:"text",tags:["Étiquette DPE & GES", "étiquette DPE", "classe DPE et GES", "classe énergie et GES"] ,presence:false},
  {key:"energy_level",label:"Niveau Énergie",family:"Certification & exigences",type:"text",tags:["Niveau Énergie", "niveau énergétique"] ,presence:false},
  {key:"passive_level",label:"Niveau Passif",family:"Certification & exigences",type:"text",tags:["Niveau Passif", "Passivhaus", "bâtiment passif"] ,presence:false},
  {key:"cep_level",label:"Niveau Cep",family:"Certification & exigences",type:"text",tags:["Niveau Cep", "Cep -5%", "Cep -10%", "Cep RE2020"] ,presence:false},
  {key:"cepnr_level",label:"Niveau Cep,nr",family:"Certification & exigences",type:"text",tags:["Niveau Cep,nr", "niveau Cepnr", "niveau Cep,nr", "Cepnr -5%", "Cepnr -10%"] ,presence:false},
  {key:"bbio_level",label:"Niveau Bbio",family:"Certification & exigences",type:"text",tags:["Niveau Bbio", "Bbio -10%", "Bbio -20%", "Bbio RE2020"] ,presence:false},
  {key:"ic_construction_level",label:"Niveau IC Construction",family:"Certification & exigences",type:"text",tags:["Niveau IC Construction", "IC Construction 2025", "IC Construction 2028", "IC Construction 2031"] ,presence:false},
  {key:"ic_energy_level",label:"Niveau IC Énergie",family:"Certification & exigences",type:"text",tags:["Niveau IC Énergie", "IC Énergie 2025", "IC Énergie 2028"] ,presence:false},
  {key:"enhanced_performance",label:"Performance renforcée",family:"Certification & exigences",type:"text",tags:["Performance renforcée"] ,presence:true},
  {key:"biosourced_2013",label:"Biosourcé 2013",family:"Certification & exigences",type:"text",tags:["Biosourcé 2013", "label biosourcé 2013", "niveau biosourcé 2013"] ,presence:true},
  {key:"department",label:"Département",family:"Programme",type:"text",tags:["Département", "dept", "code département", "numéro de département", "département sélectionné"] ,presence:false},
  {key:"progress_status",label:"Avancement",family:"Programme",type:"text",tags:["Avancement", "état d’avancement", "etat d avancement", "phase avancement"] ,presence:false},
  {key:"project",label:"Projet",family:"Programme",type:"text",tags:["Projet", "nom projet"] ,presence:false},
  {key:"operation",label:"Opération",family:"Programme",type:"text",tags:["Opération", "opération projet", "opération technique"] ,presence:false},
  {key:"building",label:"Bâtiment",family:"Programme",type:"text",tags:["Bâtiment", "nom bâtiment", "zone bâtiment"] ,presence:false},
  {key:"housing_count",label:"Nombre de logements",family:"Programme",type:"number",tags:["Nombre de logements", "nb logements", "nb de logements", "logements"] ,presence:false},
  {key:"shab",label:"Surface bâtiment (SHAB / Sref / SU / SURT / SRT)",family:"Programme",type:"number",tags:["Surface bâtiment (SHAB / Sref / SU / SURT / SRT)", "Surface bâtiment", "SHAB", "Sref", "S ref", "surface de référence", "surface habitable", "SU", "SURT", "SRT", "SHONRT"] ,presence:false},
  {key:"housing_typologies",label:"Typologies de logements",family:"Programme",type:"text",tags:["Typologies de logements", "typologie logements", "types de logements", "répartition typologique", "T1 T2 T3"] ,presence:false},
  {key:"construction_year",label:"Année de construction",family:"Programme",type:"number",tags:["Année de construction", "année construction"] ,presence:false},
  // v2.12.1 — DH (zone la plus défavorable) reste lu et contrôlé, mais n'est plus une colonne : DH ZT et DH ZNT le remplacent.
  {key:"dh",label:"DH",family:"Confort d’été",type:"number",tags:["DH", "degrés-heures", "degrés heures", "DH bâtiment"] ,presence:false,hidden:true},
  {key:"dh_zt",label:"DH Zone traversante (DH ZT)",family:"Confort d’été",type:"number",tags:["DH Zone traversante (DH ZT)", "DH ZT", "DH zone traversante", "DH zones traversantes"] ,presence:false},
  {key:"dh_znt",label:"DH Zone non traversante (DH ZNT)",family:"Confort d’été",type:"number",tags:["DH Zone non traversante (DH ZNT)", "DH ZNT", "DH zone non traversante", "DH zones non traversantes"] ,presence:false},
  {key:"dh_max",label:"DH Max",family:"Confort d’été",type:"number",tags:["DH Max", "DHmax", "seuil DH", "DH réglementaire"] ,presence:false},
  {key:"tic",label:"Tic",family:"Confort d’été",type:"number",tags:["Tic", "température intérieure conventionnelle"] ,presence:false},
  {key:"tic_ref",label:"Tic ref",family:"Confort d’été",type:"number",tags:["Tic ref", "Ticréf", "Tic référence"] ,presence:false},
  {key:"cross_ventilated",label:"Logement traversant",family:"Confort d’été",type:"text",tags:["Logement traversant", "logements traversants", "zone traversante"] ,presence:false},
  {key:"non_cross_ventilated",label:"Logement non traversant",family:"Confort d’été",type:"text",tags:["Logement non traversant", "logements non traversants"] ,presence:false},
  {key:"fan_count",label:"Nombre de brasseurs d’air",family:"Confort d’été",type:"number",tags:["Nombre de brasseurs d’air", "nombre de brasseurs d'air", "nb brasseurs air", "nombre ventilateurs plafond"] ,presence:false},
  {key:"fan_type",label:"Type de brasseurs d’air",family:"Confort d’été",type:"text",tags:["Type de brasseurs d’air", "type de brasseurs d'air", "brasseur air type", "HVLS", "ventilateur plafond"] ,presence:false},
  {key:"structure",label:"Structure",family:"Enveloppe",type:"text",tags:["Structure", "structure principale", "mode constructif", "système constructif"] ,presence:false},
  {key:"roof_structure",label:"Planchers hauts",family:"Enveloppe",type:"text",tags:["Planchers hauts", "plancher haut", "toiture structure", "toiture"] ,presence:false},
  {key:"roof_insulation",label:"Planchers hauts isolant",family:"Enveloppe",type:"text",tags:["Planchers hauts isolant", "isolant plancher haut", "isolation toiture", "isolant toiture"] ,presence:false},
  {key:"roof_insulation_thickness",label:"Planchers hauts épaisseur isolant",family:"Enveloppe",type:"number",tags:["Planchers hauts épaisseur isolant", "épaisseur isolant plancher haut", "épaisseur isolation toiture"] ,presence:false},
  {key:"roof_insulation_r",label:"Planchers hauts R isolant",family:"Enveloppe",type:"number",tags:["Planchers hauts R isolant", "R plancher haut", "résistance thermique toiture", "R toiture"] ,presence:false},
  {key:"wall_structure",label:"Parois verticales structure",family:"Enveloppe",type:"text",tags:["Parois verticales structure", "structure paroi verticale", "structure mur", "mur structure", "façade structure"] ,presence:false},
  {key:"wall_insulation",label:"Parois verticales type d’isolant",family:"Enveloppe",type:"text",tags:["Parois verticales type d’isolant", "isolant paroi verticale", "isolation mur", "isolant mur", "isolation façade"] ,presence:false},
  {key:"wall_insulation_thickness",label:"Parois verticales épaisseur isolant",family:"Enveloppe",type:"number",tags:["Parois verticales épaisseur isolant", "épaisseur isolant paroi verticale", "épaisseur isolation mur"] ,presence:false},
  {key:"wall_insulation_r",label:"Parois verticales R isolant",family:"Enveloppe",type:"number",tags:["Parois verticales R isolant", "R paroi verticale", "R mur", "R façade", "résistance thermique mur"] ,presence:false},
  {key:"floor_structure",label:"Planchers bas structure",family:"Enveloppe",type:"text",tags:["Planchers bas structure", "structure plancher bas", "plancher bas structure"] ,presence:false},
  {key:"floor_insulation",label:"Planchers bas isolant",family:"Enveloppe",type:"text",tags:["Planchers bas isolant", "isolant plancher bas", "isolation plancher bas", "isolant sol"] ,presence:false},
  {key:"floor_insulation_thickness",label:"Planchers bas épaisseur isolant",family:"Enveloppe",type:"number",tags:["Planchers bas épaisseur isolant", "épaisseur isolant plancher bas", "épaisseur isolation sol"] ,presence:false},
  {key:"floor_insulation_r",label:"Planchers bas R isolant",family:"Enveloppe",type:"number",tags:["Planchers bas R isolant", "R plancher bas", "R sol", "résistance thermique plancher bas"] ,presence:false},
  {key:"window_material",label:"Menuiseries matériau",family:"Enveloppe",type:"text",tags:["Menuiseries matériau", "matériau menuiseries", "menuiserie matériau", "châssis"] ,presence:false},
  {key:"window_glazing",label:"Menuiseries vitrage",family:"Enveloppe",type:"text",tags:["Menuiseries vitrage", "vitrage", "type vitrage", "composition vitrage", "composition du vitrage", "double vitrage", "triple vitrage", "4/16/4", "4.16.4", "argon", "lame argon", "Ug"] ,presence:false},
  {key:"window_shading",label:"Menuiseries occultations",family:"Enveloppe",type:"text",tags:["Menuiseries occultations", "occultations", "protections solaires", "volets", "stores", "brise soleil"] ,presence:false},
  {key:"heating_vector_before",label:"Vecteur chauffage avant travaux",family:"Systèmes",type:"text",tags:["Vecteur chauffage avant travaux", "énergie chauffage avant", "vecteur chauffage existant", "chauffage existant énergie"] ,presence:false},
  {key:"heating_vector_after",label:"Vecteur chauffage après travaux",family:"Systèmes",type:"text",tags:["Vecteur chauffage après travaux", "énergie chauffage après", "vecteur chauffage projet", "énergie chauffage projet"] ,presence:false},
  {key:"heating_mode_after",label:"Mode de chauffage après travaux",family:"Systèmes",type:"text",tags:["Mode de chauffage après travaux", "système chauffage après", "générateur chauffage projet", "mode chauffage projet", "type de générateur", "générateur après travaux"] ,presence:false},
  {key:"ecs_vector_before",label:"Vecteur ECS avant travaux",family:"Systèmes",type:"text",tags:["Vecteur ECS avant travaux", "énergie ECS avant", "vecteur ECS existant"] ,presence:false},
  {key:"ecs_vector_after",label:"Vecteur ECS après travaux",family:"Systèmes",type:"text",tags:["Vecteur ECS après travaux", "énergie ECS après", "vecteur ECS projet"] ,presence:false},
  {key:"ecs",label:"ECS",family:"Systèmes",type:"text",tags:["ECS", "eau chaude sanitaire", "production ECS", "système ECS", "type de stockage", "type d ECS"] ,presence:false},
  {key:"cooling",label:"Refroidissement",family:"Systèmes",type:"text",tags:["Refroidissement", "climatisation", "système de refroidissement"] ,presence:false},
  {key:"ventilation",label:"Ventilation",family:"Systèmes",type:"text",tags:["Ventilation", "VMC", "système ventilation", "système de ventilation", "etat de la ventilation"] ,presence:false},
  {key:"bbio",label:"Bbio",family:"Performance énergétique",type:"number",tags:["Bbio", "coefficient Bbio", "Bbio projet"] ,presence:false},
  {key:"bbio_max",label:"Bbio Max",family:"Performance énergétique",type:"number",tags:["Bbio Max", "Bbiomax", "Bbio maximal"] ,presence:false},
  {key:"bbio_gain",label:"Gain Bbio",family:"Performance énergétique",type:"number",tags:["Gain Bbio", "gain de Bbio", "réduction Bbio"] ,presence:false},
  {key:"cep",label:"Cep",family:"Performance énergétique",type:"number",tags:["Cep", "coefficient Cep", "Cep projet"] ,presence:false},
  {key:"cep_max",label:"Cep Ref",family:"Performance énergétique",type:"number",tags:["Cep Ref", "Cepref", "Cep Max", "Cepmax", "Cep maximal", "Cep référence"] ,presence:false},
  {key:"cep_gain",label:"Gain Cep",family:"Performance énergétique",type:"number",tags:["Gain Cep", "gain de Cep", "réduction Cep"] ,presence:false},
  {key:"cepnr",label:"Cepnr",family:"Performance énergétique",type:"number",tags:["Cepnr", "Cep,nr", "Cep nr", "coefficient Cepnr"] ,presence:false},
  {key:"cepnr_max",label:"Cepnr Max",family:"Performance énergétique",type:"number",tags:["Cepnr Max", "Cep,nr max", "Cep nr max", "Cepnr maximal"] ,presence:false},
  {key:"cepnr_gain",label:"Gain Cepnr",family:"Performance énergétique",type:"number",tags:["Gain Cepnr", "gain Cep,nr", "réduction Cepnr"] ,presence:false},
  {key:"cep_cooling",label:"Cep refroidissement",family:"Performance énergétique",type:"number",tags:["Cep refroidissement", "Cep froid", "consommation refroidissement", "refroidissement énergie primaire", "refroidissement kWhEP/m²"] ,presence:false},
  {key:"cep_lighting",label:"Cep éclairage",family:"Performance énergétique",type:"number",tags:["Cep éclairage", "consommation éclairage", "éclairage énergie primaire", "eclairage kWhEP/m²"] ,presence:false},
  {key:"cep_aux_vent",label:"Cep auxiliaires ventilation",family:"Performance énergétique",type:"number",tags:["Cep auxiliaires ventilation", "Cep ventilateurs", "auxiliaires ventilation", "ventilateurs énergie primaire", "ventilateurs kWhEP/m²"] ,presence:false},
  {key:"cep_aux_dist",label:"Cep auxiliaires distribution",family:"Performance énergétique",type:"number",tags:["Cep auxiliaires distribution", "Cep pompes", "auxiliaires distribution", "auxiliaires énergie primaire", "auxiliaires kWhEP/m²"] ,presence:false},
  {key:"cep_mobility",label:"Cep déplacement occupants",family:"Performance énergétique",type:"number",tags:["Cep déplacement occupants", "Cep mobilité", "ascenseurs"] ,presence:false},
  {key:"cep_electricity",label:"Cep électricité",family:"Performance énergétique",type:"number",tags:["Cep électricité", "Cep électrique", "consommations par énergie électricité", "répartition des conso par énergie"] ,presence:false},
  {key:"cep_gas",label:"Cep gaz",family:"Performance énergétique",type:"number",tags:["Cep gaz", "consommation gaz Cep"] ,presence:false},
  {key:"cep_district",label:"Cep réseau de chaleur",family:"Performance énergétique",type:"number",tags:["Cep réseau de chaleur", "Cep RCU"] ,presence:false},
  {key:"cep_biomass",label:"Cep bois / biomasse",family:"Performance énergétique",type:"number",tags:["Cep bois / biomasse", "Cep bois", "Cep biomasse", "Cep bois biomasse"] ,presence:false},
  {key:"ubat_before",label:"Ubat avant travaux",family:"Performance énergétique",type:"number",tags:["Ubat avant travaux", "Ubat avant", "Ubat initial", "Ubat existant", "état initial calcul du coefficient Ubat", "coefficient Ubat état initial"] ,presence:false},
  {key:"ubat_after",label:"Ubat après travaux",family:"Performance énergétique",type:"number",tags:["Ubat après travaux", "Ubat après", "Ubat projet", "modification calcul du coefficient Ubat", "coefficient Ubat état après travaux"] ,presence:false},
  {key:"cep_before",label:"Cep avant travaux",family:"Performance énergétique",type:"number",tags:["Cep avant travaux", "Cep avant", "Cep initial", "Cep existant", "total kWhEP/m² état initial", "total EP état initial", "bilan énergétique état initial"] ,presence:false},
  {key:"cep_after_final",label:"Cep après travaux final",family:"Performance énergétique",type:"number",tags:["Cep après travaux final", "Cep après", "Cep final", "Cep projet final", "total kWhEP/m² état après travaux", "total EP état après travaux", "bilan énergétique après travaux"] ,presence:false},
  {key:"ic_components",label:"IC composants bâtiment",family:"Carbone",type:"number",tags:["IC composants bâtiment", "IC composants", "Iccomposant", "IC construction composants"] ,presence:false},
  {key:"ic_site",label:"IC chantier",family:"Carbone",type:"number",tags:["IC chantier"] ,presence:false},
  {key:"stock_c_per_m2",label:"Stock C/m²",family:"Carbone",type:"number",tags:["Stock C/m²", "Stockage carbone Stock,C (par m²)", "Stock,C (par m²)", "stockage carbone par m²", "stock carbone par m²"] ,presence:false},
  {key:"ic_lot_1",label:"IC composants lot 1",family:"Carbone",type:"number",tags:["IC composants lot 1", "IC lot 1", "lot 1 IC composants"] ,presence:false},
  {key:"ic_lot_2",label:"IC composants lot 2",family:"Carbone",type:"number",tags:["IC composants lot 2", "IC lot 2", "lot 2 IC composants"] ,presence:false},
  {key:"ic_lot_3",label:"IC composants lot 3",family:"Carbone",type:"number",tags:["IC composants lot 3", "IC lot 3", "lot 3 IC composants"] ,presence:false},
  {key:"ic_lot_4",label:"IC composants lot 4",family:"Carbone",type:"number",tags:["IC composants lot 4", "IC lot 4", "lot 4 IC composants"] ,presence:false},
  {key:"ic_lot_5",label:"IC composants lot 5",family:"Carbone",type:"number",tags:["IC composants lot 5", "IC lot 5", "lot 5 IC composants"] ,presence:false},
  {key:"ic_lot_6",label:"IC composants lot 6",family:"Carbone",type:"number",tags:["IC composants lot 6", "IC lot 6", "lot 6 IC composants"] ,presence:false},
  {key:"ic_lot_7",label:"IC composants lot 7",family:"Carbone",type:"number",tags:["IC composants lot 7", "IC lot 7", "lot 7 IC composants"] ,presence:false},
  {key:"ic_lot_8",label:"IC composants lot 8",family:"Carbone",type:"number",tags:["IC composants lot 8", "IC lot 8", "lot 8 IC composants"] ,presence:false},
  {key:"ic_lot_9",label:"IC composants lot 9",family:"Carbone",type:"number",tags:["IC composants lot 9", "IC lot 9", "lot 9 IC composants"] ,presence:false},
  {key:"ic_lot_10",label:"IC composants lot 10",family:"Carbone",type:"number",tags:["IC composants lot 10", "IC lot 10", "lot 10 IC composants"] ,presence:false},
  {key:"ic_lot_11",label:"IC composants lot 11",family:"Carbone",type:"number",tags:["IC composants lot 11", "IC lot 11", "lot 11 IC composants"] ,presence:false},
  {key:"ic_lot_12",label:"IC composants lot 12",family:"Carbone",type:"number",tags:["IC composants lot 12", "IC lot 12", "lot 12 IC composants"] ,presence:false},
  {key:"ic_lot_13",label:"IC composants lot 13",family:"Carbone",type:"number",tags:["IC composants lot 13", "IC lot 13", "lot 13 IC composants"] ,presence:false},
  {key:"ic_energy",label:"IC énergie bâtiment",family:"Carbone",type:"number",tags:["IC énergie bâtiment", "IC énergie", "Icenergie", "énergie CE"] ,presence:false},
  {key:"ic_energy_heating",label:"IC énergie chauffage",family:"Carbone",type:"number",tags:["IC énergie chauffage", "IC chauffage"] ,presence:false},
  {key:"ic_energy_cooling",label:"IC énergie refroidissement",family:"Carbone",type:"number",tags:["IC énergie refroidissement", "IC refroidissement"] ,presence:false},
  {key:"ic_energy_ecs",label:"IC énergie ECS",family:"Carbone",type:"number",tags:["IC énergie ECS", "IC ECS"] ,presence:false},
  {key:"ic_energy_aux_vent",label:"IC énergie auxiliaires ventilation",family:"Carbone",type:"number",tags:["IC énergie auxiliaires ventilation", "IC auxiliaires ventilation"] ,presence:false},
  {key:"ic_energy_aux_dist",label:"IC énergie auxiliaires distribution",family:"Carbone",type:"number",tags:["IC énergie auxiliaires distribution", "IC auxiliaires distribution"] ,presence:false},
  {key:"ic_energy_mobility",label:"IC énergie déplacements",family:"Carbone",type:"number",tags:["IC énergie déplacements", "IC déplacements"] ,presence:false},
  {key:"dpe_energy_before",label:"DPE Énergie avant travaux",family:"DPE",type:"text",tags:["DPE Énergie avant travaux", "DPE énergie avant", "classe énergie avant"] ,presence:false},
  {key:"dpe_ges_before",label:"DPE GES avant travaux",family:"DPE",type:"text",tags:["DPE GES avant travaux", "DPE GES avant", "classe GES avant", "GES avant travaux"] ,presence:false},
  {key:"dpe_energy_after",label:"DPE Énergie après travaux final",family:"DPE",type:"text",tags:["DPE Énergie après travaux final", "DPE énergie après", "classe énergie après"] ,presence:false},
  {key:"dpe_ges_after",label:"DPE GES après travaux final",family:"DPE",type:"text",tags:["DPE GES après travaux final", "DPE GES après", "classe GES après"] ,presence:false},
  {key:"enr",label:"ENR oui/non",family:"ENR",type:"text",tags:["ENR oui/non", "ENR", "énergie renouvelable", "présence ENR"] ,presence:true},
  {key:"enr_type",label:"ENR type",family:"ENR",type:"text",tags:["ENR type", "type ENR", "type d’énergie renouvelable", "type énergie renouvelable"] ,presence:false},
  {key:"ic_construction",label:"IC construction",family:"Carbone",type:"number",tags:["IC construction", "Ic construction", "Icconstruction", "Ic_construction", "contribution construction"] ,presence:false},
  {key:"ic_construction_max",label:"IC construction Max",family:"Carbone",type:"number",tags:["IC construction Max", "Ic construction max", "Icconstruction_max", "Ic_construction_max"] ,presence:false},
  {key:"ic_construction_max_2028",label:"IC construction Max 2028",family:"Carbone",type:"number",tags:["IC construction Max 2028", "Ic construction max 2028", "Icconstruction_max 2028", "seuil 2028 Ic construction"] ,presence:false},
  {key:"ic_energy_max",label:"IC énergie Max",family:"Carbone",type:"number",tags:["IC énergie Max", "Ic énergie max", "Icenergie_max", "Ic_energie_max"] ,presence:false},
  {key:"ic_energy_max_2028",label:"IC énergie Max 2028",family:"Carbone",type:"number",tags:["IC énergie Max 2028", "Ic énergie max 2028", "Icenergie_max 2028", "seuil 2028 Ic énergie"] ,presence:false},
  // v2.3.11 — indicateurs Eges (méthode E+C- / BBCA Rénovation, kg CO2 eq/m² SDP) et leurs seuils.
  {key:"eges_pce",label:"Eges PCE",family:"Carbone",type:"number",tags:["Eges PCE", "EgesPCE", "Eges produits de construction et équipements"] ,presence:false},
  {key:"eges_pcena",label:"Eges PCENA",family:"Carbone",type:"number",tags:["Eges PCENA", "EgesPCENA", "Eges PCE non amortis"] ,presence:false},
  {key:"eges_energy",label:"Eges énergie",family:"Carbone",type:"number",tags:["Eges énergie", "Eges energie", "Eges consommations d’énergie"] ,presence:false},
  {key:"eges_site",label:"Eges chantier",family:"Carbone",type:"number",tags:["Eges chantier", "EgesChantier"] ,presence:false},
  {key:"eges_water",label:"Eges eau",family:"Carbone",type:"number",tags:["Eges eau", "EgesEau", "Eges consommations et rejets d’eau"] ,presence:false},
  {key:"eges_total",label:"Eges total",family:"Carbone",type:"number",tags:["Eges total", "Eges global"] ,presence:false},
  {key:"eges_pce_max",label:"Eges PCE Max",family:"Carbone",type:"number",tags:["Eges PCE Max", "Eges PCE max", "EgesPCE max"] ,presence:false},
  {key:"eges_pcena_max",label:"Eges PCENA Max",family:"Carbone",type:"number",tags:["Eges PCENA Max", "Eges PCENA max", "EgesPCENA max"] ,presence:false},
  {key:"eges_energy_max",label:"Eges énergie Max",family:"Carbone",type:"number",tags:["Eges énergie Max", "Eges énergie max", "Eges energie max"] ,presence:false},
  {key:"eges_site_max",label:"Eges chantier Max",family:"Carbone",type:"number",tags:["Eges chantier Max", "Eges chantier max", "EgesChantier max"] ,presence:false},
  {key:"eges_water_max",label:"Eges eau Max",family:"Carbone",type:"number",tags:["Eges eau Max", "Eges eau max", "EgesEau max"] ,presence:false},
  {key:"eges_total_max",label:"Eges total Max",family:"Carbone",type:"number",tags:["Eges total Max", "Eges total max"] ,presence:false},
  // v2.4.0 — colonne ajoutée en fin pour ne pas décaler l'ordre maître ; « Ventilation » reste l'état après travaux.
  {key:"ventilation_before",label:"Ventilation avant travaux",family:"Systèmes",type:"text",tags:["Ventilation avant travaux", "ventilation existante", "ventilation initiale", "système de ventilation initiale"] ,presence:false},
  // v2.4.0 — références de comparaison : en rénovation l'état initial s'il est calculé, sinon la référence du document ;
  // en neuf la référence. Le gain est recalculé sur cette base (voir applyComparisonBases, engine.js).
  {key:"ubat_ref",label:"Ubat Ref",family:"Performance énergétique",type:"number",tags:["Ubat Ref", "Ubatref", "Ubat référence", "Ubat de référence", "coefficient Ubat ref"] ,presence:false},
  {key:"ubat_gain",label:"Gain Ubat",family:"Performance énergétique",type:"number",tags:["Gain Ubat", "gain de Ubat", "gain UBat/UBatref", "gain UBat/UBatinit"] ,presence:false},
  {key:"ges",label:"GES après travaux (kgCO2/m²)",family:"Performance énergétique",type:"number",tags:["GES après travaux (kgCO2/m²)", "GES projet", "émissions de CO2 projet", "kgCO2/m² projet", "émissions GES projet"] ,presence:false},
  {key:"ges_before",label:"GES avant travaux (kgCO2/m²)",family:"Performance énergétique",type:"number",tags:["GES avant travaux (kgCO2/m²)", "GES initial", "émissions de CO2 état initial", "émissions GES état initial"] ,presence:false},
  {key:"ges_ref",label:"GES Ref",family:"Performance énergétique",type:"number",tags:["GES Ref", "GES référence", "émissions de CO2 de référence"] ,presence:false},
  {key:"ges_gain",label:"Gain GES",family:"Performance énergétique",type:"number",tags:["Gain GES", "gain émissions de CO2", "réduction GES"] ,presence:false},
  // v2.7.0 — perméabilité à l'air (notes de BE collées) ; ajoutée en fin d'export.
  {key:"q4pa_surf",label:"Q4Pa-surf (m³/h.m²)",family:"Performance énergétique",type:"number",tags:["Q4Pa-surf (m³/h.m²)", "Q4Pa-surf", "Q4 Pa-surf", "Q4Pa surf", "Q4 Pa surf"] ,presence:false},
  // v2.9.0 — adresse de l'opération (libellés du tableau Tous contrats) et position WGS84 issue du géocodage IGN (geocode.js).
  {key:"address",label:"Adresse",family:"Localisation",type:"text",tags:["Adresse", "Adresse de l'opération", "Adresse du projet", "Adresse du chantier", "Adresse du terrain", "Adresse opération"] ,presence:false},
  {key:"postcode",label:"Code postal",family:"Localisation",type:"text",tags:["Code postal", "Code postal de l'opération", "Code postal opération"] ,presence:false},
  {key:"city",label:"Ville",family:"Localisation",type:"text",tags:["Ville", "Commune", "Ville de l'opération", "Commune de l'opération"] ,presence:false},
  {key:"insee_code",label:"Code INSEE",family:"Localisation",type:"text",tags:["Code INSEE", "INSEE", "Code commune INSEE"] ,presence:false},
  {key:"latitude",label:"Latitude",family:"Localisation",type:"number",tags:["Latitude", "Latitude WGS84"] ,presence:false},
  {key:"longitude",label:"Longitude",family:"Localisation",type:"number",tags:["Longitude", "Longitude WGS84"] ,presence:false},
  {key:"geocode_precision",label:"Géolocalisation",family:"Localisation",type:"text",tags:["Géolocalisation", "Précision géolocalisation"] ,presence:false},
  // v2.10.0 — parois verticales distinguées : isolation par l’intérieur (ITI) et par l’extérieur (ITE), ajoutées en fin.
  {key:"wall_iti_insulation",label:"Parois verticales ITI type d’isolant",family:"Enveloppe",type:"text",tags:["Parois verticales ITI type d’isolant"] ,presence:false},
  {key:"wall_iti_thickness",label:"Parois verticales ITI épaisseur isolant",family:"Enveloppe",type:"number",tags:["Parois verticales ITI épaisseur isolant"] ,presence:false},
  {key:"wall_iti_r",label:"Parois verticales ITI R isolant",family:"Enveloppe",type:"number",tags:["Parois verticales ITI R isolant"] ,presence:false},
  {key:"wall_ite_insulation",label:"Parois verticales ITE type d’isolant",family:"Enveloppe",type:"text",tags:["Parois verticales ITE type d’isolant"] ,presence:false},
  {key:"wall_ite_thickness",label:"Parois verticales ITE épaisseur isolant",family:"Enveloppe",type:"number",tags:["Parois verticales ITE épaisseur isolant"] ,presence:false},
  {key:"wall_ite_r",label:"Parois verticales ITE R isolant",family:"Enveloppe",type:"number",tags:["Parois verticales ITE R isolant"] ,presence:false},
  // v2.12.1 — Oui / Non déduits des colonnes de détail (voir applyComparisonBases, engine.js), ajoutés en fin.
  {key:"wall_ite",label:"ITE",family:"Enveloppe",type:"text",tags:["ITE", "Isolation par l’extérieur (ITE)"] ,presence:false},
  {key:"wall_iti",label:"ITI",family:"Enveloppe",type:"text",tags:["ITI", "Isolation par l’intérieur (ITI)"] ,presence:false},
  {key:"fan_presence",label:"Brasseur d’air",family:"Confort d’été",type:"text",tags:["Brasseur d’air", "brasseur d'air", "brasseurs d’air"] ,presence:false},
  {key:"cooling_active",label:"Climatisation active",family:"Systèmes",type:"text",tags:["Climatisation active"] ,presence:false},
];
export const FIELD_MAP = Object.fromEntries(FIELD_DEFS.map(f=>[f.key,f]));
export const FIELD_TAGS = Object.fromEntries(FIELD_DEFS.map(f=>[f.key,[...f.tags]]));
export const FAMILIES = [...new Set(FIELD_DEFS.map(f=>f.family))];

export function normalizeFieldHeader(value=''){
  return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,' ').replace(/[^a-zA-Z0-9+&/,.-]+/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
}
const HEADER_LOOKUP=new Map();
for(const f of FIELD_DEFS) for(const tag of f.tags){ const n=normalizeFieldHeader(tag); if(n&&!HEADER_LOOKUP.has(n)) HEADER_LOOKUP.set(n,f.key); }

// V2.2.9 — compatibilité souple des exports Excel successifs.
// On conserve les intitulés historiques mais on accepte aussi les nouveaux noms
// de colonnes CRM / OPERATIONS sans créer de nouveaux champs ExtracTerre.
const HEADER_ALIASES={
  'numero du contrat':'contract_number',
  // v2.7.0 — collage libre (libellés courts des notes de BE)
  'sref ou srt':'shab','srt ou sref':'shab','sref':'shab','srt':'shab','cepnrmax':'cepnr_max','cep nr max':'cepnr_max','cepnr max':'cepnr_max','bbio max':'bbio_max','cep max':'cep_max',
  // v2.6.1 — tableaux d'opérations (import / collage) : en-têtes courts usuels.
  'numero de contrat':'contract_number','n de contrat':'contract_number','n contrat':'contract_number','numero contrat':'contract_number','contrat':'contract_number','no contrat':'contract_number',
  'n operation':'internal_code','numero d operation':'internal_code','n d operation':'internal_code','code operation':'internal_code',
  'societe':'owner_company','nom de la societe':'owner_company','societe moa':'owner_company','maitre d ouvrage societe':'owner_company','bailleur':'owner_company',
  'operation code interne':'internal_code',
  'statut':'contract_status',
  'operation etape':'stage',
  'opportunite accepte le':'case_accepted_date',
  'date de creation de l affaire':'case_creation_date',
  'date d activation':'contract_activation_date',
  'nom de la societe societe principale nom de la societe':'owner_main_company',
  'nom de la societe nom de la societe':'owner_company',
  'nom de la societe hierarchie':'owner_hierarchy',
  'opportunite nom de l affaire':'case_name',
  'nom de l operation':'operation_name',
  'departement de l operation':'department',
  'referentiel':'reference_name',
  'version':'reference_version',
  'opportunite montant ht':'case_amount_ht',
  'operation mentions':'mentions',
  'operation performance':'performance',
  'operation profil choisi':'selected_profile',
  'date de decision ap':'certification_ap_date',
  'date de decision de certification':'certification_cd_date',
  'operation evaluation code interne':'evaluation_internal_code',
  'operation evaluation statut':'evaluation_status',
  'operation avancement de l operation':'progress_status',
  'operation evaluation date de premiere reception du dossier':'evaluation_creation_date',
  'annee':'construction_year',
  'ecs apres travaux':'ecs',
  'refroidissement apres travaux':'cooling',
  'ventilation apres travaux':'ventilation',
  'ventilation avant travaux':'ventilation_before',
  'mode constructif':'structure',
  'planchers hauts structure':'roof_structure',
  'planchers hauts type isolant':'roof_insulation',
  'parois verticales type d isolant':'wall_insulation',
  'planchers bas type isolant':'floor_insulation',
  'menuiseries exterieures materiau':'window_material',
  'menuiseries exterieures vitrage':'window_glazing',
  'menuiseries exterieures occultations':'window_shading',
  'dh projet':'dh',
  'tic projet':'tic',
  'bbio projet':'bbio',
  'cep projet':'cep',
  'cep nr projet':'cepnr',
  'cep,nr projet':'cepnr',
  'cep nr max':'cepnr_max',
  'cep,nr max':'cepnr_max',
  'ubat initial':'ubat_before',
  'ubat ref':'ubat_ref',
  'gain ubat':'ubat_gain',
  'ges ref':'ges_ref',
  'gain ges':'ges_gain',
  'ubat projet':'ubat_after',
  'cep initial':'cep_before',
  'ic composants batiment':'ic_components',
  'dpe energie avant travaux':'dpe_energy_before',
  'dpe energie apres travaux final':'dpe_energy_after',
  'dpe ges avant travaux':'dpe_ges_before',
  'dpe ges apres travaux final':'dpe_ges_after'
};
const NORMALIZED_HEADER_ALIASES=new Map(Object.entries(HEADER_ALIASES).map(([k,v])=>[normalizeFieldHeader(k),v]));

const HEADER_STOPWORDS=new Set(['de','du','des','la','le','les','l','d','un','une','pour','operation','opportunite','certification','evaluation','societe','nom']);
function headerTokens(value=''){
  return normalizeFieldHeader(value).replace(/[,:/.-]+/g,' ').split(/\s+/).filter(t=>t&&t.length>1&&!HEADER_STOPWORDS.has(t));
}
function headerVariants(value=''){
  const n=normalizeFieldHeader(value),out=new Set([n]);
  const prefixes=['operation ','opportunite ','certification ','evaluation ','operation evaluation ','nom de la societe ','maitre d ouvrage ','affaire ','contrat '];
  for(const p of prefixes) if(n.startsWith(p)) out.add(n.slice(p.length).trim());
  out.add(n.replace(/\bde l operation\b/g,'').replace(/\bde la societe\b/g,'').replace(/\s+/g,' ').trim());
  return [...out].filter(Boolean);
}
const HEADER_CANDIDATES=[];
for(const f of FIELD_DEFS){
  const seen=new Set();
  for(const label of [f.label,...f.tags]) for(const variant of headerVariants(label)) if(variant&&!seen.has(variant)){seen.add(variant);HEADER_CANDIDATES.push({key:f.key,text:variant,tokens:headerTokens(variant)});}
}
function fuzzyHeaderMatch(header=''){
  const src=headerTokens(header); if(src.length<2)return null;
  const srcSet=new Set(src); let best=null,second=0;
  // Ces qualificatifs changent le sens métier. Un en-tête « max », « seuil 2028 »,
  // « avant », etc. ne doit jamais être rapproché d'un champ qui ne porte pas
  // le même qualificatif uniquement parce que le reste du libellé se ressemble.
  const semanticQualifiers=new Set(['max','maximum','min','minimum','seuil','initial','avant','apres','final','projet','ref','reference','2025','2028','2031']);
  const srcQual=[...srcSet].filter(t=>semanticQualifiers.has(t));
  for(const c of HEADER_CANDIDATES){
    if(!c.tokens.length)continue; const cand=new Set(c.tokens);
    if(srcQual.some(q=>!cand.has(q)))continue;
    const inter=[...srcSet].filter(t=>cand.has(t)).length;
    if(!inter)continue;
    const union=new Set([...srcSet,...cand]).size;
    const jacc=inter/Math.max(1,union),coverage=inter/Math.max(1,Math.min(srcSet.size,cand.size));
    const score=.58*coverage+.42*jacc;
    if(!best||score>best.score){second=best?.score||0;best={key:c.key,score};} else if(score>second)second=score;
  }
  if(!best||best.score<.84||(best.score-second)<.08)return null;
  return best;
}
export function matchFieldByHeaderDetailed(header=''){
  const normalized=normalizeFieldHeader(header);
  let key=HEADER_LOOKUP.get(normalized); if(key)return {def:FIELD_MAP[key],mode:'exact',score:1};
  key=NORMALIZED_HEADER_ALIASES.get(normalized); if(key)return {def:FIELD_MAP[key],mode:'alias',score:.99};
  for(const variant of headerVariants(header)){
    key=HEADER_LOOKUP.get(variant); if(key)return {def:FIELD_MAP[key],mode:'normalized',score:.97};
    key=NORMALIZED_HEADER_ALIASES.get(variant); if(key)return {def:FIELD_MAP[key],mode:'alias',score:.96};
  }
  const fuzzy=fuzzyHeaderMatch(header); return fuzzy?{def:FIELD_MAP[fuzzy.key],mode:'fuzzy',score:fuzzy.score}:null;
}
export function matchFieldByHeader(header=''){ return matchFieldByHeaderDetailed(header)?.def||null; }

const SOURCE_ADMIN=[DOC_TYPES.CONTRACT,DOC_TYPES.OPERATION_BOOKLET,DOC_TYPES.DESIGN_REPORT,DOC_TYPES.MANUAL];
const SOURCE_CERT=[DOC_TYPES.CONTRACT,DOC_TYPES.OPERATION_BOOKLET,DOC_TYPES.REQUIREMENTS,DOC_TYPES.ENV_REPORT,DOC_TYPES.MANUAL];
const SOURCE_LEVELS=[DOC_TYPES.CONTRACT,DOC_TYPES.OPERATION_BOOKLET,DOC_TYPES.ENV_REPORT,DOC_TYPES.REQUIREMENTS,DOC_TYPES.MANUAL];
const SOURCE_PROGRAM=[DOC_TYPES.CONTRACT,DOC_TYPES.OPERATION_BOOKLET,DOC_TYPES.PROJECT_DESCRIPTION,DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.THERMAL,DOC_TYPES.MANUAL];
const SOURCE_PROJECT_META=[DOC_TYPES.CONTRACT,DOC_TYPES.OPERATION_BOOKLET,DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSENV,DOC_TYPES.PLAN,DOC_TYPES.NOTICE,DOC_TYPES.MANUAL];
// v2.3.11 — les études RT existant décrivent l'enveloppe projetée des rénovations : source principale, après l'étude thermique.
const SOURCE_ENVELOPE=[DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.RSEE_RE2020,DOC_TYPES.THERMAL,DOC_TYPES.RT_EXISTING,DOC_TYPES.CCTP,DOC_TYPES.DPGF,DOC_TYPES.MANUAL];
const SOURCE_SYSTEMS=[DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.RSEE_RE2020,DOC_TYPES.THERMAL,DOC_TYPES.RT_EXISTING,DOC_TYPES.CCTP,DOC_TYPES.DPGF,DOC_TYPES.DIAGNOSTIC,DOC_TYPES.MANUAL];
const SOURCE_UBAT_CEP=[DOC_TYPES.RT_EXISTING,DOC_TYPES.THERMAL,DOC_TYPES.RT2012,DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSET_RE2020,DOC_TYPES.MANUAL];
const SOURCE_ENR=[DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.THERMAL,DOC_TYPES.RT_EXISTING,DOC_TYPES.MANUAL];
const ordered=(types,secondary=[])=>({main:[...types],secondary:[...secondary],forbidden:[]});
export const DEFAULT_SOURCE_RULES={};
for(const key of ["internal_code", "operation_name", "contract_status", "evaluation_status", "case_stage", "client_program_name", "owner_company", "owner_main_company", "owner_hierarchy", "stage", "creation_date", "case_name", "case_creation_date", "case_accepted_date", "case_amount_ht", "contract_number", "contract_creation_date", "contract_activation_date", "order_amount_ht", "evaluation_internal_code", "evaluation_creation_date", "certification_ap_date", "certification_cd_date"]) DEFAULT_SOURCE_RULES[key]=ordered(SOURCE_ADMIN);
for(const key of ["work_type", "housing_individual_scattered", "housing_grouped_units", "housing_grouped_buildings", "housing_collective_units", "housing_collective_buildings", "housing_community_units", "housing_uncertified", "housing_total", "building_total"]) DEFAULT_SOURCE_RULES[key]=ordered(SOURCE_PROGRAM);
for(const key of ["reference_name", "reference_version", "mentions", "performance", "selected_profile", "built_before_1948", "built_after_1948", "renovation", "anru_zone", "no_mention", "environmental_performance", "mention_building_performance", "mention_bee_plus", "mention_tfpb", "mention_ec", "derogation_ec", "mention_bbca", "derogation_bbca", "mention_neutrality_contribution", "mention_effinergie", "effinergie_energy_carbon_level", "mention_biosourced_building", "derogation_biosourced", "mention_habitat_quality", "mention_charge_assessment", "mention_buildability_bonus", "mention_air_quality", "mention_acoustic", "mention_circular_economy", "mention_eu_taxonomy", "mention_zero_carbon", "mention_biodiversity", "specific_profile"]) DEFAULT_SOURCE_RULES[key]=ordered(SOURCE_CERT);
// v2.3.9 — une calculette BBCA (étude carbone) atteste la démarche de labellisation BBCA : source secondaire.
DEFAULT_SOURCE_RULES.mention_bbca=ordered(SOURCE_CERT,[DOC_TYPES.CARBON]);
for(const key of ["dpe_ges_label", "energy_level", "passive_level", "cep_level", "cepnr_level", "bbio_level", "ic_construction_level", "ic_energy_level", "enhanced_performance", "biosourced_2013"]) DEFAULT_SOURCE_RULES[key]=ordered(SOURCE_LEVELS);
for(const key of ["department", "progress_status", "project", "operation", "building"]) DEFAULT_SOURCE_RULES[key]=ordered(SOURCE_PROJECT_META);
// Une étude thermique/Bao peut porter un département explicite fiable ; elle reste en secours derrière les sources projet validées.
DEFAULT_SOURCE_RULES.department=ordered(SOURCE_PROJECT_META,[DOC_TYPES.THERMAL,DOC_TYPES.RT_EXISTING,DOC_TYPES.DIAGNOSTIC]);
for(const key of ["structure", "roof_structure", "roof_insulation", "roof_insulation_thickness", "roof_insulation_r", "wall_structure", "wall_insulation", "wall_insulation_thickness", "wall_insulation_r", "wall_iti_insulation", "wall_iti_thickness", "wall_iti_r", "wall_ite_insulation", "wall_ite_thickness", "wall_ite_r", "floor_structure", "floor_insulation", "floor_insulation_thickness", "floor_insulation_r", "window_material", "window_glazing", "window_shading"]) DEFAULT_SOURCE_RULES[key]=ordered(SOURCE_ENVELOPE);
// v2.3.8 — le tableau « Données techniques » du RSEnv décrit la nature de la structure et des isolants (pas les
// épaisseurs ni les R) : il complète l'enveloppe, en dernière position avant la saisie manuelle.
for(const key of ["structure", "roof_structure", "roof_insulation", "wall_structure", "wall_insulation", "wall_iti_insulation", "wall_ite_insulation", "floor_structure", "floor_insulation", "window_material", "window_shading"]) DEFAULT_SOURCE_RULES[key]=ordered([...SOURCE_ENVELOPE.filter(x=>x!==DOC_TYPES.MANUAL),DOC_TYPES.RSENV,DOC_TYPES.MANUAL]);
for(const key of ["heating_vector_before", "heating_vector_after", "heating_mode_after", "ecs_vector_before", "ecs_vector_after", "ecs", "cooling", "ventilation", "ventilation_before"]) DEFAULT_SOURCE_RULES[key]=ordered(SOURCE_SYSTEMS);
for(const key of ["ubat_before", "ubat_after", "cep_before", "cep_after_final", "ubat_ref", "ubat_gain", "ges", "ges_before", "ges_ref", "ges_gain"]) DEFAULT_SOURCE_RULES[key]=ordered(SOURCE_UBAT_CEP);
for(const key of ["enr", "enr_type"]) DEFAULT_SOURCE_RULES[key]=ordered(SOURCE_ENR);
// v2.9.0 — adresse : sources projet d'abord ; une pièce technique qui cite explicitement « Adresse de l'opération » complète.
for(const key of ["address", "postcode", "city"]) DEFAULT_SOURCE_RULES[key]=ordered([...SOURCE_PROJECT_META,DOC_TYPES.PERMIT,DOC_TYPES.PROJECT_DESCRIPTION],[DOC_TYPES.THERMAL,DOC_TYPES.RT_EXISTING,DOC_TYPES.DIAGNOSTIC,DOC_TYPES.DPE,DOC_TYPES.CCTP,DOC_TYPES.DESIGN_REPORT,DOC_TYPES.ENV_REPORT,DOC_TYPES.CARBON,DOC_TYPES.AIRTIGHTNESS]);
for(const key of ["insee_code", "latitude", "longitude", "geocode_precision"]) DEFAULT_SOURCE_RULES[key]=ordered([DOC_TYPES.CONTRACT,DOC_TYPES.OPERATION_BOOKLET,DOC_TYPES.MANUAL]);
for(const key of ['housing_count']) DEFAULT_SOURCE_RULES[key]=ordered(SOURCE_PROGRAM,[DOC_TYPES.RT_EXISTING,DOC_TYPES.CARBON]);
DEFAULT_SOURCE_RULES.shab=ordered([DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.THERMAL,DOC_TYPES.SURFACE,DOC_TYPES.PLAN,DOC_TYPES.RSENV,DOC_TYPES.MANUAL],[DOC_TYPES.RT_EXISTING,DOC_TYPES.NOTICE,DOC_TYPES.PERMIT,DOC_TYPES.CARBON]);
DEFAULT_SOURCE_RULES.housing_typologies=ordered([DOC_TYPES.CONTRACT,DOC_TYPES.OPERATION_BOOKLET,DOC_TYPES.PROJECT_DESCRIPTION,DOC_TYPES.SURFACE,DOC_TYPES.PLAN,DOC_TYPES.NOTICE,DOC_TYPES.MANUAL]);
DEFAULT_SOURCE_RULES.construction_year=ordered([DOC_TYPES.CONTRACT,DOC_TYPES.OPERATION_BOOKLET,DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSENV,DOC_TYPES.PLAN,DOC_TYPES.NOTICE,DOC_TYPES.RT_EXISTING,DOC_TYPES.DIAGNOSTIC,DOC_TYPES.MANUAL]);
// v2.36.2 — règle métier : Salesforce d'abord (prime partout), sinon le DH se lit dans le RSET (RSEE : sa partie RSET) ;
// l'étude thermique n'est qu'un secours quand aucun RSET n'est lu.
// v3.5.1 — exigence Prestaterre : le DH n'est jamais lu dans un RSEE (PDF ou XML, RE2020 ou E+C-) ; un RSET XML reste une source ; les études RT (RT2012, RT existant)
// et E+C- n'ont pas de DH. Voir dhSourceAllowed (engine.js).
for(const key of ['dh','dh_zt','dh_znt','dh_max']) DEFAULT_SOURCE_RULES[key]={main:[DOC_TYPES.RSET_RE2020,DOC_TYPES.MANUAL],secondary:[DOC_TYPES.THERMAL],forbidden:[DOC_TYPES.RSEE_RE2020,DOC_TYPES.RT2012,DOC_TYPES.RT_EXISTING]};
for(const key of ['tic','tic_ref']) DEFAULT_SOURCE_RULES[key]=ordered([DOC_TYPES.RT2012,DOC_TYPES.RT_EXISTING,DOC_TYPES.THERMAL,DOC_TYPES.MANUAL]);
// v2.3.20 — une étude RT existant (Th-C-E ex) déclare explicitement ses zones traversantes, comme une étude thermique.
for(const key of ['cross_ventilated','non_cross_ventilated','fan_count','fan_type','fan_presence']) DEFAULT_SOURCE_RULES[key]=ordered([DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.THERMAL,DOC_TYPES.RT_EXISTING,DOC_TYPES.PLAN,DOC_TYPES.CCTP,DOC_TYPES.MANUAL],[DOC_TYPES.NOTICE]);
for(const key of ['bbio','bbio_max','bbio_gain','cep','cep_max','cep_gain','cepnr','cepnr_max','cepnr_gain']) DEFAULT_SOURCE_RULES[key]=ordered([DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.THERMAL,DOC_TYPES.MANUAL],[DOC_TYPES.RSENV,DOC_TYPES.RT_EXISTING,DOC_TYPES.CARBON,DOC_TYPES.DIAGNOSTIC]);
// v2.3.19 — rénovation : l'étude RT existant est l'étude réglementaire du projet ; elle devient source principale du Cep,
// du Cep max et du gain Cep (classée après RSEE / RSET / RT2012 / étude thermique, qui priment s'ils sont présents).
export const LEGACY_SOURCE_RULES={};
for(const key of ['cep','cep_max','cep_gain']){ LEGACY_SOURCE_RULES[key]=structuredClone(DEFAULT_SOURCE_RULES[key]); DEFAULT_SOURCE_RULES[key]=ordered([DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.THERMAL,DOC_TYPES.RT_EXISTING,DOC_TYPES.MANUAL],[DOC_TYPES.RSENV,DOC_TYPES.CARBON,DOC_TYPES.DIAGNOSTIC]); }
for(const key of ['cep_cooling','cep_lighting','cep_aux_vent','cep_aux_dist','cep_mobility','cep_electricity','cep_gas','cep_district','cep_biomass']) DEFAULT_SOURCE_RULES[key]=ordered([DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSET_RE2020,DOC_TYPES.RT2012,DOC_TYPES.THERMAL,DOC_TYPES.RT_EXISTING,DOC_TYPES.MANUAL],[DOC_TYPES.DIAGNOSTIC]);
for(const key of ['ic_components','ic_site','ic_lot_1','ic_lot_2','ic_lot_3','ic_lot_4','ic_lot_5','ic_lot_6','ic_lot_7','ic_lot_8','ic_lot_9','ic_lot_10','ic_lot_11','ic_lot_12','ic_lot_13','ic_energy','ic_energy_heating','ic_energy_cooling','ic_energy_ecs','ic_energy_aux_vent','ic_energy_aux_dist','ic_energy_mobility']) DEFAULT_SOURCE_RULES[key]=ordered([DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSENV,DOC_TYPES.CARBON,DOC_TYPES.RSET_RE2020,DOC_TYPES.MANUAL],[DOC_TYPES.THERMAL]);
for(const key of ['ic_construction','ic_construction_max','ic_construction_max_2028']) DEFAULT_SOURCE_RULES[key]=ordered([DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSENV,DOC_TYPES.CARBON,DOC_TYPES.MANUAL]);
// v2.3.11 — Eges : études carbone (BBCA Rénovation, E+C-) et RSEnv.
for(const key of ['eges_pce','eges_pcena','eges_energy','eges_site','eges_water','eges_total']) for(const k of [key,key+'_max']) DEFAULT_SOURCE_RULES[k]=ordered([DOC_TYPES.CARBON,DOC_TYPES.RSENV,DOC_TYPES.RSEE_RE2020,DOC_TYPES.MANUAL]);
// Ic énergie max : également publié par les sorties thermiques RE2020 (RSET, synthèses logiciel).
for(const key of ['ic_energy_max','ic_energy_max_2028']) DEFAULT_SOURCE_RULES[key]=ordered([DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSENV,DOC_TYPES.CARBON,DOC_TYPES.RSET_RE2020,DOC_TYPES.THERMAL,DOC_TYPES.MANUAL]);
DEFAULT_SOURCE_RULES.stock_c_per_m2=ordered([DOC_TYPES.RSEE_RE2020,DOC_TYPES.RSENV,DOC_TYPES.CARBON,DOC_TYPES.MANUAL]);
for(const key of ['dpe_energy_before','dpe_ges_before','dpe_energy_after','dpe_ges_after']) DEFAULT_SOURCE_RULES[key]=ordered([DOC_TYPES.DPE,DOC_TYPES.DIAGNOSTIC,DOC_TYPES.RT_EXISTING,DOC_TYPES.THERMAL,DOC_TYPES.MANUAL]);
// v2.4.0 — le DPE décrit l'énergie de chauffage et d'ECS de l'état visité (source principale de l'état avant travaux),
// et sert de secours pour les systèmes, la surface et la période de construction.
for(const key of ['heating_vector_before','ecs_vector_before','ventilation_before']) DEFAULT_SOURCE_RULES[key].main.push(DOC_TYPES.DPE);
// v2.4.0 — en rénovation, l'étude RT existant donne la surface de l'étude (SHAB / Sref) : source principale de la surface.
DEFAULT_SOURCE_RULES.shab.main.splice(DEFAULT_SOURCE_RULES.shab.main.length-1,0,DOC_TYPES.RT_EXISTING); DEFAULT_SOURCE_RULES.shab.secondary=DEFAULT_SOURCE_RULES.shab.secondary.filter(t=>t!==DOC_TYPES.RT_EXISTING);
for(const key of ['heating_vector_after','heating_mode_after','ecs_vector_after','ecs','ventilation','shab','construction_year','built_before_1948','built_after_1948','housing_typologies']) DEFAULT_SOURCE_RULES[key].secondary.push(DOC_TYPES.DPE);
// v2.5.0 — le questionnaire financier Prestaterre rappelle le code opération et le n° de contrat : source secondaire.
for(const key of ['internal_code','contract_number']) DEFAULT_SOURCE_RULES[key].secondary.push(DOC_TYPES.FINANCIAL);
const ALL=Object.values(DOC_TYPES).filter(x=>x!==DOC_TYPES.UNKNOWN);
for(const f of FIELD_DEFS) if(!DEFAULT_SOURCE_RULES[f.key]) DEFAULT_SOURCE_RULES[f.key]=ordered([...ALL.filter(x=>x!==DOC_TYPES.MANUAL),DOC_TYPES.MANUAL]);

// v3.0.4 — règle D (validée 17/11/2026) : sources principales où la donnée n'apparaît presque jamais (< 1 % des documents
// de ce type et < 2 % des opérations, sur 21 317 documents lus de 647 opérations) passées en source secondaire : elles ne
// servent plus qu'en dernier recours. Les règles personnalisées par l'utilisateur ne sont pas touchées. Corpus surtout neuf :
// RT Existant et champs de rénovation (avant travaux, Ubat, DPE, Cep final, traversant) exclus, à revoir sur des rénovations.
export const SOURCE_DEMOTIONS_V2={"department":["Contrat","Plan architectural"],"project":["RT2012","RSENV / RSNV"],"operation":["RT2012","RSENV / RSNV","Plan architectural"],"building":["Contrat","RT2012","RSENV / RSNV","Plan architectural"],"roof_structure":["RSENV / RSNV"],"wall_structure":["RSENV / RSNV"],"floor_insulation":["DPGF"],"floor_insulation_thickness":["DPGF"],"floor_insulation_r":["DPGF"],"window_material":["RSENV / RSNV"],"window_shading":["RSENV / RSNV"],"enr":["RSEE RE2020"],"enr_type":["RSEE RE2020"],"address":["Plan architectural","Permis / pièce administrative","Descriptif du projet"],"postcode":["Plan architectural","Permis / pièce administrative","Descriptif du projet"],"city":["Plan architectural","Permis / pièce administrative","Descriptif du projet"],"housing_typologies":["Contrat","Descriptif du projet"],"construction_year":["RSET RE2020","RT2012","RSEE RE2020","RSENV / RSNV","Plan architectural"],"cepnr":["RT2012"],"cepnr_max":["RT2012"],"cepnr_gain":["RT2012"],"cep_mobility":["RT2012"],"cep_electricity":["Étude thermique"],"cep_gas":["Étude thermique"],"cep_district":["Étude thermique"],"cep_biomass":["Étude thermique"],"ic_energy_heating":["RSENV / RSNV"],"ic_energy_cooling":["RSENV / RSNV"],"ic_energy_ecs":["RSENV / RSNV"],"ic_energy_aux_vent":["RSENV / RSNV"],"ic_energy_aux_dist":["RSENV / RSNV"],"ic_energy_mobility":["RSENV / RSNV","Étude carbone / ACV"],"eges_pce_max":["RSENV / RSNV"],"eges_energy":["RSENV / RSNV"],"eges_site":["RSENV / RSNV"],"eges_water":["RSENV / RSNV"],"eges_total_max":["RSENV / RSNV"]};
for(const [key,types] of Object.entries(SOURCE_DEMOTIONS_V2)){ const r=DEFAULT_SOURCE_RULES[key]; if(!r) continue;
  if(!LEGACY_SOURCE_RULES[key]) LEGACY_SOURCE_RULES[key]=structuredClone(r);
  for(const t of types){ const i=r.main.indexOf(t); if(i<0) continue; r.main.splice(i,1); if(!r.secondary.includes(t)) r.secondary.push(t); } }
export const REQUIRED_RE2020_RSET_FIELDS = ['housing_count','shab','bbio','bbio_max','cep','cep_max','cepnr','cepnr_max','dh'];
export const REQUIRED_RT2012_RSET_FIELDS = ['housing_count','shab','bbio','bbio_max','cep','cep_max','tic','tic_ref'];
export const REQUIRED_RSET_FIELDS = REQUIRED_RE2020_RSET_FIELDS;

function normAlias(s){ return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(); }
function rxEscape(s){ return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+'); }
function aliasRegex(aliases){ return new RegExp(`\\b(?:${aliases.map(a=>rxEscape(normAlias(a))).join('|')})\\b`,'i'); }
const pair=(canon,aliases)=>[canon,aliasRegex(aliases)];

export const MATERIALS = [
  pair('PSE graphité',['pse graphité','pse graphite','pregymax','doublissimo 32','placomur 32','polystyrène expansé graphité','polystyrene expanse graphite','neopor','gris graphite']),
  pair('Laine de roche',['laine de roche','ldr','rockwool','rockfacade','rockmur','rockplus','rocksol','rockfeu','alpharock','mb rock','redair','jetrock','rockair','ecorock']),
  pair('Laine de verre',['laine de verre','ldv','lv','l.v.','glass wool','gr 32','gr32','isoconfort','isomob','ibr','ursa glasswool','ki fit','ki-fit','comblissimo']),
  pair('Laine minérale',['laine minérale','laine minerale','lm projetée','lm projetee','lm soufflée','lm soufflee','mineral wool','laine minerale semi rigide','fibrexpan']),
  pair('PSE',['pse','polystyrène expansé','polystyrene expanse','eps','doublissimo','placomur','pregytherm','prégytherm','polyplac','knauf therm','therm th','therm itex','webertherm pse','unicell','cellomur']),
  pair('XPS',['xps','polystyrène extrudé','polystyrene extrude','styrodur','jackodur','ursa xps','soprema xps']),
  pair('PIR',['pir','polyisocyanurate','eurothane','powerwall','powerdeck','eurosol','fitforall','efisol','kingspan kooltherm']),
  pair('PUR',['pur','polyuréthane','polyurethane','mousse polyurethane','mousse pu','projection polyurethane','tms','tms mf si','tms gf si','unilin utherm','utherm','efigreen','efigreen duo','efigreen duo +']),
  pair('Mousse phénolique',['mousse phénolique','mousse phenolique','phenolic foam','kooltherm']),
  pair('Mousse résolique',['mousse résolique','mousse resolique','résol','resol']),
  pair('Fibre de bois',['fibre de bois','laine de bois','wood fibre','steico','pavatex','isonat','flex 55','steicoflex','steico protect','steico therm','pavaflex']),
  pair('Ouate de cellulose',['ouate de cellulose','cellulose','isocell','igloo cellulose','ouate insufflée','ouate insufflee','ouate soufflée','ouate soufflee']),
  pair('Liège',['liège expansé','liege expanse','liège','liege','cork','amorim cork','icb']),
  pair('Chanvre',['chanvre','laine de chanvre','biofib chanvre','biofib trio','hemp']),
  pair('Lin',['laine de lin','fibre de lin','lin isolant']),
  pair('Coton recyclé',['coton recyclé','coton recycle','métisse','metisse','textile recyclé','textile recycle']),
  pair('Laine de mouton',['laine de mouton','wool insulation']),
  pair('Paille',['paille','bottes de paille','straw bale']),
  pair('Béton de chanvre',['béton de chanvre','beton de chanvre','hempcrete']),
  pair('Verre cellulaire',['verre cellulaire','foamglas','cellular glass']),
  pair('Perlite',['perlite','perlite expansée','perlite expansee']),
  pair('Vermiculite',['vermiculite','vermiculite expansée','vermiculite expansee']),
  pair('Aérogel',['aérogel','aerogel','spaceloft']),
  pair('Isolant sous vide',['panneau sous vide','isolant sous vide','vip','vacuum insulation','deck-vq'])
];

export const STRUCTURES = [
  pair('Béton banché',['béton banché','beton banche','voile banché','voile banche','mur banché','mur banche']),
  pair('Béton armé',['béton armé','beton arme','voile béton','voile beton','mur béton','mur beton','dalle béton armé','dalle beton arme']),
  pair('Bloc béton / parpaing',['bloc béton','bloc beton','parpaing','agglo','aggloméré de béton','agglomere de beton','bloc creux béton','bloc creux beton','easytherm','easy therm','air bloc','air’bloc',"air'bloc",'technibloc']),
  pair('Brique terre cuite',['brique terre cuite','brique creuse','brique alvéolaire','brique alveolaire','porotherm','bio bric','monomur','brique bgv','bgv thermo']),
  // v3.5.1 — « Mur extérieur Brique 200 » (étude thermique) : brique seule reconnue (après les briques nommées).
  pair('Brique',['brique pleine','maçonnerie brique','maconnerie brique','brique','briques']),
  pair('Béton cellulaire',['béton cellulaire','beton cellulaire','siporex','ytong']),
  pair('Pierre de taille',['pierre de taille']),
  pair('Meulière',['meulière','meuliere']),
  pair('Pierre',['pierre dure','moellon','moellons','maçonnerie pierre','maconnerie pierre']),
  pair('Pans de bois',['pan de bois','pans de bois','colombage','torchis']),
  pair('Ossature bois',['ossature bois','mur ossature bois','mob','montants bois','structure bois']),
  pair('CLT',['clt','bois lamellé croisé','bois lamelle croise','cross laminated timber','panneau bois massif']),
  pair('Structure métallique',['ossature métallique','ossature metallique','structure métallique','structure metallique','structure acier','montants acier','profil acier']),
  pair('Façade légère',['façade légère','facade legere','mur rideau','façade rideau','facade rideau','curtain wall']),
  pair('Prédalle',['prédalle','predalle','prédalles','predalles']),
  pair('Poutrelles-hourdis',['poutrelles hourdis','poutrelle hourdis','hourdis','entrevous béton','entrevous beton','entrevous polystyrène','entrevous polystyrene']),
  pair('Plancher bois',['plancher bois','solivage bois','solives bois','dalle bois']),
  pair('Bac acier collaborant',['bac acier collaborant','plancher collaborant','bac collaborant']),
  pair('Éléments préfabriqués',['éléments préfabriqués','elements prefabriques','préfabrication béton','prefabrication beton'])
];

// v3.5.1 — Enveloppe : structure, planchers hauts, planchers bas, parois verticales prennent une valeur de la liste Prestaterre
// (Béton armé, Maçonnerie, Acier, Bois, Mixte). Le détail lu (« Brique terre cuite », « Poutrelles-hourdis »…) reste dans la note
// de provenance. Une valeur qui n'est pas un système porteur (« Façade légère », « Toiture terrasse ») n'est pas retenue.
export const STRUCTURE_CLASSES=['Béton armé','Maçonnerie','Acier','Bois','Mixte'];
export const STRUCTURE_CLASS_FIELDS=new Set(['structure','roof_structure','floor_structure','wall_structure']);
export function structuralClass(value){
  const s=String(value??'').replace(/œ/gi,'oe').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(!s.trim()) return null;
  for(const c of STRUCTURE_CLASSES) if(s.trim()===c.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()) return c;
  // Mixte : association de deux matériaux nommée (bois-béton, acier-béton, plancher collaborant).
  if(/\bmixte\b|bois[\s/-]+beton|beton[\s/-]+bois|acier[\s/-]+beton|beton[\s/-]+acier|metal[\s/-]+beton|collaborant/.test(s)) return 'Mixte';
  if(/beton\s+cellulaire|siporex|ytong|maconnerie|parpaing|agglo|bloc\s+(?:creux\s+)?beton|\bblocs?\b|\bbriques?\b|monomur|porotherm|terre\s+cuite|pierre|moellon|meuliere/.test(s)) return 'Maçonnerie';
  if(/ossature\s+bois|\bmob\b|\bclt\b|lamelle|pans?\s+de\s+bois|colombage|plancher\s+bois|solive|\bbois\b/.test(s)) return 'Bois';
  if(/metalli|\bacier\b|charpente\s+metal|poutrelles?\s+acier|\bipn\b|\bhea\b/.test(s)) return 'Acier';
  if(/beton|banche|voile|predalle|hourdis|dalle|prefabri/.test(s)) return 'Béton armé';
  return null;
}

export const HVAC = {
  vectors:[
    pair('Réseau de chaleur urbain',['rcu','réseau de chaleur','reseau de chaleur','chauffage urbain','sous-station','sous station']),
    pair('Bois / biomasse',['bois énergie','bois energie','biomasse','granulés','granules','pellets','plaquettes bois']),
    pair('Géothermie',['géothermie','geothermie','géothermique','geothermique']),
    pair('Fioul',['fioul','fuel domestique','mazout']),
    pair('Gaz',['gaz naturel','gaz de ville','gaz propane','propane','gaz']),
    pair('Électricité',['électricité','electricite','électrique','electrique','effet joule']),
    pair('Solaire',['solaire thermique','solaire']),
    pair('Hybride',['hybride','bi-énergie','bi energie','bivalent'])
  ],
  heating:[
    // v2.16.0 — PAC + chaudière gaz sur la même installation (« PAC APTAE 40 + Chaudière gaz VARFREE », « PAC hybride »).
    ['Hybride (PAC + gaz)',/\b(?:pac|pompes?\s+[aà]\s+chaleur)\b[^|\n]{0,60}\+\s*chaudi[eè]res?\s+(?:[aà]\s+)?gaz|\bchaudi[eè]res?\s+(?:[aà]\s+)?gaz\b[^|\n]{0,60}\+\s*(?:pac|pompes?\s+[aà]\s+chaleur)\b|\b(?:pac|pompes?\s+[aà]\s+chaleur)\s+hybrides?\b/i],
    pair('PAC air/eau',['pac air/eau','pompe à chaleur air/eau','pompe a chaleur air/eau','pac aérothermique air eau','pac aerothermique air eau']),
    pair('PAC air/air',['pac air/air','pompe à chaleur air/air','pompe a chaleur air/air','split','multi-split','multisplit']),
    pair('PAC eau/eau',['pac eau/eau','pompe à chaleur eau/eau','pompe a chaleur eau/eau']),
    pair('PAC géothermique',['pac géothermique','pac geothermique','pompe à chaleur géothermique','pompe a chaleur geothermique','sondes géothermiques','sondes geothermiques']),
    pair('Chaudière condensation',['chaudière gaz condensation','chaudiere gaz condensation','chaudière gaz à condensation','chaudiere gaz a condensation','gaz condensation','chaudière à condensation','chaudiere a condensation','chaudière condensation','chaudiere condensation']),
    pair('Chaudière gaz',['chaudière gaz','chaudiere gaz','générateur gaz','generateur gaz']),
    pair('Chaudière biomasse',['chaudière biomasse','chaudiere biomasse','chaudière bois','chaudiere bois','chaudière granulés','chaudiere granules']),
    pair('Poêle',['poêle à bois','poele a bois','poêle à granulés','poele a granules','poêle','poele']),
    pair('Chauffage électrique direct',['convecteur électrique','convecteur electrique','radiateur électrique','radiateur electrique','panneau rayonnant','effet joule','plinthe électrique','plinthe electrique']),
    pair('Réseau de chaleur',['réseau de chaleur','reseau de chaleur','rcu','chauffage urbain','sous-station','sous station']),
    pair('DRV/VRV',['drv','vrv','débit de réfrigérant variable','debit de refrigerant variable']),
    pair('Plancher chauffant',['plancher chauffant','plancher basse température','plancher basse temperature']),
    pair('Radiateurs eau chaude',['radiateurs eau chaude','radiateur eau chaude','émetteurs eau chaude','emetteurs eau chaude']),
    pair('Ventilo-convecteurs',['ventilo-convecteur','ventilo convecteur','fan coil','fancoil'])
  ],
  ecs:[
    pair('Chauffe-eau thermodynamique',['cet','chauffe-eau thermodynamique','chauffe eau thermodynamique','ballon thermodynamique','chauffe-eau thermodynamique individuel']),
    pair('Ballon électrique',['ballon électrique','ballon electrique','chauffe-eau électrique','chauffe eau electrique','chauffe eau élec','chauffe-eau élec','chauffe eau elec','chauffe-eau elec','cumulus','préparateur électrique','preparateur electrique']),
    pair('Solaire thermique',['solaire thermique','ecs solaire','chauffe-eau solaire','chauffe eau solaire','cesi']),
    pair('Réseau de chaleur',['réseau de chaleur','reseau de chaleur','rcu','sous-station','sous station']),
    pair('Chaudière',['chaudière','chaudiere','préparateur gaz','preparateur gaz']),
    pair('PAC',['pac','pompe à chaleur','pompe a chaleur']),
    pair('ECS collective',['ecs collective','production collective ecs','eau chaude collective']),
    pair('ECS individuelle',['ecs individuelle','production individuelle ecs','eau chaude individuelle'])
  ],
  ventilation:[
    pair('VMC Hygro-Gaz',['hygro-gaz','hygro gaz','atlantic hygro-gaz','atlantic hygro gaz']),
    pair('VMC Hygro B',['vmc hygro b','hygro b','simple flux hygro b','hygroreglable type b','hygroréglable type b','hygroreglable b']),
    pair('VMC Hygro A',['vmc hygro a','hygro a','simple flux hygro a','hygroreglable type a','hygroréglable type a']),
    pair('VMC double flux',['vmc double flux','double flux','ventilation double flux','df haut rendement','double flux haut rendement']),
    pair('VMC simple flux autoréglable',['vmc simple flux autoréglable','vmc simple flux autoreglable','vmc sf auto','simple flux autoréglable','simple flux autoreglable','autoréglable','autoreglable']),
    pair('CTA',['cta double flux','cta simple flux','centrale de traitement d air','centrale de traitement air','cta']),
    pair('VMR',['vmr','ventilation mécanique répartie','ventilation mecanique repartie']),
    pair('VMI',['vmi','ventilation mécanique par insufflation','ventilation mecanique par insufflation']),
    pair('Ventilation naturelle',['ventilation naturelle','tirage naturel','grilles naturelles']),
    pair('Ventilation hybride',['ventilation hybride','vmc hybride'])
  ]
};

export const COOLING = [
  pair('PAC réversible',['pac réversible','pac reversible','pompe à chaleur réversible','pompe a chaleur reversible']),
  pair('Split / multisplit',['split','multi-split','multisplit']),
  pair('DRV/VRV',['drv','vrv']),
  pair('Groupe froid',['groupe froid','chiller','production eau glacée','production eau glacee']),
  pair('Plancher rafraîchissant',['plancher rafraîchissant','plancher rafraichissant']),
  pair('Rafraîchissement adiabatique',['rafraîchissement adiabatique','rafraichissement adiabatique','adiabatique']),
  pair('Réseau de froid urbain',['réseau de froid','reseau de froid']),
  pair('Climatisation active',['climatisation','climatiseur'])
];

export const WINDOW_MATERIALS = [
  pair('Bois/aluminium',['bois/aluminium','bois aluminium','bois-alu','bois alu','mixte bois alu']),
  pair('PVC',['pvc','menuiserie pvc','châssis pvc','chassis pvc']),
  pair('Aluminium',['aluminium','alu','menuiserie aluminium','châssis aluminium','chassis aluminium']),
  pair('Bois',['menuiserie bois','châssis bois','chassis bois','châssis en bois','chassis en bois','bois massif']),
  pair('Acier',['menuiserie acier','châssis acier','chassis acier'])
];
export const GLAZINGS = [
  pair('Triple vitrage',['triple vitrage','3 vitrages','triple verre']),
  pair('Double vitrage VIR',['double vitrage vir','vitrage vir','faible émissivité','faible emissivite','low-e','vitrage peu émissif','vitrage peu emissif']),
  pair('Double vitrage',['double vitrage','2 vitrages','4/16/4','4-16-4','4/20/4']),
  pair('Simple vitrage',['simple vitrage','simple verre'])
];
export const SHADINGS = [
  pair('Volet roulant',['volet roulant','volets roulants','vr alu','vr aluminium','vr pvc','vr motorisé','vr motorise','vr manuel','vr manuels','vr électrique','vr electrique','vr elec']),
  pair('Volet battant',['volet battant','volets battants']),
  pair('BSO',['bso','brise-soleil orientable','brise soleil orientable']),
  pair('Store extérieur',['store extérieur','store exterieur','store banne']),
  pair('Persienne',['persienne','persiennes']),
  pair('Sans occultation',['sans occultation','sans protection mobile','aucune occultation','sans protection solaire'])
];
export const ENR_TYPES = [
  pair('Photovoltaïque',['photovoltaïque','photovoltaique','panneaux photovoltaïques','panneaux photovoltaiques','modules pv','centrale pv']),
  pair('Solaire thermique',['solaire thermique','cesi','capteurs solaires thermiques']),
  pair('Biomasse',['biomasse','bois énergie','bois energie','granulés bois','granules bois','plaquettes bois']),
  pair('Géothermie',['géothermie','geothermie','sondes géothermiques','sondes geothermiques']),
  pair('Réseau de chaleur renouvelable',['réseau de chaleur renouvelable','reseau de chaleur renouvelable','rcu renouvelable','taux enr&r','taux enr']),
  pair('Récupération de chaleur',['récupération de chaleur','recuperation de chaleur','récupération sur air extrait','recuperation sur air extrait','récupération eaux grises','recuperation eaux grises'])
];
export const FAN_TYPES = [
  pair('Brasseur d’air plafonnier',['brasseur d air','brasseurs d air',"brasseur d'air","brasseurs d'air",'brasseur plafond','brasseur plafonnier','brasseurs plafonniers','ventilateur de plafond','ventilateurs de plafond']),
  pair('HVLS',['hvls','high volume low speed'])
];

export const ELEMENT_PATTERNS = {
  wall:/\b(?:facade|mur(?:s)?\s+exterieur(?:s)?|paroi(?:s)?\s+verticale(?:s)?|doublage\s+mur|ite|iti|bardage|mur\s+peripherique)\b/i,
  roof:/\b(?:toiture|toiture[- ]terrasse|terrasse|plancher(?:s)?\s+haut(?:s)?|combles?|rampants?|sarking|sous[- ]face\s+toiture|plafond\s+haut)\b/i,
  floor:/\b(?:plancher(?:s)?\s+bas|dalle\s+basse|dalle\s+sur|terre[- ]?plein|vide\s+sanitaire|sous[- ]sol|parking|garage|local\s+non\s+chauffe)\b/i,
  window:/\b(?:menuiserie(?:s)?(?:\s+exterieure(?:s)?)?|fenetre(?:s)?|baie(?:s)?(?:\s+vitree(?:s)?)?|chassis|ouvrant(?:s)?|vitrage(?:s)?)\b/i
};
