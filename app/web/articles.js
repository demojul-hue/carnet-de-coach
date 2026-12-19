/* Le mot du coach · l'article de la semaine : un long article (5 à 10 min de lecture) par semaine, 104 prévus sur 2 ans,
   écrits par lots. Même règle que mots.js : chaque fait vient des sources citées ; une règle de terrain est dite comme telle.
   Ordre = ordre de parution (semaine 1 = semaine du 30 novembre 2026). Français d'abord, traductions ajoutées ensuite. */
window.TEMPO_ARTICLES = [
  {
    c: 'science',
    t: '80/20 : pourquoi les meilleurs courent lentement',
    intro: 'Les coureurs de très haut niveau passent l’essentiel de leur temps d’entraînement à une allure qui paraît presque trop facile. Ce n’est pas de la paresse : c’est la façon la plus efficace d’accumuler de l’endurance tout en gardant de la fraîcheur pour les séances qui comptent.',
    parts: [
      { h: 'Ce que Stephen Seiler a observé', p: [
        'Au début des années 2000, le physiologiste Stephen Seiler s’est demandé comment s’entraînaient réellement les meilleurs athlètes d’endurance. Plutôt que de partir d’une théorie, il a regardé les carnets d’entraînement de fondeurs, de rameurs, de cyclistes et de coureurs de niveau international.',
        'Le même schéma revenait sport après sport. Environ quatre séances sur cinq se déroulaient à faible intensité, sous le premier seuil ventilatoire, là où l’on respire encore facilement et où l’on peut tenir une conversation. Le reste était franchement dur. Très peu de temps était passé « entre les deux ».',
        'Seiler a appelé cette répartition « polarisée » : beaucoup de facile, un peu de très dur, presque pas de moyen. Le chiffre de 80/20 est une approximation commode ; selon les sports et les périodes de l’année, la proportion varie un peu, mais la logique reste la même.',
      ] },
      { h: 'Trois zones, pas cinq', p: [
        'Pour comprendre cette répartition, Seiler découpe l’effort en trois zones séparées par deux seuils. Sous le premier seuil, la zone 1 : on brûle beaucoup de graisses, le lactate reste bas et la fatigue s’accumule lentement. Entre les deux seuils, la zone 2 : l’allure « soutenue », typiquement celle d’un semi-marathon ou d’un footing un peu trop rapide. Au-dessus du second seuil, la zone 3 : le fractionné, où l’on ne tient que quelques minutes d’affilée.',
        'Les montres découpent souvent l’effort en cinq zones de fréquence cardiaque. Ce n’est pas faux, mais les trois zones de Seiler sont plus simples à vivre : facile, soutenu, dur. Et la question devient : combien de temps passes-tu vraiment dans chacune ?',
      ] },
      { h: 'Pourquoi le facile fait progresser', p: [
        'Courir lentement longtemps envoie au corps un signal clair : il faut produire plus d’énergie à partir de l’oxygène. Les muscles fabriquent davantage de mitochondries, les petites centrales qui utilisent l’oxygène. De nouveaux capillaires apparaissent autour des fibres musculaires, ce qui améliore la livraison d’oxygène. Le cœur, lui, s’adapte pour éjecter plus de sang à chaque battement.',
        'Ces adaptations dépendent beaucoup du temps total passé à courir, et peu de la vitesse. C’est la clé : à faible intensité, on peut accumuler des heures sans s’épuiser ni se blesser. Les tendons, les os et les muscles encaissent aussi des milliers d’impacts sans être brutalisés, ce qui les renforce progressivement.',
        'Le footing facile a un second rôle, souvent oublié : il permet de récupérer des séances dures tout en continuant à construire. Un jour « facile » couru trop vite n’est ni un vrai repos, ni une vraie séance.',
      ] },
      { h: 'Pourquoi le dur doit être vraiment dur', p: [
        'À l’autre bout, les séances intenses poussent le cœur et les muscles près de leur maximum. C’est là qu’on développe la VO2 max, la quantité maximale d’oxygène que le corps peut utiliser, et la capacité à tenir des allures rapides. Pour que ce signal soit fort, l’allure doit être juste : assez rapide pour solliciter vraiment le système, assez contrôlée pour finir la séance.',
        'Ces séances coûtent cher en fatigue. C’est pour ça qu’on n’en fait que deux par semaine, rarement trois, et qu’on les entoure de jours faciles. Arriver frais à une séance de fractionné, c’est pouvoir la courir à la bonne allure ; arriver fatigué, c’est la courir trop lentement et en retirer moins.',
      ] },
      { h: 'Le piège de la zone grise', p: [
        'Chez beaucoup de coureurs amateurs, Seiler et d’autres chercheurs observent l’inverse de la polarisation : presque tout est couru à une allure moyenne. Les footings sont un peu trop rapides, les séances dures pas assez dures. On rentre fatigué chaque jour, sans jamais être assez frais pour aller vraiment vite.',
        'Cette « zone grise » est tentante parce qu’elle donne l’impression de travailler. Mais elle accumule de la fatigue sans offrir ni le volume du facile, ni le stimulus du dur. C’est une observation de terrain qui revient très souvent dans les carnets des coureurs loisir.',
      ] },
      { h: 'Ce que disent les études', p: [
        'Des études ont comparé directement plusieurs façons de répartir l’intensité. En 2007, Esteve-Lanao et ses collègues ont suivi pendant cinq mois des coureurs de bon niveau répartis en deux groupes au même volume : le groupe qui passait plus de temps en zone 1 et moins en zone 2 a davantage progressé sur un cross d’une dizaine de kilomètres.',
        'En 2014, Stöggl et Sperlich ont comparé quatre programmes de neuf semaines chez des athlètes d’endurance : beaucoup de volume facile, beaucoup de seuil, beaucoup de fractionné, ou une répartition polarisée. Le programme polarisé a donné les meilleurs gains sur la VO2 max et sur plusieurs mesures de performance.',
        'Ces études portent sur des groupes assez petits, et la recherche continue. Mais le message général est solide et cohérent avec ce que font les meilleurs : beaucoup de facile, un peu de vraiment dur.',
      ] },
      { h: 'Comment savoir si ton facile est facile', p: [
        'Le test le plus simple est celui de la parole : si tu peux dire une phrase entière sans chercher ton souffle, tu es en zone 1. Si tu ne peux plus dire que quelques mots, tu as dépassé le premier seuil.',
        'Côté cardio, le premier seuil se situe souvent autour de 75 à 80 % de la fréquence cardiaque maximale, avec de grandes différences d’une personne à l’autre : c’est un ordre de grandeur, pas une limite exacte. Les allures « Facile » de Tempo viennent de ton niveau (VDOT) et donnent un repère supplémentaire.',
        'Beaucoup de coureurs sont surpris par la lenteur de leur vraie allure facile. C’est normal. Au début, ça paraît trop lent ; après quelques semaines, l’allure facile devient plus rapide pour le même effort, et c’est le signe que l’endurance progresse.',
      ] },
    ],
    toi: 'Regarde ta dernière semaine : combien de séances étaient vraiment faciles, et combien vraiment dures ? Si presque tout est « moyen », ralentis tes footings et garde ton énergie pour les deux séances dures de ton plan.',
    src: ['Seiler S. & Kjerland G.Ø. 2006, Scand J Med Sci Sports 16:49-56', 'Seiler S. 2010, Int J Sports Physiol Perform 5:276-291', 'Esteve-Lanao J. et al. 2007, J Strength Cond Res 21:943-949', 'Stöggl T. & Sperlich B. 2014, Front Physiol 5:33'],
  },
  {
    c: 'science',
    t: 'Le VDOT : une note, cinq allures',
    intro: 'Tempo calcule tes allures à partir d’un seul chiffre, le VDOT, inventé par l’entraîneur Jack Daniels. Comprendre d’où il vient et ce que veut dire chaque allure permet de courir chaque séance avec un but précis, au lieu de courir « au feeling ».',
    parts: [
      { h: 'D’où vient le VDOT', p: [
        'Jack Daniels est un physiologiste et entraîneur américain, qui a lui-même été médaillé olympique en pentathlon moderne. Dans les années 1970, avec le mathématicien Jimmy Gilbert, il a cherché à relier les performances en course à la consommation d’oxygène.',
        'Leur idée : à partir du temps réalisé sur une course, on peut estimer une sorte de « VO2 max effective », qui tient compte à la fois du moteur aérobie et de l’économie de course. C’est ce chiffre qu’ils ont appelé VDOT. Il ne remplace pas une mesure en laboratoire, mais il décrit très bien ce que tu es capable de faire sur le terrain.',
        'Leurs tables, publiées dans le livre « Daniels’ Running Formula », donnent pour chaque VDOT un temps équivalent sur plusieurs distances, et les allures d’entraînement correspondantes. Tempo utilise ces tables.',
      ] },
      { h: 'Un chiffre, plusieurs distances', p: [
        'Le VDOT permet de comparer des performances sur des distances différentes. Un VDOT de 50 correspond, par exemple, à environ 41 minutes sur 10 km ; un VDOT de 40 à environ 50 minutes. Si ton meilleur 5 km et ton meilleur semi donnent le même VDOT, tes performances sont équilibrées.',
        'Ces équivalences supposent que tu es entraîné pour chaque distance. Pour le marathon, ce n’est souvent pas le cas : Vickers et Vertosick ont montré en 2016 que les prédictions classiques surestiment le marathon des coureurs qui s’entraînent peu, parce qu’il faut un volume suffisant pour tenir l’allure sur 42 km. C’est pourquoi Tempo corrige la prédiction du marathon par ton volume d’entraînement.',
      ] },
      { h: 'E comme Easy : facile', p: [
        'L’allure facile représente la plus grande partie de ton entraînement : footings, échauffements, retours au calme, sortie longue. Elle développe le cœur, les capillaires et les mitochondries, et renforce progressivement les tendons et les os.',
        'Daniels insiste sur un point : courir plus vite que l’allure facile les jours faciles n’apporte presque rien de plus en endurance, mais coûte de la fatigue. L’allure E est une plage, pas un chiffre précis : tout ce qui reste confortable et conversationnel convient.',
      ] },
      { h: 'M comme Marathon', p: [
        'L’allure marathon est celle que ton niveau permet de tenir sur 42 km. Elle sert surtout à ceux qui préparent un marathon : on l’apprivoise par blocs de plusieurs kilomètres, souvent dans la sortie longue, pour habituer le corps et la tête à cette vitesse précise et tester le ravitaillement.',
        'Pour un coureur qui prépare un 5 ou un 10 km, cette allure a peu d’intérêt spécifique : c’est pour ça qu’elle apparaît rarement dans ces plans.',
      ] },
      { h: 'T comme Threshold : le seuil', p: [
        'L’allure seuil est, selon Daniels, celle que tu pourrais tenir environ une heure en course. On la ressent comme « dure mais contrôlée ». Elle entraîne la capacité du corps à éliminer le lactate et à tenir longtemps une allure soutenue.',
        'On la travaille en tempo continu de 20 minutes environ, ou en fractions de 5 à 15 minutes avec de courtes récupérations, que Daniels appelle les « cruise intervals ». Il conseille de ne pas dépasser environ 10 % du volume de la semaine à cette allure dans une même séance. Courir le seuil plus vite que prévu ne le rend pas plus efficace : ça le transforme en une autre séance, plus fatigante.',
      ] },
      { h: 'I comme Interval : la VMA', p: [
        'L’allure I correspond à peu près à ce que tu pourrais tenir 10 à 12 minutes en course, proche de ton allure de 3 000 ou de 5 000 m. Elle vise à faire travailler le cœur et la consommation d’oxygène à leur maximum.',
        'Comme il faut un peu de temps pour que la consommation d’oxygène atteigne son plafond, les répétitions durent typiquement de 3 à 5 minutes, avec une récupération du même ordre. Daniels limite le total de la séance à environ 8 % du volume hebdomadaire, et 10 km au plus. Le 30/30 ou la pyramide de Tempo sont des façons différentes d’accumuler ce temps près de la VO2 max.',
      ] },
      { h: 'R comme Repetition : la vitesse', p: [
        'L’allure R est plus rapide que la VMA, sur des répétitions courtes de 200 à 400 m, avec une récupération complète. Elle ne cherche pas à fatiguer le cœur, mais à améliorer la vitesse, la coordination et l’économie de course : courir vite en restant relâché.',
        'La récupération complète est essentielle : chaque répétition doit être courue avec une bonne technique. Daniels limite le total à environ 5 % du volume hebdomadaire.',
      ] },
      { h: 'Un exemple concret', p: [
        'Prenons un coureur qui vient de boucler un 10 km en 45 minutes environ. Son VDOT est d’à peu près 45. D’après les tables, il pourrait courir environ 21:50 sur 5 km, 1:40 sur semi-marathon et, s’il s’entraîne assez pour cette distance, autour de 3:28 sur marathon.',
        'Ses allures d’entraînement seraient alors d’environ 5:20 à 5:55 au kilomètre en facile, 4:56 à l’allure marathon, 4:38 au seuil, 4:16 en VMA et 3:54 en vitesse. Un écart d’une minute au kilomètre entre le footing et le seuil surprend souvent : c’est pourtant ce que montrent les tables, et c’est ce qui garde les jours faciles vraiment faciles.',
        'Ce même coureur qui ferait tous ses footings à 4:50 passerait son temps entre l’allure marathon et le seuil : exactement la « zone grise » dont parle Stephen Seiler.',
      ] },
      { h: 'Comment Tempo calcule le tien', p: [
        'Tempo part de tes meilleures performances : les temps que tu as indiqués au premier lancement, et les meilleurs efforts retrouvés dans tes séances de montre ou ton archive Strava. Une performance de plus de deux ans compte seulement à titre indicatif, parce que le niveau change avec le temps.',
        'Sans course récente, Tempo peut estimer ton niveau à partir de la relation entre ton allure et ton cardio pendant tes footings, avec la méthode de Swain : c’est une estimation, moins précise qu’une vraie course, et l’appli le dit.',
        'Le plan utilise ensuite ce VDOT pour fixer les allures de chaque séance. Si ton objectif vise un chrono plus ambitieux que ton niveau actuel, les séances spécifiques se rapprochent de l’allure visée, mais les footings restent calés sur ton niveau du moment.',
      ] },
      { h: 'Quand ton VDOT change', p: [
        'Ton VDOT n’est pas figé : il progresse avec l’entraînement. Daniels conseille de ne le relever qu’à partir d’une vraie course, ou après plusieurs semaines où les séances deviennent nettement plus faciles, plutôt que de courir systématiquement plus vite que prévu.',
        'La chaleur, le vent, les côtes et la fatigue modifient aussi l’allure réelle d’une séance. Dans ces cas, il vaut mieux suivre l’effort ressenti que le chiffre de la montre.',
      ] },
    ],
    toi: 'Ouvre Progrès › Allures et repère tes cinq allures. À ta prochaine séance, demande-toi laquelle elle vise : si tu ne sais pas répondre, l’allure n’est probablement pas la bonne.',
    src: ['Daniels J. 2014, Daniels’ Running Formula, 3e éd., Human Kinetics', 'Daniels J. & Gilbert J. 1979, Oxygen Power', 'Vickers A.J. & Vertosick E.A. 2016, BMC Sports Sci Med Rehabil 8:39'],
  },
  {
    c: 'science',
    t: 'L’affûtage : moins courir pour courir plus vite',
    intro: 'Dans les deux ou trois semaines qui précèdent une course importante, on réduit l’entraînement. C’est souvent la période la plus difficile mentalement : on a peur de perdre sa forme. Pourtant, bien mené, l’affûtage fait gagner quelques pour cent le jour J, autant que des mois de travail.',
    parts: [
      { h: 'Forme et fatigue n’ont pas le même rythme', p: [
        'Dans les années 1970, Eric Banister a proposé un modèle simple pour décrire l’entraînement : chaque séance produit à la fois de la « forme » et de la « fatigue ». La forme se construit lentement et disparaît lentement ; la fatigue monte vite et s’en va vite.',
        'Pendant une préparation, la fatigue masque une partie de la forme : on est fort, mais toujours un peu fatigué. L’affûtage joue sur la différence de rythme : en réduisant l’entraînement pendant quelques jours ou semaines, la fatigue s’efface bien plus vite que la forme. On arrive au départ avec presque toute sa forme, et beaucoup moins de fatigue. C’est exactement ce que mesure la case « Fraîcheur » de Tempo.',
      ] },
      { h: 'Ce que montrent les études', p: [
        'En 2007, Laurent Bosquet et ses collègues ont rassemblé les études sur l’affûtage dans une méta-analyse. La meilleure recette se dégageait assez nettement : réduire le volume d’environ 40 à 60 %, de façon progressive, pendant à peu près deux semaines, en gardant l’intensité des séances et presque le même nombre de sorties.',
        'Iñigo Mujika, qui a consacré une grande partie de sa carrière à ce sujet, résume les gains habituels à quelques pour cent de performance. Pour un marathon couru en 3 h 30, 3 % représentent plus de 6 minutes. Pour un 10 km en 45 minutes, plus d’une minute.',
        'Plus récemment, Smyth et Lawlor ont analysé les données d’entraînement de très nombreux marathoniens amateurs : ceux qui avaient réduit leur entraînement de façon nette et régulière pendant les trois dernières semaines couraient en moyenne plus vite que ceux dont l’affûtage était court ou peu marqué.',
      ] },
      { h: 'Garder l’intensité, réduire le volume', p: [
        'L’erreur la plus fréquente est de tout ralentir. Si on supprime toutes les séances rapides, le corps perd une partie de ses repères d’allure et l’on se sent « rouillé » le jour J. La bonne approche : garder des séances courtes à l’allure de course, et réduire surtout la longueur des footings et des sorties longues.',
        'Le nombre de sorties reste presque le même : la régularité garde les jambes habituées à courir. Une baisse trop brutale du nombre de séances peut donner une sensation de lourdeur.',
      ] },
      { h: 'Combien de temps ?', p: [
        'La durée dépend de la distance et de la charge de la préparation. Pour un 5 ou un 10 km, une petite semaine à dix jours suffit en général. Pour un semi, environ dix à quatorze jours. Pour un marathon, deux à trois semaines, parce que la fatigue accumulée par les sorties longues met plus de temps à disparaître.',
        'Ces durées sont des repères issus des études et de la pratique des entraîneurs, pas des règles absolues : un coureur très entraîné récupère plus vite qu’un débutant après une même séance.',
      ] },
      { h: 'Les pièges classiques', p: [
        'Le premier piège est la panique : on se sent bizarre, lourd, parfois même un peu malade, et l’on veut « vérifier » sa forme avec une grosse séance. C’est la meilleure façon de gâcher l’affûtage. Ces sensations sont fréquentes pendant cette période et ne disent rien de la forme réelle.',
        'Le deuxième piège est de profiter du temps libre pour faire autre chose de fatigant : un déménagement, une longue randonnée, une séance de musculation inhabituelle. Le troisième est d’essayer du nouveau : chaussures, gels, petit-déjeuner. Tout ce qui sera utilisé le jour de la course doit avoir été testé avant.',
        'Enfin, l’affûtage est un bon moment pour soigner le sommeil et, avant un semi ou un marathon, pour augmenter la part de glucides dans l’alimentation les deux ou trois derniers jours.',
      ] },
      { h: 'La semaine de la course', p: [
        'Les derniers jours, l’objectif n’est plus de progresser : aucune séance ne peut encore améliorer ta forme, mais une séance de trop peut la gâcher. On garde donc un peu de rythme, sans fatigue. Une séance courte à l’allure de course en début de semaine, quelques footings courts, et la veille un footing de vingt à trente minutes avec quelques accélérations, pour réveiller les jambes. C’est une pratique d’entraîneurs, pas une loi scientifique : certains coureurs préfèrent se reposer complètement la veille.',
        'Le jour J, l’échauffement dépend de la distance. Pour un 5 ou un 10 km, couru vite dès le départ, un échauffement de quinze à vingt minutes avec quelques accélérations est utile. Pour un marathon, couru à une allure plus modérée, quelques minutes de trot suffisent souvent : les premiers kilomètres servent d’échauffement, et il vaut mieux économiser son glycogène.',
      ] },
      { h: 'La tête aussi s’affûte', p: [
        'Moins courir libère du temps et de l’énergie, et beaucoup de coureurs se mettent à douter : « Ai-je assez travaillé ? Ne suis-je pas en train de perdre ma forme ? » Ce doute est banal. Le travail est fait depuis des semaines ; rien de ce qui se passe dans les derniers jours ne peut l’effacer, à part une blessure ou une fatigue inutile.',
        'Utilise ce temps pour préparer ce qui se contrôle : le trajet, le dossard, les affaires de course, le plan d’allure, ce que tu mangeras le matin. Plus la logistique est réglée, plus la tête est disponible pour la course.',
      ] },
      { h: 'Ce que fait ton plan', p: [
        'Dans Tempo, la dernière phase du plan, « Affûtage », réduit le volume de façon progressive et garde des séances à l’allure de course, plus courtes. La veille, un footing court avec quelques lignes droites remet les jambes en route sans fatiguer. Pour les courses de préparation, une version courte s’applique : séances raccourcies les jours d’avant, récupération facile après.',
      ] },
    ],
    toi: 'Si une course approche, fais confiance à la baisse de volume, même si tu te sens « trop bien » ou au contraire un peu lourd. La forme est là : l’affûtage sert à la laisser apparaître.',
    src: ['Bosquet L. et al. 2007, Med Sci Sports Exerc 39:1358-1365', 'Mujika I. & Padilla S. 2003, Med Sci Sports Exerc 35:1182-1187', 'Smyth B. & Lawlor A. 2021, Frontiers in Sports and Active Living', 'Banister E.W. et al. 1975, Aust J Sports Med 7:57-61'],
  },
  {
    c: 'corps',
    t: 'Le lactate n’est pas ton ennemi',
    intro: 'Pendant des décennies, on a accusé « l’acide lactique » de tous les maux : brûlures, crampes, courbatures du lendemain. La recherche a beaucoup corrigé cette image. Le lactate est un carburant, et apprendre à l’utiliser est l’un des grands effets de l’entraînement.',
    parts: [
      { h: 'Une vieille idée', p: [
        'Au début du XXe siècle, des chercheurs ont observé que des muscles de grenouille privés d’oxygène produisaient de l’acide lactique en se fatiguant. L’idée s’est installée : sans assez d’oxygène, le muscle fabrique un déchet acide qui l’empêche de travailler.',
        'Cette explication simple a dominé l’entraînement pendant des décennies. On parlait de « dette d’oxygène », de muscles « asphyxiés », et l’on pensait que le lactate était responsable des courbatures des jours suivants.',
      ] },
      { h: 'Ce qu’on sait aujourd’hui', p: [
        'Le physiologiste George Brooks a montré, à partir des années 1980, que le lactate est produit en permanence, même au repos et même avec beaucoup d’oxygène. Il n’est pas un déchet : c’est un intermédiaire du métabolisme du glucose, qui circule entre les organes. Brooks a appelé ce va-et-vient la « navette du lactate ».',
        'Le lactate produit par les fibres rapides peut être utilisé comme carburant par les fibres lentes voisines, par le cœur, qui l’apprécie particulièrement, ou être transformé en glucose par le foie. Pendant un effort, une bonne partie du lactate produit est ainsi réutilisée.',
      ] },
      { h: 'Alors, d’où vient la brûlure ?', p: [
        'La sensation de brûlure lors d’un effort intense est liée à l’accumulation d’ions hydrogène, qui rendent le muscle plus acide, et à d’autres changements chimiques dans la fibre. Robergs et ses collègues ont expliqué en 2004 que ces ions viennent surtout de l’utilisation de l’énergie par le muscle, et non du lactate lui-même.',
        'Le lactate et l’acidité augmentent en même temps lors d’un effort intense, d’où la confusion. Mais le lactate est plutôt un témoin de l’intensité, et même un allié : sa production aide à limiter l’acidification.',
      ] },
      { h: 'Et les courbatures ?', p: [
        'Le lactate revient à son niveau de repos en général en moins d’une heure après l’effort. Il ne peut donc pas expliquer les courbatures qui apparaissent un ou deux jours plus tard. Celles-ci viennent surtout de petites lésions des fibres musculaires, en particulier lors des efforts « excentriques », quand le muscle travaille en s’allongeant, comme dans les descentes.',
        'C’est pour cela qu’une course en descente laisse des courbatures beaucoup plus fortes qu’une séance de fractionné sur le plat, même si le fractionné produit bien plus de lactate.',
      ] },
      { h: 'Les seuils, vus autrement', p: [
        'Quand on augmente progressivement l’allure, le lactate dans le sang reste d’abord stable, puis commence à monter : c’est le premier seuil. Plus vite, il arrive un moment où le corps ne parvient plus à éliminer autant de lactate qu’il en produit, et la concentration grimpe sans s’arrêter : c’est le second seuil, proche de l’allure « seuil » de Tempo.',
        'On cite souvent des valeurs de 2 et 4 mmol/L pour ces seuils, mais Faude et ses collègues ont rappelé en 2009 que ce ne sont que des repères moyens : les valeurs réelles varient beaucoup d’une personne à l’autre. C’est pour cela que Tempo s’appuie sur tes allures et ton cardio plutôt que sur des chiffres de lactate.',
      ] },
      { h: 'Le cœur adore le lactate', p: [
        'Le cœur est un muscle qui ne s’arrête jamais, et il est très doué pour utiliser le lactate. Pendant un effort intense, quand le lactate monte dans le sang, une bonne part de l’énergie du cœur peut venir de lui. Le cerveau en utilise aussi.',
        'Le foie, de son côté, recycle une partie du lactate en glucose, qui repart vers les muscles : c’est le cycle de Cori, décrit dans les années 1920 par Carl et Gerty Cori, prix Nobel de médecine en 1947. Loin d’être un déchet, le lactate fait donc partie d’un circuit d’énergie qui relie les organes.',
      ] },
      { h: 'Pourquoi le mythe a la vie dure', p: [
        'L’expression « acide lactique » est restée dans le langage courant, parce qu’elle donne une image simple : un poison qui s’accumule. Elle reste même dans certains magazines et sur certaines montres. En réalité, à l’intérieur du corps, il s’agit surtout de lactate, et ce n’est pas lui qui rend le muscle acide.',
        'La recherche a mis du temps à changer d’avis, et les mesures de lactate restent très utiles : elles indiquent bien l’intensité d’un effort. Le lactate est un excellent indicateur, simplement pas le coupable qu’on imaginait.',
      ] },
      { h: 'Faut-il mesurer son lactate ?', p: [
        'Certains coureurs utilisent des analyseurs portables, avec une goutte de sang au bout du doigt, pour régler précisément leurs séances au seuil. C’est une pratique courante chez des coureurs de très haut niveau, en Norvège notamment.',
        'Pour la grande majorité des coureurs, ce n’est pas nécessaire. Les allures de ton niveau, le cardio et le test de la parole donnent des repères suffisants. Les erreurs de mesure sont aussi fréquentes : une goutte de sueur sur le doigt suffit à fausser le résultat.',
      ] },
      { h: 'Ce que l’entraînement change', p: [
        'L’entraînement en endurance augmente le nombre de mitochondries et de transporteurs qui font passer le lactate d’une fibre à l’autre. Le muscle devient meilleur pour l’utiliser comme carburant, et le second seuil se décale vers des allures plus rapides.',
        'Concrètement, une allure qui faisait grimper le lactate il y a quelques mois devient tenable plus longtemps. C’est l’un des effets des footings, et plus directement des séances au seuil : tempo continu, cruise intervals, changements d’allure.',
      ] },
    ],
    toi: 'La prochaine fois que tes jambes brûlent pendant une séance au seuil, rappelle-toi que ton corps est en train d’apprendre à utiliser un carburant, pas de s’empoisonner. Et si tu as des courbatures après une descente, ce n’est pas le lactate : ce sont des fibres qui se réparent.',
    src: ['Brooks G.A. 2018, Cell Metab 27:757-785', 'Robergs R.A., Ghiasvand F. & Parker D. 2004, Am J Physiol Regul Integr Comp Physiol 287:R502-R516', 'Faude O., Kindermann W. & Meyer T. 2009, Sports Med 39:469-490'],
  },
  {
    c: 'science',
    t: 'La sortie longue : le pilier de l’endurance',
    intro: 'Presque tous les plans d’entraînement, du 5 km au marathon, ont une sortie plus longue que les autres chaque semaine. Elle fait peur à certains, ennuie d’autres, mais c’est souvent la séance qui transforme le plus un coureur. Voici ce qu’elle fait, combien de temps elle doit durer, et comment la courir.',
    parts: [
      { h: 'Ce que la durée apporte', p: [
        'Courir longtemps à allure facile prolonge le signal d’endurance bien au-delà d’un footing ordinaire. Après une heure environ, les réserves de glycogène des muscles baissent nettement : le corps est poussé à utiliser davantage les graisses et à fabriquer plus de mitochondries, les petites centrales qui produisent l’énergie avec l’oxygène.',
        'Le cœur, lui, travaille longtemps à un niveau modéré, ce qui entretient ses adaptations : un volume d’éjection plus grand, un cœur plus efficace. Les muscles, les tendons et les os encaissent des milliers d’impacts supplémentaires, ce qui les prépare à la fatigue de la course.',
        'La sortie longue entraîne aussi la tête. Courir une heure et demie ou deux heures apprend à gérer l’ennui, la fatigue qui monte, l’envie d’accélérer ou d’arrêter. Ces sensations, on les retrouve en course.',
      ] },
      { h: 'Combien de temps ?', p: [
        'Jack Daniels conseille de limiter la sortie longue à la plus petite de deux valeurs : environ 25 à 30 % du volume de la semaine, et environ deux heures et demie. Au-delà, le bénéfice supplémentaire devient faible alors que la fatigue et le risque de blessure augmentent nettement.',
        'Pour un coureur qui fait 40 km par semaine, cela donne une sortie longue d’une dizaine de kilomètres. Pour un marathonien à 80 km par semaine, environ 20 à 24 km, souvent un peu plus dans les dernières semaines de préparation. La limite de temps protège surtout les coureurs plus lents : courir 35 km en quatre heures n’a pas le même coût que les courir en deux heures et demie.',
        'Dans Tempo, la sortie longue augmente au plus de 10 % par rapport à la plus longue des quatre dernières semaines. C’est une règle prudente tirée des données de Frandsen et ses collègues, qui ont observé que les blessures étaient plus fréquentes quand une sortie dépassait nettement la plus longue des semaines précédentes.',
      ] },
      { h: 'À quelle allure ?', p: [
        'La plus grande partie de la sortie longue se court à l’allure facile, celle où l’on peut parler. Ce n’est pas une course : courir trop vite la transforme en séance épuisante, dont il faut ensuite plusieurs jours pour récupérer, et l’on perd la séance de qualité suivante.',
        'Il est normal que le cardio monte un peu sur la fin, à allure égale : c’est la dérive cardiaque, liée à la chaleur, à la déshydratation et à la fatigue. Tempo la mesure dans la case « Jambes » : plus elle est faible sur tes sorties longues, plus ton endurance est solide.',
        'Pour les marathoniens, on ajoute parfois des blocs à l’allure marathon dans la seconde moitié de la sortie longue, comme le propose Pete Pfitzinger dans ses plans. C’est une séance plus dure, qui apprend à tenir l’allure de course avec de la fatigue dans les jambes. Elle se fait seulement quand la base d’endurance est solide, et pas chaque semaine.',
      ] },
      { h: 'Manger et boire pendant', p: [
        'Pour une sortie de moins d’une heure et quart environ, il n’est généralement pas nécessaire de manger : les réserves suffisent. Au-delà, apporter des glucides devient utile, et indispensable pour préparer un marathon. Les recommandations courantes parlent de 30 à 60 g de glucides par heure, et jusqu’à 90 g pour les efforts les plus longs, avec un mélange de glucose et de fructose.',
        'La sortie longue est le moment idéal pour tester ce que tu prendras en course : la boisson, les gels, la façon de les porter, l’heure du petit-déjeuner. L’intestin s’entraîne comme les muscles : il tolère mieux les glucides à l’effort quand on l’y habitue. Pour boire, suis surtout ta soif, sans te forcer.',
      ] },
      { h: 'Où et quand la courir', p: [
        'Beaucoup de coureurs la placent le week-end, quand ils ont plus de temps. Un parcours plat ou vallonné selon ton objectif, si possible avec un point d’eau ou un passage près de chez toi, rend la séance plus simple à gérer.',
        'La veille, une journée facile ou de repos aide à l’aborder frais. Le lendemain, un footing de récupération ou un jour de repos laisse le temps d’absorber le travail. C’est pour cela que, dans ton plan, la sortie longue n’est jamais collée à une séance de fractionné.',
      ] },
      { h: 'Même pour un 5 ou un 10 km', p: [
        'On associe souvent la sortie longue au marathon. Elle compte pourtant aussi pour les distances courtes : un 5 km se court en grande partie grâce au système aérobie, qui fournit l’essentiel de l’énergie au-delà de quelques minutes d’effort. Plus ce moteur est grand, plus l’allure tenue est rapide.',
        'Pour un coureur qui prépare un 10 km, une sortie longue de 75 à 90 minutes à allure facile est une base solide. Elle n’a pas besoin d’être aussi longue que celle d’un marathonien, mais elle reste la séance qui construit le fond. Les grands coureurs de 5 000 et de 10 000 m font, eux aussi, une sortie longue chaque semaine.',
      ] },
      { h: 'Les erreurs fréquentes', p: [
        'La première est de vouloir rallonger trop vite. Passer de 12 à 20 km d’une semaine à l’autre est un risque inutile : mieux vaut gagner un à deux kilomètres par semaine, avec une semaine plus courte régulièrement.',
        'La deuxième est de courir trop vite, surtout en groupe. La troisième est de partir sans manger ni boire sur une longue sortie et de finir complètement vidé : la séance devient pénible, et la récupération beaucoup plus longue.',
        'Enfin, une sortie longue manquée n’a pas besoin d’être rattrapée le lendemain. Mieux vaut la décaler ou la raccourcir que de l’entasser sur une semaine déjà chargée. C’est une règle de terrain partagée par la plupart des entraîneurs.',
      ] },
    ],
    toi: 'Cette semaine, cours ta sortie longue à l’allure où tu peux parler, du début à la fin. Note comment tu te sens dans la dernière demi-heure : c’est là que se voit ton endurance, et c’est elle qui progressera le plus.',
    src: ['Daniels J. 2014, Daniels’ Running Formula, 3e éd., Human Kinetics', 'Pfitzinger P. & Douglas S. 2019, Advanced Marathoning, 3e éd., Human Kinetics', 'Frandsen J.S.B. et al. 2025, Br J Sports Med', 'Jeukendrup A. 2014, Sports Med 44 (suppl. 1):S25-S33', 'Holloszy J.O. 1967, J Biol Chem 242:2278-2282'],
  },
  {
    c: 'corps',
    t: 'Le renforcement : la séance que les coureurs sautent',
    intro: 'Beaucoup de coureurs pensent que, pour courir mieux, il suffit de courir plus. Pourtant, quelques séances de renforcement bien choisies chaque semaine réduisent nettement le risque de blessure et rendent la foulée plus économique. Voici pourquoi, et comment s’y prendre sans y passer des heures.',
    parts: [
      { h: 'Moins de blessures : ce que disent les chiffres', p: [
        'En 2014, Jeppe Lauersen et ses collègues ont rassemblé 25 essais contrôlés, avec plus de 26 000 participants, sur la prévention des blessures sportives. Le renforcement musculaire divisait le risque de blessure de surcharge par environ trois. Les exercices d’équilibre le réduisaient presque de moitié. Les étirements, eux, n’avaient pas d’effet mesurable.',
        'Ces études ne portent pas seulement sur des coureurs, mais le message est cohérent avec ce qu’on observe en course à pied : les blessures les plus fréquentes, au genou, au tendon d’Achille, au mollet, à la hanche, touchent des structures qui doivent encaisser des charges répétées. Plus elles sont fortes, mieux elles les supportent.',
      ] },
      { h: 'Une foulée plus économique', p: [
        'L’économie de course, c’est la quantité d’oxygène dont tu as besoin pour courir à une allure donnée. Deux coureurs avec la même VO2 max peuvent avoir des économies très différentes : le plus économique ira plus vite pour le même effort.',
        'Plusieurs revues, dont celle de Rønnestad et Mujika en 2014 et celle de Blagrove et ses collègues en 2018, montrent que le renforcement lourd et la pliométrie améliorent l’économie de course de quelques pour cent chez les coureurs de fond. Le mécanisme principal semble être nerveux et tendineux : le muscle apprend à recruter ses fibres plus efficacement, et les tendons deviennent plus raides, donc de meilleurs ressorts qui rendent plus d’énergie à chaque appui.',
      ] },
      { h: 'Lourd plutôt que léger', p: [
        'C’est la partie la plus contre-intuitive. Pour un coureur, faire des séries de 20 ou 30 répétitions avec une charge légère ressemble à de l’endurance… et apporte peu. Les études qui améliorent l’économie de course utilisent plutôt des charges lourdes, avec peu de répétitions, typiquement 3 à 6 par série, en cherchant à pousser vite.',
        'Ce travail ne fait pas « gonfler » les muscles, surtout quand il est associé à beaucoup de course : le corps n’a ni le temps ni l’énergie pour prendre beaucoup de masse. Il rend les muscles plus forts sans les rendre plus lourds.',
        'Évidemment, on n’arrive pas à des charges lourdes du jour au lendemain. Il faut d’abord apprendre les mouvements, puis augmenter progressivement. Un coach ou un professionnel peut aider à démarrer, surtout pour le squat ou le soulevé de terre.',
      ] },
      { h: 'Les exercices qui comptent', p: [
        'Pour un coureur, quelques familles d’exercices couvrent l’essentiel. Les mollets d’abord : ils encaissent une part énorme de la charge à chaque foulée. Les montées sur la pointe des pieds, jambes tendues puis genoux fléchis, idéalement sur une marche et avec une charge, protègent le tendon d’Achille et le mollet.',
        'Ensuite les cuisses et les fessiers : squats, fentes, montées sur un banc, soulevés de terre. Ils stabilisent le genou et la hanche. Enfin le tronc et les hanches : gainage, pont, exercices sur une jambe. Courir, c’est une succession de sauts sur une jambe : tout exercice qui demande de rester stable sur une seule jambe est utile.',
        'La pliométrie, ce sont les sauts : sauts sur place, bonds, sauts à la corde. Elle apprend aux tendons à fonctionner comme des ressorts. Elle se dose avec prudence, en commençant par de petits volumes, car elle sollicite beaucoup les tendons.',
      ] },
      { h: 'Combien et quand', p: [
        'Deux séances par semaine suffisent pour progresser, et une seule permet de maintenir les acquis pendant les périodes chargées. Trente minutes peuvent suffire si les exercices sont bien choisis.',
        'Le meilleur moment est souvent le même jour qu’une séance dure, après celle-ci, ou le lendemain d’une séance facile, pour garder de vrais jours de récupération. Faire du renforcement lourd la veille d’un fractionné ou d’une sortie longue n’est pas une bonne idée : les jambes seront moins fraîches. C’est une organisation de terrain, à adapter à ton emploi du temps.',
        'Pendant l’affûtage, on réduit le volume de renforcement comme celui de la course, en gardant quelques séries pour ne pas perdre les acquis.',
      ] },
      { h: 'Et les étirements ?', p: [
        'Les étirements avant de courir ne protègent pas des blessures, selon les études rassemblées par Lauersen. Les étirements statiques longs, juste avant un effort rapide, peuvent même réduire légèrement la force pendant un moment. Avant une séance, un échauffement actif, avec des éducatifs comme les montées de genoux et les talons-fesses, prépare mieux le corps.',
        'Les étirements gardent leur intérêt pour la mobilité et pour le confort : si tu aimes t’étirer après une séance ou le soir, continue, mais ne compte pas sur eux pour éviter les blessures.',
      ] },
      { h: 'Une semaine type', p: [
        'Pour un coureur qui court quatre fois par semaine, une organisation simple consiste à placer une séance de renforcement après la séance de fractionné, et une autre après un footing facile, en laissant au moins un jour entre les deux. Chaque séance dure trente à quarante minutes : un échauffement, trois ou quatre exercices principaux, puis un peu de gainage.',
        'Les premières semaines, on choisit des charges qui permettent de faire les répétitions sans difficulté, pour apprendre les mouvements. On augmente ensuite par petites étapes, en gardant une technique propre. Des courbatures légères au début sont normales ; elles diminuent vite quand le corps s’habitue.',
      ] },
      { h: 'Ce que fait l’onglet Muscu', p: [
        'L’onglet Muscu de Tempo suit ces principes : peu d’exercices, centrés sur les mollets, les jambes, les hanches et le tronc, avec une progression semaine après semaine. Les séances de renforcement sont placées dans ton plan pour ne pas tomber la veille des séances clés.',
      ] },
    ],
    toi: 'Commence simple : deux fois par semaine, trois séries de montées sur la pointe des pieds sur une marche, trois séries de fentes et une minute de gainage. Dans un mois, ajoute de la charge. Tes tendons te remercieront dans un an.',
    src: ['Lauersen J.B., Bertelsen D.M. & Andersen L.B. 2014, Br J Sports Med 48:871-877', 'Rønnestad B.R. & Mujika I. 2014, Scand J Med Sci Sports 24:603-612', 'Blagrove R.C., Howatson G. & Hayes P.R. 2018, Sports Med 48:1117-1149'],
  },
  {
    c: 'corps',
    t: 'Dormir pour courir',
    intro: 'On parle beaucoup de plans, d’allures et de chaussures. On parle moins du sommeil, alors que c’est pendant la nuit que le corps transforme l’entraînement en progrès. Un coureur qui dort mal récupère moins bien, se blesse plus souvent et perçoit l’effort comme plus dur.',
    parts: [
      { h: 'Ce qui se passe pendant la nuit', p: [
        'Le sommeil n’est pas un simple arrêt. Il se compose de cycles d’environ 90 minutes, qui alternent sommeil léger, sommeil profond et sommeil paradoxal, celui des rêves. Le sommeil profond est surtout présent en début de nuit ; c’est là que l’hormone de croissance est principalement libérée, une hormone qui participe à la réparation des tissus.',
        'Le sommeil paradoxal, plus présent en fin de nuit, joue un rôle dans la mémoire et l’apprentissage, y compris celui des gestes. Une nuit raccourcie coupe surtout cette fin de nuit.',
        'Pendant le sommeil, le corps refait aussi ses réserves, régule l’appétit et les hormones du stress. Une nuit courte laisse le lendemain un organisme qui n’a pas fini ce travail.',
      ] },
      { h: 'L’étude des basketteurs de Stanford', p: [
        'En 2011, Cheri Mah et ses collègues ont demandé à des joueurs de basket de l’université de Stanford de passer environ 10 heures au lit chaque nuit pendant plusieurs semaines. Leur sprint s’est amélioré d’environ 0,7 seconde sur une course aller-retour, leurs lancers francs et leurs tirs à trois points d’environ 9 %, et ils se sentaient mieux physiquement et mentalement.',
        'L’étude portait sur onze joueurs, sans groupe témoin : il faut donc rester prudent. Mais elle illustre une idée importante : beaucoup de sportifs vivent avec une petite dette de sommeil sans s’en rendre compte, et la combler améliore la performance.',
      ] },
      { h: 'Moins de sommeil, plus de blessures', p: [
        'Chez de jeunes sportifs, Milewski et ses collègues ont observé en 2014 que ceux qui dormaient moins de 8 heures par nuit avaient environ 1,7 fois plus de risques de se blesser que ceux qui dormaient davantage. Une association n’est pas une preuve de cause, mais le mécanisme est plausible : fatigue, attention plus faible, récupération incomplète.',
        'Le manque de sommeil augmente aussi la perception de l’effort. Une même allure paraît plus dure après une mauvaise nuit, et l’on court souvent moins longtemps ou moins vite. La revue de Fullagar et ses collègues, en 2015, résume ces effets : ils sont surtout marqués sur les efforts longs et sur les tâches qui demandent de la concentration.',
      ] },
      { h: 'La nuit avant la course', p: [
        'Beaucoup de coureurs dorment mal la veille d’une course importante, à cause du stress ou d’un départ très matinal. Ce n’est pas une catastrophe : une seule mauvaise nuit a en général peu d’effet sur la performance, notamment parce que l’excitation de la course compense une partie de la fatigue.',
        'Ce qui compte davantage, ce sont les nuits de la semaine qui précède. C’est une règle souvent donnée par les entraîneurs : soigner le sommeil pendant l’affûtage, pour arriver avec du sommeil « en réserve », plutôt que de s’inquiéter de la dernière nuit.',
      ] },
      { h: 'Les gestes qui aident', p: [
        'Les recommandations classiques sont simples, même si elles ne sont pas toujours faciles à suivre : se coucher et se lever à des heures régulières, garder la chambre fraîche, sombre et calme, limiter les écrans juste avant de dormir.',
        'La caféine reste active plusieurs heures : en prendre en fin d’après-midi peut gêner l’endormissement chez certaines personnes. L’alcool aide parfois à s’endormir, mais il fragmente la seconde partie de la nuit.',
        'Les séances très intenses en fin de soirée peuvent retarder l’endormissement chez certains coureurs, pas chez tous. Si c’est ton cas, place les séances dures plus tôt quand c’est possible. Une courte sieste de vingt à trente minutes en début d’après-midi peut aussi aider à compenser une nuit courte, sans empêcher de dormir le soir.',
      ] },
      { h: 'Combien d’heures ?', p: [
        'Pour les adultes, les sociétés savantes américaines du sommeil recommandent au moins 7 heures par nuit, de façon régulière. Les besoins varient d’une personne à l’autre, et les sportifs qui s’entraînent beaucoup ont souvent besoin d’un peu plus, parce que leur corps a davantage à réparer.',
        'Un bon repère pratique : si tu te réveilles sans réveil le week-end beaucoup plus tard qu’en semaine, ou si tu t’endors dès que tu t’assois, ta dette de sommeil est probablement réelle. Les périodes de gros volume d’entraînement sont celles où il vaut le plus la peine de protéger ses nuits.',
      ] },
      { h: 'Sommeil et appétit', p: [
        'Le manque de sommeil modifie aussi les hormones qui règlent la faim : après des nuits courtes, beaucoup de personnes ont plus envie d’aliments sucrés et gras. Pour un coureur qui surveille son poids de forme, mieux dormir est souvent plus efficace que manger moins.',
      ] },
      { h: 'Ce que mesure ta montre', p: [
        'Les montres estiment la durée et les phases du sommeil à partir des mouvements et du cardio. La durée totale est assez fiable ; la répartition entre phases l’est beaucoup moins, et il ne faut pas s’inquiéter d’une nuit « avec peu de sommeil profond » selon la montre.',
        'Le pouls au repos, mesuré pendant la nuit, est un repère plus utile : quand il monte de plusieurs battements au-dessus de ton habitude, c’est souvent un signe de fatigue, de stress ou de maladie qui arrive. C’est ce que suit la case « Cœur au repos » de Tempo.',
      ] },
    ],
    toi: 'Pendant une semaine, essaie d’ajouter 30 minutes de sommeil par nuit, en te couchant plus tôt. Observe tes footings : beaucoup de coureurs remarquent que la même allure paraît plus facile.',
    src: ['Watson N.F. et al. 2015, Sleep 38:843-844 (recommandation AASM / SRS)', 'Mah C.D. et al. 2011, Sleep 34:943-950', 'Milewski M.D. et al. 2014, J Pediatr Orthop 34:129-133', 'Fullagar H.H.K. et al. 2015, Sports Med 45:161-186'],
  },
  {
    c: 'science',
    t: 'Courir quand il fait chaud',
    intro: 'Par temps chaud, tout devient plus dur : le cardio monte, l’allure baisse, la soif arrive vite. Ce n’est pas un manque de volonté, c’est de la physiologie. Comprendre ce qui se passe permet de courir en sécurité, de s’adapter en quelques jours et de ne pas gâcher une course d’été.',
    parts: [
      { h: 'Le corps, une machine qui chauffe', p: [
        'Quand on court, une grande partie de l’énergie produite par les muscles devient de la chaleur. Pour éviter que la température interne ne monte trop, le corps doit l’évacuer, surtout par la transpiration : la sueur qui s’évapore sur la peau emporte de la chaleur.',
        'Pour refroidir la peau, le corps envoie plus de sang vers la surface. Ce sang n’est plus disponible pour les muscles, et le cœur doit battre plus vite pour fournir les deux. C’est pourquoi le cardio monte nettement à allure égale quand il fait chaud.',
        'Quand l’air est humide, la sueur s’évapore mal et refroidit moins : la sensation de chaleur et la fatigue augmentent encore. C’est pour cela qu’une température de 25 °C peut être bien plus dure par temps lourd que par temps sec.',
      ] },
      { h: 'Ce que montrent les marathons', p: [
        'Matthew Ely et ses collègues ont analysé en 2007 les résultats de plusieurs grands marathons sur de nombreuses années, en les comparant à la météo du jour. Les performances étaient les meilleures par temps frais, autour de 10 °C, et se dégradaient progressivement quand la chaleur augmentait.',
        'Le ralentissement touchait tout le monde, mais davantage les coureurs plus lents, qui restent plus longtemps exposés à la chaleur et au soleil. Par une journée chaude, quelques pour cent de temps en plus sont tout à fait normaux, même pour un coureur bien préparé.',
      ] },
      { h: 'S’acclimater en une à deux semaines', p: [
        'Bonne nouvelle : le corps s’adapte vite à la chaleur. En s’entraînant régulièrement par temps chaud, pendant environ une à deux semaines, on transpire plus tôt et plus abondamment, le volume de sang augmente, le cardio monte moins et la sensation de chaleur diminue. Périard et ses collègues ont résumé ces adaptations en 2015.',
        'La plupart des changements apparaissent dans la première semaine, puis se complètent la seconde. Ils disparaissent aussi en quelques semaines quand on ne s’expose plus à la chaleur.',
        'Si tu prépares une course dans un pays chaud, arriver quelques jours avant aide, et s’entraîner aux heures chaudes chez soi, à faible intensité, peut préparer une partie de ces adaptations. Ces séances se font prudemment, en buvant et sans chercher l’allure.',
      ] },
      { h: 'Boire, sans excès', p: [
        'La transpiration peut atteindre plus d’un litre par heure chez certains coureurs par temps chaud. Perdre beaucoup d’eau augmente encore le cardio et la température. Il faut donc boire, mais sans excès : boire beaucoup plus que ce qu’on transpire peut provoquer une hyponatrémie, une baisse dangereuse du sodium dans le sang, surtout sur les efforts longs.',
        'Le repère le plus simple est la soif. Sur les sorties de plus d’une heure par temps chaud, une boisson contenant un peu de sel et de glucides est utile. Se peser avant et après une sortie donne une idée de sa transpiration : un kilo perdu correspond à peu près à un litre de sueur.',
      ] },
      { h: 'Ajuster l’allure', p: [
        'Par temps chaud, l’allure de la montre n’est plus le bon repère : le cardio et la sensation d’effort le sont davantage. Garder l’allure prévue revient en réalité à courir plus dur que prévu. Une séance de seuil par 30 °C se court plus lentement qu’en hiver, et c’est normal.',
        'Le jour d’une course chaude, partir plus lentement que prévu est la meilleure stratégie. Les coureurs qui partent sur leur allure habituelle finissent souvent par ralentir fortement, alors que ceux qui partent prudemment terminent mieux.',
      ] },
      { h: 'Se refroidir avant et pendant', p: [
        'Refroidir le corps avant l’effort, par exemple avec une boisson très froide ou une glace pilée, un gilet réfrigérant ou une douche fraîche, retarde le moment où la température interne devient gênante. Se refroidir pendant l’effort, en se mouillant la tête, la nuque et les avant-bras, ou en buvant froid, aide aussi. Bongers et ses collègues ont montré en 2015, en rassemblant de nombreuses études, que ces deux stratégies améliorent la performance par temps chaud.',
        'Ces gestes sont simples à mettre en place en course : prendre une éponge ou un gobelet d’eau à chaque ravitaillement pour s’asperger, porter une casquette qu’on mouille, garder une boisson fraîche. Ils ne remplacent pas un départ prudent, mais ils le complètent.',
      ] },
      { h: 'Et quand il fait froid ?', p: [
        'Le froid limite beaucoup moins la performance que la chaleur : c’est même par temps frais que se courent les meilleurs temps. Le corps produit assez de chaleur en courant pour rester au chaud, à condition d’être bien habillé.',
        'La règle de terrain la plus répandue : s’habiller comme s’il faisait une dizaine de degrés de plus que la température réelle, avec des couches fines plutôt qu’un gros vêtement, et protéger les extrémités avec des gants et un bonnet. L’échauffement mérite d’être un peu plus long, car les muscles froids sont moins souples. Par grand froid sec, l’air froid peut irriter les bronches de certains coureurs : un tour de cou devant la bouche réchauffe l’air respiré.',
      ] },
      { h: 'Les signes qui doivent faire arrêter', p: [
        'Le coup de chaleur à l’effort est une urgence médicale rare mais grave. Des signes doivent faire arrêter immédiatement : confusion, propos incohérents, démarche titubante, maux de tête intenses, nausées, frissons ou chair de poule malgré la chaleur, arrêt de la transpiration. Dans ce cas, il faut s’arrêter, se mettre à l’ombre, se refroidir avec de l’eau et appeler les secours si les signes persistent.',
        'Pour limiter le risque : courir tôt le matin ou en soirée, choisir l’ombre, porter des vêtements légers et clairs, une casquette, et ne pas hésiter à raccourcir la séance.',
      ] },
    ],
    toi: 'Par temps chaud, oublie l’allure et cours au cardio ou à la sensation. Et si une course d’été approche, entraîne-toi une à deux semaines aux heures chaudes, doucement : ton corps fera le reste.',
    src: ['Ely M.R. et al. 2007, Med Sci Sports Exerc 39:487-493', 'Périard J.D., Racinais S. & Sawka M.N. 2015, Scand J Med Sci Sports 25 (suppl. 1):20-38', 'Bongers C.C. et al. 2015, Br J Sports Med 49:377-384', 'Almond C.S.D. et al. 2005, N Engl J Med 352:1550-1556'],
  },
];
