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
  // l'article de la semaine (articles.js) : un par semaine depuis le lundi 30 novembre 2026, 104 prévus sur 2 ans
  const AR = window.TEMPO_ARTICLES || [];
  const DEBUT = Date.UTC(2026, 10, 30);
  const semaine = (d) => Math.max(0, Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DEBUT) / (7 * 864e5)));
  const mots = (a) => [a.intro, ...a.parts.flatMap((x) => [x.h, ...x.p]), a.toi].join(' ').split(/\s+/).length;
  const minutes = (a) => Math.max(1, Math.round(mots(a) / 200)); // environ 200 mots par minute de lecture
  const corps = (a) => `${a.parts.map((x) => `<h3 class="ar-h" translate="no">${esc(x.h)}</h3>${x.p.map((p) => `<p translate="no">${esc(p)}</p>`).join('')}`).join('')}
    <div class="mc-a"><span class="mono">Pour toi</span><p translate="no">${esc(a.toi)}</p></div>
    <p class="mc-src mono"><span>Sources</span> · <span translate="no">${a.src.map(esc).join(' ; ')}</span></p>`;
  function articleHTML(auj) {
    if (!AR.length) return '';
    const w = semaine(auj), a = AR[w % AR.length], fr = lang() === 'fr';
    const prec = Array.from({ length: Math.min(w, AR.length - 1, 8) }, (_, i) => AR[(w - i - 1) % AR.length]);
    return `<section class="ar" aria-label="L’article de la semaine">
      <div class="sec-h"><span class="mono">L’article de la semaine</span><span class="mono">${minutes(a)} min de lecture</span></div>
      <span class="mc-cat mono"><i></i><span>${CAT[a.c] || ''}</span></span>
      <h2 class="ar-t" translate="no">${esc(a.t)}</h2>
      ${fr ? '' : '<p class="ar-fr mono">Article en français : la traduction arrive.</p>'}
      <p class="ar-intro" translate="no">${esc(a.intro)}</p>
      <details class="ar-d"><summary><span>Lire l’article</span><span class="mono">${minutes(a)} min</span></summary>${corps(a)}</details>
      ${prec.length ? `<div class="ar-prec"><p class="mono">Les articles précédents</p>${prec.map((x) => `<details class="mc-old"><summary><span class="mono mc-d">${minutes(x)} min</span><b translate="no">${esc(x.t)}</b><i aria-hidden="true">+</i></summary><p class="ar-intro" translate="no">${esc(x.intro)}</p>${corps(x)}</details>`).join('')}</div>` : ''}
    </section>`;
  }
  function rendre() {
    const auj = new Date(), n = jour(auj), m = note(n), t = txt(m);
    $('#mc-date').textContent = auj.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' });
    const avant = Array.from({ length: 6 }, (_, i) => { const d = new Date(auj.getTime() - (i + 1) * 864e5); return { d, m: note(n - i - 1) }; });
    const bas = $('#mc-jour'); // le mot du jour, en bas d'Aujourd'hui
    if (bas) { bas.hidden = false; bas.innerHTML = `<span class="mono">Le mot du coach</span><b translate="no">${esc(t.t)}</b><span class="mc-e" translate="no">${esc(t.x)}</span><span class="mc-l"><span>Lire la suite</span> <span class="arr" aria-hidden="true">→</span></span>`; }
    root.innerHTML = `
      <article class="mc">
        <span class="mc-cat mono"><i></i><span>${CAT[m.c] || ''}</span></span>
        <h1 class="hello mc-t" translate="no">${esc(t.t)}</h1>
        <p class="mc-x" translate="no">${esc(t.x)}</p>
        ${plus(m) ? `<div class="mc-p"><span class="mono">En détail</span><p translate="no">${esc(plus(m))}</p></div>` : ''}
        <div class="mc-a"><span class="mono">Pour toi</span><p translate="no">${esc(t.a)}</p></div>
        <p class="mc-src mono"><span>Source</span> · <span translate="no">${esc(m.s)}</span></p>
      </article>
      ${articleHTML(auj)}
      <div class="sec-h"><span class="mono">Les jours précédents</span><span class="mono">un mot par jour</span></div>
      <div class="mc-list">${avant.map(({ d, m: mm }) => { const tt = txt(mm); return `<details class="mc-old"><summary><span class="mono mc-d">${esc(d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' }))}</span><b translate="no">${esc(tt.t)}</b><i aria-hidden="true">+</i></summary><p translate="no">${esc(tt.x)}</p>${plus(mm) ? `<p class="mc-p2" translate="no">${esc(plus(mm))}</p>` : ''}<p class="mc-a2" translate="no">${esc(tt.a)}</p><p class="mc-src mono" translate="no">${esc(mm.s)}</p></details>`; }).join('')}</div>`;
  }
  rendre();
  document.addEventListener('tempo-langue', rendre);
  // passage de minuit, appli restée ouverte
  document.addEventListener('visibilitychange', () => { if (!document.hidden) rendre(); });
  window.TempoMot = { rendre, note, jour, semaine, minutes };
})();
