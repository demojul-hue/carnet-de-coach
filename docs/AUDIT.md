# Audit de qualité — 30 octobre 2026

Demande de Julien : un regard d'auditeur externe et de coach professionnel, sans rien de flagrant, bizarre ou étrange.

## Méthode

- `scripts/audit/gen.mjs` fabrique six coureurs simulés (débutante, amateur 10 km, marathonien, élite, reprise après arrêt, « pièges »
  avec courses anciennes et doublons). Chaque séance est un fichier FIT dont la fréquence cardiaque suit l'allure ; la vérité terrain
  (VDOT réel, kilométrage) est écrite dans `verite.json`.
- `scripts/audit/run.mjs` importe chaque archive Strava dans `carnet-de-coach.html` (Chromium), fixe un objectif et compare ce que l'appli
  affiche à la vérité terrain. `scripts/audit/shots.mjs` photographie chaque onglet à 360 px, en clair et en sombre.
- Usage : `node scripts/audit/gen.mjs <dossier>` puis `node scripts/audit/run.mjs <dossier>`.

## Constats corrigés

| Gravité | Constat | Correction |
|---|---|---|
| Haute | Une course de plus de trois mois fixait le niveau (VDOT 40,5 au lieu de ~47) | `core/niveau.ts` : fenêtre récente, décote avec l'âge, plafond de pente (`penteMax`) |
| Haute | Pour un petit volume, plan irréaliste : une sortie perdue, sortie longue plafonnée à 27 %, qualité trop dure | `core/planrules.ts` : part de la sortie longue, plafond de volume, profil de qualité (débutant / confirmé), échauffement proportionné |
| Haute | Cible de poids et masse grasse affichées : conseil non factuel, risque pour des profils fragiles | Retrait de la composition, remplacée par la corpulence (IMC et bande OMS) |
| Moyenne | Mêmes sorties comptées deux fois (montre + Strava) | `dedoublonner` dans `core/csv.ts` |
| Moyenne | Leviers de progrès hors sujet (ex. seuil pour un 5 km de débutante) | Leviers filtrés selon le profil et la distance visée |
| Moyenne | Projections marathon sans base d'endurance | `marOk` (≥ 35 km/sem sur 12 sem. et sortie longue ≥ 20 km) ; sinon note explicite |
| Moyenne | Pas de séances sur piste | `core/piste.ts` : VO2max, pyramide, vitesse, seuil, allures 5 et 10 km |
| Basse | Onglet Référence en dernier | Placé en premier dans Progrès |

## Audit visuel (360 px, profil « amateur 10 km »)

Page Aujourd'hui, Plan et Référence relues : six cases lisibles, cibles ≥ 44 px, aucun débordement, semaine type cohérente
(33 km, 4 sorties, piste le mardi, seuil le jeudi, sortie longue le dimanche). Rien de flagrant ; le questionnaire de bilan s'ouvre par-dessus
à la première analyse (voulu, fermable). Les captures des autres onglets et du mode sombre restent à relire.

## Reste à faire

- Vérifier une à une les sources scientifiques de `core/sources.ts` (en particulier les plus récentes).
- Passer en revue les textes de conseil (nutrition, sommeil) et la longueur de l'affûtage marathon.
- Audit visuel des onglets avec `scripts/audit/shots.mjs` (densité, contraste, états vides) ; poids du fichier (≈ 1,8 Mo).
