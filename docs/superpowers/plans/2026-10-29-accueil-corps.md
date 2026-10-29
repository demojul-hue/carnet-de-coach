# Accueil « corps en jauge » — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** Remplacer la page d'accueil « Aujourd'hui » par une page lisible d'un coup d'œil : séance du jour, corps rempli selon la disponibilité du jour, six cases, météo en dernier.

**Architecture :** Deux modules purs testés dans `app/src/core/` (`dispo.ts` : score et verdict ; `accueil.ts` : les six cases). Un composant Svelte 5 monte la page dans `#forme`. L'ancien contenu de `#forme` est déplacé tel quel dans un nouvel onglet `details` de la rubrique Progrès. La carte météo passe en dernier et perd son tableau.

**Tech Stack :** TypeScript strict, Svelte 5 (runes), node:test, Playwright (e2e), Vite (`scripts/build.mjs`).

**Spec :** `docs/superpowers/specs/2026-10-29-accueil-corps-design.md`

## Global Constraints

- Textes en français, chacun dans son propre `<span>` ; traductions ajoutées dans `i18n/en.json` et `i18n/pt.json` (clé = phrase française, nombres masqués `{0}`, format JSON `indent=0`, ordre conservé).
- Chaque calcul cite sa source par `cite('id')` ; les ids existent dans `core/sources.ts` (`banister1991`, `gabbett2016`, `impellizzeri2020`, `plews2013`, `buchheit2014`, `daniels`). Un seuil qui n'est pas publié est dit « estimation du carnet ».
- Mots simples sur l'accueil : pas de VDOT, CTL, TSB, ACWR (libellés : Niveau, Forme de fond, Fraîcheur, Hausse de charge).
- Mobile d'abord : rien ne dépasse à 360 px, cibles tactiles ≥ 44 px, pas de zoom.
- Nouveaux écrans en Svelte 5 (runes) ; nouveaux calculs en TypeScript strict dans `core/` avec tests.
- Extension par crochets (`HOOKS.render`, `HOOKS.plan`, `HOOKS.tab`), pas de réassignation de fonctions.
- Une donnée absente s'affiche en gris « pas de donnée », jamais un chiffre inventé.
- Rien n'est supprimé sauf le tableau des sorties de la carte météo.
- Messages de commit en français avec le pourquoi, terminés par les lignes d'attribution demandées par la session.
- Avant l'envoi : `npm test`, `node --test "app/test/*.test.ts"`, `npm run check`, `npm run build`, `bash scripts/e2e/all.sh` (0 ✗, 0 phrase sans traduction).

## Review Focus

- Nouvel utilisateur ou sans montre : moins de 28 jours de charge (`A.pmc`), donc ni fraîcheur ni hausse de charge ; le verdict doit dire « pas assez de données », pas « Prêt à courir ».
- Sans plan (aucun objectif) : le bandeau séance propose « Ajouter un objectif » et la page ne casse pas.
- Valeurs aberrantes : `tsb` ou `acwr` `null`, `NaN` ou `Infinity` ; le score reste dans 0–100 ou absent.
- Changement de langue (EN, PT) pendant que la fiche est ouverte : la page se redessine sans erreur JavaScript.
- Lien `#forme` et ancien hash `#evolution` etc. : toujours valides ; « Voir le détail » ouvre `#details` à la bonne carte.

---

### Task 1: Disponibilité du jour (`core/dispo.ts`)

**Files:**
- Create: `app/src/core/dispo.ts`
- Test: `app/test/dispo.test.ts`

**Interfaces:**
- Consumes: rien (module pur).
- Produces:
  - `export interface DispoIn { tsb?: number | null; acwr?: number | null; hrv?: 'low' | 'ok' | 'high' | null; rhrDelta?: number | null }`
  - `export type Verdict = 'pret' | 'doucement' | 'repos' | 'inconnu'`
  - `export interface Dispo { score: number | null; verdict: Verdict; used: Array<'tsb' | 'acwr' | 'hrv' | 'rhr'>; missing: Array<'hrv' | 'rhr'>; src: string[] }`
  - `export function dispo(x: DispoIn): Dispo`
  - `export const VERDICT_TXT: Record<Verdict, { titre: string; phrase: string }>`

- [ ] **Step 1: Write the failing tests** in `app/test/dispo.test.ts` : `tsb +10, acwr 1.0` → score ≥ 70 et verdict `pret` ; `tsb −30` → score < 40 et `repos` ; `tsb 0, acwr 1.6` → score inférieur à celui de `acwr 1.0` (retrait −25), `acwr 1.4` retire 10 ; `hrv:'low'` retire 20 ; `rhrDelta: 6` retire 10 ; `tsb` absent ou `NaN` → `score === null`, `verdict === 'inconnu'` ; score toujours entre 0 et 100 pour `tsb ±1e9` ; sans `hrv` ni `rhrDelta`, `missing` contient `'hrv'` et `'rhr'` ; `src` contient `banister1991` et, seulement si l'acwr est utilisé, `gabbett2016`.
- [ ] **Step 2: Run** `node --test app/test/dispo.test.ts` ; attendu : FAIL (module absent).
- [ ] **Step 3: Implement `dispo(x: DispoIn): Dispo`** dans `app/src/core/dispo.ts`. Base = interpolation linéaire de `tsb` : −30 → 15, +10 → 100, bornée. Retraits : acwr > 1,3 → −10, > 1,5 → −25 ; hrv `low` → −20 ; `rhrDelta` ≥ 5 → −10. Résultat arrondi et borné 0–100. Verdict : ≥ 70 `pret`, 40–69 `doucement`, < 40 `repos`. `VERDICT_TXT` : « Prêt à courir », « Va doucement », « Repos conseillé », « Pas assez de données », chacun avec une phrase simple. En commentaire de tête : les seuils sont des estimations du carnet, pas des valeurs publiées.
- [ ] **Step 4: Run** les tests ; attendu : PASS.
- [ ] **Step 5: Commit** `app/src/core/dispo.ts app/test/dispo.test.ts` — « Disponibilité du jour : score et verdict testés ».

### Task 2: Les six cases (`core/accueil.ts`)

**Files:**
- Create: `app/src/core/accueil.ts`
- Test: `app/test/accueil.test.ts`

**Interfaces:**
- Consumes: `dispo`, `DispoIn` de Task 1 ; `A` de l'analyse (champs `tsb`, `acwr`, `ctl`, `ctlPeak`, `hrRest`, `vdot`, `lab.decNow`, `pmc`) ; `readinessFrom(A.pmc, hrv)` de `core/adapt.ts` pour construire `DispoIn`.
- Produces:
  - `export type Etat = 'ok' | 'warn' | 'bad' | 'none'`
  - `export interface Case { id: 'fraicheur' | 'forme' | 'charge' | 'coeur' | 'jambes' | 'niveau'; titre: string; valeur: string; etat: Etat; dit: string; conseil: string; detail: string; src: string[]; point: [number, number] }` (`point` = position du point coloré sur la silhouette, viewBox 300×610 ; `detail` = id de la carte dans Détails)
  - `export function casesAccueil(A: AccueilIn, fmt: { n0: (v: number) => string; n1: (v: number) => string }): Case[]` (toujours 6 cases, dans l'ordre ci-dessus)
  - `export interface AccueilIn` : le sous-ensemble de `A` listé ci-dessus, tous les champs facultatifs sauf `vdot`.

- [ ] **Step 1: Write the failing tests** : retourne toujours 6 cases dans l'ordre fraîcheur, forme, charge, cœur, jambes, niveau ; fraîcheur `tsb 4` → `ok`, `tsb −35` → `bad` (mêmes seuils que `renderForme0`: >15 info, ≥5 ok, ≥−10 ok, ≥−30 warn, sinon bad) ; charge `acwr 1.1` → `ok`, `1.4` → `warn`, `1.6` → `bad`, `null` → `none` avec valeur « — » ; cœur sans `hrRest` → `none` ; jambes sans `lab.decNow` → `none`, avec `0.032` → `warn` ; chaque `src` existe dans `SOURCES` ; aucun texte (`dit`, `conseil`, `titre`) ne contient « VDOT », « CTL », « TSB » ni « ACWR » ; pas de chiffre inventé : une case `none` a pour valeur « — ».
- [ ] **Step 2: Run** `node --test app/test/accueil.test.ts` ; attendu : FAIL.
- [ ] **Step 3: Implement `casesAccueil`** dans `app/src/core/accueil.ts`. Seuils de couleur repris de `renderForme0` (`ui/tabs.ts:13-17`) pour la fraîcheur et la charge ; le cœur compare `hrRest` à une base facultative ; les jambes viennent de `A.lab.decNow` (dérive : < 3 % ok, < 6 % warn, sinon bad, seuils dits « estimation du carnet »). Chaque case : une phrase `dit`, une phrase `conseil`, sources existantes.
- [ ] **Step 4: Run** les tests ; attendu : PASS.
- [ ] **Step 5: Commit** — « Accueil : les six cases, calculées et testées ».

### Task 3: Page d'accueil en Svelte et fiche (`ui/accueil/`)

**Files:**
- Create: `app/src/ui/accueil/Accueil.svelte`, `app/src/ui/accueil/Fiche.svelte`, `app/src/ui/accueil/corps.ts`, `app/src/ui/accueil.svelte.ts`
- Modify: `app/src/ui/today.ts` (retirer l'insertion de la carte `.today` dans `#forme`, garder `todayHtml` si réutilisé), `app/src/ui/render.ts` (import du nouveau module, `renderForme` n'écrit plus dans `#forme`), `app/shell.html` (CSS des classes `ac-*`)
- Test: `app/test/corps.test.ts`

**Interfaces:**
- Consumes: `dispo`, `VERDICT_TXT` (Task 1) ; `casesAccueil`, `Case` (Task 2) ; `readinessFrom` (`core/adapt`), `hrvAnalysis` (`ui/watch`) ; `todayHtml`/`dayAt` de `today.ts` pour la séance du jour ; `HOOKS.render`, `HOOKS.plan` ; `cite` ; `selectTab`.
- Produces: `export function corpsSvg(id: string, niveau: number | null, points: Array<{ x: number; y: number; etat: Etat; id: string }>): string` (silhouette remplie de bas en haut de `niveau` 0–1 ; `null` → silhouette vide ; `id` rend les identifiants du masque uniques) ; `export function mountAccueil(A): void` (monte ou remplace la page dans `#forme`).

- [ ] **Step 1: Write the failing test** `app/test/corps.test.ts` : `corpsSvg('t', 0.78, [])` contient un `<mask id="mt">` et un rectangle de remplissage dont `y` ≈ `610 × (1 − 0.78)` ; `niveau: null` ne contient pas de rectangle de remplissage ; deux appels d'`id` différents donnent des identifiants de masque différents ; chaque point produit un cercle portant sa couleur d'état.
- [ ] **Step 2: Run** ; attendu : FAIL.
- [ ] **Step 3: Implement `corpsSvg`** dans `corps.ts`, en reprenant les formes de la maquette (`/tmp/.../maquettes-accueil.html`, fonction `body`) : tête, cou, torse, membres en traits arrondis, masque, remplissage, points colorés (couleurs via variables CSS `--ok`, `--warn`, `--bad`, gris `--line2` pour `none`).
- [ ] **Step 4: Run** ; attendu : PASS.
- [ ] **Step 5: Implement `Accueil.svelte`** (runes) : salutation ; bandeau séance du jour en bleu avec « demain » en petit, ou bouton « Ajouter un objectif » sans plan ; corps (`corpsSvg`) avec verdict et phrase à droite ; grille de six cases à point coloré ; emplacement vide à la fin pour la météo (`<div id="ac-meteo">`). Toucher une case ou un point ouvre `Fiche.svelte` (feuille en bas : « Ce que ça dit », « Ce que tu peux faire », « Voir le détail » → `selectTab('details')` puis défilement vers la carte, sources par `cite`, fermeture au toucher hors fiche et à Échap, focus rendu). Cases 44 px minimum. `accueil.svelte.ts` : `mountAccueil` branché sur `HOOKS.render` et `HOOKS.plan` (le plan recalculé met la séance à jour), démonte l'instance précédente. Sans assez de données : verdict « Pas assez de données » et corps vide.
- [ ] **Step 6: Run** `npm run check && npm run build` ; attendu : sans erreur.
- [ ] **Step 7: Commit** — « Accueil : page en Svelte, corps en jauge et fiches courtes ».

### Task 4: Page « Détails » (ancien contenu déplacé)

**Files:**
- Modify: `app/shell.html` (bouton `t-details`, section `#details`), `app/src/ui/nav.ts` (`SECS` : `details` en tête de Progrès), `app/src/ui/tabs.ts:12-13` (`renderForme` écrit dans `#details`), `app/src/ui/render.ts` (liste des ids `insertClair`, liste blanche du hash), `scripts/e2e/run.mjs` (table `SEC` et liste des onglets à 360 px)
- Test: parcours e2e (Task 6)

**Interfaces:**
- Consumes: `renderForme0`, `statusCard`, `watchCard`, `bodyBlock`, `glance`, `vmaCard`, `zoneStairs` (existants).
- Produces: un onglet `details` ; chaque carte reprise reçoit un `id` stable (`d-fraicheur`, `d-forme`, `d-charge`, `d-coeur`, `d-jambes`, `d-niveau`) que `Fiche.svelte` vise.

- [ ] **Step 1:** ajouter la section et le bouton d'onglet `details` (libellé « Détails ») dans `shell.html` ; l'ajouter à `SECS` ; `renderForme` appelle l'ancien rendu en ciblant `#details` au lieu de `#forme` (paramétrer `renderForme0` par l'id de la section, sans changer son contenu).
- [ ] **Step 2:** poser les `id` `d-*` sur les cartes concernées de `renderForme0` (via un attribut ajouté à `kpi()` ou un enveloppe) ; `Fiche` défile jusqu'à l'id.
- [ ] **Step 3: Run** `npm run check && npm run build` ; ouvrir `#details` et `#forme` ; attendu : l'ancien contenu est dans Détails, intact ; l'accueil n'a que la nouvelle page.
- [ ] **Step 4: Commit** — « Détails : l'ancien contenu de la page Forme, déplacé dans Progrès ».

### Task 5: Météo en dernier, sans tableau

**Files:**
- Modify: `app/src/ui/weather.ts:80-110` (`weatherCardHtml` et le crochet `HOOKS.render`)
- Test: `app/test/weather.test.ts` (si une fonction pure est extraite) et e2e (Task 6)

**Interfaces:**
- Consumes: `forecast`, `acclimatation`, `homePos` (existants) ; `#ac-meteo` de Task 3.
- Produces: `weatherCardHtml(A)` sans le tableau `wxt` ni sa légende des sorties ; le crochet insère la carte dans `#ac-meteo` (fin de l'accueil).

- [ ] **Step 1:** retirer le tableau des sorties (`rows`, `<table class="tboard wxt">`) et le texte « Météo des sorties en cours de chargement » qui n'a plus d'objet ; garder prévisions des 7 jours, ligne d'acclimatation, bouton de position et la mention de la position utilisée.
- [ ] **Step 2:** le crochet `HOOKS.render` insère la carte dans `#ac-meteo` s'il existe et qu'elle n'y est pas déjà ; le rechargement de la météo des sorties (`lastSig`) continue de nourrir le plan, mais ne redessine plus de tableau.
- [ ] **Step 3: Run** `node --test "app/test/*.test.ts"` et `npm run check` ; attendu : PASS.
- [ ] **Step 4: Commit** — « Météo : en dernier sur l'accueil, sans le tableau des sorties ».

### Task 6: Traductions, e2e et envoi

**Files:**
- Modify: `i18n/en.json`, `i18n/pt.json`, `scripts/e2e/run.mjs`

**Interfaces:**
- Consumes: tout ce qui précède.
- Produces: parcours e2e à 0 ✗ et 0 phrase manquante.

- [ ] **Step 1:** ajouter au parcours e2e : le corps SVG et six cases présents sur `#forme` ; aucun `table.wxt` dans `#forme` ; la carte météo est le dernier bloc de `#forme` ; toucher une case ouvre une fiche avec « Voir le détail » ; ce lien ouvre `#details` ; chaque case mesure ≥ 44 px à 360 px ; `#details` est atteignable depuis la barre Progrès ; un compte sans données de charge affiche « Pas assez de données ».
- [ ] **Step 2:** lancer `I18N_MISSING=<fichier> bash scripts/e2e/all.sh <dossier>` ; compléter `en.json` et `pt.json` avec les phrases listées (même mise en forme `indent=0`, ordre conservé) ; relancer jusqu'à 0 phrase manquante.
- [ ] **Step 3: Run** `npm test`, `node --test "app/test/*.test.ts"`, `npm run check`, `npm run build`, `bash scripts/e2e/all.sh` ; attendu : tout passe, 0 ✗.
- [ ] **Step 4: Commit** — « Accueil : traductions et parcours e2e ». Pousser sur la branche de travail ; l'envoi sur `main` (déploiement Cloudflare) attend l'accord explicite de Julien.
