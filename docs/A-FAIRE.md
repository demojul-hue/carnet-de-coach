# À faire — reprise dans Claude Code

État au 29 octobre 2026 : comptes par passkey, amis, groupes et défis, bilan de l'athlète chiffré, météo, navigation mobile
(Aujourd'hui / Plan / Progrès / Groupes / Moi), page « Comment ça marche », nouvelle page d'accueil (séance, coach qui parle,
corps en jauge selon la disponibilité du jour, six cases, météo en dernier), classement des pages (le principal d'abord, le
reste derrière « Afficher plus de détails », zones et allures dans Progrès › Référence), colonnes 3D dans Évolution.
Tout est testé (e2e : `bash scripts/e2e/all.sh`, 0 ✗).

## 1. Mode débutant, sans montre ni Strava (conçu, pas commencé)

La spec est dans `docs/superpowers/specs/2026-10-29-mode-debutant-design.md` (mode débutant = étape, bascule vers le mode montre
confirmée par la personne, sorties saisies gardées sur le téléphone, plan en durée et en ressenti, pas d'adaptation automatique).
Il reste à écrire le plan d'implémentation (`superpowers:writing-plans`) puis à le réaliser. Le contenu ci-dessous rappelle la demande.

### Rappel de la demande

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

## 2. Reste de la relecture de la page d'accueil (points secondaires, non traités)

- Fiche : piège du focus clavier et défilement de la page derrière ; après « Voir le détail », donner le focus à la carte cible.
- L'état des cases (ok / attention / rouge) n'est annoncé que par la couleur : ajouter un libellé masqué pour les lecteurs d'écran.
- L'accueil se monte deux fois par calcul (crochets `plan` puis `render`) ; la carte météo dépend de l'événement `accueil:ready`.
- Pas de carte d'erreur si le montage de l'accueil échoue (les autres onglets en ont une).
- Case « Niveau » : pas de contrôle de finitude du VDOT ; texte « ou renseigne ton profil » de la case Cœur à revoir.
- Plan et Objectifs : repli `.low` posé sur les gabarits, à revoir avec de vraies données si une page paraît encore chargée.
