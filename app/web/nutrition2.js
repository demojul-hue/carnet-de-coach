/* Nutrition · reprise de l'ancienne appli (core/nutrition.ts, foods.ts, recettes.ts, poids.ts compilés dans nutri-core.js)
   + 50 recettes (recettes-plus.js) = 250 recettes, au style v2. Vues : Jour, Semaine, Recettes, Hydratation, Course,
   Poids, Régime. Inspirations : bibliothèque filtrable et favoris (Paprika, Mealime), mode cuisine pas à pas avec
   minuteurs (Kitchen Stories), portions ajustables et liste de courses (Mealime, Whisk). Les illustrations sont
   dessinées à partir des ingrédients de chaque recette (pas de photos : il faudrait une banque d'images sous licence). */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = $('#s-nutrition'), N = window.TempoNutriCore, P = N && N.poids; if (!root || !N) return;
  if (window.TEMPO_RECETTES_PLUS && !N.RECIPES.some((r) => r.id === 'poulet-tikka')) N.RECIPES.push(...window.TEMPO_RECETTES_PLUS);
  const spd = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
  const anim = (el, k, o) => el && el.animate && el.animate(k, { duration: (o.d || 600) * spd(), delay: (o.delay || 0) * spd(), easing: o.e || 'cubic-bezier(.16,1,.3,1)', fill: o.fill || 'both' });
  const fr = (n, d = 0) => (Math.round(n * 10 ** d) / 10 ** d).toString().replace('.', ',');
  const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  // vraies données (app/src/v2) : poids et taille de l'onboarding, semaine en cours, séances du plan enregistré
  const V = window.TempoVrai || {}, O = (V.profil && V.profil.O) || {}, EP = V.profil && V.profil.EP;
  const num = (v) => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : null; };
  const pes0 = (store.get('tempo-poids', null) || {}).pesees || [];
  const KG = (pes0.length ? pes0[pes0.length - 1].kg : null) || num(O.poids) || 70, TAILLE = num(O.taille) || 175, TODAY = (new Date().getDay() + 6) % 7;
  const KG_ESTIME = !pes0.length && !num(O.poids);
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const LUNDI = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() - TODAY);
  const DATES = Array.from({ length: 7 }, (_, i) => { const d = new Date(LUNDI.getTime() + i * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  let prefs = store.get('tempo-nutri-prefs', { diet: 'omnivore', excl: [], quick: false, persons: 1, sweat: 0.9, caffeine: true });
  let favs = new Set(store.get('tempo-nutri-favs', []));
  // pesées : seulement celles de la personne ; au départ, le poids donné à l'onboarding
  let poids = store.get('tempo-poids', { obj: null, pesees: num(O.poids) ? [{ date: DATES[TODAY], kg: num(O.poids) }] : [] });
  let swaps = {}, day = TODAY, view = 'jour', cart = new Set();
  const save = () => { store.set('tempo-nutri-prefs', prefs); store.set('tempo-nutri-favs', [...favs]); store.set('tempo-poids', poids); };
  const kcal = (x, f = 1) => Math.round((4 * x.C + 4 * x.P + 9 * x.F) * f);

  /* ═════════ Les séances de la semaine (écran Plan) → charge de chaque jour ═════════ */
  const week = () => {
    const T = window.TempoPlan; const D = T && EP && V.plan && V.plan.wk ? T.W[T.NOW].days : Array.from({ length: 7 }, () => ({ f: 'r', km: 0 }));
    return D.map((s) => s.f === 'r' || !s.km || s.cancel ? { k: 'X', km: 0, min: 0, title: 'Repos', strength: s.renfo } : { k: s.f === 'race' ? 'R' : s.f === 'l' ? 'L' : s.f === 'q' || s.f === 'v' ? 'Q' : 'E', km: s.km, min: Math.round(T.specSec(s.spec) / 60), title: s.t, strength: s.renfo });
  };
  const LOAD = { repos: 'Repos', léger: 'Journée légère', modéré: 'Journée modérée', élevé: 'Journée exigeante', recharge: 'Recharge', course: 'Course' };
  const perte = () => !!poids.obj;
  const deficits = () => { const W = week(); if (!poids.obj) return W.map(() => 0); return P.deficits(KG, poids.obj.rythme, W.map((d, i) => ({ load: N.loadDuJour(d, W[i + 1]) }))); };
  const basePlan = (i) => { const W = week(), def = deficits(); return N.dayPlan(DATES[i], W[i], KG, prefs, { when: 'soir', tomorrow: W[i + 1] || null, deficit: def[i], perte: perte(), seed: 3 }); };
  /* « Autre idée » : un plat tiré au hasard parmi les plus proches du plat prévu (même repas, même équilibre
     glucides / protéines / lipides, calories et temps voisins), puis remis à la portion visée par le plan du jour. */
  const ROLE = { pdj: 'pdj', avant: 'avant', recup: 'recup', dej: 'repas', coll: 'collation', din: 'repas' };
  const prof = (d) => { const k = 4 * d.C + 4 * d.P + 9 * d.F || 1; return [4 * d.C / k, 4 * d.P / k, 9 * d.F / k, k]; };
  function equivalent(i, slot) {
    const base = basePlan(i).meals.find((m) => m.slot === slot); if (!base) return null;
    const b = base.dish, role = b.roles.includes(ROLE[slot]) ? ROLE[slot] : b.roles.includes('veille') ? 'veille' : b.roles[0];
    const st = swaps[i][slot], seen = new Set([b.id, ...(st ? st.seen : [])]);
    const autres = new Set(plan(i).meals.filter((m) => m.slot !== slot).map((m) => m.dish.id));
    const pb = prof(b);
    let cand = N.dishes(prefs).filter((d) => d.roles.includes(role) && !autres.has(d.id) && (!prefs.quick || d.min <= 20));
    const score = (d) => { const pd = prof(d); return Math.abs(pd[0] - pb[0]) * 3 + Math.abs(pd[1] - pb[1]) * 4 + Math.abs(pd[2] - pb[2]) * 2 + Math.abs(Math.log(pd[3] / pb[3])) * 0.6 + Math.abs(d.min - b.min) / 60; };
    cand = cand.filter((d) => !seen.has(d.id)).sort((x, y) => score(x) - score(y)).slice(0, 12);
    if (!cand.length) { if (st) st.seen = []; return b.id; } // toutes les idées proches ont été vues : on repart du plat prévu
    return cand[Math.floor(Math.random() * cand.length)].id;
  }
  const plan = (i) => {
    const dp = basePlan(i), o = swaps[i]; if (!o) return dp;
    const all = N.dishes(prefs);
    dp.meals = dp.meals.map((m) => {
      const id = o[m.slot] && o[m.slot].id, d = id && all.find((x) => x.id === id); if (!d || d.id === m.dish.id) return m;
      let f0 = d.C >= 10 ? m.C / d.C : m.P / Math.max(1, d.P);
      if (d.P * f0 > m.P * 1.6) f0 = (f0 + m.P * 1.3 / Math.max(1, d.P)) / 2;
      const f = Math.min(2.5, Math.max(0.5, Math.round(f0 * 4) / 4));
      dp.kcal += Math.round(kcal(d, f) - kcal(m.dish, m.factor));
      return { slot: m.slot, dish: d, factor: f, C: Math.round(d.C * f), P: Math.round(d.P * f) };
    });
    return dp;
  };

  /* ═════════ Illustrations : chaque plat dessiné à partir de ses ingrédients ═════════ */
  const COL = { riz: '#F2EAD3', 'riz-complet': '#D9C7A0', pates: '#F0D48C', 'pates-completes': '#C9A066', 'pates-sg': '#F0D48C', nouilles: '#F4ECD8', quinoa: '#E9D9B0', semoule: '#F1D99A', boulgour: '#D8B67A', polenta: '#F2C94C', gnocchi: '#F1DDAA', pdt: '#E9C77B', 'patate-douce': '#E8873A', butternut: '#ED9A45', carotte: '#E97C2C', tomate: '#D9452B', 'sauce-tomate': '#C8361F', poivron: '#E2533B', epinards: '#3F7D3A', brocoli: '#4E8A3E', 'haricots-verts': '#5F9B47', salade: '#8DBE5A', courgette: '#7FAE55', concombre: '#9CC46F', 'petits-pois': '#6FAF4B', edamame: '#79A94C', pesto: '#4F7F33', avocat: '#9FBF5A', poulet: '#E8C39A', dinde: '#EBCBA5', boeuf: '#8C4A38', 'boeuf-steak': '#7D3B2C', 'porc-filet': '#E7B6A0', jambon: '#F0A9A0', 'dinde-tranches': '#F2C9B2', saumon: '#F08A6B', truite: '#EE9978', cabillaud: '#F3EDE2', thon: '#D2B08F', sardines: '#9AA3A8', maquereau: '#8C969C', oeuf: '#F8F3E7', tofu: '#F1E6C9', 'tofu-soyeux': '#F4EEDA', tempeh: '#C9A970', seitan: '#B88A5C', lentilles: '#8A6A3C', 'lentilles-corail': '#E8954B', 'pois-chiches': '#DDB97E', 'haricots-rouges': '#8E2F2B', 'haricots-blancs': '#EFE6D2', mais: '#F2C94C', 'fruits-rouges': '#B8304A', banane: '#F3D46B', mangue: '#F5A623', ananas: '#F7D154', kiwi: '#8FB43E', pomme: '#D6503F', poire: '#C9C05A', orange: '#F28C28', 'abricots-secs': '#E89A3C', dattes: '#7A4428', 'raisins-secs': '#5E3550', avoine: '#DCC69B', muesli: '#CDB17E', cornflakes: '#E8B54A', lait: '#FBF8F1', yaourt: '#FBF7EE', skyr: '#FAF6EE', 'fromage-blanc': '#FAF6EF', ricotta: '#FBF7EE', cottage: '#F6F1E4', feta: '#FFFFFF', mozzarella: '#FFFDF6', parmesan: '#F2DFA6', emmental: '#F4DD8E', chevre: '#FBF8F2', cacao: '#5B3A29', chocolat: '#4A2C1F', 'beurre-cacahuete': '#C58A4B', 'puree-amande': '#C9A27A', miel: '#E6A93A', 'sirop-erable': '#B8732A', confiture: '#B0283A', 'pain-complet': '#B8864E', 'pain-blanc': '#E8C58C', 'pain-sg': '#D9B57E', tortilla: '#EAD3A2', pita: '#E6C890', 'galettes-riz': '#F0E2C2', champignons: '#B59478', aubergine: '#5B3B66', betterave: '#8E2448', oignon: '#E9D7C4', poireau: '#B9D08F', 'chou-fleur': '#F2EBD9', 'lait-coco': '#F4EFE6', 'sauce-soja': '#4A2A1A', olives: '#3E3A2E', amandes: '#C9925A', noix: '#9B6B3E', noisettes: '#A8743F', chia: '#3B3B3B', 'graines-courge': '#5F7F3A', compote: '#E3C67A', 'creme-legere': '#FBF8F1' };
  const colOf = (id) => COL[id] || '#D9CBB0';
  const rng = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; };
  const kind = (r) => { const n = r.name.toLowerCase();
    if (/smoothie|lait chocolaté|lait frappé|boisson|jus |verre de lait/.test(n)) return 'verre';
    if (/tartine|croque|sandwich|pain perdu|pain d’épices|toast/.test(n)) return 'tartine';
    if (/wrap|fajitas|tacos|quesadilla|enchiladas|burrito(?! bowl)|crêpe|galette de sarrasin|galettes de sarrasin/.test(n)) return 'wrap';
    if (/boules|barres|biscuits|muffins|dattes|abricots|amandes|pâtes de fruits|fruits secs|galettes de riz|banana bread|bâtonnets|edamame/.test(n)) return 'snack';
    if (/porridge|bol|bowl|soupe|velouté|curry|dahl|chili|ramen|pho|minestrone|flocons|yaourt|skyr|fromage blanc|riz au lait|semoule au lait|pudding|quinoa au lait|risotto|poke/.test(n)) return 'bol';
    return 'assiette'; };
  const blob = (cx, cy, r, c, R, n = 9) => { const pts = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, rr = r * (0.82 + R() * 0.3); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
    const d = pts.map((p, i) => { const q = pts[(i + 1) % n]; const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; return `${i ? '' : `M${((pts[n - 1][0] + p[0]) / 2).toFixed(1)},${((pts[n - 1][1] + p[1]) / 2).toFixed(1)} `}Q${p[0].toFixed(1)},${p[1].toFixed(1)} ${m[0].toFixed(1)},${m[1].toFixed(1)}`; }).join(' ');
    return `<path d="${d}Z" fill="${c}"/>`; };
  function illu(r) {
    const R = rng(r.id), k = kind(r), items = (r.items || r.lines.map((l) => [l.id, l.g])).slice().sort((a, b) => b[1] - a[1]);
    const main = colOf(items[0][0]);
    const bg = `color-mix(in srgb, ${main} 22%, #F3EFE6)`;
    let g = '';
    const dots = (cx, cy, rad, id, n, size) => { let s = ''; for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, d = Math.sqrt(R()) * rad; s += blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, size * (0.7 + R() * 0.6), colOf(id), R, 7); } return s; };
    if (k === 'verre') {
      const c = colOf(items.find(([id]) => !['lait', 'avoine', 'miel'].includes(id))?.[0] || items[0][0]);
      g = `<ellipse cx="80" cy="104" rx="30" ry="6" fill="rgba(0,0,0,.08)"/><path d="M58 22 L102 22 L96 100 Q80 106 64 100 Z" fill="rgba(255,255,255,.55)" stroke="rgba(0,0,0,.12)"/><path d="M61 40 L99 40 L95 98 Q80 103 65 98 Z" fill="${c}"/><ellipse cx="80" cy="40" rx="19" ry="4" fill="color-mix(in srgb, ${c} 70%, white)"/>${dots(80, 34, 10, items[1] ? items[1][0] : items[0][0], 3, 3)}<rect x="86" y="8" width="3" height="40" rx="1.5" fill="#E2533B" transform="rotate(12 87 28)"/>`;
    } else if (k === 'tartine') {
      g = `<ellipse cx="80" cy="102" rx="58" ry="8" fill="rgba(0,0,0,.07)"/>` + [0, 1].map((j) => { const x = 30 + j * 52, y = 30 + j * 8; return `<rect x="${x}" y="${y}" width="46" height="56" rx="10" fill="${colOf(items.find(([id]) => /pain|galettes|pita/.test(id))?.[0] || 'pain-complet')}" transform="rotate(${-8 + j * 14} ${x + 23} ${y + 28})"/><rect x="${x + 5}" y="${y + 5}" width="36" height="46" rx="7" fill="color-mix(in srgb, ${colOf(items.find(([id]) => !/pain|galettes|pita|miel/.test(id))?.[0] || 'confiture')} 85%, white)" transform="rotate(${-8 + j * 14} ${x + 23} ${y + 28})"/>${dots(x + 23, y + 28, 14, (items[2] || items[0])[0], 4, 4)}`; }).join('');
    } else if (k === 'wrap') {
      g = `<ellipse cx="80" cy="102" rx="60" ry="8" fill="rgba(0,0,0,.07)"/><circle cx="80" cy="62" r="48" fill="#FBFAF6" stroke="rgba(0,0,0,.08)"/>` + [0, 1].map((j) => `<g transform="rotate(${-20 + j * 30} 80 62)"><rect x="${48 + j * 10}" y="${42 + j * 24}" width="64" height="20" rx="10" fill="${colOf('tortilla')}"/><ellipse cx="${112 + j * 10}" cy="${52 + j * 24}" rx="6" ry="10" fill="${colOf((items.find(([id]) => !/tortilla|crêpe|farine|sarrasin/.test(id)) || items[0])[0])}"/></g>`).join('') + dots(80, 62, 30, (items[2] || items[0])[0], 3, 3);
    } else if (k === 'snack') {
      g = `<rect x="16" y="22" width="128" height="80" rx="14" fill="#C9A27A" opacity=".55"/><rect x="20" y="26" width="120" height="72" rx="11" fill="#D9B58C" opacity=".6"/>` + Array.from({ length: 7 }, () => blob(30 + R() * 100, 36 + R() * 54, 8 + R() * 5, colOf(items[Math.floor(R() * Math.min(3, items.length))][0]), R, 8)).join('');
    } else if (k === 'bol') {
      const base = colOf((items.find(([id]) => /lait|yaourt|skyr|avoine|riz|semoule|quinoa|fromage|lentilles|sauce-tomate|lait-coco/.test(id)) || items[0])[0]);
      g = `<ellipse cx="80" cy="104" rx="52" ry="8" fill="rgba(0,0,0,.08)"/><circle cx="80" cy="62" r="48" fill="#FBFAF6" stroke="rgba(0,0,0,.1)"/><circle cx="80" cy="62" r="39" fill="${base}"/>`;
      const tops = items.filter(([id]) => colOf(id) !== base).slice(0, 4);
      tops.forEach(([id], j) => { const a = j / Math.max(1, tops.length) * Math.PI * 2 + R(); g += dots(80 + Math.cos(a) * 18, 62 + Math.sin(a) * 18, 10, id, 4 + Math.floor(R() * 3), 3.6); });
      g += `<circle cx="80" cy="62" r="39" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2"/>`;
    } else {
      const starch = items.find(([id]) => /riz|pates|nouilles|quinoa|semoule|boulgour|polenta|gnocchi|pdt|patate|pita|pain|tortilla/.test(id));
      const prot = items.find(([id]) => /poulet|dinde|boeuf|porc|jambon|saumon|truite|cabillaud|thon|sardines|maquereau|oeuf|tofu|tempeh|seitan|lentilles|pois-chiches|haricots/.test(id));
      const veg = items.filter(([id]) => /epinards|brocoli|haricots-verts|salade|courgette|concombre|petits-pois|carotte|tomate|poivron|champignons|aubergine|butternut|betterave|chou|poireau|avocat|mais|edamame/.test(id));
      g = `<ellipse cx="80" cy="106" rx="60" ry="7" fill="rgba(0,0,0,.08)"/><circle cx="80" cy="62" r="52" fill="#FBFAF6" stroke="rgba(0,0,0,.08)"/><circle cx="80" cy="62" r="44" fill="none" stroke="rgba(0,0,0,.05)"/>`;
      if (starch) g += dots(62, 70, 16, starch[0], 7, 7);
      if (prot) g += blob(96, 54, 17, colOf(prot[0]), R, 10) + blob(92, 50, 8, `color-mix(in srgb, ${colOf(prot[0])} 75%, white)`, R, 7);
      veg.slice(0, 3).forEach(([id], j) => { g += dots(66 + j * 18, 40 + (j % 2) * 34, 9, id, 4, 4); });
      if (items.some(([id]) => /sauce-tomate|pesto|sauce-soja|lait-coco/.test(id))) { const s = items.find(([id]) => /sauce-tomate|pesto|sauce-soja|lait-coco/.test(id)); g += `<path d="M48 54 Q62 44 76 56" stroke="${colOf(s[0])}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85"/>`; }
      g += dots(80, 62, 34, 'graines-courge', 2, 1.4);
    }
    return `<svg class="illu" viewBox="0 0 160 120" role="img" aria-label="Illustration : ${r.name}"><rect width="160" height="120" fill="${bg}"/>${g}</svg>`;
  }

  /* ═════════ Recettes détaillées : mise en place et cuissons ajoutées aux étapes d'origine ═════════ */
  const PREP = { oignon: 'émince l’oignon', poivron: 'coupe le poivron en lanières', carotte: 'épluche la carotte et coupe-la en rondelles', courgette: 'coupe la courgette en demi-rondelles', brocoli: 'détaille le brocoli en petites fleurettes', champignons: 'émince les champignons', tomate: 'coupe la tomate en dés', aubergine: 'coupe l’aubergine en dés de 2 cm', butternut: 'épluche la courge et coupe-la en dés', 'patate-douce': 'épluche la patate douce et coupe-la en dés de 2 cm', pdt: 'épluche les pommes de terre et coupe-les en morceaux égaux', poulet: 'coupe le poulet en morceaux', dinde: 'coupe la dinde en lanières', boeuf: 'sors la viande du réfrigérateur 10 minutes avant', poireau: 'fends le poireau, rince-le et émince-le', avocat: 'ouvre l’avocat et coupe-le en tranches', concombre: 'coupe le concombre en rondelles', salade: 'lave et essore la salade', 'haricots-verts': 'équeute les haricots verts', 'pois-chiches': 'rince et égoutte les pois chiches', 'haricots-rouges': 'rince et égoutte les haricots', 'haricots-blancs': 'rince et égoutte les haricots', mangue: 'coupe la mangue en dés', pomme: 'coupe la pomme en dés', poire: 'coupe la poire en lamelles', banane: 'coupe la banane en rondelles', kiwi: 'pèle et tranche le kiwi', 'chou-fleur': 'détaille le chou-fleur en fleurettes', betterave: 'coupe la betterave en cubes' };
  const COOK = { riz: (g) => `Fais cuire les ${g} g de riz : rince-le, puis 1,5 fois son volume d’eau salée, 11 minutes à couvert à feu doux et 5 minutes de repos hors du feu.`, 'riz-complet': (g) => `Fais cuire les ${g} g de riz complet dans 2 fois son volume d’eau salée, 25 minutes à couvert.`, pates: (g) => `Fais cuire les ${g} g de pâtes dans une grande casserole d’eau bouillante salée (1 L pour 100 g), 9 à 11 minutes ; goûte avant d’égoutter.`, 'pates-completes': (g) => `Fais cuire les ${g} g de pâtes complètes dans l’eau bouillante salée, 11 à 12 minutes.`, 'pates-sg': (g) => `Fais cuire les ${g} g de pâtes sans gluten selon le paquet, en remuant souvent.`, nouilles: (g) => `Fais tremper les ${g} g de nouilles de riz 8 minutes dans l’eau bouillante hors du feu, puis rince-les à l’eau froide.`, quinoa: (g) => `Rince les ${g} g de quinoa, puis fais-le cuire dans 2 fois son volume d’eau salée, 12 minutes.`, semoule: (g) => `Verse les ${g} g de semoule dans le même volume d’eau bouillante salée, couvre 5 minutes, puis égraine à la fourchette.`, boulgour: (g) => `Fais cuire les ${g} g de boulgour dans 2 fois son volume d’eau, 12 minutes à couvert.`, lentilles: (g) => `Fais cuire les ${g} g de lentilles dans 3 fois leur volume d’eau, sans sel, 25 minutes ; sale à la fin.`, 'lentilles-corail': (g) => `Rince les ${g} g de lentilles corail et fais-les cuire 15 à 18 minutes : elles doivent se défaire.`, polenta: (g) => `Verse les ${g} g de polenta en pluie dans 4 fois leur volume d’eau bouillante salée, remue 5 minutes.`, gnocchi: (g) => `Plonge les ${g} g de gnocchis dans l’eau bouillante : ils sont cuits quand ils remontent (2 à 3 minutes).`, pdt: (g) => `Fais cuire les ${g} g de pommes de terre à l’eau salée 20 minutes : la lame d’un couteau doit s’enfoncer sans résistance.`, 'patate-douce': (g) => `Fais cuire les ${g} g de patate douce 15 minutes à l’eau, ou 25 minutes au four à 200 °C.` };
  const WORD = { riz: 'riz', 'riz-complet': 'riz', pates: 'pâtes', 'pates-completes': 'pâtes', 'pates-sg': 'pâtes', nouilles: 'nouilles', quinoa: 'quinoa', semoule: 'semoule', boulgour: 'boulgour', lentilles: 'lentilles', 'lentilles-corail': 'lentilles', polenta: 'polenta', gnocchi: 'gnocchi', pdt: 'pommes de terre', 'patate-douce': 'patate' };
  function detailed(dish, factor) {
    const steps = dish.steps.slice(), txt = steps.join(' ').toLowerCase(), out = [];
    const lines = dish.lines.map((l) => ({ ...l, g: Math.round(l.g * factor / 5) * 5 || Math.round(l.g * factor) }));
    if (steps.length < 4) {
      const prep = lines.filter((l) => PREP[l.id] && !txt.includes(PREP[l.id].split(' ').slice(-1)[0])).map((l) => PREP[l.id]);
      if (prep.length) out.push('Mise en place : ' + prep.join(', ') + '.');
      lines.forEach((l) => { const w = WORD[l.id]; if (COOK[l.id] && !new RegExp(`(cui[st]|cuire|bouill|trempe|verse).{0,30}${w}|${w}.{0,40}(minutes|cuit)`).test(txt)) out.push(COOK[l.id](l.g)); });
    }
    out.push(...steps);
    if (dish.roles.includes('recup')) out.push('À manger dans l’heure qui suit la séance : les glucides refont les réserves, les protéines réparent le muscle.');
    if (dish.roles.includes('veille')) out.push('La veille d’une course : une recette déjà testée, sans épices fortes ni légumes crus.');
    return { lines, steps: out };
  }

  /* ═════════ Écran ═════════ */
  $$('#s-nutrition > :not(header)').forEach((n) => { n.hidden = true; n.classList.add('nu-old'); });
  const view0 = document.createElement('div'); view0.className = 'nu'; root.appendChild(view0);
  const VIEWS = [['jour', 'Jour'], ['semaine', 'Semaine'], ['recettes', 'Recettes'], ['eau', 'Hydratation'], ['course', 'Course'], ['poids', 'Poids'], ['regime', 'Régime']];
  const tabs = `<div class="nu-tabs" role="tablist">${VIEWS.map(([v, l]) => `<button type="button" role="tab" data-v="${v}" aria-selected="${view === v}">${l}${v === 'poids' && poids.obj ? ' ●' : ''}</button>`).join('')}</div>`;
  const SRC = { besoins: 'Thomas et al. 2016, position ACSM / AND / DC · Burke 2011 · Jäger 2017 (ISSN, protéines)', pendant: 'Jeukendrup 2014, Sports Med 44:25-33 · Thomas 2016', eau: 'Sawka et al. 2007, Med Sci Sports Exerc 39:377-390', cafe: 'Guest et al. 2021, J Int Soc Sports Nutr 18:1', poids: 'Garthe et al. 2011 (≈ 0,7 %/sem garde la masse maigre) · Hall 2011 · Jäger 2017 · Mountjoy et al. 2023 (REDs)' };
  const srcL = (k) => `<p class="nu-src mono">Repères : ${SRC[k]}.</p>`;

  function render() {
    const W = week();
    const top = $('#s-nutrition .top .r'); const dp0 = plan(day); if (top) top.innerHTML = `${JOURS[day]} · ${LOAD[dp0.needs.load].toLowerCase()}`;
    let h = tabs;
    if (view === 'jour') h += vJour(); else if (view === 'semaine') h += vSemaine(); else if (view === 'recettes') h += vRecettes(); else if (view === 'eau') h += vEau(); else if (view === 'course') h += vCourse(); else if (view === 'poids') h += vPoids(); else h += vRegime();
    view0.innerHTML = h;
    $$('.nu-tabs button', view0).forEach((b) => b.setAttribute('aria-selected', b.dataset.v === view));
    const t = $('.nu-tabs [aria-selected="true"]', view0); if (t) t.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  /* ——— Jour ——— */
  function vJour() {
    const W = week(), dp = plan(day), n = dp.needs;
    const strip = `<div class="nu-days">${W.map((d, i) => { const l = N.loadDuJour(d, W[i + 1]); return `<button type="button" data-day="${i}" class="${i === day ? 'on' : ''} l-${l === 'élevé' || l === 'recharge' ? 'hi' : l === 'modéré' ? 'mid' : 'lo'}"><span>${JOURS[i].slice(0, 3)}</span><b>${+DATES[i].slice(8)}</b><i></i></button>`; }).join('')}</div>`;
    const meals = dp.meals.map((m) => { const d = m.dish; return `<article class="nu-meal" data-open="${d.id}" data-f="${m.factor}">
        <div class="nu-th">${illu(d)}</div>
        <div class="nu-mt"><span class="mono">${N.SLOT_LBL[m.slot]}</span><b>${d.name}</b><small class="mono">${m.factor !== 1 ? `portion × ${fr(m.factor, 2)} · ` : ''}${m.C} g glucides · ${m.P} g protéines · ${kcal(d, m.factor)} kcal · ${d.min} min</small></div>
        <button type="button" class="nu-swap" data-swap="${m.slot}" aria-label="Autre idée pour ${N.SLOT_LBL[m.slot].toLowerCase()}">↻</button></article>`; }).join('');
    const dur = dp.during ? `<div class="sec-h"><span class="mono">Pendant la séance</span><span class="mono">${dp.during.min} min</span></div>
      <div class="nu-fuel"><div class="fl-bar">${Array.from({ length: Math.max(1, dp.during.gels) }, (_, i) => `<i style="left:${(20 + i * (dp.during.min - 20) / Math.max(1, dp.during.gels)) / dp.during.min * 100}%"></i>`).join('')}</div>
      <p>${dp.during.gPerH} g de glucides par heure dès la 20e minute, soit <b>${dp.during.total} g</b> (≈ ${dp.during.gels} gels de 25 g). Boire environ <b>${fr(dp.during.fluidPerH / 1000, 2)} L par heure</b>.</p></div>${srcL('pendant')}` : '';
    return `${strip}
      <h2 class="hello nu-h">${W[day].k === 'X' ? 'Jour de repos.' : W[day].title.replace(/ · .*$/, '') + '.'}</h2>
      <div class="nu-needs">
        <div><b data-cnt="${n.carbs}">${n.carbs}</b><small>g de glucides</small><span class="mono">${fr(n.cPerKg, 1)} g/kg</span></div>
        <div><b>${n.prot}</b><small>g de protéines</small><span class="mono">${fr(n.pPerKg, 1)} g/kg</span></div>
        <div><b>${fr(n.fluid / 1000, 1)}</b><small>L d’eau</small><span class="mono">dont l’effort</span></div>
      </div>
      <p class="nu-load mono">${LOAD[n.load]} · ${dp.kcal} kcal${dp.kcalCut ? ` · −${dp.kcalCut} kcal (poids de forme)` : ''} · pour ${fr(KG, 1)} kg${KG_ESTIME ? ' (poids estimé : ajoute ta pesée)' : ''}</p>
      ${dp.notes.map((x) => `<p class="nu-note">${x}</p>`).join('')}
      <div class="sec-h"><span class="mono">Tes repas</span><span class="mono">↻ pour une autre idée</span></div>
      <div class="nu-meals">${meals}</div>${dur}
      ${!poids.obj ? `<button type="button" class="nu-cta" data-go="poids"><b>Viser mon poids de forme</b><span>Portions un peu plus petites les jours faciles, rien les jours durs.</span><i>→</i></button>` : ''}
      ${srcL('besoins')}`;
  }
  /* ——— Semaine ——— */
  function vSemaine() {
    const W = week(), plans = W.map((_, i) => plan(i));
    return `<h2 class="hello nu-h">La semaine.</h2>
      <ol class="nu-week">${plans.map((dp, i) => `<li><button type="button" data-day="${i}" data-go="jour"><span class="wd"><b>${JOURS[i].slice(0, 3)}</b><small>${+DATES[i].slice(8)}</small></span><span class="wb"><i style="width:${dp.needs.cPerKg / 10 * 100}%" class="${dp.needs.cPerKg >= 8 ? 'hi' : dp.needs.cPerKg >= 6 ? 'mid' : ''}"></i></span><span class="wt"><b>${fr(dp.needs.cPerKg, 1)} g/kg</b><small>${LOAD[dp.needs.load]}</small></span><span class="wm">${dp.meals.map((m) => m.dish.name).join(' · ')}</span></button></li>`).join('')}</ol>
      <p class="nu-n">Les glucides suivent la charge de chaque jour : plus la séance est longue ou dure, plus l’assiette en contient. Les protéines restent stables.</p>
      <div class="card-actions nu-pad"><button type="button" class="pill" data-a="courses">Liste de courses de la semaine</button></div>${srcL('besoins')}`;
  }
  /* ——— Recettes ——— */
  let q = '', filt = new Set(), shown = 24;
  const FILT = [['pdj', 'Petit-déj'], ['repas', 'Repas'], ['recup', 'Récupération'], ['avant', 'Avant l’effort'], ['collation', 'Collation'], ['veille', 'Veille de course'], ['pendant', 'Pendant'], ['rapide', '≤ 20 min'], ['leger', 'Perte de poids'], ['fav', '♥ Favoris']];
  const leger = (d) => kcal(d) <= 550 && d.P >= 25;
  function recipes() {
    const all = N.dishes(prefs), qq = q.trim().toLowerCase();
    return all.filter((d) => (!qq || d.name.toLowerCase().includes(qq) || d.lines.some((l) => l.name.toLowerCase().includes(qq)))
      && [...filt].every((f) => f === 'rapide' ? d.min <= 20 : f === 'leger' ? leger(d) : f === 'fav' ? favs.has(d.id) : d.roles.includes(f)));
  }
  function vRecettes() {
    const list = recipes();
    return `<h2 class="hello nu-h">250 recettes.</h2>
      <label class="nu-search"><span class="mono">Chercher</span><input type="search" value="${q.replace(/"/g, '&quot;')}" placeholder="Poulet, riz, banane, curry…" aria-label="Chercher une recette ou un ingrédient"></label>
      <div class="nu-filt">${FILT.map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="${filt.has(k)}">${l}</button>`).join('')}</div>
      <p class="nu-load mono">${list.length} recette${list.length > 1 ? 's' : ''} · adaptées à ton régime (${N.DIETS.find(([k]) => k === prefs.diet)[1].toLowerCase()}${prefs.excl.length ? ', ' + prefs.excl.length + ' exclusion' + (prefs.excl.length > 1 ? 's' : '') : ''})</p>
      <div class="nu-grid">${list.slice(0, shown).map((d) => `<button type="button" class="nu-rc" data-open="${d.id}" data-f="1">${illu(d)}<span class="rn">${d.name}</span><span class="rm mono">${d.min} min · ${kcal(d)} kcal · ${Math.round(d.P)} g prot.</span>${favs.has(d.id) ? '<i class="hf">♥</i>' : ''}${d.swapped ? '<i class="sw mono">adaptée</i>' : ''}</button>`).join('')}</div>
      ${list.length > shown ? `<div class="card-actions nu-pad"><button type="button" class="pill ghost" data-a="more">Voir ${Math.min(24, list.length - shown)} de plus</button></div>` : ''}
      <p class="nu-src mono">Valeurs nutritionnelles calculées à partir des ingrédients (tables Ciqual/ANSES, NUBEL), arrondies : elles servent à proportionner, pas à compter. Illustrations dessinées à partir des ingrédients.</p>`;
  }
  /* ——— Hydratation ——— */
  function vEau() {
    const dp = plan(day);
    return `<h2 class="hello nu-h">Boire juste.</h2>
      <div class="nu-needs two"><div><b>${fr(dp.needs.fluid / 1000, 1)}</b><small>L aujourd’hui</small><span class="mono">≈ 35 ml/kg + l’effort</span></div><div><b>${fr(prefs.sweat || 0.6, 2)}</b><small>L de sueur par heure</small><span class="mono">${prefs.sweat ? 'mesuré' : 'estimé'}</span></div></div>
      <div class="sec-h"><span class="mono">Ton taux de transpiration</span><span class="mono">à mesurer une fois</span></div>
      <div class="nu-form">
        <p class="nu-n">Pèse-toi nu avant et après une sortie d’environ une heure, sans aller aux toilettes entre les deux. Note ce que tu as bu.</p>
        <label><span>Poids avant (kg)</span><input inputmode="decimal" data-sw="a" value="68,0"></label>
        <label><span>Poids après (kg)</span><input inputmode="decimal" data-sw="b" value="67,2"></label>
        <label><span>Bu pendant (ml)</span><input inputmode="numeric" data-sw="c" value="500"></label>
        <label><span>Durée (min)</span><input inputmode="numeric" data-sw="d" value="75"></label>
        <button type="button" class="pill" data-a="sweat">Calculer</button><p class="nu-out" aria-live="polite"></p>
      </div>
      <div class="sec-h"><span class="mono">Les repères</span><span class="mono"></span></div>
      <ul class="nu-list"><li><b>Perdre moins de 2 % de ton poids</b> pendant l’effort : au-delà, la performance baisse (${fr(KG * 0.02, 1)} kg pour toi).</li><li><b>Ne pas boire plus que ce que tu perds</b> : prendre du poids pendant une course longue expose à l’hyponatrémie.</li><li><b>Au-delà de 2 h ou par forte chaleur</b> : du sel dans la boisson (300 à 600 mg de sodium par litre).</li><li><b>Après</b> : 1,25 à 1,5 L par kg perdu, sur les heures qui suivent.</li></ul>
      ${srcL('eau')}`;
  }
  /* ——— Course ——— */
  function vCourse() {
    const g = O.g || {}, tps = EP && EP.goalM ? (EP.target || EP.pred) : null;
    if (!tps) return `<h2 class="hello nu-h">Ta course.</h2><p class="nu-load">Le plan de la semaine de course apparaît quand ton objectif est une course.</p>`;
    const min = Math.round(tps / 60), hh = (x) => { x = Math.round(x); const h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), z = x % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(z).padStart(2, '0')}` : `${m}:${String(z).padStart(2, '0')}`; };
    const rw = N.raceWeek(min, KG, prefs.sweat);
    const quand = g.date ? new Date(g.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '';
    return `<h2 class="hello nu-h">${({ '5k': '5 km', '10k': '10 km', semi: 'Semi', mara: 'Marathon', trail: 'Trail' })[g.dist] || 'Course'}${quand ? '<br>' + quand + '.' : '.'}</h2>
      <p class="nu-load mono">Objectif ${hh(tps)} · ≈ ${min} min d’effort · pour ${fr(KG, 1)} kg</p>
      <ol class="nu-race">${rw.days.map((d) => `<li><span class="mono">J${d.offset}</span><div><b>${d.label}</b><small class="mono">${d.cPerKg} g/kg · ≈ ${Math.round(d.cPerKg * KG)} g de glucides</small>${d.tips.map((t) => `<p>${t}</p>`).join('')}</div></li>`).join('')}
        <li><span class="mono">J-0</span><div><b>Le matin</b><small class="mono">${rw.morning.hBefore} h avant · ≈ ${rw.morning.carbs} g de glucides</small><p>Petit-déjeuner riche en glucides, pauvre en fibres, déjà testé avant une sortie longue.</p>${prefs.caffeine ? `<p>Caféine : environ ${Math.round(KG * 3)} mg (3 mg/kg) 60 min avant le départ, si tu y es habitué.</p>` : ''}</div></li>
        ${rw.during ? `<li><span class="mono">Course</span><div><b>Pendant</b><small class="mono">${rw.during.gPerH} g/h · ${rw.during.total} g au total · ≈ ${rw.during.gels} gels</small><p>Un gel toutes les 20 à 25 minutes dès le km 5, avec quelques gorgées d’eau. Boire ≈ ${fr(rw.during.fluidPerH / 1000, 2)} L par heure.</p><p>Au-delà de 60 g/h, prends des produits glucose + fructose et entraîne ton intestin pendant les sorties longues.</p></div></li>` : ''}</ol>
      <div class="sec-h"><span class="mono">Recettes de veille de course</span><span class="mono">peu de fibres</span></div>
      <div class="nu-grid">${N.dishes(prefs).filter((d) => d.roles.includes('veille')).slice(0, 6).map((d) => `<button type="button" class="nu-rc" data-open="${d.id}" data-f="1.5">${illu(d)}<span class="rn">${d.name}</span><span class="rm mono">${d.min} min · ${Math.round(d.C * 1.5)} g glucides</span></button>`).join('')}</div>
      ${srcL('pendant')}`;
  }
  /* ——— Poids de forme ——— */
  let cible = '', rythme = 'doux';
  function vPoids() {
    const oms = P.zoneOMS(TAILLE), kgNow = poids.pesees.length ? poids.pesees[poids.pesees.length - 1].kg : KG;
    if (!poids.obj) {
      const chk = cible ? P.verifier(+String(cible).replace(',', '.'), kgNow, TAILLE, {}) : null;
      return `<h2 class="hello nu-h">Poids<br>de forme.</h2>
        <p class="nu-n">Tu choisis ton poids cible. Les portions des jours de repos et des jours faciles diminuent un peu, les protéines montent pour garder le muscle. <b>Rien ne change les jours de séance dure, pendant l’affûtage ni la semaine de course.</b></p>
        <div class="nu-needs two"><div><b>${fr(kgNow, 1)}</b><small>kg aujourd’hui</small><span class="mono">dernière pesée</span></div><div><b>${fr(oms[0], 0)}–${fr(oms[1], 0)}</b><small>kg, repère OMS</small><span class="mono">IMC 18,5 à 25 pour ${TAILLE} cm</span></div></div>
        <div class="nu-form">
          <label><span>Poids visé (kg)</span><input inputmode="decimal" data-p="cible" value="${cible}" placeholder="66"></label>
          <p class="fl-l">Rythme</p><div class="seg2">${[['doux', 'Doux · 0,25 %/sem'], ['normal', 'Normal · 0,5 %/sem']].map(([k, l]) => `<button type="button" role="radio" data-r="${k}" aria-checked="${rythme === k}">${l}</button>`).join('')}</div>
          ${chk ? chk.refus.map((r) => `<p class="nu-warn">${r}</p>`).join('') + chk.avert.map((r) => `<p class="nu-note">${r}</p>`).join('') : ''}
          <button type="button" class="pill" data-a="poids-go" ${!chk || chk.refus.length ? 'disabled' : ''}>Commencer</button>
        </div>
        <p class="nu-n">Tempo refuse un poids qui ferait passer sous un IMC de 18,5 ou une perte de plus de 15 %, et s’arrête si le bilan signale des signes de manque d’énergie (règles absentes, fatigue persistante, perte de poids non voulue).</p>${srcL('poids')}`;
    }
    const o = poids.obj, pr = P.projection(o, poids.pesees), def = deficits();
    const t0 = Date.parse(o.debut), pts = pr.pts, tEnd = pts[pts.length - 1].t, pes = poids.pesees.filter((p) => Date.parse(p.date) >= t0 - 7 * 864e5);
    const kgs = [o.cible, o.depart, ...pes.map((p) => p.kg), ...pts.map((p) => p.kg)], lo = Math.floor(Math.min(...kgs) - 0.5), hi = Math.ceil(Math.max(...kgs) + 0.5);
    const x = (t) => 34 + (t - t0) / Math.max(1, tEnd - t0) * 270, y = (k) => 12 + (hi - k) / Math.max(0.5, hi - lo) * 130;
    return `<h2 class="hello nu-h">Objectif<br>${fr(o.cible, 1)} kg.</h2>
      <div class="nu-needs"><div><b>${fr(kgNow, 1)}</b><small>kg aujourd’hui</small><span class="mono">départ ${fr(o.depart, 1)}</span></div><div><b>${fr(KG * P.RYTHME[o.rythme], 2)}</b><small>kg par semaine</small><span class="mono">rythme ${o.rythme}</span></div><div><b>${pr.semaines ?? '—'}</b><small>semaines</small><span class="mono">estimation</span></div></div>
      <svg class="nu-chart" viewBox="0 0 320 170" role="img" aria-label="Projection du poids et pesées"><line x1="34" x2="304" y1="${y(o.cible)}" y2="${y(o.cible)}" class="cb"/><text x="306" y="${y(o.cible) + 3}" class="tl">${fr(o.cible, 1)}</text>
        <polyline points="${pts.map((p) => `${x(p.t).toFixed(1)},${y(p.kg).toFixed(1)}`).join(' ')}" class="pj"/>${pes.map((p) => `<circle cx="${x(Date.parse(p.date)).toFixed(1)}" cy="${y(p.kg).toFixed(1)}" r="3.5" class="ps"/>`).join('')}
        <text x="34" y="164" class="tl">${new Date(t0).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</text><text x="304" y="164" class="tl" text-anchor="end">${new Date(tEnd).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</text></svg>
      <div class="sec-h"><span class="mono">Cette semaine</span><span class="mono">déficit par jour</span></div>
      <ol class="nu-def">${def.map((d, i) => `<li><span>${JOURS[i].slice(0, 3)}</span><i style="width:${d / 3}%"></i><b class="mono">${d ? '−' + d + ' kcal' : 'aucun'}</b></li>`).join('')}</ol>
      <p class="nu-n">Le déficit porte sur les jours de repos et faciles, jamais sur les jours durs. Les protéines montent de 0,3 g/kg.</p>
      <div class="nu-form"><label><span>Nouvelle pesée (kg)</span><input inputmode="decimal" data-p="pesee" placeholder="${fr(kgNow, 1)}"></label><button type="button" class="pill" data-a="peser">Enregistrer</button><button type="button" class="pill ghost" data-a="atteint">Objectif atteint</button></div>
      <p class="nu-warn">Arrête et parles-en à un médecin si tes règles s’arrêtent, si la fatigue s’installe ou si tes performances chutent : ce sont des signes de manque d’énergie.</p>${srcL('poids')}`;
  }
  /* ——— Régime ——— */
  function vRegime() {
    return `<h2 class="hello nu-h">Ton régime.</h2>
      <div class="nu-opts">${N.DIETS.map(([k, l]) => `<button type="button" data-diet="${k}" aria-pressed="${prefs.diet === k}">${l}</button>`).join('')}</div>
      <div class="sec-h"><span class="mono">Intolérances et allergies</span><span class="mono">les recettes s’adaptent</span></div>
      <div class="nu-filt">${N.EXCLUSIONS.map(([k, l]) => `<button type="button" data-ex="${k}" aria-pressed="${prefs.excl.includes(k)}">${l}</button>`).join('')}</div>
      <div class="sec-h"><span class="mono">Préférences</span><span class="mono"></span></div>
      <ul class="toggles2 nu-pad0"><li><span><b>Recettes rapides</b><small>20 min au plus</small></span><button type="button" class="sw-t" role="switch" data-pref="quick" aria-checked="${!!prefs.quick}" aria-label="Recettes rapides"></button></li>
        <li><span><b>Caféine avant les séances dures</b><small>3 mg/kg, si tu y es habitué</small></span><button type="button" class="sw-t" role="switch" data-pref="caffeine" aria-checked="${!!prefs.caffeine}" aria-label="Caféine"></button></li>
        <li><span><b>Personnes à table</b><small>pour la liste de courses</small></span><span class="nu-step"><button type="button" data-pers="-1">−</button><b>${prefs.persons}</b><button type="button" data-pers="1">+</button></span></li></ul>
      <p class="nu-n">Quand un aliment n’est pas permis, la recette le remplace toute seule par un équivalent (par exemple le poulet par du tofu, le lait par une boisson soja enrichie en calcium). La recette est alors marquée « adaptée ».</p>${srcL('cafe')}`;
  }

  /* ═════════ Recette en plein écran : portions, ingrédients, étapes, mode cuisine ═════════ */
  function ov(cls) { const o = document.createElement('div'); o.className = 'mu-ov nu-ov ' + cls; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); $('.viewport').appendChild(o); anim(o, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { d: 450 }); return o; }
  const closeOv = (o) => { anim(o, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(30px)' }], { d: 300 }).onfinish = () => o.remove(); };
  function recette(id, factor) {
    const d = N.dishes(prefs).find((x) => x.id === id); if (!d) return;
    let pers = prefs.persons || 1, f = +factor || 1, done = new Set();
    const o = ov('nu-rec');
    const draw = () => {
      const D = detailed(d, f * pers), per = (x) => Math.round(x * f);
      o.innerHTML = `<div class="nr-hero">${illu(d)}<button type="button" class="mq-x nr-x" data-r="close" aria-label="Fermer">×</button><button type="button" class="mq-x nr-fav ${favs.has(d.id) ? 'on' : ''}" data-r="fav" aria-label="Favori">♥</button></div>
        <p class="mono nr-k">${d.roles.map((r) => ({ pdj: 'Petit-déjeuner', repas: 'Repas', recup: 'Récupération', avant: 'Avant l’effort', collation: 'Collation', veille: 'Veille de course', pendant: 'Pendant l’effort' })[r]).join(' · ')}${d.swapped ? ' · adaptée à ton régime' : ''}</p>
        <h2 class="lv-t sm">${d.name}</h2>
        <div class="nr-kv"><span><b>${d.min}</b><small>min</small></span><span><b>${kcal(d, f)}</b><small>kcal</small></span><span><b>${per(d.C)}</b><small>g gluc.</small></span><span><b>${per(d.P)}</b><small>g prot.</small></span><span><b>${per(d.F)}</b><small>g lip.</small></span></div>
        <p class="nr-por mono">${f !== 1 ? `Portion ajustée à ta journée : × ${fr(f, 2)}` : 'Portion de base'} · par personne</p>
        <div class="nr-pers"><span>Personnes</span><button type="button" data-r="p-">−</button><b>${pers}</b><button type="button" data-r="p+">+</button></div>
        <p class="bk-h mono">Ingrédients</p>
        <ul class="nr-ing">${D.lines.map((l) => `<li><b>${l.piece && l.g >= l.piece[0] * 0.75 ? `${fr(l.g / l.piece[0], 1)} ${l.piece[1]}${l.g / l.piece[0] >= 1.5 ? 's' : ''}` : `${l.g} ${l.ml ? 'ml' : 'g'}`}</b><span>${l.name}${l.was ? ` <em>à la place de ${l.was.toLowerCase()}</em>` : ''}</span></li>`).join('')}</ul>
        <p class="nr-sp mono">+ sel, poivre, épices et herbes à ton goût</p>
        <div class="nr-steps-h"><p class="bk-h mono">Étapes</p><button type="button" class="pill" data-r="cook">Mode cuisine</button></div>
        <ol class="nr-steps">${D.steps.map((s, i) => `<li class="${done.has(i) ? 'ok' : ''}"><button type="button" data-r="st" data-i="${i}" aria-pressed="${done.has(i)}"><span class="mono">${String(i + 1).padStart(2, '0')}</span><span>${s}</span></button>${/(\d+)\s*(?:à\s*\d+\s*)?minutes?/.test(s) ? `<button type="button" class="nr-tm mono" data-r="tm" data-m="${s.match(/(\d+)\s*(?:à\s*\d+\s*)?minutes?/)[1]}">⏱ ${s.match(/(\d+)\s*(?:à\s*\d+\s*)?minutes?/)[1]} min</button>` : ''}</li>`).join('')}</ol>
        ${d.tip ? `<div class="sci"><span class="mono">L’astuce</span><p>${d.tip}</p></div>` : ''}
        <div class="card-actions"><button type="button" class="pill ghost" data-r="cart">${cart.has(d.id) ? '✓ Dans la liste de courses' : 'Ajouter à la liste de courses'}</button></div>
        <p class="nu-src mono">Valeurs par personne, calculées à partir des ingrédients (Ciqual/ANSES).</p>`;
    };
    let tmr = null;
    o.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]'); if (!b) return; const a = b.dataset.r;
      if (a === 'close') { clearInterval(tmr); return closeOv(o); }
      if (a === 'fav') { favs.has(d.id) ? favs.delete(d.id) : favs.add(d.id); save(); draw(); render(); return; }
      if (a === 'p-' || a === 'p+') { pers = Math.max(1, Math.min(8, pers + (a === 'p+' ? 1 : -1))); draw(); return; }
      if (a === 'st') { const i = +b.dataset.i; done.has(i) ? done.delete(i) : done.add(i); draw(); return; }
      if (a === 'cart') { cart.has(d.id) ? cart.delete(d.id) : cart.add(d.id); draw(); return; }
      if (a === 'tm') { timer(+b.dataset.m, b); return; }
      if (a === 'cook') cook(d, detailed(d, f * pers).steps);
    });
    const timer = (m, b) => { clearInterval(tmr); let s = m * 60; b.classList.add('run'); const t = () => { b.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (s-- <= 0) { clearInterval(tmr); b.textContent = '✓ Prêt'; b.classList.remove('run'); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch {} } }; t(); tmr = setInterval(t, 1000); };
    draw();
  }
  function cook(d, steps) {
    let i = 0; const o = ov('nu-cook');
    const draw = () => { o.innerHTML = `<div class="lv-top"><button type="button" class="mq-x" data-c="x" aria-label="Quitter le mode cuisine">×</button><div class="lv-seg">${steps.map((_, j) => `<i class="${j < i ? 'f' : j === i ? 'c' : ''}"></i>`).join('')}</div></div>
      <p class="lv-k mono">${d.name} · étape ${i + 1} sur ${steps.length}</p><p class="nc-step">${steps[i]}</p>
      ${/(\d+)\s*(?:à\s*\d+\s*)?minutes?/.test(steps[i]) ? `<button type="button" class="pill ghost nc-tm" data-c="tm" data-m="${steps[i].match(/(\d+)\s*(?:à\s*\d+\s*)?minutes?/)[1]}">Lancer un minuteur de ${steps[i].match(/(\d+)\s*(?:à\s*\d+\s*)?minutes?/)[1]} min</button>` : ''}
      <div class="nc-nav"><button type="button" class="pill ghost" data-c="prev" ${i ? '' : 'disabled'}>Précédente</button><button type="button" class="pill" data-c="next">${i === steps.length - 1 ? 'Terminé' : 'Suivante'}</button></div>`;
      anim($('.nc-step', o), [{ opacity: 0, transform: 'translateX(20px)' }, { opacity: 1, transform: 'none' }], { d: 400 }); };
    let tmr = null;
    o.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b) return; const a = b.dataset.c;
      if (a === 'x') { clearInterval(tmr); return closeOv(o); }
      if (a === 'prev' && i) { i--; draw(); }
      if (a === 'next') { if (i < steps.length - 1) { i++; draw(); } else { clearInterval(tmr); closeOv(o); } }
      if (a === 'tm') { clearInterval(tmr); let s = +b.dataset.m * 60; const t = () => { b.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} restantes`; if (s-- <= 0) { clearInterval(tmr); b.textContent = 'C’est prêt'; } }; t(); tmr = setInterval(t, 1000); } });
    draw();
  }
  function courses() {
    const W = week(), plans = W.map((_, i) => plan(i)); const extra = N.dishes(prefs).filter((d) => cart.has(d.id));
    const items = N.shoppingList(plans, prefs.persons || 1);
    extra.forEach((d) => d.lines.forEach((l) => { const x = items.find((y) => y.id === l.id); if (x) x.g += l.g; else items.push({ ...l }); }));
    const o = ov('nu-shop');
    o.innerHTML = `<div class="lv-top"><button type="button" class="mq-x" data-s="x" aria-label="Fermer">×</button><span class="mono">Liste de courses · ${prefs.persons || 1} pers.</span></div><h2 class="lv-t sm">Pour la semaine.</h2>
      <ul class="nr-ing shop">${items.sort((a, b) => a.name.localeCompare(b.name)).map((l) => `<li><label><input type="checkbox"><b>${l.piece && l.g >= l.piece[0] * 0.75 ? `${Math.ceil(l.g / l.piece[0])} ${l.piece[1]}${Math.ceil(l.g / l.piece[0]) > 1 ? 's' : ''}` : l.g >= 1000 ? fr(l.g / 1000, 1) + (l.ml ? ' L' : ' kg') : Math.round(l.g / 10) * 10 + (l.ml ? ' ml' : ' g')}</b><span>${l.name}</span></label></li>`).join('')}</ul>
      <div class="card-actions"><button type="button" class="pill" data-s="copy">Copier la liste</button></div>`;
    o.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; if (b.dataset.s === 'x') closeOv(o); if (b.dataset.s === 'copy') { try { navigator.clipboard.writeText(items.map((l) => `- ${l.name} : ${Math.round(l.g)} ${l.ml ? 'ml' : 'g'}`).join('\n')); } catch {} b.textContent = '✓ Copiée'; } });
  }

  /* ═════════ Interactions ═════════ */
  view0.addEventListener('click', (e) => {
    const t = e.target.closest('.nu-tabs button'); if (t) { view = t.dataset.v; render(); anim(view0.children[1], [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { d: 400 }); return; }
    const sw = e.target.closest('[data-swap]'); if (sw) { e.stopPropagation(); const sl = sw.dataset.swap; swaps[day] = swaps[day] || {}; const nid = equivalent(day, sl); if (nid) { const st = swaps[day][sl] || { seen: [] }; st.seen.push(nid); st.id = nid; swaps[day][sl] = st; } render(); const m = $(`[data-swap="${sw.dataset.swap}"]`, view0)?.closest('.nu-meal'); if (m) anim(m, [{ opacity: 0, transform: 'rotateX(80deg)' }, { opacity: 1, transform: 'none' }], { d: 500 }); return; }
    const op = e.target.closest('[data-open]'); if (op) return recette(op.dataset.open, op.dataset.f);
    const dy = e.target.closest('[data-day]'); if (dy) { day = +dy.dataset.day; if (dy.dataset.go) view = dy.dataset.go; render(); return; }
    const go = e.target.closest('[data-go]'); if (go) { view = go.dataset.go; render(); return; }
    const f = e.target.closest('[data-f]'); if (f && view === 'recettes') { filt.has(f.dataset.f) ? filt.delete(f.dataset.f) : filt.add(f.dataset.f); shown = 24; render(); return; }
    const di = e.target.closest('[data-diet]'); if (di) { prefs.diet = di.dataset.diet; save(); render(); return; }
    const ex = e.target.closest('[data-ex]'); if (ex) { const k = ex.dataset.ex; prefs.excl = prefs.excl.includes(k) ? prefs.excl.filter((x) => x !== k) : [...prefs.excl, k]; save(); render(); return; }
    const pr = e.target.closest('[data-pref]'); if (pr) { prefs[pr.dataset.pref] = !prefs[pr.dataset.pref]; save(); setTimeout(render, 0); return; }
    const pe = e.target.closest('[data-pers]'); if (pe) { prefs.persons = Math.max(1, Math.min(8, (prefs.persons || 1) + +pe.dataset.pers)); save(); render(); return; }
    const ry = e.target.closest('[data-r]'); if (ry && view === 'poids') { rythme = ry.dataset.r; render(); return; }
    const a = e.target.closest('[data-a]'); if (!a) return;
    if (a.dataset.a === 'more') { shown += 24; render(); }
    if (a.dataset.a === 'courses') courses();
    if (a.dataset.a === 'sweat') { const v = (k) => +String($(`[data-sw="${k}"]`, view0).value).replace(',', '.'); const r = N.sweatRate(v('a'), v('b'), v('c'), v('d')); if (r > 0) { prefs.sweat = Math.round(r * 100) / 100; save(); render(); $('.nu-out', view0).textContent = `Tu perds environ ${fr(r, 2)} L par heure. Enregistré : la boisson conseillée pendant l’effort en tient compte.`; } }
    if (a.dataset.a === 'poids-go') { const c = +String(cible).replace(',', '.'); const kgNow = poids.pesees.length ? poids.pesees[poids.pesees.length - 1].kg : KG; if (!P.verifier(c, kgNow, TAILLE, {}).refus.length) { poids.obj = { cible: c, depart: kgNow, debut: DATES[TODAY], rythme }; save(); render(); } }
    if (a.dataset.a === 'peser') { const k = +String($('[data-p="pesee"]', view0).value).replace(',', '.'); if (k > 30 && k < 250) { poids.pesees = [...poids.pesees.filter((p) => p.date !== DATES[TODAY]), { date: DATES[TODAY], kg: k }]; save(); render(); } }
    if (a.dataset.a === 'atteint') { poids.obj = null; save(); render(); }
  });
  view0.addEventListener('input', (e) => {
    if (e.target.matches('.nu-search input')) { q = e.target.value; shown = 24; const pos = e.target.selectionStart; render(); const i = $('.nu-search input', view0); i.focus(); i.setSelectionRange(pos, pos); }
    if (e.target.matches('[data-p="cible"]')) { cible = e.target.value; const pos = e.target.selectionStart; render(); const i = $('[data-p="cible"]', view0); i.focus(); i.setSelectionRange(pos, pos); }
  });
  render();
  const enter = () => {
    $$('.nu-needs > div', view0).forEach((el, i) => anim(el, [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { d: 700, delay: 200 + i * 90 }));
    $$('.nu-meal', view0).forEach((el, i) => anim(el, [{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none' }], { d: 600, delay: 450 + i * 70 }));
  };
  let was = false;
  new MutationObserver(() => { const on = root.classList.contains('active'); if (on && !was) { render(); enter(); } was = on; }).observe(root, { attributes: true, attributeFilter: ['class'] });
  // mode simplifié (simple.js) : la journée, un autre plat, une vue ouverte directement
  const simple = {
    jour: () => { const dp = plan(TODAY), n = dp.needs; return { charge: LOAD[n.load], C: n.carbs, P: n.prot, eau: n.fluid / 1000, kcal: dp.kcal, repas: dp.meals.map((m) => ({ slot: m.slot, nom: N.SLOT_LBL[m.slot], id: m.dish.id, plat: m.dish.name, f: m.factor, min: m.dish.min })), pendant: dp.during || null }; },
    autre: (slot) => { swaps[TODAY] = swaps[TODAY] || {}; const nid = equivalent(TODAY, slot); if (!nid) return; const st = swaps[TODAY][slot] || { seen: [] }; st.seen.push(nid); st.id = nid; swaps[TODAY][slot] = st; render(); },
    vue: (v) => { view = v; if (v === 'jour') day = TODAY; render(); },
    etat: () => ({ recettes: N.RECIPES.length, kg: KG_ESTIME && !poids.pesees.length ? null : (poids.pesees.length ? poids.pesees[poids.pesees.length - 1].kg : KG), vise: !!poids.obj, excl: prefs.excl.length })
  };
  window.TempoNutri = { render, recette, illu, simple };
})();
