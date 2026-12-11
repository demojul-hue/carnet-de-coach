# Philosophie d'entraînement de Tempo

Ce que le coach de Tempo applique, d'où ça vient, et ce qui reste une règle de terrain. Les références complètes sont dans
`app/src/core/sources.ts` (page Sources de l'appli). Mis à jour le 26 novembre 2026.

## 1. Le niveau et les allures — Daniels

- **Niveau (VDOT)** tiré des meilleures sorties récentes, ou du cardio sans course récente (Swain 1997), ou du temps déclaré.
- **Cinq allures** (facile, marathon, seuil, VMA, vitesse) par les équations de Daniels (2014). Les allures faciles suivent
  le chrono (voir Endurance) : depuis le 7 déc. 2026, plus aucune allure du plan ne vient du cardio de la montre (jugé peu
  fiable par Julien) ; l'allure courue en Z2 et la relation cardio–vitesse ne sont plus que des repères.
- **Allures** (9 déc. 2026, demande de judo) : toutes selon Daniels, du VDOT du plan. E = 59 à 74 % de la VO2max, M = allure
  de course du marathon, T = 88 %, I = 97,5 %, R = allure du mile (core/engine.ts pacesOf). Du 7 au 9 déc., les footings étaient
  à 65–75 % de la vitesse au seuil (plus lents).
- **Zones d'allure Z1–Z5** (core/zonesallure.ts, une seule règle pour Progrès et le plan) : Z1 plus lent que E, Z2 = E,
  Z3 autour de M, Z4 autour de T, Z5 = I et R ; bornes à mi-chemin entre deux allures de Daniels (*règle de Tempo*).
- **Niveau qui suit les performances** (core/vdotperf.ts) : après la création du plan, une course, un meilleur effort de
  1 500 m et plus ou une répétition de 1 000 m et plus qui vaut un VDOT plus haut relève tout le plan (jamais de baisse).
  Une répétition non courue à fond est une borne basse du niveau (*règle de Tempo*). Garde-fous : activité aberrante,
  plus de 8 points au-dessus du plan, parcours vallonné pour les segments.
- **Zones cardiaques** : une seule règle pour Progrès et le plan (core/zonesfc.ts). FC de repos connue : Karvonen, bornes à
  60, 70, 80 et 90 % de la FC de réserve (pourcentages = repères d'entraîneurs). Sinon % de FC max (Seiler). Un test
  d'effort saisi passe avant.

## 2. Les temps estimés — prudents au-delà du semi

- **Jusqu'au semi** : équivalences de Daniels, bien calibrées chez les amateurs (Vickers & Vertosick 2016, 2 303 coureurs).
- **Marathon** : ces équivalences sont trop rapides d'au moins 10 min pour la moitié des amateurs. Tempo applique le modèle 1
  de Vickers & Vertosick : v = 0,160 + 0,831 × v(Riegel, depuis le semi) + 0,064 × (milles/semaine / 10), et garde le plus
  lent de ce temps et de celui de Daniels. Exemple, VDOT 45 : Daniels 3:28 ; 30 km/sem → ≈ 3:50 ; 60 km/sem → ≈ 3:42.
- **Marathon déjà couru** (2 dernières années) : l'écart d'endurance mesuré sur ce marathon prime.
- **Au-delà** (trail en km-effort) : loi de puissance avec l'exposant semi → marathon ainsi obtenu. Extrapolation.
- **Progression** jusqu'à la course : « réaliste » = 60 % de la tendance mesurée (40 % de la pente plafond de Daniels sans
  tendance), et 75 % du retour vers un record des 24 derniers mois. Règle de terrain, volontairement prudente.

## 3. Le volume

- **Le volume est le premier levier** en endurance (Haugen 2022, Casado 2022 chez les fondeurs ; Vickers 2016 et Tanda 2011
  au marathon chez les amateurs : à niveau égal, plus de km/semaine = marathon plus rapide).
- **Le volume part de la capacité du coureur, pas de l'objectif** : point de départ = volume actuel (4 et 12 dernières
  semaines), capacité = meilleure moyenne de 8 semaines sur 2 ans. Un coureur à 90 km/sem qui prépare un 5 km garde ses
  90 km et peut monter jusqu'à +20 % : le volume porte la performance jusqu'au 5 000 m (Haugen 2022).
- **Le volume visé dépend d'abord du niveau (VDOT)** : au pic, pour un 10 km, VDOT 35 → 30 km/sem, 40 → 40, 45 → 52,
  50 → 65, 55 → 80, 60 → 95, 65 → 115, 70 → 135 ; × 0,95 au 5 km, × 1,1 au semi, × 1,2 au marathon. Repères cohérents avec
  les volumes observés chez les amateurs (Vickers 2016), les fondeurs de haut niveau (Haugen 2022) et la relation de Tanda
  2011 ; règle de terrain de Tempo. - **Le temps visé compte aussi** : le niveau retenu est le plus haut du niveau actuel et de celui qu'exige le temps visé
  (un semi en 1:11 = VDOT ≈ 64 → environ 120 km/sem au pic). Les sorties suivent : environ 15 km par sortie, de 3 à 7
  par semaine (jamais plus que les jours disponibles du bilan), et deux footings doublés au-delà de 100 km en 7 sorties.
- **Jamais en dessous de la capacité du coureur** : un coureur qui court déjà plus que ce repère garde son volume et peut
  monter de 10 à 28 % au-dessus de sa meilleure moyenne de 8 semaines.
- **Progression** : +7 %/semaine au plus (+8 % en philosophie « volume »), une semaine allégée sur quatre (75 %) (Nielsen 2014 ;
  Gabbett 2016). Plus de plafond « 1,7 × le volume actuel + 10 km » depuis décembre 2026 : le volume au pic suit l'objectif,
  seuls le temps disponible et la montée de 7 %/semaine le limitent (choix de Julien ; l'appli signale un objectif hors de portée).

## 4. L'intensité

- **≈ 80 % du temps en endurance facile**, deux séances de qualité par semaine au plus (Seiler 2010 ; Stöggl & Sperlich 2014 ;
  Casado 2022 : répartition pyramidale chez les meilleurs, le seuil au centre).
- **Quantités par séance** (Daniels) : seuil ≤ 10 % du volume de la semaine, VMA ≤ 8 %, vitesse ≤ 5 %.
- **Pas de VMA sous 25 km/sem ou sous VDOT 35** : on construit la base d'abord (Daniels).
- **Bloc spécifique** (5 à 8 semaines selon la distance) : allure de course de plus en plus présente.
- **Sans piste** : mêmes séances sur route ; répétitions ≥ 600 m au GPS, ≤ 400 m au temps.
- **Allures voisines** (décembre 2026) : allures de course du 3, 5 et 10 km au même VDOT (Daniels). Pyramide et échelle :
  400 m et moins vers l'allure 3 km, 600–800 m à l'allure VMA, 1 000 m et plus à l'allure 5 km. Seuil : deux formes qui
  finissent à l'allure 10 km (dernier kilomètre, 5 dernières minutes). Pour les coureurs lents, un écart d'au moins 1,5 %
  est gardé : *règle de terrain*.

## 5. La sortie longue

- **Fin plus soutenue pour toutes les distances** (*règle de terrain*, à la manière de Pfitzinger et Daniels) : hors base,
  semaine allégée et affûtage, une semaine sur deux. 5 et 10 km : en alternance 3 à 5 km de fin à l'allure marathon et
  2–3 km de fin au seuil ; semi en développement : fin à l'allure marathon. Jamais à côté d'une séance de qualité.
- 27 à 42 % du volume selon le nombre de sorties (Daniels : 25–30 % à 5 sorties et plus), au plus 150 min (180 en bloc
  marathon, 150–240 en trail), et pas plus de 10 % au-dessus de la plus longue des 30 derniers jours.

## 6. L'affûtage — Bosquet 2007

- Méta-analyse : 8 à 14 jours, volume réduit de 41 à 60 %, intensité et fréquence gardées.
- Tempo : marathon sur 3 semaines dégressives (75 %, 60 %, puis 45 % la semaine de course ; Pfitzinger 2019), semi et 10 km
  sur 2 semaines (70 % puis 50 % ; 10 km passé de 1 à 2 semaines en décembre 2026), 5 km et moins sur la semaine de course (55 %).

## 7. Adapter au jour le jour

- Plan dynamique : séance allégée ou déplacée selon la fatigue (charge aiguë/chronique, Banister ; VFC, Plews 2013),
  la douleur, une pause de 14 jours et plus, l'altitude.
- Bilan de l'athlète : antécédents, disponibilité, énergie (RED-S, Mountjoy 2023) limitent la progression.

## Ce que Tempo ne prétend pas

- Aucune étude ne désigne un plan « meilleur que tous les entraîneurs » : Tempo combine le consensus des études et des
  plans publiés, et dit quand un chiffre est une règle de terrain.
- Les temps estimés supposent un parcours plat, sans vent ni chaleur, après affûtage.
