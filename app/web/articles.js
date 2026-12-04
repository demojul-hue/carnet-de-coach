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
        'Dans Tempo, la dernière phase du plan, « Affûtage », réduit le volume de façon progressive et garde des séances à l’allure de course, plus courtes. La veille, un footing court avec quelques lignes droites remet les jambes en route sans fatiguer. Pour les courses de préparation, une version courte s’applique : séances allégées les jours d’avant, récupération facile après.',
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
];
