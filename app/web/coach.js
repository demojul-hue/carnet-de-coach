/* Le mot du coach : une note par jour (mots.js), dans la langue de l'appli, avec sa source.
   Le texte de la note est déjà écrit dans les trois langues : il n'est pas repassé par le dictionnaire (translate="no"). */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const root = $('#mot'), M = window.TEMPO_MOTS; if (!root || !M || !M.length) return;
  const CAT = { histoire: 'Histoire', science: 'Science', corps: 'Dans ton corps', philo: 'Philosophie', fun: 'Le saviez-vous ?' };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const lang = () => (window.TempoLangue && window.TempoLangue.lang) || 'fr';
  const loc = () => ({ fr: 'fr-FR', en: 'en-GB', pt: 'pt-PT' })[lang()] || 'fr-FR';
  // un jour = une note ; l'ordre saute de 7 en 7 pour mélanger les familles (7 et le nombre de notes sont premiers entre eux)
  const jour = (d) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  const pas = (() => { const g = (a, b) => (b ? g(b, a % b) : a); let k = 7; while (g(k, M.length) !== 1) k++; return k; })();
  const note = (n) => M[((n * pas) % M.length + M.length) % M.length];
  const txt = (m) => m[lang()] || m.fr;
  // « En détail » (mots-plus.js, même ordre que mots.js) : plus de contexte, dans la langue de l'appli
  const PLUS = window.TEMPO_MOTS_PLUS || [];
  const plus = (m) => { const x = PLUS[M.indexOf(m)]; return x ? x[lang()] || x.fr : ''; };
  function rendre() {
    const auj = new Date(), n = jour(auj), m = note(n), t = txt(m);
    $('#mc-date').textContent = auj.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' });
    const avant = Array.from({ length: 6 }, (_, i) => { const d = new Date(auj.getTime() - (i + 1) * 864e5); return { d, m: note(n - i - 1) }; });
    root.innerHTML = `
      <article class="mc">
        <span class="mc-cat mono"><i></i><span>${CAT[m.c] || ''}</span></span>
        <h1 class="hello mc-t" translate="no">${esc(t.t)}</h1>
        <p class="mc-x" translate="no">${esc(t.x)}</p>
        ${plus(m) ? `<div class="mc-p"><span class="mono">En détail</span><p translate="no">${esc(plus(m))}</p></div>` : ''}
        <div class="mc-a"><span class="mono">Pour toi</span><p translate="no">${esc(t.a)}</p></div>
        <p class="mc-src mono"><span>Source</span> · <span translate="no">${esc(m.s)}</span></p>
      </article>
      <div class="sec-h"><span class="mono">Les jours précédents</span><span class="mono">un mot par jour</span></div>
      <div class="mc-list">${avant.map(({ d, m: mm }) => { const tt = txt(mm); return `<details class="mc-old"><summary><span class="mono mc-d">${esc(d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' }))}</span><b translate="no">${esc(tt.t)}</b><i aria-hidden="true">+</i></summary><p translate="no">${esc(tt.x)}</p>${plus(mm) ? `<p class="mc-p2" translate="no">${esc(plus(mm))}</p>` : ''}<p class="mc-a2" translate="no">${esc(tt.a)}</p><p class="mc-src mono" translate="no">${esc(mm.s)}</p></details>`; }).join('')}</div>`;
  }
  rendre();
  document.addEventListener('tempo-langue', rendre);
  // passage de minuit, appli restée ouverte
  document.addEventListener('visibilitychange', () => { if (!document.hidden) rendre(); });
  window.TempoMot = { rendre, note, jour };
})();
