from rec_pdj import r
# ---------------------------------------------------------------- repas : poisson
r('saumon-riz-edamame', ('Bol de saumon, riz et edamame', 'Salmon, rice and edamame bowl', 'Taça de salmão, arroz e edamame'), ['repas'], 20,
  [('riz', 80), ('saumon', 120), ('edamame', 60), ('concombre', 80), ('sauce-soja', 10)],
  [('Fais cuire le riz et les edamame.', 'Cook the rice and edamame.', 'Coze o arroz e os edamame.'),
   ('Assemble avec le saumon cuit, le concombre et la sauce soja.', 'Assemble with the cooked salmon, cucumber and soy sauce.', 'Monta com o salmão cozinhado, o pepino e o molho de soja.')])
r('saumon-pates-citron', ('Pâtes au saumon et citron', 'Salmon and lemon pasta', 'Massa com salmão e limão'), ['repas', 'veille'], 20,
  [('pates', 110), ('saumon', 100), ('creme-legere', 40), ('epinards', 60)],
  [('Fais cuire les pâtes.', 'Cook the pasta.', 'Coze a massa.'),
   ('Poêle le saumon en dés, ajoute la crème, les épinards et du citron.', 'Pan-fry the diced salmon, add the cream, spinach and lemon.', 'Salteia o salmão em cubos e junta as natas, os espinafres e limão.')])
r('saumon-quinoa-legumes', ('Saumon, quinoa et légumes rôtis', 'Salmon with quinoa and roast vegetables', 'Salmão com quinoa e legumes assados'), ['repas'], 30,
  [('quinoa', 75), ('saumon', 120), ('courgette', 100), ('poivron', 100), ('huile-olive', 5)],
  [('Rôtis les légumes en cubes 20 minutes à 200 °C avec le saumon les 10 dernières minutes.', 'Roast the cubed vegetables for 20 minutes at 200 °C, adding the salmon for the last 10 minutes.', 'Assa os legumes em cubos 20 minutos a 200 °C, juntando o salmão nos últimos 10 minutos.'),
   ('Sers avec le quinoa.', 'Serve with the quinoa.', 'Serve com a quinoa.')])
r('cabillaud-curry', ('Curry de cabillaud et riz', 'Cod curry with rice', 'Caril de bacalhau fresco com arroz'), ['repas'], 25,
  [('riz', 85), ('cabillaud', 140), ('lait-coco', 80), ('epinards', 80), ('tomate', 100)],
  [('Fais mijoter les tomates et le lait de coco avec du curry 10 minutes.', 'Simmer the tomatoes and coconut milk with curry powder for 10 minutes.', 'Coze os tomates e o leite de coco com caril durante 10 minutos.'),
   ('Ajoute le cabillaud en morceaux et les épinards, cuis 6 minutes, sers avec le riz.', 'Add the cod pieces and spinach, cook for 6 minutes and serve with the rice.', 'Junta o bacalhau aos pedaços e os espinafres, coze 6 minutos e serve com o arroz.')])
r('cabillaud-puree-poireau', ('Cabillaud, purée et fondue de poireaux', 'Cod with mash and soft leeks', 'Bacalhau com puré e alho-francês estufado'), ['repas'], 30,
  [('cabillaud', 140), ('pdt', 300), ('poireau', 150), ('lait', 80)],
  [('Fais cuire les pommes de terre et écrase-les avec le lait.', 'Boil the potatoes and mash them with the milk.', 'Coze as batatas e esmaga-as com o leite.'),
   ('Fais fondre les poireaux et cuis le cabillaud dessus à couvert 8 minutes.', 'Soften the leeks and cook the cod on top, covered, for 8 minutes.', 'Estufa o alho-francês e coze o bacalhau por cima, tapado, 8 minutos.')])
r('cabillaud-tacos', ('Tacos de poisson et chou', 'Fish tacos with cabbage', 'Tacos de peixe com couve'), ['repas'], 20,
  [('tortilla-mais', 90), ('cabillaud', 130), ('salade', 50), ('avocat', 40), ('yaourt', 40)],
  [('Poêle le cabillaud avec du paprika et émiette-le.', 'Pan-fry the cod with paprika and flake it.', 'Salteia o bacalhau com pimentão-doce e desfia-o.'),
   ('Garnis les galettes de poisson, salade, avocat et yaourt.', 'Fill the tortillas with fish, lettuce, avocado and yoghurt.', 'Recheia as tortilhas com peixe, alface, abacate e iogurte.')])
r('thon-salade-nicoise', ('Salade niçoise au thon', 'Tuna niçoise salad', 'Salada niçoise de atum'), ['repas'], 20,
  [('pdt', 200), ('thon', 100), ('oeuf', 50), ('haricots-verts', 100), ('tomate', 100), ('olives', 20), ('huile-olive', 10)],
  [('Fais cuire les pommes de terre, les haricots et l’œuf.', 'Cook the potatoes, beans and egg.', 'Coze as batatas, o feijão-verde e o ovo.'),
   ('Assemble avec le thon, les tomates, les olives et l’huile.', 'Assemble with the tuna, tomatoes, olives and oil.', 'Monta com o atum, os tomates, as azeitonas e o azeite.')])
r('thon-wrap', ('Wrap au thon et maïs', 'Tuna and sweetcorn wrap', 'Wrap de atum e milho'), ['repas', 'recup'], 10,
  [('tortilla', 120), ('thon', 100), ('mais', 50), ('salade', 30), ('fromage-blanc', 40)],
  [('Mélange le thon, le maïs et le fromage blanc.', 'Mix the tuna, sweetcorn and fromage frais.', 'Mistura o atum, o milho e o queijo fresco.'),
   ('Garnis les galettes avec la salade et roule.', 'Fill the tortillas with lettuce and roll up.', 'Recheia as tortilhas com alface e enrola.')])
r('thon-riz-curry', ('Riz sauté au thon et petits pois', 'Fried rice with tuna and peas', 'Arroz salteado com atum e ervilhas'), ['repas', 'veille'], 20,
  [('riz', 100), ('thon', 100), ('petits-pois', 80), ('oeuf', 50), ('sauce-soja', 10)],
  [('Fais cuire le riz.', 'Cook the rice.', 'Coze o arroz.'),
   ('Fais-le sauter avec les petits pois, l’œuf battu, le thon et la sauce soja.', 'Stir-fry it with the peas, beaten egg, tuna and soy sauce.', 'Salteia-o com as ervilhas, o ovo batido, o atum e o molho de soja.')])
r('sardines-pdt', ('Sardines, pommes de terre et salade', 'Sardines with potatoes and salad', 'Sardinhas com batatas e salada'), ['repas'], 20,
  [('sardines', 100), ('pdt', 300), ('salade', 60), ('tomate', 100), ('huile-olive', 5)],
  [('Fais cuire les pommes de terre.', 'Boil the potatoes.', 'Coze as batatas.'),
   ('Sers avec les sardines, la salade et les tomates.', 'Serve with the sardines, salad and tomatoes.', 'Serve com as sardinhas, a salada e os tomates.')])
r('sardines-pates', ('Pâtes aux sardines et tomate', 'Pasta with sardines and tomato', 'Massa com sardinhas e tomate'), ['repas'], 20,
  [('pates', 110), ('sardines', 90), ('sauce-tomate', 150), ('oignon', 40)],
  [('Fais cuire les pâtes.', 'Cook the pasta.', 'Coze a massa.'),
   ('Fais revenir l’oignon, ajoute le coulis et les sardines émiettées 5 minutes.', 'Fry the onion, add the passata and flaked sardines for 5 minutes.', 'Aloura a cebola e junta o molho e as sardinhas desfiadas 5 minutos.')])
r('maquereau-boulgour', ('Maquereau, boulgour et betterave', 'Mackerel with bulgur and beetroot', 'Cavala com bulgur e beterraba'), ['repas'], 20,
  [('boulgour', 80), ('maquereau', 100), ('betterave', 100), ('salade', 40)],
  [('Fais gonfler le boulgour 10 minutes dans l’eau bouillante.', 'Soak the bulgur in boiling water for 10 minutes.', 'Demolha o bulgur 10 minutos em água a ferver.'),
   ('Sers avec le maquereau, la betterave en dés et la salade.', 'Serve with the mackerel, diced beetroot and salad.', 'Serve com a cavala, a beterraba em cubos e a salada.')])
r('truite-pdt-vapeur', ('Truite, pommes de terre vapeur et brocoli', 'Trout with steamed potatoes and broccoli', 'Truta com batatas a vapor e brócolos'), ['repas'], 25,
  [('truite', 140), ('pdt', 300), ('brocoli', 150), ('huile-olive', 5)],
  [('Fais cuire les pommes de terre et le brocoli à la vapeur.', 'Steam the potatoes and broccoli.', 'Coze as batatas e os brócolos a vapor.'),
   ('Cuis la truite 12 minutes au four à 180 °C.', 'Bake the trout for 12 minutes at 180 °C.', 'Coze a truta 12 minutos no forno a 180 °C.')])
r('poisson-riz-coco', ('Poisson au lait de coco et riz', 'Fish in coconut milk with rice', 'Peixe com leite de coco e arroz'), ['repas'], 25,
  [('riz', 85), ('cabillaud', 130), ('lait-coco', 80), ('poivron', 100), ('oignon', 40)],
  [('Fais revenir l’oignon et le poivron, ajoute le lait de coco.', 'Fry the onion and pepper, add the coconut milk.', 'Aloura a cebola e o pimento e junta o leite de coco.'),
   ('Pose le poisson dessus et cuis 8 minutes à couvert, sers avec le riz.', 'Lay the fish on top, cook covered for 8 minutes and serve with the rice.', 'Coloca o peixe por cima, coze tapado 8 minutos e serve com o arroz.')])
r('saumon-wrap', ('Wrap au saumon et fromage frais', 'Salmon and cream cheese wrap', 'Wrap de salmão e queijo fresco'), ['repas', 'recup'], 10,
  [('tortilla', 120), ('saumon', 80), ('fromage-blanc', 50), ('epinards', 30), ('concombre', 60)],
  [('Tartine le fromage blanc, ajoute le saumon, les épinards et le concombre.', 'Spread the fromage frais and add the salmon, spinach and cucumber.', 'Barra o queijo fresco e junta o salmão, os espinafres e o pepino.'),
   ('Roule et coupe en deux.', 'Roll up and cut in half.', 'Enrola e corta ao meio.')])
r('poke-thon', ('Poke bowl thon, mangue et avocat', 'Tuna poke bowl with mango and avocado', 'Poke bowl de atum, manga e abacate'), ['repas'], 20,
  [('riz', 80), ('thon', 100), ('mangue', 80), ('avocat', 40), ('edamame', 40), ('sauce-soja', 10)],
  [('Fais cuire le riz et laisse-le tiédir.', 'Cook the rice and let it cool slightly.', 'Coze o arroz e deixa amornar.'),
   ('Dispose dessus le thon, la mangue, l’avocat et les edamame, arrose de sauce soja.', 'Top with the tuna, mango, avocado and edamame and drizzle with soy sauce.', 'Dispõe por cima o atum, a manga, o abacate e os edamame e rega com molho de soja.')])
r('gratin-poisson', ('Gratin de poisson et épinards', 'Fish and spinach gratin', 'Gratinado de peixe e espinafres'), ['repas'], 35,
  [('cabillaud', 130), ('epinards', 150), ('pdt', 250), ('lait', 100), ('emmental', 20)],
  [('Dispose les pommes de terre cuites en rondelles, les épinards et le poisson dans un plat.', 'Layer the cooked sliced potatoes, spinach and fish in a dish.', 'Dispõe as batatas cozidas às rodelas, os espinafres e o peixe num tabuleiro.'),
   ('Verse le lait, parsème de fromage et cuis 20 minutes à 200 °C.', 'Pour over the milk, sprinkle with cheese and bake for 20 minutes at 200 °C.', 'Rega com o leite, polvilha com queijo e coze 20 minutos a 200 °C.')])

# ---------------------------------------------------------------- repas : végétarien et végétalien
r('lasagnes-legumes', ('Lasagnes aux légumes et ricotta', 'Vegetable and ricotta lasagne', 'Lasanha de legumes e ricota'), ['repas'], 50,
  [('pates', 90), ('ricotta', 80), ('courgette', 150), ('sauce-tomate', 150), ('mozzarella', 30)],
  [('Fais revenir la courgette en dés.', 'Sauté the diced courgette.', 'Salteia a curgete em cubos.'),
   ('Monte les couches de feuilles, de coulis, de légumes et de ricotta.', 'Layer the sheets, passata, vegetables and ricotta.', 'Monta camadas de folhas, molho, legumes e ricota.'),
   ('Couvre de mozzarella et cuis 30 minutes à 180 °C.', 'Top with mozzarella and bake for 30 minutes at 180 °C.', 'Cobre com mozzarella e coze 30 minutos a 180 °C.')])
r('chili-sin-carne', ('Chili sin carne', 'Chilli sin carne', 'Chili sem carne'), ['repas'], 30,
  [('riz', 80), ('haricots-rouges', 150), ('lentilles', 100), ('sauce-tomate', 150), ('mais', 50), ('poivron', 80)],
  [('Fais revenir le poivron avec du cumin et du paprika.', 'Fry the pepper with cumin and paprika.', 'Aloura o pimento com cominhos e pimentão-doce.'),
   ('Ajoute les haricots, les lentilles, le maïs et le coulis, laisse mijoter 20 minutes.', 'Add the beans, lentils, sweetcorn and passata and simmer for 20 minutes.', 'Junta o feijão, as lentilhas, o milho e o molho e deixa cozinhar 20 minutos.'),
   ('Sers avec le riz.', 'Serve with the rice.', 'Serve com o arroz.')])
r('curry-lentilles-patate', ('Curry de lentilles et patate douce', 'Lentil and sweet potato curry', 'Caril de lentilhas e batata-doce'), ['repas'], 30,
  [('lentilles-corail', 70), ('patate-douce', 200), ('lait-coco', 80), ('epinards', 60), ('riz', 60)],
  [('Fais cuire les lentilles et la patate douce en dés avec du curry et 300 ml d’eau, 20 minutes.', 'Cook the lentils and diced sweet potato with curry powder and 300 ml of water for 20 minutes.', 'Coze as lentilhas e a batata-doce em cubos com caril e 300 ml de água durante 20 minutos.'),
   ('Ajoute le lait de coco et les épinards, sers avec le riz.', 'Add the coconut milk and spinach and serve with the rice.', 'Junta o leite de coco e os espinafres e serve com o arroz.')])
r('tofu-saute-brocoli', ('Tofu sauté au brocoli et riz', 'Stir-fried tofu with broccoli and rice', 'Tofu salteado com brócolos e arroz'), ['repas'], 20,
  [('riz', 85), ('tofu', 150), ('brocoli', 150), ('sauce-soja', 15), ('graines-courge', 10)],
  [('Fais cuire le riz et le brocoli.', 'Cook the rice and broccoli.', 'Coze o arroz e os brócolos.'),
   ('Dore le tofu en cubes, ajoute le brocoli et la sauce soja.', 'Brown the cubed tofu, add the broccoli and soy sauce.', 'Aloura o tofu em cubos e junta os brócolos e o molho de soja.')])
r('tofu-curry-vert', ('Curry vert de tofu et légumes', 'Green tofu and vegetable curry', 'Caril verde de tofu e legumes'), ['repas'], 25,
  [('riz', 80), ('tofu', 140), ('lait-coco', 100), ('haricots-verts', 100), ('courgette', 100)],
  [('Fais revenir les légumes avec 1 cuillère de pâte de curry vert.', 'Fry the vegetables with 1 spoon of green curry paste.', 'Salteia os legumes com 1 colher de pasta de caril verde.'),
   ('Ajoute le lait de coco et le tofu, laisse mijoter 10 minutes, sers avec le riz.', 'Add the coconut milk and tofu, simmer for 10 minutes and serve with the rice.', 'Junta o leite de coco e o tofu, deixa cozinhar 10 minutos e serve com o arroz.')])
r('tempeh-bowl', ('Bol de tempeh, patate douce et chou', 'Tempeh bowl with sweet potato and greens', 'Taça de tempeh, batata-doce e verduras'), ['repas'], 30,
  [('tempeh', 120), ('patate-douce', 250), ('epinards', 60), ('avocat', 40), ('sauce-soja', 10)],
  [('Rôtis la patate douce en cubes 25 minutes à 200 °C.', 'Roast the cubed sweet potato for 25 minutes at 200 °C.', 'Assa a batata-doce em cubos 25 minutos a 200 °C.'),
   ('Dore le tempeh avec la sauce soja et assemble avec les épinards et l’avocat.', 'Brown the tempeh with the soy sauce and assemble with the spinach and avocado.', 'Aloura o tempeh com o molho de soja e monta com os espinafres e o abacate.')])
r('seitan-wok', ('Wok de seitan aux légumes', 'Seitan and vegetable stir-fry', 'Salteado de seitan com legumes'), ['repas'], 20,
  [('nouilles', 85), ('seitan', 120), ('poivron', 100), ('carotte', 80), ('sauce-soja', 15)],
  [('Fais tremper les nouilles.', 'Soak the noodles.', 'Demolha os noodles.'),
   ('Saisis le seitan et les légumes en lanières, ajoute les nouilles et la sauce soja.', 'Sear the seitan and vegetable strips, add the noodles and soy sauce.', 'Salteia o seitan e os legumes em tiras e junta os noodles e o molho de soja.')])
r('falafels-maison', ('Galettes de pois chiches, boulgour et yaourt', 'Chickpea patties with bulgur and yoghurt', 'Hambúrgueres de grão com bulgur e iogurte'), ['repas'], 30,
  [('pois-chiches', 180), ('boulgour', 60), ('yaourt', 80), ('concombre', 80), ('farine', 15)],
  [('Écrase les pois chiches avec la farine, du cumin et des herbes, forme des galettes.', 'Mash the chickpeas with the flour, cumin and herbs and shape into patties.', 'Esmaga o grão com a farinha, cominhos e ervas e forma hambúrgueres.'),
   ('Dore-les 4 minutes de chaque côté.', 'Brown them for 4 minutes on each side.', 'Aloura-os 4 minutos de cada lado.'),
   ('Sers avec le boulgour et le yaourt au concombre.', 'Serve with the bulgur and the cucumber yoghurt.', 'Serve com o bulgur e o iogurte com pepino.')])
r('shakshuka', ('Œufs à la tomate et aux poivrons', 'Shakshuka', 'Shakshuka'), ['repas'], 25,
  [('oeuf', 100), ('sauce-tomate', 200), ('poivron', 150), ('oignon', 50), ('pain-complet', 100)],
  [('Fais revenir l’oignon et le poivron, ajoute le coulis et du cumin, 10 minutes.', 'Fry the onion and pepper, add the passata and cumin and cook for 10 minutes.', 'Aloura a cebola e o pimento, junta o molho e cominhos e coze 10 minutos.'),
   ('Casse les œufs dedans et cuis à couvert 6 minutes, sers avec le pain.', 'Crack in the eggs, cook covered for 6 minutes and serve with the bread.', 'Parte os ovos lá dentro, coze tapado 6 minutos e serve com o pão.')])
r('gratin-butternut', ('Gratin de pâtes à la butternut', 'Pasta and butternut bake', 'Gratinado de massa com abóbora'), ['repas'], 40,
  [('pates', 95), ('butternut', 200), ('lait', 100), ('emmental', 25), ('epinards', 50)],
  [('Fais cuire les pâtes et la butternut en cubes.', 'Cook the pasta and the cubed butternut.', 'Coze a massa e a abóbora em cubos.'),
   ('Mélange avec le lait et les épinards, parsème de fromage et gratine 15 minutes à 200 °C.', 'Mix with the milk and spinach, sprinkle with cheese and bake for 15 minutes at 200 °C.', 'Mistura com o leite e os espinafres, polvilha com queijo e gratina 15 minutos a 200 °C.')])
r('risotto-butternut', ('Risotto à la courge butternut', 'Butternut squash risotto', 'Risoto de abóbora-manteiga'), ['repas', 'veille'], 35,
  [('riz', 90), ('butternut', 200), ('parmesan', 15), ('oignon', 40)],
  [('Fais revenir l’oignon et le riz 2 minutes.', 'Fry the onion and rice for 2 minutes.', 'Aloura a cebola e o arroz 2 minutos.'),
   ('Ajoute la courge en dés et du bouillon chaud louche par louche pendant 20 minutes.', 'Add the diced squash and hot stock a ladle at a time for 20 minutes.', 'Junta a abóbora em cubos e caldo quente concha a concha durante 20 minutos.'),
   ('Termine avec le parmesan.', 'Finish with the parmesan.', 'Termina com o parmesão.')])
r('pates-pesto-haricots', ('Pâtes au pesto, haricots verts et pommes de terre', 'Pesto pasta with green beans and potatoes', 'Massa com pesto, feijão-verde e batatas'), ['repas'], 20,
  [('pates', 90), ('pdt', 100), ('haricots-verts', 100), ('pesto', 25), ('parmesan', 10)],
  [('Fais cuire les pâtes avec les pommes de terre en dés et les haricots.', 'Cook the pasta with the diced potatoes and the beans.', 'Coze a massa com as batatas em cubos e o feijão-verde.'),
   ('Mélange avec le pesto et le parmesan.', 'Toss with the pesto and parmesan.', 'Mistura com o pesto e o parmesão.')])
r('pates-ricotta-epinards', ('Pâtes ricotta et épinards', 'Ricotta and spinach pasta', 'Massa com ricota e espinafres'), ['repas'], 15,
  [('pates', 110), ('ricotta', 80), ('epinards', 100), ('parmesan', 10)],
  [('Fais cuire les pâtes.', 'Cook the pasta.', 'Coze a massa.'),
   ('Mélange avec la ricotta, les épinards tombés et le parmesan.', 'Toss with the ricotta, wilted spinach and parmesan.', 'Mistura com a ricota, os espinafres salteados e o parmesão.')])
r('pates-completes-legumes', ('Pâtes complètes aux légumes du soleil', 'Wholemeal pasta with Mediterranean vegetables', 'Massa integral com legumes mediterrânicos'), ['repas'], 25,
  [('pates-completes', 100), ('courgette', 100), ('aubergine', 100), ('sauce-tomate', 120), ('feta', 40)],
  [('Fais revenir la courgette et l’aubergine en dés 10 minutes.', 'Sauté the diced courgette and aubergine for 10 minutes.', 'Salteia a curgete e a beringela em cubos 10 minutos.'),
   ('Ajoute le coulis et mélange avec les pâtes et la feta.', 'Add the passata and toss with the pasta and feta.', 'Junta o molho e mistura com a massa e a feta.')])
r('ratatouille-quinoa', ('Ratatouille et quinoa', 'Ratatouille with quinoa', 'Ratatouille com quinoa'), ['repas'], 35,
  [('quinoa', 80), ('courgette', 100), ('aubergine', 100), ('poivron', 100), ('sauce-tomate', 100), ('pois-chiches', 80)],
  [('Fais mijoter les légumes en dés avec le coulis 25 minutes.', 'Simmer the diced vegetables with the passata for 25 minutes.', 'Coze os legumes em cubos com o molho durante 25 minutos.'),
   ('Ajoute les pois chiches et sers avec le quinoa.', 'Add the chickpeas and serve with the quinoa.', 'Junta o grão e serve com a quinoa.')])
r('dahl-epinards-naan', ('Dahl aux épinards et pain pita', 'Spinach dahl with pitta', 'Dahl com espinafres e pão pita'), ['repas'], 25,
  [('lentilles-corail', 80), ('epinards', 100), ('tomate', 100), ('pita', 60), ('yaourt', 50)],
  [('Fais cuire les lentilles avec les tomates, des épices et 300 ml d’eau, 15 minutes.', 'Cook the lentils with the tomatoes, spices and 300 ml of water for 15 minutes.', 'Coze as lentilhas com os tomates, especiarias e 300 ml de água durante 15 minutos.'),
   ('Ajoute les épinards et sers avec la pita et le yaourt.', 'Add the spinach and serve with the pitta and yoghurt.', 'Junta os espinafres e serve com a pita e o iogurte.')])
r('burger-haricots', ('Burger de haricots et patate douce', 'Bean burger with sweet potato', 'Hambúrguer de feijão com batata-doce'), ['repas'], 35,
  [('haricots-rouges', 150), ('avoine', 30), ('pain-complet', 80), ('patate-douce', 200), ('salade', 30)],
  [('Écrase les haricots avec les flocons et des épices, forme des galettes.', 'Mash the beans with the oats and spices and shape into patties.', 'Esmaga o feijão com a aveia e especiarias e forma hambúrgueres.'),
   ('Dore-les et sers dans le pain avec la salade et la patate douce rôtie.', 'Brown them and serve in the bread with the salad and roast sweet potato.', 'Aloura-os e serve no pão com a salada e a batata-doce assada.')])
r('omelette-pdt-champignons', ('Omelette champignons et pommes de terre', 'Mushroom and potato omelette', 'Omelete de cogumelos e batata'), ['repas'], 25,
  [('oeuf', 150), ('pdt', 250), ('champignons', 100), ('salade', 50)],
  [('Fais sauter les pommes de terre en dés puis les champignons.', 'Sauté the diced potatoes, then the mushrooms.', 'Salteia as batatas em cubos e depois os cogumelos.'),
   ('Verse les œufs battus et cuis à couvert, sers avec la salade.', 'Pour in the beaten eggs, cook covered and serve with the salad.', 'Junta os ovos batidos, coze tapado e serve com a salada.')])
r('soupe-lentilles-pain', ('Soupe de lentilles, carottes et pain', 'Lentil and carrot soup with bread', 'Sopa de lentilhas e cenoura com pão'), ['repas'], 30,
  [('lentilles-corail', 70), ('carotte', 150), ('oignon', 50), ('pain-complet', 100), ('yaourt', 40)],
  [('Fais cuire les lentilles, les carottes et l’oignon dans 600 ml d’eau, 20 minutes.', 'Cook the lentils, carrots and onion in 600 ml of water for 20 minutes.', 'Coze as lentilhas, as cenouras e a cebola em 600 ml de água durante 20 minutos.'),
   ('Mixe et sers avec le yaourt et le pain.', 'Blend and serve with the yoghurt and bread.', 'Tritura e serve com o iogurte e o pão.')])
r('soupe-pois-chiches', ('Soupe de pois chiches et tomate', 'Chickpea and tomato soup', 'Sopa de grão e tomate'), ['repas'], 25,
  [('pois-chiches', 160), ('sauce-tomate', 200), ('epinards', 60), ('pain-complet', 80), ('feta', 30)],
  [('Fais mijoter les pois chiches dans le coulis et 300 ml d’eau avec du cumin, 15 minutes.', 'Simmer the chickpeas in the passata and 300 ml of water with cumin for 15 minutes.', 'Coze o grão no molho e em 300 ml de água com cominhos durante 15 minutos.'),
   ('Ajoute les épinards, sers avec la feta et le pain.', 'Add the spinach and serve with the feta and bread.', 'Junta os espinafres e serve com a feta e o pão.')])
r('veloute-butternut', ('Velouté de butternut, tartines au fromage', 'Butternut soup with cheese toast', 'Creme de abóbora com tostas de queijo'), ['repas'], 30,
  [('butternut', 300), ('lait', 100), ('pain-complet', 100), ('emmental', 30), ('pois-chiches', 80)],
  [('Fais cuire la courge en cubes 20 minutes dans un peu d’eau, puis mixe avec le lait.', 'Cook the cubed squash in a little water for 20 minutes, then blend with the milk.', 'Coze a abóbora em cubos num pouco de água 20 minutos e tritura com o leite.'),
   ('Sers avec les tartines gratinées et les pois chiches grillés.', 'Serve with the cheese toast and roasted chickpeas.', 'Serve com as tostas gratinadas e o grão tostado.')])
r('salade-lentilles-chevre', ('Salade de lentilles, chèvre et noix', 'Lentil salad with goat’s cheese and walnuts', 'Salada de lentilhas com queijo de cabra e nozes'), ['repas'], 15,
  [('lentilles', 200), ('chevre', 40), ('noix', 15), ('salade', 50), ('pain-complet', 80), ('huile-olive', 5)],
  [('Mélange les lentilles, la salade et la vinaigrette.', 'Toss the lentils and salad with the dressing.', 'Mistura as lentilhas e a salada com o tempero.'),
   ('Ajoute le chèvre émietté et les noix, sers avec le pain.', 'Add the crumbled goat’s cheese and walnuts and serve with the bread.', 'Junta o queijo de cabra esfarelado e as nozes e serve com o pão.')])
r('salade-quinoa-feta', ('Salade de quinoa, feta et concombre', 'Quinoa, feta and cucumber salad', 'Salada de quinoa, feta e pepino'), ['repas'], 20,
  [('quinoa', 80), ('feta', 50), ('concombre', 100), ('tomate', 100), ('pois-chiches', 80), ('huile-olive', 10)],
  [('Fais cuire le quinoa et laisse-le refroidir.', 'Cook the quinoa and let it cool.', 'Coze a quinoa e deixa arrefecer.'),
   ('Mélange avec les légumes, les pois chiches, la feta et l’huile.', 'Mix with the vegetables, chickpeas, feta and oil.', 'Mistura com os legumes, o grão, a feta e o azeite.')],
  ('Se garde 2 jours au frais : pratique pour le midi.', 'Keeps 2 days in the fridge: handy for lunch.', 'Conserva-se 2 dias no frigorífico: prático para o almoço.'))
r('taboule-pois-chiches', ('Taboulé aux pois chiches', 'Tabbouleh with chickpeas', 'Tabule com grão'), ['repas'], 20,
  [('semoule', 85), ('pois-chiches', 100), ('tomate', 100), ('concombre', 80), ('huile-olive', 10)],
  [('Fais gonfler la semoule à l’eau bouillante.', 'Soak the couscous in boiling water.', 'Hidrata o cuscuz com água a ferver.'),
   ('Mélange avec les légumes en dés, les pois chiches, l’huile, du citron et de la menthe.', 'Mix with the diced vegetables, chickpeas, oil, lemon and mint.', 'Mistura com os legumes em cubos, o grão, o azeite, limão e hortelã.')])
r('pizza-maison', ('Pizza maison légumes et mozzarella', 'Homemade vegetable and mozzarella pizza', 'Pizza caseira de legumes e mozzarella'), ['repas'], 30,
  [('pita', 120), ('sauce-tomate', 80), ('mozzarella', 60), ('champignons', 80), ('poivron', 60)],
  [('Étale le coulis sur les pains pita.', 'Spread the passata on the pitta breads.', 'Espalha o molho nos pães pita.'),
   ('Garnis de légumes et de mozzarella et cuis 10 minutes à 220 °C.', 'Top with vegetables and mozzarella and bake for 10 minutes at 220 °C.', 'Cobre com legumes e mozzarella e coze 10 minutos a 220 °C.')])
r('gnocchi-pesto', ('Gnocchis poêlés au pesto et tomates', 'Pan-fried gnocchi with pesto and tomatoes', 'Gnocchi salteados com pesto e tomate'), ['repas', 'veille'], 15,
  [('gnocchi', 250), ('pesto', 20), ('tomate', 120), ('mozzarella', 40)],
  [('Fais dorer les gnocchis à la poêle 6 à 8 minutes.', 'Pan-fry the gnocchi for 6 to 8 minutes until golden.', 'Aloura os gnocchi na frigideira 6 a 8 minutos.'),
   ('Ajoute les tomates, le pesto et la mozzarella.', 'Add the tomatoes, pesto and mozzarella.', 'Junta os tomates, o pesto e a mozzarella.')])
r('polenta-champignons', ('Polenta grillée et poêlée de champignons', 'Grilled polenta with mushrooms', 'Polenta grelhada com cogumelos'), ['repas'], 30,
  [('polenta', 80), ('champignons', 200), ('oeuf', 50), ('parmesan', 15), ('salade', 40)],
  [('Cuis la polenta, étale-la et laisse prendre, puis grille des parts.', 'Cook the polenta, spread it out to set, then grill slices.', 'Coze a polenta, espalha-a para solidificar e grelha fatias.'),
   ('Sers avec les champignons poêlés, l’œuf et le parmesan.', 'Serve with the pan-fried mushrooms, egg and parmesan.', 'Serve com os cogumelos salteados, o ovo e o parmesão.')])
r('haricots-blancs-tomate', ('Haricots blancs à la tomate et œufs', 'White beans in tomato with eggs', 'Feijão-branco com tomate e ovos'), ['repas'], 20,
  [('haricots-blancs', 200), ('sauce-tomate', 150), ('oeuf', 100), ('pain-complet', 80)],
  [('Fais mijoter les haricots dans le coulis avec du paprika 10 minutes.', 'Simmer the beans in the passata with paprika for 10 minutes.', 'Coze o feijão no molho com pimentão-doce 10 minutos.'),
   ('Ajoute les œufs pochés et sers avec le pain.', 'Add the poached eggs and serve with the bread.', 'Junta os ovos escalfados e serve com o pão.')])
r('wrap-houmous-legumes', ('Wrap houmous et légumes grillés', 'Hummus and grilled vegetable wrap', 'Wrap de húmus e legumes grelhados'), ['repas', 'recup'], 20,
  [('tortilla', 120), ('pois-chiches', 120), ('courgette', 100), ('poivron', 80), ('huile-olive', 5)],
  [('Mixe les pois chiches avec l’huile et du citron.', 'Blend the chickpeas with the oil and lemon.', 'Tritura o grão com o azeite e limão.'),
   ('Grille les légumes et garnis les galettes.', 'Grill the vegetables and fill the tortillas.', 'Grelha os legumes e recheia as tortilhas.')])
r('riz-haricots-avocat', ('Riz, haricots noirs et avocat', 'Rice with beans and avocado', 'Arroz com feijão e abacate'), ['repas'], 20,
  [('riz', 85), ('haricots-rouges', 150), ('avocat', 50), ('mais', 50), ('tomate', 80)],
  [('Fais cuire le riz.', 'Cook the rice.', 'Coze o arroz.'),
   ('Réchauffe les haricots avec du cumin et sers avec le maïs, la tomate et l’avocat.', 'Warm the beans with cumin and serve with the sweetcorn, tomato and avocado.', 'Aquece o feijão com cominhos e serve com o milho, o tomate e o abacate.')])
r('tofu-nouilles-cacahuete', ('Nouilles sauce cacahuète et tofu', 'Peanut noodles with tofu', 'Noodles com molho de amendoim e tofu'), ['repas'], 20,
  [('nouilles', 90), ('tofu', 130), ('carotte', 80), ('concombre', 80), ('beurre-cacahuete', 20), ('sauce-soja', 10)],
  [('Fais tremper les nouilles.', 'Soak the noodles.', 'Demolha os noodles.'),
   ('Délaie le beurre de cacahuète avec la sauce soja et un peu d’eau.', 'Thin the peanut butter with the soy sauce and a little water.', 'Dilui a manteiga de amendoim com o molho de soja e um pouco de água.'),
   ('Mélange avec le tofu doré et les légumes en julienne.', 'Toss with the browned tofu and the vegetable matchsticks.', 'Mistura com o tofu alourado e os legumes em juliana.')])
r('gratin-chou-fleur', ('Gratin de chou-fleur, pommes de terre et œufs', 'Cauliflower, potato and egg bake', 'Gratinado de couve-flor, batata e ovos'), ['repas'], 40,
  [('chou-fleur', 200), ('pdt', 200), ('oeuf', 100), ('lait', 100), ('emmental', 25)],
  [('Fais cuire le chou-fleur et les pommes de terre à la vapeur.', 'Steam the cauliflower and potatoes.', 'Coze a couve-flor e as batatas a vapor.'),
   ('Couvre des œufs battus avec le lait, parsème de fromage et gratine 20 minutes à 200 °C.', 'Cover with the eggs beaten with the milk, sprinkle with cheese and bake for 20 minutes at 200 °C.', 'Cobre com os ovos batidos com o leite, polvilha com queijo e gratina 20 minutos a 200 °C.')])
r('curry-pois-chiches-chou-fleur', ('Curry de chou-fleur et pois chiches', 'Cauliflower and chickpea curry', 'Caril de couve-flor e grão'), ['repas'], 30,
  [('riz', 80), ('chou-fleur', 200), ('pois-chiches', 150), ('lait-coco', 80), ('sauce-tomate', 100)],
  [('Fais revenir le chou-fleur en bouquets avec du curry.', 'Fry the cauliflower florets with curry powder.', 'Aloura a couve-flor em raminhos com caril.'),
   ('Ajoute les pois chiches, le coulis et le lait de coco, laisse mijoter 15 minutes, sers avec le riz.', 'Add the chickpeas, passata and coconut milk, simmer for 15 minutes and serve with the rice.', 'Junta o grão, o molho e o leite de coco, coze 15 minutos e serve com o arroz.')])
r('buddha-bowl-edamame', ('Bol de riz complet, edamame et légumes', 'Brown rice bowl with edamame and vegetables', 'Taça de arroz integral com edamame e legumes'), ['repas'], 30,
  [('riz-complet', 80), ('edamame', 80), ('carotte', 80), ('avocat', 40), ('oeuf', 50), ('sauce-soja', 10)],
  [('Fais cuire le riz complet 25 minutes.', 'Cook the brown rice for 25 minutes.', 'Coze o arroz integral 25 minutos.'),
   ('Assemble avec les edamame, la carotte râpée, l’avocat et l’œuf mollet.', 'Assemble with the edamame, grated carrot, avocado and soft-boiled egg.', 'Monta com os edamame, a cenoura ralada, o abacate e o ovo mal cozido.')])
r('pdt-farcies', ('Pommes de terre au four, cottage et haricots', 'Jacket potatoes with cottage cheese and beans', 'Batatas no forno com cottage e feijão'), ['repas'], 50,
  [('pdt', 350), ('cottage', 100), ('haricots-blancs', 100), ('salade', 50)],
  [('Cuis les pommes de terre entières 45 minutes à 200 °C.', 'Bake the whole potatoes for 45 minutes at 200 °C.', 'Coze as batatas inteiras 45 minutos a 200 °C.'),
   ('Ouvre-les et garnis de cottage et de haricots, sers avec la salade.', 'Split them open, fill with cottage cheese and beans and serve with the salad.', 'Abre-as, recheia com cottage e feijão e serve com a salada.')])
r('galettes-sarrasin-legumes', ('Galettes de sarrasin aux champignons et œuf', 'Buckwheat galettes with mushrooms and egg', 'Crepes de trigo-sarraceno com cogumelos e ovo'), ['repas'], 25,
  [('sarrasin', 70), ('oeuf', 50), ('champignons', 120), ('emmental', 20), ('salade', 40)],
  [('Mélange la farine avec 150 ml d’eau et une pincée de sel.', 'Mix the flour with 150 ml of water and a pinch of salt.', 'Mistura a farinha com 150 ml de água e uma pitada de sal.'),
   ('Cuis les galettes et garnis-les de champignons, d’œuf et de fromage.', 'Cook the galettes and fill them with mushrooms, egg and cheese.', 'Coze os crepes e recheia com cogumelos, ovo e queijo.')])
r('soupe-miso-nouilles', ('Soupe de nouilles au tofu et légumes', 'Noodle soup with tofu and vegetables', 'Sopa de noodles com tofu e legumes'), ['repas', 'recup'], 20,
  [('nouilles', 80), ('tofu', 120), ('epinards', 60), ('champignons', 80), ('sauce-soja', 15)],
  [('Porte à frémissement 500 ml d’eau avec la sauce soja et du gingembre.', 'Bring 500 ml of water to a simmer with the soy sauce and ginger.', 'Leva 500 ml de água a ferver com o molho de soja e gengibre.'),
   ('Ajoute les nouilles, les champignons, le tofu et les épinards, 5 minutes.', 'Add the noodles, mushrooms, tofu and spinach for 5 minutes.', 'Junta os noodles, os cogumelos, o tofu e os espinafres durante 5 minutos.')])
r('pates-lentilles-bolo', ('Pâtes à la bolognaise de lentilles', 'Pasta with lentil bolognese', 'Massa à bolonhesa de lentilhas'), ['repas'], 30,
  [('pates', 100), ('lentilles', 150), ('sauce-tomate', 150), ('carotte', 60), ('oignon', 40)],
  [('Fais revenir l’oignon et la carotte râpée.', 'Fry the onion and grated carrot.', 'Aloura a cebola e a cenoura ralada.'),
   ('Ajoute les lentilles et le coulis, laisse mijoter 15 minutes, sers sur les pâtes.', 'Add the lentils and passata, simmer for 15 minutes and serve over the pasta.', 'Junta as lentilhas e o molho, coze 15 minutos e serve sobre a massa.')])
r('chakchouka-pois-chiches', ('Poêlée de pois chiches, épinards et œuf', 'Chickpeas, spinach and egg skillet', 'Frigideira de grão, espinafres e ovo'), ['repas'], 15,
  [('pois-chiches', 180), ('epinards', 100), ('oeuf', 50), ('pain-complet', 80), ('tomate', 80)],
  [('Fais revenir les pois chiches avec du paprika, ajoute les épinards et la tomate.', 'Fry the chickpeas with paprika and add the spinach and tomato.', 'Salteia o grão com pimentão-doce e junta os espinafres e o tomate.'),
   ('Casse l’œuf par-dessus, couvre 4 minutes et sers avec le pain.', 'Crack the egg on top, cover for 4 minutes and serve with the bread.', 'Parte o ovo por cima, tapa 4 minutos e serve com o pão.')])
r('salade-pdt-oeuf', ('Salade de pommes de terre, œuf et haricots verts', 'Potato, egg and green bean salad', 'Salada de batata, ovo e feijão-verde'), ['repas'], 25,
  [('pdt', 300), ('oeuf', 100), ('haricots-verts', 100), ('yaourt', 50), ('salade', 40)],
  [('Fais cuire les pommes de terre, les haricots et les œufs.', 'Cook the potatoes, beans and eggs.', 'Coze as batatas, o feijão-verde e os ovos.'),
   ('Mélange avec le yaourt, de la moutarde et des herbes.', 'Toss with the yoghurt, mustard and herbs.', 'Mistura com o iogurte, mostarda e ervas.')])
r('couscous-legumes-vege', ('Couscous végétarien aux pois chiches', 'Vegetarian couscous with chickpeas', 'Cuscuz vegetariano com grão'), ['repas'], 35,
  [('semoule', 90), ('pois-chiches', 120), ('carotte', 100), ('courgette', 100), ('raisins-secs', 15)],
  [('Fais mijoter les légumes et les pois chiches dans un bouillon épicé 20 minutes.', 'Simmer the vegetables and chickpeas in a spiced stock for 20 minutes.', 'Coze os legumes e o grão num caldo condimentado durante 20 minutos.'),
   ('Gonfle la semoule et sers avec les raisins secs.', 'Soak the couscous and serve with the raisins.', 'Hidrata o cuscuz e serve com as passas.')])
r('quesadillas', ('Quesadillas haricots et fromage', 'Bean and cheese quesadillas', 'Quesadillas de feijão e queijo'), ['repas'], 15,
  [('tortilla', 120), ('haricots-rouges', 120), ('emmental', 30), ('poivron', 60), ('salade', 40)],
  [('Garnis une galette de haricots écrasés, de poivron et de fromage, couvre d’une autre.', 'Fill one tortilla with mashed beans, pepper and cheese and cover with another.', 'Recheia uma tortilha com feijão esmagado, pimento e queijo e cobre com outra.'),
   ('Dore 3 minutes de chaque côté et sers avec la salade.', 'Brown for 3 minutes on each side and serve with the salad.', 'Aloura 3 minutos de cada lado e serve com a salada.')])
