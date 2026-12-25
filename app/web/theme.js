/* Fond de l'appli : six thèmes, changement en cercle depuis la pastille touchée */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const BG = [['auto', 'Auto', 'linear-gradient(90deg,#EFEDE6 50%,#0E1118 50%)'], ['papier', 'Papier', '#EFEDE6'], ['craie', 'Craie', '#F7F6F2'], ['sable', 'Sable', '#E9E1D3'], ['beton', 'Béton', '#E3E4E1'], ['sauge', 'Sauge', '#E1E7DE'], ['nuit', 'Nuit', '#0E1118']];
  const vp = $('.viewport');
  const html = BG.map(([k, n, c]) => `<button type="button" class="bg-sw" data-bg="${k}" aria-pressed="false" aria-label="Fond ${n}"><i style="background:${c}"></i><span>${n}</span></button>`).join('');
  ['#bg-pick-panel', '#bg-pick-moi'].forEach((s) => { const el = $(s); if (el) el.innerHTML = html; });
  function mark(k) {
    $$('.bg-sw').forEach((b) => b.setAttribute('aria-pressed', b.dataset.bg === k));
    const n = $('#bg-name-moi'); if (n) n.textContent = k === 'auto' ? 'comme le téléphone' : BG.find((x) => x[0] === k)[1].toLowerCase();
  }
  // autour de l'appli (sous la barre d'accueil de l'iPhone, derrière la barre d'état) : la même couleur que le fond choisi.
  // Sinon une bande claire restait visible en bas de l'écran avec le fond Nuit (retour de judo, 12 déc.)
  function fondPage(k) {
    const c = (BG.find((x) => x[0] === k) || BG[1])[2];
    if (matchMedia('(max-width: 520px)').matches) { document.documentElement.style.background = c; document.body.style.background = c; } // au-delà : le cadre sombre de prod.css
    const m = $('meta[name="theme-color"]'); if (m) m.setAttribute('content', c);
  }
  // « Auto » suit le réglage clair ou sombre du téléphone ; c'est le choix de départ
  const sombre = matchMedia('(prefers-color-scheme: dark)'), vrai = (k) => k === 'auto' ? (sombre.matches ? 'nuit' : 'papier') : k;
  let choix = 'auto';
  sombre.addEventListener('change', () => { if (choix === 'auto') apply('auto'); });
  function apply(k, from) {
    const set = () => { choix = k; vp.dataset.bg = vrai(k); mark(k); fondPage(vrai(k)); try { localStorage.setItem('tempo-bg', k); } catch (e) { /* */ } };
    const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!from || rm || !vp.animate) { set(); return; }
    if (!document.startViewTransition) { set(); return; }
    // le nouveau fond s'ouvre en cercle depuis la pastille touchée
    const b = from.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const s = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
    const t = document.startViewTransition(set);
    t.ready.then(() => document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: 750 * s, easing: 'cubic-bezier(.7,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('.bg-sw'); if (b) apply(b.dataset.bg, b); });
  let start = 'auto';
  try { start = localStorage.getItem('tempo-bg') || 'auto'; } catch (e) { /* */ }
  if (!BG.some((x) => x[0] === start)) start = 'auto';
  apply(start);
  window.TempoTheme = { apply };
})();
