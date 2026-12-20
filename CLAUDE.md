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
npm run build                    # dist/app : l'appli V2 servie par le Worker
bash scripts/e2e/all.sh [dossier-captures]   # parcours V2 complet : faux COROS/Garmin, archive Strava, wrangler dev, Chromium à 360 px
bash scripts/e2e/serve.sh                     # mêmes serveurs, sans le test (développement)
```

Avant chaque envoi : tests serveur + tests appli + `tsc` + build + parcours e2e (≈ 5 min, doit finir avec 0 ✗).

## Organisation

- `worker/` — serveur Cloudflare (sert aussi l'appli) : `index.js` (routes), `session.js` (sessions sans mot de passe,
  préfixe KV par utilisateur `u:<uid>:`), `accounts.js` (passkeys @simplewebauthn/server, code de secours, amis, bilan chiffré),
  `teams.js` (groupes, Most Improved, défis du mois, cron 30 min), `coros.js` + `mcp.js` (COROS MCP + OAuth), `garmin.js`, `nolio.js` (Nolio API v2 : clé personnelle par utilisateur, séances réalisées, plan prévu `/nolio/plan`, envoi du plan avec essai à blanc). **Nolio connecté avec des séances prévues = le plan affiché est celui de Nolio** (V2 : Moi › Nolio (`app/web/nolio.js`), calendrier relu à chaque synchro dans la clé coach-nolio-plan, converti par `app/src/v2/nolio.ts` ; le plan de Tempo reste gardé dans tempo-profil) : pas de bilan, de mode dynamique ni de déplacement de séance sur ce plan.
- **Tempo V2 (décembre 2026) : l'interface est le prototype « Tempo v2 — écran par écran », mis en production à l'identique.**
  L'ancienne interface (Svelte, `app/shell.html`, `app/src/ui`, `app/src/pwa`) a été retirée : voir l'historique git pour la reprendre.
- `app/web/` — les écrans (JS sans module, un fichier par écran) : `index.html` (structure, ordre de chargement), `v2.js` (navigation, Aujourd'hui,
  fiches), `jour.js` (semaine, pourquoi de la séance, détail des séances jugées), `onboarding.js` (premier lancement, **sert seulement à connaître l'athlète** : langue, prénom, montre,
  Strava avec « Garder Strava / Revenir », profil, moteur, cœur, expérience, références, santé ; **aucun plan à la fin** : le plan naît de l'objectif
  (objectif › volume actuel › temps › volume au pic › à-côté). Pas de champ d'onboarding qui ne sert à rien ensuite), `plan.js` (plan : cartes retournables,
  garde-fous derrière la barre de semaine, « Pas faite » qui adapte la semaine suivante, renfo au dos), `engine.js` (moteur de plan : **généré au build** depuis
  core/engine.ts, seule source, testée), `renfo.js` + `renfo-core.js` (Muscu = renfo du coureur, personnages animés ; renfo-core.js **généré au build** depuis core/strength.ts), `body.js` (« Dans ton corps »), `nutrition2.js` +
  `nutri-core.js` + `recettes-plus.js` (250 recettes), `progres2.js` (Évolution, Allures, Plus), `mots.js` + `mots-plus.js` + `coach.js` (Le mot du coach, « En détail »), `photo.js` (photo de profil, gardée sur le téléphone), `dial.js` (molette du bas, style Fil),
  `theme.js` (fonds), `gl.js` (objets 3D, three.js en local dans `app/static/vendor/three`), `prod.css` (plein écran, sans la scène de présentation).
  **Aucune donnée d'exemple ne doit s'afficher** : une donnée absente = écran vide ou « — ».
- `app/src/v2/` — le pont vers les vraies données, assemblé en `donnees.js` (`window.TempoDonnees`) : `donnees.ts` (séances dans IndexedDB
  « carnet-coach » / clé `data`, même format que l'ancienne appli ; COROS par `/session/link` + page COROS + `/session/claim`, Garmin par la clé
  personnelle, synchro et fichiers .fit, archive Strava), `vrai.ts` (ce que les écrans affichent : disponibilité, six cases, séances jugées,
  semaine du plan, données de Progrès), `ecrans.ts` (remplace les textes fixes du prototype). `index.html` charge les écrans **après**
  `TempoDonnees.pret()` : ils lisent `window.TempoVrai` et `window.TEMPO_A`.
- Profil et plan : clé `tempo-profil` (`{ v: 2, O: réponses de l'onboarding, EP: plan du moteur avec debut, cree, log }`). Sans cette clé,
  l'onboarding s'affiche (tous les utilisateurs l'ont refait au passage à la V2 ; leurs séances sont restées). `tempo-onboarding` garde
  l'onboarding en cours pendant le passage par la page COROS.
- `app/src/core/` — calculs **purs et testés** : `adapt.ts` (plan dynamique), `anamnese.ts` (questions du bilan et effets sur
  le plan), `weather.ts` (coût chaleur/vent, plan selon prévisions), `strength.ts` (renforcement), `sources.ts` (références), `dispo.ts` (disponibilité du jour), `accueil.ts` (six cases), `coach.ts` (phrases du coach), `beginner.ts` (plan de course-marche), `suivi.ts` (suivi du plan débutant), `seances.ts` (familles de séance = couleurs, conformité faite / à côté / manquée), `multisport.ts` (triathlon, vélo, natation), `autres.ts` (sorties vélo/natation de la montre : charge, conformité), `nutrition.ts` + `foods.ts` + `recettes.ts` (recettes ajoutées, produites par `scripts/recettes/gen.py` depuis une source FR/EN/PT), `poids.ts` (poids de forme, garde-fous), `mix.ts` (sports mélangés), `profil.ts` (sport principal : pages et repères affichés, FTP/CSS estimées),
  `qualite.ts` (qualité d'une séance : type déduit des données, stimulus, conseils), `reps.ts` (répétitions du fractionné retrouvées dans les tours ou la vitesse), `reprise.ts` (pause ≥ 14 j, douleur), `volactuel.ts` (volume actuel proposé dans l'objectif : habituel avant une pause, réduit selon la durée de l'arrêt, semaines vides mises de côté ; `Resume.kmv`/`vol`), `altitude.ts` (altitude, acclimatation, décalage horaire), `adaptMulti.ts` (plan multisport dynamique), `fitwkt.ts` (séances en fichiers FIT, archive zip), `cycle.ts` (cycle menstruel : phases estimées, prévisions, repères de santé), `vdotcardio.ts` (niveau estimé par le cardio sans course récente, Swain 1997), **niveau combiné** (choix de judo, 18 déc. 2026 ; version 2 le 19 déc., audit et backtest : Claude Doc « Audit du moteur de calcul du VDOT ») : `niveaucombine.ts` (chaque source → VDOT, baisse de Daniels après une pause ; niveau = marche aléatoire, erreur = mesure + évolution depuis la date selon la continuité ; moindres carrés généralisés (covariance d'évolution commune, même sortie, même période), poids positifs, Huber au lieu d'exclure, rapport de Birge ; vitesse et endurance calculées à part avec la pente du profil par distance ; plus de plancher du fractionné ; plan = v − 0,43 σ au-delà de l'erreur d'une course ; réglages par `scripts/backtest/simuler.ts` (210 coureurs simulés, ancien = `niveau-v1.ts`) et `reel.ts` (export de Moi › Exporter mes données, hors dépôt)), **version 3** (20 déc. 2026, doc « Calcul du VDOT : données d'entrée et formule ») : VDOT de fond (courses, chronos, tests, vitesse critique, sans baisse de pause ; `v2/niveau.ts` `fond`) et VDOT actuel (toutes les sources, base du plan) ; course ramenée au plat (0,34 s/m de D+), baisse de pause effacée par la reprise et seulement si la montre prouve l'arrêt (`ctx.preuve` : nuit mesurée ou autre sport), vitesse critique et cardio calés sur les courses passées, valeur à plus de 6 erreurs des autres écartée (faute de frappe) ; disponibilité (`dispo.ts`) avec sommeil et stress vs habitude, jamais dans le VDOT. `niveausources.ts` (courses, chronos saisis, test d'effort, vitesse critique 3–20 min, fractionné, seuil et VO2max de la montre, cardio filtré ; raison de chaque source absente), `cardiofiable.ts` (cardio écarté si collé à la cadence, sauts, trous, > FC max ; blocs réguliers de 5 min) ; `v2/niveau.ts` assemble (+ « ce que Tempo a reçu »), affiché dans Progrès › Niveau (#pg-sources), passé au moteur en `input.niveau` (merge) ; serveur `/niveau-montre` (COROS queryEvoLab, Garmin maxmet), `sante.ts` (niveau santé de l'onboarding : 3 = endurance douce sans course jusqu'à l'accord du médecin, bouton dans Plan, clé O.santeAccord ; 4 = aucune séance), `sauvegarde.ts` (fichier de sauvegarde : ce qui part, ce qui ne part jamais, vérification avant restauration),
  `guide.ts` (séance guidée : étapes, annonces, alertes, bilan, filtre GPS), `forme.ts` (forme sur 12 semaines : tendance, phrase), `premier.ts` (premier lancement : niveau déclaré, semaines, estimation), `distances.ts` (distance d'objectif libre en km : libellé, paramètres de la distance connue la plus proche), `piste.ts` (séances de piste ; `sansPiste` les passe sur route si Plan › « Accès à une piste » est décoché, clé coach-piste : répétitions ≥ 600 m au GPS, ≤ 400 m au temps), `planrules.ts` (règles du plan ; `volumeNiveau`/`volumeCible` : volume de référence au pic selon le niveau (VDOT) d'abord, puis la distance et le nombre de sorties, atteint par paliers de +7 %/sem ; plus de plafond 1,7 × l'actuel + 10 km : seuls le temps disponible et la montée limitent le pic), `trail.ts` (objectif trail = km + D+ ; plan sur le km-effort ITRA ; `adapterSemaineV2` donne le D+ de la sortie longue, les descentes et le vrai nom de la course ; côtes longues et descentes = séances « hillL » et « desc » d'engine.ts ; l'objectif arrive au moteur en `goal.dist = 'trail'`, `km`, `dplus`), `engine.ts` › `partLongueMax` (part de la semaine que la sortie longue ne dépasse pas ; 35 km au plus sur route) et `merge` (VDOT d'endurance `vdotE` = chronos de 3 000 m et plus pour footings, marathon et seuil ; meilleur chrono pour VMA et vitesse ; débutant / reprise selon l'historique) › `evaluerFaisabilite` (pic minimal qui garde l'objectif ; la proposition de volume ne descend jamais dessous ; « séances » = total, footings du matin compris), `predire.ts` (temps réalistes : Daniels jusqu'au semi, au-delà corrigé par le volume avec le modèle 1 de Vickers & Vertosick 2016, ou par le marathon couru ; `A.tR(vdot, D, ambitieux)` dans analyse.ts), `charge.ts` (charge estimée d'une séance et d'une semaine : interne session-RPE de Foster, mécanique, excentrique, minutes intenses, autres sports par tranche d'heures ; le moteur s'en sert pour la progression ≤ 7 %, les allégées adaptatives (2+1 dès 50 ans, blessure ou ≥ 6 h d'autres sports) et le multisport, `check()` la contrôle), `strength.ts` (renfo : niveau par expérience et pliométrie avec prérequis selon `plan.renfo` du moteur, contenu par spécialité, modules de mobilité `buildMobilite`/`joursMobilite`), `engine.ts` › `ecartsPlan` (aucun écart muet entre l'onboarding et le plan : chaque écart a sa note), `niveauTexte` (VDOT estimé affiché « ≈ N (estimé) »), objectif « Progresser » en cycles de 6 semaines avec test, forme courte de la qualité (`S.court`) dès 25 min, `vdotseances.ts` (VDOT des séances : répétitions des séances de qualité des 28 derniers jours contre les allures prévues ; ≥ 3 séances à +1 point médian → `releverPlan` monte les allures à venir d'1 point, au plus toutes les 3 semaines, jamais de baisse ; appliqué dans v2/vrai.ts, trace dans EP.log et EP.releves), `nolioplan.ts` (calendrier Nolio → semaines du plan, à l'identique ; séance structurée → étapes), `barres.ts`, `methode.ts`.
  **Moteur adaptatif** (`coach-*.ts`, doc `docs/MOTEUR-ADAPTATIF.md`) : `coach-donnees.ts` (séances et santé normalisées, provenance, doublons, couverture de synchro), `coach-realise.ts` (prévu ↔ réalisé : manquée seulement si la montre a synchronisé après ; sans montre = inconnue), `coach-charge.ts`, `coach-recup.ts` (VFC, FC repos, sommeil : état sans score, signaux persistants qui convergent), `coach-reponse.ts` (FC à allure comparable), `coach-decision.ts` (5 niveaux, protection de la périodisation), `coach-seance.ts` (transformations + validateur indépendant), `coach-moteur.ts › coachQuotidien` (appelé par v2/vrai.ts : bilan du lundi, récupération chaque jour, semaine en cours seulement ; EP.log, EP.coach.journal ; clé coach-mode = statique coupe le moteur). Ne pas confondre avec `coach.ts` (phrases du coach).
  Les modules marqués `// @ts-nocheck` viennent de l'ancien fichier unique : les typer quand on les touche.
- `scripts/build.mjs` — dist/app = app/web + app/static + donnees.js (Vite, IIFE) ; service worker versionné qui met tous les fichiers en cache.
- `i18n/en.json`, `i18n/pt.json` — clé = phrase française, nombres et dates masqués en `{0}`, `{1}`… Traduction à la volée des écrans V2 par
  `app/src/v2/langue.ts` (`window.TempoLangue`, clé `coach-lang`, choix dans l'onboarding et dans Moi) : phrase entière, sinon morceau par morceau
  (séparateurs « · », « : », « – »…). Phrases manquantes : `bash scripts/e2e/serve.sh` puis `node scripts/i18n/collecte.mjs /tmp/manque.json`.
- `scripts/audit/` — population de coureurs simulés (`population.mjs`, `gen.mjs`, fichiers .fit) et règles (`checks.mjs`). Le passage dans l’ancienne interface (`coherence.mjs`) a été retiré avec elle : à réécrire pour la V2. Méthode : `docs/AUDIT.md`.
- `scripts/veille/veille.mjs` + `.github/workflows/veille.yml` — veille de nuit des services externes (échec = avis GitHub).
- Retirés en novembre 2026 pour simplifier : cartes et parcours (MapLibre, Protomaps, itinéraires, suivi), Sommets, météo (prévisions Open-Meteo, allures ajustées à la chaleur ; core/weather.ts reste pour les tests) (voir l'historique git pour les reprendre). La musculation en salle est revenue comme rubrique de la barre du bas.
- `docs/PHILOSOPHIE.md` (philosophie d'entraînement : études, règles, ce qui est règle de terrain), `docs/GUIDE.md` (utilisateurs et administrateur), `docs/CONNECTEURS.md` (détails COROS/Garmin), `docs/A-FAIRE.md` (prochaines tâches).

## Règles du projet

- **Textes** : droit au but, phrases courtes ; une explication longue est masquée par défaut (ui/pur.ts). Toute phrase affichée est en français, chacune dans son propre élément (`<span>`) pour être traduite
  morceau par morceau ; ajouter sa traduction EN (le portugais n'est plus tenu à jour depuis décembre 2026 : ne plus ajouter de PT). Noms propres et noms d'utilisateur en `translate="no"`.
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
- Audit du moteur V2 : 200 profils dans `app/test/engine.test.ts` (`profils200.ts`), lancés par les tests de l’appli.
- Déploiement : chaque envoi sur `main` lance `.github/workflows/ci.yml` et `worker.yml` (déploiement Cloudflare).
