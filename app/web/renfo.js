/* Muscu : la prochaine séance de renfo du plan, et rien d'autre (audit de design, 26 déc. 2026). La séance en images, le
   matériel et le catalogue (exercices, zones fragiles, règles) s'ouvrent au toucher. Moteur et personnages animés :
   core/strength.ts, compilé dans renfo-core.js. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = $('#s-muscu'), R = window.TempoRenfoCore; if (!root || !R) return;
  const spd = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
  const anim = (el, k, o) => el && el.animate && el.animate(k, { duration: (o.d || 600) * spd(), delay: (o.delay || 0) * spd(), easing: o.e || 'cubic-bezier(.16,1,.3,1)', fill: 'both' });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  let eq = store.get('tempo-renfo-eq', 1), cat = 'tout', zone = null;
  const SRC = {
    blagrove2018: 'Blagrove, Howatson & Hayes 2018, Sports Med 48:1117-1149', ronnestad2014: 'Rønnestad & Mujika 2014, Scand J Med Sci Sports 24:603-612',
    balsalobre2016: 'Balsalobre-Fernández et al. 2016, J Strength Cond Res 30:2361-2368', beattie2014: 'Beattie et al. 2014, Sports Med 44:845-865',
    lauersen2014: 'Lauersen, Bertelsen & Andersen 2014, Br J Sports Med 48:871-877'
  };
  const src = (ids) => window.TempoSources(`${[...new Set(ids)].map((k) => SRC[k]).join(' · ')}.`);
  const CATS = [['tout', 'Tout'], ['force', 'Force'], ['pliométrie', 'Pliométrie'], ['gainage', 'Gainage'], ['prévention', 'Prévention'], ['mobilité', 'Mobilité']];
  const CAT_T = { force: 'Force', 'pliométrie': 'Pliométrie', gainage: 'Gainage', 'prévention': 'Prévention', 'mobilité': 'Mobilité' };
  const EQS = [[0, 'Sans matériel'], [1, 'Haltères'], [2, 'Salle']];
  const EQ_L = ['sans matériel', 'haltères ou kettlebell', 'salle (barre, banc, box)'];
  const ZONES = [['achille', 'Tendon d’Achille'], ['mollet', 'Mollet'], ['tibia', 'Tibias'], ['pied', 'Voûte plantaire'], ['cheville', 'Cheville'], ['genou', 'Genou'], ['itb', 'Bandelette (côté du genou)'], ['ischio', 'Arrière de la cuisse'], ['hanche', 'Hanche, aine'], ['dos', 'Bas du dos']];
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const fig = (e, size, on = !reduce) => R.figureSvg(e, size, on);
  // où chaque exercice apparaît dans les séances, avec sa dose
  const DOSES = {}; R.SESSION_KEYS.forEach((k) => [0, 1, 2].forEach((q) => R.buildSession(k, q, 2).items.forEach((it) => { (DOSES[it.ex.id] = DOSES[it.ex.id] || new Map()).set(R.buildSession(k, q, 2).title, it.dose); })));
  const PROTECT = {}; Object.entries(R.FOCUS).forEach(([z, ids]) => ids.forEach((id) => (PROTECT[id] = PROTECT[id] || []).push(z)));
  const zoneL = (z) => ZONES.find(([k]) => k === z)[1];

  /* ═════ Les séances du plan ═════ */
  const seances = (w) => {
    const T = window.TempoPlan; if (!T || !T.W[w]) return [];
    return T.W[w].days.map((d, i) => { const k = T.renfoKey(w, i); if (!k) return null; const o = T.renfoOpts ? T.renfoOpts(w, eq) : { level: eq === 2 ? 2 : 1, opts: {} };
      return { w, i, day: JOURS[i], course: d.f !== 'r', s: R.buildSession(k, eq, o.level, [], o.opts), done: w === T.NOW && (['ok', 'mid', 'rok'].includes(d.st) || i < T.TODAY) }; }).filter(Boolean);
  };
  const box = $('#mu');
  const page = (titre, corps) => {
    const o = document.createElement('div'); o.className = 'mu-ov rf-ov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', titre);
    o.innerHTML = `<div class="lv-top"><button type="button" class="back-b" data-x aria-label="Retour">←</button><span class="wordmark">${titre}</span></div>${corps}`;
    $('.viewport').appendChild(o); anim(o, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { d: 450 });
    o.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) anim(o, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(30px)' }], { d: 300 }).onfinish = () => o.remove(); });
    $('[data-x]', o).focus({ preventScroll: true }); return o;
  };
  const rangee = (a, titre, val) => `<button type="button" class="row-l row-1" data-rf="${a}"><b>${titre}</b><span class="row-v">${val ? `<span class="grey">${val}</span> ` : ''}<span class="arr" aria-hidden="true">›</span></span></button>`;
  let vues = [], cour = null;
  let render = function () {
    const T = window.TempoPlan, W = seances(T ? T.NOW : 0), suite = W.filter((x) => !x.done);
    vues = suite.length ? suite : T ? seances(T.NOW + 1) : [];
    cour = vues[0] || null; const x = cour, auj = T ? T.TODAY : -1;
    const quand = x ? `${x.w > T.NOW ? `${x.day} prochain` : x.i === auj ? 'Aujourd’hui' : x.i === auj + 1 ? 'Demain' : x.day}${x.course ? ', après ta course' : ''}` : '';
    box.innerHTML = x ? `<p class="rf-q">${quand}</p><h1 class="rf-t">${x.s.title}</h1>
        <p class="rf-d"><span>${x.s.minutes} min</span> · <span>${EQS[eq][1].toLowerCase()}</span></p>
        <ol class="rf-l">${x.s.items.map((it) => `<li><button type="button" data-ex="${it.ex.id}"><b>${it.ex.name}</b><span>${it.dose}</span></button></li>`).join('')}</ol>
        <button type="button" class="pill rf-go" data-rf="seance">Ouvrir la séance</button>
        ${vues.slice(1).map((y, k) => rangee('autre' + (k + 1), y.day, y.s.title)).join('')}`
      : `<h1 class="rf-t">Pas de renfo cette semaine</h1><p class="rf-n">${T && T.renfoOn && !T.renfoOn() ? '<span>Renfo retiré de ton plan.</span> <span>Tu peux le remettre dans les réglages de Plan.</span>' : T ? 'Semaine de course ou de récupération : garde ta fraîcheur.' : 'Les séances arrivent avec ton plan. En attendant, tous les exercices sont là.'}</p>`;
    box.innerHTML += rangee('materiel', 'Matériel', EQS[eq][1]) + rangee('tous', 'Tous les exercices', '');
  };
  /* la séance entière, en images */
  function ouvrirSeance(x) {
    if (!x) return;
    const o = page(x.day, `<h2 class="rf-t">${x.s.title}</h2><p class="rf-n">${x.s.goal}</p>
      <ol class="rf-im">${x.s.items.map((it) => `<li><button type="button" data-ex="${it.ex.id}"><span class="rf-mini">${fig(it.ex, 64)}</span><b>${it.ex.name}</b><span class="ds">${it.dose}</span></button></li>`).join('')}</ol>
      <p class="rf-n">${x.s.load}</p>`);
    o.dataset.key = x.s.key; o.addEventListener('click', (e) => { const b = e.target.closest('[data-ex]'); if (b) sheet(b.dataset.ex); });
  }
  const materiel = () => window.openSheet('Muscu', 'Ton matériel', `<p>Les exercices s’adaptent.</p><div class="rf-eq" role="radiogroup" aria-label="Matériel">${EQS.map(([v, l]) => `<button type="button" class="row-l row-1" role="radio" data-eq="${v}" aria-checked="${eq === v}"><b>${l}</b><span class="arr" aria-hidden="true">${eq === v ? '✓' : ''}</span></button>`).join('')}</div>`);
  /* tous les exercices, les zones fragiles et les règles */
  function catalogue() {
    const o = page('Tous les exercices', '<div class="rf-c"></div>'), c = $('.rf-c', o);
    const pli = (t, x, on) => `<details class="pr-more"${on ? ' open' : ''}><summary><span>${t}</span><i>+</i></summary><div>${x}</div></details>`;
    const draw = () => {
      const list = R.EXERCISES.filter((e) => cat === 'tout' || e.cat === cat);
      c.innerHTML = `<div class="rf-cats" role="tablist">${CATS.map(([k, l]) => `<button type="button" role="tab" data-cat="${k}" aria-selected="${cat === k}">${l}</button>`).join('')}</div>
        <div class="rf-grid">${list.map((e) => `<button type="button" class="rf-card" data-ex="${e.id}"><span class="rf-fig">${fig(e, 120)}</span><span class="nm">${e.name}</span></button>`).join('')}</div>
        ${pli('Une zone fragile ?', `<div class="rf-cats wrap">${ZONES.map(([k, l]) => `<button type="button" data-zone="${k}" aria-pressed="${zone === k}">${l}</button>`).join('')}</div>
          ${zone ? `<div class="rf-zone">${R.FOCUS[zone].map((id) => R.EX[id]).map((e) => `<button type="button" class="rf-row" data-ex="${e.id}"><span class="rf-mini">${fig(e, 56)}</span><span><b>${e.name}</b><small>${e.why}</small></span></button>`).join('')}
          <p class="rf-n0"><span>Ces choix sont une règle de terrain, pas un soin.</span> <span>Une douleur qui dure plus de 3 jours, augmente en courant ou te fait boiter : consulte.</span></p></div>` : ''}`, zone)}
        ${pli('Comment Tempo place le renfo', `<ul class="pr-ul"><li><b>Le jour de la séance dure, après la course.</b> <span>Les jours faciles restent faciles.</span></li><li><b>Lourd et peu de répétitions.</b> <span>4 à 6 répétitions en gardant 1 à 2 en réserve.</span></li><li><b>La pliométrie après l’échauffement.</b> <span>Quelques sauts courts et réactifs.</span></li><li><b>Selon la phase du plan.</b> <span>Une seule séance courte à l’affûtage, rien la semaine de course.</span></li><li><b>Douleur pendant un exercice : on arrête.</b> <span>Une gêne musculaire est normale. Une douleur dans un tendon ou une articulation ne l’est pas.</span></li></ul>${src(['ronnestad2014', 'beattie2014', 'balsalobre2016', 'blagrove2018', 'lauersen2014'])}`)}`;
      watchFigs(c);
    };
    draw();
    o.addEventListener('click', (e) => {
      const x = e.target.closest('[data-ex]'); if (x) return sheet(x.dataset.ex);
      const k = e.target.closest('[data-cat]'); if (k) { cat = k.dataset.cat; return draw(); }
      const z = e.target.closest('[data-zone]'); if (z) { const y = o.scrollTop; zone = zone === z.dataset.zone ? null : z.dataset.zone; draw(); o.scrollTop = y; }
    });
  }

  /* ═════ Fiche d'un exercice ═════ */
  function sheet(id) {
    const e = R.EX[id]; if (!e) return;
    const alts = R.EXERCISES.filter((x) => x.id !== e.id && x.cat === e.cat && x.muscles.split(',')[0] === e.muscles.split(',')[0]);
    const doses = DOSES[e.id] ? [...DOSES[e.id]] : [];
    const o = document.createElement('div'); o.className = 'mu-ov rf-ov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', e.name);
    o.innerHTML = `<div class="lv-top"><button type="button" class="mq-x" data-x aria-label="Fermer">×</button><span class="mono">${CAT_T[e.cat]} · ${EQ_L[e.eq]}</span></div>
      <div class="rf-big">${fig(e, 260, true)}<button type="button" class="rf-play mono" data-play aria-pressed="false">Pause</button></div>
      <h2 class="lv-t sm">${e.name}</h2>
      <p class="rf-mus mono">${e.muscles}${e.level === 2 ? ' · niveau confirmé' : ''}</p>
      <p class="bk-h mono">Comment</p>
      <ol class="rf-how">${e.how.map((h, i) => `<li><span class="mono">${i + 1}</span><span>${h}</span></li>`).join('')}</ol>
      <div class="sci"><span class="mono">Pour la course</span><p>${e.why}</p></div>
      ${window.TempoBody ? `<details class="pr-more"><summary><span>Dans ton corps</span><i>+</i></summary><div><ul class="pr-ul">${window.TempoBody.R[e.cat].map(([h, p]) => `<li><b>${h}.</b> <span>${p}</span></li>`).join('')}</ul></div></details>` : ''}
      ${doses.length ? `<p class="bk-h mono">Dans tes séances</p><ul class="rf-dose">${doses.map(([t, d]) => `<li><span>${t}</span><b class="mono">${d}</b></li>`).join('')}</ul>` : ''}
      ${PROTECT[e.id] ? `<p class="bk-h mono">Renforce</p><p class="rf-z">${PROTECT[e.id].map(zoneL).join(' · ')}</p>` : ''}
      ${alts.length ? `<p class="bk-h mono">Proches</p><div class="rf-alts">${alts.map((x) => `<button type="button" data-alt="${x.id}"><span class="rf-mini">${fig(x, 48, false)}</span><span>${x.name}</span></button>`).join('')}</div>` : ''}
      ${src(e.src)}`;
    $('.viewport').appendChild(o);
    anim(o, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { d: 450 });
    o.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-x]')) { anim(o, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(30px)' }], { d: 300 }).onfinish = () => o.remove(); return; }
      const p = ev.target.closest('[data-play]'); if (p) { const sv = $('.rf-big svg', o), on = p.getAttribute('aria-pressed') !== 'true'; on ? sv.pauseAnimations() : sv.unpauseAnimations(); p.setAttribute('aria-pressed', on); p.textContent = on ? 'Lecture' : 'Pause'; return; }
      const a = ev.target.closest('[data-alt]'); if (a) { o.remove(); sheet(a.dataset.alt); }
    });
    $('[data-x]', o).focus({ preventScroll: true });
  }

  box.addEventListener('click', (e) => {
    const x = e.target.closest('[data-ex]'); if (x) return sheet(x.dataset.ex);
    const b = e.target.closest('[data-rf]'); if (!b) return; const a = b.dataset.rf;
    if (a === 'seance') ouvrirSeance(cour); else if (a === 'materiel') materiel(); else if (a === 'tous') catalogue(); else if (a.startsWith('autre')) ouvrirSeance(vues[+a.slice(5)]);
  });
  document.addEventListener('click', (e) => { const q = e.target.closest('#sheet [data-eq]'); if (q) { eq = +q.dataset.eq; store.set('tempo-renfo-eq', eq); render(); window.closeSheet(); } });
  // les personnages ne bougent que lorsqu'ils sont à l'écran : moins de calcul pour le téléphone
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { try { e.isIntersecting ? e.target.unpauseAnimations() : e.target.pauseAnimations(); } catch {} }), { rootMargin: '80px' }) : null;
  const watchFigs = (z) => { if (!io) return; io.disconnect(); $$('.rf-fig svg, .rf-row svg', z).forEach((sv) => { try { sv.pauseAnimations(); } catch {} io.observe(sv); }); };
  render();
  let was = false;
  new MutationObserver(() => { const on = root.classList.contains('active'); if (on && !was) render(); was = on; }).observe(root, { attributes: true, attributeFilter: ['class'] });
  // arrivée depuis le Plan : la séance touchée, ou l'exercice
  const focus = (key, ex) => { render(); const T = window.TempoPlan, x = T && seances(T.NOW).find((y) => y.s.key === key); if (ex) sheet(ex); else ouvrirSeance(x || cour); };
  window.TempoRenfo = { render, sheet, focus };
  document.addEventListener('tempo-renfo', () => render()); // interrupteur « Renfo dans le plan » (Plan)
})();
