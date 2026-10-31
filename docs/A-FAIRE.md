# À faire — reprise dans Claude Code

État au 29 octobre 2026 : comptes par passkey, amis, groupes et défis, bilan de l'athlète chiffré, météo, navigation mobile
(Aujourd'hui / Plan / Progrès / Groupes / Moi), page « Comment ça marche », nouvelle page d'accueil (séance, coach qui parle,
corps en jauge selon la disponibilité du jour, six cases, météo en dernier), classement des pages (le principal d'abord, le
reste derrière « Afficher plus de détails », zones et allures dans Progrès › Référence), colonnes 3D dans Évolution.
Tout est testé (e2e : `bash scripts/e2e/all.sh`, 0 ✗).

## 1. Mode débutant (réalisé, à éprouver sur le terrain)

Plan de course-marche sans montre (`core/beginner.ts`, `core/suivi.ts`, `ui/debutant/*`), sorties notées à la main, objectif de
progression aussi proposé depuis Objectifs avec une montre. À faire ensuite : bilan de l'athlète proposé aux débutants à la création du
plan, sources scientifiques à vérifier et citer pour la course-marche (aujourd'hui annoncée comme « règle de terrain »), export des
sorties notées, saisie de la distance, adaptation du plan aux jours choisis par la personne.

## 2. Reste de la relecture de la page d'accueil (points secondaires, non traités)

- Fiche : piège du focus clavier et défilement de la page derrière ; après « Voir le détail », donner le focus à la carte cible.
- L'état des cases (ok / attention / rouge) n'est annoncé que par la couleur : ajouter un libellé masqué pour les lecteurs d'écran.
- L'accueil se monte deux fois par calcul (crochets `plan` puis `render`) ; la carte météo dépend de l'événement `accueil:ready`.
- Pas de carte d'erreur si le montage de l'accueil échoue (les autres onglets en ont une).
- Case « Niveau » : pas de contrôle de finitude du VDOT ; texte « ou renseigne ton profil » de la case Cœur à revoir.
- Plan et Objectifs : repli `.low` posé sur les gabarits, à revoir avec de vraies données si une page paraît encore chargée.

## 3. Multisport (premier jet, à éprouver)

Objectifs triathlon, vélo et natation (`core/multisport.ts`, `ui/multiplan.ts`). Les sorties vélo et natation de la montre
sont lues (`core/autres.ts`) : charge, conformité des séances, heures de départ du plan. À faire : adaptation dynamique du plan
multisport (il reste statique), puissance et allure au 100 m des sorties (fichiers .fit vélo/natation, quota COROS de 50/jour),
tests FTP et CSS guidés dans l'appli, choix des jours de natation (créneaux de piscine).

## 4. Parcours et profils (premier jet)

- Parcours : pas de fond de carte (aperçu du tracé seulement) ; idées : carte Leaflet + tuiles OSM, boucles calculées à la
  demande (BRouter), dénivelé (OSM n'en a pas).
- Profils rouleur et nageur : la puissance et l'allure réelles des sorties (fichiers .fit vélo/natation) ne sont pas encore lues ;
  tests FTP/CSS guidés à faire.
