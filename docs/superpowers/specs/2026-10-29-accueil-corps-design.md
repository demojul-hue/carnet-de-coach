# Refonte de la page d'accueil « Aujourd'hui » : le corps comme jauge — spécification

Date : 29 octobre 2026. Demande de Julien : arriver directement sur un design graphique qui attire l'œil (le corps humain comme jauge du
statut physique, avec les principaux indices d'un seul regard), moins d'informations, explications beaucoup plus faciles à comprendre,
la météo à la fin, plus de tableau des allures par température. Maquette retenue : « B · La séance d'abord ».

## Décisions prises

- Disposition B : séance du jour en haut, puis le corps avec le verdict, puis six cases, la météo à la fin.
- Le remplissage du corps mesure la **disponibilité du jour** (« es-tu prêt à courir aujourd'hui ? »), pas la forme à long terme.
- Le détail (douze indicateurs, zones, seuils, allures de Daniels, statut, montre) est **déplacé** dans une page « Détails » de Progrès, pas supprimé.
- Le tableau des sorties (Sortie / Température / Vent / Allure / Par temps idéal) de la carte météo est supprimé ; les prévisions des 7 jours restent.
- Mots simples sur cette page : plus de VDOT, CTL, TSB ni ACWR (ils restent dans Détails).

## 1. Page d'accueil (onglet `forme`)

De haut en bas :
1. Salutation et séance du jour (bandeau bleu), « demain » en petit. Sans plan : bouton « Ajouter un objectif » (comportement actuel de `today.ts`).
2. Le corps (SVG, `illustrations.ts`) rempli de bas en haut selon la disponibilité, avec le verdict en une phrase à droite.
3. Six cases à point vert, ambre ou rouge : Fraîcheur, Forme de fond, Hausse de charge, Cœur au repos, Jambes (dérive en fin de sortie), Niveau.
   Mêmes seuils de couleur que l'existant. Une donnée absente (ex. cœur au repos sans montre) : case grise « pas de donnée », jamais un chiffre inventé.
4. Météo en dernier : prévisions des 7 jours, une ligne d'acclimatation, bouton de position. Pas de tableau.

Toucher une case ou un point du corps ouvre une fiche en bas de l'écran (Svelte 5) : ce que ça dit (une phrase), ce que tu peux faire (une phrase),
« Voir le détail » (ouvre Détails à la bonne carte) et les sources via `cite()`. Cibles ≥ 44 px, rien ne dépasse à 360 px.

## 2. Disponibilité du jour — `app/src/core/dispo.ts`

Module pur, TypeScript strict, testé (`app/test/dispo.test.ts`). Entrées : fraîcheur (TSB), hausse de charge (7 j / 28 j), état de la variabilité
cardiaque (`low` / `ok` / `high` / absent), écart du cœur au repos (bpm). Sortie : score 0–100, verdict, liste des facteurs utilisés et des facteurs absents.

- Base : la fraîcheur, bornée (−30 → bas, +10 et plus → haut).
- Retraits : hausse de charge > 1,3 puis > 1,5 ; variabilité cardiaque basse ; cœur au repos nettement plus haut que d'habitude.
- Verdict : ≥ 70 « Prêt à courir » ; 40–69 « Va doucement » ; < 40 « Repos conseillé ».
- Sans montre, seuls fraîcheur et charge comptent ; la fiche l'écrit.
- Les seuils sont des **estimations du carnet**, dites telles quelles (pas des valeurs publiées). Sources : `banister1991`, `gabbett2016` (avec les réserves
  d'`impellizzeri2020`), `plews2013`, `buchheit2014`.

## 3. Où va le reste

- Nouvel onglet `details` dans la rubrique Progrès (`SECS` de `nav.ts`) : contient tel quel l'ancien contenu de `renderForme0`, `statusCard`, `watchCard`,
  `bodyBlock`, `glance`, `vmaCard` et `zoneStairs`. La composition corporelle et la foulée (organes actuels hors des six cases) y restent.
- `renderForme` produit la nouvelle page ; l'ancien rendu cible `#details`. Le lien `#forme` du hash et les raccourcis existants continuent de marcher.
- Le crochet météo place la carte à la fin de `#forme` et n'écrit plus le tableau.
- Textes en français, une phrase par `<span>`, traductions EN et PT.

## Hors périmètre

Notifications de repos, historique de la disponibilité, personnalisation des six cases, modification du plan selon la disponibilité (le plan dynamique garde sa logique).

## Vérification

Tests de `dispo.ts` (bornes, retraits, absence de montre) ; `tsc` ; build ; e2e : corps et six cases présents, pas de tableau météo, météo dernière, fiche ouverte au toucher,
Détails atteignable, 360 px sans débordement ; zéro phrase sans traduction EN et PT.
