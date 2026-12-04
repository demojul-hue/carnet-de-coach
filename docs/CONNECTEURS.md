# Connecteurs : ce qui est utilisé, et d’où on le sait

Chaque point ci-dessous vient d’une source officielle ou du code d’un client officiel. Aucun connecteur ne lit de site web à la place de l’utilisateur.

## Garmin : API personnelle

- **Accès :** une clé créée par l’utilisateur sur [connect.garmin.com/app/settings/personalApiToken](https://connect.garmin.com/app/settings/personalApiToken). Elle est en lecture seule et réservée à un usage personnel.
- **Jeton :** `POST https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token` avec l’en-tête `Authorization: ApiKey <clé>`. La réponse est un JWT valable environ 24 h ; l’expiration est lue dans le champ `exp`. Il n’y a pas de jeton de renouvellement : on refait l’échange.
- **Données lues :**

  | Usage | Adresse | Limite |
  |---|---|---|
  | sorties | `/activitylist-service/activities/search/activities` | pages de 100 |
  | fichier `.fit` | `/download-service/files/activity/{id}` (zip) | |
  | VFC | `/hrv-service/hrv/daily/{début}/{fin}` | 366 jours |
  | FC de repos | `/usersummary-service/v2/dailysummaries` | 31 jours |
  | sommeil | `/sleep-service/sleep/dailySleepSummariesByDate` | 31 jours |
  | profil | `/userprofile-service/userprofile/settings` (poids en grammes) | |
  | FC max | `/biometric-service/heartRateZones/v2` | |

- **Pas d’envoi de séances :** l’API Training de Garmin est réservée aux partenaires professionnels.
- **Pas de lecture du calendrier :** l’API personnelle ne donne ni les séances programmées ni les plans (par exemple ceux envoyés par Nolio sur la montre) ; les séances n’y sont lisibles que rattachées à une activité faite (`/activity-service/activity/{id}/workouts`, client officiel garmin/connect-personal-api-python). Pour un plan de coach Nolio, passer par le connecteur Nolio (Moi › Nolio).
- **Sources :** [présentation de l’API personnelle](https://developer.garmin.com/gc-developer-program/personal/personal-api), [documentation Swagger](https://developer.garmin.com/gc-developer-program/personal/swagger-docs/), client officiel [garmin/connect-personal-api-python](https://github.com/garmin/connect-personal-api-python).

## COROS : serveur MCP officiel

- **Adresse :** `https://mcp.coros.com/mcp`, qui redirige vers la région du compte ; on peut aussi viser directement `mcpeu`, `mcpus` ou `mcpcn`. Le serveur est sans état : pas d’en-tête `Mcp-Session-Id`. `tools/list` est paginé par `nextCursor`.
- **Autorisation :** même parcours que le client officiel `coros-mcp` (npm) :
  1. découverte de l’émetteur par `/.well-known/openid-configuration` ;
  2. enregistrement dynamique (`/connect/register`, `token_endpoint_auth_method: none`) ;
  3. `/oauth2/authorize` avec PKCE S256 et `resource = <émetteur>/mcp` ;
  4. `/oauth2/token`, avec la portée `openid offline_access mcp.tools`.

  Le jeton d’accès et le jeton de renouvellement sont stockés dans le KV du serveur de l’utilisateur.
- **Outils utilisés :**
  - `querySportRecords` : sorties ;
  - `queryActivityFitFileDownloadUrls` ou `downloadActivityFitFiles` : fichiers `.fit`, **50 par 24 h** ;
  - `querySleepHrv` : 7 jours au plus par appel ;
  - `queryRestingHeartRate`, `querySleepOverview` ;
  - `queryUserInfo`, `queryFitnessAssessmentOverview` ;
  - `createScheduledWorkout` : séance planifiée entre aujourd’hui et J+90.
- **Format des séances :** il n’est publié que dans le schéma de `createScheduledWorkout`, renvoyé par `tools/list`. Le serveur construit chaque séance d’après ce schéma :
  - un bloc répété est imbriqué si le schéma le permet, sinon déroulé à plat ;
  - la séance est validée avant tout envoi ;
  - l’appli fait toujours un aperçu sans rien créer avant l’envoi réel ;
  - si un champ obligatoire reste inconnu, rien n’est envoyé et le schéma est renvoyé pour diagnostic.
- **Sources :** [coroslab/COROS-MCP](https://github.com/coroslab/COROS-MCP) (documentation des outils, FAQ, changelog) et le paquet npm `coros-mcp`.

## Pannes de connexion connues (novembre 2026)

- **COROS, page « Whitelabel Error Page » (400) :** la passerelle `mcp.coros.com` choisit la région selon l'adresse du serveur Cloudflare, pas celle de la personne : un compte européen se retrouvait sur `mcpus.coros.com`. L'appli envoie maintenant la région du compte (`/coros/login?region=eu|us|cn`, devinée au fuseau horaire, modifiable sous le bouton) ; le serveur la garde (`coros_region`) et inscrit une nouvelle appli à chaque connexion, comme le client officiel (une ancienne inscription peut avoir été effacée par COROS).
- **Garmin, clé à remettre souvent :** une clé personnelle Garmin expire après la durée choisie à sa création (30 jours par défaut, jusqu'à 1 an). Le serveur note un refus (`garmin_refusee`), `/status` le signale et l'appli demande une nouvelle clé en conseillant « 1 an ». La session de synchro est aussi copiée dans la base locale du téléphone pour survivre à un nettoyage du stockage du navigateur.

## Nolio : API v2, clé personnelle

- **Accès :** clé personnelle `nolio_sk_…` créée dans le portail API de Nolio (www.nolio.io/api), envoyée en `Authorization: Bearer`. Nolio la réserve aux abonnés payants (sinon `403 permission_denied`). Pas d'OAuth : il est réservé aux applications partenaires de Nolio.
- **Chaque utilisateur colle sa propre clé** (Moi › Connecter Nolio). Le serveur la vérifie par une lecture, puis la garde dans son espace KV (`u:<uid>:nolio_key`). En mode propriétaire : secret `NOLIO_API_KEY` ou la même clé en KV.
- **Lecture :** `GET /api/v2/real/trainings/` (`date_from`, `date_to`, `limit` ≤ 100, `starting_after`), sports via `GET /api/v2/sports/` (gardés 7 jours). Durées en `{value, unit:"s"}`, distances en `{value, unit:"km"}`. Pas de fichier .fit : la sortie arrive avec ses totaux ; un doublon d'une sortie déjà venue de la montre est écarté par l'appli.
- **Plan prévu :** `GET /api/v2/planned/trainings/` et `planned/competitions/` (dates, nom, sport, durée, distance, description) ; la séance structurée (`workout`) n'est que dans le détail, lu pour les 10 prochains jours (8 séances au plus, limite de 50 sous-requêtes de Cloudflare). L'appli en fait le plan affiché (core/nolioplan.ts).
- **Envoi du plan :** `POST /api/v2/planned/trainings/` avec `date_start`, `name`, `sport`, `workout` (étapes `step`/`repeat`, allures `raw` en `m:ss` `/km`). Toujours un essai `dry_run: true` d'abord ; Nolio n'empêche pas les doublons, donc le serveur garde les ids créés (`nolio_planned`) et ne renvoie pas deux fois la même séance.
- **Source :** guide de migration v1 → v2 publié par Nolio ([NolioApp/NolioAPI-Documentation](https://github.com/NolioApp/NolioAPI-Documentation)). La référence complète (`openapi.json`) n'a pas pu être lue : les noms des champs de fréquence cardiaque sont supposés (`hr_avg`, `hr_max`), à vérifier avec une vraie clé.

## Strava

Le carnet n’utilise **que l’export d’archive** que chaque utilisateur télécharge depuis son compte Strava. Il n’y a pas de lecture du site et pas d’appel à l’API Strava, dont les conditions interdisent notamment d’utiliser ses données pour de l’IA.

## Tests

Les tests ne touchent jamais les vrais services :

- `worker/test/*.test.mjs` simulent chaque réponse (24 tests) ;
- `scripts/e2e/mock-upstream.mjs` imite Garmin et COROS, y compris le parcours OAuth, le transport MCP en SSE et de vrais fichiers `.fit` générés par `scripts/e2e/fit.mjs` ;
- `bash scripts/e2e/all.sh` fait tourner le vrai serveur (`wrangler dev`) contre ces imitations et pilote l’appli dans Chromium.
