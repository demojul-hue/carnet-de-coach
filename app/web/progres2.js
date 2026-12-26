/* Progrès : une page (niveau, dernières sorties) et des portes vers le détail (audit de design, 26 déc. 2026) :
   toutes les sorties (analyses.js), allures et zones, records et projections, bilan complet (bilan.js), et le niveau
   (sources et données reçues) en touchant le chiffre. Chaque sujet n'a qu'une page : le volume, les temps et l'intensité
   n'apparaissent plus trois fois. Données : core/analyse.ts (window.TEMPO_A). */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = $('#s-progres'), D = window.TEMPO_A; if (!root || !D) return;
  // objectif et plan de la personne (app/src/v2) : les phrases qui en parlent n'apparaissent que s'ils existent
  const VV = window.TempoVrai || {}, EP = VV.profil && VV.profil.EP, MARA = !!(EP && EP.goalM >= 42000);
  const spd = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
  const anim = (el, k, o) => el && el.animate && el.animate(k, { duration: (o.d || 600) * spd(), delay: (o.delay || 0) * spd(), easing: o.e || 'cubic-bezier(.16,1,.3,1)', fill: 'both' });
  const fr = (n, d = 0) => (Math.round(n * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',');
  // niveau estimé sans chrono (cardio, statut et volume) : entier, « ≈ » et « estimé » (cahier du coach, lot 4, P3.1)
  const vEst = () => D.vdotSrc === 'cardio' || (D.vdotSrc === 'plan' && /estimé/.test(D.vdotPlan || ''));
  const vTxt = () => vEst() ? `≈ ${Math.round(D.vdot)} (estimé)` : fr(D.vdot, 1);
  const nb = (n) => Math.round(n).toLocaleString('fr-FR');
  const hms = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
  const pace = (s) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }; // arrondi d'abord : jamais « 3:60 »
  const mois = (t, y = true) => new Date(t).toLocaleDateString('fr-FR', y ? { month: 'short', year: 'numeric' } : { month: 'short' });
  /* Daniels & Gilbert : VDOT → temps sur une distance (même formule que core/analyse.ts) */
  const vo2 = (v) => -4.6 + 0.182258 * v + 0.000104 * v * v;
  const pct = (t) => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
  const tD = (vd, L) => { let lo = 1, hi = 600; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; vo2(L / m) / pct(m) > vd ? lo = m : hi = m; } return (lo + hi) / 2 * 60; };
  const SRC = {
    daniels: 'Daniels J. Daniels’ Running Formula, 3e éd. 2014 (tables VDOT)', vickers: 'Vickers & Vertosick 2016, BMC Sports Sci Med Rehabil 8:2 (marathon corrigé par le volume)',
    pmc: 'Banister 1975 ; Coggan, modèle charge chronique 42 j / aiguë 7 j (règle de terrain largement utilisée)', karvonen: 'Karvonen et al. 1957, Ann Med Exp Biol Fenn 35:307-315 (FC de réserve)', seiler: 'Seiler 2010, Int J Sports Physiol Perform 5:276-291 (répartition des intensités)',
    frandsen: 'Frandsen et al. 2025, Br J Sports Med (pic de séance > 10 % de la plus longue sortie des 30 j)', friel: 'Friel, découplage FC/allure < 5 % (règle de terrain)', riegel: 'Riegel 1981, American Scientist 69:285-290',
    foster: 'Foster 1998, Med Sci Sports Exerc 30:1164-1168 (monotonie, contrainte)', gabbett: 'Gabbett 2016, Br J Sports Med 50:273-280 (charge 7 j / 28 j)', ely: 'Ely et al. 2007, Med Sci Sports Exerc 39:487-493 (chaleur et marathon)',
    billat: 'Billat 2001, Sports Med 31:13-31 (VMA et durée de maintien)', jones: 'Jones & Carter 2000, Sports Med 29:373-386 (seuils)', bosquet: 'Bosquet et al. 2007, Med Sci Sports Exerc 39:1358-1365 (affûtage)',
    blagrove: 'Blagrove et al. 2018, Sports Med 48:1117-1149 (musculation et économie de course)', hoogkamer: 'Hoogkamer et al. 2018, Sports Med 48:1009-1019 (chaussures à plaque)', barnes: 'Barnes & Kilding 2015, Sports Med 45:37-56 (économie de course)'
  };
  // FC max : d'où elle vient (core/fcmax.ts) ; une FC max saisie vient du test d'effort (clé tempo-test)
  const FCSRC = { saisie: 'FC max saisie par toi (test d’effort).', 'mesurée': 'FC max mesurée dans tes sorties des 24 derniers mois.', montre: 'FC max réglée sur ta montre.', 'estimée': 'FC max estimée par la formule d’âge.' };
  const src = (...k) => window.TempoSources(`${k.map((x) => SRC[x]).join(' · ')}.`);
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const jour = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const distL = (m) => ({ 800: '800 m', 1500: '1 500 m', 3000: '3 000 m', 5000: '5 km', 10000: '10 km', 21097.5: 'semi', 42195: 'marathon' })[m] || `${fr(m / 1000, 1)} km`;
  /* D'où vient le niveau affiché (core/analyse : vdotSrc) ; chaque phrase dans son élément, pour la traduction */
  // VDOT des séances (core/vdotseances.ts) : séances de qualité des 4 dernières semaines contre les allures prévues
  function fs() {
    const F = VV.formeSeances; if (!F) return '';
    const R = EP && EP.releves && EP.releves.length ? EP.releves[EP.releves.length - 1] : null;
    const rel = R ? ` <span>Relevé de ${fr(R.de, 1)} à ${fr(R.a, 1)} le ${jour(R.at)} : ${R.n} séances de qualité plus rapides que prévu.</span>` : '';
    if (!F.n) return ` <span>Il monte d’un point quand 3 séances de qualité en 4 semaines sont nettement plus rapides que prévu.</span>${rel}`;
    const e = F.ecart || 0;
    return ` <span>Tes séances de qualité des 4 dernières semaines :</span> <b>${F.n} séance${F.n > 1 ? 's' : ''}, ${e > 0 ? '+' : ''}${fr(e, 1)} point${Math.abs(e) >= 2 ? 's' : ''}</b> <span>par rapport au plan (VDOT ≈ ${fr(F.vdot, 1)}).</span> <span>${F.n >= 3 && e >= 1 ? 'Assez pour relever le plan : c’est fait au plus une fois toutes les 3 semaines.' : 'Le plan monte d’un point quand 3 séances en 4 semaines ont au moins +1.'}</span>${rel}`;
  }
  function origine() {
    const R = D.vdotRun;
    if (D.vdotSrc === 'plan') {
      const sv = D.vdotSeances && D.vdotSeances.vdot;
      return `<span>C’est le niveau de ton plan : le même que dans Plan et Allures.</span>${D.vdotPlan ? ` <span>Base retenue :</span> <b>${esc(D.vdotPlan)}</b>.` : ''}${D.vdotPlanAt ? ` <span>Calculé le ${jour(D.vdotPlanAt)}, il change quand ton plan est refait (Plan › Modifier l’objectif).</span>` : ''}${fs()}${sv && Math.abs(sv - D.vdot) >= 1 ? ` <span>Tes séances seules donneraient ${fr(sv, 1)} : c’est ce que montre la courbe.</span>` : ''}`;
    }
    if (D.vdotSrc === 'perf' && R) return `<span>Ta meilleure performance des 12 derniers mois :</span> <b>${R.manual ? 'chrono saisi' : R.name ? `<span translate="no">${esc(R.name)}</span>` : 'une séance'}, le ${jour(R.date)}</b>${R.d && R.mov ? ` <span>(${distL(R.d)} en ${hms(R.mov)}).</span>` : '.'}${D.vdotDecote > 0.005 ? ` <span>Décote de ${fr(D.vdotDecote * 100, 1)} % : elle date et ta charge d’entraînement a baissé depuis.</span>` : ''}`;
    if (D.vdotSrc === 'cardio') return `<span>Aucune course ni sortie à fond récente : niveau estimé par ton cardio à l’entraînement${D.vdotCardioN ? ` sur ${D.vdotCardioN} sorties` : ''} (rapport allure / fréquence cardiaque, Swain 1997).</span>`;
    if (D.vdotSrc === 'declare') return '<span>Le temps que tu as indiqué au premier lancement.</span>';
    return '<span>Pas encore de chrono ni de cardio exploitable : valeur de départ prudente.</span>';
  }
  /* meilleur temps retenu par distance : la référence saisie à l'onboarding d'abord (core/references.ts), sinon le plus récent mesuré */
  const recDe = (ev) => { const rs = D.records.filter((r) => r.ev === ev); const d = rs.filter((r) => r.decl).sort((a, b) => b.y - a.y)[0]; if (d) return d; const y = Math.max(0, ...rs.map((r) => r.y)); return rs.filter((r) => r.y === y).sort((a, b) => a.t - b.t)[0] || null; };
  const recSrc = (r) => r.decl ? 'ta référence' : 'mesuré';
  const SRCREC = '<p class="pr-n0"><span>Les temps saisis à l’onboarding passent en premier.</span> <span>Sinon : meilleurs segments trouvés dans tes séances (Strava, montre).</span> <span>Un temps mesuré bien plus rapide que tes références est écarté : souvent une erreur de GPS.</span></p>';
  const more = (t, body) => `<details class="pr-more"><summary><span>${t}</span><i>+</i></summary><div>${body}</div></details>`;

  /* ═════ Les pages ═════ */
  const PAGES = { sorties: ['Toutes les sorties', '#pg-sorties'], allures: ['Allures et zones', '#pg-box'], evolution: ['Records et projections', '#pg-box'], bilan: ['Bilan complet', '#pg-bilan'], niveau: ['Ton niveau', '#pg-niveau'] };
  const box = $('#pg-box');
  let page = '', scen = 1, jeton = null;
  function show() {
    const P = PAGES[page];
    $('#pg-home').hidden = !!P; ['#pg-sorties', '#pg-box', '#pg-bilan', '#pg-niveau'].forEach((x) => { $(x).hidden = !P || P[1] !== x; });
    $('#pg-back').hidden = !P; $('.top .wordmark', root).textContent = P ? P[0] : 'Progrès';
    if (P && P[1] === '#pg-box') box.innerHTML = page === 'allures' ? allures() : evolution();
    root.scrollTop = 0;
  }
  const accueil = () => { if (jeton) { window.TempoRetour.ferme(jeton); jeton = null; } if (page) { page = ''; show(); } };
  const ouvrir = (p) => { if (!PAGES[p]) return accueil(); if (page === p) return; page = p; show(); if (!jeton) jeton = window.TempoRetour.ouvre(() => { jeton = null; accueil(); }); };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-pg-va]'); if (b) ouvrir(b.dataset.pgVa); });
  $("#pg-back").addEventListener('click', () => accueil());
  // autre rubrique ouverte : la prochaine visite repart de la page Progrès
  new MutationObserver(() => { if (page && !root.classList.contains('active') && !$('.tab.on[data-tab="progres"]')) accueil(); }).observe(root, { attributes: true, attributeFilter: ['class'] });

  /* ═════ Petits graphiques SVG ═════ */
  function line(series, o) {
    const tx = (v) => String(o.fmt ? o.fmt(v) : v), W = 320, H = o.h || 150, L = Math.max(30, 8 + 8 * Math.max(0, ...(o.ticks || []).map((v) => tx(v).length))), R = 10, T = 10, B = 22;
    const all = series.flatMap((s) => s.pts), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const x0 = o.x0 ?? Math.min(...xs), x1 = o.x1 ?? Math.max(...xs), y0 = o.y0 ?? Math.min(...ys), y1 = o.y1 ?? Math.max(...ys);
    const X = (x) => L + (x - x0) / (x1 - x0 || 1) * (W - L - R), Y = (y) => T + (o.inv ? (y - y0) : (y1 - y)) / (y1 - y0 || 1) * (H - T - B);
    let g = (o.ticks || []).map((v) => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="gr"/><text x="${L - 4}" y="${Y(v) + 3}" text-anchor="end" class="tl">${tx(v)}</text>`).join('');
    g += (o.xt || []).map(([x, l]) => `<text x="${X(x) > W - 30 ? W : X(x)}" y="${H - 6}" text-anchor="${X(x) > W - 30 ? 'end' : 'middle'}" class="tl">${l}</text>`).join('');
    if (o.ref != null) g += `<line x1="${L}" x2="${W - R}" y1="${Y(o.ref)}" y2="${Y(o.ref)}" class="rf"/>`;
    g += series.map((s) => s.dots ? s.pts.map((p) => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="2.6" class="${s.c}"/>`).join('') : `<path d="${s.pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('')}" class="${s.c} ${s.dash ? 'ds' : 'pr-draw'}"/>`).join('');
    return `<svg class="pr-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.label}">${g}</svg>`;
  }
  function bars(vals, o) {
    const W = 320, H = o.h || 130, L = 30, T = 8, B = 20, n = vals.length, bw = (W - L - 6) / n, mx = o.max || Math.max(...vals.map((v) => v.v));
    let g = (o.ticks || []).map((v) => `<line x1="${L}" x2="${W}" y1="${T + (1 - v / mx) * (H - T - B)}" y2="${T + (1 - v / mx) * (H - T - B)}" class="gr"/><text x="${L - 4}" y="${T + (1 - v / mx) * (H - T - B) + 3}" text-anchor="end" class="tl">${v}</text>`).join('');
    g += vals.map((v, i) => { const h = v.v / mx * (H - T - B); return `<rect class="pr-bar ${v.c || ''}" x="${(L + i * bw + bw * 0.12).toFixed(1)}" y="${(H - B - h).toFixed(1)}" width="${(bw * 0.76).toFixed(1)}" height="${h.toFixed(1)}" style="transform-origin:0 ${H - B}px"><title>${v.t}</title></rect>`; }).join('');
    g += (o.xt || []).map(([i, l]) => `<text x="${L + (i + 0.5) * bw}" y="${H - 5}" text-anchor="middle" class="tl">${l}</text>`).join('');
    return `<svg class="pr-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.label}">${g}</svg>`;
  }
  const yearTicks = (ts, idx) => { const seen = new Set(); return ts.map((t, i) => [idx ? i : t, new Date(t)]).filter(([, d]) => d.getMonth() === 0 && !seen.has(d.getFullYear()) && seen.add(d.getFullYear())).map(([x, d]) => [x, String(d.getFullYear())]); };

  /* ═════ Évolution ═════ */
  /* échelles tirées des données de la personne (le prototype en avait de fixes, réglées sur le coureur d'exemple) */
  function ech(vals, pas = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500], n = 4, padF = 0.12) {
    const v = vals.filter((x) => Number.isFinite(x)); if (!v.length) return { y0: 0, y1: 1, ticks: [] };
    let lo = Math.min(...v), hi = Math.max(...v); const pad = Math.max((hi - lo) * padF, Math.abs(hi) * 0.02, 1e-6); lo -= pad; hi += pad;
    const st = pas.find((x) => (hi - lo) / x <= n) || pas[pas.length - 1]; const ticks = []; for (let t = Math.ceil(lo / st) * st; t <= hi + 1e-9; t += st) ticks.push(Math.round(t * 1000) / 1000);
    return { y0: lo, y1: hi, ticks };
  }
  const echB = (vals) => { const m = Math.max(1, ...vals.filter(Number.isFinite)); const e = ech([0, m], undefined, 3, 0); return { max: m * 1.08, ticks: e.ticks.filter((t) => t > 0 && t < m * 1.08) }; };
  // une porte = un titre ; ce qu'elle contient s'ouvre au toucher
  const h3 = (t) => `<h3 class="pr-h3"><span>${t}</span></h3>`;
  const etat = (D.lab || {}), FRA = ((VV.cases || []).find((c) => c.id === 'fraicheur') || {});
  function evolution() {
    if (!D.env.length || !D.years.length) return '<p class="pr-n">Pas encore assez de sorties pour tracer ton évolution.</p>';
    const h0 = D.proj[1].h[0], h12 = D.proj[1].h[3], DIST = [['5 km', 't5'], ['10 km', 't10'], ['Semi', 'semi'], ['Marathon', 'mar']];
    const first = D.env[0], last = D.env[D.env.length - 1], in12 = h12.v, tEnd = last.t + 365 * 864e5, yr = D.months.map((m) => m.t);
    // la courbe finit sur le niveau d'aujourd'hui (celui du plan), pas sur la dernière estimation du mois
    const now = Math.max(last.t, Date.now());
    const env = line([{ pts: [...D.env.slice(0, -1).map((e) => [e.t, e.v]), [now, D.vdot]], c: 'ln' }, { pts: [[now, D.vdot], [tEnd, in12]], c: 'ln', dash: 1 }, { pts: [[now, D.vdot]], c: 'dt', dots: 1 }],
      { label: 'VDOT depuis le premier jour et tendance', ...ech([...D.env.map((e) => e.v), D.vdot, in12], [1, 2, 5, 10]), x1: tEnd, xt: yearTicks(yr), h: 140 });
    return `<table class="pr-t pr-rec"><thead><tr><th><span class="sr">Distance</span></th><th>Record</th><th>Aujourd’hui</th><th>Dans 1 an</th></tr></thead>
        <tbody>${DIST.map(([ev, k]) => { const r = recDe(ev); return `<tr><td><b>${ev}</b></td><td>${r ? hms(r.t) : '—'}${r ? `<small><span>${r.decl ? 'saisi' : 'mesuré'}</span> · <span>${r.y}</span></small>` : ''}</td><td>${h0[k] > 0 ? hms(h0[k]) : '—'}</td><td>${h12[k] > 0 ? hms(h12[k]) : '—'}</td></tr>`; }).join('')}</tbody></table>
      <p class="pr-n"><span>« Aujourd’hui » et « Dans 1 an » sont des estimations, sur un parcours plat et au frais.</span></p>
      ${h3('Ton niveau')}
      <div class="pr-card">${env}</div>
      <p class="pr-n"><span>De ${fr(first.v, 1)} à ${vTxt()} depuis ta première sortie.</span> <span>En pointillé : la tendance réaliste, ${fr(in12, 1)} dans un an.</span></p>
      <div class="pr-portes">
      ${more('Projections et scénarios', proj())}
      ${more('Records par année', records())}
      ${more('Volume', volume())}
      ${more('Charge, fatigue et fraîcheur', charge())}
      ${more('Endurance', endurance())}</div>`;
  }
  function volume() {
    const wk = D.weeks, yr = D.months.map((m) => m.t), dv = D.km12mPrev ? (D.km12m / D.km12mPrev - 1) * 100 : 0, now = new Date();
    const b = bars(wk.map((w, i) => ({ v: w.km, c: i === wk.length - 1 ? 'cur' : '', t: `Semaine du ${new Date(w.t).toLocaleDateString('fr-FR')} : ${fr(w.km, 1)} km` })), { label: 'Kilomètres par semaine sur deux ans', ...echB(wk.map((w) => w.km)), xt: yearTicks(wk.map((w) => w.t), 1) });
    const m = bars(D.months.map((x) => ({ v: x.km, t: `${mois(x.t)} : ${nb(x.km)} km, plus longue ${fr(x.long, 1)} km` })), { label: 'Kilomètres par mois', ...echB(D.months.map((x) => x.km)), xt: yearTicks(yr, 1) });
    return `${kv([['Moyenne sur 12 semaines', `${fr(D.km12w, 0)} km par semaine`], ['Plus grosse semaine en 12 mois', `${fr(D.wkMax12m, 0)} km`], ['Sur 12 mois', `${nb(D.km12m)} km`], ...(D.km12mPrev ? [['Par rapport à l’année d’avant', `${dv >= 0 ? '+' : '−'}${fr(Math.abs(dv), 0)} %`]] : [])])}
      <p class="pr-n0">Par semaine, sur 2 ans</p>${b}<p class="pr-n0">Par mois</p>${m}
      <table class="pr-t"><thead><tr><th>Année</th><th>Sorties</th><th>km</th><th>km/sem</th><th>Plus longue</th></tr></thead><tbody>${D.years.slice().reverse().map((y) => `<tr><td><b>${y.y}</b></td><td>${y.n}</td><td>${nb(y.km)}</td><td>${fr(y.km / (y.y === now.getFullYear() ? (Date.now() - Date.UTC(now.getFullYear(), 0, 1)) / 6048e5 : 52), 0)}</td><td>${fr(y.long, 1)} km</td></tr>`).join('')}</tbody></table>`;
  }
  const kv = (L) => `<div class="kv">${L.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div>`;
  function records() {
    return `<table class="pr-t"><thead><tr><th>Année</th><th>5 km</th><th>10 km</th><th>Semi</th></tr></thead><tbody>${D.years.slice().reverse().map((y) => `<tr><td><b>${y.y}</b></td>${['5 km', '10 km', 'Semi'].map((ev) => { const r = D.records.find((x) => x.ev === ev && x.y === y.y && x.decl) || D.records.find((x) => x.ev === ev && x.y === y.y); return `<td>${r ? hms(r.t) : '—'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>${SRCREC}`;
  }
  function charge() {
    // core/analyse.ts : ctl = forme de fond (42 j), atl = fatigue (7 j), tsb = fraîcheur
    const P = D.pmc || []; if (P.length < 14) return '<p class="pr-n0">Pas encore assez de sorties pour suivre ta charge.</p>';
    const c = line([{ pts: P.map((p) => [p.t, p.ctl]), c: 'ln' }, { pts: P.map((p) => [p.t, p.atl]), c: 'ln g' }, { pts: P.map((p) => [p.t, p.tsb]), c: 'ln', dash: 1 }], { label: 'Forme de fond, fatigue et fraîcheur sur deux ans', ...ech(P.flatMap((p) => [p.ctl, p.atl, p.tsb]), [5, 10, 25, 50, 100]), xt: yearTicks(P.map((p) => p.t)), h: 170 });
    return `<div class="pr-pmc">${c}</div><p class="pr-leg"><i class="k"></i>forme de fond (42 j) · <i class="k g"></i>fatigue (7 j) · <i class="k d"></i>fraîcheur</p>
      ${kv([...(FRA.txt && FRA.txt !== '—' ? [['Fraîcheur, comme sur Aujourd’hui', FRA.txt]] : []), ['Pic de forme de fond', `${fr(D.ctlPeak, 0)} · ${new Date(D.ctlPeakT).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`],
        ...(D.acwr != null ? [['Charge 7 j / 28 j', `${fr(D.acwr, 2)} · ${D.acwr < 0.8 ? 'en baisse' : D.acwr <= 1.3 ? 'habituelle' : D.acwr <= 1.5 ? 'en hausse' : 'hausse brusque'}`]] : []), ...(D.monotony != null ? [['Monotonie', `${fr(D.monotony, 1)} · ${D.monotony < 1.5 ? 'variée' : D.monotony < 2 ? 'peu variée' : 'trop uniforme'}`]] : [])])}
      ${src('pmc', 'gabbett', 'foster')}`;
  }
  // seulement ce qui se mesure : une case sans donnée n'apparaît pas
  function endurance() {
    const L = etat, dN = L.decNow, DUR = [['180', '3 min'], ['300', '5 min'], ['600', '10 min'], ['1200', '20 min'], ['1800', '30 min'], ['3600', '1 h'], ['5400', '1 h 30'], ['7200', '2 h']];
    const now = L.mmsNow || {}, prev = L.mmsPrev || {}, pk = (v) => v ? pace(1000 / v) : '—', dur = DUR.filter(([k]) => now[k]);
    const X = [];
    if (L.longest30) X.push(['Prochaine sortie, au plus', `${fr(L.nextMax, 1)} km`, `Plus longue des 30 derniers jours : ${fr(L.longest30, 1)} km, + 10 %.`]);
    if (dN != null) X.push(['Dérive du cœur en sortie longue', `${fr(dN * 100, 1)} %`, dN < 0.05 ? 'Sous 5 %, l’endurance tient.' : 'Au-dessus de 5 % : l’endurance de fond peut progresser.']);
    if (L.exp != null) X.push(['Exposant de fatigue', fr(L.exp, 2), L.exp < 1.06 ? 'Profil endurant : tu perds peu de vitesse quand la distance double.' : 'Profil plutôt rapide : tu perds de la vitesse quand la distance double.']);
    if (L.heat != null) X.push(['Efficacité l’été', `${L.heat >= 0 ? '+' : '−'}${fr(Math.abs(L.heat) * 100, 1)} %`, 'De juin à août, contre décembre à février.']);
    if (D.ef.length >= 2) { const a = D.ef[0].ef, b = D.ef[D.ef.length - 1].ef; X.push(['Vitesse à cœur égal', `${b >= a ? '+' : '−'}${fr(Math.abs(b / a - 1) * 100, 0)} %`, 'Depuis tes premiers footings, à plat.']); }
    if (!X.length && !dur.length) return '<p class="pr-n0">Il faut quelques sorties longues pour mesurer ton endurance.</p>';
    return `<ul class="pr-lab">${X.map(([t, v, p]) => `<li><span><b>${t}</b><small>${p}</small></span><strong>${v}</strong></li>`).join('')}</ul>
      ${dur.length ? `<table class="pr-t"><thead><tr><th>Allure tenue</th><th>4 derniers mois</th><th>Il y a 1 an</th></tr></thead><tbody>${dur.map(([k, l]) => `<tr><td>${l}</td><td><b>${pk(now[k])}</b></td><td>${pk(prev[k])}</td></tr>`).join('')}</tbody></table>` : ''}
      ${src('frandsen', 'friel', 'riegel', 'ely')}`;
  }

  /* ═════ Allures ═════ */
  const KV = () => D.zoneMethode === 'karvonen' && !D.zonesTest && D.hrRest; // zones par la FC de réserve (core/zonesfc.ts)
  const pRes = (bpm) => Math.round((bpm - D.hrRest) / (D.hrMax - D.hrRest) * 100);
  const Z = () => { const b = D.zoneBpm, mx = D.hrMax, lo = KV() ? Math.round(D.hrRest + 0.5 * (mx - D.hrRest)) : Math.round(mx * 0.6); return [[lo, b[0] - 1], [b[0], b[1] - 1], [b[1], b[2] - 1], [b[2], b[3] - 1], [b[3], mx]]; };
  const ZINFO = [['Z1', 'Récupération', '1–2', 'Tu discutes sans effort', 'Footings de récupération, échauffement, retour au calme. Construit le volume sans fatigue.'],
    ['Z2', 'Endurance fondamentale', '3–4', 'Phrases complètes', 'Le cœur du volume : footings et sorties longues. Mitochondries, capillaires, économie.'],
    ['Z3', 'Tempo, allure marathon', '5–6', 'Phrases courtes', 'Blocs à allure marathon. À doser : c’est la zone grise si elle remplace les footings.'],
    ['Z4', 'Seuil', '7–8', 'Quelques mots', 'Fractionné au seuil (5 × 6 min, 10 × 1 000 m, 25–30 min de tempo). Fait reculer le seuil.'],
    ['Z5', 'VO2max', '9–10', 'Impossible de parler', 'Fractions de 2 à 5 min à allure 3–5 km. Une séance par semaine au plus.']];
  function allures() {
    // allures du plan quand il y en a un (Daniels + facile calé sur le cardio) : Progrès et Plan disent la même chose.
    // Zones : plages contiguës construites sur ces allures (Z5 VMA, Z4 seuil, Z3 marathon → facile, Z2 facile, Z1 plus lent),
    // facile limité à 10 % de largeur (comme Daniels), Z1 à 8 %.
    const EPp = EP && EP.paces && !EP.nolio ? EP.paces : null;
    const P = EPp ? { E: [EPp.E[0], Math.min(EPp.E[1], EPp.E[0] * 1.10)], M: EPp.M, T: EPp.T, I: EPp.I, R: EPp.R } : { ...D.paces, E: [D.paces.E[0], Math.min(D.paces.E[1], D.paces.E[0] * 1.10)] };
    // test d'effort saisi (testeffort.js) : ses allures aux seuils et sa VMA passent avant celles du VDOT
    const TT = window.TempoTest, TE = TT ? TT.pourMoteur(TT.lire((k) => { try { return localStorage.getItem(k); } catch (e) { return null; } })) : null;
    const zpT = TE ? TT.zonesAllure(TE) : null;
    const zp = zpT || [[P.E[1], P.E[1] * 1.08], [P.E[0], P.E[1]], [P.M, P.E[0]], [P.T * 0.985, P.M], [P.I * 0.97, P.T * 0.985]];
    const z = Z(), vmaT = TE && TE.vma ? TE.vma : null, vma = vmaT || 1000 / P.I * 3.6;
    const AL = [['Facile', 'E', `${pace(P.E[0])}–${pace(P.E[1])}`, 'Footings et sortie longue', 'z2'], ['Marathon', 'M', pace(P.M), 'Blocs longs à allure course', 'z3'], ['Seuil', 'T', pace(P.T), 'Tempo, fractions de 5 à 10 min', 'z4'], ['VMA', 'I', pace(P.I), 'Fractions de 3 à 5 min', 'z5'], ['Vitesse', 'R', pace(P.R), '200 à 400 m, récupération complète', 'z5']];
    // ce que veut dire chaque allure, en mots simples (repères de Daniels ; durée tenue à la VMA : Billat 2001)
    const ALX = {
      E: 'Une allure où tu peux parler en phrases complètes. C’est là que se construit l’endurance : la plupart de tes kilomètres se courent ici.',
      M: 'L’allure que ton niveau permet de tenir sur un marathon (42 km). Soutenue mais confortable : tu peux encore dire quelques mots.',
      T: 'L’allure la plus rapide que tu peux tenir environ une heure en course. Effort dur mais contrôlé : quelques mots seulement. Elle repousse le moment où la fatigue s’installe.',
      I: 'Vitesse maximale aérobie : l’allure où ton cœur et tes poumons apportent le plus d’oxygène possible. Tenable environ 6 minutes à fond, d’où les fractions courtes. Elle agrandit ton moteur.',
      R: 'Plus vite que la VMA, sur 200 à 400 m, avec une récupération complète. Elle rend la foulée plus efficace et plus relâchée, sans épuiser le cœur.',
    };
    const distTxt = (m) => ({ 1500: '1 500 m', 3000: '3 000 m', 5000: '5 km', 10000: '10 km', 21097.5: 'semi-marathon' })[m] || `${String(Math.round(m / 100) / 10).replace('.', ',')} km`;
    return `<ol class="pr-al">${AL.map(([n, k, p, u, c]) => `<li class="${c}"><button type="button" aria-expanded="false"><span><b>${n}</b><small>${u}</small></span><strong>${p}</strong></button><p class="pr-al-x" hidden>${ALX[k]}</p></li>`).join('')}</ol>
      ${EP && EP.goalM ? `<p class="pr-n">${EP.goalM >= 42000 && EP.goalM <= 42300 ? `L’allure marathon de ton niveau est ${pace(P.M)}/km. Ton plan vise ${hms(EP.target || EP.pred)}, soit <b>${pace((EP.target || EP.pred) / (EP.goalM / 1000))}/km</b> : c’est celle qu’utilisent tes séances.` : `Ton objectif, ${distTxt(EP.goalM)} en ${hms(EP.target || EP.pred)}, demande <b>${pace((EP.target || EP.pred) / (EP.goalM / 1000))}/km</b> : c’est l’allure de course qu’utilisent tes séances.`}</p>` : ''}
      ${h3('Zones cardiaques')}
      <div class="pr-zbar">${z.map(([a, b], i) => `<i class="z${i + 1}" style="flex:${b - a + 1}"></i>`).join('')}</div>
      <ol class="pr-zones">${z.map(([a, b], i) => `<li class="z${i + 1}"><details><summary><span class="zt">${ZINFO[i][0]}</span><span class="zn"><b>${ZINFO[i][1]}</b><small>${a}–${b} bpm · ${pace(zp[i][0])}–${pace(zp[i][1])}/km</small></span><i>+</i></summary>
        <dl><div><dt>Ressenti</dt><dd>${ZINFO[i][2]} sur 10</dd></div><div><dt>Parole</dt><dd>${ZINFO[i][3]}</dd></div>${KV() ? `<div><dt>% de réserve</dt><dd>${pRes(a)}–${pRes(b)} %</dd></div>` : `<div><dt>% FC max</dt><dd>${Math.round(a / D.hrMax * 100)}–${Math.round(b / D.hrMax * 100)} %</dd></div>`}</dl><p>${ZINFO[i][4]}</p></details></li>`).join('')}</ol>
      ${window.TempoTestUI ? window.TempoTestUI.bloc() : ''}
      <div class="pr-portes">
      ${more('D’où viennent ces chiffres', `${kv([['FC max', `${D.hrMax} bpm`], ['FC de repos', D.hrRest ? `${D.hrRest} bpm` : '—'], ['Seuil 1 (fin du facile)', `${D.zoneBpm[1]} bpm`], ['Seuil 2 (vitesse critique)', `${D.zonesTest ? D.zoneBpm[2] : `${D.zoneBpm[2]}–${D.zoneBpm[3]}`} bpm`], [vmaT ? 'VMA mesurée au test' : 'VMA estimée par le VDOT', `${fr(vma, 1)} km/h`]])}${D.zonesTest ? '<p class="pr-n0"><span>Zones et seuils <b>mesurés</b> lors de ton test d’effort.</span></p>' : `<p class="pr-n0"><span>${FCSRC[D.hrMaxSrc] || FCSRC['estimée']}</span>${D.hrMaxEcartee && D.hrMaxObs ? ` <span>La FC max vue dans tes sorties (${D.hrMaxObs}) est trop basse pour être ta vraie FC max : sans effort à fond, la montre ne la voit pas.</span>` : ''}${D.hrMaxPred && D.hrMaxSrc !== 'estimée' ? ` <span>La formule d’âge donnerait ${Math.round(D.hrMaxPred)}.</span>` : ''} ${KV() ? `<span>Zones par la méthode de Karvonen : 60, 70, 80 et 90 % de ta FC de réserve (FC max − repos, ${D.hrMax - D.hrRest} bpm).</span> <span>Ces pourcentages sont des repères d’entraîneurs : un test d’effort les placerait plus finement.</span>` : '<span>Sans FC de repos, les seuils sont estimés en % de ta FC max : un test en laboratoire les placerait à ± 5 bpm près.</span>'}</p>`}${src('daniels', 'karvonen', 'seiler', 'jones', 'billat')}`)}
      ${more('Allures en % de ta VMA', `<div class="pr-vma">${[60, 65, 70, 75, 80, 85, 90, 95, 100, 105].map((p) => `<div><span>${p} %</span><b>${pace(3600 / (vma * p / 100))}</b></div>`).join('')}</div>`)}
      ${more('Les zones en détail (lactate, % VO2max)', `<table class="pr-t"><thead><tr><th>Zone</th><th>% FC max</th><th>% VO2max</th><th>Lactate</th></tr></thead><tbody>${[['Z1', '60–72', '50–65', '0,8–1,5'], ['Z2', '72–82', '66–80', '1,5–2,5'], ['Z3', '82–87', '81–87', '2,5–4'], ['Z4', '87–92', '88–93', '4–6'], ['Z5', '92–100', '94–100', '6–10']].map((r) => `<tr>${r.map((c, i) => `<td>${c}${i === 1 || i === 2 ? ' %' : i === 3 ? ' mmol/L' : ''}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="pr-n0">Repères moyens de la littérature : chez une personne donnée, les écarts sont réels. Seule une mesure en laboratoire les fixe.</p>`)}</div>`;
  }

  /* ═════ Projections, conseils ═════ */
  function proj() {
    const S = D.proj[scen], now = Date.now(), add = (m) => new Date(now + m * 30.44 * 864e5);
    return `<div class="seg2 pr-seg" role="radiogroup" aria-label="Scénario">${D.proj.map((p, i) => `<button type="button" role="radio" data-sc="${i}" aria-checked="${scen === i}">${p.name}</button>`).join('')}</div>
      <p class="pr-n0">${['Tu ne changes rien.', 'Tu suis ton plan et les conseils du bilan.', 'Tu appliques tout, sans pépin.'][scen] || ''}</p>
      <table class="pr-t"><thead><tr><th><span class="sr">Date</span></th><th>10 km</th><th>Semi</th><th>Marathon</th></tr></thead><tbody>${S.h.map((h) => `<tr><td>${h.m ? add(h.m).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }) : 'Auj.'}</td><td>${hms(h.t10)}</td><td>${hms(h.semi)}</td><td>${hms(h.mar)}</td></tr>`).join('')}</tbody></table>
      <p class="pr-n0"><span>C’est une projection, pas une promesse.</span> <span>Le marathon tient compte de tes ${fr(D.km12w, 0)} km par semaine.</span></p>${src('daniels', 'vickers')}`;
  }
  // sous le bilan complet : ce qui fait progresser. L'intensité n'est jugée qu'à un endroit, « Toutes les sorties ».
  (() => {
    const slot = $('#pg-conseils'); if (!slot) return;
    const PR = [MARA ? ['Endurance spécifique marathon', `Ta plus longue sortie sur 8 semaines : ${fr(D.long8w, 1)} km.`, ['Dans les 10 à 12 semaines avant le marathon : une sortie longue de 28 à 35 km chaque semaine ou toutes les deux semaines.', 'Y placer des blocs à allure marathon en fin de sortie : 2 × 20 min, puis 3 × 5 km.', 'Tester ton ravitaillement de course pendant ces sorties.'], ['daniels']]
      : ['Endurance', `Ta plus longue sortie sur 8 semaines : ${fr(D.long8w, 1)} km.`, ['Une sortie longue chaque semaine, à allure facile, allongée de 1 à 2 km par semaine (10 % au plus).', 'Le volume facile construit la base qui fait tenir les séances dures.'], ['daniels']],
    ['Musculation et pliométrie', '', ['2 séances de 30 à 40 min par semaine, en charges lourdes (3 à 6 répétitions).', 'Pliométrie légère : sauts, bondissements, 5 à 10 min après l’échauffement.', 'Les placer les jours durs pour garder les jours faciles faciles. L’onglet Muscu les prépare.'], ['blagrove', 'barnes']],
    ['Affûtage', '', ['Environ 2 semaines : volume −41 à −60 %, intensité et nombre de séances maintenus.', 'Chaussures à plaque carbone en course : environ 4 % d’énergie en moins chez des coureurs entraînés. Moins documenté à allure lente, et pas indispensable.'], ['bosquet', 'hoogkamer']]];
    slot.innerHTML = `${h3('Ce qui fait progresser')}<div class="pr-portes">${PR.map(([t, x, l, k]) => more(t, `${x ? `<p class="pr-n0">${x}</p>` : ''}<ul class="pr-ul">${l.map((y) => `<li>${y}</li>`).join('')}</ul>${src(...k)}`)).join('')}</div>`;
  })();

  box.addEventListener('click', (e) => {
    const c = e.target.closest('[data-sc]'); if (c) { scen = +c.dataset.sc; c.closest('.pr-more').querySelector(':scope > div').innerHTML = proj(); }
    const a = e.target.closest('.pr-al button'); if (a) { const x = a.nextElementSibling; x.hidden = !x.hidden; a.setAttribute('aria-expanded', String(!x.hidden)); }
  });

  /* ═════ Forme : comment le chiffre est construit (sous le niveau) ═════ */
  (() => {
    const slot = $('#pg-how'); if (!slot) return;
    slot.innerHTML = more('Comment ce chiffre est construit', `<ol class="pr-how">
      <li><b>Ce que c’est</b> : <span>le VDOT de Jack Daniels, une note de niveau tirée de tes chronos.</span> <span>Plus elle est haute, plus tu cours vite.</span></li>
      <li><b>D’où il vient</b> : ${origine()}</li>
      <li><b>La courbe</b> : <span>chaque point est ta meilleure séance du mois et des deux mois d’avant.</span> <span>Elle montre la tendance de tes séances.</span></li>
      <li><b>Les temps estimés</b> : <span>ce niveau traduit en temps, avec les tables de Daniels jusqu’au semi.</span> <span>Le marathon est corrigé par ton volume (Vickers et Vertosick 2016).</span> <span>La barre montre ± 2,5 % : une marge de Tempo, pas une mesure.</span></li></ol>${src('daniels', 'vickers')}`);
  })();

  /* ═════ Niveau : les sources du niveau combiné, ce qui a été reçu ou non (demande de judo, 18 déc. 2026) ═════ */
  (() => {
    const slot = $('#pg-sources'); if (!slot) return;
    let N = null; try { N = window.TempoDonnees && window.TempoDonnees.niveau && window.TempoDonnees.niveau(); } catch (e) { N = null; }
    if (!N) return;
    // version 2 (19 déc. 2026) : erreur de chaque source, poids réduit plutôt qu'écarté, vitesse et endurance, confiance
    const ST = { 'retenue': 'retenue', 'réduite': 'poids réduit', 'écartée': 'écartée' };
    const vue = (x) => x.statut !== 'écartée' && (x.part > 0 || x.partVitesse > 0);
    const ret = N.sources.filter(vue), reste = N.sources.filter((x) => !vue(x));
    const age = (t) => { const j = Math.round((Date.now() - t) / 864e5); return j < 14 ? `il y a ${Math.max(0, j)} j` : j < 120 ? `il y a ${Math.round(j / 7)} sem.` : `il y a ${Math.round(j / 30.4)} mois`; };
    const poids = (x) => x.statut === 'écartée' ? `<span>${ST[x.statut]}</span>` : x.part > 0 ? x.part + ' %' : x.partVitesse > 0 ? `<span>vitesse</span> ${x.partVitesse} %` : '0 %';
    const ligne = (x) => `<tr class="${vue(x) ? '' : 'off'}"><td><b>${esc(x.label)}</b><br><small><span>${esc(x.detail)}</span> <span>· ${age(x.date)}</span>${x.pause.inconnue ? ` <span>· ${x.pause.jours} jours sans sortie enregistrée, montre pas portée : pas de baisse, plus d’incertitude</span>` : ''}${x.pause.f < 1 ? ` <span>· −${fr((1 - x.pause.f) * 100, 1)} % pour ${x.pause.jours} jours sans courir${x.pause.reprise ? `, réduite par ${x.pause.reprise} jours de reprise` : ''}${x.pause.croise ? ' (avec sport croisé)' : ''}</span>` : ''}${x.raison ? ` <span>· ${esc(x.raison)}</span>` : ''}</small></td><td>${fr(x.vdot, 1)}</td><td>±${fr(x.sigma, 1)}</td><td>${poids(x)}</td></tr>`;
    const plan = EP && EP.vdot > 0 ? EP.vdot : null, C = N.confiance, V = N.vitesse, E = N.endurance;
    const CONF = { bonne: 'bonne', moyenne: 'moyenne', faible: 'faible' };
    // l'essentiel d'abord : trois niveaux, une phrase chacun ; les sources et les données reçues sont repliées dessous
    const nR = N.recu.filter((r) => r.ok).length;
    const tri = (l, v, x) => `<li><span><b>${l}</b><small>${x}</small></span><strong>${v}</strong></li>`;
    const trio = N.vdot ? `<ul class="pg-trio">${tri('Aujourd’hui', fr(N.vdot, 1), `<span>Ce que tu peux courir maintenant, entre ${fr(N.bas, 1)} et ${fr(N.haut, 1)}.</span>${C ? ` <span>Confiance ${CONF[C.niveau]}.</span>` : ''}`)}${plan ? tri('Ton plan', fr(plan, 1), `<span>${plan < N.vdot - 0.15 ? 'Un peu en dessous, par prudence : il règle les allures de tes séances.' : 'Il règle les allures de tes séances.'}</span>`) : ''}${N.fond ? tri('De fond', fr(N.fond.vdot, 1), '<span>Prouvé en course, en chrono ou en test, sans les séances.</span>') : ''}</ul>` : '';
    const detail = `<h3 class="pr-h3"><span>Les sources de ton niveau</span></h3>
      ${N.vdot ? `<p class="pr-n"><span>VDOT actuel : <b>${fr(N.vdot, 1)}</b>, entre ${fr(N.bas, 1)} et ${fr(N.haut, 1)}.</span>${C ? ` <span>Confiance : <b>${CONF[C.niveau]}</b>.</span>${C.raisons.map((r) => ` <span>${esc(r[0].toUpperCase() + r.slice(1))}.</span>`).join('')}` : ''}</p>
      ${V && E && Math.abs(V.vdot - E.vdot) >= 1 ? `<p class="pr-n"><span>Endurance : <b>${fr(E.vdot, 1)}</b> (footings, allure marathon, seuil).</span> <span>Vitesse : <b>${fr(V.vdot, 1)}</b> (VMA, répétitions).</span> <span>Ton profil n’est pas pris pour une erreur : chaque allure part du bon niveau.</span></p>` : ''}
      ${N.fond ? `<p class="pr-n"><span>VDOT de fond : <b>${fr(N.fond.vdot, 1)}</b> (${fr(N.fond.bas, 1)}–${fr(N.fond.haut, 1)}).</span> <span>Ton niveau établi : courses, chronos et tests seulement, sans baisse de pause.</span> <span>VDOT actuel : <b>${fr(N.vdot, 1)}</b>, ce que tu peux courir maintenant : toutes les sources, le plan part de lui.</span></p>` : ''}
      ${N.plan ? `<p class="pr-n"><span>Niveau donné au plan : <b>${fr(N.plan.vdot, 1)}</b>${N.plan.vdotE ? ` <span>(endurance ${fr(N.plan.vdotE, 1)})</span>` : ''}.</span>${N.plan.vdot < (V && E ? Math.max(V.vdot, E.vdot) : N.vdot) - 0.15 ? ' <span>Un peu sous ton niveau : quand Tempo est incertain, il préfère des allures un peu lentes à des allures trop vives.</span>' : ''}${plan && Math.abs(plan - N.plan.vdot) >= 1 ? ` <span>Ton plan part de ${fr(plan, 1)} : mets-le à jour (Plan › Mettre à jour mon plan) pour partir de ce niveau.</span>` : ''}</p>` : ''}
      <table class="pr-t sm pr-src-t"><thead><tr><th>Source</th><th>VDOT</th><th>Erreur</th><th>Poids</th></tr></thead><tbody>${ret.map(ligne).join('')}${reste.map(ligne).join('')}</tbody></table>`
      : '<p class="pr-n"><span>Aucune source ne permet encore de calculer ton niveau.</span> <span>Le plan part du chrono saisi au premier lancement, ou d’une estimation prudente.</span></p>'}
      ${N.absentes.length ? `<h3 class="pr-h3"><span>Pas utilisées</span></h3><table class="pr-t sm pr-src-t"><tbody>${N.absentes.map((a) => `<tr class="off"><td><b>${esc(a.label)}</b><br><small><span>${esc(a.raison)}</span></small></td></tr>`).join('')}</tbody></table>` : ''}
      <h3 class="pr-h3"><span>Ce que Tempo a reçu</span></h3>
      <table class="pr-t sm pr-src-t"><tbody>${N.recu.map((r) => `<tr class="${r.ok ? '' : 'off'}"><td><span>${esc(r.label)}</span></td><td><b>${esc(r.valeur)}</b></td></tr>`).join('')}</tbody></table>
      ${N.cardio && Object.keys(N.cardio.ecartees).length ? `<p class="pr-n0" style="margin:8px 20px 0"><span>Cardio écarté ces 6 semaines :</span> ${Object.entries(N.cardio.ecartees).map(([k, n]) => `<span>${esc(({ cadence: 'collé sur la cadence', sauts: 'sauts brusques', trous: 'trous', max: 'au-dessus de la FC max', absent: 'absent', court: 'sortie trop courte', blocs: 'pas de bloc régulier de 5 min', profil: 'allure/cardio hors de ton profil', ceinture: 'sans ceinture cardio' })[k] || k)} : ${n}</span>`).join(' · ')}.</p>` : ''}
      ${more('Comment les sources sont pondérées', `<ol class="pr-how">
        <li><b>Chaque source devient un VDOT</b> : <span>un chrono par les tables de Daniels, une allure de seuil ou de VMA par les allures de Daniels, tes meilleurs efforts de 3 à 20 min par la vitesse critique (Smyth et Muniz-Pumares 2020), le cardio par la relation de Swain (1997), sur des blocs réguliers de 5 min seulement.</span></li>
        <li><b>Erreur d’une source = sa mesure + le temps passé</b> : <span>2 % pour une course marquée course, 3 % pour un test, 4 % pour la vitesse critique, 5 à 6,5 % pour le fractionné, 5 % pour le seuil de la montre, 8 % pour sa VO2max (Molina-Garcia 2022), 10 % pour le cardio.</span> <span>Le niveau évolue ensuite peu quand tu cours normalement, plus pendant une pause.</span> <span>Ces valeurs, sauf celles des montres, sont des règles de terrain de Tempo, vérifiées sur des coureurs simulés.</span></li>
        <li><b>Une pause fait baisser la valeur</b> : <span>tableau de Daniels, selon les jours sans courir depuis la mesure, avec une marge d’incertitude.</span> <span>La baisse s’efface avec la reprise : après autant de jours de reprise que de jours d’arrêt, elle disparaît (règle de terrain de Tempo).</span> <span>Une période sans sortie compte comme un arrêt seulement si la montre a mesuré quelque chose (nuit, autre sport) : sinon tu as peut-être couru sans elle.</span></li>
        <li><b>Dénivelé et calage</b> : <span>une course est ramenée au plat (Daniels : environ 0,34 s par mètre de D+ sur une boucle).</span> <span>Vitesse critique et cardio sont calés sur tes courses passées : l’écart médian les corrige, la dispersion devient leur erreur.</span></li>
        <li><b>Des mesures proches ne comptent pas plusieurs fois</b> : <span>des chronos du même cycle ou de la même sortie partagent la forme du moment ; Tempo en tient compte (moindres carrés généralisés).</span> <span>Le poids affiché est la part réelle de chaque source dans le résultat.</span></li>
        <li><b>Une source loin des autres compte moins</b> : <span>au-delà de deux fois son erreur, son poids baisse (Huber) ; elle reste affichée avec la raison.</span> <span>Une séance de fractionné sous ton niveau compte moins : elle n’était peut-être pas à fond.</span></li>
        <li><b>Vitesse et endurance</b> : <span>le niveau est calculé deux fois, jusqu’au 5 km et dès 3 000 m ; un écart entre les deux est ton profil, pas une erreur.</span></li>
        <li><b>Le cardio est contrôlé avant d’être utilisé</b> : <span>sortie écartée s’il colle à la cadence, saute, manque ou dépasse ta FC max.</span> <span>Il faut au moins 4 sorties propres en 6 semaines.</span></li></ol>
        ${window.TempoSources('Daniels 2014 · Smyth & Muniz-Pumares 2020, Med Sci Sports Exerc 52:2637 · Jones et al. 2019, Physiol Rep 7:e14098 · Molina-Garcia et al. 2022, Sports Med 52:1577 · Swain & Leutholtz 1997, Med Sci Sports Exerc 29:410 · Daniels 2018 (pauses) · Huber 1964, Ann Math Stat 35:73 · Aitken 1935 (moindres carrés généralisés).')}`)}`;
    slot.innerHTML = trio + more(`Sources et données reçues · ${nR} sur ${N.recu.length}`, detail);
  })();

  /* ═════ La page Progrès ═════ */
  (() => {
    const E = D.env.slice(-12), v = [...E.slice(0, -1).map((x) => x.v), ...(E.length ? [D.vdot] : [])], n = $('.pg-n', root);
    n.textContent = vEst() ? `≈ ${Math.round(D.vdot)}` : fr(D.vdot, 1); n.setAttribute('aria-label', 'VDOT ' + fr(D.vdot, 1));
    if (v.length >= 2) {
      const lo = Math.min(...v), hi = Math.max(...v), X = (i) => 3 + i * (118 / (v.length - 1)), Y = (y) => 50 - (hi > lo ? (y - lo) / (hi - lo) : 0.5) * 42;
      $('#pg-chart').innerHTML = `<path d="${v.map((y, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(y).toFixed(1)}`).join('')}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${X(v.length - 1)}" cy="${Y(v[v.length - 1]).toFixed(1)}" r="4.5" fill="var(--acc)"/>`;
    } else $('#pg-chart').remove();
    const dv = v.length >= 2 ? v[v.length - 1] - v[0] : null, h = D.proj && D.proj[1] && D.proj[1].h[0], duree = v.length >= 12 ? 'en un an' : `en ${v.length} mois`;
    $('#pg-phrase').innerHTML = `${dv == null ? '' : `<b>${Math.abs(dv) < 0.5 ? `Stable ${duree}` : `${dv > 0 ? '+' : '−'}${fr(Math.abs(dv), 1)} ${duree}`}.</b> `}${h && h.semi > 0 ? `<span>Tu vaux ${hms(h.semi)} au semi.</span>` : ''}`;
    const L = (VV.analyses || []).slice(0, 3);
    $('#pg-der').innerHTML = L.map((x) => `<button type="button" class="row-l" data-analyse="${x.date}"><span><b>${esc(x.t)}</b><small><span>${x.d}</span>${x.w ? ` · <span>${x.w}</span>` : ''}</small></span><span class="row-v">${x.v}</span></button>`).join('');
    if (!L.length) { $('#pg-der').previousElementSibling.hidden = true; $('#pg-home [data-pg-va="sorties"]').hidden = true; }
  })();
  show();
  window.TempoProgres = { show, tD, page: ouvrir, accueil };
})();
