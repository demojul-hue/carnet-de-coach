# Incohérences repérées dans les 200 plans (moteur main 73365c5, 11 décembre 2026)

Rien n'est corrigé. Profils entre parenthèses, fiches complètes dans `plans-N.pdf`. Contrôles faits par script sur les 200
plans, puis cas relus à la main.

## Probables bugs

1. **Le plan reste sous le volume actuel alors que le temps le permet (19 profils).** La proposition de Tempo garde le pic
   au volume actuel, mais le plan ne l'atteint même pas : P109 court 21 km/sem, a 3 × 90 min, plafond de temps 52 km →
   plan entre 11 et 17 km pendant 19 semaines. Aussi P054, P074, P078, P081, P087, P116, P117, P123, P131, P141, P151,
   P156, P160, P161, P166, P169, P177, P192. Au total 29 plans démarrent sous 80 % du volume actuel (19 autres avec la note
   « ton temps disponible »).
2. **Objectif déclassé alors qu'un pic plus haut le rend faisable (36 profils).** Avec le pic proposé par Tempo, le
   semi ou le marathon devient « pas raisonnable » ; le même moteur, avec un pic laissé libre, le juge faisable. Ex. P027
   (semi en 16 sem. à 35 km/sem, 1re revue : faisable), P109, P126 (marathon en 23 sem. à 34 km/sem), P151 (semi en 20 sem.).
   Liste : P027 P030 P038 P041 P052 P054 P055 P056 P070 P072 P074 P077 P085 P087 P092 P094 P095 P108 P109 P113 P121 P126
   P138 P151 P153 P155 P159 P162 P166 P173 P179 P181 P182 P183 P184 P189.
3. **Pic choisi par le coureur au-dessus du conseil : footing de semaine démesuré (P140, P143, P106).** Les séances de
   semaine s'allongent jusqu'à 210 min : P140 (spécialiste 5 km, 4 séances) a un footing de 42 km chaque mercredi pour une
   sortie longue de 16 km ; P143 un footing de 30 km pour une sortie longue de 6 km. Garde-fous « longue », « longue-35 » et
   « durée » déclenchés.
4. **Course le samedi (sortie longue le samedi) : encore une séance le dimanche (7 profils).** Garde-fou « après-course » :
   P067, P073 (footing le lendemain d'un marathon), P088, P142, P146, P161, P162. Tous ont la sortie longue le samedi ;
   le cas « course le samedi, sortie longue le dimanche » de la 1re revue (P045) est bien corrigé.
5. **Footing plus long que la sortie longue hors semaine allégée (14 profils)**, souvent chez des coureurs à petit volume
   (P030, P052, P056, P092, P167, P190, P191) et dans les cas du point 3.
6. **Sortie longue de 189 à 190 min (11 profils)** alors que la règle est 3 h au plus : P040, P044, P047, P048, P091, P093,
   P103, P140, P144, P164, P194 (arrondi du nombre de km à l'allure lente ?).

## À faire juger par le coach

7. **Séances de 2 km** chez des non-débutants (P008, P017, P056, P070, P191).
8. **Allure marathon à 8 s/km du seuil** pour le marathonien élite (P036 : M 3:08, T 3:00).
9. **Sortie longue à plus de 55 % de la semaine** avec 2 séances (P019).

## Ce qui a changé depuis la 1re revue (mêmes coureurs P001–P050)

Corrigé : premier 5 km du débutant complet (P001 : course gardée), biquotidien compté dans le total (P007, P035, P036),
trail traité comme un trail (P047, P048), marathon de P039 et P042 gardé, rien après le marathon du samedi de P045,
santé « stop » sans course (P018). Toujours là : ancien coureur à petit volume ramené au 10 km (P030), débutant au marathon
ramené au 5 km (P046), sortie longue lourde avec 2 séances (P019).

Note sur les entrées : depuis la PR 16, « séances » est le total, footings du matin compris. Pour P007, P035 et P036,
le total a été mis à « jours + doublés » (10, 8 et 12) pour garder la même semaine qu'à la 1re revue.
