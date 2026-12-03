(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // ../../carnet-de-coach/app/src/core/nutrition.ts
  var nutrition_exports = {};
  __export(nutrition_exports, {
    DIETS: () => DIETS,
    EXCLUSIONS: () => EXCLUSIONS,
    SLOT_LBL: () => SLOT_LBL,
    adapt: () => adapt,
    dayPlan: () => dayPlan,
    dishes: () => dishes,
    during: () => during,
    forbidden: () => forbidden,
    loadDuJour: () => loadDuJour,
    loadOf: () => loadOf,
    needs: () => needs,
    raceWeek: () => raceWeek,
    shoppingList: () => shoppingList,
    sweatRate: () => sweatRate
  });

  // ../../carnet-de-coach/app/src/core/recettes.ts
  var MORE_FOODS = {
    "courgette": { name: "Courgette", C: 2, P: 1.2, F: 0.3 },
    "poivron": { name: "Poivron", C: 5, P: 1, F: 0.3 },
    "carotte": { name: "Carottes", C: 7, P: 0.8, F: 0.2 },
    "chou-fleur": { name: "Chou-fleur", C: 3, P: 2, F: 0.3 },
    "haricots-verts": { name: "Haricots verts", C: 4, P: 2, F: 0.2 },
    "petits-pois": { name: "Petits pois", C: 9, P: 5, F: 0.4 },
    "poireau": { name: "Poireau", C: 4, P: 1.5, F: 0.3 },
    "butternut": { name: "Courge butternut", C: 8, P: 1, F: 0.1 },
    "aubergine": { name: "Aubergine", C: 3, P: 1, F: 0.2 },
    "concombre": { name: "Concombre", C: 2, P: 0.7, F: 0.1 },
    "salade": { name: "Salade verte", C: 1.5, P: 1.3, F: 0.2 },
    "betterave": { name: "Betterave cuite", C: 7, P: 1.5, F: 0.1 },
    "orange": { name: "Orange", C: 9, P: 1, F: 0.2, piece: [150, "orange"] },
    "kiwi": { name: "Kiwi", C: 10, P: 1, F: 0.5, piece: [75, "kiwi"] },
    "poire": { name: "Poire", C: 11, P: 0.4, F: 0.2, piece: [160, "poire"] },
    "mangue": { name: "Mangue", C: 13, P: 0.8, F: 0.4 },
    "ananas": { name: "Ananas", C: 11, P: 0.5, F: 0.1 },
    "abricots-secs": { name: "Abricots secs", C: 55, P: 3, F: 0.5 },
    "compote": { name: "Compote sans sucre ajout\xE9", C: 13, P: 0.3, F: 0.1 },
    "boulgour": { name: "Boulgour (poids sec)", C: 63, P: 12, F: 1.5, flags: ["gluten"], sub: ["quinoa"] },
    "polenta": { name: "Polenta (poids sec)", C: 75, P: 8, F: 1.5 },
    "pates-completes": { name: "P\xE2tes compl\xE8tes (poids sec)", C: 63, P: 13, F: 2.5, flags: ["gluten"], sub: ["pates-sg"] },
    "riz-complet": { name: "Riz complet (poids sec)", C: 72, P: 8, F: 2.5 },
    "muesli": { name: "Muesli", C: 62, P: 10, F: 6, flags: ["gluten", "noix"], sub: ["avoine"] },
    "cornflakes": { name: "P\xE9tales de ma\xEFs", C: 84, P: 7, F: 1, flags: ["gluten"], sub: ["galettes-riz"] },
    "pain-epices": { name: "Pain d\u2019\xE9pices", C: 75, P: 4, F: 1.5, flags: ["gluten", "miel"], sub: ["dattes"] },
    "petit-beurre": { name: "Biscuits secs", C: 75, P: 8, F: 12, flags: ["gluten", "lait"], sub: ["galettes-riz"] },
    "pate-fruits": { name: "P\xE2tes de fruits", C: 75, P: 0.3, F: 0 },
    "sardines": { name: "Sardines en bo\xEEte", C: 0, P: 24, F: 11, flags: ["poisson"], sub: ["pois-chiches"] },
    "maquereau": { name: "Maquereau", C: 0, P: 19, F: 15, flags: ["poisson"], sub: ["tofu", "pois-chiches"] },
    "truite": { name: "Truite", C: 0, P: 20, F: 6, flags: ["poisson"], sub: ["tofu", "pois-chiches"] },
    "porc-filet": { name: "Filet de porc", C: 0, P: 22, F: 3, flags: ["viande", "porc"], sub: ["dinde", "tofu"] },
    "boeuf-steak": { name: "Steak de b\u0153uf", C: 0, P: 22, F: 5, flags: ["viande"], sub: ["tempeh", "tofu"] },
    "cottage": { name: "Cottage cheese", C: 3, P: 11, F: 4.5, flags: ["lait", "lactose"], sub: ["skyr-sl", "yaourt-soja", "tofu-soyeux"] },
    "ricotta": { name: "Ricotta", C: 3, P: 11, F: 10, flags: ["lait", "lactose"], sub: ["tofu-soyeux"] },
    "chevre": { name: "Fromage de ch\xE8vre frais", C: 2, P: 12, F: 20, flags: ["lait", "lactose"], sub: ["tofu"] },
    "creme-legere": { name: "Cr\xE8me l\xE9g\xE8re", C: 4, P: 3, F: 15, flags: ["lait", "lactose"], sub: ["lait-coco"], ml: true },
    "edamame": { name: "Edamame", C: 9, P: 11, F: 5, flags: ["soja"], sub: ["petits-pois"] },
    "haricots-blancs": { name: "Haricots blancs cuits", C: 14, P: 7, F: 0.5 },
    "seitan": { name: "Seitan", C: 4, P: 25, F: 2, flags: ["gluten"], sub: ["tofu", "pois-chiches"] },
    "noix": { name: "Cerneaux de noix", C: 7, P: 15, F: 65, flags: ["noix"], sub: ["graines-courge"] },
    "noisettes": { name: "Noisettes", C: 7, P: 15, F: 61, flags: ["noix"], sub: ["graines-courge"] },
    "graines-lin": { name: "Graines de lin moulues", C: 2, P: 20, F: 42 },
    "pesto": { name: "Pesto", C: 6, P: 5, F: 45, flags: ["lait", "noix"], sub: ["huile-olive"] },
    "olives": { name: "Olives", C: 3, P: 1, F: 15 }
  };
  var MORE_RECIPES = [
    {
      id: "porridge-pomme-cannelle",
      name: "Porridge pomme et cannelle",
      roles: ["pdj", "avant"],
      min: 10,
      items: [["avoine", 70], ["lait", 250], ["pomme", 150], ["sirop-erable", 15]],
      steps: ["Fais chauffer les flocons et le lait avec la pomme en d\xE9s 5 minutes.", "Ajoute la cannelle et le sirop d\u2019\xE9rable."]
    },
    {
      id: "porridge-cacao",
      name: "Porridge cacao et banane",
      roles: ["pdj"],
      min: 8,
      items: [["avoine", 70], ["lait", 250], ["cacao", 10], ["banane", 100], ["noisettes", 10]],
      steps: ["Fais chauffer les flocons, le lait et le cacao 4 \xE0 5 minutes en remuant.", "Garnis de banane et de noisettes concass\xE9es."]
    },
    {
      id: "porridge-poire-noix",
      name: "Porridge poire et noix",
      roles: ["pdj"],
      min: 10,
      items: [["avoine", 70], ["lait", 250], ["poire", 160], ["noix", 10], ["miel", 10]],
      steps: ["Fais cuire les flocons dans le lait 5 minutes.", "Ajoute la poire en lamelles, les noix et le miel."]
    },
    {
      id: "porridge-mangue-coco",
      name: "Porridge mangue et coco",
      roles: ["pdj"],
      min: 10,
      items: [["avoine", 70], ["lait-coco", 100], ["lait", 150], ["mangue", 120], ["chia", 10]],
      steps: ["Fais chauffer les flocons avec le lait et le lait de coco 5 minutes.", "Ajoute la mangue en d\xE9s et les graines de chia."]
    },
    {
      id: "porridge-sale",
      name: "Porridge sal\xE9 \u0153uf et \xE9pinards",
      roles: ["pdj", "recup"],
      min: 12,
      items: [["avoine", 60], ["lait", 200], ["oeuf", 50], ["epinards", 60], ["parmesan", 10]],
      steps: ["Fais cuire les flocons dans le lait avec une pinc\xE9e de sel.", "Ajoute les \xE9pinards, puis l\u2019\u0153uf poch\xE9 ou mollet et le parmesan."]
    },
    {
      id: "overnight-mangue",
      name: "Flocons de la veille mangue et coco",
      roles: ["pdj", "collation"],
      min: 5,
      items: [["avoine", 60], ["yaourt-coco", 120], ["lait", 100], ["mangue", 100], ["chia", 10]],
      steps: ["La veille, m\xE9lange les flocons, le yaourt, le lait et le chia dans un bocal.", "Le matin, ajoute la mangue en d\xE9s."]
    },
    {
      id: "overnight-cacao",
      name: "Flocons de la veille cacao et beurre de cacahu\xE8te",
      roles: ["pdj"],
      min: 5,
      items: [["avoine", 60], ["lait", 180], ["skyr", 80], ["cacao", 8], ["beurre-cacahuete", 15], ["banane", 80]],
      steps: ["La veille, m\xE9lange les flocons, le lait, le skyr et le cacao.", "Le matin, ajoute le beurre de cacahu\xE8te et la banane."]
    },
    {
      id: "muesli-yaourt-kiwi",
      name: "Muesli, yaourt et kiwi",
      roles: ["pdj", "collation"],
      min: 3,
      items: [["muesli", 60], ["yaourt", 150], ["kiwi", 150]],
      steps: ["Verse le muesli sur le yaourt.", "Ajoute les kiwis en rondelles."]
    },
    {
      id: "muesli-lait-fruits",
      name: "Bol de muesli au lait et fruits rouges",
      roles: ["pdj"],
      min: 3,
      items: [["muesli", 70], ["lait", 250], ["fruits-rouges", 100]],
      steps: ["Verse le lait sur le muesli et ajoute les fruits rouges."]
    },
    {
      id: "cornflakes-banane",
      name: "P\xE9tales de ma\xEFs, lait et banane",
      roles: ["pdj", "avant"],
      min: 2,
      items: [["cornflakes", 50], ["lait", 250], ["banane", 120]],
      steps: ["Verse le lait sur les p\xE9tales et ajoute la banane en rondelles."],
      tip: "Peu de fibres : convient le matin d\u2019une course."
    },
    {
      id: "tartines-ricotta-miel",
      name: "Tartines ricotta, poire et miel",
      roles: ["pdj"],
      min: 5,
      items: [["pain-complet", 100], ["ricotta", 60], ["poire", 120], ["miel", 15]],
      steps: ["Fais griller le pain et tartine la ricotta.", "Ajoute la poire en lamelles et un filet de miel."]
    },
    {
      id: "tartines-avocat-oeuf",
      name: "Tartines avocat et \u0153uf",
      roles: ["pdj", "recup"],
      min: 10,
      items: [["pain-complet", 100], ["avocat", 60], ["oeuf", 100], ["tomate", 60]],
      steps: ["Fais cuire les \u0153ufs 7 minutes dans l\u2019eau bouillante.", "\xC9crase l\u2019avocat sur le pain grill\xE9 et ajoute les \u0153ufs et la tomate."]
    },
    {
      id: "tartines-cottage",
      name: "Tartines cottage cheese et concombre",
      roles: ["pdj", "collation"],
      min: 5,
      items: [["pain-complet", 100], ["cottage", 100], ["concombre", 80]],
      steps: ["Tartine le cottage cheese sur le pain grill\xE9.", "Ajoute le concombre en fines rondelles, du poivre et des herbes."]
    },
    {
      id: "tartines-confiture-skyr",
      name: "Tartines confiture et bol de skyr",
      roles: ["pdj"],
      min: 5,
      items: [["pain-complet", 90], ["confiture", 25], ["skyr", 150]],
      steps: ["Tartine la confiture sur le pain grill\xE9.", "Sers avec le skyr \xE0 c\xF4t\xE9."]
    },
    {
      id: "tartines-chevre-figue",
      name: "Tartines ch\xE8vre frais et miel",
      roles: ["pdj"],
      min: 5,
      items: [["pain-complet", 100], ["chevre", 40], ["miel", 15], ["noix", 10], ["orange", 150]],
      steps: ["Tartine le ch\xE8vre sur le pain grill\xE9, ajoute le miel et les noix.", "Mange l\u2019orange \xE0 c\xF4t\xE9."]
    },
    {
      id: "tartines-saumon",
      name: "Tartines saumon et fromage frais",
      roles: ["pdj", "recup"],
      min: 5,
      items: [["pain-complet", 100], ["saumon", 60], ["fromage-blanc", 50], ["concombre", 50]],
      steps: ["Tartine le fromage blanc sur le pain grill\xE9.", "Ajoute le saumon et le concombre."]
    },
    {
      id: "omelette-legumes",
      name: "Omelette aux l\xE9gumes et pain",
      roles: ["pdj", "recup"],
      min: 12,
      items: [["oeuf", 150], ["poivron", 60], ["champignons", 60], ["pain-complet", 80], ["huile-olive", 5]],
      steps: ["Fais revenir le poivron et les champignons 3 minutes.", "Verse les \u0153ufs battus et cuis \xE0 feu doux.", "Sers avec le pain."]
    },
    {
      id: "oeufs-plat-pdt",
      name: "\u0152ufs au plat et pommes de terre saut\xE9es",
      roles: ["pdj", "recup"],
      min: 20,
      items: [["oeuf", 100], ["pdt", 250], ["tomate", 100], ["huile-olive", 10]],
      steps: ["Fais sauter les pommes de terre en d\xE9s 15 minutes.", "Cuis les \u0153ufs au plat et sers avec la tomate."]
    },
    {
      id: "pancakes-ricotta",
      name: "Pancakes \xE0 la ricotta et fruits rouges",
      roles: ["pdj"],
      min: 20,
      items: [["farine", 60], ["ricotta", 80], ["oeuf", 50], ["lait", 80], ["fruits-rouges", 100], ["sirop-erable", 15]],
      steps: ["M\xE9lange la farine, la ricotta, l\u2019\u0153uf et le lait.", "Cuis de petites galettes 2 minutes de chaque c\xF4t\xE9.", "Sers avec les fruits et le sirop."]
    },
    {
      id: "crepes-sarrasin-pomme",
      name: "Cr\xEApes de sarrasin \xE0 la pomme",
      roles: ["pdj"],
      min: 20,
      items: [["sarrasin", 60], ["lait", 150], ["oeuf", 50], ["pomme", 150], ["miel", 15]],
      steps: ["M\xE9lange la farine, le lait et l\u2019\u0153uf en une p\xE2te fluide.", "Cuis les cr\xEApes et garnis-les de pomme po\xEAl\xE9e et de miel."]
    },
    {
      id: "gaufres-avoine",
      name: "Gaufres \xE0 l\u2019avoine",
      roles: ["pdj"],
      min: 20,
      items: [["avoine", 70], ["oeuf", 50], ["lait", 120], ["banane", 100], ["fruits-rouges", 80]],
      steps: ["Mixe les flocons, l\u2019\u0153uf, le lait et la banane.", "Cuis dans un gaufrier 4 \xE0 5 minutes et sers avec les fruits."]
    },
    {
      id: "bowl-yaourt-granola",
      name: "Bol de yaourt, muesli et poire",
      roles: ["pdj", "collation"],
      min: 3,
      items: [["yaourt", 200], ["muesli", 50], ["poire", 160]],
      steps: ["Verse le yaourt dans un bol.", "Ajoute le muesli et la poire en d\xE9s."]
    },
    {
      id: "bowl-skyr-mangue",
      name: "Bol de skyr, mangue et graines",
      roles: ["pdj", "recup"],
      min: 3,
      items: [["skyr", 200], ["mangue", 120], ["avoine", 40], ["graines-courge", 10]],
      steps: ["Verse le skyr et ajoute la mangue, les flocons et les graines."]
    },
    {
      id: "smoothie-bowl-myrtilles",
      name: "Smoothie bowl aux fruits rouges",
      roles: ["pdj"],
      min: 5,
      items: [["fruits-rouges", 150], ["banane", 120], ["skyr", 120], ["muesli", 40]],
      steps: ["Mixe les fruits rouges surgel\xE9s, la banane et le skyr en une cr\xE8me \xE9paisse.", "Verse dans un bol et ajoute le muesli."]
    },
    {
      id: "smoothie-mangue-ananas",
      name: "Smoothie mangue et ananas",
      roles: ["pdj", "recup"],
      min: 5,
      items: [["mangue", 120], ["ananas", 100], ["yaourt", 150], ["avoine", 30], ["lait", 150]],
      steps: ["Mixe tout jusqu\u2019\xE0 obtenir une texture lisse."]
    },
    {
      id: "smoothie-vert",
      name: "Smoothie vert kiwi et \xE9pinards",
      roles: ["pdj"],
      min: 5,
      items: [["kiwi", 150], ["banane", 120], ["epinards", 40], ["lait", 250], ["avoine", 30]],
      steps: ["Mixe tout jusqu\u2019\xE0 obtenir une texture lisse."]
    },
    {
      id: "pain-perdu",
      name: "Pain perdu aux fruits rouges",
      roles: ["pdj"],
      min: 15,
      items: [["pain-complet", 100], ["oeuf", 100], ["lait", 100], ["fruits-rouges", 100], ["sirop-erable", 15]],
      steps: ["Trempe le pain dans les \u0153ufs battus avec le lait.", "Dore 2 \xE0 3 minutes de chaque c\xF4t\xE9 et sers avec les fruits et le sirop."]
    },
    {
      id: "semoule-lait",
      name: "Semoule au lait et abricots secs",
      roles: ["pdj", "veille"],
      min: 10,
      items: [["semoule", 60], ["lait", 300], ["abricots-secs", 30], ["miel", 15]],
      steps: ["Verse la semoule en pluie dans le lait chaud et remue 5 minutes.", "Ajoute les abricots en morceaux et le miel."]
    },
    {
      id: "quinoa-pdj",
      name: "Quinoa au lait, pomme et cannelle",
      roles: ["pdj"],
      min: 20,
      items: [["quinoa", 60], ["lait", 250], ["pomme", 150], ["amandes", 10]],
      steps: ["Fais cuire le quinoa dans le lait 15 minutes \xE0 feu doux.", "Ajoute la pomme en d\xE9s, la cannelle et les amandes."]
    },
    {
      id: "chia-pudding",
      name: "Pudding de chia aux fruits",
      roles: ["pdj", "collation"],
      min: 5,
      items: [["chia", 30], ["lait", 200], ["fruits-rouges", 100], ["muesli", 30]],
      steps: ["La veille, m\xE9lange le chia et le lait, puis laisse au frais.", "Le matin, ajoute les fruits et le muesli."],
      tip: "Se pr\xE9pare pour 3 jours d\u2019un coup."
    },
    {
      id: "bagel-oeuf",
      name: "Pain complet, \u0153uf et jambon",
      roles: ["pdj", "recup"],
      min: 10,
      items: [["pain-complet", 100], ["oeuf", 50], ["jambon", 40], ["tomate", 60]],
      steps: ["Cuis l\u2019\u0153uf au plat ou dur.", "Garnis le pain de jambon, de tomate et de l\u2019\u0153uf."]
    },
    {
      id: "fromage-blanc-muesli",
      name: "Fromage blanc, muesli et ananas",
      roles: ["pdj", "recup"],
      min: 3,
      items: [["fromage-blanc", 200], ["muesli", 50], ["ananas", 100]],
      steps: ["M\xE9lange le fromage blanc, le muesli et l\u2019ananas en morceaux."]
    },
    {
      id: "pain-epices-lait",
      name: "Pain d\u2019\xE9pices et verre de lait",
      roles: ["pdj", "avant"],
      min: 2,
      items: [["pain-epices", 60], ["lait", 250], ["orange", 150]],
      steps: ["Coupe deux tranches de pain d\u2019\xE9pices.", "Sers avec le lait et l\u2019orange."]
    },
    {
      id: "riz-coco-mangue",
      name: "Riz au lait de coco et mangue",
      roles: ["pdj", "veille", "collation"],
      min: 25,
      items: [["riz", 60], ["lait-coco", 100], ["lait", 200], ["mangue", 100], ["sirop-erable", 15]],
      steps: ["Fais cuire le riz dans les deux laits \xE0 feu doux 20 minutes.", "Sers avec la mangue et le sirop."]
    },
    {
      id: "tartine-banane-chocolat",
      name: "Tartines banane et chocolat noir",
      roles: ["pdj", "avant"],
      min: 5,
      items: [["pain-blanc", 80], ["banane", 120], ["chocolat", 10], ["lait", 200]],
      steps: ["Fais griller le pain, ajoute la banane et le chocolat r\xE2p\xE9.", "Sers avec un verre de lait."]
    },
    {
      id: "polenta-pdj",
      name: "Polenta cr\xE9meuse aux fruits rouges",
      roles: ["pdj"],
      min: 10,
      items: [["polenta", 60], ["lait", 300], ["fruits-rouges", 100], ["miel", 15]],
      steps: ["Verse la polenta dans le lait chaud et remue 5 minutes.", "Ajoute les fruits et le miel."]
    },
    {
      id: "poulet-curry-riz",
      name: "Poulet au curry et riz basmati",
      roles: ["repas"],
      min: 25,
      items: [["riz", 85], ["poulet", 130], ["lait-coco", 80], ["carotte", 100], ["oignon", 50]],
      steps: ["Fais revenir l\u2019oignon et le poulet en morceaux avec 1 cuill\xE8re de curry.", "Ajoute les carottes en rondelles et le lait de coco, laisse mijoter 15 minutes.", "Sers avec le riz."]
    },
    {
      id: "poulet-citron-boulgour",
      name: "Poulet au citron et boulgour",
      roles: ["repas"],
      min: 25,
      items: [["boulgour", 80], ["poulet", 130], ["courgette", 150], ["huile-olive", 10]],
      steps: ["Fais gonfler le boulgour 10 minutes dans l\u2019eau bouillante.", "Po\xEAle le poulet et la courgette avec du citron et du thym."]
    },
    {
      id: "poulet-pdt-four",
      name: "Poulet r\xF4ti, pommes de terre et carottes",
      roles: ["repas"],
      min: 40,
      items: [["poulet", 140], ["pdt", 300], ["carotte", 150], ["huile-olive", 10]],
      steps: ["Coupe les pommes de terre et les carottes, m\xE9lange avec l\u2019huile et des herbes.", "Enfourne 35 minutes \xE0 200 \xB0C avec le poulet."]
    },
    {
      id: "poulet-teriyaki",
      name: "Poulet teriyaki, riz et haricots verts",
      roles: ["repas"],
      min: 25,
      items: [["riz", 85], ["poulet", 130], ["haricots-verts", 150], ["sauce-soja", 15], ["miel", 10]],
      steps: ["Fais cuire le riz et les haricots verts.", "Saisis le poulet, puis ajoute la sauce soja et le miel jusqu\u2019\xE0 ce qu\u2019il soit laqu\xE9."]
    },
    {
      id: "poulet-pesto-pates",
      name: "P\xE2tes au poulet et pesto",
      roles: ["repas", "veille"],
      min: 20,
      items: [["pates", 110], ["poulet", 110], ["pesto", 20], ["tomate", 100]],
      steps: ["Fais cuire les p\xE2tes.", "Po\xEAle le poulet en lani\xE8res et m\xE9lange avec les p\xE2tes, le pesto et les tomates."]
    },
    {
      id: "poulet-fajitas",
      name: "Fajitas au poulet et poivrons",
      roles: ["repas"],
      min: 20,
      items: [["tortilla", 120], ["poulet", 120], ["poivron", 150], ["oignon", 50], ["yaourt", 50]],
      steps: ["Fais sauter le poulet, le poivron et l\u2019oignon en lani\xE8res avec du paprika et du cumin.", "Garnis les galettes et ajoute le yaourt."]
    },
    {
      id: "poulet-patate-douce",
      name: "Poulet, patate douce r\xF4tie et brocoli",
      roles: ["repas"],
      min: 30,
      items: [["poulet", 130], ["patate-douce", 300], ["brocoli", 150], ["huile-olive", 10]],
      steps: ["R\xF4tis la patate douce en cubes 25 minutes \xE0 200 \xB0C.", "Po\xEAle le poulet et cuis le brocoli \xE0 la vapeur."]
    },
    {
      id: "poulet-quinoa-salade",
      name: "Salade de quinoa au poulet et avocat",
      roles: ["repas"],
      min: 20,
      items: [["quinoa", 75], ["poulet", 120], ["avocat", 50], ["concombre", 100], ["tomate", 100], ["huile-olive", 10]],
      steps: ["Fais cuire le quinoa et laisse-le ti\xE9dir.", "M\xE9lange avec le poulet po\xEAl\xE9, l\u2019avocat, le concombre, les tomates et l\u2019huile."]
    },
    {
      id: "poulet-nouilles-sautees",
      name: "Nouilles saut\xE9es au poulet",
      roles: ["repas"],
      min: 20,
      items: [["nouilles", 90], ["poulet", 120], ["carotte", 80], ["poivron", 80], ["sauce-soja", 15]],
      steps: ["Fais tremper ou cuire les nouilles.", "Saisis le poulet puis les l\xE9gumes en lani\xE8res \xE0 feu vif.", "Ajoute les nouilles et la sauce soja."]
    },
    {
      id: "poulet-polenta",
      name: "Poulet, polenta cr\xE9meuse et champignons",
      roles: ["repas"],
      min: 25,
      items: [["polenta", 75], ["poulet", 130], ["champignons", 150], ["parmesan", 10], ["lait", 150]],
      steps: ["Cuis la polenta dans l\u2019eau et le lait 5 minutes en remuant, ajoute le parmesan.", "Po\xEAle le poulet et les champignons."]
    },
    {
      id: "poulet-couscous-legumes",
      name: "Semoule au poulet et l\xE9gumes r\xF4tis",
      roles: ["repas"],
      min: 30,
      items: [["semoule", 85], ["poulet", 120], ["courgette", 100], ["poivron", 100], ["huile-olive", 10]],
      steps: ["R\xF4tis la courgette et le poivron en cubes 20 minutes \xE0 200 \xB0C.", "Gonfle la semoule \xE0 l\u2019eau bouillante, po\xEAle le poulet et m\xE9lange."]
    },
    {
      id: "dinde-pates-epinards",
      name: "P\xE2tes \xE0 la dinde, \xE9pinards et cr\xE8me",
      roles: ["repas"],
      min: 20,
      items: [["pates", 105], ["dinde", 110], ["epinards", 100], ["creme-legere", 50]],
      steps: ["Fais cuire les p\xE2tes.", "Po\xEAle la dinde en morceaux, ajoute les \xE9pinards et la cr\xE8me."]
    },
    {
      id: "dinde-riz-ananas",
      name: "Dinde \xE0 l\u2019ananas et riz",
      roles: ["repas"],
      min: 25,
      items: [["riz", 85], ["dinde", 120], ["ananas", 100], ["poivron", 100], ["sauce-soja", 10]],
      steps: ["Fais cuire le riz.", "Saisis la dinde, ajoute le poivron, l\u2019ananas et la sauce soja."]
    },
    {
      id: "dinde-puree",
      name: "Escalope de dinde, pur\xE9e et haricots verts",
      roles: ["repas"],
      min: 25,
      items: [["dinde", 130], ["pdt", 300], ["lait", 80], ["haricots-verts", 150]],
      steps: ["Fais cuire les pommes de terre et \xE9crase-les avec le lait.", "Po\xEAle l\u2019escalope et cuis les haricots verts."]
    },
    {
      id: "dinde-wrap-crudites",
      name: "Wrap \xE0 la dinde et crudit\xE9s",
      roles: ["repas", "recup"],
      min: 10,
      items: [["tortilla", 120], ["dinde-tranches", 80], ["carotte", 60], ["salade", 30], ["fromage-blanc", 40]],
      steps: ["Tartine le fromage blanc sur les galettes.", "Ajoute la dinde, la carotte r\xE2p\xE9e et la salade, puis roule."]
    },
    {
      id: "boeuf-pdt-haricots",
      name: "Steak, pommes de terre et haricots verts",
      roles: ["repas"],
      min: 25,
      items: [["boeuf-steak", 130], ["pdt", 300], ["haricots-verts", 150], ["huile-olive", 10]],
      steps: ["Fais cuire les pommes de terre et les haricots verts.", "Saisis le steak 2 \xE0 3 minutes de chaque c\xF4t\xE9."]
    },
    {
      id: "boeuf-wok",
      name: "Wok de b\u0153uf aux l\xE9gumes et riz",
      roles: ["repas"],
      min: 20,
      items: [["riz", 85], ["boeuf-steak", 120], ["brocoli", 100], ["poivron", 100], ["sauce-soja", 15]],
      steps: ["Fais cuire le riz.", "Saisis le b\u0153uf en lani\xE8res, puis les l\xE9gumes, et ajoute la sauce soja."]
    },
    {
      id: "hachis-parmentier",
      name: "Hachis parmentier",
      roles: ["repas"],
      min: 45,
      items: [["boeuf", 110], ["pdt", 300], ["lait", 80], ["carotte", 80], ["emmental", 20]],
      steps: ["Fais revenir la viande avec la carotte r\xE2p\xE9e.", "Couvre de pur\xE9e, pars\xE8me de fromage et gratine 20 minutes \xE0 200 \xB0C."]
    },
    {
      id: "boulettes-tomate",
      name: "Boulettes \xE0 la tomate et p\xE2tes",
      roles: ["repas"],
      min: 30,
      items: [["pates", 100], ["boeuf", 110], ["sauce-tomate", 150], ["oignon", 40], ["parmesan", 10]],
      steps: ["Forme des boulettes avec la viande et l\u2019oignon hach\xE9.", "Dore-les puis laisse mijoter 15 minutes dans le coulis.", "Sers avec les p\xE2tes et le parmesan."]
    },
    {
      id: "lasagnes",
      name: "Lasagnes \xE0 la bolognaise",
      roles: ["repas"],
      min: 50,
      items: [["pates", 90], ["boeuf", 100], ["sauce-tomate", 150], ["lait", 100], ["emmental", 25]],
      steps: ["Pr\xE9pare une sauce avec la viande et le coulis.", "Monte les couches de feuilles, de sauce et de lait \xE9paissi.", "Pars\xE8me de fromage et cuis 30 minutes \xE0 180 \xB0C."],
      tip: "Se pr\xE9pare en grande quantit\xE9 : 3 repas d\u2019avance."
    },
    {
      id: "chili-patate-douce",
      name: "Chili con carne \xE0 la patate douce",
      roles: ["repas"],
      min: 35,
      items: [["boeuf", 100], ["haricots-rouges", 120], ["patate-douce", 200], ["sauce-tomate", 150], ["oignon", 50]],
      steps: ["Fais revenir l\u2019oignon et la viande avec du cumin.", "Ajoute la patate douce en d\xE9s, les haricots et le coulis, laisse mijoter 25 minutes."]
    },
    {
      id: "porc-moutarde",
      name: "Filet de porc \xE0 la moutarde et riz",
      roles: ["repas"],
      min: 25,
      items: [["riz", 85], ["porc-filet", 130], ["creme-legere", 40], ["haricots-verts", 150]],
      steps: ["Fais cuire le riz et les haricots verts.", "Po\xEAle le porc en m\xE9daillons, puis ajoute la cr\xE8me et 1 cuill\xE8re de moutarde."]
    },
    {
      id: "porc-pommes",
      name: "Porc aux pommes et pur\xE9e",
      roles: ["repas"],
      min: 30,
      items: [["porc-filet", 130], ["pomme", 150], ["pdt", 300], ["lait", 80]],
      steps: ["Fais cuire les pommes de terre et \xE9crase-les avec le lait.", "Dore le porc et la pomme en quartiers 10 minutes."]
    },
    {
      id: "stoemp-saucisse",
      name: "Stoemp aux poireaux et filet de porc",
      roles: ["repas"],
      min: 35,
      items: [["pdt", 300], ["poireau", 150], ["porc-filet", 120], ["lait", 60]],
      steps: ["Fais cuire les pommes de terre avec les poireaux \xE9minc\xE9s.", "\xC9crase avec le lait et sers avec le porc po\xEAl\xE9."]
    },
    {
      id: "jambon-endives-pdt",
      name: "Croque au jambon et salade",
      roles: ["repas"],
      min: 15,
      items: [["pain-complet", 120], ["jambon", 60], ["emmental", 30], ["salade", 60], ["tomate", 100]],
      steps: ["Garnis le pain de jambon et de fromage.", "Fais dorer \xE0 la po\xEAle ou au four 8 minutes.", "Sers avec la salade et la tomate."]
    },
    {
      id: "quiche-legumes",
      name: "Quiche aux poireaux sans p\xE2te",
      roles: ["repas"],
      min: 40,
      items: [["oeuf", 150], ["lait", 150], ["poireau", 150], ["emmental", 25], ["pain-complet", 80]],
      steps: ["Fais fondre les poireaux 10 minutes.", "M\xE9lange avec les \u0153ufs, le lait et le fromage, puis cuis 25 minutes \xE0 180 \xB0C.", "Sers avec le pain."]
    },
    {
      id: "saumon-riz-edamame",
      name: "Bol de saumon, riz et edamame",
      roles: ["repas"],
      min: 20,
      items: [["riz", 80], ["saumon", 120], ["edamame", 60], ["concombre", 80], ["sauce-soja", 10]],
      steps: ["Fais cuire le riz et les edamame.", "Assemble avec le saumon cuit, le concombre et la sauce soja."]
    },
    {
      id: "saumon-pates-citron",
      name: "P\xE2tes au saumon et citron",
      roles: ["repas", "veille"],
      min: 20,
      items: [["pates", 110], ["saumon", 100], ["creme-legere", 40], ["epinards", 60]],
      steps: ["Fais cuire les p\xE2tes.", "Po\xEAle le saumon en d\xE9s, ajoute la cr\xE8me, les \xE9pinards et du citron."]
    },
    {
      id: "saumon-quinoa-legumes",
      name: "Saumon, quinoa et l\xE9gumes r\xF4tis",
      roles: ["repas"],
      min: 30,
      items: [["quinoa", 75], ["saumon", 120], ["courgette", 100], ["poivron", 100], ["huile-olive", 5]],
      steps: ["R\xF4tis les l\xE9gumes en cubes 20 minutes \xE0 200 \xB0C avec le saumon les 10 derni\xE8res minutes.", "Sers avec le quinoa."]
    },
    {
      id: "cabillaud-curry",
      name: "Curry de cabillaud et riz",
      roles: ["repas"],
      min: 25,
      items: [["riz", 85], ["cabillaud", 140], ["lait-coco", 80], ["epinards", 80], ["tomate", 100]],
      steps: ["Fais mijoter les tomates et le lait de coco avec du curry 10 minutes.", "Ajoute le cabillaud en morceaux et les \xE9pinards, cuis 6 minutes, sers avec le riz."]
    },
    {
      id: "cabillaud-puree-poireau",
      name: "Cabillaud, pur\xE9e et fondue de poireaux",
      roles: ["repas"],
      min: 30,
      items: [["cabillaud", 140], ["pdt", 300], ["poireau", 150], ["lait", 80]],
      steps: ["Fais cuire les pommes de terre et \xE9crase-les avec le lait.", "Fais fondre les poireaux et cuis le cabillaud dessus \xE0 couvert 8 minutes."]
    },
    {
      id: "cabillaud-tacos",
      name: "Tacos de poisson et chou",
      roles: ["repas"],
      min: 20,
      items: [["tortilla-mais", 90], ["cabillaud", 130], ["salade", 50], ["avocat", 40], ["yaourt", 40]],
      steps: ["Po\xEAle le cabillaud avec du paprika et \xE9miette-le.", "Garnis les galettes de poisson, salade, avocat et yaourt."]
    },
    {
      id: "thon-salade-nicoise",
      name: "Salade ni\xE7oise au thon",
      roles: ["repas"],
      min: 20,
      items: [["pdt", 200], ["thon", 100], ["oeuf", 50], ["haricots-verts", 100], ["tomate", 100], ["olives", 20], ["huile-olive", 10]],
      steps: ["Fais cuire les pommes de terre, les haricots et l\u2019\u0153uf.", "Assemble avec le thon, les tomates, les olives et l\u2019huile."]
    },
    {
      id: "thon-wrap",
      name: "Wrap au thon et ma\xEFs",
      roles: ["repas", "recup"],
      min: 10,
      items: [["tortilla", 120], ["thon", 100], ["mais", 50], ["salade", 30], ["fromage-blanc", 40]],
      steps: ["M\xE9lange le thon, le ma\xEFs et le fromage blanc.", "Garnis les galettes avec la salade et roule."]
    },
    {
      id: "thon-riz-curry",
      name: "Riz saut\xE9 au thon et petits pois",
      roles: ["repas", "veille"],
      min: 20,
      items: [["riz", 100], ["thon", 100], ["petits-pois", 80], ["oeuf", 50], ["sauce-soja", 10]],
      steps: ["Fais cuire le riz.", "Fais-le sauter avec les petits pois, l\u2019\u0153uf battu, le thon et la sauce soja."]
    },
    {
      id: "sardines-pdt",
      name: "Sardines, pommes de terre et salade",
      roles: ["repas"],
      min: 20,
      items: [["sardines", 100], ["pdt", 300], ["salade", 60], ["tomate", 100], ["huile-olive", 5]],
      steps: ["Fais cuire les pommes de terre.", "Sers avec les sardines, la salade et les tomates."]
    },
    {
      id: "sardines-pates",
      name: "P\xE2tes aux sardines et tomate",
      roles: ["repas"],
      min: 20,
      items: [["pates", 110], ["sardines", 90], ["sauce-tomate", 150], ["oignon", 40]],
      steps: ["Fais cuire les p\xE2tes.", "Fais revenir l\u2019oignon, ajoute le coulis et les sardines \xE9miett\xE9es 5 minutes."]
    },
    {
      id: "maquereau-boulgour",
      name: "Maquereau, boulgour et betterave",
      roles: ["repas"],
      min: 20,
      items: [["boulgour", 80], ["maquereau", 100], ["betterave", 100], ["salade", 40]],
      steps: ["Fais gonfler le boulgour 10 minutes dans l\u2019eau bouillante.", "Sers avec le maquereau, la betterave en d\xE9s et la salade."]
    },
    {
      id: "truite-pdt-vapeur",
      name: "Truite, pommes de terre vapeur et brocoli",
      roles: ["repas"],
      min: 25,
      items: [["truite", 140], ["pdt", 300], ["brocoli", 150], ["huile-olive", 5]],
      steps: ["Fais cuire les pommes de terre et le brocoli \xE0 la vapeur.", "Cuis la truite 12 minutes au four \xE0 180 \xB0C."]
    },
    {
      id: "poisson-riz-coco",
      name: "Poisson au lait de coco et riz",
      roles: ["repas"],
      min: 25,
      items: [["riz", 85], ["cabillaud", 130], ["lait-coco", 80], ["poivron", 100], ["oignon", 40]],
      steps: ["Fais revenir l\u2019oignon et le poivron, ajoute le lait de coco.", "Pose le poisson dessus et cuis 8 minutes \xE0 couvert, sers avec le riz."]
    },
    {
      id: "saumon-wrap",
      name: "Wrap au saumon et fromage frais",
      roles: ["repas", "recup"],
      min: 10,
      items: [["tortilla", 120], ["saumon", 80], ["fromage-blanc", 50], ["epinards", 30], ["concombre", 60]],
      steps: ["Tartine le fromage blanc, ajoute le saumon, les \xE9pinards et le concombre.", "Roule et coupe en deux."]
    },
    {
      id: "poke-thon",
      name: "Poke bowl thon, mangue et avocat",
      roles: ["repas"],
      min: 20,
      items: [["riz", 80], ["thon", 100], ["mangue", 80], ["avocat", 40], ["edamame", 40], ["sauce-soja", 10]],
      steps: ["Fais cuire le riz et laisse-le ti\xE9dir.", "Dispose dessus le thon, la mangue, l\u2019avocat et les edamame, arrose de sauce soja."]
    },
    {
      id: "gratin-poisson",
      name: "Gratin de poisson et \xE9pinards",
      roles: ["repas"],
      min: 35,
      items: [["cabillaud", 130], ["epinards", 150], ["pdt", 250], ["lait", 100], ["emmental", 20]],
      steps: ["Dispose les pommes de terre cuites en rondelles, les \xE9pinards et le poisson dans un plat.", "Verse le lait, pars\xE8me de fromage et cuis 20 minutes \xE0 200 \xB0C."]
    },
    {
      id: "lasagnes-legumes",
      name: "Lasagnes aux l\xE9gumes et ricotta",
      roles: ["repas"],
      min: 50,
      items: [["pates", 90], ["ricotta", 80], ["courgette", 150], ["sauce-tomate", 150], ["mozzarella", 30]],
      steps: ["Fais revenir la courgette en d\xE9s.", "Monte les couches de feuilles, de coulis, de l\xE9gumes et de ricotta.", "Couvre de mozzarella et cuis 30 minutes \xE0 180 \xB0C."]
    },
    {
      id: "chili-sin-carne",
      name: "Chili sin carne",
      roles: ["repas"],
      min: 30,
      items: [["riz", 80], ["haricots-rouges", 150], ["lentilles", 100], ["sauce-tomate", 150], ["mais", 50], ["poivron", 80]],
      steps: ["Fais revenir le poivron avec du cumin et du paprika.", "Ajoute les haricots, les lentilles, le ma\xEFs et le coulis, laisse mijoter 20 minutes.", "Sers avec le riz."]
    },
    {
      id: "curry-lentilles-patate",
      name: "Curry de lentilles et patate douce",
      roles: ["repas"],
      min: 30,
      items: [["lentilles-corail", 70], ["patate-douce", 200], ["lait-coco", 80], ["epinards", 60], ["riz", 60]],
      steps: ["Fais cuire les lentilles et la patate douce en d\xE9s avec du curry et 300 ml d\u2019eau, 20 minutes.", "Ajoute le lait de coco et les \xE9pinards, sers avec le riz."]
    },
    {
      id: "tofu-saute-brocoli",
      name: "Tofu saut\xE9 au brocoli et riz",
      roles: ["repas"],
      min: 20,
      items: [["riz", 85], ["tofu", 150], ["brocoli", 150], ["sauce-soja", 15], ["graines-courge", 10]],
      steps: ["Fais cuire le riz et le brocoli.", "Dore le tofu en cubes, ajoute le brocoli et la sauce soja."]
    },
    {
      id: "tofu-curry-vert",
      name: "Curry vert de tofu et l\xE9gumes",
      roles: ["repas"],
      min: 25,
      items: [["riz", 80], ["tofu", 140], ["lait-coco", 100], ["haricots-verts", 100], ["courgette", 100]],
      steps: ["Fais revenir les l\xE9gumes avec 1 cuill\xE8re de p\xE2te de curry vert.", "Ajoute le lait de coco et le tofu, laisse mijoter 10 minutes, sers avec le riz."]
    },
    {
      id: "tempeh-bowl",
      name: "Bol de tempeh, patate douce et chou",
      roles: ["repas"],
      min: 30,
      items: [["tempeh", 120], ["patate-douce", 250], ["epinards", 60], ["avocat", 40], ["sauce-soja", 10]],
      steps: ["R\xF4tis la patate douce en cubes 25 minutes \xE0 200 \xB0C.", "Dore le tempeh avec la sauce soja et assemble avec les \xE9pinards et l\u2019avocat."]
    },
    {
      id: "seitan-wok",
      name: "Wok de seitan aux l\xE9gumes",
      roles: ["repas"],
      min: 20,
      items: [["nouilles", 85], ["seitan", 120], ["poivron", 100], ["carotte", 80], ["sauce-soja", 15]],
      steps: ["Fais tremper les nouilles.", "Saisis le seitan et les l\xE9gumes en lani\xE8res, ajoute les nouilles et la sauce soja."]
    },
    {
      id: "falafels-maison",
      name: "Galettes de pois chiches, boulgour et yaourt",
      roles: ["repas"],
      min: 30,
      items: [["pois-chiches", 180], ["boulgour", 60], ["yaourt", 80], ["concombre", 80], ["farine", 15]],
      steps: ["\xC9crase les pois chiches avec la farine, du cumin et des herbes, forme des galettes.", "Dore-les 4 minutes de chaque c\xF4t\xE9.", "Sers avec le boulgour et le yaourt au concombre."]
    },
    {
      id: "shakshuka",
      name: "\u0152ufs \xE0 la tomate et aux poivrons",
      roles: ["repas"],
      min: 25,
      items: [["oeuf", 100], ["sauce-tomate", 200], ["poivron", 150], ["oignon", 50], ["pain-complet", 100]],
      steps: ["Fais revenir l\u2019oignon et le poivron, ajoute le coulis et du cumin, 10 minutes.", "Casse les \u0153ufs dedans et cuis \xE0 couvert 6 minutes, sers avec le pain."]
    },
    {
      id: "gratin-butternut",
      name: "Gratin de p\xE2tes \xE0 la butternut",
      roles: ["repas"],
      min: 40,
      items: [["pates", 95], ["butternut", 200], ["lait", 100], ["emmental", 25], ["epinards", 50]],
      steps: ["Fais cuire les p\xE2tes et la butternut en cubes.", "M\xE9lange avec le lait et les \xE9pinards, pars\xE8me de fromage et gratine 15 minutes \xE0 200 \xB0C."]
    },
    {
      id: "risotto-butternut",
      name: "Risotto \xE0 la courge butternut",
      roles: ["repas", "veille"],
      min: 35,
      items: [["riz", 90], ["butternut", 200], ["parmesan", 15], ["oignon", 40]],
      steps: ["Fais revenir l\u2019oignon et le riz 2 minutes.", "Ajoute la courge en d\xE9s et du bouillon chaud louche par louche pendant 20 minutes.", "Termine avec le parmesan."]
    },
    {
      id: "pates-pesto-haricots",
      name: "P\xE2tes au pesto, haricots verts et pommes de terre",
      roles: ["repas"],
      min: 20,
      items: [["pates", 90], ["pdt", 100], ["haricots-verts", 100], ["pesto", 25], ["parmesan", 10]],
      steps: ["Fais cuire les p\xE2tes avec les pommes de terre en d\xE9s et les haricots.", "M\xE9lange avec le pesto et le parmesan."]
    },
    {
      id: "pates-ricotta-epinards",
      name: "P\xE2tes ricotta et \xE9pinards",
      roles: ["repas"],
      min: 15,
      items: [["pates", 110], ["ricotta", 80], ["epinards", 100], ["parmesan", 10]],
      steps: ["Fais cuire les p\xE2tes.", "M\xE9lange avec la ricotta, les \xE9pinards tomb\xE9s et le parmesan."]
    },
    {
      id: "pates-completes-legumes",
      name: "P\xE2tes compl\xE8tes aux l\xE9gumes du soleil",
      roles: ["repas"],
      min: 25,
      items: [["pates-completes", 100], ["courgette", 100], ["aubergine", 100], ["sauce-tomate", 120], ["feta", 40]],
      steps: ["Fais revenir la courgette et l\u2019aubergine en d\xE9s 10 minutes.", "Ajoute le coulis et m\xE9lange avec les p\xE2tes et la feta."]
    },
    {
      id: "ratatouille-quinoa",
      name: "Ratatouille et quinoa",
      roles: ["repas"],
      min: 35,
      items: [["quinoa", 80], ["courgette", 100], ["aubergine", 100], ["poivron", 100], ["sauce-tomate", 100], ["pois-chiches", 80]],
      steps: ["Fais mijoter les l\xE9gumes en d\xE9s avec le coulis 25 minutes.", "Ajoute les pois chiches et sers avec le quinoa."]
    },
    {
      id: "dahl-epinards-naan",
      name: "Dahl aux \xE9pinards et pain pita",
      roles: ["repas"],
      min: 25,
      items: [["lentilles-corail", 80], ["epinards", 100], ["tomate", 100], ["pita", 60], ["yaourt", 50]],
      steps: ["Fais cuire les lentilles avec les tomates, des \xE9pices et 300 ml d\u2019eau, 15 minutes.", "Ajoute les \xE9pinards et sers avec la pita et le yaourt."]
    },
    {
      id: "burger-haricots",
      name: "Burger de haricots et patate douce",
      roles: ["repas"],
      min: 35,
      items: [["haricots-rouges", 150], ["avoine", 30], ["pain-complet", 80], ["patate-douce", 200], ["salade", 30]],
      steps: ["\xC9crase les haricots avec les flocons et des \xE9pices, forme des galettes.", "Dore-les et sers dans le pain avec la salade et la patate douce r\xF4tie."]
    },
    {
      id: "omelette-pdt-champignons",
      name: "Omelette champignons et pommes de terre",
      roles: ["repas"],
      min: 25,
      items: [["oeuf", 150], ["pdt", 250], ["champignons", 100], ["salade", 50]],
      steps: ["Fais sauter les pommes de terre en d\xE9s puis les champignons.", "Verse les \u0153ufs battus et cuis \xE0 couvert, sers avec la salade."]
    },
    {
      id: "soupe-lentilles-pain",
      name: "Soupe de lentilles, carottes et pain",
      roles: ["repas"],
      min: 30,
      items: [["lentilles-corail", 70], ["carotte", 150], ["oignon", 50], ["pain-complet", 100], ["yaourt", 40]],
      steps: ["Fais cuire les lentilles, les carottes et l\u2019oignon dans 600 ml d\u2019eau, 20 minutes.", "Mixe et sers avec le yaourt et le pain."]
    },
    {
      id: "soupe-pois-chiches",
      name: "Soupe de pois chiches et tomate",
      roles: ["repas"],
      min: 25,
      items: [["pois-chiches", 160], ["sauce-tomate", 200], ["epinards", 60], ["pain-complet", 80], ["feta", 30]],
      steps: ["Fais mijoter les pois chiches dans le coulis et 300 ml d\u2019eau avec du cumin, 15 minutes.", "Ajoute les \xE9pinards, sers avec la feta et le pain."]
    },
    {
      id: "veloute-butternut",
      name: "Velout\xE9 de butternut, tartines au fromage",
      roles: ["repas"],
      min: 30,
      items: [["butternut", 300], ["lait", 100], ["pain-complet", 100], ["emmental", 30], ["pois-chiches", 80]],
      steps: ["Fais cuire la courge en cubes 20 minutes dans un peu d\u2019eau, puis mixe avec le lait.", "Sers avec les tartines gratin\xE9es et les pois chiches grill\xE9s."]
    },
    {
      id: "salade-lentilles-chevre",
      name: "Salade de lentilles, ch\xE8vre et noix",
      roles: ["repas"],
      min: 15,
      items: [["lentilles", 200], ["chevre", 40], ["noix", 15], ["salade", 50], ["pain-complet", 80], ["huile-olive", 5]],
      steps: ["M\xE9lange les lentilles, la salade et la vinaigrette.", "Ajoute le ch\xE8vre \xE9miett\xE9 et les noix, sers avec le pain."]
    },
    {
      id: "salade-quinoa-feta",
      name: "Salade de quinoa, feta et concombre",
      roles: ["repas"],
      min: 20,
      items: [["quinoa", 80], ["feta", 50], ["concombre", 100], ["tomate", 100], ["pois-chiches", 80], ["huile-olive", 10]],
      steps: ["Fais cuire le quinoa et laisse-le refroidir.", "M\xE9lange avec les l\xE9gumes, les pois chiches, la feta et l\u2019huile."],
      tip: "Se garde 2 jours au frais : pratique pour le midi."
    },
    {
      id: "taboule-pois-chiches",
      name: "Taboul\xE9 aux pois chiches",
      roles: ["repas"],
      min: 20,
      items: [["semoule", 85], ["pois-chiches", 100], ["tomate", 100], ["concombre", 80], ["huile-olive", 10]],
      steps: ["Fais gonfler la semoule \xE0 l\u2019eau bouillante.", "M\xE9lange avec les l\xE9gumes en d\xE9s, les pois chiches, l\u2019huile, du citron et de la menthe."]
    },
    {
      id: "pizza-maison",
      name: "Pizza maison l\xE9gumes et mozzarella",
      roles: ["repas"],
      min: 30,
      items: [["pita", 120], ["sauce-tomate", 80], ["mozzarella", 60], ["champignons", 80], ["poivron", 60]],
      steps: ["\xC9tale le coulis sur les pains pita.", "Garnis de l\xE9gumes et de mozzarella et cuis 10 minutes \xE0 220 \xB0C."]
    },
    {
      id: "gnocchi-pesto",
      name: "Gnocchis po\xEAl\xE9s au pesto et tomates",
      roles: ["repas", "veille"],
      min: 15,
      items: [["gnocchi", 250], ["pesto", 20], ["tomate", 120], ["mozzarella", 40]],
      steps: ["Fais dorer les gnocchis \xE0 la po\xEAle 6 \xE0 8 minutes.", "Ajoute les tomates, le pesto et la mozzarella."]
    },
    {
      id: "polenta-champignons",
      name: "Polenta grill\xE9e et po\xEAl\xE9e de champignons",
      roles: ["repas"],
      min: 30,
      items: [["polenta", 80], ["champignons", 200], ["oeuf", 50], ["parmesan", 15], ["salade", 40]],
      steps: ["Cuis la polenta, \xE9tale-la et laisse prendre, puis grille des parts.", "Sers avec les champignons po\xEAl\xE9s, l\u2019\u0153uf et le parmesan."]
    },
    {
      id: "haricots-blancs-tomate",
      name: "Haricots blancs \xE0 la tomate et \u0153ufs",
      roles: ["repas"],
      min: 20,
      items: [["haricots-blancs", 200], ["sauce-tomate", 150], ["oeuf", 100], ["pain-complet", 80]],
      steps: ["Fais mijoter les haricots dans le coulis avec du paprika 10 minutes.", "Ajoute les \u0153ufs poch\xE9s et sers avec le pain."]
    },
    {
      id: "wrap-houmous-legumes",
      name: "Wrap houmous et l\xE9gumes grill\xE9s",
      roles: ["repas", "recup"],
      min: 20,
      items: [["tortilla", 120], ["pois-chiches", 120], ["courgette", 100], ["poivron", 80], ["huile-olive", 5]],
      steps: ["Mixe les pois chiches avec l\u2019huile et du citron.", "Grille les l\xE9gumes et garnis les galettes."]
    },
    {
      id: "riz-haricots-avocat",
      name: "Riz, haricots noirs et avocat",
      roles: ["repas"],
      min: 20,
      items: [["riz", 85], ["haricots-rouges", 150], ["avocat", 50], ["mais", 50], ["tomate", 80]],
      steps: ["Fais cuire le riz.", "R\xE9chauffe les haricots avec du cumin et sers avec le ma\xEFs, la tomate et l\u2019avocat."]
    },
    {
      id: "tofu-nouilles-cacahuete",
      name: "Nouilles sauce cacahu\xE8te et tofu",
      roles: ["repas"],
      min: 20,
      items: [["nouilles", 90], ["tofu", 130], ["carotte", 80], ["concombre", 80], ["beurre-cacahuete", 20], ["sauce-soja", 10]],
      steps: ["Fais tremper les nouilles.", "D\xE9laie le beurre de cacahu\xE8te avec la sauce soja et un peu d\u2019eau.", "M\xE9lange avec le tofu dor\xE9 et les l\xE9gumes en julienne."]
    },
    {
      id: "gratin-chou-fleur",
      name: "Gratin de chou-fleur, pommes de terre et \u0153ufs",
      roles: ["repas"],
      min: 40,
      items: [["chou-fleur", 200], ["pdt", 200], ["oeuf", 100], ["lait", 100], ["emmental", 25]],
      steps: ["Fais cuire le chou-fleur et les pommes de terre \xE0 la vapeur.", "Couvre des \u0153ufs battus avec le lait, pars\xE8me de fromage et gratine 20 minutes \xE0 200 \xB0C."]
    },
    {
      id: "curry-pois-chiches-chou-fleur",
      name: "Curry de chou-fleur et pois chiches",
      roles: ["repas"],
      min: 30,
      items: [["riz", 80], ["chou-fleur", 200], ["pois-chiches", 150], ["lait-coco", 80], ["sauce-tomate", 100]],
      steps: ["Fais revenir le chou-fleur en bouquets avec du curry.", "Ajoute les pois chiches, le coulis et le lait de coco, laisse mijoter 15 minutes, sers avec le riz."]
    },
    {
      id: "buddha-bowl-edamame",
      name: "Bol de riz complet, edamame et l\xE9gumes",
      roles: ["repas"],
      min: 30,
      items: [["riz-complet", 80], ["edamame", 80], ["carotte", 80], ["avocat", 40], ["oeuf", 50], ["sauce-soja", 10]],
      steps: ["Fais cuire le riz complet 25 minutes.", "Assemble avec les edamame, la carotte r\xE2p\xE9e, l\u2019avocat et l\u2019\u0153uf mollet."]
    },
    {
      id: "pdt-farcies",
      name: "Pommes de terre au four, cottage et haricots",
      roles: ["repas"],
      min: 50,
      items: [["pdt", 350], ["cottage", 100], ["haricots-blancs", 100], ["salade", 50]],
      steps: ["Cuis les pommes de terre enti\xE8res 45 minutes \xE0 200 \xB0C.", "Ouvre-les et garnis de cottage et de haricots, sers avec la salade."]
    },
    {
      id: "galettes-sarrasin-legumes",
      name: "Galettes de sarrasin aux champignons et \u0153uf",
      roles: ["repas"],
      min: 25,
      items: [["sarrasin", 70], ["oeuf", 50], ["champignons", 120], ["emmental", 20], ["salade", 40]],
      steps: ["M\xE9lange la farine avec 150 ml d\u2019eau et une pinc\xE9e de sel.", "Cuis les galettes et garnis-les de champignons, d\u2019\u0153uf et de fromage."]
    },
    {
      id: "soupe-miso-nouilles",
      name: "Soupe de nouilles au tofu et l\xE9gumes",
      roles: ["repas", "recup"],
      min: 20,
      items: [["nouilles", 80], ["tofu", 120], ["epinards", 60], ["champignons", 80], ["sauce-soja", 15]],
      steps: ["Porte \xE0 fr\xE9missement 500 ml d\u2019eau avec la sauce soja et du gingembre.", "Ajoute les nouilles, les champignons, le tofu et les \xE9pinards, 5 minutes."]
    },
    {
      id: "pates-lentilles-bolo",
      name: "P\xE2tes \xE0 la bolognaise de lentilles",
      roles: ["repas"],
      min: 30,
      items: [["pates", 100], ["lentilles", 150], ["sauce-tomate", 150], ["carotte", 60], ["oignon", 40]],
      steps: ["Fais revenir l\u2019oignon et la carotte r\xE2p\xE9e.", "Ajoute les lentilles et le coulis, laisse mijoter 15 minutes, sers sur les p\xE2tes."]
    },
    {
      id: "chakchouka-pois-chiches",
      name: "Po\xEAl\xE9e de pois chiches, \xE9pinards et \u0153uf",
      roles: ["repas"],
      min: 15,
      items: [["pois-chiches", 180], ["epinards", 100], ["oeuf", 50], ["pain-complet", 80], ["tomate", 80]],
      steps: ["Fais revenir les pois chiches avec du paprika, ajoute les \xE9pinards et la tomate.", "Casse l\u2019\u0153uf par-dessus, couvre 4 minutes et sers avec le pain."]
    },
    {
      id: "salade-pdt-oeuf",
      name: "Salade de pommes de terre, \u0153uf et haricots verts",
      roles: ["repas"],
      min: 25,
      items: [["pdt", 300], ["oeuf", 100], ["haricots-verts", 100], ["yaourt", 50], ["salade", 40]],
      steps: ["Fais cuire les pommes de terre, les haricots et les \u0153ufs.", "M\xE9lange avec le yaourt, de la moutarde et des herbes."]
    },
    {
      id: "couscous-legumes-vege",
      name: "Couscous v\xE9g\xE9tarien aux pois chiches",
      roles: ["repas"],
      min: 35,
      items: [["semoule", 90], ["pois-chiches", 120], ["carotte", 100], ["courgette", 100], ["raisins-secs", 15]],
      steps: ["Fais mijoter les l\xE9gumes et les pois chiches dans un bouillon \xE9pic\xE9 20 minutes.", "Gonfle la semoule et sers avec les raisins secs."]
    },
    {
      id: "quesadillas",
      name: "Quesadillas haricots et fromage",
      roles: ["repas"],
      min: 15,
      items: [["tortilla", 120], ["haricots-rouges", 120], ["emmental", 30], ["poivron", 60], ["salade", 40]],
      steps: ["Garnis une galette de haricots \xE9cras\xE9s, de poivron et de fromage, couvre d\u2019une autre.", "Dore 3 minutes de chaque c\xF4t\xE9 et sers avec la salade."]
    },
    {
      id: "riz-poulet-veille",
      name: "Riz blanc, poulet et courgette",
      roles: ["veille", "repas"],
      min: 20,
      items: [["riz", 150], ["poulet", 100], ["courgette", 80], ["huile-olive", 5]],
      steps: ["Fais cuire le riz.", "Po\xEAle le poulet et la courgette pel\xE9e en d\xE9s."],
      tip: "Peu de fibres et de graisses : se dig\xE8re bien la veille d\u2019une course."
    },
    {
      id: "pates-parmesan-veille",
      name: "P\xE2tes au beurre et parmesan, jambon",
      roles: ["veille"],
      min: 15,
      items: [["pates", 150], ["parmesan", 15], ["jambon", 50], ["huile-olive", 5]],
      steps: ["Fais cuire les p\xE2tes.", "M\xE9lange avec le parmesan, le jambon en lani\xE8res et l\u2019huile."]
    },
    {
      id: "gnocchi-veille",
      name: "Gnocchis \xE0 la sauce tomate douce",
      roles: ["veille"],
      min: 15,
      items: [["gnocchi", 350], ["sauce-tomate", 150], ["parmesan", 10]],
      steps: ["Fais cuire les gnocchis jusqu\u2019\xE0 ce qu\u2019ils remontent.", "M\xE9lange avec le coulis chaud et le parmesan."]
    },
    {
      id: "pdt-poisson-veille",
      name: "Pur\xE9e et poisson blanc",
      roles: ["veille", "repas"],
      min: 25,
      items: [["pdt", 400], ["cabillaud", 110], ["lait", 100]],
      steps: ["Fais cuire les pommes de terre et \xE9crase-les avec le lait.", "Cuis le poisson \xE0 la vapeur 8 minutes."]
    },
    {
      id: "nouilles-veille",
      name: "Nouilles de riz, \u0153uf et sauce soja",
      roles: ["veille"],
      min: 15,
      items: [["nouilles", 140], ["oeuf", 50], ["sauce-soja", 15], ["carotte", 50]],
      steps: ["Fais tremper les nouilles.", "Fais-les sauter avec l\u2019\u0153uf battu, la carotte r\xE2p\xE9e et la sauce soja."]
    },
    {
      id: "semoule-poulet-veille",
      name: "Semoule, poulet et carottes fondantes",
      roles: ["veille", "repas"],
      min: 25,
      items: [["semoule", 130], ["poulet", 100], ["carotte", 120], ["huile-olive", 5]],
      steps: ["Fais cuire les carottes en rondelles 15 minutes.", "Gonfle la semoule, po\xEAle le poulet et m\xE9lange."]
    },
    {
      id: "risotto-veille",
      name: "Risotto au parmesan",
      roles: ["veille"],
      min: 30,
      items: [["riz", 140], ["parmesan", 20], ["oignon", 30], ["dinde", 80]],
      steps: ["Fais revenir l\u2019oignon et le riz, ajoute le bouillon louche par louche 18 minutes.", "Termine avec le parmesan et la dinde po\xEAl\xE9e."]
    },
    {
      id: "pain-pates-tomate-veille",
      name: "P\xE2tes \xE0 la tomate et tartine de pain blanc",
      roles: ["veille"],
      min: 15,
      items: [["pates", 130], ["sauce-tomate", 150], ["pain-blanc", 50], ["parmesan", 10]],
      steps: ["Fais cuire les p\xE2tes et r\xE9chauffe le coulis.", "Sers avec le parmesan et le pain."]
    },
    {
      id: "riz-cantonais-veille",
      name: "Riz cantonais l\xE9ger",
      roles: ["veille", "repas"],
      min: 20,
      items: [["riz", 140], ["oeuf", 50], ["jambon", 40], ["petits-pois", 50], ["sauce-soja", 10]],
      steps: ["Fais cuire le riz la veille ou laisse-le refroidir.", "Fais-le sauter avec l\u2019\u0153uf, le jambon, les petits pois et la sauce soja."]
    },
    {
      id: "crepes-veille",
      name: "Cr\xEApes au sucre et compote",
      roles: ["veille", "collation"],
      min: 20,
      items: [["farine", 70], ["lait", 150], ["oeuf", 50], ["compote", 150], ["miel", 15]],
      steps: ["M\xE9lange la farine, le lait et l\u2019\u0153uf.", "Cuis les cr\xEApes et sers avec la compote et le miel."]
    },
    {
      id: "compote-biscuits",
      name: "Compote et biscuits secs",
      roles: ["avant", "collation"],
      min: 1,
      items: [["compote", 100], ["petit-beurre", 25]],
      steps: ["Mange la compote et les biscuits 45 \xE0 60 minutes avant."]
    },
    {
      id: "pain-epices-banane",
      name: "Pain d\u2019\xE9pices et banane",
      roles: ["avant", "collation"],
      min: 1,
      items: [["pain-epices", 40], ["banane", 120]],
      steps: ["Mange-les 1 heure avant la s\xE9ance."]
    },
    {
      id: "dattes-eau",
      name: "Dattes et verre d\u2019eau",
      roles: ["avant"],
      min: 1,
      items: [["dattes", 40], ["eau", 250]],
      steps: ["Mange 4 \xE0 5 dattes 30 \xE0 45 minutes avant et bois un verre d\u2019eau."]
    },
    {
      id: "tartine-miel",
      name: "Tartine de pain blanc au miel",
      roles: ["avant"],
      min: 2,
      items: [["pain-blanc", 60], ["miel", 20]],
      steps: ["Tartine le miel sur le pain."]
    },
    {
      id: "riz-souffle-confiture",
      name: "Galettes de riz et confiture",
      roles: ["avant", "pendant"],
      min: 2,
      items: [["galettes-riz", 24], ["confiture", 30]],
      steps: ["Tartine la confiture sur les galettes."]
    },
    {
      id: "yaourt-miel-avant",
      name: "Petit yaourt au miel et banane",
      roles: ["avant"],
      min: 2,
      items: [["yaourt", 125], ["miel", 15], ["banane", 80]],
      steps: ["M\xE9lange et mange 1 heure avant la s\xE9ance."]
    },
    {
      id: "jus-biscuits",
      name: "Jus d\u2019orange et biscuits secs",
      roles: ["avant"],
      min: 1,
      items: [["jus-orange", 250], ["petit-beurre", 20]],
      steps: ["Bois le jus et mange les biscuits 45 minutes avant."]
    },
    {
      id: "cornflakes-avant",
      name: "Petit bol de p\xE9tales de ma\xEFs",
      roles: ["avant"],
      min: 2,
      items: [["cornflakes", 40], ["lait", 150]],
      steps: ["Verse le lait sur les p\xE9tales, 1 \xE0 2 heures avant."]
    },
    {
      id: "lait-banane-recup",
      name: "Lait frapp\xE9 banane et cacao",
      roles: ["recup"],
      min: 3,
      items: [["lait", 350], ["banane", 120], ["cacao", 10], ["avoine", 20]],
      steps: ["Mixe tout et bois dans l\u2019heure qui suit la s\xE9ance."]
    },
    {
      id: "skyr-fruits-recup",
      name: "Skyr, kiwi et galettes de riz",
      roles: ["recup", "collation"],
      min: 3,
      items: [["skyr", 200], ["kiwi", 150], ["galettes-riz", 24], ["miel", 10]],
      steps: ["M\xE9lange le skyr et le miel, ajoute les kiwis et mange les galettes \xE0 c\xF4t\xE9."]
    },
    {
      id: "sandwich-thon-recup",
      name: "Sandwich thon et \u0153uf",
      roles: ["recup", "repas"],
      min: 10,
      items: [["pain-complet", 100], ["thon", 80], ["oeuf", 50], ["salade", 30]],
      steps: ["\xC9crase l\u2019\u0153uf dur avec le thon.", "Garnis le pain avec la salade."]
    },
    {
      id: "riz-au-lait-recup",
      name: "Riz au lait et fruits rouges",
      roles: ["recup", "collation"],
      min: 25,
      items: [["riz", 50], ["lait", 300], ["fruits-rouges", 100], ["miel", 15]],
      steps: ["Fais cuire le riz dans le lait 20 minutes en remuant.", "Sers avec les fruits rouges et le miel."],
      tip: "Se pr\xE9pare d\u2019avance pour 2 jours."
    },
    {
      id: "bagel-oeuf-recup",
      name: "Pain, \u0153ufs brouill\xE9s et jus d\u2019orange",
      roles: ["recup"],
      min: 10,
      items: [["pain-complet", 80], ["oeuf", 100], ["jus-orange", 200]],
      steps: ["Brouille les \u0153ufs \xE0 feu doux.", "Sers avec le pain grill\xE9 et le jus."]
    },
    {
      id: "smoothie-cottage",
      name: "Smoothie fruits rouges et cottage",
      roles: ["recup"],
      min: 5,
      items: [["fruits-rouges", 150], ["cottage", 100], ["lait", 200], ["banane", 100]],
      steps: ["Mixe tout jusqu\u2019\xE0 obtenir une texture lisse."]
    },
    {
      id: "pomme-amandes",
      name: "Pomme et amandes",
      roles: ["collation"],
      min: 1,
      items: [["pomme", 150], ["amandes", 20]],
      steps: ["\xC0 emporter : une pomme et une petite poign\xE9e d\u2019amandes."]
    },
    {
      id: "banane-beurre-amande",
      name: "Banane et pur\xE9e d\u2019amande",
      roles: ["collation", "avant"],
      min: 1,
      items: [["banane", 120], ["puree-amande", 15]],
      steps: ["Trempe la banane dans la pur\xE9e d\u2019amande."]
    },
    {
      id: "cottage-ananas",
      name: "Cottage cheese et ananas",
      roles: ["collation", "recup"],
      min: 2,
      items: [["cottage", 150], ["ananas", 100]],
      steps: ["M\xE9lange le cottage cheese et l\u2019ananas en morceaux."]
    },
    {
      id: "yaourt-noix-miel",
      name: "Yaourt, noix et miel",
      roles: ["collation"],
      min: 2,
      items: [["yaourt", 150], ["noix", 15], ["miel", 10]],
      steps: ["Verse le miel et les noix sur le yaourt."]
    },
    {
      id: "edamame-sel",
      name: "Edamame au sel",
      roles: ["collation"],
      min: 6,
      items: [["edamame", 120], ["sel", 1]],
      steps: ["Fais cuire les edamame 5 minutes et sale l\xE9g\xE8rement."]
    },
    {
      id: "tartine-ricotta-tomate",
      name: "Tartine ricotta et tomate",
      roles: ["collation"],
      min: 3,
      items: [["pain-complet", 50], ["ricotta", 50], ["tomate", 80]],
      steps: ["Tartine la ricotta, ajoute la tomate, du sel et du poivre."]
    },
    {
      id: "carottes-houmous",
      name: "B\xE2tonnets de carotte et houmous",
      roles: ["collation"],
      min: 5,
      items: [["carotte", 120], ["pois-chiches", 80], ["huile-olive", 5]],
      steps: ["Mixe les pois chiches avec l\u2019huile et du citron, trempe les carottes."]
    },
    {
      id: "abricots-noisettes",
      name: "Abricots secs et noisettes",
      roles: ["collation", "pendant"],
      min: 1,
      items: [["abricots-secs", 40], ["noisettes", 15]],
      steps: ["M\xE9lange dans une petite bo\xEEte \xE0 emporter."]
    },
    {
      id: "muffin-banane",
      name: "Muffins banane et avoine",
      roles: ["collation", "avant"],
      min: 30,
      items: [["avoine", 40], ["banane", 100], ["oeuf", 25], ["lait", 40], ["miel", 10]],
      steps: ["Mixe tous les ingr\xE9dients et verse dans des moules.", "Cuis 20 minutes \xE0 180 \xB0C."],
      tip: "Une portion = 2 muffins ; se cong\xE8le bien."
    },
    {
      id: "barres-cereales",
      name: "Barres de c\xE9r\xE9ales maison",
      roles: ["collation", "pendant"],
      min: 30,
      items: [["avoine", 40], ["dattes", 30], ["beurre-cacahuete", 10], ["raisins-secs", 15]],
      steps: ["Mixe les dattes avec le beurre de cacahu\xE8te, ajoute les flocons et les raisins.", "Tasse dans un moule et laisse prendre au frais, puis coupe en barres."],
      tip: "Une portion = 2 barres ; \xE0 pr\xE9parer pour la semaine."
    },
    {
      id: "poire-chocolat",
      name: "Poire et carr\xE9 de chocolat noir",
      roles: ["collation"],
      min: 1,
      items: [["poire", 160], ["chocolat", 10]],
      steps: ["Une poire et un carr\xE9 de chocolat noir."]
    },
    {
      id: "oeufs-durs-pain",
      name: "\u0152ufs durs et galettes de riz",
      roles: ["collation"],
      min: 10,
      items: [["oeuf", 100], ["galettes-riz", 16], ["tomate", 80]],
      steps: ["Fais cuire les \u0153ufs 9 minutes, \xE9cale-les et sers avec les galettes et la tomate."]
    },
    {
      id: "pates-fruits-effort",
      name: "P\xE2tes de fruits",
      roles: ["pendant"],
      min: 1,
      items: [["pate-fruits", 40]],
      steps: ["Emporte 3 \xE0 4 p\xE2tes de fruits et prends-en une toutes les 20 minutes."],
      tip: "Environ 30 g de glucides : de quoi tenir une heure."
    },
    {
      id: "boisson-sirop-effort",
      name: "Boisson d\u2019effort au sirop d\u2019\xE9rable",
      roles: ["pendant"],
      min: 2,
      items: [["eau", 600], ["sirop-erable", 50], ["sel", 1]],
      steps: ["M\xE9lange l\u2019eau, le sirop et une pinc\xE9e de sel dans un bidon."],
      tip: "Environ 35 g de glucides par bidon."
    },
    {
      id: "dattes-effort",
      name: "Dattes \xE0 emporter",
      roles: ["pendant"],
      min: 1,
      items: [["dattes", 40]],
      steps: ["Emporte 5 dattes d\xE9noyaut\xE9es et mange-en une toutes les 15 minutes."]
    },
    {
      id: "pain-epices-effort",
      name: "Pain d\u2019\xE9pices en cubes",
      roles: ["pendant"],
      min: 2,
      items: [["pain-epices", 40]],
      steps: ["Coupe deux tranches en cubes et emporte-les dans une petite poche."]
    },
    {
      id: "salade-riz-thon-oeuf",
      name: "Salade de riz, thon, \u0153uf et poivron",
      roles: ["repas", "recup"],
      min: 20,
      items: [["riz", 80], ["thon", 90], ["oeuf", 50], ["poivron", 80], ["mais", 40], ["huile-olive", 10]],
      steps: ["Fais cuire le riz et l\u2019\u0153uf, laisse refroidir.", "M\xE9lange avec le thon, le poivron en d\xE9s, le ma\xEFs et l\u2019huile."],
      tip: "Se garde 2 jours au frais : pratique pour le midi."
    }
  ];

  // ../../carnet-de-coach/app/src/core/foods.ts
  var BASE_FOODS = {
    avoine: { name: "Flocons d\u2019avoine", C: 58, P: 13, F: 7, flags: ["gluten"], sub: ["avoine-sg"] },
    "avoine-sg": { name: "Flocons d\u2019avoine sans gluten", C: 58, P: 13, F: 7 },
    lait: { name: "Lait demi-\xE9cr\xE9m\xE9", C: 4.8, P: 3.3, F: 1.6, flags: ["lait", "lactose"], sub: ["lait-sl", "soja-boisson", "avoine-boisson"], ml: true },
    "lait-sl": { name: "Lait sans lactose", C: 4.8, P: 3.3, F: 1.6, flags: ["lait"], ml: true },
    "soja-boisson": { name: "Boisson soja enrichie en calcium", C: 2.5, P: 3.3, F: 1.8, flags: ["soja"], sub: ["avoine-boisson"], ml: true },
    "avoine-boisson": { name: "Boisson \xE0 l\u2019avoine enrichie en calcium", C: 7, P: 1, F: 1.5, ml: true },
    yaourt: { name: "Yaourt nature", C: 4.5, P: 4, F: 1.5, flags: ["lait", "lactose"], sub: ["yaourt-sl", "yaourt-soja", "yaourt-coco"] },
    "yaourt-sl": { name: "Yaourt sans lactose", C: 4.5, P: 4, F: 1.5, flags: ["lait"] },
    "yaourt-soja": { name: "Yaourt au soja", C: 2, P: 4, F: 2, flags: ["soja"], sub: ["yaourt-coco"] },
    "yaourt-coco": { name: "Yaourt v\xE9g\xE9tal coco", C: 8, P: 1, F: 6 },
    skyr: { name: "Skyr", C: 4, P: 11, F: 0.2, flags: ["lait", "lactose"], sub: ["skyr-sl", "yaourt-soja", "yaourt-coco"] },
    "skyr-sl": { name: "Skyr sans lactose", C: 4, P: 11, F: 0.2, flags: ["lait"] },
    "fromage-blanc": { name: "Fromage blanc", C: 4, P: 8, F: 0.2, flags: ["lait", "lactose"], sub: ["skyr-sl", "yaourt-soja", "yaourt-coco"] },
    feta: { name: "Feta", C: 1, P: 14, F: 21, flags: ["lait", "lactose"], sub: ["parmesan", "tofu"] },
    mozzarella: { name: "Mozzarella", C: 1, P: 18, F: 17, flags: ["lait", "lactose"], sub: ["mozza-sl", "tofu"] },
    "mozza-sl": { name: "Mozzarella sans lactose", C: 1, P: 18, F: 17, flags: ["lait"], sub: ["tofu"] },
    parmesan: { name: "Parmesan", C: 0, P: 35, F: 28, flags: ["lait"], sub: ["levure"] },
    emmental: { name: "Emmental r\xE2p\xE9", C: 0, P: 28, F: 29, flags: ["lait"], sub: ["levure"] },
    levure: { name: "Levure malt\xE9e", C: 36, P: 50, F: 4 },
    oeuf: { name: "\u0152uf", C: 0.7, P: 13, F: 10, flags: ["oeuf"], sub: ["tofu-soyeux", "pois-chiches"], piece: [50, "\u0153uf"] },
    "tofu-soyeux": { name: "Tofu soyeux", C: 2, P: 5, F: 3, flags: ["soja"], sub: ["pois-chiches"] },
    tofu: { name: "Tofu ferme", C: 2, P: 15, F: 8, flags: ["soja"], sub: ["pois-chiches"] },
    tempeh: { name: "Tempeh", C: 9, P: 19, F: 11, flags: ["soja"], sub: ["pois-chiches"] },
    poulet: { name: "Filet de poulet", C: 0, P: 23, F: 1.5, flags: ["viande"], sub: ["tofu", "tempeh", "pois-chiches"] },
    dinde: { name: "Escalope de dinde", C: 0, P: 22, F: 2, flags: ["viande"], sub: ["tofu", "pois-chiches"] },
    boeuf: { name: "B\u0153uf hach\xE9 5 %", C: 0, P: 21, F: 5, flags: ["viande"], sub: ["hache-vegetal", "lentilles"] },
    "hache-vegetal": { name: "Hach\xE9 v\xE9g\xE9tal au soja", C: 4, P: 18, F: 8, flags: ["soja"], sub: ["lentilles"] },
    jambon: { name: "Jambon cuit", C: 1, P: 21, F: 3, flags: ["viande", "porc"], sub: ["dinde-tranches", "tofu"] },
    "dinde-tranches": { name: "Blanc de dinde en tranches", C: 1, P: 20, F: 2, flags: ["viande"], sub: ["tofu"] },
    saumon: { name: "Saumon", C: 0, P: 20, F: 13, flags: ["poisson"], sub: ["tofu", "pois-chiches"] },
    thon: { name: "Thon au naturel", C: 0, P: 25, F: 1, flags: ["poisson"], sub: ["pois-chiches"] },
    cabillaud: { name: "Cabillaud", C: 0, P: 18, F: 0.7, flags: ["poisson"], sub: ["tofu", "pois-chiches"] },
    "pain-complet": { name: "Pain complet", C: 41, P: 9, F: 3, flags: ["gluten"], sub: ["pain-sg"] },
    "pain-blanc": { name: "Pain blanc", C: 50, P: 8, F: 1.5, flags: ["gluten"], sub: ["pain-sg"] },
    "pain-sg": { name: "Pain sans gluten", C: 45, P: 3, F: 5 },
    tortilla: { name: "Tortilla de bl\xE9", C: 50, P: 8, F: 6, flags: ["gluten"], sub: ["tortilla-mais"], piece: [60, "galette"] },
    "tortilla-mais": { name: "Tortilla de ma\xEFs", C: 45, P: 6, F: 3, piece: [30, "galette"] },
    pita: { name: "Pain pita", C: 55, P: 9, F: 1.2, flags: ["gluten"], sub: ["galettes-riz"], piece: [60, "pain"] },
    "galettes-riz": { name: "Galettes de riz souffl\xE9", C: 80, P: 8, F: 3, piece: [8, "galette"] },
    pates: { name: "P\xE2tes (poids sec)", C: 70, P: 12, F: 1.5, flags: ["gluten"], sub: ["pates-sg"] },
    "pates-sg": { name: "P\xE2tes sans gluten (poids sec)", C: 78, P: 7, F: 1.5 },
    nouilles: { name: "Nouilles de riz (poids sec)", C: 80, P: 6, F: 1 },
    riz: { name: "Riz (poids sec)", C: 78, P: 8, F: 1 },
    quinoa: { name: "Quinoa (poids sec)", C: 64, P: 14, F: 6 },
    semoule: { name: "Semoule de bl\xE9 (poids sec)", C: 72, P: 12, F: 1.5, flags: ["gluten"], sub: ["quinoa"] },
    gnocchi: { name: "Gnocchis", C: 33, P: 4, F: 0.5, flags: ["gluten"], sub: ["pdt"] },
    sarrasin: { name: "Farine de sarrasin", C: 70, P: 13, F: 3 },
    farine: { name: "Farine de bl\xE9", C: 72, P: 10, F: 1.5, flags: ["gluten"], sub: ["sarrasin"] },
    pdt: { name: "Pommes de terre", C: 17, P: 2, F: 0.1 },
    "patate-douce": { name: "Patate douce", C: 20, P: 1.6, F: 0.1 },
    lentilles: { name: "Lentilles vertes cuites", C: 20, P: 9, F: 0.4 },
    "lentilles-corail": { name: "Lentilles corail (poids sec)", C: 50, P: 24, F: 1.5 },
    "pois-chiches": { name: "Pois chiches cuits", C: 16, P: 7, F: 2.6 },
    "haricots-rouges": { name: "Haricots rouges cuits", C: 14, P: 8, F: 0.5 },
    mais: { name: "Ma\xEFs doux", C: 19, P: 3, F: 1.2 },
    banane: { name: "Banane", C: 20, P: 1.1, F: 0.3, piece: [120, "banane"] },
    pomme: { name: "Pomme", C: 12, P: 0.3, F: 0.2, piece: [150, "pomme"] },
    "fruits-rouges": { name: "Fruits rouges (frais ou surgel\xE9s)", C: 10, P: 1, F: 0.3 },
    dattes: { name: "Dattes", C: 66, P: 2, F: 0.4, piece: [8, "datte"] },
    "raisins-secs": { name: "Raisins secs", C: 66, P: 3, F: 0.5 },
    "jus-orange": { name: "Jus d\u2019orange", C: 10, P: 0.7, F: 0.2, ml: true },
    confiture: { name: "Confiture", C: 60, P: 0.4, F: 0 },
    miel: { name: "Miel", C: 82, P: 0.3, F: 0, flags: ["miel"], sub: ["sirop-erable"] },
    "sirop-erable": { name: "Sirop d\u2019\xE9rable", C: 67, P: 0, F: 0 },
    cacao: { name: "Cacao en poudre non sucr\xE9", C: 12, P: 20, F: 11 },
    chocolat: { name: "Chocolat noir 70 %", C: 30, P: 8, F: 43 },
    "beurre-cacahuete": { name: "Beurre de cacahu\xE8te", C: 16, P: 25, F: 50, flags: ["arachide"], sub: ["puree-amande", "puree-tournesol"] },
    "puree-amande": { name: "Pur\xE9e d\u2019amande", C: 10, P: 21, F: 55, flags: ["noix"], sub: ["puree-tournesol"] },
    "puree-tournesol": { name: "Pur\xE9e de graines de tournesol", C: 20, P: 20, F: 50 },
    amandes: { name: "Amandes", C: 10, P: 21, F: 50, flags: ["noix"], sub: ["graines-courge"] },
    "graines-courge": { name: "Graines de courge", C: 10, P: 30, F: 49 },
    chia: { name: "Graines de chia", C: 8, P: 17, F: 31 },
    avocat: { name: "Avocat", C: 2, P: 2, F: 15 },
    "huile-olive": { name: "Huile d\u2019olive", C: 0, P: 0, F: 100 },
    "lait-coco": { name: "Lait de coco all\xE9g\xE9", C: 3, P: 1, F: 10, ml: true },
    "sauce-tomate": { name: "Coulis de tomate", C: 7, P: 1.5, F: 0.3 },
    "sauce-soja": { name: "Sauce soja", C: 5, P: 8, F: 0, flags: ["gluten", "soja"], sub: ["tamari", "coco-aminos"] },
    tamari: { name: "Tamari (sans gluten)", C: 5, P: 10, F: 0, flags: ["soja"], sub: ["coco-aminos"] },
    "coco-aminos": { name: "Sauce \xAB coco aminos \xBB", C: 15, P: 0, F: 0 },
    epinards: { name: "\xC9pinards", C: 1.4, P: 2.9, F: 0.4 },
    brocoli: { name: "Brocoli", C: 4, P: 3, F: 0.4 },
    tomate: { name: "Tomates", C: 3, P: 1, F: 0.2 },
    legumes: { name: "L\xE9gumes de saison", C: 5, P: 2, F: 0.3 },
    champignons: { name: "Champignons", C: 3, P: 3, F: 0.3 },
    oignon: { name: "Oignon", C: 8, P: 1.2, F: 0.1 },
    eau: { name: "Eau", C: 0, P: 0, F: 0, ml: true },
    sel: { name: "Sel", C: 0, P: 0, F: 0 }
  };
  var BASE_RECIPES = [
    // petits-déjeuners
    {
      id: "porridge-banane",
      name: "Porridge \xE0 la banane",
      roles: ["pdj", "avant"],
      min: 8,
      items: [["avoine", 70], ["lait", 250], ["banane", 120], ["miel", 15]],
      steps: ["Fais chauffer les flocons et le lait 4 \xE0 5 minutes en remuant.", "Ajoute la banane en rondelles et le miel.", "Une pinc\xE9e de cannelle si tu aimes."]
    },
    {
      id: "overnight-oats",
      name: "Flocons d\u2019avoine de la veille aux fruits rouges",
      roles: ["pdj", "collation"],
      min: 5,
      items: [["avoine", 60], ["yaourt", 150], ["lait", 100], ["fruits-rouges", 100], ["chia", 10]],
      steps: ["La veille, m\xE9lange les flocons, le yaourt, le lait et les graines de chia dans un bocal.", "Laisse au frais toute la nuit.", "Le matin, ajoute les fruits rouges."],
      tip: "Se pr\xE9pare pour 3 jours d\u2019un coup."
    },
    {
      id: "tartines-cacahuete",
      name: "Tartines beurre de cacahu\xE8te et banane",
      roles: ["pdj", "collation"],
      min: 5,
      items: [["pain-complet", 100], ["beurre-cacahuete", 20], ["banane", 100], ["miel", 10]],
      steps: ["Fais griller le pain.", "Tartine le beurre de cacahu\xE8te, ajoute la banane en rondelles et un filet de miel."]
    },
    {
      id: "pancakes-avoine",
      name: "Pancakes avoine et banane",
      roles: ["pdj"],
      min: 15,
      items: [["avoine", 60], ["oeuf", 100], ["banane", 100], ["lait", 60], ["fruits-rouges", 80]],
      steps: ["Mixe les flocons, les \u0153ufs, la banane et le lait.", "Cuis de petites galettes 2 minutes de chaque c\xF4t\xE9 dans une po\xEAle l\xE9g\xE8rement huil\xE9e.", "Sers avec les fruits rouges."]
    },
    {
      id: "bowl-skyr",
      name: "Bol de skyr, pomme et flocons",
      roles: ["pdj", "collation", "recup"],
      min: 5,
      items: [["skyr", 200], ["avoine", 50], ["pomme", 150], ["miel", 15]],
      steps: ["Coupe la pomme en d\xE9s.", "Verse le skyr, ajoute les flocons, la pomme et le miel."]
    },
    {
      id: "oeufs-tartines",
      name: "\u0152ufs brouill\xE9s et tartines",
      roles: ["pdj", "recup"],
      min: 10,
      items: [["oeuf", 150], ["pain-complet", 100], ["tomate", 100], ["huile-olive", 5]],
      steps: ["Bats les \u0153ufs et cuis-les \xE0 feu doux en remuant sans arr\xEAt.", "Sers avec le pain grill\xE9 et les tomates."]
    },
    {
      id: "riz-au-lait",
      name: "Riz au lait express",
      roles: ["pdj", "veille", "collation"],
      min: 25,
      items: [["riz", 60], ["lait", 300], ["miel", 20], ["raisins-secs", 20]],
      steps: ["Fais cuire le riz dans le lait \xE0 feu doux 20 minutes en remuant souvent.", "Ajoute le miel et les raisins secs."],
      tip: "Facile \xE0 dig\xE9rer : id\xE9al la veille ou le matin d\u2019une course."
    },
    {
      id: "smoothie-avoine",
      name: "Smoothie banane et avoine",
      roles: ["pdj", "recup"],
      min: 5,
      items: [["banane", 150], ["lait", 300], ["avoine", 40], ["beurre-cacahuete", 15]],
      steps: ["Mixe tout jusqu\u2019\xE0 obtenir une texture lisse."]
    },
    // avant la séance
    {
      id: "galettes-banane",
      name: "Galettes de riz, banane et miel",
      roles: ["avant", "collation"],
      min: 2,
      items: [["galettes-riz", 32], ["banane", 120], ["miel", 15]],
      steps: ["Tartine le miel sur les galettes et mange la banane \xE0 c\xF4t\xE9."],
      tip: "Pauvre en fibres et en graisses : se dig\xE8re vite, 30 \xE0 60 minutes avant."
    },
    {
      id: "pain-confiture",
      name: "Pain blanc et confiture",
      roles: ["avant"],
      min: 2,
      items: [["pain-blanc", 70], ["confiture", 25]],
      steps: ["Tartine la confiture."],
      tip: "1 \xE0 2 heures avant une s\xE9ance dure ou une course."
    },
    // récupération
    {
      id: "smoothie-recup",
      name: "Smoothie de r\xE9cup\xE9ration",
      roles: ["recup"],
      min: 5,
      items: [["lait", 300], ["banane", 120], ["fruits-rouges", 100], ["skyr", 100], ["miel", 10]],
      steps: ["Mixe tout et bois dans l\u2019heure qui suit la s\xE9ance."]
    },
    {
      id: "chocolat-recup",
      name: "Chocolat au lait de r\xE9cup\xE9ration",
      roles: ["recup"],
      min: 3,
      items: [["lait", 400], ["cacao", 15], ["miel", 20]],
      steps: ["M\xE9lange le cacao et le miel avec un peu de lait chaud, puis ajoute le reste.", "Se boit chaud ou froid."],
      tip: "Glucides et prot\xE9ines dans de bonnes proportions, pour pas cher."
    },
    {
      id: "wrap-poulet",
      name: "Wrap au poulet et avocat",
      roles: ["recup", "repas"],
      min: 10,
      items: [["tortilla", 120], ["poulet", 110], ["avocat", 40], ["tomate", 60], ["epinards", 30]],
      steps: ["Fais dorer le poulet en lani\xE8res 6 \xE0 8 minutes.", "Garnis les galettes de poulet, d\u2019avocat \xE9cras\xE9, de tomate et d\u2019\xE9pinards, puis roule."]
    },
    {
      id: "bol-riz-thon",
      name: "Bol de riz, thon et ma\xEFs",
      roles: ["recup", "repas"],
      min: 15,
      items: [["riz", 75], ["thon", 100], ["mais", 60], ["tomate", 80], ["huile-olive", 5]],
      steps: ["Fais cuire le riz.", "M\xE9lange avec le thon \xE9miett\xE9, le ma\xEFs, les tomates et l\u2019huile."]
    },
    // repas
    {
      id: "bolognaise",
      name: "P\xE2tes \xE0 la bolognaise",
      roles: ["repas"],
      min: 25,
      items: [["pates", 100], ["boeuf", 100], ["sauce-tomate", 150], ["oignon", 50], ["parmesan", 10]],
      steps: ["Fais revenir l\u2019oignon puis la viande hach\xE9e.", "Ajoute le coulis et laisse mijoter 15 minutes.", "Sers sur les p\xE2tes avec le parmesan."]
    },
    {
      id: "poulet-riz-brocoli",
      name: "Poulet, riz et brocoli \xE0 la sauce soja",
      roles: ["repas"],
      min: 20,
      items: [["riz", 90], ["poulet", 130], ["brocoli", 150], ["sauce-soja", 15], ["huile-olive", 10]],
      steps: ["Fais cuire le riz et le brocoli.", "Saisis le poulet en morceaux, puis ajoute la sauce soja.", "M\xE9lange le tout."]
    },
    {
      id: "saumon-patate-douce",
      name: "Saumon, patate douce et \xE9pinards",
      roles: ["repas"],
      min: 30,
      items: [["patate-douce", 300], ["saumon", 130], ["epinards", 100], ["huile-olive", 5]],
      steps: ["Fais r\xF4tir la patate douce en cubes 25 minutes \xE0 200 \xB0C.", "Cuis le saumon 10 minutes au four en m\xEAme temps.", "Fais tomber les \xE9pinards \xE0 la po\xEAle."]
    },
    {
      id: "curry-pois-chiches",
      name: "Curry de pois chiches",
      roles: ["repas"],
      min: 25,
      items: [["riz", 80], ["pois-chiches", 200], ["lait-coco", 100], ["sauce-tomate", 100], ["epinards", 80], ["oignon", 50]],
      steps: ["Fais revenir l\u2019oignon avec 1 cuill\xE8re de curry.", "Ajoute les pois chiches, le coulis et le lait de coco, laisse mijoter 15 minutes.", "Ajoute les \xE9pinards \xE0 la fin et sers avec le riz."]
    },
    {
      id: "buddha-bowl",
      name: "Buddha bowl quinoa et tofu",
      roles: ["repas"],
      min: 25,
      items: [["quinoa", 80], ["tofu", 150], ["avocat", 50], ["legumes", 150], ["sauce-soja", 10], ["graines-courge", 10]],
      steps: ["Fais cuire le quinoa.", "Dore le tofu en cubes \xE0 la po\xEAle avec la sauce soja.", "Assemble avec les l\xE9gumes crus ou r\xF4tis, l\u2019avocat et les graines."]
    },
    {
      id: "couscous",
      name: "Couscous de l\xE9gumes au poulet",
      roles: ["repas"],
      min: 30,
      items: [["semoule", 90], ["poulet", 120], ["pois-chiches", 80], ["legumes", 200], ["huile-olive", 10]],
      steps: ["Fais mijoter les l\xE9gumes et les pois chiches dans un bouillon \xE9pic\xE9 20 minutes.", "Fais dorer le poulet.", "Gonfle la semoule \xE0 l\u2019eau bouillante et sers."]
    },
    {
      id: "gnocchi-tomate",
      name: "Gnocchis tomate et mozzarella",
      roles: ["repas", "veille"],
      min: 15,
      items: [["gnocchi", 250], ["sauce-tomate", 150], ["mozzarella", 60], ["epinards", 50]],
      steps: ["Fais cuire les gnocchis jusqu\u2019\xE0 ce qu\u2019ils remontent.", "M\xE9lange avec le coulis chaud et les \xE9pinards.", "Ajoute la mozzarella en morceaux."]
    },
    {
      id: "tortilla-espagnole",
      name: "Omelette aux pommes de terre",
      roles: ["repas"],
      min: 30,
      items: [["pdt", 300], ["oeuf", 150], ["oignon", 80], ["huile-olive", 10]],
      steps: ["Fais cuire les pommes de terre en fines tranches avec l\u2019oignon \xE0 feu doux 15 minutes.", "Verse les \u0153ufs battus et cuis \xE0 couvert 10 minutes."]
    },
    {
      id: "dahl",
      name: "Dahl de lentilles corail",
      roles: ["repas"],
      min: 25,
      items: [["lentilles-corail", 90], ["riz", 70], ["lait-coco", 80], ["sauce-tomate", 100], ["epinards", 60], ["oignon", 50]],
      steps: ["Fais revenir l\u2019oignon avec des \xE9pices (cumin, curcuma).", "Ajoute les lentilles, le coulis, le lait de coco et 300 ml d\u2019eau, cuis 15 minutes.", "Ajoute les \xE9pinards et sers avec le riz."]
    },
    {
      id: "chili",
      name: "Chili aux haricots rouges",
      roles: ["repas"],
      min: 30,
      items: [["boeuf", 100], ["haricots-rouges", 150], ["riz", 80], ["sauce-tomate", 150], ["mais", 50], ["oignon", 50]],
      steps: ["Fais revenir l\u2019oignon et la viande avec du cumin et du paprika.", "Ajoute les haricots, le ma\xEFs et le coulis, laisse mijoter 20 minutes.", "Sers avec le riz."]
    },
    {
      id: "pates-thon",
      name: "P\xE2tes au thon et \xE0 la tomate",
      roles: ["repas", "veille"],
      min: 15,
      items: [["pates", 110], ["thon", 100], ["sauce-tomate", 150], ["huile-olive", 5]],
      steps: ["Fais cuire les p\xE2tes.", "R\xE9chauffe le coulis avec le thon \xE9miett\xE9.", "M\xE9lange et ajoute l\u2019huile."]
    },
    {
      id: "wok-tofu",
      name: "Wok de nouilles de riz au tofu",
      roles: ["repas"],
      min: 20,
      items: [["nouilles", 90], ["tofu", 150], ["legumes", 200], ["sauce-soja", 15], ["beurre-cacahuete", 10]],
      steps: ["Fais tremper ou cuire les nouilles.", "Saisis le tofu puis les l\xE9gumes \xE0 feu vif.", "Ajoute les nouilles, la sauce soja et le beurre de cacahu\xE8te dilu\xE9 dans un peu d\u2019eau."]
    },
    {
      id: "cabillaud-pdt",
      name: "Cabillaud, pommes de terre et brocoli",
      roles: ["repas"],
      min: 25,
      items: [["pdt", 300], ["cabillaud", 150], ["brocoli", 150], ["huile-olive", 10]],
      steps: ["Fais cuire les pommes de terre et le brocoli \xE0 la vapeur.", "Cuis le cabillaud 10 minutes au four avec l\u2019huile et du citron."]
    },
    {
      id: "risotto",
      name: "Risotto aux champignons et poulet",
      roles: ["repas", "veille"],
      min: 30,
      items: [["riz", 90], ["poulet", 100], ["champignons", 150], ["parmesan", 15], ["oignon", 40]],
      steps: ["Fais revenir l\u2019oignon et le riz 2 minutes.", "Ajoute du bouillon chaud louche par louche pendant 18 minutes.", "Ajoute les champignons et le poulet po\xEAl\xE9s, puis le parmesan."]
    },
    {
      id: "salade-pates-feta",
      name: "Salade de p\xE2tes, feta et pois chiches",
      roles: ["repas"],
      min: 15,
      items: [["pates", 90], ["feta", 60], ["pois-chiches", 80], ["tomate", 150], ["legumes", 100], ["huile-olive", 10]],
      steps: ["Fais cuire les p\xE2tes et laisse-les refroidir.", "M\xE9lange avec les pois chiches, les l\xE9gumes, la feta et l\u2019huile."],
      tip: "Se garde 2 jours au frais : pratique pour le midi."
    },
    {
      id: "galettes-sarrasin",
      name: "Galettes de sarrasin jambon, \u0153uf et fromage",
      roles: ["repas"],
      min: 20,
      items: [["sarrasin", 70], ["oeuf", 50], ["jambon", 50], ["emmental", 25], ["epinards", 50]],
      steps: ["M\xE9lange la farine avec 150 ml d\u2019eau et une pinc\xE9e de sel.", "Cuis les galettes, puis garnis-les de jambon, d\u2019\u0153uf, d\u2019\xE9pinards et de fromage."]
    },
    // veille de course
    {
      id: "pates-veille",
      name: "P\xE2tes au poulet, sauce tomate",
      roles: ["veille", "repas"],
      min: 15,
      items: [["pates", 150], ["poulet", 100], ["sauce-tomate", 100], ["parmesan", 10]],
      steps: ["Fais cuire les p\xE2tes.", "Fais dorer le poulet et ajoute le coulis.", "Sers avec un peu de parmesan."],
      tip: "Beaucoup de glucides, peu de fibres : id\xE9al la veille d\u2019une course."
    },
    {
      id: "riz-oeuf-veille",
      name: "Riz saut\xE9 \xE0 l\u2019\u0153uf",
      roles: ["veille", "repas"],
      min: 15,
      items: [["riz", 150], ["oeuf", 100], ["sauce-soja", 10], ["legumes", 50]],
      steps: ["Fais cuire le riz.", "Fais sauter le riz avec les \u0153ufs battus, les l\xE9gumes et la sauce soja."]
    },
    // collations
    {
      id: "yaourt-granola",
      name: "Yaourt, fruits rouges et flocons",
      roles: ["collation"],
      min: 3,
      items: [["yaourt", 150], ["avoine", 30], ["fruits-rouges", 80], ["miel", 10]],
      steps: ["Verse le yaourt, ajoute les flocons, les fruits et le miel."]
    },
    {
      id: "energy-balls",
      name: "Boules \xE9nergie dattes et avoine",
      roles: ["collation", "pendant"],
      min: 15,
      items: [["dattes", 40], ["avoine", 20], ["beurre-cacahuete", 10], ["chocolat", 5]],
      steps: ["Mixe les dattes d\xE9noyaut\xE9es, les flocons, le beurre de cacahu\xE8te et le chocolat.", "Forme 3 boules et garde-les au frais."],
      tip: "Une portion = 3 boules ; \xE0 pr\xE9parer pour la semaine."
    },
    {
      id: "melange-fruits-secs",
      name: "M\xE9lange fruits secs et chocolat",
      roles: ["collation"],
      min: 1,
      items: [["amandes", 20], ["raisins-secs", 25], ["chocolat", 10]],
      steps: ["M\xE9lange dans une petite bo\xEEte \xE0 emporter."]
    },
    {
      id: "houmous-pita",
      name: "Houmous maison et pita",
      roles: ["collation", "repas"],
      min: 10,
      items: [["pois-chiches", 100], ["huile-olive", 10], ["pita", 60], ["legumes", 100]],
      steps: ["Mixe les pois chiches avec l\u2019huile, du citron, de l\u2019ail et un peu d\u2019eau.", "Sers avec la pita et des l\xE9gumes crus."]
    },
    {
      id: "fromage-blanc-pomme",
      name: "Fromage blanc et pomme",
      roles: ["collation", "recup"],
      min: 3,
      items: [["fromage-blanc", 200], ["pomme", 150], ["miel", 10]],
      steps: ["Coupe la pomme et m\xE9lange avec le fromage blanc et le miel."]
    },
    // pendant l'effort
    {
      id: "boisson-maison",
      name: "Boisson d\u2019effort maison",
      roles: ["pendant"],
      min: 2,
      items: [["eau", 500], ["jus-orange", 200], ["miel", 30], ["sel", 1]],
      steps: ["M\xE9lange l\u2019eau, le jus, le miel et une pinc\xE9e de sel (environ 1 g) dans un bidon."],
      tip: "Environ 45 g de glucides par bidon de 700 ml, avec le sodium perdu dans la sueur."
    }
  ];
  var FOODS = { ...BASE_FOODS, ...MORE_FOODS };
  var RECIPES = [...BASE_RECIPES, ...MORE_RECIPES];

  // ../../carnet-de-coach/app/src/core/poids.ts
  var poids_exports = {};
  __export(poids_exports, {
    BLOQUE: () => BLOQUE,
    KCAL_KG: () => KCAL_KG,
    POIDS_JOUR: () => POIDS_JOUR,
    PRUDENCE: () => PRUDENCE,
    REDUC_MAX: () => REDUC_MAX,
    RYTHME: () => RYTHME,
    SANS_DEFICIT: () => SANS_DEFICIT,
    attendu: () => attendu,
    deficits: () => deficits,
    projection: () => projection,
    verifier: () => verifier,
    zoneOMS: () => zoneOMS
  });
  var RYTHME = { doux: 25e-4, normal: 5e-3 };
  var KCAL_KG = 7700;
  var BLOQUE = [
    ["en.weightLoss", "Tu as signal\xE9 une perte de poids non voulue."],
    ["cy.amen", "Tu as signal\xE9 plus de 3 mois sans r\xE8gles."],
    ["en.fatigue", "Tu as signal\xE9 une fatigue persistante."]
  ];
  var PRUDENCE = [
    ["en.boneInj", "Tu as d\xE9j\xE0 eu une fracture de fatigue : garde le rythme doux."],
    ["en.ill", "Tu es souvent malade ces derniers mois : garde le rythme doux."],
    ["en.iron", "Carence en fer connue : fais-toi suivre par un m\xE9decin ou un di\xE9t\xE9ticien."]
  ];
  function verifier(cible, poids, tailleCm, reponses = {}) {
    const refus = [];
    const avert = [];
    const oui = (id) => reponses[id] === true || reponses[id] === "oui" || reponses[id] === "yes";
    for (const [id, t] of BLOQUE) if (oui(id)) refus.push(t);
    if (!(cible > 30 && cible < 250)) refus.push("Poids cible invalide.");
    else if (!(cible < poids)) refus.push("Ton poids cible doit \xEAtre inf\xE9rieur \xE0 ton poids actuel.");
    else {
      const imc = cible / (tailleCm / 100) ** 2;
      if (tailleCm > 120 && imc < 18.5) refus.push("Ce poids te ferait passer sous un IMC de 18,5 : trop bas pour courir en bonne sant\xE9.");
      else if (tailleCm > 120 && imc < 20) avert.push("Poids cible bas pour ta taille : parles-en \xE0 un m\xE9decin du sport ou \xE0 un di\xE9t\xE9ticien.");
      if ((poids - cible) / poids > 0.15) refus.push("Plus de 15 % de ton poids : fais-toi accompagner par un professionnel plut\xF4t que par l\u2019appli.");
    }
    for (const [id, t] of PRUDENCE) if (oui(id)) avert.push(t);
    return { refus, avert };
  }
  function zoneOMS(tailleCm) {
    if (!(tailleCm > 120 && tailleCm < 230)) return null;
    const h2 = (tailleCm / 100) ** 2;
    return [Math.round(18.5 * h2 * 2) / 2, Math.round(25 * h2 * 2) / 2];
  }
  function projection(o, pesees = []) {
    const DAY = 864e5;
    const r = RYTHME[o.rythme];
    const der = [...pesees].filter((p) => p.kg > 0).sort((a, b) => a.date.localeCompare(b.date)).pop();
    const t0 = der ? Date.parse(der.date + "T00:00:00Z") : Date.parse(o.debut + "T00:00:00Z");
    const kg0 = der ? der.kg : o.depart;
    if (kg0 <= o.cible) return { pts: [{ t: t0, kg: kg0 }], fin: t0, semaines: 0 };
    const n = Math.ceil(Math.log(o.cible / kg0) / Math.log(1 - r));
    const pts = [];
    for (let i = 0; i <= Math.min(n, 104); i++) pts.push({ t: t0 + i * 7 * DAY, kg: Math.max(o.cible, kg0 * (1 - r) ** i) });
    return { pts, fin: n <= 104 ? t0 + n * 7 * DAY : null, semaines: n };
  }
  function attendu(o, t) {
    const w = Math.max(0, (t - Date.parse(o.debut + "T00:00:00Z")) / (7 * 864e5));
    return Math.max(o.cible, o.depart * (1 - RYTHME[o.rythme]) ** w);
  }
  var POIDS_JOUR = { repos: 1, l\u00E9ger: 1, mod\u00E9r\u00E9: 0.5, \u00E9lev\u00E9: 0, recharge: 0, course: 0 };
  var SANS_DEFICIT = /* @__PURE__ */ new Set(["aff\xFBtage", "course"]);
  function deficits(kg, rythme, jours) {
    const total = kg * RYTHME[rythme] * KCAL_KG;
    const w = jours.map((j) => j.phase && SANS_DEFICIT.has(j.phase) ? 0 : POIDS_JOUR[j.load]);
    const s = w.reduce((a, b) => a + b, 0);
    return w.map((x) => s > 0 ? Math.round(total * x / s) : 0);
  }
  var REDUC_MAX = 0.3;

  // ../../carnet-de-coach/app/src/core/nutrition.ts
  var DIETS = [["omnivore", "Omnivore"], ["flexitarien", "Flexitarien"], ["pescetarien", "Pesc\xE9tarien"], ["vegetarien", "V\xE9g\xE9tarien"], ["vegan", "V\xE9g\xE9talien"], ["halal", "Halal (sans porc)"]];
  var EXCLUSIONS = [["gluten", "Sans gluten"], ["lactose", "Sans lactose"], ["lait", "Allergie aux prot\xE9ines de lait"], ["oeuf", "Sans \u0153uf"], ["arachide", "Sans arachide"], ["noix", "Sans fruits \xE0 coque"], ["soja", "Sans soja"], ["poisson", "Sans poisson"]];
  var DIET_FLAGS = { omnivore: [], flexitarien: [], halal: ["porc"], pescetarien: ["viande", "porc"], vegetarien: ["viande", "porc", "poisson"], vegan: ["viande", "porc", "poisson", "oeuf", "lait", "lactose", "miel"] };
  var forbidden = (p) => /* @__PURE__ */ new Set([...DIET_FLAGS[p.diet], ...p.excl, ...p.excl.includes("lait") ? ["lactose"] : []]);
  function adapt(r, p) {
    const no = forbidden(p);
    const lines = [];
    let C = 0, P = 0, F = 0, swapped = 0;
    const ok = (id) => !(FOODS[id].flags || []).some((f) => no.has(f));
    for (const [id0, g] of r.items) {
      let id = id0;
      if (!ok(id)) {
        const seen = /* @__PURE__ */ new Set();
        const q = [...FOODS[id].sub || []];
        let found = "";
        while (q.length) {
          const x = q.shift();
          if (seen.has(x)) continue;
          seen.add(x);
          if (ok(x)) {
            found = x;
            break;
          }
          q.push(...FOODS[x].sub || []);
        }
        if (!found) return null;
        id = found;
        swapped++;
      }
      const f = FOODS[id];
      C += f.C * g / 100;
      P += f.P * g / 100;
      F += f.F * g / 100;
      lines.push({ id, name: f.name, g, ml: f.ml, piece: f.piece, was: id !== id0 ? FOODS[id0].name : void 0 });
    }
    return { id: r.id, name: r.name, roles: r.roles, min: r.min, lines, C: Math.round(C), P: Math.round(P), F: Math.round(F), steps: r.steps, tip: r.tip, swapped };
  }
  var dishes = (p) => RECIPES.map((r) => adapt(r, p)).filter((d) => !!d);
  function loadOf(d) {
    if (!d || d.k === "X" || !d.km && !d.min) return "repos";
    if (d.k === "R") return "course";
    const m = d.min + (d.dbl ? d.dbl * 6 : 0);
    if (d.k === "L" && m >= 90) return "\xE9lev\xE9";
    if (d.k === "Q" && m >= 75) return "\xE9lev\xE9";
    if (m >= 60 || d.k === "Q" || d.k === "L") return "mod\xE9r\xE9";
    return "l\xE9ger";
  }
  var CARB = { repos: 3.5, l\u00E9ger: 4.5, mod\u00E9r\u00E9: 6, \u00E9lev\u00E9: 8, recharge: 10, course: 7 };
  var PROT = { repos: 1.5, l\u00E9ger: 1.5, mod\u00E9r\u00E9: 1.6, \u00E9lev\u00E9: 1.8, recharge: 1.4, course: 1.5 };
  function needs(load, kg, opts = {}) {
    const cPerKg = CARB[load], pPerKg = Math.min(2.2, PROT[load] + (opts.strength ? 0.2 : 0) + (opts.perte ? 0.3 : 0));
    const fluid = Math.round((kg * 35 + (opts.sessionMin || 0) / 60 * (opts.sweat || 0.6) * 1e3 * 0.8) / 100) * 100;
    return { load, carbs: Math.round(cPerKg * kg), prot: Math.round(pPerKg * kg), cPerKg, pPerKg, fluid };
  }
  var SLOT_LBL = { pdj: "Petit-d\xE9jeuner", avant: "Avant la s\xE9ance", recup: "Apr\xE8s la s\xE9ance", dej: "D\xE9jeuner", coll: "Collation", din: "D\xEEner" };
  var SLOT_ROLE = { pdj: "pdj", avant: "avant", recup: "recup", dej: "repas", coll: "collation", din: "repas" };
  function during(min, race, sweat) {
    if (min < 70) return null;
    const gPerH = min >= 150 ? race ? 80 : 60 : min >= 90 ? race ? 60 : 45 : 30;
    const h = min / 60;
    const total = Math.round(gPerH * Math.max(0, h - 0.33));
    const fluidPerH = Math.round(Math.min(0.8, Math.max(0.4, (sweat || 0.7) * 0.7)) * 1e3 / 50) * 50;
    return { min, gPerH, total, fluidPerH, gels: Math.ceil(total / 25) };
  }
  var hashSeed = 0;
  var hash = (s) => {
    let h = 2166136261 ^ hashSeed;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  var r25 = (x) => Math.round(x * 4) / 4;
  function melange(xs, seed) {
    const a = xs.slice();
    let h = hash(seed) || 1;
    for (let i = a.length - 1; i > 0; i--) {
      h = Math.imul(h ^ h >>> 15, 2246822507) >>> 0;
      h = (h ^ h >>> 13) >>> 0;
      const j = h % (i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function loadDuJour(d, tomorrow) {
    const load = loadOf(d);
    return load !== "course" && tomorrow && tomorrow.k === "R" && tomorrow.min >= 75 ? "recharge" : load;
  }
  function dayPlan(date, d, kg, p, opts = {}) {
    hashSeed = opts.seed || 0;
    const load = loadDuJour(d, opts.tomorrow);
    const hasSession = !!d && d.k !== "X" && d.km > 0;
    const N = needs(load, kg, { strength: d?.strength, sessionMin: hasSession ? d.min : 0, sweat: p.sweat, perte: opts.perte });
    const slots = ["pdj", "dej", "coll", "din"];
    const hard = load === "\xE9lev\xE9" || load === "course" || d?.k === "Q";
    if (hasSession && (hard || d.min >= 60)) {
      const when = opts.when || "soir";
      if (when === "matin") slots.unshift("avant");
      else if (when === "midi") slots.splice(1, 0, "avant");
      else {
        slots.splice(slots.indexOf("coll"), 1, "avant");
        if (hard) slots.splice(slots.indexOf("din"), 0, "recup");
      }
    }
    const W = { pdj: 0.24, dej: 0.3, coll: 0.1, din: 0.28, avant: 0.07, recup: 0.12 };
    const PW = { pdj: 0.22, dej: 0.28, coll: 0.1, din: 0.28, avant: 0.02, recup: 0.2 };
    const sw = slots.reduce((s, x) => s + W[x], 0), pw = slots.reduce((s, x) => s + PW[x], 0);
    const all = dishes(p).filter((x) => !p.quick || x.min <= 20);
    const meals = [];
    const roleDe = (slot) => load === "recharge" && slot === "din" ? "veille" : SLOT_ROLE[slot];
    const wk = opts.semaine;
    const dejaSemaine = wk ? new Set(wk.used) : null;
    const choisir = (slot, k, pris2) => {
      const role = roleDe(slot);
      if (wk) {
        const perm = melange(all.filter((x) => x.roles.includes(role)).sort((a, b) => a.id.localeCompare(b.id)), wk.key + role);
        if (!perm.length) return void 0;
        const base = slot === "din" ? wk.day * 2 + 1 : slot === "dej" ? wk.day * 2 : wk.day;
        const free = (x) => !pris2.has(x.id) && !dejaSemaine.has(x.id);
        const libres = [...perm.slice(base % perm.length), ...perm.slice(0, base % perm.length)].filter(free);
        return libres.length ? libres[k % libres.length] : perm[(base + k) % perm.length];
      }
      let cand = all.filter((x) => x.roles.includes(role) && !pris2.has(x.id));
      if (!cand.length) cand = all.filter((x) => x.roles.includes(role));
      if (!cand.length) return void 0;
      cand.sort((a, b) => a.id.localeCompare(b.id));
      return cand[(hash(date + slot) + k) % cand.length];
    };
    const choix = /* @__PURE__ */ new Map();
    const pris = new Set(opts.avoid || []);
    for (const slot of slots) {
      const d0 = choisir(slot, 0, pris);
      if (d0) {
        choix.set(slot, d0);
        pris.add(d0.id);
      }
    }
    for (const slot of slots) {
      const k = Math.max(0, opts.swap?.[slot] || 0);
      if (!k || !choix.has(slot)) continue;
      const autres = new Set(opts.avoid || []);
      for (const [s2, d2] of choix) if (s2 !== slot) autres.add(d2.id);
      const d1 = choisir(slot, k, autres);
      if (d1 && !autres.has(d1.id)) choix.set(slot, d1);
    }
    if (wk) for (const d2 of choix.values()) wk.used.add(d2.id);
    for (const slot of slots) {
      const pick = choix.get(slot);
      if (!pick) continue;
      const tC = N.carbs * W[slot] / sw, tP = N.prot * PW[slot] / pw;
      let f0 = pick.C >= 10 ? tC / pick.C : tP / Math.max(1, pick.P);
      if (pick.P * f0 > tP * 1.6) f0 = (f0 + tP * 1.3 / Math.max(1, pick.P)) / 2;
      const f = Math.min(2.5, Math.max(0.5, r25(f0)));
      meals.push({ slot, dish: pick, factor: f, C: Math.round(pick.C * f), P: Math.round(pick.P * f) });
    }
    const kc = (m) => (4 * m.dish.C + 4 * m.dish.P + 9 * m.dish.F) * m.factor;
    const kcal0 = meals.reduce((s, m) => s + kc(m), 0);
    let cut = 0;
    if (opts.deficit && opts.deficit > 0) {
      const red = meals.filter((m) => m.slot !== "avant" && m.slot !== "recup");
      const kr = red.reduce((s, m) => s + kc(m), 0);
      const frac = kr > 0 ? Math.min(REDUC_MAX, opts.deficit / kr) : 0;
      for (const m of red) {
        const before = kc(m);
        m.factor = Math.max(0.5, Math.round(m.factor * (1 - frac) * 20) / 20);
        m.C = Math.round(m.dish.C * m.factor);
        m.P = Math.round(m.dish.P * m.factor);
        cut += before - kc(m);
      }
    }
    const notes = [];
    if (cut > 0) notes.push("Poids de forme : portions un peu plus petites aujourd\u2019hui, prot\xE9ines maintenues. Rien n\u2019est r\xE9duit les jours de s\xE9ance dure.");
    if (load === "recharge") notes.push("Veille de course : beaucoup de glucides, peu de fibres et de graisses, plats d\xE9j\xE0 connus.");
    if (load === "course") notes.push("Jour de course : petit-d\xE9jeuner riche en glucides 3 h avant le d\xE9part, d\xE9j\xE0 test\xE9 \xE0 l\u2019entra\xEEnement.");
    if (hard && load !== "course") notes.push("S\xE9ance exigeante : mange dans l\u2019heure qui suit, surtout si tu t\u2019entra\xEEnes \xE0 nouveau dans les 24 h.");
    if (p.caffeine && (load === "course" || d?.k === "Q")) notes.push(`Caf\xE9ine : environ ${Math.round(kg * 3)} mg (3 mg/kg) 60 min avant, seulement si tu y es habitu\xE9.`);
    const dur = hasSession ? during(d.min, d.k === "R", p.sweat) : null;
    return { date, needs: N, meals, during: dur, notes, kcal: Math.round(kcal0 - cut), kcalCut: Math.round(cut) };
  }
  function shoppingList(days, persons = 1) {
    const m = /* @__PURE__ */ new Map();
    for (const d of days) for (const meal of d.meals) for (const l of meal.dish.lines) {
      if (l.id === "eau" || l.id === "sel") continue;
      const g = l.g * meal.factor * persons;
      const cur = m.get(l.id);
      if (cur) cur.g += g;
      else m.set(l.id, { id: l.id, name: l.name, g, ml: l.ml, piece: l.piece });
    }
    return [...m.values()].map((x) => ({ ...x, g: x.g >= 1e3 ? Math.round(x.g / 50) * 50 : Math.round(x.g / 10) * 10 })).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }
  function sweatRate(kgBefore, kgAfter, drankMl, minutes) {
    if (!(minutes > 10) || !(kgBefore > 0) || !(kgAfter > 0)) return null;
    const r = (kgBefore - kgAfter + drankMl / 1e3) / (minutes / 60);
    return r > 0.1 && r < 3.5 ? Math.round(r * 100) / 100 : null;
  }
  function raceWeek(raceMin, kg, sweat) {
    const days = [];
    if (raceMin >= 150) days.push({ offset: -2, cPerKg: 10, label: "Recharge en glucides, jour 1", tips: ["10 \xE0 12 g de glucides par kg : p\xE2tes, riz, pain blanc, jus de fruits, biscuits secs.", "R\xE9duis les fibres, les l\xE9gumes crus et les graisses."] });
    if (raceMin >= 75) days.push({ offset: -1, cPerKg: raceMin >= 150 ? 10 : 8, label: "Veille de course", tips: ["Plats simples et d\xE9j\xE0 test\xE9s, repas du soir pas trop tard.", "Bois r\xE9guli\xE8rement : des urines claires sont un bon rep\xE8re."] });
    else days.push({ offset: -1, cPerKg: 6, label: "Veille de course", tips: ["Repas habituel, un peu plus de f\xE9culents."] });
    return { days, morning: { hBefore: 3, carbs: Math.round(kg * (raceMin >= 75 ? 2 : 1)) }, during: during(raceMin, true, sweat) };
  }

  // nutri-entry.ts
  window.TempoNutriCore = { ...nutrition_exports, poids: poids_exports, FOODS, RECIPES };
})();
