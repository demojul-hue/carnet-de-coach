/* Barre du bas : cinq rubriques toujours visibles, une touche chacune, sur l'arc gradué de l'ancienne molette.
   Le repère orange se place sur la rubrique choisie. On peut aussi glisser le doigt sur la barre : l'écran suit
   (v2.js › TempoPager) et s'arrête sur la rubrique la plus proche. Moi, le mot du coach et Feedback s'ouvrent depuis
   les écrans (rond en haut à droite, bas d'Aujourd'hui, Moi) : ils ne sont pas dans la barre. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const nav = $('#tabbar'); if (!nav) return;
  const tabs = $$('.tab', nav), N = tabs.length;
  const ICON = { jour: 'M-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M0 -10v2M0 8v2M-10 0h2M8 0h2', plan: 'M-7 -6h14v13h-14zM-7 -2h14M-3 -9v4M3 -9v4', progres: 'M-8 6l5 -6l4 3l6 -9M3 -6h4v4', muscu: 'M-9 -2v4M-6 -4v8M6 -4v8M9 -2v4M-6 0h12', nutrition: 'M-3 -9v6a3 3 0 0 0 6 0v-6M0 -9v18' };
  tabs.forEach((t, i) => {
    t.innerHTML = `<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="${ICON[t.dataset.tab] || ''}"/></svg><span>${t.textContent.trim()}</span>`;
    t.style.setProperty('--y', `${[7, 2, 0, 2, 7][i] || 0}px`); // les libellés suivent l'arc
  });
  // l'arc : y = 2 au milieu, 16 aux bords ; graduations tous les 1/60 de la largeur
  const W = 390, Y = (x) => 2 + 14 * ((x - W / 2) / (W / 2)) ** 2;
  const traits = Array.from({ length: 61 }, (_, k) => { const x = k * W / 60, y = Y(x), g = k % 12 === 6; return `<line class="${g ? 'g' : ''}" x1="${x}" x2="${x}" y1="${y.toFixed(1)}" y2="${(y + (g ? 7 : 4)).toFixed(1)}"/>`; }).join('');
  const arc = Array.from({ length: 40 }, (_, k) => { const x = k * W / 39; return `${k ? 'L' : 'M'}${x.toFixed(1)} ${Y(x).toFixed(2)}`; }).join('');
  nav.insertAdjacentHTML('afterbegin', `<svg class="arc" viewBox="0 0 ${W} 24" preserveAspectRatio="none" aria-hidden="true"><path class="fond" d="${arc}V24H0Z"/><path class="fil" d="${arc}"/>${traits}</svg>`);
  const rep = $('#tab-bar', nav);

  const poser = (x) => { rep.style.left = `${(x + 0.5) / N * 100}%`; rep.style.top = `${Y((x + 0.5) / N * W) - 1}px`; };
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
