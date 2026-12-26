/* « Dans ton corps » : ce que chaque type de séance déclenche, de la cellule au cœur. Partagé par le Plan et la Muscu.
   Chaque bloc : le signal (pendant la séance), la réponse (heures à jours), l'adaptation (semaines), pourquoi cette dose,
   et ce qu'on ne sait pas encore. Les mécanismes sont ceux de la littérature ; les chiffres sont des ordres de grandeur. */
window.TempoBody = (() => {
  const S = {
    holloszy: 'Holloszy & Coyle 1984, J Appl Physiol 56:831-838',
    egan: 'Egan & Zierath 2013, Cell Metab 17:162-184',
    andersen: 'Andersen & Henriksson 1977, J Physiol 270:677-690',
    convertino: 'Convertino 1991, Med Sci Sports Exerc 23:1338-1348',
    brooks: 'Brooks 2018, Cell Metab 27:757-785 (navette du lactate)',
    bassett: 'Bassett & Howley 2000, Med Sci Sports Exerc 32:70-84',
    macinnis: 'MacInnis & Gibala 2017, J Physiol 595:2915-2930',
    paavolainen: 'Paavolainen et al. 1999, J Appl Physiol 86:1527-1533',
    barnes13: 'Barnes et al. 2013, Int J Sports Physiol Perform 8:639-647 (côtes)',
    bartlett: 'Bartlett, Hawley & Morton 2015, Eur J Sport Sci 15:3-12',
    macdougall: 'MacDougall et al. 1995, Can J Appl Physiol 20:480-486',
    burke: 'Burke et al. 2011, J Sports Sci 29:S17-S27',
    sale: 'Sale 1988, Med Sci Sports Exerc 20:S135-S145',
    bohm: 'Bohm, Mersmann & Arampatzis 2015, Sports Med Open 1:7 (tendons)',
    hickson: 'Hickson 1980, Eur J Appl Physiol 45:255-263',
    ronnestad: 'Rønnestad & Mujika 2014, Scand J Med Sci Sports 24:603-612',
    seiler: 'Seiler 2010, Int J Sports Physiol Perform 5:276-291',
    meeusen: 'Meeusen et al. 2013, Med Sci Sports Exerc 45:186-205'
  };
  const B = {
    ef: { t: 'Endurance fondamentale', s: ['holloszy', 'egan', 'andersen', 'convertino', 'seiler'], steps: [
      ['Le signal', 'Pendant une heure, tes fibres lentes (type I) se contractent des milliers de fois. Le calcium libéré à chaque contraction et la baisse de l’énergie disponible (le rapport AMP/ATP monte) activent deux capteurs : la CaMK et l’AMPK. Tous deux allument PGC-1α, le « chef d’orchestre » de la fabrication des mitochondries.'],
      ['La réponse', 'Dans les heures qui suivent, les gènes des mitochondries s’expriment davantage. Les protéines de la chaîne respiratoire et les enzymes qui brûlent les graisses sont fabriquées pendant la récupération, pas pendant la course.'],
      ['L’adaptation', 'En quelques semaines, les mitochondries deviennent plus nombreuses et plus grosses : chez l’humain, leurs enzymes peuvent presque doubler avec l’entraînement. De nouveaux capillaires poussent autour de chaque fibre, l’oxygène a moins de chemin à faire. Le volume de plasma augmente en quelques jours, puis le ventricule gauche se remplit davantage : plus de sang éjecté à chaque battement, et un cœur plus lent au repos.'],
      ['Pourquoi si lentement', 'Sous le premier seuil, le stress hormonal et la fatigue restent bas : tu peux répéter ce signal 4 à 5 fois par semaine sans t’user. Courir plus vite ne fabrique pas beaucoup plus de mitochondries mais coûte beaucoup plus de récupération. C’est pour ça que les meilleurs coureurs passent environ 80 % de leur temps ici.'],
      ['Ce qu’on ne sait pas', 'La part exacte du volume et de l’intensité dans le signal mitochondrial reste débattue. Les deux comptent ; le volume facile est simplement la façon la moins coûteuse d’accumuler du signal.']] },
    rec: { t: 'Footing de récupération', s: ['macdougall', 'burke', 'meeusen'], steps: [
      ['Ce qui se passe', 'La séance d’hier a laissé des micro-lésions dans les fibres et vidé une partie du glycogène. Le corps les répare maintenant : la synthèse des protéines musculaires reste élevée 24 à 36 h après un effort, et le glycogène se reconstitue en 24 h si tu manges assez de glucides.'],
      ['Ce que fait ce footing', 'Il ajoute un peu de volume d’endurance (le même signal que l’endurance fondamentale) sans ajouter de stress : le cœur reste bas, la commande nerveuse reste légère.'],
      ['Honnêtement', 'L’idée qu’un footing « nettoie » les jambes plus vite que le repos est peu démontrée : le lactate disparaît de toute façon en une heure. Sa vraie valeur est le volume facile gagné sans fatigue. Si tu es vraiment fatigué, le repos complet fait aussi bien.']] },
    seuil: { t: 'Seuil', s: ['brooks', 'holloszy', 'egan'], steps: [
      ['Le signal', 'Au seuil, tes muscles produisent du lactate presque aussi vite qu’ils peuvent l’éliminer. Le lactate n’est pas un déchet : c’est un carburant. Il sort des fibres rapides par des transporteurs (MCT4), passe dans le sang et entre dans les fibres lentes et le cœur (par MCT1), qui le brûlent dans leurs mitochondries. C’est la « navette du lactate ».'],
      ['La réponse', 'Tenir 20 à 40 minutes à ce point d’équilibre stresse justement cette navette : plus de transporteurs, plus de mitochondries dans les fibres intermédiaires, plus d’enzymes qui transforment le lactate en énergie.'],
      ['L’adaptation', 'Ton seuil recule : la même allure produit moins de lactate et en élimine plus. Tu peux tenir plus vite avant que l’acidité et le phosphate ne s’accumulent et ne freinent la contraction. C’est l’allure qui se rapproche le plus de ce que tu tiens sur semi et marathon.'],
      ['Pourquoi en blocs', 'Couper en blocs avec une courte récupération (environ 1 min pour 5 min) permet d’accumuler plus de temps au seuil qu’en continu, sans basculer au-dessus. Au-dessus, la fatigue monte vite et la récupération coûte deux jours au lieu d’un.']] },
    vma: { t: 'VMA, VO2 max', s: ['bassett', 'macinnis', 'convertino'], steps: [
      ['Le signal', 'À 95–100 % de ta VMA, ton cœur bat près de son maximum et tes muscles consomment presque tout l’oxygène qu’on leur apporte. Le facteur limitant n’est plus le muscle mais le transport : le cœur, le volume de sang, l’hémoglobine.'],
      ['La réponse', 'Chaque répétition maintient le cœur à son volume d’éjection maximal pendant plusieurs minutes. Ce stress mécanique et l’augmentation du volume de plasma déclenchent le remodelage du cœur et des vaisseaux.'],
      ['L’adaptation', 'Le ventricule gauche se dilate et se remplit mieux : plus de sang par battement, donc plus d’oxygène par minute. Ta VO2 max monte, et avec elle le plafond de toutes tes allures. Côté muscle, l’intensité élevée active fortement l’AMPK et PGC-1α : les intervalles fabriquent aussi des mitochondries, en moins de temps.'],
      ['Pourquoi ces durées', 'Le stimulus, c’est le temps passé près de la VO2 max. Il faut 1 à 2 minutes pour l’atteindre : des répétitions de 3 à 5 minutes, ou des 1000 m, en accumulent le plus. La récupération plus courte que l’effort garde le cœur haut entre les répétitions.'],
      ['Ce qu’on ne sait pas', 'Qui répond le plus à ce travail varie beaucoup d’une personne à l’autre, en partie pour des raisons génétiques. Les gains ralentissent avec le niveau : un coureur déjà entraîné gagne surtout en économie et en seuil.']] },
    vit: { t: 'Vitesse, lignes droites', s: ['paavolainen', 'sale'], steps: [
      ['Le signal', 'Des efforts courts et rapides, avec récupération complète : presque pas de lactate, mais une commande nerveuse maximale. Le cerveau recrute plus d’unités motrices, les fait décharger plus vite, et apprend à coordonner les muscles qui s’opposent.'],
      ['L’adaptation', 'Ton système nerveux devient plus efficace : moins d’activation pour la même vitesse, des appuis plus courts, des tendons qui renvoient mieux l’énergie élastique. Résultat : une meilleure économie de course, c’est-à-dire moins d’oxygène pour courir à la même allure.'],
      ['Pourquoi la récupération est complète', 'Le but est la qualité du geste, pas la fatigue. Si tu recours fatigué, le cerveau recrute moins bien et tu entraînes un geste dégradé. C’est le seul cas où une récupération longue rend la séance meilleure.']] },
    cotes: { t: 'Côtes', s: ['barnes13', 'paavolainen'], steps: [
      ['Le signal', 'En montée, chaque appui demande plus de force pour la même vitesse : tu recrutes des fibres rapides (type II) que le plat ne sollicite presque pas, avec moins de choc à l’atterrissage qu’en descente ou sur piste.'],
      ['L’adaptation', 'Les fibres rapides gagnent en capacité oxydative, le mollet et le tendon d’Achille deviennent plus forts, et la puissance par appui augmente. Plusieurs études sur des coureurs entraînés montrent une meilleure économie de course après quelques semaines de côtes.'],
      ['Pourquoi redescendre en trottinant', 'La descente est la phase la plus traumatisante pour le muscle (contractions excentriques). La faire lentement garde le bénéfice de la montée sans ajouter de courbatures.']] },
    longue: { t: 'Sortie longue', s: ['bartlett', 'holloszy', 'burke'], steps: [
      ['Le signal', 'Après 75 à 90 minutes, le glycogène de tes muscles baisse nettement. Un muscle pauvre en glycogène amplifie le signal AMPK et PGC-1α : la même allure facile envoie un message d’adaptation plus fort qu’en début de sortie.'],
      ['L’adaptation', 'Plus de mitochondries et d’enzymes des graisses : à la même allure, tu brûles plus de graisses et économises ton glycogène. Tes muscles apprennent aussi à stocker davantage de glycogène. Tendons, os et pieds s’habituent à des heures d’impacts, ce que rien d’autre n’entraîne.'],
      ['L’allure marathon dedans', 'Les blocs à allure marathon en fin de sortie t’apprennent à tenir l’allure quand le glycogène baisse, comme après le 30e km. C’est aussi le moment de tester ce que tu mangeras en course.'],
      ['La limite', 'Au-delà de 2 h 30 à 3 h, le gain d’adaptation progresse peu alors que les dégâts musculaires et le risque de blessure montent. C’est pour ça que le plan plafonne la sortie longue.']] },
    am: { t: 'Allure marathon', s: ['brooks', 'burke'], steps: [
      ['Le signal', 'L’allure marathon est un peu sous ton seuil : tu brûles un mélange de glucides et de graisses, et ton lactate reste stable. Le corps apprend précisément ce mélange.'],
      ['L’adaptation', 'Ta foulée devient économique à cette allure exacte : moins d’oxygène pour la même vitesse. Tu apprends aussi à la sentir sans regarder ta montre, ce qui évite de partir trop vite le jour J.']] },
    fart: { t: 'Fartlek', s: ['seiler', 'paavolainen'], steps: [
      ['Le signal', 'Des accélérations courtes au milieu d’un footing : un peu de recrutement des fibres rapides et de la coordination à allure vive, sans charge de fatigue importante.'],
      ['L’adaptation', 'Tu gardes de la vivacité et de l’économie de course pendant les semaines de construction, sans t’engager dans une vraie séance dure.']] },
    repos: { t: 'Repos', s: ['macdougall', 'meeusen'], steps: [
      ['Ce qui se passe', 'C’est maintenant que tu progresses. La séance a donné le signal ; la réparation et la construction (nouvelles protéines, nouvelles mitochondries, glycogène reconstitué) ont lieu pendant les 24 à 48 h qui suivent.'],
      ['Pourquoi c’est nécessaire', 'Sans assez de récupération, les signaux s’empilent sans être transformés en adaptations : la performance stagne, puis baisse. C’est le début du surmenage, qui peut demander des semaines pour s’en remettre.']] }
  };
  /* Renfo : ce que la force fait au corps du coureur */
  const R = {
    general: { t: 'Ce que le renfo fait dans ton corps', s: ['sale', 'bohm', 'ronnestad', 'hickson', 'paavolainen'], steps: [
      ['Semaines 1 à 4 : le cerveau', 'Les premiers gains de force ne viennent pas du muscle mais du système nerveux. Tu recrutes plus d’unités motrices en même temps, tu les fais décharger plus vite, et les muscles opposés se freinent moins. Tu deviens plus fort sans que le muscle ait grossi.'],
      ['Semaines 6 à 12 : les tendons', 'Le tendon est un tissu vivant : sous une charge lourde et lente (contractions de 3 s, près de 90 % de ta force maximale), ses cellules fabriquent plus de collagène et il devient plus raide. Un tendon plus raide transmet la force plus vite et renvoie mieux l’énergie élastique à chaque appui, comme un ressort mieux tendu.'],
      ['Pourquoi l’économie s’améliore', 'Pour la même vitesse, chaque appui représente une plus petite part de ta force maximale : moins de fibres à recruter, moins d’oxygène consommé. Les études chez des coureurs entraînés montrent une économie de course meilleure de quelques pour cent après 8 à 12 semaines.'],
      ['Pourquoi tu ne prends pas de masse', 'Grossir demande beaucoup de volume (séries de 8 à 15 répétitions, beaucoup de séries) et un excédent d’énergie. Avec 3 à 6 répétitions lourdes et beaucoup de course, l’AMPK activée par l’endurance freine la voie de construction musculaire (mTOR). La force progresse, la masse très peu.'],
      ['Moins de blessures', 'Des tendons, des muscles et des os qui supportent plus de charge encaissent mieux les 2 à 3 fois ton poids de chaque foulée. C’est la seule intervention qui divise nettement les blessures sportives dans les essais.']] },
    force: [['Ce qui travaille', 'Charges lourdes et lentes : le système nerveux apprend à recruter plus de fibres en même temps, et le tendon s’épaissit et se raidit sous la tension prolongée.'], ['Pour la course', 'Chaque foulée te coûte une plus petite part de ta force maximale : moins d’effort, moins d’oxygène à la même allure.']],
    'pliométrie': [['Ce qui travaille', 'Le cycle étirement-détente : le muscle et le tendon s’étirent à l’atterrissage puis renvoient l’énergie. Le réflexe d’étirement devient plus rapide et le temps de contact au sol raccourcit.'], ['Pour la course', 'Tu récupères plus d’énergie élastique à chaque appui. C’est l’un des leviers les plus directs de l’économie de course.']],
    gainage: [['Ce qui travaille', 'Les muscles profonds du tronc et des hanches tiennent le bassin stable pendant que les jambes travaillent.'], ['Pour la course', 'Un bassin qui ne s’effondre pas à chaque appui limite les contraintes sur le genou et la bandelette, surtout en fin de course quand la fatigue arrive.']],
    'prévention': [['Ce qui travaille', 'Des structures peu sollicitées par la course (muscles des tibias, capteurs d’équilibre de la cheville) qui encaissent pourtant chaque appui.'], ['Pour la course', 'Renforcer les maillons faibles répartit mieux les contraintes. Les preuves sont plus solides pour le renforcement en général que pour chaque exercice pris isolément.']],
    'mobilité': [['Ce qui travaille', 'L’amplitude des articulations (cheville, hanche) et les petits muscles du pied, qui règlent la façon dont chaque appui se pose.'], ['Pour la course', 'Quelques minutes de mobilité dynamique préparent aux séances rapides. Les étirements tenus longtemps juste avant l’effort n’apportent rien de plus.']]
  };
  const html = (b, cls = 'bd') => `<details class="${cls}"><summary><span class="mono">Dans ton corps</span><b>${b.t}</b><i>+</i></summary><ol>${b.steps.map(([h, p]) => `<li><b>${h}</b><p>${p}</p></li>`).join('')}</ol><p class="bd-src mono">Sources : ${b.s.map((k) => S[k]).join(' · ')}.</p></details>`;
  const keyOf = (s) => {
    if (!s || s.f === 'race') return null;
    if (s.f === 'r') return 'repos';
    if (s.f === 'l') return 'longue';
    if (/récupération|très facile/i.test(s.t)) return 'rec';
    if (/allègres/.test(s.t)) return 'fart';
    if (/lignes droites/i.test(s.t)) return 'ef';
    if (s.f === 'e') return 'ef';
    if (/Allure marathon/.test(s.t)) return 'am';
    if (/Seuil/.test(s.t)) return 'seuil';
    if (/Côtes/.test(s.t)) return 'cotes';
    if (/Vitesse/.test(s.t)) return 'vit';
    return 'vma';
  };
  return { B, R, S, html, keyOf, forSession: (s) => { const k = keyOf(s); return k ? html(B[k]) : ''; } };
})();
