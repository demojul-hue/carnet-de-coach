/* Barre du bas : cinq rubriques toujours visibles, une touche chacune, sous un trait fin (l'arc gradué est parti avec
   l'audit de design, 26 déc. 2026). On peut aussi glisser le doigt sur la barre : l'écran suit (v2.js › TempoPager) et
   s'arrête sur la rubrique la plus proche. Moi, le mot du coach et Feedback s'ouvrent depuis les écrans. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const nav = $('#tabbar'); if (!nav) return;
  const tabs = $$('.tab', nav), N = tabs.length;
  const ICON = { jour: 'M-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M0 -10v2M0 8v2M-10 0h2M8 0h2', plan: 'M-7 -6h14v13h-14zM-7 -2h14M-3 -9v4M3 -9v4', progres: 'M-8 6l5 -6l4 3l6 -9M3 -6h4v4', muscu: 'M-9 -2v4M-6 -4v8M6 -4v8M9 -2v4M-6 0h12', nutrition: 'M-3 -9v6a3 3 0 0 0 6 0v-6M0 -9v18' };
  tabs.forEach((t) => {
    t.innerHTML = `<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="${ICON[t.dataset.tab] || ''}"/></svg><span>${t.textContent.trim()}</span>`;
  });
  const rep = $('#tab-bar', nav);

  const poser = (x) => { rep.style.left = `${(x + 0.5) / N * 100}%`; };
  const actif = () => tabs.findIndex((t) => t.classList.contains('on'));
  const caler = () => { const k = actif(); rep.style.opacity = k < 0 ? 0 : 1; if (k >= 0) poser(k); };
  new MutationObserver(() => { if (!drag) caler(); }).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });

  /* ═════ Glisser le doigt sur la barre ═════ */
  let drag = null, bloque = 0;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  nav.addEventListener('pointerdown', (e) => { const k = actif(); if (k >= 0 && window.TempoPager) drag = { id: e.pointerId, x0: e.clientX, k, x: k, on: false }; });
  nav.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    if (!drag.on) { if (Math.abs(dx) < 12) return; drag.on = true; nav.setPointerCapture(e.pointerId); nav.classList.add('glisse'); }
    drag.x = Math.max(0, Math.min(N - 1, drag.k + dx / (nav.clientWidth / N))); poser(drag.x); window.TempoPager.follow(drag.x); // suit le doigt, même avec les animations réduites : c'est la personne qui bouge
  });
  const fin = (e) => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (!d.on) return;
    nav.classList.remove('glisse'); bloque = performance.now() + 350;
    const but = e.type === 'pointercancel' ? d.k : Math.round(d.x), t0 = performance.now(), dur = reduit ? 1 : 180;
    const pas = (n) => { const t = Math.min(1, (n - t0) / dur), x = d.x + (but - d.x) * (1 - (1 - t) ** 3); poser(x); window.TempoPager.follow(x); if (t < 1) return requestAnimationFrame(pas); if (but === actif()) { window.TempoPager.end(); caler(); } else window.TempoNav.go(tabs[but].dataset.tab); };
    requestAnimationFrame(pas);
  };
  nav.addEventListener('pointerup', fin); nav.addEventListener('pointercancel', fin);
  nav.addEventListener('click', (e) => { if (performance.now() < bloque) { e.stopPropagation(); e.preventDefault(); } }, true);
  caler();
})();
