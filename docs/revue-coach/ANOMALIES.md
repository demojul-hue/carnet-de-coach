# Incohérences repérées en générant les 50 plans (8 décembre 2026, moteur 5ecf4d3)

Instantané de la revue sur le moteur 5ecf4d3. Depuis, la PR 16 (9e8a292, cahier correctif du coach) a traité les points 4, 6, 7, 12 et 15 ;
les fichiers de ce dossier restent ceux envoyés au coach. Chaque cas se reproduit avec `node scripts/revue-coach/gen.mjs`
(profil cité entre parenthèses, fiche complète dans `plans.html` / `plans.pdf`).

## Probables bugs

1. **Débutant : un premier 5 km en 12 semaines est jugé « pas faisable » (P01).** Le parcours course-marche ne dépasse pas
   3 km par séance avant l'affûtage, alors que le seuil de faisabilité du 5 km est 4 km (× 0,95). Le plan finit sans course
   (« Objectif trop ambitieux… même sur une distance plus courte »). Même chose pour le marathon débutant sur 26 semaines (P46).
2. **Débutant sur plan long : le volume stagne puis recule (P46).** Après la course-marche (semaine 14), le plan tombe à
   4 × 2 km + une « sortie longue » de 3 km (9 km/sem) pendant 9 semaines, puis l'« affûtage » remonte à 12 km. Le garde-fou
   « hausse » se déclenche (semaine 14 : 12 km après 8, +50 %).
3. **Ancien coureur à petit volume traité comme quelqu'un qui n'a jamais couru (P30).** Semi en 1:40 il y a 10 mois, 6 km/sem
   aujourd'hui → course-marche « 1 min course + 1:30 marche » dès la semaine 1 (règle `kmWeek < 8`), et le semi est remplacé par un 5 km.
4. **Biquotidien : séances comptées deux fois (P07, P35, P36).** L'écran dit « Séances de course par semaine · au total » et
   exige « séances − jours doublés » jours. Mais le moteur prend `n = min(séances, jours cochés)` puis **ajoute** les footings
   du matin. Avec 7 séances dont 3 doublées et 7 jours cochés, le plan en contient 10 (P07) ; 6 dont 2 doublées sur 6 jours → 8 (P35) ;
   7 dont 5 doublées sur 7 jours → 11 (P36 : 4 footings du matin placés, faute de 5 jours faciles).
5. **Trail : `core/trail.ts` n'est pas branché sur le moteur V2 (P47, P48).** Un trail est traité comme une course sur route
   de « km-effort » (30 km + 1 500 m D+ → « 45 km » ; 80 km + 4 500 m D+ → course affichée « 125 km »). Pas de côtes longues,
   de sortie longue avec D+ ni de descente ; séances à « allure marathon » ; sortie longue plafonnée à 28 km pour un 80 km.
   Le CLAUDE.md décrit pourtant un plan trail adapté.
6. **La proposition de volume de Tempo peut rendre l'objectif impossible (P39).** Avec le volume au pic proposé par Tempo
   (38 km, limité à 1,25 × l'historique), le marathon devient « pas raisonnable » et le plan prépare un semi ; sans ce pic,
   le même moteur juge le marathon faisable (sortie longue 26 km). L'appli propose donc un chiffre qui fait échouer son propre plan.
7. **Plus de séances = marathon refusé (P42).** Marathonienne en 4:05 à 45 km/sem, 5 séances : la sortie longue est limitée
   à 40 % de la semaine (18 km), sous le seuil de faisabilité (22 km) → plan de semi. Avec 4 séances, la part passerait à 48 %.

## À faire juger par le coach (règles du moteur, pas des bugs)

8. **Sortie longue très lourde avec 2 ou 3 séances** : 68 à 84 % du volume hebdomadaire (P19 : 14–18 km sur 18–24 km ;
   P41 : 29 km sur 42 km ; P27 : 26 km sur 37 km).
9. **Sortie longue de 40 km chaque semaine dès la semaine 1 (P36, VDOT 77).** La règle « 35 km au plus dès VDOT 55 » cède
   à `vd >= 70 ? 40 : 35`, et la plus longue sortie estimée (30 % de 170 km = 51 km) tire la sortie longue au plafond.
10. **Sortie longue de 33 km pour un spécialiste du 5 km (P07)** : sans montre, la plus longue sortie de référence est
    estimée à 30 % du volume, et le plan ne descend jamais sous elle.
11. **Niveau tiré du 800 m ou du 1 500 m (P50, P07).** Le meilleur VDOT gagne : 800 m en 1:58 → VDOT 72,9, alors que le
    1 500 m en 4:05 donne 68,5 et le 5 km en 15:50 65,4. Les footings et le seuil d'un demi-fondeur sortent ainsi trop rapides.
12. **Footing de récupération de 6 km le lendemain d'un marathon (P45, course le samedi, sortie longue le dimanche).**
13. **Objectif « Progresser » sans progression (P08).** 30 min max en semaine : 11 km/sem pendant 12 semaines (sous les
    15 km actuels), séance de 2 km, aucune séance de qualité au-delà des lignes droites.
14. **Test d'effort : allure marathon collée au seuil (P29).** Le seuil vient du test (4:30/km), l'allure marathon reste
    celle de Daniels (4:41) : 11 s/km d'écart seulement.
15. **Santé « stop » : la course de 10 km reste au programme (P18)**, alors que le plan dit « sans intensité tant qu'un
    médecin n'a pas donné son accord ».
16. **Détail d'affichage : VDOT non arrondi quand il est estimé** (P24 : 31,75).

## Ce qui se comporte comme prévu

Objectifs hors de portée signalés et plan construit pour le chrono (P05, P14, P25, P39) ; préparation courte (P15, P26) ;
course à plus de 30 semaines ramenée à 24 (P40) ; pause de 6 semaines vue par la montre (−8 %, P43) ; chrono de 25 mois
avec « je m'entraîne moins » (−8,1 %, P13) ; blessure (3 semaines de reprise, P16) ; grossesse/post-partum (P17) ;
Karvonen avec FC saisies (P10, P42) ; test d'effort (P06, P29) ; course de préparation (P31) ; pic choisi par le coureur (P44).
Aucun des 50 plans ne déclenche les garde-fous du moteur, sauf P46 (point 2).
