from rec_pdj import r
# ---------------------------------------------------------------- veille de course (10)
r('riz-poulet-veille', ('Riz blanc, poulet et courgette', 'White rice with chicken and courgette', 'Arroz branco com frango e curgete'), ['veille', 'repas'], 20,
  [('riz', 150), ('poulet', 100), ('courgette', 80), ('huile-olive', 5)],
  [('Fais cuire le riz.', 'Cook the rice.', 'Coze o arroz.'),
   ('Poêle le poulet et la courgette pelée en dés.', 'Pan-fry the chicken and peeled diced courgette.', 'Salteia o frango e a curgete descascada em cubos.')],
  ('Peu de fibres et de graisses : se digère bien la veille d’une course.', 'Low in fibre and fat: easy to digest the day before a race.', 'Pouca fibra e gordura: digere-se bem na véspera de uma prova.'))
r('pates-parmesan-veille', ('Pâtes au beurre et parmesan, jambon', 'Pasta with butter, parmesan and ham', 'Massa com manteiga, parmesão e fiambre'), ['veille'], 15,
  [('pates', 150), ('parmesan', 15), ('jambon', 50), ('huile-olive', 5)],
  [('Fais cuire les pâtes.', 'Cook the pasta.', 'Coze a massa.'),
   ('Mélange avec le parmesan, le jambon en lanières et l’huile.', 'Toss with the parmesan, ham strips and oil.', 'Mistura com o parmesão, o fiambre em tiras e o azeite.')])
r('gnocchi-veille', ('Gnocchis à la sauce tomate douce', 'Gnocchi in mild tomato sauce', 'Gnocchi com molho de tomate suave'), ['veille'], 15,
  [('gnocchi', 350), ('sauce-tomate', 150), ('parmesan', 10)],
  [('Fais cuire les gnocchis jusqu’à ce qu’ils remontent.', 'Cook the gnocchi until they float.', 'Coze os gnocchi até subirem.'),
   ('Mélange avec le coulis chaud et le parmesan.', 'Toss with the hot passata and parmesan.', 'Mistura com o molho quente e o parmesão.')])
r('pdt-poisson-veille', ('Purée et poisson blanc', 'Mashed potato with white fish', 'Puré com peixe branco'), ['veille', 'repas'], 25,
  [('pdt', 400), ('cabillaud', 110), ('lait', 100)],
  [('Fais cuire les pommes de terre et écrase-les avec le lait.', 'Boil the potatoes and mash them with the milk.', 'Coze as batatas e esmaga-as com o leite.'),
   ('Cuis le poisson à la vapeur 8 minutes.', 'Steam the fish for 8 minutes.', 'Coze o peixe a vapor 8 minutos.')])
r('nouilles-veille', ('Nouilles de riz, œuf et sauce soja', 'Rice noodles with egg and soy sauce', 'Noodles de arroz com ovo e molho de soja'), ['veille'], 15,
  [('nouilles', 140), ('oeuf', 50), ('sauce-soja', 15), ('carotte', 50)],
  [('Fais tremper les nouilles.', 'Soak the noodles.', 'Demolha os noodles.'),
   ('Fais-les sauter avec l’œuf battu, la carotte râpée et la sauce soja.', 'Stir-fry them with the beaten egg, grated carrot and soy sauce.', 'Salteia-os com o ovo batido, a cenoura ralada e o molho de soja.')])
r('semoule-poulet-veille', ('Semoule, poulet et carottes fondantes', 'Couscous with chicken and soft carrots', 'Cuscuz com frango e cenouras macias'), ['veille', 'repas'], 25,
  [('semoule', 130), ('poulet', 100), ('carotte', 120), ('huile-olive', 5)],
  [('Fais cuire les carottes en rondelles 15 minutes.', 'Cook the sliced carrots for 15 minutes.', 'Coze as cenouras às rodelas 15 minutos.'),
   ('Gonfle la semoule, poêle le poulet et mélange.', 'Soak the couscous, pan-fry the chicken and combine.', 'Hidrata o cuscuz, salteia o frango e mistura.')])
r('risotto-veille', ('Risotto au parmesan', 'Parmesan risotto', 'Risoto de parmesão'), ['veille'], 30,
  [('riz', 140), ('parmesan', 20), ('oignon', 30), ('dinde', 80)],
  [('Fais revenir l’oignon et le riz, ajoute le bouillon louche par louche 18 minutes.', 'Fry the onion and rice, then add stock a ladle at a time for 18 minutes.', 'Aloura a cebola e o arroz e junta caldo concha a concha 18 minutos.'),
   ('Termine avec le parmesan et la dinde poêlée.', 'Finish with the parmesan and pan-fried turkey.', 'Termina com o parmesão e o peru salteado.')])
r('pain-pates-tomate-veille', ('Pâtes à la tomate et tartine de pain blanc', 'Tomato pasta with white bread', 'Massa com tomate e pão branco'), ['veille'], 15,
  [('pates', 130), ('sauce-tomate', 150), ('pain-blanc', 50), ('parmesan', 10)],
  [('Fais cuire les pâtes et réchauffe le coulis.', 'Cook the pasta and warm the passata.', 'Coze a massa e aquece o molho.'),
   ('Sers avec le parmesan et le pain.', 'Serve with the parmesan and bread.', 'Serve com o parmesão e o pão.')])
r('riz-cantonais-veille', ('Riz cantonais léger', 'Light egg-fried rice', 'Arroz chau-chau leve'), ['veille', 'repas'], 20,
  [('riz', 140), ('oeuf', 50), ('jambon', 40), ('petits-pois', 50), ('sauce-soja', 10)],
  [('Fais cuire le riz la veille ou laisse-le refroidir.', 'Cook the rice ahead or let it cool.', 'Coze o arroz na véspera ou deixa arrefecer.'),
   ('Fais-le sauter avec l’œuf, le jambon, les petits pois et la sauce soja.', 'Stir-fry it with the egg, ham, peas and soy sauce.', 'Salteia-o com o ovo, o fiambre, as ervilhas e o molho de soja.')])
r('crepes-veille', ('Crêpes au sucre et compote', 'Crêpes with sugar and apple sauce', 'Crepes com açúcar e compota'), ['veille', 'collation'], 20,
  [('farine', 70), ('lait', 150), ('oeuf', 50), ('compote', 150), ('miel', 15)],
  [('Mélange la farine, le lait et l’œuf.', 'Whisk the flour, milk and egg.', 'Mistura a farinha, o leite e o ovo.'),
   ('Cuis les crêpes et sers avec la compote et le miel.', 'Cook the crêpes and serve with the apple sauce and honey.', 'Coze os crepes e serve com a compota e o mel.')])

# ---------------------------------------------------------------- avant la séance (8)
r('compote-biscuits', ('Compote et biscuits secs', 'Apple sauce and plain biscuits', 'Compota e bolachas simples'), ['avant', 'collation'], 1,
  [('compote', 100), ('petit-beurre', 25)],
  [('Mange la compote et les biscuits 45 à 60 minutes avant.', 'Eat the apple sauce and biscuits 45 to 60 minutes before.', 'Come a compota e as bolachas 45 a 60 minutos antes.')])
r('pain-epices-banane', ('Pain d’épices et banane', 'Gingerbread loaf and banana', 'Pão de especiarias e banana'), ['avant', 'collation'], 1,
  [('pain-epices', 40), ('banane', 120)],
  [('Mange-les 1 heure avant la séance.', 'Eat them 1 hour before the session.', 'Come-os 1 hora antes da sessão.')])
r('dattes-eau', ('Dattes et verre d’eau', 'Dates and a glass of water', 'Tâmaras e um copo de água'), ['avant'], 1,
  [('dattes', 40), ('eau', 250)],
  [('Mange 4 à 5 dattes 30 à 45 minutes avant et bois un verre d’eau.', 'Eat 4 to 5 dates 30 to 45 minutes before and drink a glass of water.', 'Come 4 a 5 tâmaras 30 a 45 minutos antes e bebe um copo de água.')])
r('tartine-miel', ('Tartine de pain blanc au miel', 'White bread with honey', 'Pão branco com mel'), ['avant'], 2,
  [('pain-blanc', 60), ('miel', 20)],
  [('Tartine le miel sur le pain.', 'Spread the honey on the bread.', 'Barra o mel no pão.')])
r('riz-souffle-confiture', ('Galettes de riz et confiture', 'Rice cakes with jam', 'Bolachas de arroz com doce'), ['avant', 'pendant'], 2,
  [('galettes-riz', 24), ('confiture', 30)],
  [('Tartine la confiture sur les galettes.', 'Spread the jam on the rice cakes.', 'Barra o doce nas bolachas de arroz.')])
r('yaourt-miel-avant', ('Petit yaourt au miel et banane', 'Small yoghurt with honey and banana', 'Iogurte pequeno com mel e banana'), ['avant'], 2,
  [('yaourt', 125), ('miel', 15), ('banane', 80)],
  [('Mélange et mange 1 heure avant la séance.', 'Mix and eat 1 hour before the session.', 'Mistura e come 1 hora antes da sessão.')])
r('jus-biscuits', ('Jus d’orange et biscuits secs', 'Orange juice and plain biscuits', 'Sumo de laranja e bolachas simples'), ['avant'], 1,
  [('jus-orange', 250), ('petit-beurre', 20)],
  [('Bois le jus et mange les biscuits 45 minutes avant.', 'Drink the juice and eat the biscuits 45 minutes before.', 'Bebe o sumo e come as bolachas 45 minutos antes.')])
r('cornflakes-avant', ('Petit bol de pétales de maïs', 'Small bowl of cornflakes', 'Taça pequena de flocos de milho'), ['avant'], 2,
  [('cornflakes', 40), ('lait', 150)],
  [('Verse le lait sur les pétales, 1 à 2 heures avant.', 'Pour the milk over the cornflakes, 1 to 2 hours before.', 'Deita o leite sobre os flocos, 1 a 2 horas antes.')])

# ---------------------------------------------------------------- récupération (6)
r('lait-banane-recup', ('Lait frappé banane et cacao', 'Banana and cocoa milkshake', 'Batido de banana e cacau'), ['recup'], 3,
  [('lait', 350), ('banane', 120), ('cacao', 10), ('avoine', 20)],
  [('Mixe tout et bois dans l’heure qui suit la séance.', 'Blend everything and drink within an hour of the session.', 'Tritura tudo e bebe na hora a seguir à sessão.')])
r('skyr-fruits-recup', ('Skyr, kiwi et galettes de riz', 'Skyr with kiwi and rice cakes', 'Skyr com kiwi e bolachas de arroz'), ['recup', 'collation'], 3,
  [('skyr', 200), ('kiwi', 150), ('galettes-riz', 24), ('miel', 10)],
  [('Mélange le skyr et le miel, ajoute les kiwis et mange les galettes à côté.', 'Mix the skyr with the honey, add the kiwis and eat the rice cakes alongside.', 'Mistura o skyr com o mel, junta os kiwis e come as bolachas à parte.')])
r('sandwich-thon-recup', ('Sandwich thon et œuf', 'Tuna and egg sandwich', 'Sanduíche de atum e ovo'), ['recup', 'repas'], 10,
  [('pain-complet', 100), ('thon', 80), ('oeuf', 50), ('salade', 30)],
  [('Écrase l’œuf dur avec le thon.', 'Mash the hard-boiled egg with the tuna.', 'Esmaga o ovo cozido com o atum.'),
   ('Garnis le pain avec la salade.', 'Fill the bread with the lettuce.', 'Recheia o pão com a alface.')])
r('riz-au-lait-recup', ('Riz au lait et fruits rouges', 'Rice pudding with berries', 'Arroz-doce com frutos vermelhos'), ['recup', 'collation'], 25,
  [('riz', 50), ('lait', 300), ('fruits-rouges', 100), ('miel', 15)],
  [('Fais cuire le riz dans le lait 20 minutes en remuant.', 'Cook the rice in the milk for 20 minutes, stirring.', 'Coze o arroz no leite 20 minutos, mexendo.'),
   ('Sers avec les fruits rouges et le miel.', 'Serve with the berries and honey.', 'Serve com os frutos vermelhos e o mel.')],
  ('Se prépare d’avance pour 2 jours.', 'Can be made 2 days ahead.', 'Prepara-se com 2 dias de antecedência.'))
r('bagel-oeuf-recup', ('Pain, œufs brouillés et jus d’orange', 'Bread, scrambled eggs and orange juice', 'Pão, ovos mexidos e sumo de laranja'), ['recup'], 10,
  [('pain-complet', 80), ('oeuf', 100), ('jus-orange', 200)],
  [('Brouille les œufs à feu doux.', 'Scramble the eggs over a low heat.', 'Mexe os ovos em lume brando.'),
   ('Sers avec le pain grillé et le jus.', 'Serve with the toast and juice.', 'Serve com o pão torrado e o sumo.')])
r('smoothie-cottage', ('Smoothie fruits rouges et cottage', 'Berry and cottage cheese smoothie', 'Batido de frutos vermelhos e cottage'), ['recup'], 5,
  [('fruits-rouges', 150), ('cottage', 100), ('lait', 200), ('banane', 100)],
  [('Mixe tout jusqu’à obtenir une texture lisse.', 'Blend everything until smooth.', 'Tritura tudo até ficar homogéneo.')])

# ---------------------------------------------------------------- collations (12)
r('pomme-amandes', ('Pomme et amandes', 'Apple and almonds', 'Maçã e amêndoas'), ['collation'], 1,
  [('pomme', 150), ('amandes', 20)],
  [('À emporter : une pomme et une petite poignée d’amandes.', 'To take with you: an apple and a small handful of almonds.', 'Para levar: uma maçã e um pequeno punhado de amêndoas.')])
r('banane-beurre-amande', ('Banane et purée d’amande', 'Banana with almond butter', 'Banana com manteiga de amêndoa'), ['collation', 'avant'], 1,
  [('banane', 120), ('puree-amande', 15)],
  [('Trempe la banane dans la purée d’amande.', 'Dip the banana in the almond butter.', 'Mergulha a banana na manteiga de amêndoa.')])
r('cottage-ananas', ('Cottage cheese et ananas', 'Cottage cheese with pineapple', 'Queijo cottage com ananás'), ['collation', 'recup'], 2,
  [('cottage', 150), ('ananas', 100)],
  [('Mélange le cottage cheese et l’ananas en morceaux.', 'Mix the cottage cheese with the chopped pineapple.', 'Mistura o cottage com o ananás aos pedaços.')])
r('yaourt-noix-miel', ('Yaourt, noix et miel', 'Yoghurt with walnuts and honey', 'Iogurte com nozes e mel'), ['collation'], 2,
  [('yaourt', 150), ('noix', 15), ('miel', 10)],
  [('Verse le miel et les noix sur le yaourt.', 'Top the yoghurt with the honey and walnuts.', 'Deita o mel e as nozes sobre o iogurte.')])
r('edamame-sel', ('Edamame au sel', 'Salted edamame', 'Edamame com sal'), ['collation'], 6,
  [('edamame', 120), ('sel', 1)],
  [('Fais cuire les edamame 5 minutes et sale légèrement.', 'Boil the edamame for 5 minutes and salt lightly.', 'Coze os edamame 5 minutos e salga ligeiramente.')])
r('tartine-ricotta-tomate', ('Tartine ricotta et tomate', 'Ricotta and tomato toast', 'Tosta com ricota e tomate'), ['collation'], 3,
  [('pain-complet', 50), ('ricotta', 50), ('tomate', 80)],
  [('Tartine la ricotta, ajoute la tomate, du sel et du poivre.', 'Spread the ricotta, add the tomato, salt and pepper.', 'Barra a ricota e junta o tomate, sal e pimenta.')])
r('carottes-houmous', ('Bâtonnets de carotte et houmous', 'Carrot sticks with hummus', 'Palitos de cenoura com húmus'), ['collation'], 5,
  [('carotte', 120), ('pois-chiches', 80), ('huile-olive', 5)],
  [('Mixe les pois chiches avec l’huile et du citron, trempe les carottes.', 'Blend the chickpeas with the oil and lemon and dip the carrots.', 'Tritura o grão com o azeite e limão e mergulha as cenouras.')])
r('abricots-noisettes', ('Abricots secs et noisettes', 'Dried apricots and hazelnuts', 'Damascos secos e avelãs'), ['collation', 'pendant'], 1,
  [('abricots-secs', 40), ('noisettes', 15)],
  [('Mélange dans une petite boîte à emporter.', 'Mix in a small box to take with you.', 'Mistura numa caixinha para levar.')])
r('muffin-banane', ('Muffins banane et avoine', 'Banana oat muffins', 'Queques de banana e aveia'), ['collation', 'avant'], 30,
  [('avoine', 40), ('banane', 100), ('oeuf', 25), ('lait', 40), ('miel', 10)],
  [('Mixe tous les ingrédients et verse dans des moules.', 'Blend all the ingredients and pour into moulds.', 'Tritura todos os ingredientes e deita em formas.'),
   ('Cuis 20 minutes à 180 °C.', 'Bake for 20 minutes at 180 °C.', 'Coze 20 minutos a 180 °C.')],
  ('Une portion = 2 muffins ; se congèle bien.', 'One serving = 2 muffins; they freeze well.', 'Uma dose = 2 queques; congelam bem.'))
r('barres-cereales', ('Barres de céréales maison', 'Homemade cereal bars', 'Barras de cereais caseiras'), ['collation', 'pendant'], 30,
  [('avoine', 40), ('dattes', 30), ('beurre-cacahuete', 10), ('raisins-secs', 15)],
  [('Mixe les dattes avec le beurre de cacahuète, ajoute les flocons et les raisins.', 'Blend the dates with the peanut butter and add the oats and raisins.', 'Tritura as tâmaras com a manteiga de amendoim e junta a aveia e as passas.'),
   ('Tasse dans un moule et laisse prendre au frais, puis coupe en barres.', 'Press into a tin, chill until firm and cut into bars.', 'Calca numa forma, deixa solidificar no frio e corta em barras.')],
  ('Une portion = 2 barres ; à préparer pour la semaine.', 'One serving = 2 bars; make a batch for the week.', 'Uma dose = 2 barras; prepara para a semana.'))
r('poire-chocolat', ('Poire et carré de chocolat noir', 'Pear and a square of dark chocolate', 'Pera e um quadrado de chocolate preto'), ['collation'], 1,
  [('poire', 160), ('chocolat', 10)],
  [('Une poire et un carré de chocolat noir.', 'A pear and a square of dark chocolate.', 'Uma pera e um quadrado de chocolate preto.')])
r('oeufs-durs-pain', ('Œufs durs et galettes de riz', 'Hard-boiled eggs and rice cakes', 'Ovos cozidos e bolachas de arroz'), ['collation'], 10,
  [('oeuf', 100), ('galettes-riz', 16), ('tomate', 80)],
  [('Fais cuire les œufs 9 minutes, écale-les et sers avec les galettes et la tomate.', 'Boil the eggs for 9 minutes, peel and serve with the rice cakes and tomato.', 'Coze os ovos 9 minutos, descasca-os e serve com as bolachas e o tomate.')])

# ---------------------------------------------------------------- pendant l'effort (4)
r('pates-fruits-effort', ('Pâtes de fruits', 'Fruit jellies', 'Gomas de fruta'), ['pendant'], 1,
  [('pate-fruits', 40)],
  [('Emporte 3 à 4 pâtes de fruits et prends-en une toutes les 20 minutes.', 'Take 3 to 4 fruit jellies and have one every 20 minutes.', 'Leva 3 a 4 gomas de fruta e come uma a cada 20 minutos.')],
  ('Environ 30 g de glucides : de quoi tenir une heure.', 'About 30 g of carbohydrate: enough for an hour.', 'Cerca de 30 g de hidratos de carbono: o suficiente para uma hora.'))
r('boisson-sirop-effort', ('Boisson d’effort au sirop d’érable', 'Maple syrup sports drink', 'Bebida de esforço com xarope de ácer'), ['pendant'], 2,
  [('eau', 600), ('sirop-erable', 50), ('sel', 1)],
  [('Mélange l’eau, le sirop et une pincée de sel dans un bidon.', 'Mix the water, syrup and a pinch of salt in a bottle.', 'Mistura a água, o xarope e uma pitada de sal num bidão.')],
  ('Environ 35 g de glucides par bidon.', 'About 35 g of carbohydrate per bottle.', 'Cerca de 35 g de hidratos de carbono por bidão.'))
r('dattes-effort', ('Dattes à emporter', 'Dates to carry', 'Tâmaras para levar'), ['pendant'], 1,
  [('dattes', 40)],
  [('Emporte 5 dattes dénoyautées et mange-en une toutes les 15 minutes.', 'Carry 5 pitted dates and eat one every 15 minutes.', 'Leva 5 tâmaras sem caroço e come uma a cada 15 minutos.')])
r('pain-epices-effort', ('Pain d’épices en cubes', 'Gingerbread loaf cubes', 'Pão de especiarias em cubos'), ['pendant'], 2,
  [('pain-epices', 40)],
  [('Coupe deux tranches en cubes et emporte-les dans une petite poche.', 'Cut two slices into cubes and carry them in a small bag.', 'Corta duas fatias em cubos e leva-os num saquinho.')])
r('salade-riz-thon-oeuf', ('Salade de riz, thon, œuf et poivron', 'Rice salad with tuna, egg and pepper', 'Salada de arroz com atum, ovo e pimento'), ['repas', 'recup'], 20,
  [('riz', 80), ('thon', 90), ('oeuf', 50), ('poivron', 80), ('mais', 40), ('huile-olive', 10)],
  [('Fais cuire le riz et l’œuf, laisse refroidir.', 'Cook the rice and egg and let them cool.', 'Coze o arroz e o ovo e deixa arrefecer.'),
   ('Mélange avec le thon, le poivron en dés, le maïs et l’huile.', 'Mix with the tuna, diced pepper, sweetcorn and oil.', 'Mistura com o atum, o pimento em cubos, o milho e o azeite.')],
  ('Se garde 2 jours au frais : pratique pour le midi.', 'Keeps 2 days in the fridge: handy for lunch.', 'Conserva-se 2 dias no frigorífico: prático para o almoço.'))
