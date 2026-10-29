# À faire — reprise dans Claude Code

État au 29 octobre 2026 (version en ligne `f840539`) : comptes par passkey, amis, groupes et défis, bilan de l'athlète
chiffré, météo, navigation mobile (Aujourd'hui / Plan / Progrès / Groupes / Moi), zoom bloqué. Tout est testé (e2e : 52 ✓).

## 1. Page « Comment ça marche »

Demande de Julien : une page qui explique comment fonctionnent les calculs, avec un schéma (flow chart) pour que les gens
comprennent la philosophie des plans, en plus de la page Sources.

Proposition :
- Nouvelle page dans la rubrique **Moi**, à côté de Sources (`#methode`, ajouter l'onglet dans `SECS` de `app/src/ui/nav.ts`).
- Schéma SVG (clair et sombre, lisible à 360 px, de haut en bas sur téléphone) :
  sorties (montre, Strava, saisie) → nettoyage et météo → niveau (VDOT), zones, charge et fraîcheur
  → objectif → plan statique (périodisation : développement, spécifique, affûtage, course, récupération ; 80/20)
  → bilan de l'athlète → météo → plan dynamique (séance manquée, trop facile/dure, VFC, fatigue, régularité).
- Chaque bloc touchable : une phrase simple, le « pourquoi », et ses sources (`cite()`).
- La philosophie en quelques principes : progressivité, majorité de facile, deux séances de qualité, sortie longue
  plafonnée, récupération, individualisation, prudence quand un signal de santé apparaît.

## 2. Mode débutant, sans montre ni Strava

Demande de Julien : l'appli doit aussi s'adresser aux débutants. Les objectifs ne sont pas forcément des courses mais des
objectifs de progression ou d'amélioration, et on doit pouvoir utiliser l'appli sans connecter de montre ni Strava.

Proposition :
- Écran d'accueil à trois choix : connecter ma montre, importer Strava, « je débute / sans montre ».
- Sans montre : profil de base + auto-évaluation (« aujourd'hui je peux courir sans m'arrêter : < 1 min, 1–5, 5–15, 15–30,
  > 30 min », sorties par semaine) + bilan de l'athlète.
- Nouveaux types d'objectifs, sans date de course obligatoire : courir 30 min sans s'arrêter (course-marche progressive
  sur 8 à 10 semaines, 3 sorties par semaine), finir 5 km ou 10 km, améliorer sa forme générale, courir régulièrement.
- Module pur `app/src/core/beginner.ts` (avec tests) : plans en durée et en ressenti (pas d'allures), progression douce,
  semaine allégée toutes les 3 à 4 semaines, petit test tous les 6 semaines pour mesurer les progrès.
- Saisie manuelle d'une sortie (date, durée, distance facultative, ressenti 1–10) qui alimente l'analyse ; l'onglet Progrès
  s'affiche quand il y a assez de sorties.
- Sources à vérifier et citer (programmes de reprise progressive, course-marche, progression du volume chez le débutant).
