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
  // tout ce que l'écran ne dit plus : le pourquoi, la récupération, les six cases, puis les mesures qui n'y sont pas
  dispo: () => { const D = V.dispo, plus = D ? D.kv.filter(([a]) => /VFC|Sommeil|Stress/.test(a)) : [];
    return { k: 'Disponibilité du jour', t: D ? D.titre : 'Pas assez de données', b: `${D ? `<div class="big">${D.score}<span style="font-size:1.25rem;letter-spacing:0"> / 100</span></div><p>${D.phrase}</p>${D.recup ? `<p class="dispo-recup">${D.recup}</p>` : ''}` : '<p>Il faut quelques semaines de sorties pour estimer ta fraîcheur.</p>'}
      ${casesHTML()}${plus.length ? `<div class="kv">${plus.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div>` : ''}
      ${TempoSources('Fraîcheur : modèle forme-fatigue (Banister 1975). Hausse de charge : 7 j / 28 j (Gabbett 2016, règle de terrain). VFC : Plews 2013, Vesterinen 2016.')}` }; },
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
  // la séance en entier : ce qui la rend réussie, les étapes, le pourquoi ; l'écran n'en garde que l'essentiel
  seance: () => { const x = V.seance || {}, J = window.TempoJour ? window.TempoJour.pourquoi() : null, S = SEG();
    return { k: (x.jour ? x.jour.charAt(0).toUpperCase() + x.jour.slice(1) : '') + (x.semaine ? ' · semaine ' + x.semaine : ''), t: x.t || 'Séance', b: `<div class="kv"><span>Distance</span><span>${x.km ? String(x.km).replace('.', ',') + ' km' : '—'}</span><span>Durée</span><span>${x.min ? x.min + ' min' : '—'}</span><span>Zone</span><span>${x.zone || '—'}</span><span>Cardio</span><span>${x.hr || '—'}</span></div>
      ${J ? `<h3 class="f-h">Réussie si</h3><ul class="f-l">${J.reussie.map((t) => `<li>${t}</li>`).join('')}</ul>` : ''}
      ${S.length > 1 ? `<h3 class="f-h">Les étapes</h3><ol class="etapes" id="etapes-today">${S.map((s) => `<li class="${s.k}"><i></i><span><b>${s.t}</b> <span class="k">${s.m} min</span></span><span class="k">${s.s.replace(/^\d+ min /, '')}</span></li>`).join('')}</ol>` : ''}
      ${J ? `<h3 class="f-h">Pourquoi</h3><p>${J.pourquoi}</p>` : ''}${V.phraseCoach ? `<p class="serif">${V.phraseCoach}</p>` : ''}
      <button type="button" class="pill ghost" data-tab="plan">Voir dans le plan</button>` }; },
};

/* ================= Construction ================= */
function buildProfile(el) { el.innerHTML = SEG().map((s) => `<span class="b ${s.k === 'w' ? 'w' : ''}" style="flex:${s.m};height:${s.k === 'w' ? 100 : s.k === 'e' ? 34 : 18}%"></span>`).join(''); }
const casesHTML = () => (CASES.length ? `<div class="cases" id="cases">${CASES.map((c, i) => `<button type="button" class="case" data-case="${i}"><span class="ct">${c.t}</span><span class="ce"><i class="${c.e}"></i>${c.w}</span><span class="cv">${fmtCase(c)}</span></button>`).join('')}</div>` : '');
function buildSeance() {
  buildProfile($('#card-today .profile'));
}
document.addEventListener('tempo-plan-maj', buildSeance); // séance du jour changée dans Plan
function build() {
  buildSeance();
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
  // la carte entière ouvre le détail de la séance ; ses boutons gardent leur rôle
  $('#card-today').addEventListener('click', (e) => { if (e.target.closest('button,a')) return; const F = FICHES.seance(); openSheet(F.k, F.t, F.b); });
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
// références d'un calcul : toujours derrière un lien « Sources » (règle de l'audit de design)
window.TempoSources = (t) => `<details class="srcs"><summary>Sources</summary><p>${t}</p></details>`;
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
window.TempoFiche = { ouvrir: openSheet, fermer: closeSheet, fiche: (id) => { const F = FICHES[id](); openSheet(F.k, F.t, F.b); } };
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
    if (el.classList.contains('debrief')) $$('.dcard', el).forEach((c, i) => A(c, [{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], { d: 800, delay: 100 + i * 70 }));
  }), { root: screen, threshold: 0.15 });
  $$('.reveal', screen).forEach((el) => { seen.delete(el); el.style.opacity = 0; io.observe(el); });
}
const SCREENS = {
  jour: {
    enter(el) {
      const d = enterDelay;
      A($('.top', el), [{ opacity: 0 }, { opacity: 1 }], { d: 600, delay: d });
      vertIn($('.dispo-num', el), d + 350);
      A($('.dispo-etat', el), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { d: 700, delay: d + 650 });
      // la batterie se remplit jusqu'au vrai score
      const sc = Math.max(0, Math.min(100, parseFloat($('.dispo-num', el)?.textContent) || 0));
      A($('.batt-fill', el), [{ width: '0%' }, { width: sc + '%' }], { d: 1400, delay: d + 800, e: E.io });
      $$('.goal-btn', el).forEach((c) => A(c, [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { d: 900, delay: d + 500 }));
      const card = $('#card-today');
      A(card, [{ opacity: 0, transform: 'translateY(40px) scale(.98)' }, { opacity: 1, transform: 'none' }], { d: 1000, delay: d + 900 });
      A($('.card-t', card), [{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(10px)' }, { clipPath: 'inset(0 0 0 0)', transform: 'none' }], { d: 900, delay: d + 1200 });
      $$('.profile .b', card).forEach((b, i) => A(b, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { d: 700, delay: d + 1400 + i * 60, e: E.back }));
      A($('.renfo-line', card), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { d: 700, delay: d + 1600 });
      $$('.sec-h:not(.reveal), .row-l', el).forEach((x, i) => A(x, [{ opacity: 0 }, { opacity: 1 }], { d: 600, delay: d + 850 + i * 120 }));
      watchReveals(el);
    }
  }
};

/* ================= Écrans 02 à 07 ================= */
const fr1 = (n, d = 0) => n.toFixed(d).replace('.', ',');
const famOf = { e: 'facile', q: 'seuil', v: 'vo2', l: 'longue', r: 'repos' };
function buildPlan() {
  document.addEventListener('click', (e) => { const s = e.target.closest('.sw-t'); if (s) s.setAttribute('aria-checked', s.getAttribute('aria-checked') !== 'true'); });
}

// Progrès : tout est dans progres2.js ; sans sortie mesurée, l'écran le dit
function buildProgres() {
  if (window.TEMPO_A) return;
  $$('#s-progres > :not(header)').forEach((n) => { n.hidden = true; });
  $('#s-progres').insertAdjacentHTML('beforeend', '<div class="empty-card"><p><span>Ton niveau et tes progrès se calculent sur des sorties mesurées : montre, fichier .fit ou archive Strava.</span> <span>Les sorties notées à la main restent dans ta liste, sans niveau inventé.</span></p><button type="button" class="pill" data-ob-goto="montre">Relier une montre</button></div><button type="button" class="row-l" data-strava><b>Importer Strava</b><span class="arr" aria-hidden="true">›</span></button><button type="button" class="row-l row-1" data-histo><b>Toutes tes séances</b><span class="arr" aria-hidden="true">›</span></button>');
}

// Moi
function buildMoi() {
  // langue de l'appli (app/src/v2/langue.ts, clé coach-lang)
  const mark = () => $$('[data-langue]').forEach((b) => b.setAttribute('aria-pressed', String(window.TempoLangue && b.dataset.langue === window.TempoLangue.lang)));
  mark(); document.addEventListener('click', (e) => { const b = e.target.closest('[data-langue]'); if (b && window.TempoLangue) { window.TempoLangue.choisir(b.dataset.langue); mark(); } });
  // ce qui est relié d'abord ; le reste derrière « Ajouter un service »
  const S2 = V.services || [];
  const ligne = ([n, s, on]) => `<button type="button" class="row-l row-1 serv" ${n === 'Nolio' ? 'data-nolio' : n === 'Strava' ? 'data-strava' : n === 'Fichiers .fit' ? 'data-fichiers' : 'data-ob-goto="montre"'}><span><b translate="no">${n}</b>${s ? `<small>${s}</small>` : ''}</span><span class="row-v"><span class="grey">${n === 'Fichiers .fit' ? 'Ajouter' : n === 'Strava' ? (on ? 'Réimporter' : 'Importer') : on ? 'Gérer' : 'Relier'}</span> <span class="arr" aria-hidden="true">›</span></span></button>`;
  $('#services').innerHTML = S2.filter((x) => x[2]).map(ligne).join('');
  $('#serv-plus').addEventListener('click', () => openSheet('Moi', 'Ajouter un service', S2.filter((x) => !x[2]).map(ligne).join('')));
  // ancienne interface, le temps de la bêta : mêmes données, et un bouton pour revenir (app/classique)
  $('#ancienne').addEventListener('click', () => openSheet('Tempo bêta', 'Revenir à l’ancienne version ?', '<p><span>Tes séances, ton plan et tes réglages restent les mêmes.</span> <span>Pour retrouver cette version : Moi, puis « Essayer la nouvelle version ».</span></p><button type="button" class="pill pleine" data-ancienne>Revenir à l’ancienne version</button><button type="button" class="lien" data-tab="feedback">Dire ce qui ne va pas</button>'));
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-ancienne]')) return; try { localStorage.setItem('tempo-version', 'classique'); sessionStorage.setItem('tempo-onglet', 'jour'); } catch (x) { return; } closeSheet(); TempoRetour.recharge(); });
}

Object.assign(SCREENS, {
  plan: {
    enter(el) {
      const d = enterDelay;
      $$('.goal-kv > div', el).forEach((x, i) => A(x, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { d: 600, delay: d + 500 + i * 100 }));
      watchReveals(el);
    }
  },
  moi: {
    enter(el) {
      const d = enterDelay;
      A($('.me-av', el), [{ transform: 'scale(0)' }, { transform: 'none' }], { d: 800, delay: d + 100, e: E.back });
      A($('.me-n', el), [{ opacity: 0, transform: 'translateX(-20px)' }, { opacity: 1, transform: 'none' }], { d: 800, delay: d + 250 });
      watchReveals(el);
    }
  }
});
buildPlan(); buildProgres(); buildMoi();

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
  if (id === 'analyses' || id === 'niveau') { if (window.TempoProgres) window.TempoProgres.page(id === 'niveau' ? 'niveau' : 'sorties'); id = 'progres'; }
  else if (id === 'progres' && cur === 'progres' && window.TempoProgres) window.TempoProgres.accueil(); // rubrique touchée depuis une page de détail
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
function setSlow(on) { S = on ? 3 : 1; document.documentElement.style.setProperty('--s', S); ['#slowmo', '#mini-slow'].forEach((s) => $(s).setAttribute('aria-pressed', on)); }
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
