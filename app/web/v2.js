{
/* ================= Outils (repris de la v1) ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let S = 1;
const E = { out: 'cubic-bezier(.16,1,.3,1)', io: 'cubic-bezier(.7,0,.2,1)', back: 'cubic-bezier(.34,1.56,.64,1)' };
let calmeJusqua = 0; // après un glissement d'écran, les entrées animées sont jouées instantanément
const calme = () => RM || performance.now() < calmeJusqua;
const A = (el, kf, o = {}) => el ? el.animate(kf, { duration: calme() ? 1 : (o.d ?? 600) * S, delay: calme() ? 0 : (o.delay ?? 0) * S, easing: o.e || E.out, fill: o.fill || 'both' }) : null;
const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const rnd = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
let enterDelay = 0;
let jstate = (window.TempoVrai && window.TempoVrai.etat) || 'plan';
const JLABEL = { plan: 'plan en cours', noobj: 'sans objectif', deb: 'débutant sans montre' };

function splitLines(el) { if (el.dataset.split) return; el.dataset.split = 1; el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i).map((l) => `<span class="ln"><span>${l}</span></span>`).join(''); }
function splitWords(el) { if (el.dataset.split) return; el.dataset.split = 1; el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' '); }
function splitChars(el) { if (el.dataset.split) return; el.dataset.split = 1; el.innerHTML = [...el.textContent.trim()].map((c) => `<span class="ch"><span>${c}</span></span>`).join(''); }
const linesIn = (el, d = 0) => $$('.ln>span', el).forEach((s, i) => A(s, [{ transform: 'translateY(108%) rotate(2deg)' }, { transform: 'none' }], { d: 1000, delay: d + i * 95 }));
const wordsIn = (el, d = 0) => $$('.w', el).forEach((s, i) => A(s, [{ opacity: 0, transform: 'translateY(.4em)', filter: 'blur(5px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { d: 760, delay: d + i * 45 }));
const vertIn = (el, d = 0) => $$('.ch>span', el).forEach((s, i) => A(s, [{ transform: 'translateY(108%)' }, { transform: 'none' }], { d: 1100, delay: d + i * 110, e: 'cubic-bezier(.19,1,.22,1)' }));
function countTo(el, to, dec, delay, suf = '') {
  const t0 = performance.now() + delay * S, dur = 1300 * S;
  const fmt = (v) => v.toFixed(dec).replace('.', ',').replace('-', '−') + suf;
  if (RM) { el.textContent = fmt(to); return; }
  el.textContent = fmt(0);
  const step = (now) => { const p = Math.max(0, Math.min(1, (now - t0) / dur)); el.textContent = fmt(to * easeOutExpo(p)); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* GL : la Foulée, petite, liée à la disponibilité */
let glPending = null;
function mountGL(slot, kind, opts) { if (window.TempoGL && window.TempoGL.ready) window.TempoGL.mount(slot, kind, opts); else glPending = { slot, kind, opts }; }
addEventListener('tempo-gl-ready', () => { window.TempoGL.setSpeed(S); if (glPending && glPending.slot.closest('.screen.active')) window.TempoGL.mount(glPending.slot, glPending.kind, glPending.opts); glPending = null; });
const unmountGL = () => { glPending = null; window.TempoGL && window.TempoGL.unmount(); };

/* ================= Données d'exemple (mêmes notions que l'appli) ================= */
const V = window.TempoVrai || {};
// vraies données (app/src/v2) : séance du jour, six cases, dernières séances ; rien d'inventé quand elles manquent
const SEG = () => V.seg || [];
// Les six indicateurs de l'accueil actuel (core/accueil.ts) : Fraîcheur, Forme de fond, Hausse de charge, Cœur au repos, Jambes, Niveau
const CASES = V.cases || []
// Carte « Tes dernières séances » (ui/debrief.ts) : 7 séances jugées sur leur qualité, avec la raison
const DEBRIEF = V.debrief || []
// Sans objectif : pas de consigne à comparer, mais Tempo juge ce que la séance a stimulé, d'après ses propres données
const DEBRIEF_FREE = V.debrief || []
const FICHES = {
  dispo: () => (V.dispo ? { k: 'Disponibilité du jour', t: V.dispo.titre, b: `<div class="big">${V.dispo.score}<span style="font-size:1.5rem;letter-spacing:0"> / 100</span></div><p>${V.dispo.phrase}</p><div class="kv">${V.dispo.kv.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div><p class="src">Fraîcheur : modèle forme-fatigue (Banister 1975). Hausse de charge : 7 j / 28 j (Gabbett 2016, règle de terrain). VFC : Plews 2013, Vesterinen 2016.</p>` } : { k: 'Disponibilité du jour', t: 'Pas assez de données', b: '<p>Il faut quelques semaines de sorties pour estimer ta fraîcheur.</p>' }),
  renfo: () => { const P = window.TempoPlan, k = P && P.renfoKey ? P.renfoKey(P.NOW, P.TODAY) : null; return { k: 'Renfo dans le plan' + (k ? ' · ' + P.RF_MIN[k] + ' min' : ''), t: k ? P.RF_T[k] : 'Renfo', b: `<p>Les exercices, en images et expliqués, sont dans Muscu.</p><button type="button" class="pill" data-tab="muscu">Voir les exercices</button>` }; },
  // la séance du jour, structurée : envoi direct au calendrier COROS (serveur, essai à blanc d'abord) ou fichier .fit pour Garmin
  fit: () => { const M = V.montre, D = window.TempoDonnees || {}, O = (V.profil && V.profil.O) || {}, coros = D.connecte && D.connecte() && (O.brand === 'coros' || (V.reliees || []).includes('coros'));
    if (!M) return { k: 'Vers la montre', t: 'Pas de séance', b: '<p>Aucune séance de course à envoyer aujourd’hui.</p>' };
    return { k: 'Vers la montre', t: M.nom, b: `<p><span>La séance part avec ses étapes et ses allures : la montre t’annonce chaque bloc.</span></p>
      ${coros ? '<button type="button" class="pill" data-montre="coros">Envoyer sur ma COROS</button><p class="src"><span>Elle arrive dans le calendrier de l’appli COROS. Synchronise ta montre avant de partir.</span></p>' : ''}
      <button type="button" class="pill${coros ? ' ghost' : ''}" data-montre="fichier">Télécharger le fichier de la séance</button>
      <p class="mt-msg" id="mt-msg" role="status" aria-live="polite"></p>
      <p class="ex-h mono">Pour une montre Garmin</p>
      <ol class="nl-note"><li><span>Branche la montre à un ordinateur avec son câble.</span></li><li><span>Copie le fichier dans le dossier GARMIN, puis NewFiles.</span></li><li><span>Débranche : la séance est dans Entraînement › Entraînements.</span></li></ol>` }; },
  noplan: () => ({ k: 'Ton plan', t: 'Pourquoi pas encore de plan ?', b: `<p>Un plan se construit à rebours depuis une course. Sans elle, Tempo devrait inventer une date, une distance et un chrono : il ne le fait pas.</p><div class="kv"><span>La date</span><span>nombre de semaines</span><span>La distance</span><span>séances clés</span><span>Le chrono visé</span><span>facultatif, estimé sinon</span><span>Le lieu</span><span>météo probable</span><span>Tes disponibilités</span><span>jours, piste, biquotidien</span></div><p class="serif">En attendant, chaque sortie compte : Tempo garde ton profil à jour.</p><p class="src">Le plan est ensuite revu chaque lundi d'après tes séances.</p>` }),
  seance: () => { const x = V.seance || {}; return { k: (x.jour ? x.jour.charAt(0).toUpperCase() + x.jour.slice(1) : '') + (x.semaine ? ' · semaine ' + x.semaine : ''), t: x.t || 'Séance', b: `<div class="kv"><span>Distance</span><span>${x.km != null ? String(x.km).replace('.', ',') + ' km' : '—'}</span><span>Durée</span><span>${x.min ? x.min + ' min' : '—'}</span><span>Zone</span><span>${x.zone || '—'}</span><span>Cardio</span><span>${x.hr || '—'}</span></div><button type="button" class="pill ghost" data-tab="plan">Voir dans le plan</button>` }; },
};

/* ================= Construction ================= */
function buildProfile(el) { el.innerHTML = SEG().map((s) => `<span class="b ${s.k === 'w' ? 'w' : ''}" style="flex:${s.m};height:${s.k === 'w' ? 100 : s.k === 'e' ? 34 : 18}%"></span>`).join(''); }
function spark(seed, up) { let d = ''; for (let i = 0; i <= 10; i++) { const y = 14 - (up ? i * 0.9 : 4) - Math.sin(i + seed) * 2 - rnd(seed + i) * 2; d += (i ? 'L' : 'M') + (i * 4.4).toFixed(1) + ' ' + y.toFixed(1); } return `<svg class="spark" viewBox="0 0 44 18" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--ink)" stroke-width="1"/></svg>`; }
function buildSeance() {
  buildProfile($('#card-today .profile'));
  $('#etapes-today').innerHTML = SEG().map((s) => `<li class="${s.k}"><i></i><span><b>${s.t}</b> <span class="k">${s.m} min</span></span><span class="k">${s.s.replace(/^\d+ min /, '')}</span></li>`).join('');
}
document.addEventListener('tempo-plan-maj', buildSeance); // séance du jour changée dans Plan
function build() {
  buildSeance();
  $('#cases').innerHTML = CASES.map((c, i) => `<button type="button" class="case" data-case="${i}"><span class="cv" data-i="${i}">0</span><span class="ct">${c.t}</span><span class="ce"><i class="${c.e}"></i>${c.w}</span>${spark(i * 5, i % 2 === 0)}</button>`).join('');
  if ($('#debrief')) $('#debrief').innerHTML = DEBRIEF.map((x) => `<button type="button" class="dcard fam-${x.f}" role="listitem"><i class="card-band"></i><span class="din"><span class="dk">${x.d}</span><span class="dt">${x.t}</span><span class="dv">${x.v}</span><span class="verdict-w v-${x.vd}"><i></i>${x.w}</span><span class="dr">${x.r}</span></span></button>`).join('');
  if ($('#debrief-free')) $('#debrief-free').innerHTML = DEBRIEF_FREE.map((x) => `<button type="button" class="dcard fam-${x.f}" role="listitem"><i class="card-band"></i><span class="din"><span class="dk">${x.d}</span><span class="dt">${x.t}</span><span class="dv">${x.v}</span><span class="verdict-w v-${x.vd}"><i></i>${x.w}</span><span class="dr">${x.r}</span></span></button>`).join('');
  // fiches
  document.addEventListener('click', (e) => {
    const f = e.target.closest('[data-fiche]'); if (f) { const F = FICHES[f.dataset.fiche](); openSheet(F.k, F.t, F.b); return; }
    const c = e.target.closest('.case'); if (c) { const x = CASES[+c.dataset.case]; openSheet(x.t, x.w.charAt(0).toUpperCase() + x.w.slice(1), `<div class="big">${fmtCase(x)}</div><p>${x.dit}</p><div class="kv">${x.kv.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div><p class="serif">${x.c}</p>${x.ex ? `<div class="ex"><p class="ex-h mono">C’est quoi ?</p><p>${x.ex.quoi}</p><p class="ex-h mono">Comment lire le chiffre</p><ul>${x.ex.lire.map((l) => `<li>${l}</li>`).join('')}</ul><p class="ex-h mono">Pourquoi ça compte</p><p>${x.ex.pourquoi}</p></div>` : ''}<p class="src">${x.src}</p>`); return; }
    const js = e.target.closest('[data-jstate]'); if (js) { setJState(js.dataset.jstate); return; }
    if (e.target.closest('#mini-state')) { const o = ['plan', 'noobj', 'deb']; setJState(o[(o.indexOf(jstate) + 1) % 3]); return; }
    const gc = e.target.closest('.gchip'); if (gc) { const on = gc.getAttribute('aria-pressed') !== 'true'; $$('.gchip', gc.parentElement).forEach((b) => b.setAttribute('aria-pressed', on && b === gc)); return; }
    const mt = e.target.closest('[data-montre]'); if (mt) { versMontre(mt); return; }
    if (e.target.closest('[data-retour]')) { if (window.TempoRetour && TempoRetour.taille) TempoRetour.arriere(); else go('jour'); return; }
    const t = e.target.closest('[data-tab]'); if (t) { go(t.dataset.tab); return; }
    if (e.target.closest('#sheet-close') || e.target.closest('#scrim')) closeSheet();
  });
  // étapes : la carte s'ouvre
  const more = $('#card-today .card-more'), list = $('#etapes-today');
  more.addEventListener('click', () => {
    const open = more.getAttribute('aria-expanded') !== 'true';
    more.setAttribute('aria-expanded', open);
    if (open) {
      list.hidden = false; const h = list.scrollHeight;
      A(list, [{ height: '0px' }, { height: h + 'px' }], { d: 600, e: E.io, fill: 'none' });
      $$('li', list).forEach((li, i) => A(li, [{ opacity: 0, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'none' }], { d: 500, delay: 120 + i * 50 }));
    } else {
      const h = list.offsetHeight;
      A(list, [{ height: h + 'px' }, { height: '0px' }], { d: 450, e: E.io, fill: 'none' }).onfinish = () => { list.hidden = true; };
    }
  });
}
const fmtCase = (x) => x.txt != null ? String(x.txt).replace(/^-/, '−') : (x.pre || '') + x.v.toFixed(x.dec).replace('.', ',') + (x.suf || '');

async function versMontre(b) {
  const D = window.TempoDonnees, m = $('#mt-msg'), dire = (t) => { if (m) m.textContent = t; };
  if (b.dataset.montre === 'coros') {
    b.disabled = true; dire('Envoi…');
    const r = await D.envoyerCoros(); dire(r.ok ? 'Séance envoyée dans ton calendrier COROS.' : r.erreur); b.disabled = r.ok; return;
  }
  const f = D.fichierSeance(); if (!f) { dire('Pas de séance à enregistrer.'); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([f.octets], { type: 'application/octet-stream' })); a.download = f.nom;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
  dire('Fichier enregistré dans tes téléchargements : ' + f.nom);
}

/* ================= Fiche (feuille du bas) =================
   Une seule ouverture pour tous les écrans (window.TempoFiche). La croix reste en haut pendant le défilement ;
   la poignée se tire vers le bas ; « retour » du téléphone referme (retour.js). */
let lastFocus = null, jeton = null, fermeture = null;
function openSheet(k, t, body) {
  const sh = $('#sheet'), sc = $('#scrim'), deja = !sh.hidden && !fermeture;
  if (fermeture) { fermeture.onfinish = null; fermeture = null; sh.getAnimations({ subtree: true }).forEach((a) => a.cancel()); sc.getAnimations().forEach((a) => a.cancel()); }
  $('#sheet-k').textContent = k; $('#sheet-t').textContent = t; $('#sheet-b').innerHTML = body;
  if (!deja) lastFocus = document.activeElement;
  sh.hidden = false; sc.hidden = false; sh.scrollTop = 0; sh.style.transform = '';
  if (!jeton && window.TempoRetour) jeton = TempoRetour.ouvre(() => { jeton = null; closeSheet(); });
  if (!deja) {
    A(sc, [{ opacity: 0 }, { opacity: 1 }], { d: 300 });
    A(sh, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { d: 480, e: 'cubic-bezier(.2,.9,.25,1)', fill: 'backwards' });
  }
  // les premiers blocs seulement : une longue liste n'attend pas son tour
  $$('#sheet-b > *', sh).slice(0, 8).forEach((el, i) => A(el, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { d: 500, delay: (deja ? 0 : 120) + i * 45 }));
  $('#sheet-close').focus({ preventScroll: true });
}
function closeSheet() {
  const sh = $('#sheet'), sc = $('#scrim'); if (sh.hidden || fermeture) return;
  if (jeton) { const j = jeton; jeton = null; TempoRetour.ferme(j); }
  const de = sh.style.transform || 'none';
  A(sc, [{ opacity: 1 }, { opacity: 0 }], { d: 260 });
  fermeture = A(sh, [{ transform: de }, { transform: 'translateY(100%)' }], { d: 300, e: E.io });
  fermeture.onfinish = () => { fermeture = null; sh.hidden = true; sc.hidden = true; sh.style.transform = ''; sh.getAnimations({ subtree: true }).forEach((a) => a.cancel()); sc.getAnimations().forEach((a) => a.cancel()); if (window.TempoRetour) TempoRetour.inertie(); if (lastFocus && lastFocus.isConnected && lastFocus.focus) lastFocus.focus({ preventScroll: true }); };
}
window.TempoFiche = { ouvrir: openSheet, fermer: closeSheet };
{ // tirer la fiche vers le bas
  const h = $('#sheet-h'), sh = $('#sheet'); let y0 = null, dy = 0;
  h.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; h.setPointerCapture(e.pointerId); });
  h.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`; });
  const fin = () => { if (y0 == null) return; y0 = null; if (dy > 80) closeSheet(); else { sh.style.transform = ''; if (dy) A(sh, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { d: 250, fill: 'none' }); } };
  h.addEventListener('pointerup', fin); h.addEventListener('pointercancel', fin);
  // le focus tourne dans la fiche tant qu'elle est ouverte
  sh.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return; const L = $$('button,a[href],input,select,summary,[tabindex="0"]', sh).filter((x) => !x.disabled && x.offsetParent); if (!L.length) return;
    const p = L[0], d = L[L.length - 1];
    if (e.shiftKey && document.activeElement === p) { e.preventDefault(); d.focus(); } else if (!e.shiftKey && document.activeElement === d) { e.preventDefault(); p.focus(); }
  });
}
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

/* ================= Entrées d'écran ================= */
let io = null;
const seen = new WeakSet();
function watchReveals(screen) {
  io && io.disconnect();
  io = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (!en.isIntersecting || seen.has(en.target)) return;
    seen.add(en.target); const el = en.target;
    A(el, [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { d: 900 });
    if (el.classList.contains('k-words')) wordsIn(el, 120);
    if (el.id === 'cases') $$('.case', el).forEach((c, i) => {
      const x = CASES[i], v = $('.cv', c);
      A(c, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { d: 600, delay: 120 + i * 70 });
      if (x.txt != null && !/^[−+-]?\d/.test(x.txt)) v.textContent = x.txt; else { setTimeout(() => countTo(v, x.v, x.dec, 0, x.suf || ''), (200 + i * 70) * S); setTimeout(() => { v.textContent = fmtCase(x); }, (1600 + i * 70) * S); }
      const p = $('.spark path', c); const L = p.getTotalLength(); p.style.strokeDasharray = L; A(p, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { d: 1000, delay: 300 + i * 70 });
    });
    extraReveal(el);
    if (el.classList.contains('debrief')) $$('.dcard', el).forEach((c, i) => A(c, [{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], { d: 800, delay: 100 + i * 70 }));
  }), { root: screen, threshold: 0.15 });
  $$('.reveal', screen).forEach((el) => { seen.delete(el); el.style.opacity = 0; io.observe(el); });
}
const SCREENS = {
  jour: {
    enter(el) {
      const d = enterDelay;
      A($('.top', el), [{ opacity: 0 }, { opacity: 1 }], { d: 600, delay: d });
      linesIn($('.hello', el), d + 50);
      vertIn($('.dispo-num', el), d + 350);
      A($('.dispo-etat', el), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { d: 700, delay: d + 650 });
      $$('.dispo-side > .mono, .dispo-side > .body-s, .why', el).forEach((x, i) => A(x, [{ opacity: 0 }, { opacity: 1 }], { d: 600, delay: d + 700 + i * 80 }));
      // la batterie se remplit jusqu'au vrai score
      const sc = Math.max(0, Math.min(100, parseFloat($('.dispo-num', el)?.textContent) || 0));
      A($('.batt-fill', el), [{ width: '0%' }, { width: sc + '%' }], { d: 1400, delay: d + 800, e: E.io });
      mountGL($('#gl-jour'), 'stride', { tension: jstate === 'deb' ? 0.5 : 0.78 });
      $$('.goal-btn', el).forEach((c) => A(c, [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { d: 900, delay: d + 500 }));
      const card = $('#card-today');
      A(card, [{ opacity: 0, transform: 'translateY(40px) scale(.98)' }, { opacity: 1, transform: 'none' }], { d: 1000, delay: d + 900 });
      A($('.card-band', card), [{ transform: 'scaleX(0)' }, { transform: 'none' }], { d: 900, delay: d + 1100, e: E.io });
      A($('.card-t', card), [{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(10px)' }, { clipPath: 'inset(0 0 0 0)', transform: 'none' }], { d: 900, delay: d + 1200 });
      $$('.profile .b', card).forEach((b, i) => A(b, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { d: 700, delay: d + 1400 + i * 60, e: E.back }));
      A($('.renfo-line', card), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { d: 700, delay: d + 1600 });
      A($('.mini-card', el), [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { d: 900, delay: d + 1300 });
      $$('.sec-h:not(.reveal), .link-row', el).forEach((x, i) => A(x, [{ opacity: 0 }, { opacity: 1 }], { d: 600, delay: d + 850 + i * 200 }));
      watchReveals(el);
    },
    leave() { unmountGL(); }
  }
};

/* ================= Écrans 02 à 07 ================= */
const fr1 = (n, d = 0) => n.toFixed(d).replace('.', ',');
const famOf = { e: 'facile', q: 'seuil', v: 'vo2', l: 'longue', r: 'repos' };
const WEEKS_PLAN = {
  5: { km: '54 km · 5 sorties', days: [
    ['L', 16, 'Footing', 'fait · 5:24/km', 8, 'e', 'ok', 'Dans la cible', ''],
    ['M', 17, 'VMA 10 × 400 m', 'fait · 4:58/km de moyenne', 10.2, 'v', 'ok', 'Dans la cible', 'Renfo'],
    ['M', 18, 'Repos', '', 0, 'r', '', '', 'Renfo'],
    ['J', 19, 'Tempo 2 × 15 min', 'fait · 4:31/km', 14.1, 'q', 'ok', 'Dans la cible', ''],
    ['V', 20, 'Footing', 'manqué', 0, 'e', 'mid', 'Manquée', ''],
    ['S', 21, 'Repos', '', 0, 'r', '', '', ''],
    ['D', 22, 'Sortie longue progressive', 'fait · 5:02/km', 24, 'l', 'ok', 'Dans la cible', '']] },
  6: { km: '68,5 km · 6 sorties', days: [
    ['L', 23, 'Endurance et lignes droites', 'fait · 5:02/km, trop vite', 8, 'e', 'mid', 'À côté', '', 'Le but était de rester à 5:20 : la vitesse sert aux lignes droites, pas au footing.'],
    ['M', 24, 'Fractionné 6 × 1000 m', 'fait · répétitions à ±3 s', 12, 'v', 'ok', 'Dans la cible', 'Renfo', 'Développe la VO2 max ; les 1000 m à 3:34 sont ton allure I (VDOT 54,8).'],
    ['M', 25, 'Repos', 'renfo 20 min fait', 0, 'r', '', '', 'Renfo', 'Une journée sans course après le fractionné : la fatigue récente redescend.'],
    ['J', 26, 'Endurance fondamentale', 'fait · 5:12/km', 10, 'e', 'ok', 'Dans la cible', '', 'Du volume facile : il construit l\'endurance sans ajouter de fatigue.'],
    ['V', 27, 'Footing récupération', 'fait · 5:31/km', 7.3, 'e', 'ok', 'Dans la cible', '', 'Délier les jambes avant le seuil de samedi.'],
    ['S', 28, 'Seuil 3 × 10 min', 'aujourd\'hui · 3:55/km', 13.2, 'q', 'today', 'Prévu', 'Renfo', 'On passe de 25 à 30 min au seuil : c\'est l\'allure qui porte le marathon.'],
    ['D', 29, 'Sortie longue', 'prévue · 5:15/km, fin à l\'allure marathon', 18, 'l', 'p', 'Prévu', '', 'L\'endurance du marathon. Les 3 derniers km à 4:37 habituent les jambes à l\'allure visée.']] },
  7: { km: '73 km · 6 sorties', days: [
    ['L', 30, 'Footing', 'prévu · 5:25/km', 8, 'e', 'p', 'Prévu', ''],
    ['M', 1, 'Seuil 4 × 8 min', 'prévu · 3:55/km', 13, 'q', 'p', 'Prévu', 'Renfo'],
    ['M', 2, 'Repos', '', 0, 'r', '', '', 'Renfo'],
    ['J', 3, 'Endurance fondamentale', 'prévu · 5:15/km', 12, 'e', 'p', 'Prévu', ''],
    ['V', 4, 'Footing récupération', 'prévu · 5:30/km', 7, 'e', 'p', 'Prévu', ''],
    ['S', 5, 'Côtes 8 × 1 min', 'prévu', 11, 'v', 'p', 'Prévu', ''],
    ['D', 6, 'Sortie longue', 'prévu · 22 km à 5:15/km', 22, 'l', 'p', 'Prévu', '']] }
};
let curWeek = 6;
function renderWeek(dir) {
  return; // semaine d'exemple du prototype : l'écran Plan est rendu par plan.js avec le vrai plan
  const W = WEEKS_PLAN[curWeek];
  $('#wk-k').textContent = `Semaine ${curWeek} sur 25` + (curWeek === 6 ? ' · cette semaine' : curWeek < 6 ? ' · passée' : ' · à venir');
  $('#wk-km').textContent = W.km;
  const max = 24;
  $('#wk-bar').innerHTML = W.days.map((d) => `<i class="${d[5] === 'q' || d[5] === 'v' ? 'q' : ''} ${d[6] === 'p' || d[6] === 'today' ? 'p' : ''}" style="height:${d[4] ? Math.max(8, d[4] / max * 100) : 3}%"></i>`).join('');
  $('#days').innerHTML = W.days.map((d, i) => {
    const [dl, dn, t, s, km, f, st, w, renfo, why] = d;
    const rep = f === 'r';
    const stC = st === 'ok' ? 'ok' : st === 'mid' ? 'mid' : 'p';
    return `<li><button type="button" class="dc fam-${famOf[f]} ${rep ? 'repos' : ''} ${st === 'today' ? 'today' : ''}" aria-expanded="false" data-i="${i}">
      <span class="dd">${dl}<b>${dn}</b></span>
      <span><span class="dt2">${t}</span>${s ? `<span class="ds">${s}</span>` : ''}${renfo ? `<span class="chips2"><span class="chip2 r">+ Renfo 20 min</span></span>` : ''}</span>
      <span class="dk2">${km ? `<span class="km2">${fr1(km, km % 1 ? 1 : 0)} km</span>` : ''}${w ? `<span class="st2"><i class="${stC}"></i>${w}</span>` : ''}</span>
      ${why ? `<span class="why2" hidden><b>Pourquoi</b> — ${why}</span>` : ''}
    </button></li>`;
  }).join('');
  const dx = dir ? dir * 40 : 0;
  $$('#days li').forEach((li, i) => A(li, [{ opacity: 0, transform: `translateX(${dx}px) translateY(${dir ? 0 : 18}px)` }, { opacity: 1, transform: 'none' }], { d: 650, delay: 80 + i * 55 }));
  $$('#wk-bar i').forEach((b, i) => A(b, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { d: 700, delay: i * 50, e: E.back }));
  A($('.wk-km'), [{ opacity: 0, transform: `translateX(${dx * 0.5}px)` }, { opacity: 1, transform: 'none' }], { d: 500 });
}
function buildPlan() {
  $('#wk-prev').addEventListener('click', () => { if (curWeek > 5) { curWeek--; renderWeek(-1); } });
  $('#wk-next').addEventListener('click', () => { if (curWeek < 7) { curWeek++; renderWeek(1); } });
  $('#days').addEventListener('click', (e) => {
    const b = e.target.closest('.dc'); if (!b) return;
    const w = $('.why2', b); if (!w) return;
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open); w.hidden = !open;
    if (open) A(w, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { d: 450 });
  });
  document.addEventListener('click', (e) => { const s = e.target.closest('.sw-t'); if (s) s.setAttribute('aria-checked', s.getAttribute('aria-checked') !== 'true'); });
}

// Muscu
const EXOS = [
  ['Squat goblet', 'haltère contre la poitrine', '4 × 6', '24 kg', '+2'],
  ['Fente bulgare', 'pied arrière sur un banc', '3 × 8', '2 × 10 kg', ''],
  ['Soulevé de terre roumain', 'barre, dos neutre', '3 × 8', '50 kg', '+2,5'],
  ['Mollet à une jambe', 'sur une marche, lent', '3 × 12', '+10 kg', ''],
  ['Planche latérale', 'chaque côté', '3 × 40 s', '', '']
];
function buildMuscu() {
  $('#exos').innerHTML = EXOS.map(([n, s, sr, ch, up], i) => `<li><span class="n">${i + 1}</span><span><b>${n}</b><small>${s}</small></span><span class="ser">${sr}${ch ? ` · ${ch}` : ''}${up ? ` <em>${up}</em>` : ''}</span></li>`).join('');
  const V = [['Quadriceps', 9, 8, 10], ['Ischios', 6, 6, 8], ['Fessiers', 8, 6, 10], ['Mollets', 6, 6, 9], ['Tronc', 9, 6, 10]];
  $('#vol').innerHTML = V.map(([n, v, lo, hi]) => `<div class="vr"><span>${n}</span><span class="vt"><i style="width:${v * 8}%"></i><b style="left:${lo * 8}%"></b><b style="left:${hi * 8}%"></b></span><span class="vv">${v}</span></div>`).join('') + '<p class="mono" style="margin:0">Traits rouges : la fourchette visée pour un coureur (règle de terrain).</p>';
  const R = [['Squat goblet', 29, 'kg', '+2 kg ce mois', 1], ['Soulevé roumain', 63, 'kg', '+3 kg ce mois', 1], ['Fente bulgare', 25, 'kg', 'stable', 0], ['Hip thrust', 92, 'kg', '+5 kg ce mois', 1]];
  $('#recs').innerHTML = R.map(([n, v, u, d, up]) => `<div><div class="rv"><span class="cnt2" data-to="${v}">0</span><small>${u}</small></div><div class="rl">${n}</div><div class="rd ${up ? 'up' : ''}">${d}</div></div>`).join('');
  const B = [['Sem. 1', 70], ['Sem. 2', 80], ['Sem. 3 · ici', 90, 'now'], ['Décharge', 55, 'dl']];
  $('#bloc').innerHTML = B.map(([l, h, c]) => `<div class="bw ${c || ''}"><i style="height:${h}%"></i><span>${l}</span></div>`).join('');
}

// Nutrition
const MEALS = [
  ['Avant la séance · 06:45', ['Tartines, confiture', 'Banane, compote'], [55, 6, 3]],
  ['Après la séance · 09:00', ['Skyr, granola, fruits rouges', 'Omelette, pain complet'], [60, 32, 10]],
  ['Déjeuner · 12:30', ['Riz, poulet, courgettes', 'Quinoa, pois chiches, feta'], [95, 38, 18]],
  ['Collation · 16:30', ['Pain d\'épices, yaourt', 'Fruits secs, fromage blanc'], [45, 12, 6]],
  ['Dîner · 19:30', ['Pâtes complètes, saumon, épinards', 'Patate douce, lentilles corail'], [110, 36, 22]]
];
function buildNutrition() {
  const M = [
    ['Glucides', 340, 476, 'g', 3, 10, 'g/kg', '5 – 7 g/kg · journée modérée', [3, 5, 7, 10]],
    ['Protéines', 82, 136, 'g', 1, 2.5, 'g/kg', '1,2 – 2,0 g/kg · 4 prises', [1, 1.2, 2, 2.5]]
  ];
  $('#macros').innerHTML = M.map(([t, lo, hi, u, a, b, uu, note, ticks]) => {
    const pos = (v) => ((v - a) / (b - a)) * 100;
    const loK = lo / 68, hiK = hi / 68;
    return `<div class="mac"><div class="mh"><span class="mt">${t}</span><span class="mv">${lo}–${hi}<small>${u}</small></span></div>
      <div class="mr"><span class="band ${t === 'Glucides' ? 'acc2' : ''}" style="left:${pos(loK)}%;width:${pos(hiK) - pos(loK)}%"></span>${ticks.map((k) => `<i class="tk" style="left:${pos(k)}%"></i>`).join('')}</div>
      <div class="mm">${note}</div></div>`;
  }).join('');
  $('#meals').innerHTML = MEALS.map(([k, ideas, [g, p, l]], i) => {
    const tot = g + p + l;
    return `<div class="meal" role="listitem" data-i="${i}" data-alt="0"><span class="mk">${k}</span><span class="mtt">${ideas[0]}</span>
      <span class="mb"><i class="g" style="width:${g / tot * 100}%"></i><i class="p" style="width:${p / tot * 100}%"></i><i class="l" style="width:${l / tot * 100}%"></i></span>
      <span class="mx"><span>G ${g} g</span><span>P ${p} g</span><span>L ${l} g</span></span>
      <button type="button" class="other"><i aria-hidden="true">↻</i>Autre idée</button></div>`;
  }).join('');
  $('#meals').addEventListener('click', (e) => {
    const b = e.target.closest('.other'); if (!b) return;
    const m = b.closest('.meal'), i = +m.dataset.i, alt = 1 - +m.dataset.alt;
    m.dataset.alt = alt;
    const t = $('.mtt', m);
    A(t, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }], { d: 250, fill: 'none' }).onfinish = () => { t.textContent = MEALS[i][1][alt]; A(t, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { d: 450 }); };
  });
  const ev = [[0, 'eau', 'w'], [20, 'eau', 'w'], [45, 'gel 25 g', ''], [60, 'eau', 'w'], [75, 'gel 25 g', ''], [90, 'eau', 'w']];
  let f = '<span class="ax"></span>';
  for (let m = 0; m <= 95; m += 15) f += `<span class="tick" style="left:${m / 95 * 100}%"></span><span class="tl" style="left:${m / 95 * 100}%">${m}′</span>`;
  f += ev.map(([m, t, w]) => `<span class="ev" style="left:${Math.max(4, m / 95 * 100)}%"><span>${t}</span><i class="${w}"></i></span>`).join('');
  $('#fuel').innerHTML = f;
  const W7 = [['S', 6, 'modérée'], ['D', 8, 'élevée'], ['L', 4, 'légère'], ['M', 6, 'modérée'], ['M', 4, 'légère'], ['J', 5, 'modérée'], ['V', 4, 'légère']];
  $('#week7').innerHTML = W7.map(([d, g, c], i) => `<div class="d7 ${g >= 7 ? 'hi' : ''}"><span class="c"><i style="height:${g / 10 * 100}%"></i></span><b>${g}</b><span>${d}</span></div>`).join('') + '';
}

// Progrès
const WEEKS16 = [];
for (let w = 0; w < 16; w++) {
  const days = [];
  for (let d = 0; d < 7; d++) {
    const r = rnd(w * 7 + d);
    let km = 0, q = false;
    if (d === 2 || (d === 4 && r < 0.35)) km = 0;
    else if (d === 6) km = Math.min(30, 12 + w * 0.9);
    else if (d === 1 || (d === 5 && w > 3)) { km = 9 + r * 4; q = true; }
    else km = 6 + r * 5;
    if (w === 15 && d > 4) km = 0;
    days.push({ w, d, km: Math.round(km * 10) / 10, q });
  }
  WEEKS16.push(days);
}
const DAYN = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
function fpHover2(c, e) {
  const tip = $('#fp-tip2'), slot = $('#gl-progres');
  if (!c) { tip.style.opacity = 0; return; }
  const r = slot.getBoundingClientRect(), k = r.width / slot.clientWidth || 1;
  tip.textContent = `S${33 + c.w} · ${DAYN[c.d]} · ${c.km ? fr1(c.km, 1) + ' km' : 'repos'}${c.q && c.km ? ' · qualité' : ''}`;
  tip.style.left = (e.clientX - r.left) / k + 'px'; tip.style.top = (e.clientY - r.top) / k + 'px'; tip.style.opacity = 1;
}
function buildProgres() {
  const T = window.TEMPO_A;
  if (!T) {
    $$('#s-progres > :not(header):not(.seg)').forEach((n) => { n.hidden = true; });
    $('#s-progres .seg').hidden = true;
    $('#s-progres').insertAdjacentHTML('beforeend', '<div class="empty-card"><p><span>Ton niveau et tes progrès se calculent sur des sorties mesurées : montre, fichier .fit ou archive Strava.</span> <span>Les sorties notées à la main restent dans ta liste, sans niveau inventé.</span></p><button type="button" class="pill" data-ob-goto="montre">Relier une montre</button><button type="button" class="pill ghost" data-strava>Importer Strava</button><button type="button" class="pill ghost" data-histo>Toutes tes séances</button></div>');
    return;
  }
  // niveau (VDOT) des 12 derniers mois : enveloppe des meilleures séances, core/analyse
  const v = (T.env || []).slice(-12).map((x) => x.v);
  if (v.length >= 2) {
    const lo = Math.floor(Math.min(...v)) - 0.5, hi = Math.ceil(Math.max(...v)) + 0.5;
    const X = (i) => 4 + i * (222 / (v.length - 1)), Y = (x) => 70 - (x - lo) / (hi - lo) * 60;
    const d = v.map((x, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1)).join('');
    const g = [Math.ceil(lo), Math.round((lo + hi) / 2), Math.floor(hi)];
    $('#pg-chart').innerHTML = `<path d="${g.map((y) => `M0 ${Y(y).toFixed(1)}H230`).join('')}" stroke="var(--line)"/>${g.map((y) => `<text x="230" y="${(Y(y) - 3).toFixed(1)}" text-anchor="end" font-size="9" font-family="IBM Plex Mono" fill="var(--grey)">${y}</text>`).join('')}<path class="dl" d="${d}" fill="none" stroke="var(--ink)" stroke-width="1.6"/><circle cx="${X(v.length - 1).toFixed(1)}" cy="${Y(v[v.length - 1]).toFixed(1)}" r="3.2" fill="var(--acc)"/>`;
  } else $('#pg-chart').innerHTML = '';
  // temps estimés : scénario « Réaliste » de core/analyse (Daniels jusqu'au semi, marathon corrigé par le volume)
  const H0 = ((T.proj || []).find((p) => p.name === 'Réaliste') || (T.proj || [])[0] || {}).h;
  const h0 = H0 ? H0[0] : null;
  const hms = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
  const E2 = h0 ? [['5 km', h0.t5], ['10 km', h0.t10], ['Semi', h0.semi], ['Marathon', h0.mar]].filter(([, s]) => s > 0).map(([l, s]) => [l, hms(s), s, s * 0.975, s * 1.025]) : [];
  $('#est').innerHTML = E2.map(([l, t, s, lo, hi, g]) => { const sp = s * 0.06, sc = (x) => ((x - (s - sp)) / (2 * sp)) * 100; return `<div class="er ${g ? 'gl' : ''}"><span class="el">${l}</span><span class="rg"><i style="left:${sc(lo).toFixed(1)}%;width:${(sc(hi) - sc(lo)).toFixed(1)}%"></i><b style="left:50%"></b></span><span class="et">${t}</span></div>`; }).join('');
  $('#s-progres .seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $$('#s-progres .seg button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); }); });
}

// Moi
function buildMoi() {
  // langue de l'appli (app/src/v2/langue.ts, clé coach-lang)
  const mark = () => $$('[data-langue]').forEach((b) => b.setAttribute('aria-pressed', String(window.TempoLangue && b.dataset.langue === window.TempoLangue.lang)));
  mark(); document.addEventListener('click', (e) => { const b = e.target.closest('[data-langue]'); if (b && window.TempoLangue) { window.TempoLangue.choisir(b.dataset.langue); mark(); } });
  const S2 = V.services || [];
  // une ligne = un bouton qui dit ce qu'il fait (avant : un interrupteur qui ouvrait une page)
  $('#services').innerHTML = S2.map(([n, s, on]) => `<li class="li-b"><button type="button" class="tg-b" ${n === 'Nolio' ? 'data-nolio' : n === 'Strava' ? 'data-strava' : n === 'Fichiers .fit' ? 'data-fichiers' : 'data-ob-goto="montre"'}><span><b translate="no">${n}</b><small>${s}</small></span><span class="tg-a${on ? ' on' : ''}">${n === 'Fichiers .fit' ? 'Ajouter' : n === 'Strava' ? (on ? 'Réimporter' : 'Importer') : on ? 'Gérer' : 'Relier'}</span></button></li>`).join('');
  // groupes et défis : pas encore branchés dans la V2, la carte est masquée (app/src/v2/ecrans.ts)
}
FICHES.bilan = () => ({ k: 'Ton bilan', t: 'Chiffré sur ce téléphone', b: `<p>Ton bilan de santé est chiffré ici, avec ton code de secours. Le serveur ne garde qu'un bloc illisible.</p><div class="kv"><span>Blessures</span><span>aucune en cours</span><span>Sommeil</span><span>7 h</span><span>Temps disponible</span><span>6 h / sem.</span><span>Objectif poids</span><span>maintien</span></div><p class="serif">Tes réponses changent le plan : volume de départ, repos, renfo.</p><p class="src">Questions et effets : core/anamnese.ts.</p>` });

const countIn = (root, delay) => $$('.cnt2', root).forEach((el, i) => countTo(el, +el.dataset.to, 0, delay + i * 80));
Object.assign(SCREENS, {
  plan: {
    enter(el) {
      const d = enterDelay;
      linesIn($('.goal-t', el), d + 100);
      vertIn($('.goal-n', el), d + 250);
      $$('.goal-kv > div', el).forEach((x, i) => A(x, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { d: 600, delay: d + 500 + i * 100 }));
      $$('.ph-b i', el).forEach((b, i) => A(b, [{ transform: 'scaleX(0)', transformOrigin: 'left' }, { transform: 'none', transformOrigin: 'left' }], { d: 700, delay: d + 500 + i * 120, e: E.io }));
      A($('.ph-now', el), [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { d: 600, delay: d + 1100 });
      watchReveals(el);
    }
  },
  muscu: {
    enter(el) {
      const d = enterDelay;
      linesIn($('.hello', el), d + 50);
      A($('#muscu-card'), [{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }], { d: 900, delay: d + 300 });
      $$('#exos li').forEach((li, i) => A(li, [{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none' }], { d: 600, delay: d + 650 + i * 70 }));
      watchReveals(el);
    }
  },
  nutrition: {
    enter(el) {
      const d = enterDelay;
      linesIn($('.hello', el), d + 50);
      $$('.mac .band', el).forEach((b, i) => A(b, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { d: 900, delay: d + 500 + i * 150, e: E.io }));
      $$('.mac', el).forEach((m, i) => A(m, [{ opacity: 0 }, { opacity: 1 }], { d: 600, delay: d + 350 + i * 120 }));
      $$('.meal', el).forEach((m, i) => A(m, [{ opacity: 0, transform: 'translateX(50px)' }, { opacity: 1, transform: 'none' }], { d: 800, delay: d + 700 + i * 80 }));
      watchReveals(el);
    }
  },
  progres: {
    enter(el) {
      const d = enterDelay;
      vertIn($('.pg-n', el), d + 100);
      A($('.pg-t', el), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { d: 700, delay: d + 500 });
      $$('#pg-chart .dl').forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = L; A(p, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { d: 1600, delay: d + 600, e: 'cubic-bezier(.45,0,.2,1)' }); });
      watchReveals(el);
    }
  },
  moi: {
    enter(el) {
      const d = enterDelay;
      A($('.me-av', el), [{ transform: 'scale(0)' }, { transform: 'none' }], { d: 800, delay: d + 100, e: E.back });
      A($('.me-n', el), [{ opacity: 0, transform: 'translateX(-20px)' }, { opacity: 1, transform: 'none' }], { d: 800, delay: d + 250 });
      A($('.bilan', el), [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { d: 900, delay: d + 450 });
      watchReveals(el);
    }
  }
});
// révélations propres à ces écrans
const extraReveal = (el) => {
  if (el.id === 'vol') $$('.vt i', el).forEach((b, i) => A(b, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { d: 900, delay: 150 + i * 90, e: E.io }));
  if (el.id === 'recs') countIn(el, 150);
  if (el.id === 'bloc') $$('.bw i', el).forEach((b, i) => A(b, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { d: 800, delay: 150 + i * 120, e: E.back }));
  if (el.id === 'fuel') $$('.ev', el).forEach((x, i) => A(x, [{ opacity: 0, transform: 'translate(-50%,-12px)' }, { opacity: 1, transform: 'translate(-50%,0)' }], { d: 600, delay: 200 + i * 110, e: E.back }));
  if (el.id === 'week7') $$('.c i', el).forEach((b, i) => A(b, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { d: 700, delay: 150 + i * 70, e: E.back }));
  if (el.id === 'est') $$('.rg i', el).forEach((b, i) => A(b, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { d: 900, delay: 150 + i * 100 }));
  if (el.classList.contains('defi')) $$('.podium i', el).forEach((b, i) => A(b, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { d: 800, delay: 200 + i * 70, e: E.back }));
};
buildPlan(); buildMuscu(); buildNutrition(); buildProgres(); buildMoi();

/* ================= Navigation ================= */
// cinq rubriques dans la barre du bas ; Moi, le mot du coach et Feedback s'ouvrent par-dessus la dernière rubrique vue
const TABS = { jour: 'Aujourd\'hui', plan: 'Plan', progres: 'Progrès', muscu: 'Muscu', nutrition: 'Nutrition', moi: 'Moi', coach: 'Le mot du coach', feedback: 'Feedback' };
const PAR_DESSUS = { moi: 1, coach: 1, feedback: 1 };
let rubrique = 'jour';
/** « retour » du téléphone : page ouverte par-dessus › rubrique › Aujourd'hui › sortie de l'appli. */
function chemin(id) {
  if (!window.TempoRetour) return;
  const L = []; if (!PAR_DESSUS[id]) rubrique = id;
  if (rubrique !== 'jour') L.push(() => go('jour'));
  if (PAR_DESSUS[id]) { const r = rubrique; L.push(() => go(r)); if (id === 'feedback') L.push(() => go('moi')); }
  TempoRetour.rubriques(L);
}
let cur = null, busy = false, pending = null;
function show(id) { const el = $('#s-' + id); el.classList.add('active'); el.scrollTop = 0; SCREENS[id] && SCREENS[id].enter(el); if (!SCREENS[id]) { A($('.ph-t', el), [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { d: 900, delay: enterDelay }); } }
function clean(el) { el.classList.remove('active'); el.getAnimations({ subtree: true }).forEach((a) => a.cancel()); $$('.reveal', el).forEach((r) => { r.style.opacity = ''; }); }
function tabBar(id) {
  $$('#tabbar .tab').forEach((t) => { const on = t.dataset.tab === (id === 'coach' ? 'jour' : id); t.classList.toggle('on', on); t.setAttribute('aria-current', on ? 'page' : 'false'); });
}
async function curtain(word, mid) {
  const c = $('#curtain'), w = $('#curtain-word'); w.textContent = word; c.style.display = 'flex';
  const a = A(c, [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { d: 460, e: E.io });
  A(w, [{ transform: 'translateX(85%)' }, { transform: 'translateX(-14%)' }], { d: 1300, e: 'cubic-bezier(.2,.75,.25,1)' });
  await a.finished; mid();
  const b = A(c, [{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }], { d: 560, delay: 300, e: E.io });
  await b.finished; c.style.display = 'none'; c.getAnimations({ subtree: true }).forEach((x) => x.cancel());
}
/* ================= Glissement entre écrans =================
   Plus de rideau : les écrans sont posés côte à côte dans l'ordre de la molette et glissent en suivant son
   mouvement (TempoPager.follow, appelé par dial.js à chaque image). Un lien vers un autre écran fait le même
   glissement, en 280 ms. */
const ORDER = () => $$('#tabbar .tab').map((t) => t.dataset.tab);
let pagerOn = false;
function follow(x) {
  pagerOn = true;
  ORDER().forEach((id, i) => {
    const el = $('#s-' + id); if (!el) return; const d = i - x;
    // un écran à plus d'un cran est caché, y compris l'écran de départ (sinon il reste en place sous les autres)
    if (Math.abs(d) < 0.999) { el.classList.add('peek'); el.classList.remove('loin'); el.style.transform = `translate3d(${(d * 100).toFixed(3)}%,0,0)`; }
    else { el.classList.remove('peek'); el.classList.add('loin'); el.style.transform = ''; }
  });
}
function pagerEnd() { pagerOn = false; $$('.screen').forEach((el) => { el.classList.remove('peek', 'loin'); el.style.transform = ''; }); }
function slide(fromId, toId) {
  const o = ORDER(), a = o.indexOf(fromId), b = o.indexOf(toId);
  if (a < 0 || b < 0 || RM) return Promise.resolve();
  const t0 = performance.now(), dur = Math.min(420, 200 + 80 * Math.abs(b - a)), ease = (t) => 1 - Math.pow(1 - t, 3);
  return new Promise((res) => { const f = (now) => { const t = Math.min(1, (now - t0) / dur); follow(a + (b - a) * ease(t)); if (t < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
}
window.TempoPager = { follow, end: pagerEnd };
window.TempoNav = { go: (id, instant) => go(id, instant) };
async function go(id, instant) {
  // Analyses est une page de Progrès (« Sorties ») ; les anciens liens y mènent
  if (id === 'analyses' || id === 'niveau') { if (window.TempoProgres) window.TempoProgres.page(id === 'niveau' ? 'forme' : 'sorties'); id = 'progres'; }
  if (busy) { if (id !== cur) pending = id; return; } // un appui pendant une transition n'est plus perdu : il est joué juste après
  if (id === cur || !$('#s-' + id)) return;
  busy = true; closeSheet();
  const prev = cur ? $('#s-' + cur) : null, prevId = cur; cur = id;
  tabBar(id); panels(id); chemin(id);
  if (prevId && SCREENS[prevId] && SCREENS[prevId].leave) SCREENS[prevId].leave();
  if (!prev || instant || RM) { enterDelay = 0; if (prev) clean(prev); show(id); pagerEnd(); }
  else { enterDelay = 0; try { if (!pagerOn) await slide(prevId, id); calmeJusqua = performance.now() + 700; clean(prev); show(id); pagerEnd(); } catch (e) { /* animation annulée : on n'en reste pas bloqué */ const c = $('#curtain'); if (c) c.style.display = 'none'; if (!$('#s-' + id).classList.contains('active')) { clean(prev); show(id); } } }
  busy = false;
  if (pending) { const p = pending; pending = null; if (p !== cur) go(p); }
}

/* ================= Panneaux ================= */
const STEPS = [
  ['01', 'Aujourd\'hui', 'jour', 'Disponibilité, carte de la séance, renfo, six indicateurs, dernières séances.'],
  ['02', 'Plan', 'plan', 'Objectif, phases, semaine en cartes avec le « pourquoi » de chaque séance, réglages.'],
  ['03', 'Muscu', 'muscu', 'Prochaine séance de salle, volume par groupe, records, bloc de charge.'],
  ['04', 'Nutrition', 'nutrition', 'Besoins du jour en g/kg, repas avec « Autre idée », ravitaillement, 7 jours.'],
  ['05', 'Progrès', 'progres', 'Niveau, temps estimés, évolution en 3D, allures.'],
  ['06', 'Moi', 'moi', 'Bilan chiffré, montres et services, groupes et défis, réglages.']
];
const NOTES2 = {
  jour: [['Ce qui revient de l\'appli', 'Disponibilité du jour, séance du jour en carte, séance de demain, « + Renfo », les six indicateurs ; les séances jugées sont dans Analyses, avec le verdict et sa raison.'], ['Ce qui change', 'Plus de Démarrer : « Vers la montre » envoie la séance structurée. Familles de séance en motifs d\'encre et d\'accent, toujours doublées du mot.'], ['Mouvement', 'Chiffre vertical, aiguille du compteur qui monte à 78, carte qui se pose, étapes qui s\'ouvrent, fiches par le bas.']],
  plan: [['Ce qui revient de l\'appli', 'Objectif en tête, plan dynamique revu chaque lundi, semaines en cartes, renfo dans le plan, accès à une piste, verdict de chaque séance faite.'], ['Ce qui est nouveau', 'Le plan entier, semaine 1 à 25, faites comprises : touche une colonne de la ligne de temps. Chaque carte se retourne : déroulé, pourquoi, philosophie, ressenti (effort, fatigue, douleur, pas le temps) qui adapte la semaine. Appui long pour échanger deux jours. Plan statique ou dynamique.'], ['Mouvement', 'Les semaines glissent avec les flèches, le profil de la semaine pousse, les cartes entrent en cascade.']],
  muscu: [['Ce qui revient de l\'appli', 'Tout le module de salle de l\'ancienne appli, avec son moteur d\'origine : 8 questions, programme sur un cycle de 5 semaines, charges visées (double progression, RIR), séance guidée à la voix (séries, ressenti, repos minuté, charges qui s\'ajustent, records), remplacement d\'exercice, volume par muscle, récupération, records en 1RM estimé, historique.'], ['Ce qui change', 'Le style Édition : titre géant de la prochaine séance, carte famille « salle », séance guidée plein écran au style des questions de l\'onboarding.'], ['Mouvement', 'Cycle qui monte, barres de volume qui s\'allongent, exercices qui se posent.']],
  nutrition: [['Ce qui revient de l\'appli', 'Besoins selon la charge du jour (g/kg), repas avec « Autre idée », pendant la séance, les 7 prochains jours, taux de transpiration, sources.'], ['Premium', 'Les fourchettes dessinées sur une règle en g/kg ; les repas en cartes éditoriales, titres en italique.'], ['Mouvement', '« Autre idée » fait tourner l\'icône et change le plat ; le ravitaillement se pose minute par minute.']],
  progres: [['Ce qui revient de l\'appli', 'Forme, Évolution (colonnes 3D), Allures et zones, puis Plus. Temps estimés : Daniels puis correction par le volume.'], ['3D', 'Seize semaines en colonnes : on tourne au doigt, on survole une colonne pour lire la sortie.'], ['Honnêteté', 'Fourchettes plutôt qu\'un chiffre faussement précis ; la méthode est écrite sous le graphique.']],
  moi: [['Ce qui revient de l\'appli', 'Bilan chiffré sur le téléphone, COROS, Garmin, Strava, Nolio, groupes et défis (Most Improved), explications, langue, sauvegarde, méthode.'], ['Premium', 'Le bilan en carte qui rassure sur la confidentialité ; le défi du mois en grand rang.'], ['Mouvement', 'Avatar qui éclot, interrupteurs à ressort, podium qui pousse.']]
};
const NOTES_J = {
  plan: NOTES2.jour,
  noobj: [['Quand', 'Montre reliée et historique Strava importé, mais aucun objectif défini : c\'est l\'écran juste après l\'onboarding.'], ['Ce qui reste', 'La disponibilité du jour et les six indicateurs : ils viennent de la montre et de l\'historique, pas du plan.'], ['Ce qui change', 'Un seul bouton « Définir un objectif » (le niveau qui s\'y affichait ira dans les statistiques). Les sorties sont quand même jugées : productive, en partie ou peu productive, d\'après ce qu\'elles ont stimulé (seuils et VMA tirés des données).']],
  deb: [['Quand', 'Pas de montre, pas de Strava, étapes passées : le mode basique.'], ['Ce qui disparaît', 'La disponibilité chiffrée et les six indicateurs : sans mesure, Tempo n\'invente pas de score. Le ressenti du matin les remplace.'], ['Ce qui reste possible', '« Définir un objectif » en un bouton, noter ses sorties à la main, relier une montre ou importer Strava plus tard.']]
};
function setJState(st) {
  jstate = st; $('#s-jour').dataset.state = st;
  $$('[data-jstate]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.jstate === st));
  if (cur !== 'jour') { go('jour'); return; }
  panels('jour'); replayCur();
}
function replayCur() { if (busy || !cur) return; const el = $('#s-' + cur); SCREENS[cur] && SCREENS[cur].leave && SCREENS[cur].leave(); el.getAnimations({ subtree: true }).forEach((a) => a.cancel()); enterDelay = 0; el.scrollTop = 0; show(cur); }
function panels(id) {
  if (!STEPS.some((x) => x[2] === id)) return; // panneau de présentation du prototype (masqué en production)
  $$('#steps li').forEach((li) => li.classList.toggle('cur', li.dataset.id === id));
  const st = STEPS.find((x) => x[2] === id);
  $('.panel.right .mono').textContent = 'Écran ' + st[0] + ' · à valider';
  $('.panel.right h2').textContent = st[1];
  const sub = id === 'jour' && jstate !== 'plan' ? ' · ' + JLABEL[jstate] : '';
  $('.panel.right h2').textContent = st[1] + sub;
  $('#notes').innerHTML = (id === 'jour' ? NOTES_J[jstate] : NOTES2[id]).map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('');
  $('#mini-label').textContent = st[1] + sub;
  $('#mini-state').textContent = 'État : ' + JLABEL[jstate];
}
$('#steps').innerHTML = STEPS.map(([n, t, id, d]) => `<li data-id="${id}"><span class="n">${n}</span><button type="button" class="steplink" data-tab="${id}">${t}</button><span class="st">à valider</span><small>${d}</small></li>`).join('');
function setSlow(on) { S = on ? 3 : 1; document.documentElement.style.setProperty('--s', S); ['#slowmo', '#mini-slow'].forEach((s) => $(s).setAttribute('aria-pressed', on)); window.TempoGL && window.TempoGL.setSpeed(S); }
$('#slowmo').addEventListener('click', () => setSlow(S === 1));
$('#mini-slow').addEventListener('click', () => setSlow(S === 1));
$('#replay').addEventListener('click', replayCur);

function fit() {
  const wrap = $('#device-wrap'), dev = $('#device');
  const small = innerWidth <= 520, mid = innerWidth <= 1180;
  const W = small ? 390 : 410, H = small ? 844 : 864;
  const availH = innerHeight - (small ? 0 : mid ? 70 : 48);
  const availW = small ? innerWidth : mid ? innerWidth - 20 : innerWidth - 600 - 64 - 48;
  const s = Math.min(small ? 9 : 1, availH / H, availW / W);
  wrap.style.width = W * s + 'px'; wrap.style.height = H * s + 'px'; dev.style.transform = `scale(${s})`;
}
addEventListener('resize', fit); fit();

build();
$$('.k-lines').forEach(splitLines); $$('.k-words').forEach(splitWords); $$('.k-vert').forEach(splitChars);
let onglet0 = 'jour'; try { onglet0 = sessionStorage.getItem('tempo-onglet') || 'jour'; sessionStorage.removeItem('tempo-onglet'); } catch (e) {}
go(TABS[onglet0] ? onglet0 : 'jour', true);
}
