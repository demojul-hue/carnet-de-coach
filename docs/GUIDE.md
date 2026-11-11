## Navigation (refonte « Tempo Nuit », novembre 2026)

- **La barre du bas** : Aujourd’hui · Plan · Démarrer (le bouton orange au centre) · Progrès · Moi.
- **Démarrer** lance une activité :
  - la séance du jour ;
  - suivre un parcours, c’est-à-dire la carte, hors ligne ;
  - la muscu guidée ;
  - le renfo coureur ;
  - une sortie libre enregistrée au GPS ;
  - les sommets autour de toi.
- **Progrès** montre Forme, Stats et Projections. Les autres pages sont derrière « Plus ».
- **Nutrition et Groupes** sont dans Moi.
- **Affichage** : sombre en mode expert (montre connectée), clair en mode débutant. Ton choix dans Moi passe avant.

# Mise en route

## Pour les coureurs : installer l’appli et connecter sa montre

**Se repérer dans l’appli :** la barre du bas a 5 rubriques, comme dans les applis de sport :
- **Aujourd’hui** : la séance du jour, ton coach qui te parle (« Autre conseil », « Écouter »), un corps qui se remplit selon ta disponibilité du jour (prêt à courir, va doucement, repos conseillé), six repères à point vert, ambre ou rouge (touche-les pour une explication courte), puis la météo.
- **Plan** : le plan semaine par semaine, tes objectifs et le renforcement (onglets en haut).
- **Progrès** : forme (les indicateurs qui bougent), évolution (avec les colonnes 3D de tes dernières semaines), leviers pour progresser, projections, statistiques, labo, et **Référence** (tes zones, tes seuils et tes allures : ce qui change peu).
  Chaque page montre d’abord l’essentiel ; le bouton **Afficher plus de détails** en bas ouvre le reste.
- **Groupes** : amis, groupes et défis.
- **Moi** : ton bilan d’athlète, ton compte, tes sources de données (montre, Strava, profil), la langue, le thème et les sources scientifiques.

Toucher à nouveau la rubrique active ramène à sa première page.

1. Sur ton téléphone, ouvre l’adresse de l’appli (par exemple `https://carnet-sync.demojul.workers.dev`).
2. Installe-la :
   - **iPhone** (Safari) : *Partager › Sur l’écran d’accueil* ;
   - **Android** (Chrome) : *Installer l’appli*.
3. Appuie sur **Connecter ma COROS**, connecte-toi sur la page COROS et autorise l’accès, puis reviens dans l’appli.

Tes sorties, ta récupération (VFC, FC de repos, sommeil) et ton profil (âge, taille, poids) arrivent tout seuls. L’appli se met ensuite à jour à chaque ouverture.

**Garmin :** Garmin ne propose pas de bouton de connexion aux particuliers.
1. Une seule fois, crée une clé sur [connect.garmin.com/app/settings/personalApiToken](https://connect.garmin.com/app/settings/personalApiToken).
2. Dans l’appli, appuie sur **Connecter Garmin** et colle la clé.

Chacun utilise sa propre clé, pour ses propres données.

Il n’y a ni compte ni mot de passe à créer. Chaque téléphone connecté reçoit son propre accès, et personne ne voit les données d’un autre. *Options avancées › Déconnecter ce téléphone* coupe cet accès.

**Quota COROS :** COROS autorise 50 fichiers détaillés `.fit` par jour. Pour un long historique, les sorties apparaissent tout de suite, et leur détail seconde par seconde arrive les jours suivants.

**Envoyer le plan sur ta montre COROS (expérimental) :**
1. Onglet *Plan › Envoyer sur ma montre COROS*.
2. Les séances sont d’abord vérifiées sans rien créer.
3. Tu confirmes, et elles arrivent dans ton calendrier COROS.

**Sans montre, ou sans course en vue (mode débutant) :** sur la première page, *Commencer sans montre* crée un plan de
course-marche. Tu choisis un objectif (courir 30 minutes sans t’arrêter, finir un 5 km ou un 10 km, te mettre en forme, courir
régulièrement) et ce que tu sais courir aujourd’hui ; tu notes tes sorties à la main (*J’ai couru*). Le plan avance d’un cran par
semaine, allège une semaine sur quatre et propose un petit test toutes les six semaines. Si une semaine est manquée ou trop dure,
le coach propose de la refaire : c’est toi qui décides. Tout reste sur ton téléphone. Avec une montre, la page **Objectifs**
propose aussi *Un objectif de progression* ; **Moi › Passer en mode montre** connecte ta montre sans rien perdre.

**Plan dynamique (onglet Plan) :** coche *Plan dynamique* pour que le plan s’ajuste chaque jour. Les séances changées sont marquées ↻, et chaque ajustement donne sa raison et ses sources :
- **séance de qualité ou sortie longue manquée** : elle est déplacée au prochain jour libre, avec 48 h entre deux efforts durs, sinon abandonnée ;
- **séance trop facile ou trop dure** : la meilleure vitesse tenue sur la durée des répétitions est comparée à l’allure cible, puis la prochaine séance du même type est accélérée de 1 %, ou allégée d’une répétition et de 1,5 % ;
- **VFC basse ou FC de repos haute** : la séance dure des 2 prochains jours devient un footing, et elle est reportée si possible ;
- **fatigue élevée** : −20 % de volume sur 3 jours ;
- **moins de 70 % du volume prévu sur 14 jours** : −10 % sur 7 jours, pour reprendre sans à-coup.

Le plan statique reste disponible à tout moment.

**Renforcement (onglet 9 · Renfo) :** 2 séances par semaine, intégrées au plan les jours de séance dure, après la course :
- **développement** : force générale A et B ;
- **phase spécifique** : force lourde et pliométrie ;
- **affûtage** : une séance d’entretien, au moins 4 jours avant la course ;
- **semaines de course et de récupération** : rien.

Choisis ton matériel (sans matériel, haltères, salle) et ton niveau : les exercices s’adaptent. La bibliothèque compte 20 exercices illustrés, avec consignes, intérêt pour la course et sources.

**Bilan de l’athlète (à la création du compte) :**
Juste après la création du compte, l’appli pose toutes les questions d’un coup, en 8 ou 9 pages (environ 5 minutes) : feu vert médical (PAR-Q+), blessures, historique sportif, emploi du temps et vie quotidienne, sommeil, énergie et alimentation, cycle menstruel (pour les femmes), matériel et terrain, objectif. On peut passer une question.

Le plan suit les réponses, et chaque changement est expliqué dans la carte **Adapté à ton bilan** de l’onglet Plan :
- jours disponibles, sortie longue le jour choisi, temps maximum par jour ;
- progression du volume limitée à 5 % par semaine après une blessure dans l’année, pour un débutant ou à la reprise ;
- exercices de prévention ciblés dans le renforcement ;
- pas de séance dure en cas de douleur ;
- footings guidés aux sensations avec un bêtabloquant ;
- seuils de fatigue plus prudents quand le sommeil, le stress ou le travail pèsent ;
- conseils médicaux quand une réponse le demande.

Les réponses sont chiffrées sur le téléphone avec le code de secours, puis gardées avec le compte : personne d’autre ne peut les lire, pas même l’administrateur du serveur. Sur un nouveau téléphone, le code de secours les déverrouille. Pour les modifier : **★ Groupes › Mon bilan d’athlète**, ou le lien dans la carte du plan.

**Météo :**
L’appli récupère la météo de chaque sortie (température, humidité, vent) auprès d’Open-Meteo. Elle utilise la position du départ quand la montre la donne, sinon ta position habituelle, toujours arrondie à 10 km. Elle en déduit le ralentissement dû aux conditions :
- chaleur et humidité : WBGT estimé ; la performance baisse au-delà d’environ 12 °C de WBGT, davantage pour les coureurs plus lents (Mantzios 2022, Ely 2007) ;
- vent : le vent de face coûte plus que le vent de dos ne rend (Pugh 1971, Davies 1980).

Ce que ça change :
- **Analyse** : ton niveau (VDOT) et tes allures de référence sont calculés sur l’allure « par temps idéal ». Une sortie lente par 28 °C ne fait donc pas baisser ta forme.
- **Plan** : les séances dures et les sorties longues des 7 prochains jours sont ralenties selon les prévisions, à ton heure habituelle (bilan), avec un horaire plus frais proposé. Par stress thermique dangereux (WBGT ≥ 28 °C), la séance dure devient un footing court.
- **Acclimatation** : la carte Météo, en bas de la page Aujourd’hui, compte tes sorties par temps chaud des 14 derniers jours.

**Demi-fond sur piste (800 m, 1500 m, 3000 m) :**
Choisis la distance « (piste) » dans les objectifs. Le bloc spécifique dure 6 semaines. Il comprend des séances à l’allure de course, plus rapides que la VO2max, en répétitions courtes avec beaucoup de récupération :
- 800 m : séries de 200 m, puis 300 m de tolérance lactique ;
- 1500 m : 400 m, puis 600-400-300 m ;
- 3000 m : 800 m puis 1000 m.

S’y ajoutent de la vitesse pure (150 m) et de la VO2max. La sortie longue reste à 1 h 15 maximum. L’allure visée est bornée par ton niveau actuel : un temps trop ambitieux ne mène pas à des séances impossibles.

**Triathlon, vélo et natation :**
Dans les objectifs, la liste des distances propose aussi le triathlon (S, M, 70.3, Ironman), le vélo (cyclosportive 100 ou 160 km, contre-la-montre 20 km) et la natation (1500 m, 5 km en eau libre). Renseigne si tu les connais ta **FTP** (puissance seuil à vélo, en watts) et ta **CSS** (allure seuil en natation, par 100 m) : les séances sont alors données en watts et en temps au 100 m ; sinon, en sensations et en zones.
- Le plan se compte en **heures par semaine** et non plus en kilomètres, avec environ 80 % du temps en endurance facile et une semaine allégée toutes les quatre.
- Pour le triathlon, le temps se répartit à peu près en 20 % natation, 50 % vélo et 30 % course. Le bloc spécifique ajoute des **enchaînements** vélo + course et, pour les longues distances, de la natation en eau libre.
- Le temps de course est estimé à partir de ton VDOT, de ta FTP et de ta CSS. C’est une estimation à ± 5 %.
- Les jours de vélo et de natation comptent dans la rubrique Nutrition selon leur durée.
- Tes sorties de **vélo et de natation** enregistrées sur ta montre (COROS, Garmin ou intervals.icu) sont lues à chaque synchro. Elles comptent dans ta charge d’entraînement (forme, fatigue, fraîcheur) mais jamais dans tes chiffres de course à pied (VDOT, kilomètres, records). La carte **Progrès › Forme › Vélo et natation** montre les 4 dernières semaines et la part de ta charge qui en vient. Dans un plan multisport, une séance de vélo ou de natation est jugée faite, à côté ou manquée d’après ses minutes réelles.

Repères : intensité polarisée (Seiler 2010), zones de puissance (Allen et Coggan), vitesse critique en natation (Wakayoshi 1992), course après le vélo (Millet 2009).

**Mélanger les sports :**
À la création d’un objectif, quel qu’il soit, tu peux ajouter 1 ou 2 séances par semaine d’un autre sport : du vélo ou de la natation pour un objectif de course, de la course ou de la natation pour un objectif de vélo, etc. Elles remplacent des séances faciles (jamais les séances de qualité ni la sortie longue), pendant la construction et la récupération ; elles disparaissent à l’approche de la course pour garder le travail spécifique. La durée est ajustée au sport : environ 1,4 fois plus longtemps à vélo qu’en course pour un effort comparable (règle de terrain). S’il manque des séances faciles, la séance est ajoutée sur un jour de repos, en gardant toujours au moins un jour sans rien.

**Mon sport principal (Moi) :**
Coureur, triathlète, rouleur ou nageur. Il choisit les statistiques : le VDOT, la VMA, les allures et les projections de course ne servent qu’à la course à pied et sont cachés aux rouleurs et aux nageurs. Ils ont à la place la page **Progrès › Mon sport** : volume des 4 dernières semaines, vitesse moyenne ou allure au 100 m, FTP et zones de puissance (Allen et Coggan), CSS et allures de natation, temps estimés sur les épreuves. Sur l’accueil, la case « Niveau » montre la FTP en W/kg ou la CSS. Un rouleur ou un nageur peut utiliser l’appli sans aucune sortie de course. La question est aussi posée dans le bilan.

**Autres sports :** les sorties de vélo, de natation et de randonnée de la montre sont lues (pas la marche simple). Elles comptent dans la charge d’entraînement, jamais dans les chiffres de course à pied. Carte « Autres sports » dans Progrès › Forme.

**Parcours (Plan › Parcours, appli installée) :**
Une grande carte OpenStreetMap avec tous les parcours balisés (course, vélo, randonnée, servis par Waymarked Trails) tracés en couleur et numérotés, autour de toi (« Autour de moi ») ou d’un lieu cherché. En bas, un carrousel de fiches (miniature du tracé, distance, dénivelé positif, durée estimée, difficulté) : faire défiler choisit le parcours sur la carte, toucher la fiche choisie ouvre son détail (profil d’altitude, **Aller au départ**, **Exporter en GPX**). L’icône entonnoir ouvre les filtres (rayon, distance, dénivelé, difficulté, boucles seulement ; la pastille donne le nombre de filtres actifs), l’icône flèches le tri, **Vue liste** la liste détaillée avec une petite carte par parcours. **Boucle** calcule une boucle sur mesure de la distance choisie depuis ta position (arrondie à 100 m) ou le lieu cherché, sur les chemins d’OpenStreetMap (BRouter) ; **Autre direction** en propose une autre. Durée estimée : ton allure facile + 1 min par 10 m de montée en course, 4,5 km/h + 1 h par 600 m en randonnée, 20 km/h à vélo (règles de terrain). Le GPX s’importe dans l’appli COROS ou dans Garmin Connect, qui l’envoient à la montre. Position de recherche arrondie à 1 km. Données © les contributeurs d’OpenStreetMap (ODbL).

**Tes dernières séances (Aujourd’hui) :** les 7 dernières séances (course, vélo, natation, randonnée), jugées sur leur qualité propre, pas sur le respect du plan. Le type de séance est déduit des données (footing, sortie longue, fractionné, tempo / seuil, course) ; le coach dit ce que la séance a apporté et ce qui l’a rendue moins utile (temps par zone cardiaque, « zone grise », découplage cardio/allure, gestion des deux moitiés, temps près de la VO2max, récupération cardiaque, régularité au seuil, efficacité), avec un conseil pour mieux la faire. Verdict : productive, correcte ou peu productive. Pour le fractionné (piste compris), il retrouve les répétitions dans les tours de la montre ou, à défaut, dans la vitesse seconde par seconde : nombre et longueur, allure par rapport à ton allure de vitesse ou de VO2max, régularité, baisse en fin de séance, volume de travail et récupérations ; sur des répétitions de moins de 2 min, il juge à l’allure, pas aux zones cardiaques. Les séances des 3 dernières semaines sont relues une fois pour cela. Sans fichier détaillé de la montre, il juge sur les moyennes et le dit.

**Performances en bulles (Progrès) :** records actuels, meilleurs temps par distance et par année, performances de pointe et gestion d’allure s’affichent en bulles (temps, année) au lieu de tableaux.

**Plan dynamique et surplus :** si tu cours nettement plus que prévu (au moins 2 km et 15 % de plus, une répétition de plus sur une séance de qualité, ou une sortie un jour de repos), le surplus est retiré des footings des 4 jours suivants (jamais sous 70 % ni sous 3 km), puis de la sortie longue (15 % au plus) ; en multisport, même règle en minutes. Seuils : règle de terrain.

**Suivi du cycle menstruel (Moi › Suivi du cycle menstruel, puis aussi sur Aujourd’hui) :** la fiche s’ouvre avec un interrupteur ; une fois activé, « Mes règles ont commencé » note le premier jour ; Tempo calcule la durée médiane de tes cycles, le jour et la phase estimée, les prochaines règles et l’ovulation estimée. « Symptômes du jour » (légers, moyens, forts) : des symptômes forts changent la séance dure du jour en footing ; les jours souvent difficiles du bilan sont placés d’après tes cycles notés. Repères de santé (pas un diagnostic) : cycles hors de 24 à 38 jours, écart de plus de 7 à 9 jours, plus de 90 jours sans règles (le plan n’augmente plus). Contraception hormonale : pas de phases naturelles affichées. Ces données restent sur le téléphone, jamais envoyées au serveur.

**Douleur, pause ou voyage (Plan) :** « Signaler une douleur » (zone et intensité sur 10) : de 1 à 4, footings seulement à 70 % ; dès 5, plus de course (vélo ou natation faciles si ça ne fait pas mal) et un avis médical si ça ne passe pas ; « C’est passé » rend le plan normal. Après 14 jours ou plus sans activité, reprise sur 2 à 4 semaines de 50 à 90 % du volume, sans séance dure. En altitude (position de ta dernière sortie ou du téléphone, ou altitude saisie à la main), allures des séances dures allongées d’environ 0,75 × 6,3 % par 1000 m au-dessus de 300 m, séances faciles les premiers jours au-dessus de 1500 m ; après un décalage horaire de 3 h ou plus, pas de séance dure pendant quelques jours. Ces adaptations s’appliquent en plan statique comme en plan dynamique, chaque séance changée est marquée et expliquée.

**Plan multisport dynamique :** en mode dynamique, le plan triathlon, vélo ou natation s’ajuste aussi (séance dure manquée replacée, VFC basse, fatigue, régularité), en minutes et sur toutes les activités de la montre.

**Envoyer sur ma montre (Plan) :** COROS connectée : envoi direct au calendrier (expérimental). Tout le monde : « Télécharger les séances (.zip) » donne une séance structurée au format FIT par jour (échauffement, répétitions, allures cibles) ; sur une Garmin, copie les fichiers dans le dossier GARMIN/NewFiles de la montre branchée en USB.

**Mon sport (Progrès) :** tests guidés FTP (20 min, FTP = 95 % de la puissance moyenne) et CSS (400 m + 200 m, CSS = (temps du 400 − temps du 200) ÷ 2), et repères lus sur la montre (FTP d’après la meilleure puissance sur 20 min ou normalisée, allure de natation).

**Nutrition (rubrique de la barre du bas) :**
- **Jour** : glucides, protéines et eau du jour selon la séance prévue (repos, léger, modéré, grosse journée, veille de course). Puis les repas : petit-déjeuner, avant et après la séance, déjeuner, collation, dîner, avec les portions ajustées. Touche un repas pour voir la recette. Pour les séances de plus de 70 min, le ravitaillement pendant l’effort.
- **Semaine** : les menus des 7 prochains jours et la liste de courses (pour 1 à 4 personnes), avec « Copier la liste » et « Partager » (Notes, WhatsApp, messages). 200 recettes : aucun plat ne revient deux fois dans la même semaine (du lundi au dimanche), et le menu d’un jour ne change pas d’une visite à l’autre.
- **Illustrations** : chaque plat a un dessin de sa famille (bol, pâtes, poisson, wrap…).
- **Autre idée** : sur chaque repas, ce bouton propose une autre recette du même type, jamais un plat déjà prévu dans la semaine.
- **Poids** (poids de forme) : tu choisis ton poids cible et un rythme (doux ≈ 0,25 % ou normal ≈ 0,5 % du poids par semaine). Les portions des jours de repos et des jours faciles baissent d’au plus 30 %, jamais celles d’avant et d’après la séance, ni les jours de séance dure, de sortie longue, d’affûtage ou de course ; les protéines montent. Un graphique montre la perte prévue et la date estimée, recalées à chaque pesée. « Objectif atteint » remet le plan normal. La zone santé de l’OMS (IMC 18,5 à 25) est affichée en kilos pour ta taille comme repère, et le mode est proposé si ton bilan dit « Perdre du poids ». Refusé sous un IMC de 18,5, au-delà de 15 % du poids, ou si ton bilan signale une perte de poids non voulue, une absence de règles ou une fatigue persistante (Garthe 2011, Hall 2011, REDs).
- **Recettes** : une quarantaine de recettes, filtrables par moment (petit-déjeuner, récupération, veille de course…).
- **Hydratation** : test de transpiration par la pesée ; les conseils de boisson en tiennent compte, ainsi que la météo.
- **Course** : recharge en glucides, petit-déjeuner du jour J, ravitaillement et caféine, calculés pour ton objectif.
- **Régime** : omnivore, flexitarien, pescétarien, végétarien, végétalien ou halal, plus les intolérances et les allergies (gluten, lactose, lait, œuf, arachide, fruits à coque, soja, poisson). Les recettes s’adaptent toutes seules : un ingrédient exclu est remplacé, et c’est signalé par ↻.

Repères : position commune ACSM et nutritionnistes du sport (Thomas 2016), protéines (Jäger 2017), recharge (Burke 2011), ravitaillement (Jeukendrup 2014), hydratation (Sawka 2007), caféine (Guest 2021). Volontairement, il n’y a pas de compteur de calories ; la perte de poids n’existe que si tu la demandes, avec les garde-fous ci-dessus.

**Compte, amis et défis (onglet ★ Groupes) :**
1. Connecte d’abord ta montre, puis crée ton compte : un nom d’utilisateur et une **passkey** (Face ID, empreinte ou code du téléphone). Il n’y a ni mot de passe ni adresse e-mail.
2. Note le **code de secours** affiché une seule fois. Si tu perds ton téléphone, il te rend ton compte : sur le nouveau téléphone, touche **Déjà un compte ? › J’ai perdu mon téléphone**.
3. Sur un autre appareil, touche **Me connecter avec ma passkey**. Tu peux aussi ajouter une passkey depuis ton profil.
4. Cherche tes amis par leur nom d’utilisateur et envoie une demande : ils doivent l’accepter.
5. Crée un groupe, puis **Inviter des amis**. Tu peux aussi partager le lien ou le code du groupe.

Défis d’un groupe :
- **Most Improved Runner.** Le niveau correspond aux 2 meilleures sorties de 3 km ou plus sur 3 mois (VDOT de Daniels). La progression compare les 3 premiers mois et les 3 derniers mois de la période. Il y a deux classements : sur 12 mois glissants, et par saison civile, avec un podium archivé en fin d’année.
- **Défis du mois** : kilomètres, jours courus et plus longue sortie, pour le mois en cours et le précédent.

Le serveur calcule tout à partir des montres. Tes amis ne voient que ton nom, ta photo et tes résultats aux défis, jamais tes sorties.

### Parcours : carte outdoor avec relief, itinéraires, suivi et cartes hors ligne

L’onglet **Parcours** (barre du bas) : une carte plein écran et une feuille en bas, en cinq rubriques.
- **Explorer** : parcours balisés d’OpenStreetMap (GR, promenades, VTT) autour d’un lieu ou de ta position, filtres, fiche avec profil et GPX (réseau nécessaire).
- **Itinéraire** : touche la carte pour placer le départ, les étapes et l’arrivée (points déplaçables), ou choisis « Boucle » et une distance. Profil d’altitude, D+, durée selon ton allure.
- **Suivre** : suis un parcours (distance faite et restante ; le téléphone vibre et sonne à plus de 50 m du tracé) et enregistre ta sortie (distance, temps, D+), gardée dans Mes parcours.
- **Cartes** : télécharge la carte **autour de ta position** (5 à 40 km) ou **la zone affichée**, n’importe où dans le monde : la taille est annoncée avant. La carte, les chemins et le relief restent sur le téléphone ; ensuite tout marche sans réseau (carte, 3D, itinéraires, boucles, suivi). Reprise après coupure, mise à jour, suppression.
- **Mes parcours** : itinéraires gardés, sorties enregistrées, GPX importés (de Wikiloc, Komoot, d’un ami).

Boutons sur la carte : position, **3D / 2D** (relief en volume, incline la carte à deux doigts, tourne-la ; la boussole remet le nord), relief : ombrage et courbes de niveau cotées (tous les 10 à 200 m selon le zoom), calculées sur le téléphone, donc aussi hors ligne. La carte est claire, façon Strava : forêts en vert, sentiers en orange pointillé, ton parcours en orange vif.

Limites : sans réseau, pas de recherche de lieu par son nom ; l’écran reste allumé pendant le suivi et l’enregistrement (une appli web ne reçoit plus la position écran verrouillé ; iOS 18.4 ou plus récent pour une appli installée sur iPhone). Vérifie toujours sur place qu’un chemin est praticable.

### Musculation : Plan › Muscu

À part du renforcement pour coureurs, pour ceux qui vont en salle.
- **8 questions** d’abord : ton objectif (muscle, force, les deux, forme), ton expérience, tes jours, la durée d’une séance, ton matériel (salle complète, salle de base, maison, poids du corps), les muscles à privilégier, tes gênes (épaule, bas du dos, genou, coude), et si tu cours aussi.
- **Programme** : corps entier, haut/bas ou poussée/tirage/jambes selon tes jours, chaque muscle deux fois par semaine. C’est un cycle de 5 semaines : l’effort monte (de 3 à 1 répétition en réserve), puis vient une semaine de décharge. Si tes performances baissent deux séances de suite, la décharge t’est proposée plus tôt. Tu peux remplacer un exercice ; ton choix est gardé.
- **Séance guidée à la voix** (« Démarrer avec la voix ») :
  - la voix annonce l’exercice, la série, la charge et la consigne ;
  - elle compte tes répétitions si tu veux ;
  - elle lance le repos (alerte à 30 s, à 10 s, puis 3-2-1) ;
  - elle annonce la nouvelle charge selon ton ressenti (Facile, Bien, Dur, Échec), puis les records et le bilan.
- **Pendant la séance** : l’échauffement est calculé (40, 60 et 80 %), les disques sont indiqués côté par côté, et l’écran reste allumé. Une séance interrompue se reprend. Le bouton en haut à droite passe de la voix complète à la voix essentielle, puis aux bips seuls.
- **Première fois sur un exercice** : choisis une charge que tu pourrais soulever environ 12 fois. Après la première série, l’appli calcule ta charge de travail.
- **Suivi** : volume de la semaine par muscle face à ta cible, récupération estimée, records (1RM estimé) et historique. Tout reste sur le téléphone, et part dans le fichier de sauvegarde.

### Sommets autour de toi (comme PeakFinder)

Dans Démarrer › « Sommets autour de moi », ou dans la carte avec le bouton en forme de montagne, s’ouvre le panorama des sommets.
- **Point de vue** : depuis ta position, depuis le centre de la carte, ou depuis un sommet (« Panorama depuis ce sommet »). Portée de 30, 60 ou 120 km.
- **Ce qui est dessiné** : la ligne d'horizon et les crêtes, en plans successifs, calculées sur le relief. La courbure de la Terre et la réfraction de l'air sont prises en compte.
- **Les sommets** : ce sont ceux d'OpenStreetMap, avec leur nom et leur altitude. Le bouton « Cachés » montre aussi ceux masqués par une crête. Touche un nom pour voir la distance, la direction, et le retrouver sur la carte. La liste (☰) donne tous les sommets visibles.
- **Le soleil** : sa course du jour, avec les heures, et sa position actuelle.
- **Suivre le téléphone** (activé tout seul quand le téléphone a une boussole) : pointe-le vers une montagne, le panorama tourne avec lui et affiche « Tu regardes : nom, altitude, distance ». Sur iPhone, autorise « Mouvement et orientation » au premier lancement. Sur Android, si l’appli dit « Capteurs bloqués » : dans Chrome, menu ⋮ › Paramètres › Paramètres des sites › Capteurs de mouvement, autorise le site. Sans boussole, le panorama suit quand même le téléphone : tourne-toi vers un sommet connu et fais glisser l’image une fois pour le caler.
- **Caméra** : les noms se posent sur l'image et suivent le téléphone, y compris quand tu le lèves ou le baisses. Si la boussole est décalée de quelques degrés, un glissement corrige.
- **Hors ligne** : ça marche dans une zone téléchargée. Au-delà, il faut du réseau.

Sur la carte, les sommets ont aussi leur triangle, leur nom et leur altitude dès le zoom 10.

### Hors connexion et sauvegarde

- **Sans réseau**, l’appli s’ouvre et fonctionne avec les données du téléphone ; un bandeau « Hors connexion » le rappelle. La synchro reprend d’elle-même au retour du réseau.
- **Moi › Mes données › Télécharger une sauvegarde** : un fichier `.json` avec ton carnet, tes objectifs, ton bilan et tes réglages (et ton cycle si tu le suis). Il ne contient jamais tes accès (compte, montre, clé du bilan). Garde-le en lieu sûr : il contient des données de santé.
- **Restaurer une sauvegarde** remplace les données du téléphone par celles du fichier ; ton compte et ta montre restent connectés. Pratique pour changer de téléphone.
- **Signaler les pannes de l’appli** (activé par défaut, décochable) : en cas d’erreur, l’appli envoie au serveur le message d’erreur, la version et l’onglet ouvert, rien d’autre, sans identifiant. Le serveur ne le stocke pas : une ligne dans les journaux Cloudflare.

---

## Pour l’administrateur : installer le serveur (une seule fois)

Le serveur est un petit programme sur un compte Cloudflare gratuit. Il sert l’appli et la synchronisation à une seule adresse, donc le dépôt GitHub peut rester privé. Les connexions COROS et les clés Garmin y sont rangées séparément pour chaque personne.

1. **Stockage :** sur Cloudflare, crée un espace KV (`npx wrangler kv namespace create KV`). Mets son identifiant dans `worker/wrangler.toml`.
2. **Déploiement automatique :** dans GitHub, *Settings › Secrets and variables › Actions*, ajoute deux secrets :
   - `CLOUDFLARE_API_TOKEN` : jeton Cloudflare, modèle « Edit Cloudflare Workers » ;
   - `CLOUDFLARE_ACCOUNT_ID` : identifiant du compte.

   À chaque envoi sur `main`, `.github/workflows/worker.yml` teste, construit l’appli et la met en ligne.
3. **Sous-domaine :** sur un compte Cloudflare neuf, choisis une fois ton sous-domaine `workers.dev` (*Workers & Pages*).

À la main, depuis la racine du dépôt : `node scripts/build.mjs`, puis `cd worker && npx wrangler deploy`.

**Tâche planifiée :** toutes les 30 minutes, le serveur recalcule le score de 2 coureurs inscrits à une équipe, en commençant par les plus anciens (`[triggers]` dans `wrangler.toml`). Chaque coureur est ainsi mis à jour au moins une fois par jour.

**Mises à jour :** chaque nouvelle version envoyée sur GitHub est en ligne en environ une minute. Les téléphones la reçoivent à la prochaine ouverture de l’appli, qui se recharge d’elle-même. Les données restent sur le téléphone.

**Limites de l’offre gratuite Cloudflare :**
- 100 000 requêtes par jour ;
- 1 000 écritures KV par jour.

C’est largement assez pour quelques coureurs. Une première synchronisation COROS de 50 fichiers consomme environ 50 écritures.

Si la limite d’écritures du jour est atteinte, le serveur saute les copies de cache (parcours, altitudes) et refuse les vraies écritures avec un message clair (« réessaie demain ») ; les données restent sur les téléphones. Ces événements, et les erreurs signalées par l’appli, sont dans *Cloudflare › Workers › carnet-sync › Logs*.

**Cartes :** le téléphone copie les morceaux de la carte du monde de Protomaps (données OpenStreetMap, ODbL) par le serveur, qui ne fait que relayer des plages d’octets (`/cartes/planete`) et les tuiles de relief Terrain Tiles (`/cartes/relief`) : rien n’est stocké côté Cloudflare. Sans réseau, seules les zones téléchargées s’affichent.

**Veille de nuit :** `.github/workflows/veille.yml` interroge chaque nuit l’appli, Open-Meteo, Waymarked Trails, BRouter et Nominatim. Si l’un ne répond pas, le travail échoue et GitHub envoie un avis au propriétaire du dépôt. On peut aussi le lancer à la main (*Actions › Veille › Run workflow*).

**Mode propriétaire (option) :** les secrets `APP_TOKEN` et `GARMIN_API_KEY` permettent l’ancien fonctionnement avec un code d’accès, à saisir dans *Options avancées*. Ils ne sont pas nécessaires.

## En cas de souci

| Message | Que faire |
|---|---|
| Ton téléphone n’est plus connecté | appuie à nouveau sur *Connecter ma COROS* ou *Connecter Garmin* |
| Garmin refuse ta clé API | crée une nouvelle clé dans Garmin Connect et colle-la |
| COROS refuse le jeton | appuie sur *Reconnecter COROS* |
| Origine non autorisée | l’appli est ouverte depuis une autre adresse que le serveur : ajoute-la dans `ALLOWED_ORIGIN` |

*Options avancées › Tester la connexion* vérifie chaque maillon et indique celui qui coince.
