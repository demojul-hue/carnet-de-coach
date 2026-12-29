/* Progrès · Évolution, Allures et Plus (Projections, Statistiques, Progresser, Labo) avec les données du moteur
   de l'ancienne appli (core/analyse.ts sur le coureur de démonstration, exportées dans progres-data.js).
   La page Forme reste celle de la v2. */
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
  const src = (...k) => `<p class="pr-src mono">${k.map((x) => SRC[x]).join(' · ')}.</p>`;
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
  const SRCREC = '<p class="pr-n pr-in"><span>Les temps saisis à l’onboarding passent en premier.</span> <span>Sinon : meilleurs segments trouvés dans tes séances (Strava, montre).</span> <span>Un temps mesuré bien plus rapide que tes références est écarté : souvent une erreur de GPS.</span></p>';
  const more = (t, body) => `<details class="pr-more"><summary><span>${t}</span><i>+</i></summary><div>${body}</div></details>`;

  /* ═════ Mise en place : la page Forme reste telle quelle ═════ */
  const seg = $('.seg', root), sorties = $('#pg-sorties', root), forme = $$(':scope > :not(header):not(.seg):not(#pg-sorties)', root);
  forme.forEach((n) => n.classList.add('pr-forme'));
  const box = document.createElement('div'); box.className = 'pr'; box.hidden = true; root.appendChild(box);
  // les sorties d'abord (analyses.js, bilan.js), puis le niveau, l'évolution, les allures et le reste
  let page = 'sorties', sub = 'proj', scen = 1;
  seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; page = b.dataset.pg; show(); });
  const ouvrir = (p) => { const b = $(`button[data-pg="${p}"]`, seg); if (b && page !== p) b.click(); };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-pg-va]'); if (b) { ouvrir(b.dataset.pgVa); root.scrollTop = 0; } });
  function show() {
    const f = page === 'forme'; forme.forEach((n) => { n.hidden = !f; }); if (sorties) sorties.hidden = page !== 'sorties'; box.hidden = f || page === 'sorties';
    $('.top .r', root).textContent = { sorties: '12 dernières semaines', forme: '12 dernières semaines', evolution: 'depuis ta première sortie', allures: `issues du VDOT ${vTxt()}`, plus: 'tout le détail' }[page];
    if (box.hidden) { root.scrollTop = 0; return; } box.innerHTML = page === 'evolution' ? evolution() : page === 'allures' ? allures() : plus();
    root.scrollTop = 0;
    $$('.pr-in', box).forEach((el, i) => anim(el, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { d: 600, delay: 60 + i * 60 }));
    $$('.pr-draw', box).forEach((p) => { const L = p.getTotalLength ? p.getTotalLength() : 0; if (!L) return; p.style.strokeDasharray = L; anim(p, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { d: 1400, delay: 300, e: 'cubic-bezier(.45,0,.2,1)' }); });
    $$('.pr-bar', box).forEach((r, i) => anim(r, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { d: 700, delay: 200 + i * 6 }));
  }

  /* ═════ Petits graphiques SVG ═════ */
  function line(series, o) {
    const tx = (v) => String(o.fmt ? o.fmt(v) : v), W = 320, H = o.h || 150, L = Math.max(30, 8 + 7.3 * Math.max(0, ...(o.ticks || []).map((v) => tx(v).length))), R = 10, T = 10, B = 22;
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
  function evolution() {
    if (!D.env.length || !D.years.length) return `<h2 class="hello pr-h pr-in">Ton évolution.</h2><p class="pr-n pr-in">Pas encore assez de sorties pour tracer ton évolution.</p>`;
    const Y = D.years, rec = (ev, y) => D.records.find((r) => r.ev === ev && r.y === y);
    const first = D.env[0], last = D.env[D.env.length - 1], perY = D.slope * 12, in12 = D.proj[1].h[3].v;
    const total = Y.reduce((a, y) => a + y.km, 0), dv = D.km12mPrev ? (D.km12m / D.km12mPrev - 1) * 100 : 0;
    const semi0 = rec('Semi', Y[0].y), semiN = rec('Semi', Y[Y.length - 1].y);
    const yr = D.months.map((m) => m.t), tEnd = last.t + 365 * 864e5;
    const env = line([{ pts: D.env.map((e) => [e.t, e.v]), c: 'ln' }, { pts: [[last.t, D.vdot], [tEnd, in12]], c: 'ln acc', dash: 1 }, { pts: [[tEnd, in12]], c: 'dt', dots: 1 }],
      { label: 'VDOT depuis le premier jour et tendance', ...ech([...D.env.map((e) => e.v), D.vdot, in12], [1, 2, 5, 10]), x1: tEnd, xt: [...yearTicks(yr), [Date.UTC(new Date(tEnd).getUTCFullYear(), 0, 1), String(new Date(tEnd).getUTCFullYear())]].map(([t, l]) => [typeof t === 'number' && t > 1e11 ? t : Date.parse(l + '-01-01'), l]), h: 160 });
    const wk = D.weeks, wkBars = bars(wk.map((w, i) => ({ v: w.km, c: i === wk.length - 1 ? 'cur' : w.km >= D.wkMax12m * 0.98 ? 'acc' : '', t: `Semaine du ${new Date(w.t).toLocaleDateString('fr-FR')} : ${fr(w.km, 1)} km` })), { label: 'Kilomètres par semaine sur deux ans', ...echB(wk.map((w) => w.km)), xt: yearTicks(wk.map((w) => w.t), 1) });
    const mBars = bars(D.months.map((m) => ({ v: m.km, t: `${mois(m.t)} : ${nb(m.km)} km, plus longue ${fr(m.long, 1)} km` })), { label: 'Kilomètres par mois', ...echB(D.months.map((m) => m.km)), xt: yearTicks(yr, 1) });
    const ef = line([{ pts: D.ef.map((e) => [e.t, e.ef]), c: 'ln' }], { label: 'Efficacité aérobie par mois', ...ech(D.ef.map((e) => e.ef)), fmt: (v) => fr(v, 2), xt: yearTicks(yr), h: 120 });
    return `<h2 class="hello pr-h pr-in">Ton évolution.</h2>
      <div class="pr-clair pr-in"><p class="mono">En clair</p><ul>
        ${semi0 && semiN ? `<li>Ton meilleur semi mesuré est passé de <b>${hms(semi0.t)}</b> (${semi0.y}) à <b>${hms(semiN.t)}</b> (${semiN.y}).</li>` : ''}
        <li>Ton niveau (VDOT) est passé de <b>${fr(first.v, 1)}</b> à <b>${vTxt()}</b>. Il vient de tes meilleures sorties : ce n’est pas un chrono.</li>
        <li>Tu as couru <b>${nb(total)} km</b> au total, dont ${nb(D.km12m)} km ces 12 derniers mois.</li>
        <li>Ces 18 derniers mois, ton VDOT a pris ${fr(perY, 1)} points par an. La progression ralentit avec le niveau : le scénario réaliste table sur ${fr(in12, 1)} dans un an, soit un semi plus rapide d’environ <b>${hms(D.proj[1].h[0].semi - D.proj[1].h[3].semi)}</b>. C’est une projection, pas une promesse.</li></ul></div>
      <div class="sec-h pr-in"><span class="mono">VDOT, du premier jour à aujourd’hui</span><span class="mono">— enveloppe · - - scénario réaliste</span></div>
      <div class="pr-card pr-in">${env}</div>
      <div class="pr-kpi pr-in">
        <div><b>+${fr(perY, 1)}</b><small>VDOT par an</small><span class="mono">tendance actuelle</span></div>
        <div><b>${fr(in12, 1)}</b><small>dans 12 mois</small><span class="mono">scénario réaliste · semi ${hms(D.proj[1].h[3].semi)}</span></div>
        <div><b>${nb(D.km12m)}</b><small>km sur 12 mois</small><span class="mono">${dv >= 0 ? '+' : '−'}${fr(Math.abs(dv), 0)} % vs l’année d’avant</span></div></div>
      ${src('daniels')}
      <div class="sec-h pr-in"><span class="mono">Kilomètres par semaine · 2 ans</span><span class="mono">moyenne ${fr(D.km12w, 0)} km</span></div>
      <div class="pr-card pr-in">${wkBars}<p class="pr-leg mono"><i class="k acc"></i>semaines record · <i class="k cur"></i>semaine en cours (${fr(wk[wk.length - 1].km, 0)} km)</p></div>
      <div class="sec-h pr-in"><span class="mono">Kilomètres par mois</span><span class="mono">toucher une colonne</span></div>
      <div class="pr-card pr-in">${mBars}</div>
      <div class="sec-h pr-in"><span class="mono">Année par année</span><span class="mono"></span></div>
      <div class="pr-years pr-in">${Y.slice().reverse().map((y) => `<article><header><b>${y.y}</b><span class="mono">VDOT max ${fr(y.vd, 1)}</span></header>
        <dl><div><dt>Sorties</dt><dd>${y.n}</dd></div><div><dt>km</dt><dd>${nb(y.km)}</dd></div><div><dt>km/sem</dt><dd>${fr(y.km / (y.y === new Date().getFullYear() ? (Date.now() - Date.UTC(new Date().getFullYear(), 0, 1)) / 6048e5 : 52), 1)}</dd></div><div><dt>Heures</dt><dd>${nb(y.h)}</dd></div><div><dt>Plus longue</dt><dd>${fr(y.long, 1)} km</dd></div></dl>
        <dl class="rc">${['5 km', '10 km', 'Semi'].map((ev) => { const r = rec(ev, y.y); return `<div><dt>${ev}</dt><dd>${r ? hms(r.t) : '—'}</dd></div>`; }).join('')}<div><dt>Marathon</dt><dd>—</dd></div></dl></article>`).join('')}</div>
      ${Y.length && Y[0].n < 8 ? `<p class="pr-n pr-in">${Y[0].y} ne compte que ${Y[0].n} sortie${Y[0].n > 1 ? 's' : ''} : ses moyennes sont peu parlantes.</p>` : ''}
      <div class="sec-h pr-in"><span class="mono">Efficacité aérobie</span><span class="mono">vitesse ÷ fréquence cardiaque</span></div>
      <div class="pr-card pr-in">${D.ef.length >= 2 ? ef : '<p class="pr-n0">Pas encore assez de sorties avec cardio : il en faut sur deux mois différents.</p>'}${D.ef.length >= 2 ? `<p class="pr-n0">De ${fr(D.ef[0].ef, 2)} à ${fr(D.ef[D.ef.length - 1].ef, 2)} : à cœur égal, tu cours ${D.ef[D.ef.length - 1].ef > D.ef[0].ef * 1.01 ? 'plus vite' : D.ef[D.ef.length - 1].ef < D.ef[0].ef * 0.99 ? 'moins vite' : 'aussi vite'} qu’au début. Mesuré sur tes footings, à plat.</p>` : ''}</div>
      ${src('daniels', 'vickers')}`;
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
    return `<h2 class="hello pr-h pr-in">Tes allures.</h2>
      <ol class="pr-al pr-in">${AL.map(([n, k, p, u, c]) => `<li class="${c}"><span class="mono">${k}</span><div><b>${n}</b><small>${u}</small></div><strong>${p}<em>/km</em></strong><p class="pr-al-x">${ALX[k]}</p></li>`).join('')}</ol>
      ${EP && EP.goalM ? `<p class="pr-n pr-in">${EP.goalM >= 42000 && EP.goalM <= 42300 ? `L’allure marathon de ton niveau est ${pace(P.M)}/km. Ton plan vise ${hms(EP.target || EP.pred)}, soit <b>${pace((EP.target || EP.pred) / (EP.goalM / 1000))}/km</b> : c’est celle qu’utilisent tes séances.` : `Ton objectif, ${distTxt(EP.goalM)} en ${hms(EP.target || EP.pred)}, demande <b>${pace((EP.target || EP.pred) / (EP.goalM / 1000))}/km</b> : c’est l’allure de course qu’utilisent tes séances.`}</p>` : ''}
      ${src('daniels', 'billat')}
      <div class="sec-h pr-in"><span class="mono">Tes zones cardiaques</span><span class="mono">FC max ${D.hrMax} · repos ${D.hrRest || '—'}</span></div>
      <div class="pr-zbar pr-in">${z.map(([a, b], i) => `<i class="z${i + 1}" style="flex:${b - a + 1}"></i>`).join('')}</div>
      <ol class="pr-zones pr-in">${z.map(([a, b], i) => `<li class="z${i + 1}"><details><summary><span class="zt mono">${ZINFO[i][0]}</span><span class="zn"><b>${ZINFO[i][1]}</b><small class="mono">${a}–${b} bpm · ${pace(zp[i][0])}–${pace(zp[i][1])}/km</small></span><i>+</i></summary>
        <dl><div><dt>Ressenti</dt><dd>${ZINFO[i][2]} sur 10</dd></div><div><dt>Parole</dt><dd>${ZINFO[i][3]}</dd></div>${KV() ? `<div><dt>% de réserve</dt><dd>${pRes(a)}–${pRes(b)} %</dd></div>` : `<div><dt>% FC max</dt><dd>${Math.round(a / D.hrMax * 100)}–${Math.round(b / D.hrMax * 100)} %</dd></div>`}</dl><p>${ZINFO[i][4]}</p></details></li>`).join('')}</ol>
      <div class="pr-kpi pr-in">
        <div><b>${D.zoneBpm[1]}</b><small>bpm · seuil 1</small><span class="mono">VT1, fin du facile</span></div>
        <div><b>${D.zonesTest ? D.zoneBpm[2] : `${D.zoneBpm[2]}–${D.zoneBpm[3]}`}</b><small>bpm · seuil 2</small><span class="mono">VT2, ≈ vitesse critique</span></div>
        <div><b>${fr(vma, 1)}</b><small>km/h · VMA</small><span class="mono">${vmaT ? 'mesurée au test' : 'estimée par le VDOT'}</span></div></div>
      ${window.TempoTestUI ? window.TempoTestUI.bloc() : ''}
      ${D.zonesTest ? '<p class="pr-n pr-in"><span>Zones et seuils <b>mesurés</b> lors de ton test d’effort.</span></p>' : `<p class="pr-n pr-in"><span>${FCSRC[D.hrMaxSrc] || FCSRC['estimée']}</span>${D.hrMaxEcartee && D.hrMaxObs ? ` <span>La FC max vue dans tes sorties (${D.hrMaxObs}) est trop basse pour être ta vraie FC max : sans effort à fond, la montre ne la voit pas.</span>` : ''}${D.hrMaxPred && D.hrMaxSrc !== 'estimée' ? ` <span>La formule d’âge donnerait ${Math.round(D.hrMaxPred)}.</span>` : ''} ${KV() ? `<span>Zones par la méthode de Karvonen : 60, 70, 80 et 90 % de ta FC de réserve (FC max − repos, ${D.hrMax - D.hrRest} bpm).</span> <span>Ces pourcentages sont des repères d’entraîneurs : un test d’effort les placerait plus finement.</span>` : '<span>Sans FC de repos, les seuils sont estimés en % de ta FC max : un test en laboratoire les placerait à ± 5 bpm près.</span>'}</p>`}
      <div class="sec-h pr-in"><span class="mono">Allures en % de ta VMA</span><span class="mono">${fr(vma, 1)} km/h</span></div>
      <div class="pr-vma pr-in">${[60, 65, 70, 75, 80, 85, 90, 95, 100, 105].map((p) => `<div class="${p >= 95 ? 'hi' : p >= 85 ? 'mid' : ''}"><span class="mono">${p} %</span><b>${pace(3600 / (vma * p / 100))}</b></div>`).join('')}</div>
      ${more('Les zones en détail (lactate, % VO2max)', `<table class="pr-t"><thead><tr><th>Zone</th><th>% FC max</th><th>% VO2max</th><th>Lactate</th></tr></thead><tbody>${[['Z1', '60–72', '50–65', '0,8–1,5'], ['Z2', '72–82', '66–80', '1,5–2,5'], ['Z3', '82–87', '81–87', '2,5–4'], ['Z4', '87–92', '88–93', '4–6'], ['Z5', '92–100', '94–100', '6–10']].map((r) => `<tr>${r.map((c, i) => `<td>${c}${i === 1 || i === 2 ? ' %' : i === 3 ? ' mmol/L' : ''}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="pr-n0">Repères moyens de la littérature : chez une personne donnée, les écarts sont réels. Seule une mesure en laboratoire les fixe.</p>`)}
      ${src('daniels', 'karvonen', 'seiler', 'jones', 'billat')}`;
  }

  /* ═════ Plus : Projections, Statistiques, Progresser, Labo ═════ */
  const SUBS = [['proj', 'Projections'], ['stats', 'Statistiques'], ['prog', 'Progresser'], ['labo', 'Labo']];
  function plus() {
    return `<div class="pr-sub pr-in" role="tablist">${SUBS.map(([k, l]) => `<button type="button" role="tab" data-sub="${k}" aria-selected="${sub === k}">${l}</button>`).join('')}</div>` + ({ proj, stats, prog, labo })[sub]();
  }
  function proj() {
    const S = D.proj[scen], h12 = D.proj[1].h[3];
    const now = Date.now(), add = (m) => new Date(now + m * 30.44 * 864e5);
    const pot = { '5 km': D.eq['5000'], '10 km': D.eq['10000'], Semi: D.eq['21097.5'], Marathon: D.eq['42195'] };
    // échelle tirée des vraies projections (et du record s'il existe), graduations au pas « rond » le plus proche
    const echelle = (k, rec) => { const v = D.proj.flatMap((p) => p.h.map((h) => h[k])).filter((x) => x > 0).concat(rec ? [rec] : []); const lo = Math.min(...v), hi = Math.max(...v), pad = Math.max(30, (hi - lo) * 0.15);
      const pas = [30, 60, 120, 300, 600, 900, 1800].find((x) => (hi - lo + 2 * pad) / x <= 4) || 1800, t0 = Math.ceil((lo - pad) / pas) * pas, ticks = []; for (let t = t0; t <= hi + pad; t += pas) ticks.push(t);
      return { y0: lo - pad, y1: hi + pad, ticks }; };
    const recSemi = recDe('Semi'), XT = [[0, 'auj.'], [3, '3 mois'], [6, '6 mois'], [12, '12 mois']];
    const semiC = line(D.proj.map((p, i) => ({ pts: p.h.map((h) => [h.m, h.semi]), c: ['ln g', 'ln', 'ln acc'][i] })), { label: 'Semi projeté selon les trois scénarios', inv: 1, ...echelle('semi', recSemi && recSemi.t), fmt: hms, ref: recSemi ? recSemi.t : undefined, xt: XT, h: 140 });
    const marC = line(D.proj.map((p, i) => ({ pts: p.h.map((h) => [h.m, h.mar]), c: ['ln g', 'ln', 'ln acc'][i] })), { label: 'Marathon projeté selon les trois scénarios', inv: 1, ...echelle('mar'), fmt: hms, xt: XT, h: 140 });
    return `<h2 class="hello pr-h pr-in">Où tu vas.</h2>
      <div class="pr-clair pr-in"><p class="mono">En clair</p><ul>
        <li>Dans 12 mois (scénario réaliste) : <b>${hms(h12.t10)}</b> au 10 km, <b>${hms(h12.semi)}</b> au semi, <b>${hms(h12.mar)}</b> au marathon.</li>
        <li>Prudent : tu ne changes rien. Réaliste : tu appliques les priorités de « Progresser ». Ambitieux : tu appliques tout, sans pépin.</li>
        <li>Ces temps supposent un parcours plat, peu de vent et une température fraîche.</li></ul></div>
      <div class="pr-seg pr-in" role="radiogroup">${D.proj.map((p, i) => `<button type="button" role="radio" data-sc="${i}" aria-checked="${scen === i}"><b>${p.name}</b><small class="mono">+${fr(p.rate * 12, 1)} VDOT/an</small></button>`).join('')}</div>
      <table class="pr-t big pr-in"><thead><tr><th><span class="sr">Date</span></th><th>VDOT</th><th>10 km</th><th>Semi</th><th>Marathon</th></tr></thead><tbody>${S.h.map((h) => `<tr><td>${h.m ? add(h.m).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }) : 'Aujourd’hui'}</td><td>${fr(h.v, 1)}</td><td>${hms(h.t10)}</td><td>${hms(h.semi)}</td><td>${hms(h.mar)}</td></tr>`).join('')}</tbody></table>
      <div class="sec-h pr-in"><span class="mono">Semi projeté</span><span class="mono">${recSemi ? '- - ton record ' + hms(recSemi.t) : ''}</span></div>
      <div class="pr-card pr-in">${semiC}<p class="pr-leg mono"><i class="k g"></i>prudent · <i class="k"></i>réaliste · <i class="k acc"></i>ambitieux</p></div>
      <div class="sec-h pr-in"><span class="mono">Marathon projeté</span><span class="mono">corrigé par ton volume</span></div>
      <div class="pr-card pr-in">${marC}</div>
      <div class="sec-h pr-in"><span class="mono">Tes records et ton potentiel</span><span class="mono">potentiel = niveau actuel</span></div>
      <div class="pr-rec pr-in">${Object.entries(pot).map(([ev, p]) => { const r = recDe(ev); return `<div><span class="mono">${ev}</span><b>${r ? hms(r.t) : '—'}</b><small class="mono">${r ? `${recSrc(r)} · ${r.y}` : 'jamais couru'}</small><em>potentiel ${hms(p)}</em></div>`; }).join('')}</div>
      ${SRCREC}
      ${more('Comment on obtient tes temps', `<ol class="pr-how"><li><b>Ton niveau, VDOT ${vTxt()}</b> : ${origine()}</li><li><b>Même note, autres distances</b> : les tables de Daniels traduisent ce VDOT en temps jusqu’au semi.</li><li><b>Le marathon</b> : Daniels donnerait ${hms(tD(D.vdot, 42195))}. Avec ${fr(D.km12w, 0)} km par semaine, le modèle de Vickers et Vertosick ajoute environ ${hms(D.eq['42195'] - tD(D.vdot, 42195))} : il tient compte de ce que ton volume permet de tenir.</li><li><b>Et dans le futur</b> : la tendance de ton VDOT, freinée (prudent), telle quelle (réaliste) ou accélérée par les priorités de « Progresser » (ambitieux).</li></ol><p class="pr-n0">Pourquoi pas le même chiffre que ta montre : elle part d’une estimation de VO2max par le cardio, Tempo part de tes chronos réels et de ton volume.</p>`)}
      ${src('daniels', 'vickers')}`;
  }
  function stats() {
    const z = D.z12w || [0, 0, 0, 0, 0], easy = z[0] + z[1], last = D.pmc[D.pmc.length - 1];
    const pmc = line([{ pts: D.pmc.map((p) => [p.t, p.ctl]), c: 'ln' }, { pts: D.pmc.map((p) => [p.t, p.atl]), c: 'ln g' }, { pts: D.pmc.map((p) => [p.t, p.tsb]), c: 'ln acc' }], { label: 'Forme de fond, fatigue et fraîcheur sur deux ans', ...ech(D.pmc.flatMap((p) => [p.ctl, p.atl, p.tsb]), [5, 10, 25, 50, 100]), xt: yearTicks(D.pmc.map((p) => p.t)), h: 170 });
    // mois sans fichier détaillé (pas de zones cardio) : colonne vide plutôt qu'une erreur
    const zm = D.months.map((m) => { const t = m.z ? m.z.reduce((a, b) => a + b, 0) : 0; return { ...m, z: t ? m.z.map((v) => v / t) : [0, 0, 0, 0, 0] }; }); const W = 320, H = 120, bw = (W - 30) / zm.length;
    const stack = `<svg class="pr-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Répartition des intensités mois par mois">${zm.map((m, i) => { let y = 8; return m.z.map((v, k) => { const h = v * (H - 28); const r = `<rect x="${(30 + i * bw + bw * .1).toFixed(1)}" y="${y.toFixed(1)}" width="${(bw * .8).toFixed(1)}" height="${h.toFixed(1)}" class="zf${k + 1}"/>`; y += h; return r; }).join(''); }).join('')}<line x1="30" x2="${W}" y1="${8 + 0.8 * (H - 28)}" y2="${8 + 0.8 * (H - 28)}" class="rf"/><text x="26" y="${8 + 0.8 * (H - 28) + 3}" text-anchor="end" class="tl">80 %</text>${yearTicks(zm.map((m) => m.t), 1).map(([i, l]) => `<text x="${30 + (i + .5) * bw}" y="${H - 5}" text-anchor="middle" class="tl">${l}</text>`).join('')}</svg>`;
    /* calendrier 52 semaines */
    const end = Date.now() + 864e5, start = end - 52 * 7 * 864e5 + 864e5, days = {};
    D.runs.forEach(([t, km]) => { if (t >= start - 864e5 && t <= end + 864e5) { const k = Math.floor((t - start) / 864e5); days[k] = (days[k] || 0) + km; } });
    const cal = `<svg class="pr-svg" viewBox="0 0 320 70" role="img" aria-label="Calendrier des sorties sur 52 semaines">${Array.from({ length: 364 }, (_, k) => { const w = Math.floor(k / 7), d = k % 7, km = days[k] || 0; return `<rect x="${14 + w * 5.8}" y="${4 + d * 8}" width="4.8" height="7" rx="1" class="${km >= 20 ? 'c4' : km >= 12 ? 'c3' : km >= 6 ? 'c2' : km > 0 ? 'c1' : 'c0'}"/>`; }).join('')}<text x="10" y="11" text-anchor="end" class="tl">L</text><text x="10" y="59" text-anchor="end" class="tl">D</text></svg>`;
    const n12 = D.runs.filter(([t]) => t > end - 365 * 864e5).length, h12 = D.months.slice(-12).reduce((a, m) => a + m.h, 0);
    return `<h2 class="hello pr-h pr-in">Tes chiffres.</h2>
      <div class="pr-clair pr-in"><p class="mono">En clair</p><ul><li>Sur 12 mois : <b>${nb(D.km12m)} km</b> en ${n12} sorties, soit ${nb(h12)} heures de course.</li><li>Ta plus grosse semaine : <b>${fr(D.wkMax12m, 0)} km</b>.</li><li>Ces 12 dernières semaines : <b>${Math.round(easy * 100)} %</b> de ton temps en facile, ${Math.round(z[2] * 100)} % en modéré, ${Math.round((z[3] + z[4]) * 100)} % en dur.</li></ul></div>
      <div class="sec-h pr-in"><span class="mono">La forme, deux réservoirs</span><span class="mono">aujourd’hui</span></div>
      <div class="pr-eq pr-in"><div><b>${fr(D.ctl, 0)}</b><small>forme de fond</small></div><i>−</i><div><b>${fr(D.atl, 0)}</b><small>fatigue</small></div><i>=</i><div class="acc"><b>${Math.round(D.ctl) - Math.round(D.atl) >= 0 ? '+' : '−'}${Math.abs(Math.round(D.ctl) - Math.round(D.atl))}</b><small>fraîcheur</small></div></div>
      <div class="pr-card pr-in">${pmc}<p class="pr-leg mono"><i class="k"></i>forme de fond (42 j) · <i class="k g"></i>fatigue (7 j) · <i class="k acc"></i>fraîcheur</p></div>
      <div class="pr-kpi pr-in"><div><b>${fr(D.ctlPeak, 0)}</b><small>pic de forme</small><span class="mono">${new Date(D.ctlPeakT).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div><div><b>${fr(D.acwr, 2)}</b><small>charge 7 j / 28 j</small><span class="mono">${D.acwr < 0.8 ? 'charge en baisse' : D.acwr <= 1.3 ? 'zone habituelle' : D.acwr <= 1.5 ? 'en hausse' : 'hausse brusque'}</span></div><div><b>${fr(D.monotony, 1)}</b><small>monotonie</small><span class="mono">${D.monotony < 1.5 ? 'variée' : D.monotony < 2 ? 'peu variée' : 'trop uniforme'} · contrainte ${nb(D.strain || 0)}</span></div></div>
      ${src('pmc', 'gabbett', 'foster')}
      <div class="sec-h pr-in"><span class="mono">Intensités · 12 semaines</span><span class="mono">${Math.round(easy * 100)} % sous le seuil 1</span></div>
      <div class="pr-zbar tall pr-in">${z.map((v, i) => `<i class="z${i + 1}" style="flex:${v}"><b>${Math.round(v * 100)}</b></i>`).join('')}</div>
      <p class="pr-leg mono pr-in">${z.map((v, i) => `Z${i + 1} ${Math.round(v * 100)} %`).join(' · ')}</p>
      <div class="sec-h pr-in"><span class="mono">Intensités, mois par mois</span><span class="mono">- - repère 80 % facile</span></div>
      <div class="pr-card pr-in">${stack}</div>${src('seiler')}
      <div class="sec-h pr-in"><span class="mono">Calendrier · 52 semaines</span><span class="mono">plus c’est foncé, plus c’est long</span></div>
      <div class="pr-card pr-in">${cal}</div>
      <div class="sec-h pr-in"><span class="mono">Meilleurs temps</span><span class="mono">par année</span></div>
      <div class="pr-best pr-in">${['5 km', '10 km', 'Semi'].map((ev) => { const rs = D.records.filter((r) => r.ev === ev).sort((a, b) => b.y - a.y); if (!rs.length) return `<article><span class="mono">${ev}</span><b>—</b><small class="mono">jamais couru</small></article>`; return `<article><span class="mono">${ev}</span><b>${hms(rs[0].t)}</b><small class="mono">${pace(rs[0].t / rs[0].L * 1000)}/km · ${rs[0].y} · ${recSrc(rs[0])}</small><ol>${rs.slice(1).map((r) => `<li><span>${r.y}</span><span>${hms(r.t)}</span>${r.decl ? '<em class="mono">ta référence</em>' : ''}</li>`).join('')}</ol></article>`; }).join('')}</div>
      ${SRCREC}`;
  }
  function prog() {
    const P = D.paces, PR = [
      MARA ? ['Développer l’endurance spécifique marathon', `Ta plus longue sortie sur 8 semaines : ${fr(D.long8w, 1)} km.`, ['Dans les 10 à 12 semaines avant le marathon : une sortie longue de 28 à 35 km chaque semaine ou toutes les deux semaines.', `Y placer des blocs à allure marathon en fin de sortie : 2 × 20 min, puis 3 × 5 km.`, 'Tester ton ravitaillement de course pendant ces sorties.'], 'daniels']
        : ['Développer l’endurance', `Ta plus longue sortie sur 8 semaines : ${fr(D.long8w, 1)} km.`, ['Une sortie longue chaque semaine, à allure facile, allongée de 1 à 2 km par semaine (10 % au plus).', 'Le volume facile construit la base qui fait tenir les séances dures.'], 'daniels'],
      ['Ajouter de la musculation et de la pliométrie', '', ['2 séances de 30 à 40 min par semaine : squat, soulevé de terre roumain, fentes, mollets, en charges lourdes (3 à 6 répétitions).', 'Pliométrie légère : sauts, bondissements, 5 à 10 min après l’échauffement.', 'Les placer les jours durs pour garder les jours faciles faciles. L’onglet Muscu les prépare.'], 'blagrove'],
      ['Bien affûter le jour J', 'Un gain gratuit le jour de la course.', ['Affûtage d’environ 2 semaines : volume −41 à −60 %, intensité et nombre de séances maintenus.', 'Chaussures à plaque carbone en course : environ 4 % d’énergie en moins chez des coureurs entraînés. Moins documenté à allure lente, et pas indispensable.'], 'bosquet'],
      D.z12w && ['Garder la répartition des intensités', (window.TempoVrai?.polar ? `<span>${Math.round(window.TempoVrai.polar.q4.p1 * 100)} % de ton temps sous le premier seuil ces 4 semaines.</span> <span>${window.TempoVrai.polar.lecture.txt}</span>` : '') /* même calcul que la page Sorties (core/polarise.ts) : les deux pages ne se contredisent plus */, ['Ne pas laisser les footings glisser vers la Z3 quand la forme revient.', `Footing : cœur sous ${D.zoneBpm[1]} bpm, soit ${pace(P.E[0])} à ${pace(P.E[1])}/km.`], 'seiler']];
    PR.splice(0, PR.length, ...PR.filter(Boolean));
    const SEM = [['Lundi', 'Repos ou footing 30–40 min + musculation', 'Z1'], ['Mardi', `Seuil : 5–6 × 6 min à ${pace(P.T)}/km, récup. 1 min`, 'Z4'], ['Mercredi', `Footing 50–70 min sous ${D.zoneBpm[1]} bpm + lignes droites`, 'Z1–Z2'], ['Jeudi', `10 × 1 000 m à ${pace(P.T)} ou 5 × 1 000 m à ${pace(P.I)}/km`, 'Z4–Z5'], ['Vendredi', 'Footing 40–60 min + musculation', 'Z1–Z2'], ['Samedi', 'Footing 45–60 min', 'Z2'], (MARA ? ['Dimanche', 'Sortie longue 1 h 45 à 2 h 30, blocs à allure marathon en préparation', 'Z2 (+Z3)'] : ['Dimanche', 'Sortie longue 1 h 15 à 2 h, allure facile', 'Z2'])];
    return `<h2 class="hello pr-h pr-in">Pour progresser.</h2>
      <ol class="pr-prio">${PR.map(([t, s, l, k], i) => `<li class="pr-in"><span class="n">${i + 1}</span><div><b>${t}</b>${s ? `<p class="s">${s}</p>` : ''}<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>${src(k, ...(i === 2 ? ['hoogkamer'] : i === 1 ? ['barnes'] : []))}</div></li>`).join('')}</ol>
      <div class="sec-h pr-in"><span class="mono">Une semaine type</span><span class="mono">hors plan</span></div>
      <ol class="pr-sem pr-in">${SEM.map(([d, s, z]) => `<li><b>${d}</b><span>${s}</span><em class="mono">${z}</em></li>`).join('')}</ol>
      ${EP ? '<p class="pr-n pr-in">Ton plan (onglet Plan) applique déjà ces priorités, semaine par semaine, jusqu’à ton objectif.</p>' : ''}`;
  }
  function labo() {
    const L = D.lab, dN = L.decNow, spikes12 = L.spikeCats ? L.spikeCats.filter((c) => c.h).reduce((a, c) => a + c.n, 0) : null;
    const dec = line([{ pts: L.dec.map((d) => [d.t, d.d * 100]), c: 'dt', dots: 1 }], { label: 'Découplage des sorties longues sur 18 mois', ...ech([...L.dec.map((d) => d.d * 100), 0, 5], [1, 2, 5, 10]), fmt: (v) => v + ' %', ref: 5, xt: yearTicks(L.dec.map((d) => d.t)), h: 130 });
    const DUR = [['60', '1 min'], ['180', '3 min'], ['300', '5 min'], ['600', '10 min'], ['1200', '20 min'], ['1800', '30 min'], ['3600', '1 h'], ['5400', '1 h 30'], ['7200', '2 h']];
    const pk = (v) => v ? pace(1000 / v) : '—';
    return `<h2 class="hello pr-h pr-in">Le labo.</h2>
      <div class="pr-clair pr-in"><p class="mono">En clair</p><ul>${L.longest30 ? `<li>Ta prochaine sortie ne devrait pas dépasser <b>${fr(L.nextMax, 1)} km</b> : c’est la règle anti-blessure la mieux démontrée à ce jour.</li>` : ''}${dN != null ? `<li>${dN < 0.05 ? 'Tu tiens bien la fin de tes sorties longues : ton endurance est solide.' : 'Ton cœur dérive en fin de sortie longue : l’endurance de fond est à construire.'}</li>` : ''}</ul></div>
      <div class="pr-lab pr-in">
        <article><span class="mono">Prochaine sortie, au plus</span><b>${L.longest30 ? fr(L.nextMax, 1) : '—'}<small> km</small></b><p>${L.longest30 ? `Plus longue des 30 derniers jours : ${fr(L.longest30, 1)} km, + 10 %.` : 'Aucune sortie ces 30 derniers jours.'}${spikes12 === 0 ? ' Aucun pic de séance en 12 mois.' : spikes12 ? ` ${spikes12} pic${spikes12 > 1 ? 's' : ''} de séance en 12 mois.` : ''}</p></article>
        <article><span class="mono">Durabilité · découplage</span><b>${dN != null ? fr(dN * 100, 1) : '—'}<small> %</small></b><p>${dN == null ? 'Pas encore assez de sorties longues régulières pour le mesurer.' : dN < 0.05 ? 'Base aérobie solide (sous 5 %).' : 'Au-dessus de 5 % : la base aérobie peut progresser.'}${L.decPrev != null ? ` Il y a un an : ${fr(L.decPrev * 100, 1)} %.` : ''}</p></article>
        <article><span class="mono">Exposant de fatigue</span><b>${L.exp != null ? fr(L.exp, 2) : '—'}</b><p>${L.exp == null ? 'Il faut des meilleurs temps sur au moins 3 distances.' : (L.exp < 1.06 ? 'Profil endurant : tu perds peu de vitesse quand la distance double' : 'Profil plutôt rapide : tu perds de la vitesse quand la distance double') + ` (moyenne de Riegel : 1,06). Calculé sur ${(L.expPts || []).length} distances.`}</p></article>
        <article><span class="mono">Pénalité estivale</span><b>${L.heat != null ? (L.heat >= 0 ? '+' : '−') + fr(Math.abs(L.heat) * 100, 1) : '—'}<small> %</small></b><p>${L.heat != null ? `Ton efficacité de juin à août contre décembre à février : ≈ ${Math.round(D.eq['21097.5'] * Math.abs(L.heat))} s sur un semi.` : 'Il faut des sorties en été et en hiver pour la mesurer.'}</p></article>
      </div>${src('frandsen', 'friel', 'riegel', 'ely')}
      <div class="sec-h pr-in"><span class="mono">Pics de séance · 12 mois</span><span class="mono">vs plus longue des 30 j</span></div>
      <table class="pr-t pr-in"><thead><tr><th>Écart</th><th>Sorties</th><th>Risque</th></tr></thead><tbody>${L.spikeCats.map((c) => `<tr><td>${c.l}</td><td>${c.n}</td><td>${c.h ? '× ' + fr(c.h, 1) : 'référence'}</td></tr>`).join('')}</tbody></table>
      <p class="pr-n pr-in">Risque relatif de blessure publié pour chaque catégorie, comparé aux sorties qui restent sous + 10 %.</p>
      <div class="sec-h pr-in"><span class="mono">Découplage des sorties longues</span><span class="mono">- - 5 % : limite</span></div>
      <div class="pr-card pr-in">${dec}<p class="pr-n0">Combien ton cœur dérive à allure égale entre la première et la seconde moitié. Sous 5 %, l’endurance tient (règle de terrain).</p></div>
      <div class="sec-h pr-in"><span class="mono">Courbe vitesse-durée</span><span class="mono">meilleure allure tenue</span></div>
      <table class="pr-t pr-in"><thead><tr><th>Durée</th><th>120 derniers jours</th><th>Il y a 1 an</th></tr></thead><tbody>${DUR.map(([k, l]) => { const a = L.mmsNow[k], b = L.mmsPrev[k]; return `<tr><td>${l}</td><td><b>${pk(a)}</b></td><td>${pk(b)}${a && b ? (a > b ? ' <em class="up">▲</em>' : ' <em>▼</em>') : ''}</td></tr>`; }).join('')}</tbody></table>
      <p class="pr-n pr-in">Au-delà d’une heure, ce sont tes sorties longues à allure facile, pas des efforts à fond : la courbe y descend logiquement.</p>
      ${more('Ce que les autres applis montrent', `<table class="pr-t sm"><thead><tr><th>Analyse</th><th>Garmin</th><th>COROS</th><th>Tempo</th></tr></thead><tbody>${[['VO2max et prédiction de course', 1, 1], ['Charge 42 j / 7 j', 0, 1], ['Seuils et zones', 0, 1], ['Découplage (durabilité)', 0, 0], ['Pic de séance vs 30 j', 0, 0], ['Exposant de fatigue personnel', 0, 0], ['Pénalité saisonnière chiffrée', 0, 0], ['Chaque calcul relié à son étude', 0, 0]].map(([l, g, c]) => `<tr><td>${l}</td><td>${g ? '●' : ''}</td><td>${c ? '●' : ''}</td><td>●</td></tr>`).join('')}</tbody></table><p class="pr-n0">D’après les fonctions publiques de chaque appli, sans abonnement payant.</p>`)}`;
  }

  box.addEventListener('click', (e) => {
    const s = e.target.closest('[data-sub]'); if (s) { sub = s.dataset.sub; show(); return; }
    const c = e.target.closest('[data-sc]'); if (c) { scen = +c.dataset.sc; const y = root.scrollTop; show(); root.scrollTop = y; }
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
    const trio = N.vdot ? `<ul class="pg-trio pr-in">${tri('Aujourd’hui', fr(N.vdot, 1), `<span>Ce que tu peux courir maintenant, entre ${fr(N.bas, 1)} et ${fr(N.haut, 1)}.</span>${C ? ` <span>Confiance ${CONF[C.niveau]}.</span>` : ''}`)}${plan ? tri('Ton plan', fr(plan, 1), `<span>${plan < N.vdot - 0.15 ? 'Un peu en dessous, par prudence : il règle les allures de tes séances.' : 'Il règle les allures de tes séances.'}</span>`) : ''}${N.fond ? tri('De fond', fr(N.fond.vdot, 1), '<span>Prouvé en course, en chrono ou en test, sans les séances.</span>') : ''}</ul>` : '';
    const detail = `<div class="sec-h pr-in"><span class="mono">Les sources de ton niveau</span><span class="mono">${N.vdot ? `VDOT ${fr(N.vdot, 1)} · ${fr(N.bas, 1)}–${fr(N.haut, 1)}` : 'aucune source'}</span></div>
      ${N.vdot ? `<p class="pr-n pr-in"><span>VDOT actuel : <b>${fr(N.vdot, 1)}</b>, entre ${fr(N.bas, 1)} et ${fr(N.haut, 1)}.</span>${C ? ` <span>Confiance : <b>${CONF[C.niveau]}</b>.</span>${C.raisons.map((r) => ` <span>${esc(r[0].toUpperCase() + r.slice(1))}.</span>`).join('')}` : ''}</p>
      ${V && E && Math.abs(V.vdot - E.vdot) >= 1 ? `<p class="pr-n pr-in"><span>Endurance : <b>${fr(E.vdot, 1)}</b> (footings, allure marathon, seuil).</span> <span>Vitesse : <b>${fr(V.vdot, 1)}</b> (VMA, répétitions).</span> <span>Ton profil n’est pas pris pour une erreur : chaque allure part du bon niveau.</span></p>` : ''}
      ${N.fond ? `<p class="pr-n pr-in"><span>VDOT de fond : <b>${fr(N.fond.vdot, 1)}</b> (${fr(N.fond.bas, 1)}–${fr(N.fond.haut, 1)}).</span> <span>Ton niveau établi : courses, chronos et tests seulement, sans baisse de pause.</span> <span>VDOT actuel : <b>${fr(N.vdot, 1)}</b>, ce que tu peux courir maintenant : toutes les sources, le plan part de lui.</span></p>` : ''}
      ${N.plan ? `<p class="pr-n pr-in"><span>Niveau donné au plan : <b>${fr(N.plan.vdot, 1)}</b>${N.plan.vdotE ? ` <span>(endurance ${fr(N.plan.vdotE, 1)})</span>` : ''}.</span>${N.plan.vdot < (V && E ? Math.max(V.vdot, E.vdot) : N.vdot) - 0.15 ? ' <span>Un peu sous ton niveau : quand Tempo est incertain, il préfère des allures un peu lentes à des allures trop vives.</span>' : ''}${plan && Math.abs(plan - N.plan.vdot) >= 1 ? ` <span>Ton plan part de ${fr(plan, 1)} : mets-le à jour (Plan › Mettre à jour mon plan) pour partir de ce niveau.</span>` : ''}</p>` : ''}
      <table class="pr-t sm pr-in pr-src-t"><thead><tr><th>Source</th><th>VDOT</th><th>Erreur</th><th>Poids</th></tr></thead><tbody>${ret.map(ligne).join('')}${reste.map(ligne).join('')}</tbody></table>`
      : '<p class="pr-n pr-in"><span>Aucune source ne permet encore de calculer ton niveau.</span> <span>Le plan part du chrono saisi au premier lancement, ou d’une estimation prudente.</span></p>'}
      ${N.absentes.length ? `<div class="sec-h pr-in"><span class="mono">Pas utilisées</span><span class="mono">pourquoi</span></div><table class="pr-t sm pr-in pr-src-t"><tbody>${N.absentes.map((a) => `<tr class="off"><td><b>${esc(a.label)}</b><br><small><span>${esc(a.raison)}</span></small></td></tr>`).join('')}</tbody></table>` : ''}
      <div class="sec-h pr-in"><span class="mono">Ce que Tempo a reçu</span><span class="mono">montre et Strava</span></div>
      <table class="pr-t sm pr-in pr-src-t"><tbody>${N.recu.map((r) => `<tr class="${r.ok ? '' : 'off'}"><td><span>${esc(r.label)}</span></td><td><b>${esc(r.valeur)}</b></td></tr>`).join('')}</tbody></table>
      ${N.cardio && Object.keys(N.cardio.ecartees).length ? `<p class="pr-n0 pr-in" style="margin:8px 20px 0"><span>Cardio écarté ces 6 semaines :</span> ${Object.entries(N.cardio.ecartees).map(([k, n]) => `<span>${esc(({ cadence: 'collé sur la cadence', sauts: 'sauts brusques', trous: 'trous', max: 'au-dessus de la FC max', absent: 'absent', court: 'sortie trop courte', blocs: 'pas de bloc régulier de 5 min', profil: 'allure/cardio hors de ton profil', ceinture: 'sans ceinture cardio' })[k] || k)} : ${n}</span>`).join(' · ')}.</p>` : ''}
      ${more('Comment les sources sont pondérées', `<ol class="pr-how">
        <li><b>Chaque source devient un VDOT</b> : <span>un chrono par les tables de Daniels, une allure de seuil ou de VMA par les allures de Daniels, tes meilleurs efforts de 3 à 20 min par la vitesse critique (Smyth et Muniz-Pumares 2020), le cardio par la relation de Swain (1997), sur des blocs réguliers de 5 min seulement.</span></li>
        <li><b>Erreur d’une source = sa mesure + le temps passé</b> : <span>2 % pour une course marquée course, 3 % pour un test, 4 % pour la vitesse critique, 5 à 6,5 % pour le fractionné, 5 % pour le seuil de la montre, 8 % pour sa VO2max (Molina-Garcia 2022), 10 % pour le cardio.</span> <span>Le niveau évolue ensuite peu quand tu cours normalement, plus pendant une pause.</span> <span>Ces valeurs, sauf celles des montres, sont des règles de terrain de Tempo, vérifiées sur des coureurs simulés.</span></li>
        <li><b>Une pause fait baisser la valeur</b> : <span>tableau de Daniels, selon les jours sans courir depuis la mesure, avec une marge d’incertitude.</span> <span>La baisse s’efface avec la reprise : après autant de jours de reprise que de jours d’arrêt, elle disparaît (règle de terrain de Tempo).</span> <span>Une période sans sortie compte comme un arrêt seulement si la montre a mesuré quelque chose (nuit, autre sport) : sinon tu as peut-être couru sans elle.</span></li>
        <li><b>Dénivelé et calage</b> : <span>une course est ramenée au plat (Daniels : environ 0,34 s par mètre de D+ sur une boucle).</span> <span>Vitesse critique et cardio sont calés sur tes courses passées : l’écart médian les corrige, la dispersion devient leur erreur.</span></li>
        <li><b>Des mesures proches ne comptent pas plusieurs fois</b> : <span>des chronos du même cycle ou de la même sortie partagent la forme du moment ; Tempo en tient compte (moindres carrés généralisés).</span> <span>Le poids affiché est la part réelle de chaque source dans le résultat.</span></li>
        <li><b>Une source loin des autres compte moins</b> : <span>au-delà de deux fois son erreur, son poids baisse (Huber) ; elle reste affichée avec la raison.</span> <span>Une séance de fractionné sous ton niveau compte moins : elle n’était peut-être pas à fond.</span></li>
        <li><b>Vitesse et endurance</b> : <span>le niveau est calculé deux fois, jusqu’au 5 km et dès 3 000 m ; un écart entre les deux est ton profil, pas une erreur.</span></li>
        <li><b>Le cardio est contrôlé avant d’être utilisé</b> : <span>sortie écartée s’il colle à la cadence, saute, manque ou dépasse ta FC max.</span> <span>Il faut au moins 4 sorties propres en 6 semaines.</span></li></ol>
        <p class="pr-src mono" style="margin:8px 0 0">Daniels 2014 · Smyth & Muniz-Pumares 2020, Med Sci Sports Exerc 52:2637 · Jones et al. 2019, Physiol Rep 7:e14098 · Molina-Garcia et al. 2022, Sports Med 52:1577 · Swain & Leutholtz 1997, Med Sci Sports Exerc 29:410 · Daniels 2018 (pauses) · Huber 1964, Ann Math Stat 35:73 · Aitken 1935 (moindres carrés généralisés).</p>`)}`;
    slot.innerHTML = trio + more(`Sources et données reçues · ${nR} sur ${N.recu.length}`, detail);
  })();

  /* ═════ Forme : volume des 16 dernières semaines (remplace la vue 3D, illisible) ═════ */
  (() => {
    const slot = $('#gl-progres'); if (!slot) return;
    const head = slot.previousElementSibling; if (head) head.innerHTML = '<span class="mono">Volume · 16 semaines</span><span class="mono">touche une colonne</span>';
    slot.hidden = true; slot.style.display = 'none';
    const td = new Date(), lun = Date.UTC(td.getFullYear(), td.getMonth(), td.getDate() - (td.getDay() + 6) % 7), mon0 = lun - 15 * 7 * 864e5, today = Date.now();
    const W = Array.from({ length: 16 }, (_, k) => ({ t: mon0 + k * 7 * 864e5, km: 0, hard: 0, n: 0, long: 0 }));
    D.runs.forEach(([t, km, h]) => { const k = Math.floor((t - mon0) / (7 * 864e5)); if (k >= 0 && k < 16 && t <= today) { const w = W[k]; w.km += km; w.hard += km * (h || 0); w.n++; w.long = Math.max(w.long, km); } });
    const full = W.slice(0, 15), avg = full.reduce((a, w) => a + w.km, 0) / full.length, mx = Math.max(80, ...W.map((w) => w.km));
    const H = 150, B = 22, T = 14, L = 4, bw = (320 - L) / 16, y = (v) => T + (1 - v / mx) * (H - T - B);
    const dfmt = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    const el = document.createElement('div'); el.className = 'pr-vol reveal';
    el.innerHTML = `<svg class="pr-svg" viewBox="0 0 320 ${H}" role="img" aria-label="Kilomètres par semaine sur 16 semaines">
      ${W.map((w, k) => { const x = L + k * bw + bw * 0.14, wd = bw * 0.72, e = w.km - w.hard; return `<g class="pv-b${k === 15 ? ' cur' : ''}" data-k="${k}"><rect x="${x - bw * 0.14}" y="0" width="${bw}" height="${H - B}" fill="transparent"/><rect class="ez" x="${x.toFixed(1)}" y="${(y(w.km) + w.hard / mx * (H - T - B)).toFixed(1)}" width="${wd.toFixed(1)}" height="${(e / mx * (H - T - B)).toFixed(1)}" rx="2"/><rect class="hd" x="${x.toFixed(1)}" y="${y(w.km).toFixed(1)}" width="${wd.toFixed(1)}" height="${(w.hard / mx * (H - T - B)).toFixed(1)}" rx="2"/>${(k % 4 === 0 && k < 12) || k === 15 ? `<text x="${k === 15 ? 320 : x + wd / 2}" y="${H - 6}" text-anchor="${k === 15 ? 'end' : k ? 'middle' : 'start'}" class="tl">${k === 15 ? 'cette sem.' : dfmt(w.t)}</text>` : ''}</g>`; }).join('')}
      <line x1="${L}" x2="320" y1="${y(avg)}" y2="${y(avg)}" class="rf"/></svg>
      <p class="pr-leg mono"><i class="k"></i>facile · <i class="k acc"></i>allure soutenue (Z3 à Z5) · - - moyenne ${Math.round(avg)} km · dernière colonne en cours</p>
      <p class="pv-d" aria-live="polite"></p>`;
    slot.after(el); el.classList.add('pr-forme'); forme.push(el);
    const detail = (k) => { const w = W[k]; $$('.pv-b', el).forEach((g) => g.classList.toggle('sel', +g.dataset.k === k)); $('.pv-d', el).innerHTML = `<b>Semaine du ${dfmt(w.t)}</b> · ${fr(w.km, 0)} km en ${w.n} sortie${w.n > 1 ? 's' : ''}, dont ${fr(w.hard, 0)} km à allure soutenue · plus longue ${fr(w.long, 0)} km${k === 15 ? ' · semaine en cours' : ''}`; };
    el.addEventListener('click', (e) => { const g = e.target.closest('.pv-b'); if (g) detail(+g.dataset.k); });
    detail(14);
    let was = false;
    new MutationObserver(() => { const on = root.classList.contains('active'); if (on && !was) $$('.pv-b rect.ez, .pv-b rect.hd', el).forEach((r, i) => anim(r, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { d: 700, delay: 300 + Math.floor(i / 2) * 35 })); was = on; }).observe(root, { attributes: true, attributeFilter: ['class'] });
  })();
  show();
  window.TempoProgres = { show, tD, page: ouvrir };
  // version en modules (modules.js) : une page en HTML, le sous-onglet de « Plus », et ce que les tuiles affichent
  window.TempoProgres.simple = { html: (k) => ({ evolution, allures, proj, stats, prog, labo })[k](), sous: (k) => { sub = k; if (page === 'plus') show(); }, recDe, vdot: vTxt, seuil: () => { const t = EP && EP.paces && !EP.nolio ? EP.paces.T : D.paces && D.paces.T; return t ? pace(t) : ''; } };
})();
