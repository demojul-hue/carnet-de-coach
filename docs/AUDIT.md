# Audit de cohérence du coach (novembre 2026)

Question posée : **ce que le coach propose est-il cohérent**, pour des coureurs très différents, avec des données propres
ou abîmées ? Le niveau estimé, les allures, les zones, le plan (charge, progression, affûtage), le jugement des séances,
les projections et les textes affichés ont été comparés à une vérité connue.

## Méthode

1. **Population simulée** (`scripts/audit/population.mjs`) : 32 coureurs tirés au sort (sexe, âge 19–69 ans, VDOT 30–72,
   12 à 140 km par semaine, 30 à 54 semaines d'historique, structure de semaine selon le niveau, objectif de 5 km au
   marathon dans 6 à 22 semaines, temps visé réaliste, ambitieux ou hors de portée) et 9 profils spéciaux :
   sans cardio, sans fichiers de montre, pic de charge brutal, très irrégulier (45 % de séances sautées), piste avec tours,
   senior de 71 ans, historique de 5 semaines, reprise après 11 semaines d'arrêt, élite (VDOT 69, 116 km/sem).
   **41 coureurs, 5 970 sorties**.
2. **Simulateur physiologique** (`scripts/audit/gen.mjs`) : chaque sortie est produite seconde par seconde dans un vrai
   fichier .fit (tours compris pour la piste et une partie des fractionnés). Allure à une fraction de la VO2max du jour
   (formules de Daniels et Gilbert), fréquence cardiaque suivant la réserve de VO2 (Swain 1997), dérive cardiaque, bruit,
   dénivelé, chronos de course tirés du VDOT du jour. La « vérité » (VDOT, type de chaque séance, objectif) est écrite à part.
3. **Passage dans l'appli** (`scripts/audit/coherence.mjs`) : chaque archive est importée dans le fichier autonome, dans
   Chromium à 360 px, avec un objectif, un plan statique ou dynamique et, pour un coureur sur deux, un bilan
   (douleur au genou et vie chargée ; signaux de manque d'énergie ; débutant travaillant de nuit). On relève tout ce que
   le coach calcule et affiche, onglet par onglet.
4. **Contrôles** (`scripts/audit/checks.mjs`), classés haute / moyenne / basse gravité : niveau contre la vérité,
   ordre des allures et allure seuil de Daniels, zones et FC max, plan (deux jours durs de suite, part de la sortie longue,
   part facile 80/20, progression semaine à semaine, départ trop haut, pic, veille et jour de course, affûtage, statut de
   l'objectif contre son ambition, volume malgré des signaux de manque d'énergie), projections, textes NaN ou « undefined »,
   graphiques aux coordonnées NaN, débordements à 360 px, séances mal reconnues.
5. **Vrais fichiers de montre** (`scripts/audit/fit-reels.mjs`) : les jeux de test publics de deux décodeurs FIT
   (python-fitparse, tormoder/fit : Garmin, Wahoo, Suunto, fichiers corrompus, tronqués, multisport, vélo, piscine).

## Résultats

| | 1er passage | après corrections |
|---|---|---|
| Constats de gravité haute | 42 | 5 |
| Constats de gravité moyenne | 274 | 31 |
| Constats de gravité basse | 425 | 62 |
| Séances reconnues (type juste) | 70 % | 99 % |

Sur 41 coureurs, 650 semaines de plan et 2 415 séances jugées.

### Ce qui a été corrigé

- **Niveau des coureurs sans course récente.** Sans performance des 90 derniers jours, l'appli prenait un VDOT par défaut
  de 40, ou le meilleur footing (bien en dessous du vrai niveau : on ne court pas à fond un footing). Nouveau module
  `core/vdotcardio.ts` : niveau estimé d'après le cardio (%FC de réserve ≈ %VO2 de réserve, Swain 1997), médiane des
  meilleures sorties régulières, dit comme une estimation dans l'interface. Un effort maximal récent reste prioritaire.
  Un nom de sortie générique (« Course à pied ») n'est plus pris pour une course.
- **Projections et objectifs.** Sans tendance mesurable, l'appli ne prévoyait que +0,15 VDOT par mois au mieux : des
  objectifs raisonnables étaient « hors de portée ». Le scénario ambitieux suit désormais la progression que Daniels juge
  tenable (environ 1 point toutes les 4 à 6 semaines pour qui débute, moins pour un confirmé ; règle de terrain dite comme telle).
- **Bilan « manque d'énergie »** : le volume devait rester stable mais montait encore de semaine en semaine (référence
  jamais posée quand la première semaine était déjà une semaine de développement).
- **Sortie longue** : elle pouvait peser 45 % de la semaine pour qui avait l'habitude d'une grosse sortie ; plafonnée à 40 %.
- **Jugement des séances** (`core/qualite.ts`) : un bloc au seuil au milieu d'un footing était lu « course » ; une course
  exige maintenant un effort sur l'essentiel de la sortie, et un bloc continu de 10 à 20 min à l'allure seuil est reconnu.
  Un pic d'une minute dans une côte ne fait plus un fractionné.
- **Graphiques** : l'Évolution d'un coureur à historique court affichait des coordonnées NaN (erreur JavaScript) ; message
  « Pas encore assez de données » à la place, et phrase d'introduction sans « NaN ».
- **Séances au seuil** reconnues aussi par les zones (au moins 15 min en zones 4–5) et par le meilleur bloc de 10 min ;
  de 70 % à 99 % de séances bien reconnues.
- **Renforcement à 360 px** : la dose (« 2 × 12 · prévention ciblée ») dépassait de l'écran ; elle passe à la ligne.
- **Vrais fichiers .fit** : horodatage absurde (33 millions de minutes) sur un fichier à l'horloge remise à zéro, découplage
  de −403 %, fausses répétitions en terrain vallonné ou sur un enregistrement espacé (« smart recording »), fichiers FIT
  enchaînés. Après correction : 25 fichiers d'activité lisibles, 0 problème.

### Ce qui reste (connu, assumé)

- **FC max sans effort maximal** : sans course ni effort à fond, la montre ne voit pas la vraie FC max (10 à 15 bpm
  en dessous) et la formule d'âge peut se tromper d'autant. Les 4 constats hauts restants (niveau sous-estimé de 3,5 à
  4,3 points) viennent tous de là : historique de 5 semaines, ou aucune course depuis plus de 3 mois avec une FC max vue
  trop basse. Le niveau se recale dès la première course ou le premier test de 5 km ; renseigner sa FC max dans le profil
  corrige aussi. Une correction automatique (moyenne entre FC vue et formule d'âge) a été essayée : gain négligeable,
  retirée.
- **Bilan « manque d'énergie » d'un coureur en reprise** (1 constat haut) : les 2 premières semaines sont réduites par la
  règle de reprise, puis le volume revient au niveau d'avant et y reste. Comportement voulu ; le contrôle le compte à tort
  comme une hausse.
- **Zones en % de FC max** (Seiler) : pour une FC de repos très haute (76 bpm), un footing tranquille tombe en partie en
  zone 3 et le coach le dit « zone grise ». C'est la limite connue des zones en % de FC max ; une version en FC de réserve
  serait plus juste pour ces profils.
- **Niveau d'un coureur irrégulier ou sans course** : l'estimation cardio reste à quelques points près (dite comme telle).
- **Type de séance** : un tempo couru plus vite que prévu peut être lu « course », un fractionné sur des répétitions très
  courtes sans tours peut être lu « footing » ; le jugement de qualité reste cohérent avec ce qui a été lu.

## Relancer l'audit

```bash
node scripts/audit/population.mjs /tmp/pop          # ≈ 1 min, 160 Mo
npm run build
node scripts/audit/coherence.mjs /tmp/pop /tmp/aud 4   # ≈ 8 min
node scripts/audit/checks.mjs /tmp/pop /tmp/aud /tmp/rapport.json
node scripts/audit/fit-reels.mjs <dossier avec des .fit>
```

---

## Audit précédent (30 octobre 2026) : qualité générale

Demande de Julien : un regard d'auditeur externe et de coach professionnel, sans rien de flagrant, bizarre ou étrange.

### Méthode

- `scripts/audit/gen.mjs` fabrique six coureurs simulés (débutante, amateur 10 km, marathonien, élite, reprise après arrêt, « pièges »
  avec courses anciennes et doublons). Chaque séance est un fichier FIT dont la fréquence cardiaque suit l'allure ; la vérité terrain
  (VDOT réel, kilométrage) est écrite dans `verite.json`.
- `scripts/audit/run.mjs` importe chaque archive Strava dans `carnet-de-coach.html` (Chromium), fixe un objectif et compare ce que l'appli
  affiche à la vérité terrain. `scripts/audit/shots.mjs` photographie chaque onglet à 360 px, en clair et en sombre.
- Usage : `node scripts/audit/gen.mjs <dossier>` puis `node scripts/audit/run.mjs <dossier>`.

### Constats corrigés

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

### Audit visuel (360 px, profil « amateur 10 km »)

Page Aujourd'hui, Plan et Référence relues : six cases lisibles, cibles ≥ 44 px, aucun débordement, semaine type cohérente
(33 km, 4 sorties, piste le mardi, seuil le jeudi, sortie longue le dimanche). Rien de flagrant ; le questionnaire de bilan s'ouvre par-dessus
à la première analyse (voulu, fermable). Les captures des autres onglets et du mode sombre restent à relire.

### Reste à faire

- Vérifier une à une les sources scientifiques de `core/sources.ts` (en particulier les plus récentes).
- Passer en revue les textes de conseil (nutrition, sommeil) et la longueur de l'affûtage marathon.
- Audit visuel des onglets avec `scripts/audit/shots.mjs` (densité, contraste, états vides) ; poids du fichier (≈ 1,8 Mo).
