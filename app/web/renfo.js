/* Muscu → renfo du coureur, en référentiel explicatif. Moteur et personnages animés de l'ancienne appli
   (core/strength.ts compilé dans renfo-core.js) : 20 exercices, séances A/B selon la phase du plan. */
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
  const src = (ids) => `<p class="rf-src mono">${[...new Set(ids)].map((k) => SRC[k]).join(' · ')}.</p>`;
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

  /* ═════ La semaine du plan ═════ */
  const weekSessions = () => {
    const T = window.TempoPlan; if (!T) return [];
    const out = []; T.W[T.NOW].days.forEach((d, i) => { const k = T.renfoKey(T.NOW, i); if (k) out.push({ i, day: JOURS[i], after: d.f === 'r' ? '' : d.t, s: (() => { const o = T.renfoOpts ? T.renfoOpts(T.NOW, eq) : { level: eq === 2 ? 2 : 1, opts: {} }; return R.buildSession(k, eq, o.level, [], o.opts); })(), done: ['ok', 'mid', 'rok'].includes(d.st) || i < T.TODAY }); });
    return out;
  };

  $$('#s-muscu > :not(header)').forEach((n) => { n.hidden = true; n.classList.add('rf-old'); });
  const top = $('#s-muscu .top');
  if (top) { $('.wordmark', top).textContent = 'Muscu'; $('.r', top).innerHTML = 'Renfo du coureur<br>référentiel des exercices'; }
  const box = document.createElement('div'); box.className = 'rf'; root.appendChild(box);

  let render = function () {
    const W = weekSessions(), T = window.TempoPlan, ph = T ? T.phaseOf(T.NOW) : 1;
    const list = R.EXERCISES.filter((e) => cat === 'tout' || e.cat === cat);
    box.innerHTML = `
      <h2 class="hello rf-h">Plus fort,<br>moins blessé.</h2>
      <div class="rf-kpi"><div><b>2</b><small>séances par semaine</small><span class="mono">1 suffit pour entretenir</span></div><div><b>÷ 3</b><small>blessures</small><span class="mono">avec du renforcement</span></div><div><b>0</b><small>prise de masse</small><span class="mono">charges lourdes, peu de répétitions</span></div></div>
      <p class="rf-n">La force rend chaque foulée plus économique et protège tendons et articulations. Ce n’est pas de la musculation de salle : tout ici sert la course.</p>
      ${src(['ronnestad2014', 'lauersen2014', 'blagrove2018'])}
      ${window.TempoBody ? `<div class="rf-body">${window.TempoBody.html(window.TempoBody.R.general, 'bd open-first')}</div>` : ''}

      <div class="sec-h"><span class="mono">Ton matériel</span><span class="mono">les exercices s’adaptent</span></div>
      <div class="rf-seg" role="radiogroup" aria-label="Matériel">${EQS.map(([v, l]) => `<button type="button" role="radio" data-eq="${v}" aria-checked="${eq === v}">${l}</button>`).join('')}</div>

      <div class="sec-h"><span class="mono">Cette semaine dans ton plan</span><span class="mono">${['Base', 'Développement', 'Spécifique', 'Affûtage'][ph]}</span></div>
      ${W.length ? `<div class="rf-week">${W.map((x) => `<article class="rf-ses ${x.done ? 'done' : ''}" data-key="${x.s.key}">
        <header><span class="mono">${x.day}${x.after ? ` · après « ${x.after.replace(/ · .*$/, '')} »` : ''}${x.done ? ' · fait' : ''}</span><b>${x.s.title}</b><small class="mono">${x.s.minutes} min · ${x.s.items.length} exercices</small></header>
        <p class="rf-goal">${x.s.goal}</p>
        <ol>${x.s.items.map((it) => `<li><button type="button" data-ex="${it.ex.id}"><span class="rf-mini">${fig(it.ex, 52, false)}</span><span class="nm">${it.ex.name}</span><span class="ds mono">${it.dose}</span></button></li>`).join('')}</ol>
        <p class="rf-load">${x.s.load}</p></article>`).join('')}</div>` : (T.renfoOn && !T.renfoOn() ? '<p class="rf-n"><span>Renfo retiré de ton plan.</span> <span>Tu peux le remettre dans Plan › Réglages du plan.</span></p>' : '<p class="rf-n">Pas de renfo cette semaine : semaine de course ou de récupération, garde ta fraîcheur.</p>')}

      <div class="sec-h"><span class="mono">Les exercices</span><span class="mono">touche pour le détail</span></div>
      <div class="rf-cats" role="tablist">${CATS.map(([k, l]) => `<button type="button" role="tab" data-cat="${k}" aria-selected="${cat === k}">${l}</button>`).join('')}</div>
      <div class="rf-grid">${list.map((e) => `<button type="button" class="rf-card" data-ex="${e.id}"><span class="rf-fig">${fig(e, 120)}</span><span class="nm">${e.name}</span><span class="mu mono">${CAT_T[e.cat]} · ${['sans matériel', 'haltères', 'salle'][e.eq]}${e.level === 2 ? ' · confirmé' : ''}</span></button>`).join('')}</div>

      <div class="sec-h"><span class="mono">Une zone fragile ?</span><span class="mono">les exercices qui la renforcent</span></div>
      <div class="rf-cats wrap">${ZONES.map(([k, l]) => `<button type="button" data-zone="${k}" aria-pressed="${zone === k}">${l}</button>`).join('')}</div>
      ${zone ? `<div class="rf-zone">${R.FOCUS[zone].map((id) => R.EX[id]).map((e) => `<button type="button" class="rf-row" data-ex="${e.id}"><span class="rf-mini">${fig(e, 56)}</span><span><b>${e.name}</b><small>${e.why}</small></span></button>`).join('')}
        <p class="rf-n0">Ces choix sont une règle de terrain, pas un soin. Une douleur qui dure plus de 3 jours, augmente en courant ou te fait boiter : consulte. Tempo ajoute ces exercices à tes séances si ton bilan signale cette zone.</p></div>` : ''}

      <div class="sec-h"><span class="mono">Les règles</span><span class="mono">comment Tempo place le renfo</span></div>
      <ol class="rf-rules">
        <li><b>Le jour de la séance dure, après la course.</b><span>Les jours faciles restent faciles, et la fatigue tombe sur un seul jour.</span></li>
        <li><b>Lourd et peu de répétitions.</b><span>4 à 6 répétitions en gardant 1 à 2 en réserve : la force vient du système nerveux, pas du volume musculaire.</span></li>
        <li><b>La pliométrie après l’échauffement.</b><span>Quelques sauts courts et réactifs : les tendons renvoient mieux l’énergie à chaque appui.</span></li>
        <li><b>Selon la phase du plan.</b><span>Base et développement : force générale A et B. Spécifique : force lourde et pliométrie. Affûtage : une seule séance courte, au moins 4 jours avant la course. Semaine de course : rien.</span></li>
        <li><b>Douleur pendant un exercice : on arrête.</b><span>Une gêne musculaire est normale. Une douleur dans un tendon ou une articulation ne l’est pas.</span></li>
      </ol>
      ${src(['ronnestad2014', 'beattie2014', 'balsalobre2016', 'blagrove2018', 'lauersen2014'])}`;
  };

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
      ${window.TempoBody ? `<p class="bk-h mono">Dans ton corps</p><ol class="rf-how bdy">${window.TempoBody.R[e.cat].map(([h, p]) => `<li><span class="mono">·</span><span><b>${h}</b><br>${p}</span></li>`).join('')}</ol>` : ''}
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
    const q = e.target.closest('[data-eq]'); if (q) { eq = +q.dataset.eq; store.set('tempo-renfo-eq', eq); render(); $$('.rf-ses', box).forEach((el, i) => anim(el, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { d: 450, delay: i * 80 })); return; }
    const c = e.target.closest('[data-cat]'); if (c) { cat = c.dataset.cat; render(); $$('.rf-card', box).forEach((el, i) => anim(el, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { d: 450, delay: i * 30 })); return; }
    const z = e.target.closest('[data-zone]'); if (z) { zone = zone === z.dataset.zone ? null : z.dataset.zone; render(); const zz = $('.rf-zone', box); if (zz) anim(zz, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { d: 400 }); }
  });
  // les personnages ne bougent que lorsqu'ils sont à l'écran (et pas quand la page Muscu est cachée) : moins de calcul pour le téléphone
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { try { e.isIntersecting ? e.target.unpauseAnimations() : e.target.pauseAnimations(); } catch {} }), { rootMargin: '80px' }) : null;
  const watchFigs = () => { if (!io) return; io.disconnect(); $$('.rf-fig svg, .rf-row svg', box).forEach((sv) => { try { sv.pauseAnimations(); } catch {} io.observe(sv); }); };
  const render0 = render; render = function () { render0(); watchFigs(); };
  render();
  let was = false;
  new MutationObserver(() => { const on = root.classList.contains('active'); if (on && !was) { render(); $$('.rf-kpi > div, .rf-ses', box).forEach((el, i) => anim(el, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { d: 650, delay: 150 + i * 80 })); } was = on; }).observe(root, { attributes: true, attributeFilter: ['class'] });
  // arrivée depuis le Plan : séance mise en avant, et fiche de l'exercice touché
  const focus = (key, ex) => {
    render(); const card = $(`.rf-ses[data-key="${key}"]`, box);
    if (card) { card.scrollIntoView({ block: 'center' }); card.classList.add('hl'); anim(card, [{ transform: 'scale(.97)' }, { transform: 'none' }], { d: 600 }); setTimeout(() => card.classList.remove('hl'), 2400); }
    if (ex) setTimeout(() => sheet(ex), 250);
  };
  window.TempoRenfo = { render, sheet, focus };
  document.addEventListener('tempo-renfo', () => render()); // interrupteur « Renfo dans le plan » (Plan)
})();
