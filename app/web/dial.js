/* Barre du bas en molette de cockpit : on la fait rouler du doigt (ou on touche un libellé), elle s'arrête
   cran par cran sur une rubrique ; le repère orange en haut indique la rubrique choisie. Les boutons d'origine
   (#tabbar .tab) restent dans la page et font la navigation : la molette ne fait que les actionner. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const nav = $('#tabbar'), vp = $('.viewport'); if (!nav || !vp) return;
  const tabs = $$('.tab', nav), N = tabs.length;
  const LBL = tabs.map((t) => t.textContent.trim());
  const ICON = { analyses: 'M-9 1h4l2 -6l4 11l2 -5h6', feedback: 'M-8 -8h16v11h-6l-4 4v-4h-6zM0 -5v4M0 1.5v.5', coach: 'M-8 -7h16v10h-8l-5 4v-4h-3zM-4 -2h8', jour: 'M-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M0 -10v2M0 8v2M-10 0h2M8 0h2', plan: 'M-7 -6h14v13h-14zM-7 -2h14M-3 -9v4M3 -9v4', muscu: 'M-9 -2v4M-6 -4v8M6 -4v8M9 -2v4M-6 0h12', nutrition: 'M-3 -9v6a3 3 0 0 0 6 0v-6M0 -9v18', progres: 'M-8 6l5 -6l4 3l6 -9M3 -6h4v4', moi: 'M-4 -4a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M-8 9a8 6 0 0 1 16 0' };
  const STEP = 15, R = 300, RL = 272, VIS = 66, H = 72, CX = 195, CY = H + R - VIS; // grand rayon, 66 px visibles : un arc presque plat
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pos = Math.max(0, tabs.findIndex((t) => t.classList.contains('on'))), shown = pos, raf = 0, drag = null, lastDet = Math.round(pos);

  /* ═════ Dessin ═════ */
  const el = document.createElement('div');
  el.className = 'dial'; el.setAttribute('role', 'tablist'); el.setAttribute('aria-label', 'Navigation principale');
  const ticks = Array.from({ length: 144 }, (_, k) => { const a = k * 2.5, major = a % STEP === 0 && a / STEP < N, mid = !major && a % 7.5 === 0; return `<line class="${major ? 'tk-M' : mid ? 'tk-m' : 'tk'}" x1="${CX}" x2="${CX}" y1="${CY - R + 3}" y2="${CY - R + (major ? 11 : mid ? 7 : 5)}" transform="rotate(${a} ${CX} ${CY})"/>`; }).join('');
  const knurl = Array.from({ length: 240 }, (_, k) => `<line x1="${CX}" x2="${CX}" y1="${CY - R - 4}" y2="${CY - R}" transform="rotate(${k * 1.5} ${CX} ${CY})"/>`).join('');
  el.innerHTML = `<div class="glass"></div><svg viewBox="0 0 390 ${H}" aria-hidden="true">
      <defs><radialGradient id="dl-g" cx="50%" cy="0%" r="90%"><stop offset="0" stop-color="#2a2926"/><stop offset=".55" stop-color="#171715"/><stop offset="1" stop-color="#0d0d0c"/></radialGradient>
        <linearGradient id="dl-s" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".25" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <filter id="dl-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter></defs>
      <circle cx="${CX}" cy="${CY}" r="${R + 5}" class="bezel"/>
      <g class="rot"><g class="knurl">${knurl}</g></g>
      <circle cx="${CX}" cy="${CY}" r="${R}" class="disc"/>
      <circle cx="${CX}" cy="${CY}" r="${R}" class="sheen" fill="url(#dl-s)"/>
      <circle cx="${CX}" cy="${CY}" r="${R}" class="rim"/>
      <g class="rot">${ticks}
        ${tabs.map((t, i) => `<g class="it" data-i="${i}" transform="rotate(${i * STEP} ${CX} ${CY})"><path class="ic" d="${ICON[t.dataset.tab] || ''}" transform="translate(${CX} ${CY - RL + 2}) scale(.55)"/><text x="${CX}" y="${CY - RL + 21}" text-anchor="middle">${LBL[i].toUpperCase()}</text></g>`).join('')}
      </g>
      <path class="ptr-glow" d="M${CX - 5} ${H - VIS - 1} L${CX + 5} ${H - VIS - 1} L${CX} ${H - VIS + 6} Z" filter="url(#dl-glow)"/>
      <path class="ptr" d="M${CX - 5} ${H - VIS - 1} L${CX + 5} ${H - VIS - 1} L${CX} ${H - VIS + 6} Z"/>
    </svg>
    <div class="dial-read mono" aria-hidden="true"><span class="n"></span></div>
    ${tabs.map((t, i) => `<button type="button" class="dial-hit" role="tab" data-i="${i}" aria-label="${LBL[i]}"></button>`).join('')}`;
  el.classList.add('dial--fil');
  nav.after(el); nav.classList.add('dial-on');
  const rots = $$('.rot', el), items = $$('.it', el), hits = $$('.dial-hit', el), read = $('.dial-read .n', el);

  // l'écran suit la molette pendant qu'on la fait tourner (v2.js › TempoPager) ; les changements venus d'ailleurs ne la font pas glisser
  let suit = false;
  const paint = () => {
    if (suit && window.TempoPager) window.TempoPager.follow(Math.max(0, Math.min(N - 1, shown)));
    rots.forEach((g) => g.setAttribute('transform', `rotate(${-shown * STEP} ${CX} ${CY})`));
    items.forEach((g, i) => { const d = Math.abs(i - shown); g.style.opacity = Math.max(0.15, 1 - d * 0.3); g.classList.toggle('sel', d < 0.5); });
    const k = Math.round(shown);
    read.textContent = `${String(k + 1).padStart(2, '0')}/${String(N).padStart(2, '0')}`;
    // zones touchables : suivent les libellés visibles
    hits.forEach((h, i) => { const a = (i - shown) * STEP * Math.PI / 180, x = CX + Math.sin(a) * (RL - 8), y = CY - Math.cos(a) * (RL - 8); const vis = Math.abs(i - shown) < 2.4, sc = (el.clientWidth || 390) / 390; h.style.transform = `translate(${(x - 30) * sc}px, ${(y - 22) * sc}px)`; h.style.visibility = vis ? 'visible' : 'hidden'; h.setAttribute('aria-selected', i === k); h.tabIndex = i === k ? 0 : -1; });
  };

  /* ═════ Cran : petit clic et vibration ═════ */
  let ctx = null;
  const click = () => {
    try { navigator.vibrate && navigator.vibrate(4); } catch {}
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const b = ctx.createBuffer(1, 400, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 400; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 40);
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 2500; g.gain.value = 0.07;
      s.buffer = b; s.connect(f).connect(g).connect(ctx.destination); s.start();
    } catch {}
  };
  const detent = () => { const k = Math.round(shown); if (k !== lastDet && k >= 0 && k < N) { lastDet = k; click(); } };

  /* ═════ Ressort vers le cran choisi ═════ */
  let vel = 0;
  const settle = (target, nav = true) => {
    cancelAnimationFrame(raf); target = Math.max(0, Math.min(N - 1, target));
    if (reduce) { shown = pos = target; paint(); detent(); if (nav) go(target); return; }
    const step = () => {
      const f = (target - shown) * 0.16; vel = vel * 0.72 + f; shown += vel; detent(); paint();
      if (Math.abs(target - shown) < 0.002 && Math.abs(vel) < 0.002) { shown = pos = target; paint(); if (nav) go(target); return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  const go = (i) => { const t = tabs[i]; suit = false; if (t && !t.classList.contains('on')) t.click(); else if (window.TempoPager) window.TempoPager.end(); };

  /* ═════ Doigt, souris, molette, clavier ═════ */
  const PX = 58; // déplacement du doigt pour un cran
  el.addEventListener('pointerdown', (e) => {
    cancelAnimationFrame(raf); vel = 0;
    suit = true; drag = { x: e.clientX, p: shown, t: performance.now(), lx: e.clientX, lt: performance.now(), v: 0, moved: false, hit: e.target.closest('.dial-hit') };
    el.setPointerCapture(e.pointerId); el.classList.add('grab');
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) drag.moved = true;
    let p = drag.p - dx / PX; if (p < 0) p = p / 3; if (p > N - 1) p = N - 1 + (p - N + 1) / 3; // butée élastique
    const now = performance.now(); drag.v = (drag.lx - e.clientX) / PX / Math.max(1, now - drag.lt) * 1000; drag.lx = e.clientX; drag.lt = now;
    shown = p; detent(); paint();
  });
  const end = () => {
    if (!drag) return; el.classList.remove('grab');
    const d = drag; drag = null;
    if (!d.moved) { if (d.hit) settle(+d.hit.dataset.i); else settle(Math.round(shown)); return; }
    settle(Math.round(shown + Math.max(-2, Math.min(2, d.v * 0.12))));
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', (e) => { e.preventDefault(); suit = true; const k = Math.round(pos) + Math.sign(e.deltaY || e.deltaX); settle(k); }, { passive: false });
  el.addEventListener('keydown', (e) => {
    const k = Math.round(pos); if (/^Arrow/.test(e.key)) suit = true;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); settle(k + 1); hits[Math.min(N - 1, k + 1)].focus(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); settle(k - 1); hits[Math.max(0, k - 1)].focus(); }
  });

  /* ═════ Si la rubrique change ailleurs (lien vers Muscu depuis le Plan…), la molette suit ═════ */
  new MutationObserver(() => { if (drag) return; const k = tabs.findIndex((t) => t.classList.contains('on')); if (k >= 0 && k !== Math.round(pos)) { pos = k; settle(k, false); } }).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
  paint();
})();
