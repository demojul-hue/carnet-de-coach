# Mode débutant, sans montre ni Strava — spécification

Date : 29 octobre 2026. Source de la demande : `docs/A-FAIRE.md`, point 2.

## Objectif

Permettre à une personne qui débute d'utiliser l'appli sans connecter de montre ni Strava, avec des objectifs de progression
(pas seulement des courses). Le mode débutant est une **étape** : on peut passer ensuite au mode montre sans perdre son historique.

## Décisions prises

- Mode débutant = étape, pas profil séparé. Le passage au mode montre est **proposé puis confirmé par la personne** (jamais automatique).
- Sorties saisies à la main : stockées **sur le téléphone seulement** (`coach-manual-runs`), comme `coach-goals`. Pas de route serveur.
- L'écran à trois choix s'affiche à la **première ouverture seulement** ; un lien « Passer en mode montre » reste dans Moi.
- Le plan **ne s'adapte pas tout seul** : si une semaine est manquée ou trop dure, l'appli propose de la répéter ou de continuer, et la personne choisit.
- Approche : un jeu de données synthétique alimente `analyse()` et `render()` ; seuls le plan et quelques cartes changent.

## 1. Flux de données

- « Je débute » crée `D = {runs: [], lastDate: aujourd'hui}` plus les sorties manuelles ; `analyse` et `render` tournent normalement.
- `coach-manual-runs` : liste de `{id, date, minutes, km?, rpe}`. Un adaptateur les convertit en sorties au format de la montre, sans fréquence
  cardiaque. Sans distance saisie, elle est estimée à partir de la durée et d'une allure de débutant, et marquée « estimée ».
- `coach-mode` : `beginner` ou `watch`. L'historique manuel est conservé au changement de mode.
- `analyse` doit supporter l'absence de FC et de VDOT (valeurs neutres) ; les écrans concernés affichent « pas assez de données ».
  Vérification explicite par un test avec zéro sortie, puis avec des sorties manuelles seules.

## 2. Plan débutant — `app/src/core/beginner.ts`

Module pur, TypeScript strict, testé (`app/test/beginner.test.ts`), sans accès au stockage ni à la date réelle.

Entrées : niveau de départ (temps de course continue : < 1, 1–5, 5–15, 15–30, > 30 min), sorties par semaine (2 à 4), objectif
(30 min sans s'arrêter, 5 km, 10 km, forme générale, régularité), jours disponibles et effets du bilan, sorties saisies.

Sortie : semaines de jours `{k, title, det, min, z}` (minutes et ressenti, sans allure ni km), séances en alternance course/marche
(« 8 × (1 min de course, 2 min de marche) »), la course s'allongeant et la marche raccourcissant.

Règles :
- progression d'au plus ~10 % de temps de course d'une semaine à l'autre (règle de terrain, annoncée comme telle) ;
- semaine allégée (~−25 %) toutes les 3 à 4 semaines ;
- petit test toutes les 6 semaines pour mesurer les progrès ;
- au moins un jour de repos entre deux sorties ;
- durée : 8–10 semaines (30 min), 10–12 (5 km), 14–16 (10 km) ;
- semaine manquée ou ressenti > 7/10 : **proposition** de répéter la semaine, pas de décision automatique ;
- douleur ou signal de santé du bilan : progression réduite, comme dans le plan actuel.

Sources (à vérifier avant d'entrer dans `core/sources.ts`) : programmes de reprise progressive et course-marche, progression du volume
et blessure (`nielsen2014` existe déjà). Un seuil qui n'est pas prouvé est dit « règle de terrain » ou « estimation ».

## 3. Interface

- Écran d'accueil en Svelte 5 (runes), première ouverture seulement : « Connecter ma montre », « Importer Strava », « Je débute / sans montre ».
  Cibles ≥ 44 px, rien ne dépasse à 360 px.
- « Je débute » : profil de base → auto-évaluation → objectif → bilan de l'athlète (étapes sautables quand c'est possible).
- Objectifs : second type « Objectif de progression », sans date de course. Les objectifs de course existants sont inchangés ;
  ajouter une course propose le passage au mode montre.
- Aujourd'hui : séance du jour en durée et ressenti, bouton « J'ai couru » → saisie (date, durée, distance facultative, ressenti 1–10),
  modifiable et supprimable.
- Plan : même rendu en tuiles, sans allures ni zones de FC.
- Progrès : à partir de 4 sorties saisies (temps de course continue, sorties par semaine, ressenti) ; avant, message indiquant combien il en manque.
- Textes : français, un `<span>` par phrase, traductions EN et PT, ton encourageant, sans jargon (pas de VDOT, charge, fraîcheur).

## Hors périmètre

Synchronisation des sorties par le compte, export, adaptation automatique du plan, import de sorties depuis un fichier.

## Vérification

Tests purs du plan (progression, semaines allégées, tests de progrès, jours de repos) ; test d'`analyse` sans FC ; `tsc` ; build ;
e2e étendu avec un parcours débutant (accueil → profil → objectif → saisie d'une sortie → Progrès) ; contrôle 360 px ; clés i18n EN/PT complètes.
