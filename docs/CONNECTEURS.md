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

## Polar : AccessLink v3

- **Accès :** OAuth 2.0. Une seule fois, l'administrateur crée un client sur [admin.polaraccesslink.com](https://admin.polaraccesslink.com) (un compte Polar Flow suffit) avec l'adresse de retour `https://<serveur>/polar/callback`, puis met `POLAR_CLIENT_ID` et `POLAR_CLIENT_SECRET` dans les secrets Cloudflare. Sans eux, l'appli propose les fichiers `.fit`.
- **Parcours :** `flow.polar.com/oauth2/authorization` (portée `accesslink.read_all`), jeton sur `polarremote.com/v2/oauth2/token`, puis inscription de la personne (`POST /v3/users`, obligatoire ; 409 = déjà inscrite ; 403 = consentements à accepter sur account.polar.com).
- **Données lues :** `/v3/exercises` et `/v3/exercises/{id}/fit` ; `/v3/users/nightly-recharge` (VFC RMSSD) et `/v3/users/sleep` ; `/v3/users/physical-info`.
- **Limites de Polar :** seulement les séances **envoyées après la connexion** et depuis **moins de 30 jours** ; nuits sur 28 jours. Il faut donc ouvrir Tempo au moins une fois par mois. L'historique passe par des fichiers `.fit` ou l'archive Strava. Pas d'envoi de séances.
- **Ce qui n'est pas utilisé :** la FC moyenne de nuit n'est pas une FC de repos ; la VO2max du profil n'a ni date ni origine : affichée dans Progrès › Niveau, jamais comptée.
- **Licence :** Polar interdit un service « similaire ou concurrent » de son écosystème et peut couper l'accès : à relire avant une ouverture au public.
- **Sources :** [documentation AccessLink](https://www.polar.com/accesslink-api/), [Nightly Recharge](https://apis.io/apis/polar/polar-nightly-recharge-api/), [Sleep](https://apis.io/apis/polar/polar-sleep-api/).

## Suunto : Cloud API

- **Accès :** réservé aux **organisations** acceptées dans le programme partenaire de Suunto, pas à l'usage personnel ([FAQ](https://apizone.suunto.com/faq), réponse annoncée sous deux semaines). Ensuite : `SUUNTO_CLIENT_ID`, `SUUNTO_CLIENT_SECRET`, `SUUNTO_SUBSCRIPTION_KEY` dans les secrets Cloudflare, adresse de retour `https://<serveur>/suunto/callback`.
- **Quota du palier développeur :** 10 appels par minute et 200 par semaine **pour toute l'appli** (source tierce) ; chaque fichier `.fit` compte. Il faut le palier de production pour plusieurs coureurs. Le score des groupes ne relit pas Suunto pour cette raison.
- **Données lues :** `/v3/workouts/`, `/v3/workouts/{clé}/fit`, `/247samples/sleep`. Identifiants de sport : [Activities.pdf](https://aspartnercontent.blob.core.windows.net/apizone/docs/Activities.pdf).
- **À vérifier avec un vrai accès :** la référence de l'API demande un compte partenaire. L'adresse du fichier `.fit`, l'unité de `since`, les champs de cardio (`hrdata`) et le sommeil viennent de sources tierces ([Open Wearables](https://openwearables.io/docs/providers/suunto-api-integration), [guide Nirmitee](https://nirmitee.io/blog/suunto-api-integration-guide/)) ; la FAQ de Suunto dit même que le sommeil n'est pas fourni.
- **Sans accord partenaire :** l'appli Suunto exporte chaque séance en `.fit` ; Tempo les lit dans Moi › Fichiers .fit (et à l'étape Montre).
- **intervals.icu écarté :** il reçoit Suunto, mais ses [conditions](https://www.intervals.icu/api-terms/) interdisent à une appli à plusieurs utilisateurs de collecter leurs clés personnelles.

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
