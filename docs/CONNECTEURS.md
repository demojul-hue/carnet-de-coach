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

## Strava

Le carnet n’utilise **que l’export d’archive** que chaque utilisateur télécharge depuis son compte Strava. Il n’y a pas de lecture du site et pas d’appel à l’API Strava, dont les conditions interdisent notamment d’utiliser ses données pour de l’IA.

## Tests

Les tests ne touchent jamais les vrais services :

- `worker/test/*.test.mjs` simulent chaque réponse (24 tests) ;
- `scripts/e2e/mock-upstream.mjs` imite Garmin et COROS, y compris le parcours OAuth, le transport MCP en SSE et de vrais fichiers `.fit` générés par `scripts/e2e/fit.mjs` ;
- `bash scripts/e2e/all.sh` fait tourner le vrai serveur (`wrangler dev`) contre ces imitations et pilote l’appli dans Chromium.
