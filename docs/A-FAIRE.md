# À faire — reprise dans Claude Code

État au 29 octobre 2026 : comptes par passkey, amis, groupes et défis, bilan de l'athlète chiffré, météo, navigation mobile
(Aujourd'hui / Plan / Progrès / Groupes / Moi), page « Comment ça marche », nouvelle page d'accueil (séance, coach qui parle,
corps en jauge selon la disponibilité du jour, six cases, météo en dernier), classement des pages (le principal d'abord, le
reste derrière « Afficher plus de détails », zones et allures dans Progrès › Référence), colonnes 3D dans Évolution.
Tout est testé (e2e : `bash scripts/e2e/all.sh`, 0 ✗).

## 0. Ajouts du 1er novembre (à éprouver sur le terrain)

Débrief de la dernière sortie, douleur et reprise après pause, altitude et décalage horaire, plan multisport dynamique,
séances en fichiers FIT, tests FTP/CSS guidés, boucles sur mesure, carte des parcours façon appli de cartes. Seuils de
reprise, d'acclimatation et de décalage horaire : règles de terrain (annoncées). FTP lue sur la montre seulement si
Garmin ou COROS donnent la puissance dans le résumé d'activité (noms de champs à confirmer avec de vraies données).

## 1. Mode débutant (réalisé, à éprouver sur le terrain)

Plan de course-marche sans montre (`core/beginner.ts`, `core/suivi.ts`, `ui/debutant/*`), sorties notées à la main, objectif de
progression aussi proposé depuis Objectifs avec une montre. Fait le 1er novembre : bilan proposé, sources (Ooms 2013, Buist 2008,
Nielsen 2014), export CSV, distance notée, jours choisis.

## 2. Reste de la relecture de la page d'accueil (points secondaires, non traités)

- Fiche : piège du focus clavier et défilement de la page derrière ; après « Voir le détail », donner le focus à la carte cible.
- L'état des cases (ok / attention / rouge) n'est annoncé que par la couleur : ajouter un libellé masqué pour les lecteurs d'écran.
- L'accueil se monte deux fois par calcul (crochets `plan` puis `render`) ; la carte météo dépend de l'événement `accueil:ready`.
- Pas de carte d'erreur si le montage de l'accueil échoue (les autres onglets en ont une).
- Case « Niveau » : pas de contrôle de finitude du VDOT ; texte « ou renseigne ton profil » de la case Cœur à revoir.
- Plan et Objectifs : repli `.low` posé sur les gabarits, à revoir avec de vraies données si une page paraît encore chargée.

## 3. Multisport (premier jet, à éprouver)

Objectifs triathlon, vélo et natation (`core/multisport.ts`, `ui/multiplan.ts`). Les sorties vélo et natation de la montre
sont lues (`core/autres.ts`) : charge, conformité des séances, heures de départ du plan. Fait : plan multisport dynamique, tests FTP et CSS guidés,
FTP estimée depuis le résumé d'activité. À faire : puissance seconde par seconde (fichiers .fit vélo, quota COROS de 50/jour),
choix des jours de natation (créneaux de piscine).

## 4. Parcours et profils (premier jet)

- Parcours : carte Leaflet + tuiles OSM et boucles BRouter faites (1er novembre). À voir : charge des tuiles OSM si l'appli
  grandit (politique d'usage d'OpenStreetMap : passer à un fournisseur de tuiles), sauvegarde des parcours favoris.
- Profils rouleur et nageur : la puissance et l'allure réelles des sorties (fichiers .fit vélo/natation) ne sont pas encore lues ;
  tests FTP/CSS guidés à faire.
