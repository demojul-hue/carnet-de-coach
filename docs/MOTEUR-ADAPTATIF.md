# Moteur adaptatif de Tempo

Décembre 2026. Code : `app/src/core/coach-*.ts`, tests : `app/test/moteur-adaptatif.test.ts`.
Le moteur de plan (`core/engine.ts`) construit la périodisation. Le moteur adaptatif ne la refait jamais : il compare
le prévu et le réalisé, lit la récupération, et adapte **la semaine en cours seulement**.

## 1. Audit de départ (18 déc. 2026)

| Constat | Conséquence |
|---|---|
| L'écran Plan annonçait « Dynamique : chaque lundi, les allures et le volume des semaines suivantes sont recalculés ». Aucun code ne le faisait. | Promesse non tenue. |
| Seule adaptation réelle : le bouton « Pas faite » (`plan.js › adaptNext`), à la main. | Rien sans action de la personne. |
| `core/adapt.ts` (plan dynamique testé) n'est pas branché sur la V2. Sa règle 3 remplaçait une séance dure sur une seule VFC basse. | Contraire au principe « une mesure isolée ne décide pas ». Laissé en place (tests), non utilisé. |
| Jour sans sortie = « manquée » (`plan.js`, `vrai.ts`), même si la montre n'a pas encore synchronisé, ou sans montre. | Absence de données lue comme absence d'entraînement. |
| Doublons montre + Strava : `sameRun` à 10 min et 0,5 km près seulement. | Une séance décalée de plus de 10 min comptait deux fois. |
| `/wellness` fusionnait Garmin et COROS sans dire d'où venait chaque mesure. | Pas de provenance. |
| VFC et FC de repos : seulement dans la disponibilité du jour (`dispo.ts`), sur 7 jours, sans persistance. Sommeil, stress, Body Battery : reçus, jamais utilisés. | Le plan ignorait la récupération. |
| Pas d'heure de synchro gardée. | Impossible de distinguer « manquée » de « pas encore arrivée ». |
| Le choix Statique / Dynamique n'était pas gardé (toujours « Dynamique » à la relance). | — |
| « Annuler cette adaptation » ne marchait plus après une relance de l'appli (objets du jour recréés). | — |

Ce qui est fiable et gardé tel quel : connecteurs COROS/Garmin, import Strava, `vdotseances.ts` (allures relevées par les
séances de qualité), `engine.merge` (niveau de l'athlète), `dispo.ts` (disponibilité du jour), « Pas faite » et ressentis.

## 2. Architecture

| Module | Fichier | Rôle |
|---|---|---|
| A. Données de l'athlète | `coach-donnees.ts` | Modèle commun des séances et de la santé : provenance, date, qualité, doublons, valeurs rejetées, couverture (montre, dernière synchro, indicateurs présents). |
| B. Évaluation | `engine.merge`, `vdotseances.ts` | Niveau et allures. Non dupliqué. |
| C. Séances réalisées | `coach-realise.ts` | Prévu ↔ réalisé : faite, écourtée, allongée, faite autrement, déplacée (±2 j, jours échangés), manquée, à synchroniser, inconnue, pas faite, cochée, insuffisante. |
| D. Charge | `coach-charge.ts` | Bilan de semaine : km, minutes, sorties, séances clés, sortie longue, D+, jours durs enchaînés, couverture. Plus longue sortie sur 30 j. |
| E. Récupération | `coach-recup.ts` | Signaux VFC, FC de repos, sommeil, stress, Body Battery, charge ; état fusionné, sans score. |
| F. Réponse du cœur | `coach-reponse.ts` | Vitesse par battement sur des footings plats comparables, 21 j contre 22–70 j. |
| G. Décision | `coach-decision.ts` | Règles hiérarchisées, 5 niveaux, explication, confiance, données utilisées. |
| H. Protection de la périodisation | `coach-decision.ts` | Garde-fous appliqués à toute règle (section 5). |
| I. Validateur indépendant | `coach-seance.ts › valider` | Revérifie chaque semaine modifiée sans faire confiance aux règles. |
| Chef d'orchestre | `coach-moteur.ts › coachQuotidien` | Bilan hebdomadaire, contrôle quotidien de la récupération, journal. |

Branchement : `v2/vrai.ts` appelle `coachQuotidien` à chaque ouverture (après l'analyse), enregistre `tempo-profil`.
L'écran Plan affiche l'adaptation dans « Le plan s'est adapté » (`EP.log[semaine]`), avec « Annuler cette adaptation ».
Trace : `EP.coach.journal` (date, semaine, niveau, règles, données, confiance, changements appliqués, refus, proposition).

## 3. Données et mode dégradé

| Situation | Ce que fait le moteur |
|---|---|
| Pas de montre (aucune ou Strava seul) | Aucun jour vide n'est « manqué » : il est « inconnu ». Seuls « Pas faite » et « Faite » (cochés) comptent. Volume jugé seulement si ≥ 80 % du prévu est connu. Confiance faible ou moyenne. |
| Montre, synchro en retard | Le lundi et le mardi, le bilan attend une synchro postérieure à dimanche. Ensuite il décide, les jours non synchronisés comptant comme inconnus. |
| Pas de VFC (ou < 3 nuits sur 7, ou dernière > 3 j) | Signal VFC « inconnu » : il ne pèse pas. |
| Aucune donnée de santé | État « inconnu » : décisions sur les séances seules. |
| Doublon | Même départ à 10 min et distance à 5 % près, ou chevauchement dans le temps et distance à 10 % près : une seule séance, la plus riche (montre > Strava). |
| Valeur impossible | Rejetée et notée, jamais corrigée : VFC 5–250 ms, FC repos 25–110, sommeil 1–16 h, FC séance 60–220, allure 2:30–15:00/km, D+ ≤ 250 m/km. |

## 4. Récupération (pas de score)

Un score unique donnerait une précision que ces mesures n'ont pas. Le moteur rend un **état** et les signaux qui le justifient.

| Signal | Référence individuelle | « Persistant » si | Origine |
|---|---|---|---|
| VFC | Zone normale de la montre si fournie, sinon moyenne ± 0,5 écart-type (ln) des jours 8–60 (≥ 14 nuits) | moyenne 7 j sous la référence ≥ 3 jours de suite | Plews 2013 (moyenne 7 j, plus petit changement utile) ; durée = règle de terrain |
| FC de repos | médiane des jours 8–60 (≥ 10) | ≥ 3 jours sur 4 au-dessus de référence + max(5 bpm, 2 écarts-types) | Buchheit 2014 ; seuil = règle de terrain |
| Sommeil | médiane des jours 8–60 | ≥ 3 nuits sur 5 sous 6 h ou sous l'habitude − 1 h 30 | Fullagar 2015, Halson 2014 ; seuils = règle de terrain |
| Stress, Body Battery | médiane ± 1,5 écart-type | 3 jours de suite hors de l'habitude | complément seulement |
| Charge | 4 semaines réelles précédentes | 7 derniers jours > 1,3 × la moyenne, +8 km au moins, et > 1,15 × le prévu | contexte seulement ; pas d'ACWR décisionnel (Impellizzeri 2020) |

Fusion : **défavorable** = au moins 2 signaux persistants, dont VFC ou FC de repos (Meeusen 2013).
**Vigilance** = 1 signal persistant (aucun changement du plan). **Normal** sinon. **Inconnu** sans VFC, FC repos ni sommeil.
Confiance : 3 indicateurs (VFC, FC repos, sommeil) = haute, 2 = moyenne, 1 = faible.
Le score de sommeil du constructeur est lu, jamais utilisé pour décider. Aucune phrase ne parle de diagnostic.

## 5. Décisions

| Niveau | Déclencheur | Action |
|---|---|---|
| 1 Maintien | Séances faites, récupération habituelle | Rien. Explication « Nous avons conservé ton plan… ». |
| 2 Ajustement mineur | Footing écourté, séance déplacée ou faite autrement, jours durs enchaînés, récupération en vigilance, semaine à 70–90 % du prévu, semaine > 120 % | Note seulement ; à 70–90 % : pas de hausse cette semaine (volume ramené à celui de la semaine passée). |
| 3 Réorganisation | Sortie longue manquée ; séance(s) de qualité manquée(s) ; semaine < 70 % ; deux semaines < 85 % | Rien n'est rattrapé. Longue suivante ≤ plus longue des 30 j + 10 % (Frandsen 2025). 2 séances clés manquées : la première qualité perd une répétition. Volume : footings d'abord, jusqu'à max(80 % du prévu, réalisé + 10 %). |
| 4 Allègement | Récupération défavorable ; ou réponse du cœur dégradée + autre signal | 3 prochains jours : la séance dure échangée avec un footing plus loin (48 h de marge) ou remplacée par un footing ; longue −20 % tout en facile ; footings −20 %. Une fois par semaine au plus. |
| 5 Validation | Douleur ≥ 5/10, blessure, maladie ; récupération défavorable ≥ 10 jours ; ≥ 10 jours sans courir (montre) ; 2 semaines < 50 % ; réduction > 20 % | Rien d'appliqué seul (sauf l'allègement de récupération). Proposition : mettre le plan à jour, ou avis d'un professionnel. |

Garde-fous de périodisation (H) et validateur (I) :
- jamais de séance ajoutée, de km en plus, de séance facile rendue dure, de jour de repos couru ;
- jamais de nouveaux jours durs d'affilée ; jours passés intouchables ; la course et sa veille ne bougent pas ;
- une bonne semaine ne relève ni le volume ni les allures (les allures ne montent que par `vdotseances.ts`, sur des séances de qualité) ;
- semaine allégée : pas de baisse pour retard ; affûtage (phase « Affûtage » ou course à ≤ 14 j) : pas de baisse pour retard,
  séances de qualité gardées (Mujika 2003), sauf récupération défavorable à plus de 7 jours de la course ;
- réduction automatique ≤ 20 % de la semaine ; au-delà : proposition ;
- séances protégées par discipline : marathon, trail, ultra = sortie longue ; piste (≤ 3 000 m), 5–10 km, semi = qualité.
  Les footings sont toujours réduits en premier ;
- plan Nolio, plan « Statique », plan en attente d'avis médical : le moteur ne fait rien.

## 6. Ce qui reste à calibrer ou à valider

- Durées de persistance (3 jours VFC, 3/4 FC repos, 3/5 nuits) et seuils (+5 bpm / 2 écarts-types, 6 h, 1,3 × charge) :
  règles de terrain, à confronter aux données réelles des utilisateurs (le journal `EP.coach.journal` le permet).
- Réponse du cœur : seuil de 3 % ; chaleur et vent non mesurés (météo retirée en novembre). Utilisée seulement avec un autre signal.
- « Faite autrement » repose sur `core/qualite.ts` (type déduit) : fiable pour fractionné/footing, moins pour le seuil continu.
- Discipline : piste et trail ont leurs séances protégées, mais pas encore de règles propres (ex. D+ réel contre D+ prévu en trail :
  le D+ réalisé est calculé dans le bilan, pas encore utilisé pour décider).
- Garmin passe par un accès non officiel : s'il tombe, le moteur passe en mode « activités » sans erreur.
- Pas de retour vers les semaines suivantes : un retard persistant donne une proposition (mettre le plan à jour), pas une replanification.

## Séance du jour selon la disponibilité (20 déc. 2026)

Code : `core/seancedujour.ts`, appelé par `v2/vrai.ts` après le calcul de la disponibilité (`core/dispo.ts`). Tests : `app/test/seancedujour.test.ts`.
Choix de judo : la disponibilité décide de la séance du jour, **jamais** du VDOT ni des allures ; pas de questionnaire du matin.

| Situation | Décision |
|---|---|
| Disponibilité ≥ 70, ou fatigue due seulement à la charge du plan | Séance gardée (une fatigue de bloc est le travail prévu). |
| Disponibilité < 70 et au moins un signal du corps | Séance dure allégée : une répétition de moins, même allure ; sortie longue −15 %. Footing gardé. |
| Disponibilité < 40 et deux signaux du corps (ou un + charge haute) | Séance dure reportée : échangée avec un footing au moins 2 jours plus tard (48 h de part et d'autre), sinon footing facile à la place ; sortie longue −20 % tout en facile ; footing −30 %. |
| Disponibilité < 40 et hausse de charge > 1,5 sans signal du corps | Séance allégée (Gabbett 2016). |

Signaux du corps : VFC sous l'habitude (moyenne 7 j), cœur au repos ≥ habitude + 5 bpm, nuits courtes sur 3 des 5 dernières,
stress au-dessus de l'habitude 3 jours de suite. Une nuit isolée n'en est pas un (Meeusen 2013). Charge : fraîcheur < −20 ou
hausse 7 j / 28 j > 1,3. Ces seuils sont des **règles de terrain** de Tempo.

Garde-fous : repos, course, veille de course, séance faite, déjà adaptée ou notée à la main ne bougent pas ; à 10 jours ou
moins de la course, la qualité est seulement allégée (Mujika 2003) ; débutant : pas d'échange ; le validateur `valider`
revérifie la semaine. Une journée n'est changée qu'une fois (`EP.coach.jour[date]`) ; une séance gardée le matin peut encore
être allégée si une synchro apporte des signaux plus nets, jamais l'inverse. Annulation : bouton « Garder la séance prévue »
sur Aujourd'hui, ou « Annuler cette adaptation » dans Plan ; une journée annulée n'est plus touchée. Plan statique et plan Nolio : rien.
