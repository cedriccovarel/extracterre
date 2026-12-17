## v3.14.3 — défilement de la fenêtre des écarts Salesforce
- Chrome sans affichage, fenêtre fictive de 80 écarts à 1280×700 : avant, pas de défilement et dernière ligne invisible ; après, défilement et dernière ligne visible.
- Suite complète : mêmes résultats qu'en v3.14.2.

## v3.14.2 — OCR des contrôles de saisie
- `test_v3_14_2.mjs` (4 vérifications) : rubrique numérotée avec valeur → pas d'OCR ; sans valeur → OCR ; tableau SHAB cassé → OCR (inchangé).
- Étude réelle (non versée) lue avec le lecteur de l'appli : 224 → 0 page envoyée à l'OCR. PDF fictif sans texte avec moteur OCR « vide » : bloqué avant, terminé après.
- Suite complète et tests à version figée : mêmes résultats qu'en v3.14.1.

## v3.14.1 — Clima-Win « Résultats principaux »
- `test_v3_14_1.mjs` (22 vérifications, document fictif à deux bâtiments) : détection, bâtiments, résultats par bâtiment, parois / baies / ECS / générateur du cadre standardisé, répartition des énergies, édition classique inchangée.
- Tests à version figée relancés sans la ligne de version, avant / après : résultats identiques (dont v2.3.11, v2.3.18, v2.3.20, v2.3.21, v2.4.0 ClimaWin). Vérifié aussi sur une étude réelle (non versée au dépôt).

## v3.14.0 — regroupement des bâtiments
- `test_v3_14_0.mjs` (18 vérifications, noms fictifs) : écritures recollées, nom court → nom détaillé (parenthèses), garde-fous (« 1-2 »/« 12 », « E »/« E-F », précision sans parenthèses, deux versions détaillées, fusion manuelle, collage Salesforce), propositions à numéros différents écartées.
- Suite complète : aucun nouvel échec par rapport à la v3.13.2 (échecs restants préexistants : numéros de version figés, fichiers de test absents). Parcours Chrome inchangé.

## v3.13.2 — recherche de la valeur dans les PDF
- `test_v3_13_2.mjs` (26 vérifications) : formats numériques trouvés / ignorés, texte sans accents, bascule du bouton (Voir la page / Chercher / caché).
- Chrome, faux Box (PDF renommé, source inconnue) : bouton « Chercher » → page 2 trouvée, reclic → page 2 ; parcours v3.12.0 et v3.13.1 inchangés ; aucune erreur.

## v3.13.1 — PDF du dossier Box de l’opération (opération sans liste de documents)
- `test_v3_13_1.mjs` (17 vérifications, Box simulé) : PDF listés avec leur type, tableurs exclus, documents de l’opération prioritaires, bouton trouvé par nom, échecs (dossier absent, annulation, sans PDF, sans contrat), rien de sauvegardé.
- Vérifié dans Chrome, de bout en bout, avec un faux dossier « 1 BEE Contrats » (stockage privé du navigateur) : opération sans document + contrat 00099999 → pièce « · Box » listée, pages 1–2, ouverture page 2, « Voir la page » ; parcours v3.12.0 inchangé ; aucune erreur, envois externes bloqués.

## v3.13.0 — documents relus dans Box (opération rouverte)
- `test_v3_13_0.mjs` (12 vérifications, données fictives) : pièces proposées (PDF sans texte + clé ou chemin, pas les tableurs ni les fichiers sans dossier, pas sans accès aux dossiers), chargement Box puis pages 1..N, page de la source conservée, échec Box → message, rien de sauvegardé.
- Vérifié dans Chrome : parcours v3.12.0 inchangé (ouverture page 2, « Voir la page »). Le chargement Box réel n’est pas simulable sans Box Drive (sélecteur de dossier).

## v3.12.0 — « Voir la page » (fenêtre de correction)
- `test_v3_12_0.mjs` (10 vérifications) : bouton masqué par défaut, réglé à l’ouverture, clic → document + page, masqué sans source ou pièce absente, page voulue mémorisée, bundle, pdf.js inchangé.
- Vérifié dans Chrome (PDF fictif 2 pages, requêtes Supabase / IGN bloquées) : ouverture sur la page 2 de la source (avant : page 1), navigation page 1 puis « Voir la page » → page 2 ; aucune erreur.

## v3.11.1 — Aide / FAQ (fonctionnement, confidentialité, organigramme)
- `test_v3_11_1.mjs` (14 vérifications) : titre, 5 rubriques, toutes les situations du tableau « Où vont les fichiers ? », seuil 6 Mo identique
  à `cloud-config.js`, organigramme présent, autonome, sans numéro de contrat.
- Vérifié dans Chrome : fenêtre Aide / FAQ, tableau, lien de l’organigramme (HTTP 200), aucune erreur.

## v2.7.0 — collage libre, Q4Pa-surf, session JSON, observatoire
- `test_v2_7_0.mjs` (16 vérifications, données fictives) : texte libre ≠ tableau, bâtiments, rangement de toutes les lignes
  d'une note de BE (DH le plus défavorable), lignes non reconnues, IA (colonne inventée refusée, valeur relue dans la ligne),
  193e colonne, libellés courts, borne Q4, priorité du collage (correction manuelle), export de session, observatoire.
- Vérifié dans Chrome : tableau collé (Cep 99) puis collage libre (Cep 37,7) → 37,7 retenu ; observatoire alimenté.

## v2.6.0 — tuiles, export à la carte, recherches personnalisées, pack du 26/10/2026
- `test_v2_6_0.mjs` (38 vérifications, documents fictifs) : grille Sécurité (vrais / faux positifs observés dans des CCTP :
  crémone de fenêtre ≠ serrure de porte, « SAS CABINET », barreaudage de clôture, 30 mm ≠ 30 m, porte basculante = indice
  contraire), décision manuelle, filtre, grille utilisateur (surfaces en m², pluriels, entrée normalisée), prompts et appel
  IA (Ollama simulé), motifs Tic / étiquettes / lignes d'état, garde-fous DPE / refroidissement / Ubat Ref, déduction 1948,
  JSON IA coupé, présence des tuiles, de l'import multi-opérations et de la fenêtre d'export.
- Vérifié hors dépôt : grille Sécurité sur 12 CCTP réels (378 pages) ; parcours Chrome (collage de 3 opérations / 2
  maîtres d'ouvrage, macro-tuiles, 3 CCTP analysés, onglet Recherches, export à la carte).

## v2.5.0 — questionnaire financier et onglet Économie
- `test_v2_5_0.mjs` (35 vérifications, questionnaire FICTIF à la mise en page V0.56, puis export JSON fictif : priorité sur le
  PDF, décimales, JSON refusé ou illisible, texte transmis échappé à l'affichage, données absentes du PDF) : classement, cellules reconstruites
  (espaces, accents, libellés sur plusieurs lignes, compactage), identification, coûts par catégorie et poste, aides,
  parts, fonds propres, marge locale, saisies manuelles, export (2e feuille, identifiant en tête, toutes les colonnes).
- Vérifié sur une synthèse réelle (hors dépôt) : 26 lignes de coûts et 6 aides ; totaux, parts (12,3 % / 13,1 % / 8,2 % /
  79,4 %), 94 % sécurisés et 39,9 % premier financeur identiques au PDF ; parcours complet dans Chrome (lecture, onglet
  Économie, saisie, export).

## v2.4.2 — IA locale (Ollama)
- `test_v2_4_2.mjs` (17 vérifications, Ollama simulé) : appel `/api/chat` sans clé, JSON forcé, contexte élargi,
  vérification littérale inchangée, Ollama arrêté / modèle absent, test de connexion, mode local = Ollama seul.
  Fenêtre de réglages vérifiée dans Chrome (bascule local / clé API, test de connexion, enregistrement).

## v2.4.1 — recherche de champs (analyse manuelle)
- `test_v2_4_1.mjs` : barre `#manualFieldSearch`, recherche sur toutes les familles dans `app.js` et le bundle.
  Vérifié dans Chrome (document XML) : « dh » → DH / DH Max, « zzz » → message vide, Échap efface.

## v2.4.0 — parseurs rénovation réécrits
- `test_v2_4_0.mjs` (30 vérifications) : Pléiades RT existant à deux bâtiments (colonne initiale vide, Tic par groupe,
  postes sur une ligne, paroi rénovée, baie « (Baie) »), fiche RSET en lettres espacées, DPE 2021 (classes recalculées,
  recommandations ignorées), fusion « Logement N » → « Logements N et M », notice (tableau de synthèse, prose, légende
  « Bois » sans effet), livret Prestaterre, OCR sur couche chiffrée.
- Bancs (hors dépôt, documents réels) : couverture par document et par opération (43 champs rénovation par bâtiment),
  comparaison des valeurs finales avec la version précédente sur 12 autres documents réels.

## v2.3.21 — rapports Pléiades RT existant
- `test_v2_3_21.mjs` (35 vérifications) : rapport Pléiades Th-C-E ex fictif reproduisant 6 rapports réels : Tic, postes
  et Cep par énergie, vecteurs par consommations, menuiseries des seules fenêtres, isolants sur deux lignes et par marque,
  « Annee deconstruction » ; valeurs déjà lues inchangées.

## v2.3.20 — nombres et rapports U48Win
- `test_v2_3_20.mjs` (64 vérifications) : `parseFrNumber` (unité ignorée, milliers, signe « − », ambiguïtés refusées) ;
  rapport U48Win fictif reproduisant un rapport réel de 148 pages : classement au-delà de 120 000 caractères, aucune
  heuristique à fenêtre glissante, Cep / Ubat projet / référence / initial par bâtiment, vecteurs par énergie consommée,
  postes Cep, période de construction, zones traversantes, logements, ventilation de l'état projet ; rapport BE
  Th-C-E ex fictif (CYPE) : Cep existant / projet / réf. / gain, bilans en kWh EF, étiquettes ; « Avant 1948 » n'est pas
  une année ; colonnes de tableau retirées des noms de bâtiments.
- `tools/doc_bench.mjs` : banc sur vrais PDF (pdf.js 3.11.174 fourni par `PDFJS=<dossier pdfjs-dist>`) comparé aux valeurs
  d'un pack d'amélioration.


## v2.2.4 — Stock C/m² ACV
- `test_v2_2_3_stock_c.mjs` vérifie l’extraction du Stock C/m² sur 4 bâtiments (50,4 ; 80,5 ; 77,0 ; 55,1 kgC/m²).
- vérifie que le Stock,C total en kgC n’est pas confondu avec la valeur surfacique.
- vérifie que le champ est autorisé dans la dropzone Analyse ACV et reste disponible pour saisie/surlignage manuel.
# v1.1.16 — retours bêta du 14/09/2026

- 147/147 auto-tests métier.
- Régressions ajoutées : RT2012/Tic=2012 interdit, identifiant Bât.1 ≠ Cep, numéro de chapitre Ubat ≠ valeur Ubat, maintien de la vraie ligne Cep RT2012.
- Validation des 5 patchs intégrés au manifeste : 68 règles déclaratives au total.

# v1.1.14 — tests mode bêta propriétaire

- Vérifier que la croix ✕ est rendue uniquement avec `role=owner`.
- Vérifier qu’un profil équipe ne voit aucun contrôle bêta.
- Vérifier qu’un signalement sans bonne valeur crée un événement `beta_result_error`.
- Vérifier qu’un signalement avec bonne valeur peut appliquer la correction au tableau.
- Vérifier que la source, la page, la confiance et l’extrait sont enregistrés dans le journal.
- Vérifier que le pack contient `erreurs_beta_proprietaire.json`.
- Vérifier que le journal partagé reçoit les événements via le même mécanisme de synchronisation.

# v1.1.13 — tests anti-faux-positifs

Le banc interne contient désormais 143 tests, notamment : numéro d'article RT2012 ≠ Bbio, recommandations DPE ≠ ENR/refroidissement installé, titre de lot ACV ≠ IC lot, source non routée ≠ résultat final, Bbio Max compact, DH/DH Max, Tic/TicRef RT Existant et compositions vitrage plausibles.

# Tests — ExtracTerre v1.1.12

Les auto-tests sont exécutés au chargement et visibles dans **Diagnostics**.

État attendu : **117/117 auto-tests**.



## Régressions v1.1.6

- journal IndexedDB dans un store distinct de `workspaces` / `documents` ;
- `clearWorkspaceSnapshot()` ne touche pas au store du journal ;
- événements de correction, validation/rejet, Crible fin, analyse et erreur instrumentés ;
- synchronisation Supabase bornée par lots et déduplication par ID ;
- export du pack avec `PROMPT_NOUVEAU_CHAT.md` et fichiers JSON spécialisés ;
- profils propriétaire/équipe conservés uniquement sous forme d’empreintes PBKDF2 ;
- seconde autorisation du pack conservée uniquement sous forme d’empreinte ;
- aucune des clés d’accès fournies ne doit apparaître en clair dans les fichiers livrés ;
- schéma métier toujours fixé à 168 colonnes ;
- auto-tests moteur historiques toujours intégralement passants.

## Régressions v1.1.5

- écran d’accès présent avant initialisation de l’application ;
- vérification PBKDF2-SHA-256 salée, sans secret en clair dans le dépôt ;
- restauration IndexedDB déclenchée seulement après déverrouillage ;
- verrouillage manuel sans suppression du projet ;
- session d’accès limitée à `sessionStorage`.

## Régressions v1.1.4

- normalisation `4/16/4 Argon` -> `4.16.4 Ar` ;
- normalisation `4-16Ar-4` -> `4.16.4 Ar` ;
- priorité de la composition technique dans le parseur `Menuiseries vitrage` ;
- présence du bouton **Crible fin** sur les PDF analysés ;
- export Excel principal toujours basé sur les 168 champs, indépendamment des onglets d'affichage.

## Contrats v1.1.1

En plus des régressions historiques, la v1.1.1 vérifie automatiquement :

- exactement **168 champs** dans `FIELD_DEFS` ;
- au moins un tag/synonyme par champ ;
- reconnaissance de chacun des 168 intitulés exacts comme en-tête ;
- extraction générique de champs administratifs (`Code interne`, `Nom opération`) depuis un Contrat ;
- priorité de l'ordre des sources sur le score de confiance (`Contrat` avant `Livret d'opération` lorsque la règle le demande) ;
- maintien du seuil automatique à 90 % et conservation séparée des candidats intermédiaires ;
- classification `RSENV/RSNV` distincte ;
- plafond OCR global fixé à 1 worker dans le runtime ;
- syntaxe valide des modules et du bundle final.


Cas couverts notamment :

- Bbio / Bbio Max / Cep / Cep Max / Cepnr / Cepnr Max ;
- DH RE2020 et Tic/Tic ref RT2012 ;
- SHAB issue exclusivement du Chapitre 2 / colonne SU-SURT-SHAB ;
- aucun calcul SHAB depuis les tableaux DH/Tic ;
- registre maître multi-bâtiments : `4 bâtiments annoncés = 4 lignes export` ;
- noms de bâtiments courts et descriptifs conservés ;
- sorties détaillées RT2012 déjà en kWhEP : **pas de reconversion ×2,3** ;
- sorties détaillées RE2020 en kWhEF : conversion uniquement lorsque nécessaire ;
- détail Cep chauffage/refroidissement/ECS/éclairage/auxiliaires + ventilation par énergie ;
- routage interdisant les typologies depuis un RSET ;
- seuil 89 % rejeté / 90 % retenu ;
- séparation stricte façade / plancher bas / plancher haut ;
- bibliothèque isolants 150 variantes cœur + 23 variantes PUR ;
- fallback bibliothèque uniquement en absence de valeur R directe ;
- priorité aux données documentaires directes du RSET ;
- tolérance contrôlée aux variantes / fautes légères de produits ;
- absence de R inventé si l'épaisseur n'est pas identifiable.

## Régression réelle BREUILLET

Document : `Xml_RSET_EC183200 BREUILLET V8.pdf`.

Attendus validés :

| Bâtiment | Logements | SHAB | Bbio / Max | Cep / Max | Tic / Tic ref |
| --- | ---: | ---: | --- | --- | --- |
| Bat 100 | 15 | 778,8 | 52 / 72 | 56,2 / 74,8 | 26,3 / 31 |
| Bat 200 | 12 | 687,3 | 68,9 / 72 | 62,6 / 71,5 | 26 / 30,8 |
| Bat 300 | 11 | 673,8 | 53,6 / 72 | 51,5 / 69,3 | 26 / 30,8 |
| Bat 400 | 52 | 3 035,3 | 46,2 / 72 | 62,6 / 74,1 | 28,7 / 30,1 |

La régression vérifie aussi les parois représentatives, les menuiseries, la génération gaz/chaudière condensation, la VMC Hygro B, l'absence de refroidissement et les postes Cep détaillés par bâtiment.

### Regroupement bâtiments v1.0.7
- `Bât A`, `Bâtiment A`, `BAT A` -> fusion automatique sur le maître RSET.
- `B` et `B1` -> restent séparés automatiquement et sont proposés comme rapprochement à vérifier.
- Fusion manuelle `B + B1` -> une seule ligne finale contenant les données complémentaires des deux lignes.
- Total auto-tests de la v1.0.7 : 47/47.


### Cep détaillés, incrémental et tags — v1.0.8
- reconstruction des lignes `Bâtiment / (nom) / valeurs` éclatées par les extracteurs PDF ;
- `Cep,nr` et `Cep,nr max` directs ;
- Cep refroidissement / éclairage / auxiliaires ventilation / auxiliaires distribution / déplacements ;
- séparation stricte de bâtiments A/B avec identifiants courts ;
- réutilisation du cache d'un document déjà analysé ;
- analyse d'un seul nouveau document lorsqu'il complète un corpus déjà traité ;
- tags eaux grises / biodiversité / habitat sénior / QAI ;
- tag dynamique de gain Cep.

Régressions réelles réalisées sur les sorties détaillées RE2020 AVANNE et CHANCELADE, en complément de BREUILLET RT2012.

**Total v1.0.8 : 61/61 auto-tests.**

## OCR v1.0.10

- page PDF vide / sans couche texte => OCR automatique requis ;
- page numérique dense et propre => OCR automatique non requis ;
- mode `always` => OCR forcé ;
- mode `off` => aucun OCR ;
- conservation de la couche PDF lorsque sa qualité est supérieure ;
- worker OCR réutilisé puis terminé en fin de document ;
- syntaxe du bundle final contrôlée par `node --check`.


## Mémoire et OCR — garde-fou introduit en v1.1.2 (historique)

- Aucun `Promise.all` n’est utilisé pour ouvrir les documents à analyser : **1 document à la fois**.
- `readPdf` crée son worker Tesseract uniquement à la première page nécessitant réellement l’OCR.
- Une file globale limite strictement Tesseract à **1 worker actif** en analyse standard.
- Chaque canvas OCR est détruit après la page ; chaque page PDF.js reçoit `cleanup()` ; le PDF reçoit `cleanup()` puis `destroy()` en fin de document.
- `page.items`, la copie OCR brute, le workbook SheetJS et le DOM XML ne sont pas conservés après extraction.
- Après parsing, le document est réduit à un index texte compact avant checkpoint IndexedDB.
- Le snapshot de session n’embarque pas une seconde copie de l’objet consolidé complet.
- L’analyse incrémentale ne relit pas les documents déjà checkpointés.

> Historique : v1.0.11 ouvrait un worker par PDF ; v1.1.1 plafonnait l’OCR mais ouvrait encore tous les PDF en parallèle. v1.1.2 supprime cette dernière source majeure de saturation mémoire.

## v1.0.12
- Vérification syntaxique des modules `app.js`, `readers.js`, `exporter.js` et du bundle final.
- Vérification de non-régression métier : 67/67 auto-tests.
- Vérification statique de la présence du timeout 5 minutes, du statut `timeout`, de la relance illimitée, du parcours récursif des dossiers, du bouton nouveau projet et de l'export multi-projets.


## v1.0.13 — régression import
- clic sur le fond de la dropzone : un seul appel au sélecteur fichier, sans récursion ;
- clic Ajouter des fichiers : aucun déclenchement du sélecteur dossier ;
- clic Ajouter un dossier : aucun déclenchement du sélecteur fichier ;
- dépôt de fichiers : fallback DataTransfer.files ;
- dépôt de dossiers : API FileSystemHandle ou webkitGetAsEntry, parcours récursif.


## v1.0.14 — réanalyse ciblée et carbone détaillé
- OCR maximal manuel : toutes les pages, résolution renforcée, sans timeout.
- Filtrage : une proposition n’est créée que pour un champ actuellement vide et non corrigé manuellement.
- Validation utilisateur : ✓ ajoute l’occurrence à 100 % de priorité ; ✕ mémorise le refus.
- Aucun écrasement automatique d’une donnée déjà consolidée.
- Extraction IC composants lots 1 à 13 à partir des tableaux récapitulatifs RSEE.
- Extraction IC énergie : chauffage, ECS, refroidissement, auxiliaires ventilation, auxiliaires distribution, déplacements et total bâtiment.
- Extraction IC chantier.
- Régression réelle `Etude Projet - LOT A.pdf` : IC composants 547,3 ; IC énergie 56,35 ; chauffage 28,12 ; ECS 15,42 ; refroidissement 2,53 ; aux. ventilation 3,80 ; aux. distribution 0,2530752 ; déplacements 0,5061504 ; chantier 7,55.
- **79/79 auto-tests métier**.


## v1.0.15 — contrôles UI
- Titre et identité ExtracTerre présents dans l’en-tête.
- Bouton ✎ de renommage présent sur chaque projet.
- Le nom personnalisé est prioritaire dans l’export.
- Le détail des fichiers se trouve après la barre de progression dans le DOM.

## Régression réelle v1.0.19
27/27 contrôles réussis sur 5 documents réels :
- RSEE Roubaix multi-bâtiments : Cepnr/Cepnr max, Cep refroidissement, éclairage, auxiliaires ventilation et SHAB.
- RSET Chancelade : bâtiments A/B, Cepnr max, Cep détaillés, isolation toiture.
- RSEE/RSET Avanne : bâtiments A/B, Cepnr/Cepnr max, Cep éclairage et auxiliaires distribution.
- RSEE étude projet : IC énergie détaillé chauffage, ECS, refroidissement, auxiliaires ventilation/distribution et déplacements.
- Étude RT existant : classification, laine de roche, épaisseur 140 mm, R 3,95 et chaudière condensation.

Les fichiers de test ne sont pas inclus dans le dépôt GitHub.

## v1.0.20 — contrôles ajoutés
- 101/101 auto-tests moteur.
- Surface bâtiment depuis `SRef / usage principal`, `Sref :`, `Surface du bâtiment`, `Surface habitable`, `SHAB/SU`, `Shab m²`, `SRT` scindée et autres libellés explicites.
- Aucune surface issue d’un ratio 1/6, d’une surface de façade/paroi ou d’un indicateur exprimé en kWh/m²shab.
- Recherche libre : SRef/SHAB retrouvés, `RE2020` jamais interprété comme 2020 et valeurs IC/Cep de tableaux éclatés recherchables.
- Régression réelle sur l’étude thermique Beccaria : **Shab = 5 110,25 m²** retenue au lieu de la valeur de synthèse arrondie 5 110 m².
- Régressions réelles conservées : BREUILLET 4 bâtiments (778,8 / 687,3 / 673,8 / 3 035,3 m²), ROUBAIX (1 138,5 / 695,4 m²), CHANCELADE (1 169,1 / 1 323,3 m²), AVANNE (1 518,2 / 1 391,9 m²) et RSEE LOT A (Sref 330,8 m² + IC détaillés).
- Contrôle structurel UI : 42 hooks statiques présents, aucun ID dupliqué, 6 vues correctement raccordées.
- Contrôle syntaxique `node --check` sur le bundle et les modules principaux.


## v1.1.3 — parallélisme borné et ETA
- Vérifier que le mode Équilibré est sélectionné par défaut et annonce 3 documents / 1 OCR.
- Vérifier qu’un lot supérieur à 3 fichiers n’a jamais plus de 3 documents en état `reading` en mode Équilibré.
- Vérifier les modes Sécurisé (1/1) et Rapide (5/2).
- Vérifier que le compteur affiche terminés / actifs / file OCR pendant l’analyse.
- Vérifier qu’après quelques secondes l’interface affiche durée totale estimée, temps restant et heure de fin estimée.
- Vérifier que l’estimation se termine par « Analyse terminée en … ».
- Vérifier que le checkpoint IndexedDB reste écrit après chaque document dans les trois modes.


## Tests v1.1.8
- Bao Evolution classé comme étude thermique.
- Ubat état initial et après travaux.
- Température intérieure non confondue avec Tic.
- Vitrage « Double +15mm » normalisé sans inventer 4.x.4.
- Régression globale : 117/117 tests.



## Tests v1.1.10 — Bao Evolution approfondi

Le moteur vérifie désormais les scénarios spécifiques suivants : Ubat avant/après via le parseur Bao dédié ; Cep total avant/après ; consommations d’énergie primaire par poste ; GES conservé sans faux mapping DPE/IC ; contrôle de somme des postes ; Cep électrique mono-énergie ; reconstitution `Double +15mm` sans invention de composition ; absence de confusion entre aluminium du volet et matériau de menuiserie ; rejet des listes d’exemples comme vecteur réel ; rejet d’une période de construction comme année exacte ; OCR ciblé d’un tableau énergie ou Ubat incomplet ; déduction d’un bâtiment collectif unique.

Jeu de référence : `data/bao-evolution-reference.json`. Résultat attendu du lot d’auto-tests : **133/133**.

## Tests v1.1.9 — Aperçu intégré
- bouton `👁 Aperçu` présent pour chaque fichier encore disponible en mémoire ;
- aucun appel à `window.open` pour l’aperçu ;
- PDF rendu dans `#filePreviewDialog` via une URL Blob locale ;
- révocation de l’URL Blob à la fermeture ;
- XML limité à 500 000 caractères pour éviter une forte consommation mémoire ;
- Excel limité à 100 lignes × 40 colonnes avec sélection de feuille ;
- aperçu désactivé après restauration IndexedDB tant que le fichier brut n’est pas redéposé ;
- Crible fin, analyse et suppression du document restent fonctionnels.


## Tests v1.1.11
- aucune section de résultats dédiée Bao ;
- page courte propre => pas d’OCR automatique ;
- page critique Ubat/énergie incomplète => OCR ciblé conservé ;
- jeu Romorantin conservé comme fixture de non-régression uniquement.


## Tests v1.1.12 — réactivité

- Les 133 auto-tests métier existants doivent rester au vert.
- Benchmark de référence sur le rapport thermique rénovation Romorantin : le parsing synchrone doit être réduit d’un ordre de grandeur par rapport à la v1.1.11, sans perte d’occurrences.
- Test de charge de consolidation : 30 000 occurrences / 300 bâtiments doivent être consolidables sans blocage multi-secondes du thread principal.
- Vérifier que le bundle et les ressources sont bien cache-bustés en `1.1.12`.


## v1.1.18 — parseur hiérarchique RT2012 / RE2020 / RSENV
- Branches réglementaires parallèles : RT2012/RT Existant et RE2020/RSET-RSEE/RSENV.
- Priorité par type de document puis chapitre/sous-chapitre/niveau (bâtiment, zone, lot).
- RT2012 : Chapitre 2 prioritaire pour Bbio/Cep/Tic ; sorties détaillées pour Cep par poste ; Chapitre 4 pour enveloppe et systèmes.
- RE2020 : Chapitre 2 prioritaire pour Bbio/Cep/Cep,nr/DH ; sorties détaillées pour postes énergie ; résultats carbone structurés séparément.
- RSENV : Chapitre 5 niveau bâtiment prioritaire pour Ic composant / chantier / énergie ; lots séparés du global.
- Une ACV libre qui recopie Bbio/Cep/Tic reste une source secondaire de contrôle.
- La consolidation tient désormais compte de `hierarchyRank` avant la confiance brute.


## v1.1.22 — correction et apprentissage par surlignage

- Vérifier qu’une cellule renseignée affiche ✕ en mode propriétaire et ouvre la nouvelle fenêtre d’apprentissage.
- Vérifier qu’une cellule vide affiche + et permet de renseigner la valeur depuis une pièce analysée.
- Vérifier que la liste des pièces ne contient que les documents analysés disposant de texte/index retenu.
- Vérifier le changement de page et le surlignage dans le texte extrait.
- Vérifier que « Utiliser le surlignage » préremplit un champ numérique lorsqu’une valeur numérique est sélectionnée.
- Vérifier qu’une correction appliquée met à jour le tableau sans relancer l’OCR.
- Vérifier que le journal contient `parser_location_learning` avec document, type, page, lineIndex, pageRatio, lineRatio, contexte avant/après et selectedText.
- Vérifier qu’une donnée vide produit aussi `beta_missing_data_location`.
- Vérifier que le pack contient `apprentissage_emplacements.json`.

### Test automatisé de packaging v1.1.22

```bash
node test_v1_1_22_learning.mjs
```

Ce test vérifie la présence du flux ✕/+ de correction, du sélecteur de pièces/pages, du surlignage, des métadonnées de localisation, des nouveaux événements du journal, de l'export `apprentissage_emplacements.json` et du cache-busting 1.1.22.


## v1.1.23 — mémoire d’apprentissage interne

Test automatisé : `node test_v1_1_23_memory.mjs`.

Il vérifie :
- bonus progressif après 2, 3 et 5 confirmations ;
- baisse du bonus lorsque des contre-exemples s’accumulent ;
- priorité fondée sur le contexte structurel ;
- absence de transfert d’apprentissage entre deux familles documentaires différentes.

La suite historique `runSelfTests()` doit rester entièrement verte.


## v2.1.0 — pipeline hybride

Tests ajoutés dans `test_v2_1_hybrid.mjs` :

- version applicative `2.1.0` ;
- 168 champs strictement conservés dans `config.js`, `field-catalog.json` et `COLONNES_EXTRACTERRE.txt` ;
- ordre des colonnes maître inchangé ;
- choix automatique Local / Serveur selon format, taille et mode OCR ;
- refus d’un patch dont `minAppVersion` est supérieur à la version courante ;
- régression U22Win : `DH=1000 / DHmax=1200` et `DH=900 / DHmax=1300` doit produire `DH=1000` et `DHmax=1200` ;
- worker Poppler sur PDF texte natif ;
- worker Tesseract sur PDF image/scanné ;
- conservation d’items positionnés dans l’index distant pour les parseurs de tableaux.

La suite historique `runSelfTests()` reste à **149/149**. Les tests v1.1.22 et v1.1.23 restent verts.

## v2.2.4 — Analyse manuelle + ACV ClimaWin

- Vérifie que la dropzone `manual` utilise le moteur générique et n’applique pas de whitelist spécialisée.
- Vérifie l’extraction ACV ClimaWin : Ic énergie, Ic composants, Ic chantier, Stock C/m² et lots.
- Vérifie la pondération Sref des postes énergie lorsqu’un bâtiment contient plusieurs zones.
- Jeu réel contrôlé : `LOT 1 - Résultats ACV.pdf`, 4 bâtiments, Stock C/m² = 50.4 / 80.5 / 77.0 / 55.1.


## v2.3.0
- `node test_v2_3_0.mjs` — 144 vérifications sur documents **fictifs** (`test_fixtures_v2_3.mjs`) : XML RE2020 2 bâtiments, DPE (avant/après, éclaté, isolé, neuf, phrases réglementaires), 3CL avec recommandations, familles multiples, consolidation multi-bâtiments, plafond d'apprentissage, cohérence, lecture PDF/OCR, assistance IA simulée (citations inventées rejetées).
- Toutes les suites : `for t in test_v*.mjs; do node $t; done` ; auto-tests moteur 149/149.
- Test navigateur réalisé avant livraison (Chromium) : dropzone unique, 3 fichiers fictifs (XML/DPE/CCTP), changement de famille, IA simulée validée et appliquée, deux XML réels de 16 Mo et 6,7 Mo analysés en 1,8 s, aucune erreur JavaScript.


## v2.3.1
- `test_v2_3_0.mjs` : 162 vérifications, dont formats de requête/réponse ChatGPT et Gemini, clés isolées par fournisseur, erreurs API, consentement et réglages mémorisés.
- Test navigateur : réglages (3 fournisseurs, modèle par défaut adapté au changement de fournisseur), appel ChatGPT simulé, proposition vérifiée, validée et appliquée ; aucune erreur JavaScript.


## v2.3.2
- `test_v2_3_0.mjs` : 167 vérifications (analyse manuelle = moteur libre sans filtre, pas d'alerte de famille).
- Test navigateur : fenêtre de réglages IA et fenêtre de revue (12 propositions longues) à 1366×768, 1024×600, 1024×480 et 390×700 : pied toujours visible, aucun débordement horizontal ; bouton Analyse manuelle et badge vérifiés ; aucune erreur JavaScript.


## v2.3.3
- `node test_v2_3_3.mjs` : 73 vérifications sur documents fictifs (synthèse ClimaWin 2 bâtiments, récap BE, versions multiples, lot + détail).
- Test Chromium avec 6 PDF réels (Lots 1 et 2, 2 récap, saisie) : 6 bâtiments, valeurs attendues présentes, aucune erreur JavaScript.


## v2.3.4
- `node test_v2_3_4_acv_ec.mjs` : notice ACV E+C- (document fictif reproduisant l'annexe RSEnv Pléiades).
- Tests 2.2.3 → 2.2.10 réintégrés : `test_v2_2_3_correction_window.mjs`, `test_v2_2_4_window_navigation.mjs`, `test_v2_2_5_excel_preview.mjs`, `test_v2_2_6_manual_analysis.mjs`, `test_v2_2_7_manual_buildings_entry.mjs`, `test_v2_2_8_manual_learning.mjs`, `test_v2_2_9_flexible_headers.mjs`, `test_v2_2_10_general_manual.mjs`.


## v2.3.5
- `node test_v2_3_5.mjs` : sortie Pléiades, fiche RSET/RSEE CSTB (thermique + environnement OCR), STD, couche texte brouillée, colonnes IC et colonne Tags de l’export (documents fictifs).


## v2.3.6
- `node test_v2_3_6.mjs` : sortie Pléiades « .N » + cible 2028, notice carbone par bâtiment, notice thermique en colonnes, notice biosourcé (documents fictifs).


## v2.3.7
- `node test_v2_3_7.mjs` : RSEnv (seuils par période), rapport ACV Pléiades, synthèses prestations / déperditions, vitrage ≠ version, conservation des valeurs d’un document retiré (documents fictifs).


## v2.3.8
- `node test_v2_3_8.mjs` : données techniques, étude env et sortie thermique Pléiades, fiche RSET lue par OCR, réglages OCR (documents fictifs).

## v2.3.9
- `node test_v2_3_9.mjs` : calculette BBCA en PDF et en classeur Excel (lots 1 à 13, Ic, postes énergie, Sref, mention BBCA, consolidation de deux bâtiments) — documents fictifs.

## v2.3.10
- `node test_v2_3_10.mjs` : calculette BBCA Rénovation (colonne « Impact carbone du lot rénové », Eges, données projet), routage `secondarySourceOk` (documents fictifs).

## v2.3.11
- `node test_v2_3_11.mjs` : colonnes Eges, notice ACV BBCA Rénovation multi-bâtiments, notice thermique RT existant, rapport Pléiades Th-C-E ex, plan de repérage des isolants, noms « sur cour », rang des sources dédiées (documents fictifs).

## v2.3.12
- `node test_v2_3_12.mjs` : OCR ciblé et fusion sans doublons, garde-fous numériques, sorties Perrenoud / CYPE / Pléiades RT2012, hiérarchie des sources apprise (documents fictifs).
- `node tools/pack_bench.mjs . <dossier_du_pack> [-v]` : banc d’essai sur un pack d’amélioration (signalements bêta et emplacements surlignés).

## v2.3.13
- `node test_v2_3_13.mjs` : RSET RT existant standardisé (feuillets bâtiment, équipement, génération) — document fictif.

## v2.3.14
- `node test_v2_3_14.mjs` : récapitulatif carbone RE2020 (Ic, seuils, lots accolés, contrôle Σ lots) et rubrique « IC construction & seuils » — document fictif.

## v2.3.15
- `node test_v2_3_15.mjs` : XML RE2020 fictif — paroi dominante (surface cumulée), épaisseur / R, plancher 400 non pris pour un mur, structure, vitrage, menuiserie, VMC hygro B, valeurs retenues à l’export.

## v2.3.16
- `node test_v2_3_16.mjs` : notice thermique RT existant en chapitres (Cep, DPE, parois, menuiseries, systèmes, ECS mixte), fiche standardisée RT existant au format OCR / Pléiades (puces, feuillets « (Batiment 1) », générateurs multi-colonnes), VMC précisée par la notice, suppression de projet et bandeau compact (documents fictifs).

## v2.3.17
- `node test_v2_3_17.mjs` : XML RSEE E+C- fictif — données générales sous RSET, Eges / Eges PCE / seuils, contributeurs rapportés à la SDP avec contrôle de cohérence, enveloppe RT2012, réseau de chaleur.

## v2.3.18
- `node test_v2_3_18.mjs` : fiche RT existant ClimaWin (feuillets coupés, état initial calculé ou non, parois Th-U, VMC hygro, PAC) et note « Synthèse d’étude RTEx », fusion des deux sur un même bâtiment (documents fictifs).

## v2.3.19
- `node test_v2_3_18.mjs` (bloc final) : RT existant source principale du Cep / Cep max / Gain Cep, migration des règles enregistrées, « Gain Cep » = 1 − Cep / Cep max ; `test_v2_3_16.mjs` mis à jour (pas de gain sans Cep max).
