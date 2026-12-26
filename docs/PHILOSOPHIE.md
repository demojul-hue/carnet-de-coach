# Philosophie d'entraînement de Tempo

Ce que le coach de Tempo applique, d'où ça vient, et ce qui reste une règle de terrain. Les références complètes sont dans
`app/src/core/sources.ts` (page Sources de l'appli). Mis à jour le 26 novembre 2026.

## 1. Le niveau et les allures — Daniels

- **Niveau (VDOT)** tiré des meilleures sorties récentes, ou du cardio sans course récente (Swain 1997), ou du temps déclaré.
- **Cinq allures** (facile, marathon, seuil, VMA, vitesse) par les équations de Daniels (2014). Les allures faciles suivent
  le chrono (voir Endurance) : depuis le 7 déc. 2026, plus aucune allure du plan ne vient du cardio de la montre (jugé peu
  fiable par Julien) ; l'allure courue en Z2 et la relation cardio–vitesse ne sont plus que des repères.
- **Endurance** (décembre 2026, choix de Julien) : 70 à 80 % de la vitesse au seuil depuis le 25 déc. (≈ 61–70 % de la VMA ; 65–75 % du 7 au 25 déc., relevé pour coller à Daniels après la revue coach des 1000 plans), *règle de
  terrain* des entraîneurs français, plus lente que le E de Daniels. Marathon, seuil, VMA et vitesse restent de Daniels.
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
- **Progression** : +7 %/semaine au plus (+8 % en philosophie « volume »), une semaine légère sur quatre (75 %) (Nielsen 2014 ;
  Gabbett 2016). Plus de plafond « 1,7 × le volume actuel + 10 km » depuis décembre 2026 : le volume au pic suit l'objectif,
  seuls le temps disponible et la montée de 7 %/semaine le limitent (choix de Julien ; l'appli signale un objectif hors de portée).

## 4. L'intensité

- **≈ 80 % du temps en endurance facile**, deux séances de qualité par semaine au plus (Seiler 2010 ; Stöggl & Sperlich 2014 ;
  Casado 2022 : répartition pyramidale chez les meilleurs, le seuil au centre).
- **Quantités par séance** (Daniels) : seuil ≤ 10 % du volume de la semaine, VMA ≤ 8 %, vitesse ≤ 5 %.
- **Seuil à la norvégienne** (choix de Julien, 26 déc. 2026) : le coureur confirmé du 10 km au semi fait 2 séances de seuil
  fractionné par semaine (n × 1000 m récup. 1 min, n × 400 m récup. 30 s, n × 6 min récup. 1 min), chacune dans la limite
  de Daniels pour le seuil ; au marathon, 1 séance plus le tempo à l'allure marathon. Haugen 2022 : 2 à 3 séances au seuil
  par semaine chez les coureurs de classe mondiale. Formes et nombres de répétitions = *règle de terrain*.
- **Pas de VMA sous 25 km/sem ou sous VDOT 35** : on construit la base d'abord (Daniels).
- **Bloc spécifique** (5 à 8 semaines selon la distance) : allure de course de plus en plus présente.
- **Sans piste** : mêmes séances sur route ; répétitions ≥ 600 m au GPS, ≤ 400 m au temps.
- **Allures voisines** (décembre 2026) : allures de course du 3, 5 et 10 km au même VDOT (Daniels). Pyramide et échelle :
  400 m et moins vers l'allure 3 km, 600–800 m à l'allure VMA, 1 000 m et plus à l'allure 5 km. Seuil : deux formes qui
  finissent à l'allure 10 km (dernier kilomètre, 5 dernières minutes). Pour les coureurs lents, un écart d'au moins 1,5 %
  est gardé : *règle de terrain*.

## 5. La sortie longue

- **Fin plus soutenue pour toutes les distances** (*règle de terrain*, à la manière de Pfitzinger et Daniels) : hors base,
  semaine légère et affûtage, une semaine sur deux. 5 et 10 km : en alternance 3 à 5 km de fin à l'allure marathon et
  2–3 km de fin au seuil ; semi en développement : fin à l'allure marathon. Jamais à côté d'une séance de qualité.
- 27 à 42 % du volume selon le nombre de sorties (Daniels : 25–30 % à 5 sorties et plus), au plus 150 min (180 en bloc
  marathon, 150–240 en trail), et pas plus de 10 % au-dessus de la plus longue des 30 derniers jours.

## 6. L'affûtage — Bosquet 2007

- Méta-analyse : 8 à 14 jours, volume réduit de 41 à 60 %, intensité et fréquence gardées.
- Tempo : marathon sur 3 semaines dégressives (75 %, 60 %, puis 45 % la semaine de course ; Pfitzinger 2019), semi et 10 km
  sur 2 semaines (70 % puis 50 % ; 10 km passé de 1 à 2 semaines en décembre 2026), 5 km et moins sur la semaine de course (55 %).

## 7. Adapter au jour le jour

- Plan dynamique : séance raccourcie ou déplacée selon la fatigue (charge aiguë/chronique, Banister ; VFC, Plews 2013),
  la douleur, une pause de 14 jours et plus, l'altitude.
- Bilan de l'athlète : antécédents, disponibilité, énergie (RED-S, Mountjoy 2023) limitent la progression.

## 8. Faisabilité, contraintes et contrôles — audit du 18 décembre 2026

- **Allures = niveau actuel**, toutes les semaines. Le chrono visé mesure l'écart et dose le volume au pic ; il ne fixe
  jamais une allure (Daniels : on relève les allures après une course ou un test). Avant, les allures glissaient vers le
  chrono visé.
- **Faisabilité en 3 statuts** : réalisable, réalisable sous conditions (le remède — séances plus longues, une sortie de
  plus, un pic plus haut — est vérifié en relançant le moteur), non réalisable dans les contraintes actuelles. Deux
  critères : la plus longue sortie (4, 7, 14, 26 km du 5 km au marathon, bornée à 3 h d'allure facile) et le volume au pic
  (12, 20, 28, 40 km/sem). Ces seuils sont des **règles de terrain** (les programmes publiés les plus légers), dites comme
  telles dans le plan.
- **La course choisie reste le jour J**, même hors de portée : Tempo ne remplace plus la distance ; c'est au coureur de
  changer d'objectif.
- **Durées déclarées = contrainte stricte**, « Mon volume » compris. Le week-end (et le jour de la sortie longue) a sa
  propre durée, demandée dans l'objectif ; sans réponse, 2 h supposées (3 h pour la sortie longue), et le plan le dit.
- **Footing minimum** : 20 min sous 20 km/sem, 30 min dès 20 km, 35 min dès 40 km (règle de terrain) ; en semaine légère,
  une sortie de moins plutôt que des footings émiettés.
- **Semaine légère** : au moins 12 % de volume sous la dernière semaine pleine, pris sur les footings puis la sortie longue.
- **Pas de séance de qualité la veille ou le lendemain de la sortie longue**, sauf le jour de piste choisi ou s'il n'y a
  pas d'autre jour pour l'unique séance de qualité.
- **Plan court** (5 semaines de construction ou moins) : pas de phase de base.
- **Répétition générale du marathon** : un semi complet à l'allure marathon dès que la sortie longue atteint 25 km
  (choix de Julien), au-delà de la limite de 20 % de la semaine de Daniels.
- **Semi avec 3 sorties** : sortie longue jusqu'à 55 % de la semaine (Higdon débutant).
- **Garde-fous gardés dans le plan** (`plan.gardeFous` : règle, semaine, valeur et limite) et affichés dans Plan.
- Contrôle des 200 plans : `node scripts/audit-moteur/audit.mjs <dossier de scripts/revue-coach/gen.mjs>`.

## Ce que Tempo ne prétend pas

- Aucune étude ne désigne un plan « meilleur que tous les entraîneurs » : Tempo combine le consensus des études et des
  plans publiés, et dit quand un chiffre est une règle de terrain.
- Les temps estimés supposent un parcours plat, sans vent ni chaleur, après affûtage.

## 9. Retour du coach sur la 3e revue (19 décembre 2026)

- **Blessure déclarée** : reprise vers 50 % du volume actuel, 3 semaines sans intensité, puis remontée de 5 % par semaine
  sans revenir d'office au volume d'avant. Règle de terrain (repartir bas, monter par paliers : Nielsen 2014, Gabbett 2016).
- **Volume au pic** : la proposition de Tempo est ce que le plan atteint avec elle ; s'il manque 1 ou 2 km, ils vont à un
  footing qui a de la marge ; tout écart restant est dit avec les deux chiffres.
- **Sortie longue** : 50 % de la semaine au plus à 3 sorties (55 % avant pour le semi), 5 points de moins dès 50 ans ;
  10 km au plus à 4 semaines ou moins d'un 5 km, 14 km pour un 10 km ; 25 km au plus avant 18 ans. Règles de terrain.
- **Moins de 18 ans** : hausse prudente (+5 %/sem) ; marathon déconseillé (la plupart des fédérations le réservent aux 18 ans et plus).
- **Alertes** (`alertes()` dans engine.ts) : ce qu'il faut surveiller même quand le plan respecte ses règles (avis médical,
  grossesse, blessure, maladie chronique, moins de 18 ans, objectif non réalisable ou sous conditions, préparation de moins
  de 4 semaines, chrono visé à plus de 15 % de VDOT au-dessus du niveau). `check()` vérifie aussi : pas d'intensité les
  3 premières semaines après blessure, aucune pendant une grossesse, pas de sortie longue de plus de 25 km avant 18 ans.
- **« Changer de séance »** : une autre forme n'est proposée que si sa charge et ses minutes intenses ne dépassent pas
  celles de la séance prévue de plus de 5 % quand une contrainte joue (blessure, 6 h et plus d’autres sports, semaine légère) ; sinon, les limites habituelles (Daniels, 80/20).
- **Cardio et allure** : quand la montre voit la Z2 nettement plus vite que les footings du plan (plus de 8 %), le plan
  conseille de courir au ressenti ; les allures restent celles des chronos (choix de judo du 7 déc.).

## 10. Séance la veille de la sortie longue (19 décembre 2026)

Le coureur confirmé (3 séances clés, 6 sorties et plus, voir § 3) garde sa 3e séance la veille de la sortie longue quand ses
jours ne permettent pas de la placer ailleurs, comme chez Hansons et Pfitzinger (choix de judo). Cette séance reste modérée :
côtes ou fartlek, et « Changer de séance » n'y propose que des côtes ou un fartlek (jamais de seuil ni de VMA). Quand la
sortie longue travaille (allure marathon ou semi), elle devient un fartlek court. Les autres coureurs (débutant, reprise,
blessure, 50 ans et plus, 6 h et plus d'autres sports, moins de 6 sorties) gardent un jour facile la veille de la longue
(cas 7 de l'audit). C'est une règle de terrain, pas une étude.

## 11. Restes de l'audit (20 décembre 2026)

- **Séance collée à la sortie longue** : quand le seul jour possible pour une séance de qualité touche la sortie longue
  (souvent un jour de piste choisi), elle devient modérée : côtes ou fartlek, vitesse courte ou tours allègres sur la piste.
  Plus de VMA ni de seuil la veille ou le lendemain de la longue. Le trail garde des côtes, dehors.
- **Départ sous le volume actuel** : la note qui l'explique (temps disponible, sortie longue bornée par l'objectif) était
  masquée par celle du week-end supposé. Elle s'affiche.
- **Semaine légère du débutant** (course-marche) : temps de course 20 % plus courts. Avant, elle valait la semaine d'avant.
- **Blessure** : la hausse reste à +5 % par semaine même avec « Mon volume ». Le plan dit que le volume choisi n'est pas atteint.
Règles de terrain, pas d'étude propre.
