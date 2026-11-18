# Refonte « Tempo Nuit » (novembre 2026)

Maquettes validées : artifact « Tempo — refonte UX/UI » (design system, accueil expert et « faite », Démarrer, séance en
direct, Progrès, questionnaire, accueil débutant). Ce document résume les décisions et où elles vivent dans le code.

## Principes

1. **Une décision par écran** : l'accueil répond à « que faire aujourd'hui ? ».
2. **Le chiffre d'abord** : une phrase visible ; le pourquoi est au toucher (« Pourquoi ? », fiches, « Plus »).
3. **La couleur dit l'état** : toujours doublée d'un mot. Les trois états ont des luminosités différentes (daltonisme).

## Design system (app/shell.html)

- **Jetons** : `:root` (clair) ; `[data-theme="dark"]`, ou `prefers-color-scheme` sans choix (sombre).
  - Deux accents : `--tartan` (bleu, information et navigation) et `--action` (orange « élan » : boutons
    primaires, Démarrer, records, parcours).
  - États : `--grass`, `--amber`, `--bad`.
  - Familles de séance : `--s-*`.
- **Sombre** : fond `#0B0C0F`, surfaces `#14161B` puis `#1C1F26`, trait `#22262E`, texte `#F2F4F8` et `#A3AAB8`.
  Bleu `#5B8CFF`, orange `#FF7A3D`.
- **Clair** : fond `#F4F5F7`, surface blanche, texte `#0E1116` et `#4E5768`. Bleu `#2F5BEA`, orange `#C2470F`
  (texte blanc lisible).
- **Typographie** : Space Grotesk pour les titres et les chiffres (`--f-display`, `--f-data`), Inter pour le texte
  (`--f-body`).
  - Titre d'écran : 26 à 40 px.
  - Surtitre : 12 px, en capitales, en orange.
- **Formes** : arrondis 12 (puces), 20 (cartes), 28 (carte héros, feuilles). Boutons de 48 px, primaire orange,
  focus en anneau bleu.
- **Surcharges** : toutes réunies en fin de feuille, dans le bloc « Refonte Nuit ».

## Mode clair ou sombre

- **Sans choix de la personne** :
  - sombre en mode expert (montre, historique) ;
  - clair en mode débutant (`body[data-mode="debutant"]`, fixé par le questionnaire de départ et l'absence de
    montre).
- Le passage d'un mode à l'autre est suivi en direct (`ui/theme.ts`).
- Un choix fait dans Moi l'emporte toujours (`coach-theme`).

## Navigation (ui/nav.ts)

- **Barre du bas** : Aujourd'hui · Plan · **Démarrer** (bouton central orange) · Progrès · Moi. Sur grand écran, elle
  passe en haut et Démarrer devient un bouton.
- **Démarrer** (`ui/demarrer/Demarrer.svelte`, crochet `HOOKS.demarrer`) : une feuille qui propose :
  - la séance du jour ;
  - suivre un parcours ;
  - la muscu guidée ;
  - le renfo coureur ;
  - une sortie libre (enregistrement GPS) ;
  - les sommets autour de moi.

  La carte (Parcours) n'a plus d'onglet : elle s'ouvre d'ici.
- **Progrès** : trois pages en tête (Forme, Stats, Projections). Les autres (Évolution, Progresser, Mon sport, Labo,
  Référence) sont derrière « Plus ». En mode débutant, sans ces trois pages, il ne reste que l'Évolution.
- **Moi** : profil et réglages, Nutrition, Groupes, Comment ça marche, Sources.

## Accueil (ui/accueil/Accueil.svelte)

Dans l'ordre :
1. La date et le bonjour, avec l'avatar.
2. L'**anneau de disponibilité** : score, état en mots, une phrase, « Pourquoi ? ».
3. La **séance du jour**, ou la séance faite.
4. Les six indicateurs.
5. Les dernières séances, le cycle, le coach, la météo.

Sans mesure (débutant sans montre), il n'y a pas d'anneau vide : la sortie du jour passe en premier.

## Fait ensuite

- Écran de séance commun `ui/live/Cadre.svelte` (barre du haut, segments, voix, quitter) : séance de muscu et course
  guidée `ui/live/Course.svelte` (étapes de la séance du jour lues par `core/guide.ts` : annonce, alerte 10 s avant,
  allure visée et actuelle au GPS, pause, bilan vocal). Lancée depuis Démarrer ou la carte du débutant.
- Progrès › Forme : carte « Forme sur 12 semaines » (`ui/forme/FormeCarte.svelte`, `core/forme.ts`) : une courbe,
  la tendance en une phrase, les temps estimés face aux records.

## Encore à faire

- Typer les modules hérités (`// @ts-nocheck`) au fil des écrans repris.

## Style « Piste » et simplification (novembre 2026, deuxième passe)

Retour de Julien : pas assez premium, trop d'informations. Maquettes : planche « Tempo — refonte UX/UI », sections 4 et 5.
- Un seul thème sombre (fond #070708), un seul accent orange pour l'action ; titres condensés en capitales (Barlow
  Condensed), chiffres à chasse fixe (JetBrains Mono). Le choix clair/sombre disparaît.
- Aujourd'hui : la séance, une ligne d'état (disponibilité, touchée = son calcul et ses sources). Le coach, les six
  indicateurs, les dernières séances et la météo sont repliés derrière « Plus de détails ».
- Progrès : deux pages. Forme (forme sur 12 semaines, temps estimés face aux records, volume par semaine) et Allures
  (cinq allures de Daniels, cinq zones cardiaques). Le détail d'origine reste sous « Afficher le détail ».
- Plan : Plan et Objectifs ; le renfo s'ouvre par Démarrer. Moi : « Comment ça marche » regroupe méthode et sources.
- Retirés : cartes et parcours, Sommets, musculation en salle.
- Premier lancement en six questions (maquettes Accueil 1 à 6) : `ui/premier/Premier.svelte`, `core/premier.ts`.

- 18 novembre : Julien remet toutes les statistiques. Progrès retrouve ses pages (Forme, Stats, Projections en tête, le reste
  derrière « Plus ») et le détail d'origine sous les nouvelles cartes, déplié par défaut. Cartes, rando et Sommets restent retirés.
