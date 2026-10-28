# Mise en route : synchroniser ta montre

Sans montre connectée, le carnet fonctionne déjà avec ton export Strava. Ce guide ajoute la synchronisation automatique avec **Garmin** et/ou **COROS**. Compte 20 minutes la première fois. Tout est gratuit.

Le principe :

```
ta montre ─▶ Garmin Connect / COROS ─▶ ton serveur Cloudflare ─▶ l’appli sur ton téléphone
```

Le serveur t’appartient : c’est un petit programme hébergé sur ton propre compte Cloudflare (offre gratuite). Il sert à la fois l’appli et la synchronisation, à une seule adresse, donc le dépôt GitHub peut rester privé. Ta clé Garmin et ton autorisation COROS restent sur le serveur. Elles ne sont jamais dans l’appli ni dans ce dépôt.

---

## 1. Créer le serveur sur Cloudflare

1. Crée un compte sur [dash.cloudflare.com](https://dash.cloudflare.com/sign-up). L’offre gratuite suffit.
2. Installe [Node.js](https://nodejs.org) (version 20 ou plus), puis, dans le dossier `worker` du dépôt :
   ```bash
   npm install
   npx wrangler login
   npx wrangler kv namespace create KV
   ```
   La dernière commande affiche un identifiant (`id = "…"`). Garde-le : il sert à l’étape 3 ou au déploiement automatique.
3. Choisis un **code d’accès** : une longue suite aléatoire d’au moins 20 caractères (un gestionnaire de mots de passe le fait très bien). L’appli l’enverra à chaque synchronisation. Enregistre-le comme secret :
   ```bash
   npx wrangler secret put APP_TOKEN
   ```

## 2. Garmin (option)

Garmin propose une **API personnelle** officielle : une clé, en lecture seule, pour ton propre compte.

1. Ouvre [connect.garmin.com/app/settings/personalApiToken](https://connect.garmin.com/app/settings/personalApiToken) et crée une clé.
2. Enregistre-la sur ton serveur :
   ```bash
   npx wrangler secret put GARMIN_API_KEY
   ```

Ce que le carnet récupère : tes sorties de course (avec le fichier détaillé `.fit`), la VFC de chaque nuit, la FC de repos, le sommeil, ton poids, ta taille et ta FC max.
Ce qu’il ne peut pas faire : envoyer des séances sur une montre Garmin. Garmin réserve cette fonction aux entreprises partenaires.

La clé est personnelle : ne la partage pas et n’en mets pas dans l’appli. Chaque ami qui veut la synchronisation Garmin crée son propre serveur avec sa propre clé.

## 3. Déployer

**À la main :** dans `worker/wrangler.toml`, remplace `REMPLACE_PAR_L_IDENTIFIANT_KV` par ton identifiant KV. Ensuite, depuis la racine du dépôt :

```bash
node scripts/build.mjs          # construit l’appli dans dist/app, que le serveur publie
cd worker && npx wrangler deploy
```

Wrangler affiche l’adresse du serveur, du type `https://carnet-sync.ton-pseudo.workers.dev`.

**Automatiquement avec GitHub :** à chaque envoi sur `main`, `.github/workflows/worker.yml` teste, construit l’appli et déploie le serveur. Dans *Settings › Secrets and variables › Actions* du dépôt, ajoute :

| Type | Nom | Valeur |
|---|---|---|
| secret | `CLOUDFLARE_API_TOKEN` | jeton créé sur Cloudflare (*My Profile › API Tokens*, modèle « Edit Cloudflare Workers ») |
| secret | `CLOUDFLARE_ACCOUNT_ID` | identifiant de compte (colonne de droite du tableau de bord Cloudflare) |
| variable | `KV_NAMESPACE_ID` | option, si l’identifiant KV n’est pas déjà dans `wrangler.toml` |
| variable | `ALLOWED_ORIGIN` | option, seulement si l’appli est aussi publiée à une autre adresse |
| variable | `COROS_REGION` | option : `eu`, `us` ou `cn` |

`APP_TOKEN` et `GARMIN_API_KEY` ne vont **pas** dans GitHub : ils restent chez Cloudflare (étapes 1 et 2).

## 4. Installer l’appli

L’appli est à l’adresse du serveur, par exemple `https://carnet-sync.ton-pseudo.workers.dev`. Ouvre-la sur ton téléphone :
- **iPhone** (Safari) : *Partager › Sur l’écran d’accueil* ;
- **Android** (Chrome) : bouton *Installer l’appli*.

Dans l’appli, étape 3 « Synchronisation » : l’adresse du serveur est déjà remplie. Ajoute ton code d’accès, puis *Enregistrer et synchroniser*. Le bouton *Tester la connexion* vérifie chaque maillon et dit lequel coince.

## 5. COROS (option)

COROS passe par son serveur officiel « MCP » et une autorisation classique (OAuth), comme pour une appli tierce. Aucun mot de passe COROS ne transite par le carnet.

1. Dans l’appli, appuie sur **Connecter COROS**. Une page COROS s’ouvre.
2. Connecte-toi et autorise l’accès.
3. Reviens dans l’appli et appuie sur **Synchroniser**.

Ce que le carnet récupère : tes sorties avec leur fichier `.fit`, la VFC, la FC de repos, le sommeil, ton profil et l’évaluation de forme calculée par COROS (VO2max, seuil, prédictions).

Quota : COROS autorise 50 fichiers `.fit` par jour. Lors de la première synchronisation d’un long historique, les fichiers suivants sont récupérés automatiquement les jours d’après. Les sorties apparaissent tout de suite. Seul le détail seconde par seconde arrive plus tard.

**Envoyer le plan sur ta montre (expérimental) :** onglet *Plan › Envoyer sur ma montre COROS*. Les séances des 7 ou 14 prochains jours sont d’abord vérifiées sans rien créer. Tu confirmes ensuite, et elles apparaissent dans ton calendrier COROS. Si COROS demande un format que le carnet ne sait pas remplir, rien n’est envoyé et un bouton *Copier le diagnostic* te permet de nous le transmettre.

Si la connexion échoue (compte hors d’Europe, par exemple), mets la variable `COROS_REGION` à `eu`, `us` ou `cn`, puis redéploie.

## En cas de souci

| Message | Que faire |
|---|---|
| Code d’accès refusé | le code saisi dans l’appli doit être identique à `APP_TOKEN` |
| Origine non autorisée | l’appli est ouverte depuis une autre adresse que le serveur : ajoute cette adresse dans `ALLOWED_ORIGIN` (sans `/` final ni chemin) |
| Garmin refuse la clé API | recrée une clé et refais `wrangler secret put GARMIN_API_KEY` |
| COROS refuse le jeton | appuie sur *Reconnecter COROS* |
| Ajoute d’abord l’espace de stockage KV | l’identifiant KV manque dans `wrangler.toml` |

`npx wrangler tail` affiche en direct ce que fait ton serveur.
