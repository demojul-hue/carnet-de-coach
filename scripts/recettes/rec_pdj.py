# Recettes : (id, (fr, en, pt), roles, min, items, steps [(fr, en, pt)], tip (fr, en, pt) | None)
R = []
def r(id, name, roles, mn, items, steps, tip=None): R.append((id, name, roles, mn, items, steps, tip))

# ---------------------------------------------------------------- petits-déjeuners (36)
r('porridge-pomme-cannelle', ('Porridge pomme et cannelle', 'Apple and cinnamon porridge', 'Papas de aveia com maçã e canela'), ['pdj', 'avant'], 10,
  [('avoine', 70), ('lait', 250), ('pomme', 150), ('sirop-erable', 15)],
  [('Fais chauffer les flocons et le lait avec la pomme en dés 5 minutes.', 'Heat the oats and milk with the diced apple for 5 minutes.', 'Aquece a aveia e o leite com a maçã em cubos durante 5 minutos.'),
   ('Ajoute la cannelle et le sirop d’érable.', 'Add cinnamon and the maple syrup.', 'Junta canela e o xarope de ácer.')])
r('porridge-cacao', ('Porridge cacao et banane', 'Cocoa and banana porridge', 'Papas de aveia com cacau e banana'), ['pdj'], 8,
  [('avoine', 70), ('lait', 250), ('cacao', 10), ('banane', 100), ('noisettes', 10)],
  [('Fais chauffer les flocons, le lait et le cacao 4 à 5 minutes en remuant.', 'Heat the oats, milk and cocoa for 4 to 5 minutes, stirring.', 'Aquece a aveia, o leite e o cacau 4 a 5 minutos, mexendo.'),
   ('Garnis de banane et de noisettes concassées.', 'Top with banana and crushed hazelnuts.', 'Cobre com banana e avelãs picadas.')])
r('porridge-poire-noix', ('Porridge poire et noix', 'Pear and walnut porridge', 'Papas de aveia com pera e nozes'), ['pdj'], 10,
  [('avoine', 70), ('lait', 250), ('poire', 160), ('noix', 10), ('miel', 10)],
  [('Fais cuire les flocons dans le lait 5 minutes.', 'Cook the oats in the milk for 5 minutes.', 'Coze a aveia no leite durante 5 minutos.'),
   ('Ajoute la poire en lamelles, les noix et le miel.', 'Add the sliced pear, walnuts and honey.', 'Junta a pera em lâminas, as nozes e o mel.')])
r('porridge-mangue-coco', ('Porridge mangue et coco', 'Mango and coconut porridge', 'Papas de aveia com manga e coco'), ['pdj'], 10,
  [('avoine', 70), ('lait-coco', 100), ('lait', 150), ('mangue', 120), ('chia', 10)],
  [('Fais chauffer les flocons avec le lait et le lait de coco 5 minutes.', 'Heat the oats with the milk and coconut milk for 5 minutes.', 'Aquece a aveia com o leite e o leite de coco durante 5 minutos.'),
   ('Ajoute la mangue en dés et les graines de chia.', 'Add the diced mango and the chia seeds.', 'Junta a manga em cubos e as sementes de chia.')])
r('porridge-sale', ('Porridge salé œuf et épinards', 'Savoury porridge with egg and spinach', 'Papas de aveia salgadas com ovo e espinafres'), ['pdj', 'recup'], 12,
  [('avoine', 60), ('lait', 200), ('oeuf', 50), ('epinards', 60), ('parmesan', 10)],
  [('Fais cuire les flocons dans le lait avec une pincée de sel.', 'Cook the oats in the milk with a pinch of salt.', 'Coze a aveia no leite com uma pitada de sal.'),
   ('Ajoute les épinards, puis l’œuf poché ou mollet et le parmesan.', 'Add the spinach, then the poached or soft-boiled egg and the parmesan.', 'Junta os espinafres, depois o ovo escalfado ou mal cozido e o parmesão.')])
r('overnight-mangue', ('Flocons de la veille mangue et coco', 'Overnight oats with mango and coconut', 'Aveia de véspera com manga e coco'), ['pdj', 'collation'], 5,
  [('avoine', 60), ('yaourt-coco', 120), ('lait', 100), ('mangue', 100), ('chia', 10)],
  [('La veille, mélange les flocons, le yaourt, le lait et le chia dans un bocal.', 'The night before, mix the oats, yoghurt, milk and chia in a jar.', 'Na véspera, mistura a aveia, o iogurte, o leite e a chia num frasco.'),
   ('Le matin, ajoute la mangue en dés.', 'In the morning, add the diced mango.', 'De manhã, junta a manga em cubos.')])
r('overnight-cacao', ('Flocons de la veille cacao et beurre de cacahuète', 'Overnight oats with cocoa and peanut butter', 'Aveia de véspera com cacau e manteiga de amendoim'), ['pdj'], 5,
  [('avoine', 60), ('lait', 180), ('skyr', 80), ('cacao', 8), ('beurre-cacahuete', 15), ('banane', 80)],
  [('La veille, mélange les flocons, le lait, le skyr et le cacao.', 'The night before, mix the oats, milk, skyr and cocoa.', 'Na véspera, mistura a aveia, o leite, o skyr e o cacau.'),
   ('Le matin, ajoute le beurre de cacahuète et la banane.', 'In the morning, add the peanut butter and banana.', 'De manhã, junta a manteiga de amendoim e a banana.')])
r('muesli-yaourt-kiwi', ('Muesli, yaourt et kiwi', 'Muesli with yoghurt and kiwi', 'Muesli com iogurte e kiwi'), ['pdj', 'collation'], 3,
  [('muesli', 60), ('yaourt', 150), ('kiwi', 150)],
  [('Verse le muesli sur le yaourt.', 'Pour the muesli over the yoghurt.', 'Deita o muesli sobre o iogurte.'),
   ('Ajoute les kiwis en rondelles.', 'Add the sliced kiwis.', 'Junta os kiwis às rodelas.')])
r('muesli-lait-fruits', ('Bol de muesli au lait et fruits rouges', 'Muesli bowl with milk and berries', 'Taça de muesli com leite e frutos vermelhos'), ['pdj'], 3,
  [('muesli', 70), ('lait', 250), ('fruits-rouges', 100)],
  [('Verse le lait sur le muesli et ajoute les fruits rouges.', 'Pour the milk over the muesli and add the berries.', 'Deita o leite sobre o muesli e junta os frutos vermelhos.')])
r('cornflakes-banane', ('Pétales de maïs, lait et banane', 'Cornflakes with milk and banana', 'Flocos de milho com leite e banana'), ['pdj', 'avant'], 2,
  [('cornflakes', 50), ('lait', 250), ('banane', 120)],
  [('Verse le lait sur les pétales et ajoute la banane en rondelles.', 'Pour the milk over the cornflakes and add the sliced banana.', 'Deita o leite sobre os flocos e junta a banana às rodelas.')],
  ('Peu de fibres : convient le matin d’une course.', 'Low in fibre: suits a race morning.', 'Pouca fibra: adequado para a manhã de uma prova.'))
r('tartines-ricotta-miel', ('Tartines ricotta, poire et miel', 'Ricotta, pear and honey toast', 'Tostas com ricota, pera e mel'), ['pdj'], 5,
  [('pain-complet', 100), ('ricotta', 60), ('poire', 120), ('miel', 15)],
  [('Fais griller le pain et tartine la ricotta.', 'Toast the bread and spread the ricotta.', 'Torra o pão e barra a ricota.'),
   ('Ajoute la poire en lamelles et un filet de miel.', 'Add the sliced pear and a drizzle of honey.', 'Junta a pera em lâminas e um fio de mel.')])
r('tartines-avocat-oeuf', ('Tartines avocat et œuf', 'Avocado and egg toast', 'Tostas com abacate e ovo'), ['pdj', 'recup'], 10,
  [('pain-complet', 100), ('avocat', 60), ('oeuf', 100), ('tomate', 60)],
  [('Fais cuire les œufs 7 minutes dans l’eau bouillante.', 'Boil the eggs for 7 minutes.', 'Coze os ovos 7 minutos em água a ferver.'),
   ('Écrase l’avocat sur le pain grillé et ajoute les œufs et la tomate.', 'Mash the avocado on the toast and add the eggs and tomato.', 'Esmaga o abacate no pão torrado e junta os ovos e o tomate.')])
r('tartines-cottage', ('Tartines cottage cheese et concombre', 'Cottage cheese and cucumber toast', 'Tostas com queijo cottage e pepino'), ['pdj', 'collation'], 5,
  [('pain-complet', 100), ('cottage', 100), ('concombre', 80)],
  [('Tartine le cottage cheese sur le pain grillé.', 'Spread the cottage cheese on the toast.', 'Barra o queijo cottage no pão torrado.'),
   ('Ajoute le concombre en fines rondelles, du poivre et des herbes.', 'Add thinly sliced cucumber, pepper and herbs.', 'Junta o pepino em rodelas finas, pimenta e ervas.')])
r('tartines-confiture-skyr', ('Tartines confiture et bol de skyr', 'Jam toast and a bowl of skyr', 'Tostas com doce e taça de skyr'), ['pdj'], 5,
  [('pain-complet', 90), ('confiture', 25), ('skyr', 150)],
  [('Tartine la confiture sur le pain grillé.', 'Spread the jam on the toast.', 'Barra o doce no pão torrado.'),
   ('Sers avec le skyr à côté.', 'Serve with the skyr on the side.', 'Serve com o skyr à parte.')])
r('tartines-chevre-figue', ('Tartines chèvre frais et miel', 'Fresh goat’s cheese and honey toast', 'Tostas com queijo de cabra fresco e mel'), ['pdj'], 5,
  [('pain-complet', 100), ('chevre', 40), ('miel', 15), ('noix', 10), ('orange', 150)],
  [('Tartine le chèvre sur le pain grillé, ajoute le miel et les noix.', 'Spread the goat’s cheese on the toast, add the honey and walnuts.', 'Barra o queijo de cabra no pão torrado, junta o mel e as nozes.'),
   ('Mange l’orange à côté.', 'Eat the orange on the side.', 'Come a laranja à parte.')])
r('tartines-saumon', ('Tartines saumon et fromage frais', 'Salmon and cream cheese toast', 'Tostas com salmão e queijo fresco'), ['pdj', 'recup'], 5,
  [('pain-complet', 100), ('saumon', 60), ('fromage-blanc', 50), ('concombre', 50)],
  [('Tartine le fromage blanc sur le pain grillé.', 'Spread the fromage frais on the toast.', 'Barra o queijo fresco no pão torrado.'),
   ('Ajoute le saumon et le concombre.', 'Add the salmon and cucumber.', 'Junta o salmão e o pepino.')])
r('omelette-legumes', ('Omelette aux légumes et pain', 'Vegetable omelette with bread', 'Omelete de legumes com pão'), ['pdj', 'recup'], 12,
  [('oeuf', 150), ('poivron', 60), ('champignons', 60), ('pain-complet', 80), ('huile-olive', 5)],
  [('Fais revenir le poivron et les champignons 3 minutes.', 'Sauté the pepper and mushrooms for 3 minutes.', 'Salteia o pimento e os cogumelos 3 minutos.'),
   ('Verse les œufs battus et cuis à feu doux.', 'Pour in the beaten eggs and cook over a low heat.', 'Junta os ovos batidos e coze em lume brando.'),
   ('Sers avec le pain.', 'Serve with the bread.', 'Serve com o pão.')])
r('oeufs-plat-pdt', ('Œufs au plat et pommes de terre sautées', 'Fried eggs and sautéed potatoes', 'Ovos estrelados e batatas salteadas'), ['pdj', 'recup'], 20,
  [('oeuf', 100), ('pdt', 250), ('tomate', 100), ('huile-olive', 10)],
  [('Fais sauter les pommes de terre en dés 15 minutes.', 'Sauté the diced potatoes for 15 minutes.', 'Salteia as batatas em cubos 15 minutos.'),
   ('Cuis les œufs au plat et sers avec la tomate.', 'Fry the eggs and serve with the tomato.', 'Estrela os ovos e serve com o tomate.')])
r('pancakes-ricotta', ('Pancakes à la ricotta et fruits rouges', 'Ricotta pancakes with berries', 'Panquecas de ricota com frutos vermelhos'), ['pdj'], 20,
  [('farine', 60), ('ricotta', 80), ('oeuf', 50), ('lait', 80), ('fruits-rouges', 100), ('sirop-erable', 15)],
  [('Mélange la farine, la ricotta, l’œuf et le lait.', 'Mix the flour, ricotta, egg and milk.', 'Mistura a farinha, a ricota, o ovo e o leite.'),
   ('Cuis de petites galettes 2 minutes de chaque côté.', 'Cook small pancakes for 2 minutes on each side.', 'Coze pequenas panquecas 2 minutos de cada lado.'),
   ('Sers avec les fruits et le sirop.', 'Serve with the fruit and syrup.', 'Serve com a fruta e o xarope.')])
r('crepes-sarrasin-pomme', ('Crêpes de sarrasin à la pomme', 'Buckwheat crêpes with apple', 'Crepes de trigo-sarraceno com maçã'), ['pdj'], 20,
  [('sarrasin', 60), ('lait', 150), ('oeuf', 50), ('pomme', 150), ('miel', 15)],
  [('Mélange la farine, le lait et l’œuf en une pâte fluide.', 'Whisk the flour, milk and egg into a thin batter.', 'Mistura a farinha, o leite e o ovo numa massa fluida.'),
   ('Cuis les crêpes et garnis-les de pomme poêlée et de miel.', 'Cook the crêpes and fill them with pan-fried apple and honey.', 'Coze os crepes e recheia com maçã salteada e mel.')])
r('gaufres-avoine', ('Gaufres à l’avoine', 'Oat waffles', 'Waffles de aveia'), ['pdj'], 20,
  [('avoine', 70), ('oeuf', 50), ('lait', 120), ('banane', 100), ('fruits-rouges', 80)],
  [('Mixe les flocons, l’œuf, le lait et la banane.', 'Blend the oats, egg, milk and banana.', 'Tritura a aveia, o ovo, o leite e a banana.'),
   ('Cuis dans un gaufrier 4 à 5 minutes et sers avec les fruits.', 'Cook in a waffle iron for 4 to 5 minutes and serve with the fruit.', 'Coze na máquina de waffles 4 a 5 minutos e serve com a fruta.')])
r('bowl-yaourt-granola', ('Bol de yaourt, muesli et poire', 'Yoghurt bowl with muesli and pear', 'Taça de iogurte com muesli e pera'), ['pdj', 'collation'], 3,
  [('yaourt', 200), ('muesli', 50), ('poire', 160)],
  [('Verse le yaourt dans un bol.', 'Pour the yoghurt into a bowl.', 'Deita o iogurte numa taça.'),
   ('Ajoute le muesli et la poire en dés.', 'Add the muesli and diced pear.', 'Junta o muesli e a pera em cubos.')])
r('bowl-skyr-mangue', ('Bol de skyr, mangue et graines', 'Skyr bowl with mango and seeds', 'Taça de skyr com manga e sementes'), ['pdj', 'recup'], 3,
  [('skyr', 200), ('mangue', 120), ('avoine', 40), ('graines-courge', 10)],
  [('Verse le skyr et ajoute la mangue, les flocons et les graines.', 'Pour the skyr and add the mango, oats and seeds.', 'Deita o skyr e junta a manga, a aveia e as sementes.')])
r('smoothie-bowl-myrtilles', ('Smoothie bowl aux fruits rouges', 'Berry smoothie bowl', 'Smoothie bowl de frutos vermelhos'), ['pdj'], 5,
  [('fruits-rouges', 150), ('banane', 120), ('skyr', 120), ('muesli', 40)],
  [('Mixe les fruits rouges surgelés, la banane et le skyr en une crème épaisse.', 'Blend the frozen berries, banana and skyr into a thick cream.', 'Tritura os frutos vermelhos congelados, a banana e o skyr num creme espesso.'),
   ('Verse dans un bol et ajoute le muesli.', 'Pour into a bowl and top with the muesli.', 'Deita numa taça e junta o muesli.')])
r('smoothie-mangue-ananas', ('Smoothie mangue et ananas', 'Mango and pineapple smoothie', 'Batido de manga e ananás'), ['pdj', 'recup'], 5,
  [('mangue', 120), ('ananas', 100), ('yaourt', 150), ('avoine', 30), ('lait', 150)],
  [('Mixe tout jusqu’à obtenir une texture lisse.', 'Blend everything until smooth.', 'Tritura tudo até ficar homogéneo.')])
r('smoothie-vert', ('Smoothie vert kiwi et épinards', 'Green kiwi and spinach smoothie', 'Batido verde de kiwi e espinafres'), ['pdj'], 5,
  [('kiwi', 150), ('banane', 120), ('epinards', 40), ('lait', 250), ('avoine', 30)],
  [('Mixe tout jusqu’à obtenir une texture lisse.', 'Blend everything until smooth.', 'Tritura tudo até ficar homogéneo.')])
r('pain-perdu', ('Pain perdu aux fruits rouges', 'French toast with berries', 'Rabanadas com frutos vermelhos'), ['pdj'], 15,
  [('pain-complet', 100), ('oeuf', 100), ('lait', 100), ('fruits-rouges', 100), ('sirop-erable', 15)],
  [('Trempe le pain dans les œufs battus avec le lait.', 'Soak the bread in the eggs beaten with the milk.', 'Embebe o pão nos ovos batidos com o leite.'),
   ('Dore 2 à 3 minutes de chaque côté et sers avec les fruits et le sirop.', 'Brown for 2 to 3 minutes on each side and serve with the fruit and syrup.', 'Aloura 2 a 3 minutos de cada lado e serve com a fruta e o xarope.')])
r('semoule-lait', ('Semoule au lait et abricots secs', 'Semolina pudding with dried apricots', 'Sêmola com leite e damascos secos'), ['pdj', 'veille'], 10,
  [('semoule', 60), ('lait', 300), ('abricots-secs', 30), ('miel', 15)],
  [('Verse la semoule en pluie dans le lait chaud et remue 5 minutes.', 'Sprinkle the semolina into the hot milk and stir for 5 minutes.', 'Deita a sêmola em chuva no leite quente e mexe 5 minutos.'),
   ('Ajoute les abricots en morceaux et le miel.', 'Add the chopped apricots and the honey.', 'Junta os damascos aos pedaços e o mel.')])
r('quinoa-pdj', ('Quinoa au lait, pomme et cannelle', 'Quinoa with milk, apple and cinnamon', 'Quinoa com leite, maçã e canela'), ['pdj'], 20,
  [('quinoa', 60), ('lait', 250), ('pomme', 150), ('amandes', 10)],
  [('Fais cuire le quinoa dans le lait 15 minutes à feu doux.', 'Simmer the quinoa in the milk for 15 minutes.', 'Coze a quinoa no leite 15 minutos em lume brando.'),
   ('Ajoute la pomme en dés, la cannelle et les amandes.', 'Add the diced apple, cinnamon and almonds.', 'Junta a maçã em cubos, a canela e as amêndoas.')])
r('chia-pudding', ('Pudding de chia aux fruits', 'Chia pudding with fruit', 'Pudim de chia com fruta'), ['pdj', 'collation'], 5,
  [('chia', 30), ('lait', 200), ('fruits-rouges', 100), ('muesli', 30)],
  [('La veille, mélange le chia et le lait, puis laisse au frais.', 'The night before, mix the chia and milk and chill.', 'Na véspera, mistura a chia e o leite e deixa no frio.'),
   ('Le matin, ajoute les fruits et le muesli.', 'In the morning, add the fruit and muesli.', 'De manhã, junta a fruta e o muesli.')],
  ('Se prépare pour 3 jours d’un coup.', 'Can be made 3 days ahead.', 'Prepara-se para 3 dias de uma vez.'))
r('bagel-oeuf', ('Pain complet, œuf et jambon', 'Wholemeal bread with egg and ham', 'Pão integral com ovo e fiambre'), ['pdj', 'recup'], 10,
  [('pain-complet', 100), ('oeuf', 50), ('jambon', 40), ('tomate', 60)],
  [('Cuis l’œuf au plat ou dur.', 'Fry or hard-boil the egg.', 'Estrela ou coze o ovo.'),
   ('Garnis le pain de jambon, de tomate et de l’œuf.', 'Fill the bread with ham, tomato and the egg.', 'Recheia o pão com fiambre, tomate e o ovo.')])
r('fromage-blanc-muesli', ('Fromage blanc, muesli et ananas', 'Fromage frais with muesli and pineapple', 'Queijo fresco com muesli e ananás'), ['pdj', 'recup'], 3,
  [('fromage-blanc', 200), ('muesli', 50), ('ananas', 100)],
  [('Mélange le fromage blanc, le muesli et l’ananas en morceaux.', 'Mix the fromage frais, muesli and chopped pineapple.', 'Mistura o queijo fresco, o muesli e o ananás aos pedaços.')])
r('pain-epices-lait', ('Pain d’épices et verre de lait', 'Gingerbread loaf with a glass of milk', 'Pão de especiarias com um copo de leite'), ['pdj', 'avant'], 2,
  [('pain-epices', 60), ('lait', 250), ('orange', 150)],
  [('Coupe deux tranches de pain d’épices.', 'Cut two slices of gingerbread loaf.', 'Corta duas fatias de pão de especiarias.'),
   ('Sers avec le lait et l’orange.', 'Serve with the milk and the orange.', 'Serve com o leite e a laranja.')])
r('riz-coco-mangue', ('Riz au lait de coco et mangue', 'Coconut rice pudding with mango', 'Arroz-doce de coco com manga'), ['pdj', 'veille', 'collation'], 25,
  [('riz', 60), ('lait-coco', 100), ('lait', 200), ('mangue', 100), ('sirop-erable', 15)],
  [('Fais cuire le riz dans les deux laits à feu doux 20 minutes.', 'Simmer the rice in both milks for 20 minutes.', 'Coze o arroz nos dois leites em lume brando 20 minutos.'),
   ('Sers avec la mangue et le sirop.', 'Serve with the mango and syrup.', 'Serve com a manga e o xarope.')])
r('tartine-banane-chocolat', ('Tartines banane et chocolat noir', 'Banana and dark chocolate toast', 'Tostas com banana e chocolate preto'), ['pdj', 'avant'], 5,
  [('pain-blanc', 80), ('banane', 120), ('chocolat', 10), ('lait', 200)],
  [('Fais griller le pain, ajoute la banane et le chocolat râpé.', 'Toast the bread, add the banana and grated chocolate.', 'Torra o pão, junta a banana e o chocolate ralado.'),
   ('Sers avec un verre de lait.', 'Serve with a glass of milk.', 'Serve com um copo de leite.')])
r('polenta-pdj', ('Polenta crémeuse aux fruits rouges', 'Creamy polenta with berries', 'Polenta cremosa com frutos vermelhos'), ['pdj'], 10,
  [('polenta', 60), ('lait', 300), ('fruits-rouges', 100), ('miel', 15)],
  [('Verse la polenta dans le lait chaud et remue 5 minutes.', 'Pour the polenta into the hot milk and stir for 5 minutes.', 'Deita a polenta no leite quente e mexe 5 minutos.'),
   ('Ajoute les fruits et le miel.', 'Add the fruit and honey.', 'Junta a fruta e o mel.')])
