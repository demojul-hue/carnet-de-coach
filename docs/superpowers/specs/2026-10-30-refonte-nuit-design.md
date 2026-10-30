# Refonte visuelle « Nuit de course » + page Plan B — spécification

Date : 30 octobre 2026. Choix de Julien : style 1 « Nuit de course » (maquettes `refonte-styles`) et page Plan « B · Le carnet, en mieux »
(comparatif `benchmark-visuel`). Inspirations : Runna (en-tête de plan, bandeau de semaine, couleur par séance), TrainingPeaks (couleur
de conformité), COROS (bandes derrière les courbes).

## Décisions

- Sombre par défaut quand la personne n'a rien choisi ; le bouton Clair / Sombre reste et son choix est gardé (`coach-theme`).
- Le mode clair garde la même structure avec des fonds clairs ; les deux thèmes viennent des mêmes jetons.
- Polices inchangées (Archivo en titres larges, Instrument Sans en texte) ; titres plus larges et plus gras, chiffres plus gros.
- Rien n'est retiré : les cartes qui se retournent et se déplacent, le bonhomme, les six cases et la 3D restent.

## 1. Jetons (`app/shell.html`)

- Sombre : fond `#0B0F17`, carte `#151B26`, filet `#252D3B`, texte `#F2F4F8`, texte secondaire `#8B95A7`, accent `#6E8BFF`.
- Couleurs de séance, une famille par type, en clair et en sombre (contraste ≥ 3:1 sur la carte) :
  facile (vert), longue (violet), seuil (orange), VO2max / piste / côtes (rouge), allure de course et course (bleu), renforcement (or), repos (gris).
- Jetons `--s-facile`, `--s-longue`, `--s-seuil`, `--s-vo2`, `--s-course`, `--s-renfo`, `--s-repos`.

## 2. Familles et conformité — `app/src/core/seances.ts` (pur, testé)

- `famille(type)` à partir de `sessType` : E, rec, opener → facile ; L, MLR, Lq → longue ; T → seuil ; I, R, cotes → vo2 ;
  M, HM, K10, K5, race → course ; X → repos.
- `conformite({ prevuKm, faitKm, coche, passe })` → `conforme` | `a-cote` | `manquee` | `a-venir` :
  sortie trouvée le jour même entre 70 % et 130 % du prévu, ou case cochée → conforme ; sortie hors de cette fourchette → à côté ;
  jour passé sans sortie ni case → manquée ; sinon à venir. Les 70 / 130 % sont une **règle du carnet**, dite comme telle.

## 3. Page Plan (`ui/plan.ts`)

De haut en bas :
1. **En-tête de plan** : nom de la course, date, temps visé, badge de distance (forme de dossard), barre segmentée des semaines
   (faites, en cours, à venir), « Semaines 3 / 14 », « Km faits 71 / 512 », « Estimé 1:41–1:45 » (fourchette prudent → ambitieux déjà
   calculée par le plan). Remplace le grand en-tête actuel (piste animée).
2. **Bandeau de la semaine** : 7 jours, numéro du jour, aujourd'hui en pastille, un point de la couleur de la séance ; toucher un jour
   fait défiler jusqu'à sa carte. Les puces S1, S2… restent pour changer de semaine.
3. **Cartes** (inchangées dans leur comportement) : barre et liseré à la couleur de la famille ; fond teinté vert si conforme,
   ambre si à côté, rouge si manquée.
4. Sous les cartes, « En clair », plan statique / dynamique, agenda .ics et avertissement passent dans « Afficher plus de détails ».

## 4. Page Aujourd'hui

- Carte de la séance du jour : dégradé sombre vers la couleur de sa famille, libellé coloré (« Seuil · aujourd'hui »).
- Bonhomme et six cases : mêmes données ; cases sur fond carte, chiffre plus gros.
- Titre « Bonjour Julien » en titre large.

## 5. Progrès

- Chiffre principal de chaque onglet en grand (ex. niveau 51,1) au-dessus de sa courbe.
- Bandes colorées derrière les courbes de forme de fond et de fraîcheur (zones basse / bonne / trop haute, mêmes seuils que les six cases).

## Textes et règles

Toute phrase nouvelle en français dans son `<span>`, traduite EN et PT. Cibles ≥ 44 px, rien ne dépasse à 360 px.

## Vérification

Tests de `seances.ts` (familles de tous les types, quatre cas de conformité, bornes 70 / 130 %) ; `tsc` ; build ; e2e : en-tête de plan,
bandeau de 7 jours, carte colorée par famille, carte manquée colorée, détails repliés, thème sombre par défaut, 360 px sans débordement,
zéro phrase sans traduction ; captures clair et sombre relues.

## Hors périmètre

Carte (tracé) des sorties, bibliothèque de séances à la Runna, refonte des pages Groupes et Moi (seulement les nouveaux jetons).
