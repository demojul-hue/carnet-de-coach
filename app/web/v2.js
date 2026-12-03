{
/* ================= Outils (repris de la v1) ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let S = 1;
const E = { out: 'cubic-bezier(.16,1,.3,1)', io: 'cubic-bezier(.7,0,.2,1)', back: 'cubic-bezier(.34,1.56,.64,1)' };
const A = (el, kf, o = {}) => el ? el.animate(kf, { duration: RM ? 1 : (o.d ?? 600) * S, delay: RM ? 0 : (o.delay ?? 0) * S, easing: o.e || E.out, fill: o.fill || 'both' }) : null;
const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const rnd = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
let enterDelay = 0;
let jstate = 'plan';
const JLABEL = { plan: 'plan en cours', noobj: 'sans objectif', deb: 'débutant sans montre' };

function splitLines(el) { if (el.dataset.split) return; el.dataset.split = 1; el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i).map((l) => `<span class="ln"><span>${l}</span></span>`).join(''); }
function splitWords(el) { if (el.dataset.split) return; el.dataset.split = 1; el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' '); }
function splitChars(el) { if (el.dataset.split) return; el.dataset.split = 1; el.innerHTML = [...el.textContent.trim()].map((c) => `<span class="ch"><span>${c}</span></span>`).join(''); }
const linesIn = (el, d = 0) => $$('.ln>span', el).forEach((s, i) => A(s, [{ transform: 'translateY(108%) rotate(2deg)' }, { transform: 'none' }], { d: 1000, delay: d + i * 95 }));
const wordsIn = (el, d = 0) => $$('.w', el).forEach((s, i) => A(s, [{ opacity: 0, transform: 'translateY(.4em)', filter: 'blur(5px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { d: 760, delay: d + i * 45 }));
const vertIn = (el, d = 0) => $$('.ch>span', el).forEach((s, i) => A(s, [{ transform: 'translateX(-112%)' }, { transform: 'none' }], { d: 1100, delay: d + i * 110, e: 'cubic-bezier(.19,1,.22,1)' }));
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
const SEG = [
  { m: 15, k: 'e', t: 'Échauffement', s: '15 min à 4:31–5:03/km' },
  { m: 10, k: 'w', t: 'Seuil', s: '10 min à 3:55/km' },
  { m: 2, k: 'r', t: 'Récupération', s: '2 min en trottinant' },
  { m: 10, k: 'w', t: 'Seuil', s: '10 min à 3:55/km' },
  { m: 2, k: 'r', t: 'Récupération', s: '2 min en trottinant' },
  { m: 10, k: 'w', t: 'Seuil', s: '10 min à 3:55/km, sans accélérer' },
  { m: 15, k: 'e', t: 'Retour au calme', s: '15 min à 5:30/km' }
];
// Les six indicateurs de l'accueil actuel (core/accueil.ts) : Fraîcheur, Forme de fond, Hausse de charge, Cœur au repos, Jambes, Niveau
const CASES = [
  { id: 'fraicheur', t: 'Fraîcheur', v: 4, dec: 0, pre: '+', e: 'ok', w: 'bonne', dit: 'La fatigue récente est inférieure à ta forme de fond : tu as de la marge.', c: 'Séance de qualité possible aujourd\'hui.', kv: [['Forme de fond', '52'], ['Fatigue récente', '48'], ['Écart', '+4']], src: 'Banister 1975 · modèle forme-fatigue' },
  { id: 'forme', t: 'Forme de fond', v: 52, dec: 0, e: 'ok', w: 'en hausse', dit: 'Ta charge moyenne sur 6 semaines monte doucement depuis un mois.', c: 'Continue au même rythme de progression.', kv: [['Il y a 4 semaines', '47'], ['Aujourd\'hui', '52']], src: 'Charge chronique, 42 jours' },
  { id: 'charge', t: 'Hausse de charge', v: 1.12, dec: 2, e: 'mid', w: 'à surveiller', dit: 'Ta charge de la semaine dépasse de 12 % ta moyenne des 4 dernières.', c: 'Reste sous 1,3 : garde la sortie longue de dimanche facile.', kv: [['Cette semaine, prévue', '68,5 km'], ['Moyenne 4 sem.', '61 km'], ['Rapport', '1,12']], src: 'Rapport charge aiguë / chronique, Gabbett 2016 · règle de terrain' },
  { id: 'coeur', t: 'Cœur au repos', v: 48, dec: 0, e: 'ok', w: 'normal', dit: 'Ta fréquence au réveil est dans ta moyenne de 7 jours.', c: 'Pas de signe de fatigue.', kv: [['Ce matin', '48 bpm'], ['Moyenne 7 jours', '49 bpm']], src: 'Mesure de la montre' },
  { id: 'jambes', t: 'Jambes', v: 7, dec: 0, suf: '/10', e: 'ok', w: 'fraîches', dit: 'Ton ressenti d\'hier soir, noté dans l\'appli.', c: 'Rien à changer.', kv: [['Hier soir', '7 / 10']], src: 'Ressenti déclaré' },
  { id: 'niveau', t: 'Niveau', v: 54.8, dec: 1, e: 'ok', w: 'VDOT estimé', dit: 'Ton niveau estimé à partir de tes séances récentes, au sens de Daniels.', c: 'Tes allures du plan en découlent.', kv: [['Allure marathon (VDOT)', '4:11/km'], ['Allure seuil', '3:55/km']], src: 'Daniels, Running Formula · VDOT' }
];
// Carte « Tes dernières séances » (ui/debrief.ts) : 7 séances jugées sur leur qualité, avec la raison
const DEBRIEF = [
  { d: 'Ven 27', t: 'Footing récupération', v: '7,3 km', f: 'facile', vd: 'conforme', w: 'Dans la cible', r: 'Cardio bas tout du long.' },
  { d: 'Jeu 26', t: 'Endurance fondamentale', v: '10,0 km', f: 'facile', vd: 'conforme', w: 'Dans la cible', r: 'Allure et cardio réguliers.' },
  { d: 'Mar 24', t: 'Fractionné 6 × 1000 m', v: '12,0 km', f: 'vo2', vd: 'conforme', w: 'Dans la cible', r: 'Six répétitions à ±3 s.' },
  { d: 'Lun 23', t: 'Endurance et lignes droites', v: '8,0 km', f: 'facile', vd: 'a-cote', w: 'À côté', r: 'Trop vite : 5:02 au lieu de 5:20.' },
  { d: 'Dim 22', t: 'Sortie longue', v: '24,0 km', f: 'longue', vd: 'conforme', w: 'Dans la cible', r: 'Fin progressive réussie.' },
  { d: 'Ven 20', t: 'Footing', v: '—', f: 'facile', vd: 'manquee', w: 'Manquée', r: 'Pas de sortie enregistrée.' },
  { d: 'Jeu 19', t: 'Tempo 2 × 15 min', v: '14,1 km', f: 'seuil', vd: 'conforme', w: 'Dans la cible', r: 'Deuxième bloc plus régulier.' }
];
// Sans objectif : pas de consigne à comparer, mais Tempo juge ce que la séance a stimulé, d'après ses propres données
const DEBRIEF_FREE = [
  { d: 'Ven 27', t: 'Footing', v: '7,3 km', f: 'facile', vd: 'prod', w: 'Productive', r: 'Tout le temps sous ton premier seuil.' },
  { d: 'Jeu 26', t: 'Footing', v: '10,0 km', f: 'facile', vd: 'peu', w: 'Peu productive', r: '62 % en zone 3 : ni facile, ni dur.' },
  { d: 'Mar 24', t: 'Fractionné', v: '12,0 km', f: 'vo2', vd: 'prod', w: 'Productive', r: '22 min près de ta VMA, blocs à ±3 s.' },
  { d: 'Dim 22', t: 'Sortie longue', v: '24,0 km', f: 'longue', vd: 'prod', w: 'Productive', r: '2 h 05, dérive cardio de 3 %.' },
  { d: 'Jeu 19', t: 'Tempo', v: '14,1 km', f: 'seuil', vd: 'part', w: 'En partie', r: '2e bloc 8 s/km plus lent, cardio en hausse.' }
];
const FICHES = {
  dispo: () => ({ k: 'Disponibilité du jour', t: 'Prêt', b: `<div class="big">78<span style="font-size:24px;letter-spacing:0"> / 100</span></div><p>Tu as récupéré de mardi. La charge monte, mais moins vite que ta forme.</p><div class="kv"><span>Fraîcheur</span><span>+4</span><span>Hausse de charge</span><span>1,12</span><span>Cœur au repos</span><span>48 bpm</span><span>Jambes</span><span>7 / 10</span></div><p class="serif">Séance de qualité possible. Garde la retenue sur le premier bloc.</p><p class="src">Calcul : forme-fatigue (Banister), charge aiguë / chronique (règle de terrain), mesures de la montre.</p>` }),
  renfo: () => ({ k: 'Renfo dans le plan · 20 min', t: 'Gainage, mollets, hanches', b: `<div class="kv"><span>Gainage ventral</span><span>3 × 40 s</span><span>Montées sur pointes, une jambe</span><span>3 × 12</span><span>Pont fessier, une jambe</span><span>3 × 10</span><span>Abduction allongé</span><span>2 × 15</span><span>Fente arrière</span><span>2 × 8</span></div><p class="serif">Après la séance, ou ce soir. Jamais la veille d'une longue.</p><p class="src">Le renfo suit ton plan : interrupteur « Renfo dans le plan » dans Plan.</p>` }),
  fit: () => ({ k: 'Séance structurée', t: 'Fichier pour la montre', b: `<p>La séance part sur ta montre avec ses étapes et ses allures. Elle te guide au poignet ; Tempo n'enregistre rien pendant la course.</p><div class="kv"><span>COROS</span><span>par l'appli COROS</span><span>Garmin</span><span>GARMIN / NewFiles</span><span>Format</span><span>.fit (workout)</span></div><p class="src">La séance faite revient ensuite par la synchronisation.</p>` }),
  noplan: () => ({ k: 'Ton plan', t: 'Pourquoi pas encore de plan ?', b: `<p>Un plan se construit à rebours depuis une course. Sans elle, Tempo devrait inventer une date, une distance et un chrono : il ne le fait pas.</p><div class="kv"><span>La date</span><span>nombre de semaines</span><span>La distance</span><span>séances clés</span><span>Le chrono visé</span><span>facultatif, estimé sinon</span><span>Le lieu</span><span>météo probable</span><span>Tes disponibilités</span><span>jours, piste, biquotidien</span></div><p class="serif">En attendant, chaque sortie compte : Tempo garde ton profil à jour.</p><p class="src">Le plan est ensuite revu chaque lundi d'après tes séances.</p>` }),
  seance: () => ({ k: 'Samedi · semaine 6', t: 'Seuil 3 × 10 min', b: `<p>Le seuil : l'allure que tu tiens environ une heure en compétition. Elle fait monter ton allure de croisière.</p><div class="kv"><span>Allure seuil</span><span>3:55/km</span><span>Fréquence visée</span><span>170–178</span><span>Ressenti</span><span>« confortablement dur »</span><span>Volume au seuil</span><span>30 min</span></div><p class="src">Daniels, Running Formula : allure T issue du VDOT 54,8.</p>` })
};

/* ================= Construction ================= */
function buildProfile(el) { el.innerHTML = SEG.map((s) => `<span class="b ${s.k === 'w' ? 'w' : ''}" style="flex:${s.m};height:${s.k === 'w' ? 100 : s.k === 'e' ? 34 : 18}%"></span>`).join(''); }
function spark(seed, up) { let d = ''; for (let i = 0; i <= 10; i++) { const y = 14 - (up ? i * 0.9 : 4) - Math.sin(i + seed) * 2 - rnd(seed + i) * 2; d += (i ? 'L' : 'M') + (i * 4.4).toFixed(1) + ' ' + y.toFixed(1); } return `<svg class="spark" viewBox="0 0 44 18" aria-hidden="true"><path d="${d}" fill="none" stroke="#111" stroke-width="1"/></svg>`; }
function build() {
  buildProfile($('#card-today .profile'));
  $('#etapes-today').innerHTML = SEG.map((s) => `<li class="${s.k}"><i></i><span><b>${s.t}</b> <span class="k">${s.m} min</span></span><span class="k">${s.s.replace(/^\d+ min /, '')}</span></li>`).join('');
  $('#cases').innerHTML = CASES.map((c, i) => `<button type="button" class="case" data-case="${i}"><span class="cv" data-i="${i}">0</span><span class="ct">${c.t}</span><span class="ce"><i class="${c.e}"></i>${c.w}</span>${spark(i * 5, i % 2 === 0)}</button>`).join('');
  $('#debrief').innerHTML = DEBRIEF.map((x) => `<button type="button" class="dcard fam-${x.f}" role="listitem"><i class="card-band"></i><span class="din"><span class="dk">${x.d}</span><span class="dt">${x.t}</span><span class="dv">${x.v}</span><span class="verdict-w v-${x.vd}"><i></i>${x.w}</span><span class="dr">${x.r}</span></span></button>`).join('');
  $('#debrief-free').innerHTML = DEBRIEF_FREE.map((x) => `<button type="button" class="dcard fam-${x.f}" role="listitem"><i class="card-band"></i><span class="din"><span class="dk">${x.d}</span><span class="dt">${x.t}</span><span class="dv">${x.v}</span><span class="verdict-w v-${x.vd}"><i></i>${x.w}</span><span class="dr">${x.r}</span></span></button>`).join('');
  // fiches
  document.addEventListener('click', (e) => {
    const f = e.target.closest('[data-fiche]'); if (f) { const F = FICHES[f.dataset.fiche](); openSheet(F.k, F.t, F.b); return; }
    const c = e.target.closest('.case'); if (c) { const x = CASES[+c.dataset.case]; openSheet(x.t, x.w.charAt(0).toUpperCase() + x.w.slice(1), `<div class="big">${fmtCase(x)}</div><p>${x.dit}</p><div class="kv">${x.kv.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div><p class="serif">${x.c}</p><p class="src">${x.src}</p>`); return; }
    const js = e.target.closest('[data-jstate]'); if (js) { setJState(js.dataset.jstate); return; }
    if (e.target.closest('#mini-state')) { const o = ['plan', 'noobj', 'deb']; setJState(o[(o.indexOf(jstate) + 1) % 3]); return; }
    const ck = e.target.closest('.ck'); if (ck) { $$('.ck', ck.parentElement).forEach((b) => b.setAttribute('aria-checked', b === ck)); A(ck, [{ transform: 'scale(.96)' }, { transform: 'none' }], { d: 400, e: E.back }); return; }
    const gc = e.target.closest('.gchip'); if (gc) { const on = gc.getAttribute('aria-pressed') !== 'true'; $$('.gchip', gc.parentElement).forEach((b) => b.setAttribute('aria-pressed', on && b === gc)); return; }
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
const fmtCase = (x) => (x.pre || '') + x.v.toFixed(x.dec).replace('.', ',') + (x.suf || '');

/* ================= Fiche (feuille du bas) ================= */
let lastFocus = null;
function openSheet(k, t, body) {
  const sh = $('#sheet'), sc = $('#scrim');
  $('#sheet-k').textContent = k; $('#sheet-t').textContent = t; $('#sheet-b').innerHTML = body;
  lastFocus = document.activeElement;
  sh.hidden = false; sc.hidden = false;
  A(sc, [{ opacity: 0 }, { opacity: 1 }], { d: 400 });
  A(sh, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { d: 620, e: 'cubic-bezier(.2,.9,.25,1)' });
  $$('#sheet-b > *', sh).forEach((el, i) => A(el, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { d: 600, delay: 180 + i * 60 }));
  $('#sheet-close').focus({ preventScroll: true });
}
function closeSheet() {
  const sh = $('#sheet'), sc = $('#scrim'); if (sh.hidden) return;
  A(sc, [{ opacity: 1 }, { opacity: 0 }], { d: 300 });
  A(sh, [{ transform: 'none' }, { transform: 'translateY(100%)' }], { d: 420, e: E.io }).onfinish = () => { sh.hidden = true; sc.hidden = true; sh.getAnimations({ subtree: true }).forEach((a) => a.cancel()); sc.getAnimations().forEach((a) => a.cancel()); lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true }); };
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
      setTimeout(() => countTo(v, x.v, x.dec, 0, x.suf || ''), (200 + i * 70) * S);
      if (x.pre) setTimeout(() => { v.textContent = fmtCase(x); }, (1600 + i * 70) * S);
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
      A($('.sp-on', el), [{ strokeDashoffset: 78 }, { strokeDashoffset: 0 }], { d: 1500, delay: d + 800, e: E.io });
      A($('.sp-needle', el), [{ transform: 'rotate(0deg)' }, { transform: 'rotate(150deg)', offset: .78 }, { transform: 'rotate(140.4deg)' }], { d: 1500, delay: d + 800, e: E.io });
      $$('.sp-ticks path', el).forEach((t, k) => A(t, [{ opacity: 0 }, { opacity: 1 }], { d: 300, delay: d + 700 + k * 22 }));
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
  const v = [51.9, 52.0, 51.8, 52.3, 52.6, 52.9, 52.7, 53.2, 53.5, 53.9, 54.4, 54.8];
  const X = (i) => 4 + i * (222 / 11), Y = (x) => 96 - (x - 51.5) / 3.5 * 86;
  const d = v.map((x, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1)).join('');
  $('#pg-chart').innerHTML = `<path d="M0 ${Y(52)}H230M0 ${Y(53)}H230M0 ${Y(54)}H230" stroke="#C9C6BC"/><text x="230" y="${Y(54) - 3}" text-anchor="end" font-size="8" font-family="IBM Plex Mono" fill="#5E5E5A">54</text><text x="230" y="${Y(52) - 3}" text-anchor="end" font-size="8" font-family="IBM Plex Mono" fill="#5E5E5A">52</text><path d="${d}L${X(11)} 104L${X(0)} 104Z" fill="rgba(17,17,17,.06)"/><path class="dl" d="${d}" fill="none" stroke="#111" stroke-width="1.6"/><circle cx="${X(11)}" cy="${Y(54.8)}" r="4" fill="#D23A14"/><path d="M0 104.5H230" stroke="#111"/>`;
  const E2 = [['5 km', '19:21', 1161, 1145, 1180], ['10 km', '40:18', 2418, 2385, 2460], ['Semi', '1:29:12', 5352, 5270, 5460], ['Marathon', '3:14:20', 11660, 11400, 12000, 1]];
  $('#est').innerHTML = E2.map(([l, t, s, lo, hi, g]) => { const sp = s * 0.06, sc = (x) => ((x - (s - sp)) / (2 * sp)) * 100; return `<div class="er ${g ? 'gl' : ''}"><span class="el">${l}</span><span class="rg"><i style="left:${sc(lo).toFixed(1)}%;width:${(sc(hi) - sc(lo)).toFixed(1)}%"></i><b style="left:${sc(s).toFixed(1)}%"></b></span><span class="et">${t}</span></div>`; }).join('');
  const P2 = [['Endurance', 'E', '4:31–5:03', 'zones 1–2 · < 160 bpm'], ['Marathon', 'M', '4:37', 'ton objectif 3:15 · 4:11 au VDOT'], ['Seuil', 'T', '3:55', 'zone 4 · 170–178 bpm'], ['Intervalle', 'I', '3:34', 'zone 5 · 3 à 5 min'], ['Répétition', 'R', '3:20', 'courtes, récup. complète'], ['Récupération', '—', '5:12+', 'zone 1 · < 150 bpm']];
  $('#paces').innerHTML = P2.map(([n, k, v, z]) => `<div><div class="pv">${v}<small>/km</small></div><div class="pl2">${n} <span class="mono">${k}</span></div><div class="pz">${z}</div></div>`).join('');
  $('#s-progres .seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $$('#s-progres .seg button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); }); });
}

// Moi
function buildMoi() {
  const S2 = [['COROS', 'reliée · synchro ce matin 06:51', true], ['Garmin', 'non reliée', false], ['Strava', 'export automatique des séances', true], ['Nolio', 'plan d\'un coach · non relié', false]];
  $('#services').innerHTML = S2.map(([n, s, on]) => `<li><span><b translate="no">${n}</b><small>${s}</small></span><button type="button" class="sw-t" role="switch" aria-checked="${on}" aria-label="${n}"></button></li>`).join('');
  const Pd = [['Léa', 62], ['toi', 88, 1], ['Marc', 100], ['Inès', 54], ['Tom', 40], ['Sam', 33], ['Zoé', 25]];
  $('#podium').innerHTML = Pd.map(([n, h, me]) => `<div class="pp ${me ? 'me' : ''}"><i style="height:${h}%"></i><span translate="no">${n}</span></div>`).join('');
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
      curWeek = 6; renderWeek(0);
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
      mountGL($('#gl-progres'), 'footprint', { data: WEEKS16.flat(), onHover: fpHover2 });
      watchReveals(el);
    },
    leave() { unmountGL(); }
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
  if (el.id === 'paces') $$('.pv', el).forEach((b, i) => A(b, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { d: 600, delay: 100 + i * 70 }));
  if (el.classList.contains('defi')) $$('.podium i', el).forEach((b, i) => A(b, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { d: 800, delay: 200 + i * 70, e: E.back }));
};
buildPlan(); buildMuscu(); buildNutrition(); buildProgres(); buildMoi();

/* ================= Navigation ================= */
const TABS = { jour: 'Aujourd\'hui', plan: 'Plan', muscu: 'Muscu', nutrition: 'Nutrition', progres: 'Progrès', moi: 'Moi' };
let cur = null, busy = false, pending = null;
function show(id) { const el = $('#s-' + id); el.classList.add('active'); el.scrollTop = 0; SCREENS[id] && SCREENS[id].enter(el); if (!SCREENS[id]) { A($('.ph-t', el), [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { d: 900, delay: enterDelay }); } }
function clean(el) { el.classList.remove('active'); el.getAnimations({ subtree: true }).forEach((a) => a.cancel()); $$('.reveal', el).forEach((r) => { r.style.opacity = ''; }); }
function tabBar(id) {
  $$('#tabbar .tab').forEach((t) => { const on = t.dataset.tab === id; t.classList.toggle('on', on); t.setAttribute('aria-current', on ? 'page' : 'false'); });
  const on = $(`#tabbar .tab[data-tab="${id}"]`), ind = $('#tab-bar');
  const x = on.offsetLeft - 14, w = on.offsetWidth;
  const from = ind._x ?? x, fw = ind._w ?? w;
  A(ind, [{ transform: `translateX(${from}px)`, width: fw + 'px' }, { transform: `translateX(${(from + x) / 2}px)`, width: (Math.abs(x - from) * 0.6 + w) + 'px', offset: .45 }, { transform: `translateX(${x}px)`, width: w + 'px' }], { d: 700, e: E.io });
  ind._x = x; ind._w = w;
}
async function curtain(word, mid) {
  const c = $('#curtain'), w = $('#curtain-word'); w.textContent = word; c.style.display = 'flex';
  const a = A(c, [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { d: 460, e: E.io });
  A(w, [{ transform: 'translateX(85%)' }, { transform: 'translateX(-14%)' }], { d: 1300, e: 'cubic-bezier(.2,.75,.25,1)' });
  await a.finished; mid();
  const b = A(c, [{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }], { d: 560, delay: 300, e: E.io });
  await b.finished; c.style.display = 'none'; c.getAnimations({ subtree: true }).forEach((x) => x.cancel());
}
async function go(id, instant) {
  if (busy) { if (id !== cur) pending = id; return; } // un appui pendant une transition n'est plus perdu : il est joué juste après
  if (id === cur || !$('#s-' + id)) return;
  busy = true; closeSheet();
  const prev = cur ? $('#s-' + cur) : null, prevId = cur; cur = id;
  tabBar(id); panels(id);
  if (prevId && SCREENS[prevId] && SCREENS[prevId].leave) SCREENS[prevId].leave();
  if (!prev || instant || RM) { enterDelay = 0; if (prev) clean(prev); show(id); }
  else { enterDelay = 380; try { await curtain(TABS[id], () => { clean(prev); show(id); }); } catch (e) { /* animation annulée : on n'en reste pas bloqué */ const c = $('#curtain'); if (c) c.style.display = 'none'; if (!$('#s-' + id).classList.contains('active')) { clean(prev); show(id); } } }
  busy = false;
  if (pending) { const p = pending; pending = null; go(p); }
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
  jour: [['Ce qui revient de l\'appli', 'Disponibilité du jour, séance du jour en carte, séance de demain, « + Renfo », les six indicateurs et « Tes dernières séances » avec le verdict et sa raison.'], ['Ce qui change', 'Plus de Démarrer : « Vers la montre » envoie la séance structurée. Familles de séance en motifs d\'encre et d\'accent, toujours doublées du mot.'], ['Mouvement', 'Chiffre vertical, aiguille du compteur qui monte à 78, carte qui se pose, étapes qui s\'ouvrent, fiches par le bas.']],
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
go('jour', true);
}
