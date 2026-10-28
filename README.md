# Carnet de coach

Un carnet d’entraînement de course à pied qui explique ce qu’il calcule. Il propose la forme et la fatigue, des zones personnelles, des projections de chronos, un plan d’entraînement et la récupération mesurée par ta montre. Chaque chiffre est relié à sa source scientifique, en langage simple. Il existe en français, en anglais et en portugais, en mode clair ou sombre.

Les données viennent de ton **export Strava** et, en option, de ta **montre Garmin ou COROS** via un petit serveur qui t’appartient. L’analyse se fait sur ton téléphone ; rien n’est envoyé ailleurs.

## Trois façons de l’utiliser

| Version | Pour qui | Fichier |
|---|---|---|
| Appli installable | usage quotidien, synchronisation montre | `dist/app/`, servie par le serveur Cloudflare |
| Fichier autonome | ouvrir sans installation, même hors ligne | `dist/carnet-de-coach.html` |
| Aperçu Claude | démonstration | `dist/artifact.html` |

Synchroniser sa montre : **[docs/GUIDE.md](docs/GUIDE.md)**. Détails techniques des connecteurs : [docs/CONNECTEURS.md](docs/CONNECTEURS.md).

## Organisation

```
app/shell.html         gabarit HTML et styles de l’appli
app/src/main.ts        point d’entrée (aperçu et fichier autonome) ; main-pwa.ts pour l’appli installable
app/src/core/          calculs sans interface : sources, Daniels, CSV, FIT, zip, analyse, labo
app/src/ui/            interface : graphiques, onglets, objectifs, plan, langues, thème
app/src/pwa/           appli installable : synchro montre, envoi des séances ; social/ : compte (passkeys), amis, groupes
app/pwa/, app/static/  en-tête, panneau de synchro, manifeste, service worker, icônes, bibliothèques
i18n/en.json, pt.json  traductions (clé = phrase française, chiffres masqués en {0}, {1}…)
scripts/build.mjs      assemble les modules avec Vite et construit les trois versions dans dist/
worker/                serveur Cloudflare : Garmin (API personnelle), COROS (MCP + OAuth), comptes, amis, groupes, appli
scripts/e2e/           fausses montres, encodeur .fit, test de bout en bout
```

Les modules TypeScript sont issus du découpage de l’ancien fichier unique : ils portent `// @ts-nocheck` et reçoivent leurs types au fil des modifications. Le nouveau code est typé, et les nouveaux écrans sont écrits en Svelte.

## Développer

```bash
npm install && npm --prefix worker install
npm test                      # tests du serveur (node:test)
npm run check                 # vérification des types (TypeScript)
npm run build                 # dist/
npm install && npx playwright install chromium
npm run e2e                   # serveur réel + fausses montres + navigateur
```

Une phrase ajoutée dans l’appli doit avoir sa traduction dans `i18n/en.json` et `i18n/pt.json`. Le test de bout en bout liste celles qui manquent.

## Déploiement

À chaque envoi sur `main` :
- `.github/workflows/ci.yml` lance les tests, la construction et le parcours complet ;
- `.github/workflows/worker.yml` construit l’appli et déploie le serveur qui la sert, si les secrets Cloudflare sont présents.

Les réglages sont décrits dans le guide.

## Confidentialité

- La clé Garmin et l’autorisation COROS restent dans ton compte Cloudflare.
- Le code d’accès de l’appli ne quitte pas ton téléphone, sauf vers ton serveur.
- Le dépôt ne contient aucun secret.
