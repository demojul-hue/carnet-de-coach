# Tempo (ex « Carnet de coach ») — guide pour Claude Code

Appli de coaching de course à pied fondée sur la science (VDOT de Daniels, charge et fraîcheur, plan statique ou dynamique,
renforcement intégré au plan, bilan de l'athlète, amis, groupes et défis). Interface en français, traduite en anglais et en portugais.
Propriétaire : Julien (montre COROS ; amis sur Garmin). Appli en ligne : https://carnet-sync.demojul.workers.dev

## Commandes

```bash
npm install && npm --prefix worker install
npm test                         # tests du serveur (node:test) — dans worker/
node --test "app/test/*.test.ts" # tests des modules purs de l'appli (Node 22 lit le TypeScript)
npm run check                    # tsc strict
npm run build                    # dist/ : app/ (PWA servie par le Worker), carnet-de-coach.html, artifact.html
bash scripts/e2e/all.sh [dossier-captures]   # parcours complet : faux COROS/Garmin/Open-Meteo, wrangler dev, Chromium
```

Avant chaque envoi : tests serveur + tests appli + `tsc` + build + parcours e2e (≈ 5 min, doit finir avec 0 ✗).
`I18N_MISSING=/chemin/miss bash scripts/e2e/all.sh` écrit les phrases sans traduction.

## Organisation

- `worker/` — serveur Cloudflare (sert aussi l'appli) : `index.js` (routes), `session.js` (sessions sans mot de passe,
  préfixe KV par utilisateur `u:<uid>:`), `accounts.js` (passkeys @simplewebauthn/server, code de secours, amis, bilan chiffré),
  `teams.js` (groupes, Most Improved, défis du mois, cron 30 min), `coros.js` + `mcp.js` (COROS MCP + OAuth), `garmin.js`, `nolio.js` (Nolio API v2 : clé personnelle par utilisateur, séances réalisées, plan prévu `/nolio/plan`, envoi du plan avec essai à blanc). **Nolio connecté avec des séances prévues = le plan affiché est celui de Nolio** (`planNolioActif` dans objectifs.ts, clé coach-nolio-plan relue à chaque /status) : pas de bilan, de mode dynamique ni de déplacement de séance sur ce plan.
- `app/src/ui/a11y.ts` — Tab reste dans la fenêtre ouverte (`role="dialog" aria-modal`).
- `app/shell.html` — gabarit HTML + CSS (une seule feuille de styles, jetons en variables CSS ; style « Piste » (bloc en fin de feuille) : un seul thème sombre, `--action` orange pour l'action, titres Barlow Condensed en capitales, chiffres JetBrains Mono ; maquettes dans la planche « Tempo — refonte UX/UI », sections 4-5).
- `app/src/core/` — calculs **purs et testés** : `adapt.ts` (plan dynamique), `anamnese.ts` (questions du bilan et effets sur
  le plan), `weather.ts` (coût chaleur/vent, plan selon prévisions), `strength.ts` (renforcement), `sources.ts` (références), `dispo.ts` (disponibilité du jour), `accueil.ts` (six cases), `coach.ts` (phrases du coach), `beginner.ts` (plan de course-marche), `suivi.ts` (suivi du plan débutant), `seances.ts` (familles de séance = couleurs, conformité faite / à côté / manquée), `multisport.ts` (triathlon, vélo, natation), `autres.ts` (sorties vélo/natation de la montre : charge, conformité), `nutrition.ts` + `foods.ts` + `recettes.ts` (recettes ajoutées, produites par `scripts/recettes/gen.py` depuis une source FR/EN/PT), `poids.ts` (poids de forme, garde-fous), `mix.ts` (sports mélangés), `profil.ts` (sport principal : pages et repères affichés, FTP/CSS estimées),
  `qualite.ts` (qualité d'une séance : type déduit des données, stimulus, conseils), `reps.ts` (répétitions du fractionné retrouvées dans les tours ou la vitesse), `reprise.ts` (pause ≥ 14 j, douleur), `altitude.ts` (altitude, acclimatation, décalage horaire), `adaptMulti.ts` (plan multisport dynamique), `fitwkt.ts` (séances en fichiers FIT, archive zip), `cycle.ts` (cycle menstruel : phases estimées, prévisions, repères de santé), `vdotcardio.ts` (niveau estimé par le cardio sans course récente, Swain 1997), `sauvegarde.ts` (fichier de sauvegarde : ce qui part, ce qui ne part jamais, vérification avant restauration),
  `guide.ts` (séance guidée : étapes, annonces, alertes, bilan, filtre GPS), `forme.ts` (forme sur 12 semaines : tendance, phrase), `premier.ts` (premier lancement : niveau déclaré, semaines, estimation), `distances.ts` (distance d'objectif libre en km : libellé, paramètres de la distance connue la plus proche), `piste.ts` (séances de piste ; `sansPiste` les passe sur route si Plan › « Accès à une piste » est décoché, clé coach-piste : répétitions ≥ 600 m au GPS, ≤ 400 m au temps), `planrules.ts` (règles du plan ; `volumeNiveau`/`volumeCible` : volume de référence au pic selon le niveau (VDOT) d'abord, puis la distance et le nombre de sorties, atteint par paliers de +7 %/sem, plafonné à 1,7 × l'actuel + 10 km), `trail.ts` (objectif trail = km + D+ ; plan sur le km-effort ITRA, semaines adaptées : côtes, sortie longue avec D+, descentes ; objectif stocké avec `trail:{km,dplus}` et `dist` = km-effort en m), `predire.ts` (temps réalistes : Daniels jusqu'au semi, au-delà corrigé par le volume avec le modèle 1 de Vickers & Vertosick 2016, ou par le marathon couru ; `A.tR(vdot, D, ambitieux)` dans analyse.ts), `nolioplan.ts` (calendrier Nolio → semaines du plan, à l'identique ; séance structurée → étapes), `barres.ts`, `methode.ts`.
  Les modules marqués `// @ts-nocheck` viennent de l'ancien fichier unique : les typer quand on les touche.
- `app/src/ui/` — interface : `render.ts` (`render(A)`, `selectTab(id)`), `objectifs.ts` (`buildPlan` = statique → bilan →
  dynamique), `plan.ts` (objectifs en cartes Modifier / Supprimer dans objectifs.ts), `renfo.ts` (renfo dans le plan : interrupteur « Renfo dans le plan », clé coach-renfo-plan, ligne « + Renfo » sur les cartes du jour, aussi dans le plan sans course), `nav.ts` (barre du bas : Aujourd’hui / Plan / Muscu / Nutrition / Progrès / Moi ; la séance du jour se lance par « Démarrer » sur sa carte ; Progrès : 3 pages + « Plus » ; pages « discrètes » sans pastille : Méthode, Sources, ouvertes par un lien ; `window.__ouvrir` pour l'e2e), `muscu.svelte.ts` + `muscu/*.svelte` (musculation en salle : questions, programme, séance guidée à la voix ; calculs dans core/muscu.ts, exosMuscu.ts, muscuVoix.ts), refonte « Tempo Nuit » : `docs/REFONTE.md`, `today.ts`,
  `bilan*.ts` + `bilan/*.svelte`, `i18n.ts`, `accueil/*.svelte` (page Aujourd'hui : séance, coach, corps en jauge,
  six cases, fiche), `classement.ts` (les blocs `.low` des gabarits sont repliés derrière « Afficher plus de détails »),
  `barres3d.ts` (colonnes 3D de l'Évolution), `methode.ts` (page « Comment ça marche »), `lieu.ts` (douleur, pause, altitude : état et carte du plan),
  `debrief.ts` (carte « Tes dernières séances » de l'accueil : 7 séances jugées sur leur qualité, avec la raison du verdict sous le titre, `pourquoi` dans core/qualite.ts ; carte jamais purifiée), `live/Cadre.svelte` (écran commun des séances guidées) + `live/Course.svelte` + `live/live.ts` (course guidée à la voix et au GPS), `forme.svelte.ts` + `forme/FormeCarte.svelte` + `forme/Allures.svelte` (cartes en tête de Forme et d'Allures : forme, temps estimés, volume ; allures et zones ; le détail d'origine suit, repliable par « Masquer le détail », classe `pi-simple`), `etapes.ts` (étapes d'une séance du plan), `pur.ts` (purification : explications de plus de 45 caractères, chapeaux, légendes et références [n] masqués, `data-pur="long"`, sauf alertes, consignes, formulaires et ce que la personne ouvre ; interrupteur « Afficher les explications » dans Moi, éteint par défaut), `premier.svelte.ts` + `premier/Premier.svelte` (premier lancement en six questions, style Piste : profil, rythme, niveau, objectif, montre, plan ; réponses rangées dans coach-profile, coach-niveau-declare (lu par analyse.ts), coach-goals ; montré seulement sans profil ni plan, et en e2e avec `coach-premier-essai`), `cycle.svelte.ts` + `cycle/*.svelte` (suivi du cycle,
  données seulement sur le téléphone). Onglets de Progrès : `details` (libellé
  « Forme », indicateurs qui bougent), `evolution`, `progresser`, `projections`, `stats`, `labo`, `reference` (zones, seuils, allures).
- `app/src/pwa/` — appli installée : `sync.ts` (synchro montre en deux temps, bandeau hors connexion), `health.ts` (chiffrement du bilan), `sauvegarde.ts` (page Moi : télécharger / restaurer), `erreurs.ts` (journal d'erreurs anonyme vers `/err`, désactivable),
  `onboarding.svelte.ts` (compte → code de secours → bilan), `social/*` (compte, amis, groupes en Svelte 5).
- `scripts/build.mjs` — Vite (IIFE) + Svelte, injecte le script et les traductions dans le gabarit, produit les 3 versions.
- `i18n/en.json`, `i18n/pt.json` — clé = phrase française, nombres masqués en `{0}`, `{1}`… (voir `i18nMask`).
- `scripts/audit/` — audit de cohérence du coach : `population.mjs` (41 coureurs simulés + vérité), `gen.mjs` (simulateur physiologique, fichiers .fit avec tours), `coherence.mjs` (passe chaque coureur dans l'appli à 360 px), `checks.mjs` (règles de cohérence, rapport), `fit-reels.mjs` (fichiers .fit publics). Méthode et résultats : `docs/AUDIT.md`.
- `scripts/veille/veille.mjs` + `.github/workflows/veille.yml` — veille de nuit des services externes (échec = avis GitHub).
- Retirés en novembre 2026 pour simplifier : cartes et parcours (MapLibre, Protomaps, itinéraires, suivi), Sommets, météo (prévisions Open-Meteo, allures ajustées à la chaleur ; core/weather.ts reste pour les tests) (voir l'historique git pour les reprendre). La musculation en salle est revenue comme rubrique de la barre du bas.
- `docs/PHILOSOPHIE.md` (philosophie d'entraînement : études, règles, ce qui est règle de terrain), `docs/GUIDE.md` (utilisateurs et administrateur), `docs/CONNECTEURS.md` (détails COROS/Garmin), `docs/A-FAIRE.md` (prochaines tâches).

## Règles du projet

- **Textes** : droit au but, phrases courtes ; une explication longue est masquée par défaut (ui/pur.ts). Toute phrase affichée est en français, chacune dans son propre élément (`<span>`) pour être traduite
  morceau par morceau ; ajouter sa traduction EN et PT. Noms propres et noms d'utilisateur en `translate="no"`.
- **Science** : chaque calcul cite sa source (`cite('id')`, entrée dans `core/sources.ts` avec ce qu'on en utilise).
  Dire honnêtement quand un seuil est une estimation ou une règle de terrain.
- **Nouveaux écrans** en Svelte 5 (runes), nouveaux calculs en TypeScript strict dans `core/` avec tests.
- **Extension par crochets** : `HOOKS.render`, `HOOKS.tab`, `HOOKS.plan` (core/util) plutôt que réassigner des fonctions.
- **Mobile d'abord** : pas de zoom, rien ne doit dépasser à 360 px (contrôle dans l'e2e), cibles tactiles ≥ 44 px.
- **Confidentialité** : aucun secret dans le dépôt ni dans l'appli (APP_TOKEN, clés Garmin, jetons Cloudflare : secrets
  Cloudflare/GitHub). Le bilan de santé est chiffré sur le téléphone (le serveur ne voit qu'un bloc illisible et
  l'empreinte du code de secours). Les amis ne voient que nom, photo et résultats aux défis. Pas de récupération Strava
  par scraping ; les données de l'API Strava ne doivent pas nourrir une IA ; la clé Garmin personnelle est par utilisateur.
- **Messages de commit** en français, avec le pourquoi.

## Pièges connus

- Les passkeys exigent un nom de domaine : l'e2e tourne sur `http://localhost:8787` (pas 127.0.0.1) avec l'authentificateur
  virtuel de Chromium.
- `pkill -f "wrangler dev"` tue aussi le shell qui lance la commande : arrêter les processus par PID.
- `all.sh` arrête tout l'arbre de processus (workerd) ; vérifier `ps aux | grep workerd` si un test trouve des données d'avant.
- COROS MCP : texte JSON encodé deux fois, identifiants de 18 chiffres à garder en chaîne, quota de 50 fichiers .fit/jour.
- Limites Cloudflare gratuites : 50 sous-requêtes par invocation, 1000 écritures KV par jour. `kvPut` (worker/src/util.js) saute les copies de cache quand la limite est atteinte et renvoie une 503 lisible pour les vraies données ; journaux (`/err`, `kv-quota`) dans Cloudflare › Workers › Logs.
- Audit : `node scripts/audit/population.mjs /tmp/pop && npm run build && node scripts/audit/coherence.mjs /tmp/pop /tmp/aud 4 && node scripts/audit/checks.mjs /tmp/pop /tmp/aud` (≈ 10 min).
- Déploiement : chaque envoi sur `main` lance `.github/workflows/ci.yml` et `worker.yml` (déploiement Cloudflare).
