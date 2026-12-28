/* Plan · v6 : séances détaillées (échauffement, gammes, blocs, récupérations, retour au calme, temps au tour sur piste,
   zone et cardio, durée), plan complet (semaines 1 à 25), une seule ligne de temps, cartes qui se retournent,
   ressenti qui adapte la semaine, « Séance faite », échange de jours par appui long, plan statique ou dynamique.
   Allures : moteur de l'ancienne appli (analyse.ts) pour un VDOT de 54,8 ; allure marathon = temps visé 3:15:00. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const plan = $('#s-plan'); if (!plan) return;
  const spd = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
  const anim = (el, k, o) => el && el.animate && el.animate(k, { duration: (o.d || 600) * spd(), delay: (o.delay || 0) * spd(), easing: o.e || 'cubic-bezier(.16,1,.3,1)', fill: o.fill || 'both' });
  const fr = (n) => (Math.round(n * 10) / 10).toString().replace('.', ',');
  let NOW = 6, TODAY = 5, TOTAL = 25, START = new Date(2026, 9, 19), RACE_TXT = 'objectif 3:15:00 · départ à 4:37/km';
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'], JLx = { fr: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], pt: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] };
  // initiales des jours dans la langue choisie (une lettre seule ne passe pas par la traduction)
  const jl = () => JLx[(window.TempoLangue || {}).lang] || JLx.fr;
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const openSheet = (k, t, body) => window.TempoFiche.ouvrir(k, t, body);

  const SRC = {
    seiler: 'Seiler 2010, Int J Sports Physiol Perform 5:276-291',
    billat: 'Billat 2001, Sports Med 31:13-31',
    jones: 'Jones et Carter 2000, Sports Med 29:373-386',
    daniels: 'Daniels, Daniels’ Running Formula, 3e éd. 2014',
    bosquet: 'Bosquet et al. 2007, Med Sci Sports Exerc 39:1358-1365',
    frandsen: 'Frandsen et al. 2025, Br J Sports Med',
    maunder: 'Maunder et al. 2021, Sports Med 51:1619-1628',
    friel: 'Friel 2016, The Triathlete’s Training Bible (repère de terrain)',
    blagrove: 'Blagrove et al. 2018, Sports Med 48:1117-1149',
    meeusen: 'Meeusen et al. 2013, Med Sci Sports Exerc 45:186-205',
    foster: 'Foster et al. 2001, J Strength Cond Res 15:109-115',
    silbernagel: 'Silbernagel et al. 2007, Am J Sports Med 35:897-906',
    vickers: 'Vickers et Vertosick 2016, BMC Sports Sci Med Rehabil 8:39',
    barnes: 'Barnes et Kilding 2015, Sports Med 45:1041-1052 (côtes, économie de course)',
    terrain: 'Règle de terrain de Tempo : +7 % par semaine au plus, une semaine légère sur quatre',
    h48: 'Règle de terrain : un jour facile entre deux séances dures',
    rattrape: 'Règle de terrain de Tempo : une séance manquée n’est pas rattrapée',
    cou: 'Eichner 1993, Phys Sportsmed 21:125-135 (« règle du cou », règle de terrain)',
    reprise: 'Règle de terrain de Tempo : après un arrêt, autant de jours faciles que de jours sans courir',
    recup: 'Daniels : récupération d’environ 1 min pour 5 min au seuil, égale ou un peu plus courte que l’effort en VO2 max',
    // moteur adaptatif (core/coach-moteur.ts)
    plews: 'Plews et al. 2013, Sports Med 43:773-781 (VFC : moyenne sur 7 jours)',
    buchheit: 'Buchheit 2014, Front Physiol 5:73 (suivi par la fréquence cardiaque)',
    fullagar: 'Fullagar et al. 2015, Sports Med 45:161-186 (sommeil et performance)',
    halson: 'Halson 2014, Sports Med 44 Suppl 1:S13-S23 (sommeil de l’athlète)',
    kiviniemi: 'Kiviniemi et al. 2007, Eur J Appl Physiol 101:743-751 (entraînement guidé par la VFC)',
    pfitzinger: 'Pfitzinger et Douglas, Advanced Marathoning, 3e éd. 2019',
    mujika: 'Mujika et Padilla 2003, Med Sci Sports Exerc 35:1182-1187 (affûtage)'
  };
  const src = (ks) => `<p class="src mono">Source${ks.length > 1 ? 's' : ''} : ${[...new Set(ks)].map((k) => SRC[k]).join(' · ')}</p>`;

  /* ═════════ Allures et cardio (VDOT 54,8 · FC max 195 · seuils 160 et 170–179) ═════════ */
  const PACE = { E: [271, 303], REC: 312, M: 277, T: 235, I: 214, R: 200, K3: 207, K5: 216, K10: 227 }; // remplacées par celles du moteur quand un plan est créé
  const HR = { E: 'FC < 160', REC: 'FC < 150', M: 'FC 158–168', T: 'FC 170–178', I: 'FC ≥ 179 en fin de bloc', R: 'cardio sans objet, trop court', hill: 'effort fort, contrôlé', fart: 'au ressenti' };
  HR.K3 = HR.I; HR.K5 = HR.I; HR.K10 = HR.T; // plans d'avant les allures 3, 5 et 10 km : remplacées par celles du moteur
  const ZONE = { E: 'Z1–Z2', REC: 'Z1', M: 'Z3', T: 'Z4', I: 'Z5', R: 'Z5+', hill: 'Z5', fart: 'Z2–Z4', K3: 'Z5', K5: 'Z5', K10: 'Z4' };
  const mmss = (s) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  // séances de qualité : toujours une fourchette autour de l'allure de Daniels — ±1,5 % à l'allure marathon et au seuil,
  // ±2 % en VMA et en vitesse (règle de terrain de Tempo : l'allure exacte varie avec le vent, le terrain, la forme du jour)
  // allures 3 km, 5 km, 10 km (moteur, core/engine.ts avecDerivees) ; plans plus anciens : écarts moyens de Daniels vers VDOT 60
  const derivees = (p) => ({ K3: Math.round(p.K3 || p.I * 0.97), K5: Math.round(p.K5 || p.I * 1.01), K10: Math.round(p.K10 || p.T * 0.965) });
  const BAND = { M: 0.015, T: 0.015, I: 0.02, R: 0.02, K3: 0.02, K5: 0.02, K10: 0.015 };
  const rng = (k) => { const v = PACE[k] || 0, d = BAND[k] || 0.015; return [v * (1 - d), v * (1 + d)]; };
  const tR = (sec0, k) => { const [a, b] = rng(k); return `${mmss(sec0 * a / PACE[k])}–${mmss(sec0 * b / PACE[k])}`; };
  const paceR = (k) => { const [a, b] = rng(k); return `${mmss(a)}–${mmss(b)}/km`; };
  const pace = (k) => k === 'E' ? `${mmss(PACE.E[0])}–${mmss(PACE.E[1])}/km` : k === 'REC' ? `${mmss(PACE.REC)}/km ou plus lent` : paceR(k);
  const paceMid = (k) => k === 'E' ? (PACE.E[0] + PACE.E[1]) / 2 : k === 'REC' ? PACE.REC + 13 : k === 'hill' ? PACE.E[0] + 13 : k === 'fart' ? (PACE.E[0] + PACE.T) / 2 : PACE[k];
  const dur = (sec) => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
  const tps = (sec) => sec < 60 ? `${sec} s` : sec % 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : `${sec / 60} min`;
  const recTxt = (r) => r.how === 'descente' ? 'redescente en trottinant' : r.d ? `${r.d} m de ${r.how}` : `${tps(r.t)} de ${r.how}`;
  const lapTxt = (d, k) => d % 400 === 0 ? `${d / 400 === 1 ? '1 tour' : fr(d / 400) + ' tours'}, ${tR(PACE[k] * 0.4, k)} au tour` : d === 1000 ? `2,5 tours, ${tR(PACE[k] * 0.4, k)} au tour` : d === 200 ? `½ tour, ${tR(PACE[k] * 0.2, k)}` : '';

  /* ═════════ Séances : une structure (spec) d'où sortent le résumé, les étapes, la durée et le profil ═════════ */
  // segment : wu / cd (km facile), run (km à une allure), drills, strides (n), rep (n × distance ou durée, récupération)
  const recSec = (g) => !g.rec ? 0 : g.rec.how === 'descente' ? (g.t || 30) * 1.3 : g.rec.t || (g.rec.how === 'marche' ? g.rec.d * 0.75 : g.rec.d * 0.34);
  const repKm = (g) => g.n * (g.d ? g.d / 1000 : g.t / paceMid(g.p)) + (g.n - 1) * (!g.rec || g.rec.how === 'marche' ? 0 : g.rec.d ? g.rec.d / 1000 : recSec(g) / 340);
  const segKm = (g) => g.k === 'rep' ? repKm(g) : g.k === 'strides' || g.k === 'drills' ? 0 : g.k === 'walk' ? g.n * (g.run / paceMid('E') + g.walk / 570) : g.km;
  const segSec = (g) => g.k === 'rep' ? g.n * (g.t || g.d / 1000 * paceMid(g.p)) + (g.n - 1) * recSec(g)
    : g.k === 'strides' ? g.n * 60 : g.k === 'drills' ? 300 : g.k === 'walk' ? g.n * (g.run + g.walk) : g.km * paceMid(g.p || 'E');
  // distance arrondie au km : les récupérations trottinées sont estimées, une décimale serait une fausse précision
  const specKm = (sp) => sp ? Math.max(1, Math.round(sp.seq.reduce((a, g) => a + segKm(g), 0))) : 0;
  const K = (x) => Math.max(1, Math.round(x));
  const specSec = (sp) => sp ? sp.seq.reduce((a, g) => a + (sp.lp && g.k === 'run' && g.p === 'E' ? g.km * sp.lp : segSec(g)), 0) : 0; // lp : allure de la sortie longue (moteur)
  const repName = (g) => g.d ? `${g.n} × ${g.d >= 1000 && g.d % 1000 === 0 ? g.d / 1000 + ' km' : g.d + ' m'}` : `${g.n} × ${tps(g.t)}`;
  const mk = (t, f, seq, o = {}) => { const spec = { seq, ...o }; const s = { t, f, spec, renfo: !!o.renfo }; s.km = specKm(spec); return s; };
  const wuSeg = (km) => ({ k: 'wu', km, p: 'E' }), cdSeg = (km) => ({ k: 'cd', km, p: 'REC' });
  const S_ = {
    footing: (km, o = {}) => mk(o.title || 'Footing', 'e', [{ k: 'run', km: K(km), p: o.rec ? 'REC' : 'E' }, ...(o.strides ? [{ k: 'strides', n: o.strides }] : [])], { zone: o.rec ? ZONE.REC : ZONE.E, hr: o.rec ? HR.REC : HR.E, renfo: o.renfo }),
    longue: (km, am = null, o = {}) => {
      km = K(km);
      if (!am) return mk(o.title || 'Sortie longue', 'l', [{ k: 'run', km, p: 'E' }], { zone: 'Z2', hr: HR.E, fuel: km >= 20, renfo: o.renfo });
      const core = am.n * am.km + (am.n - 1) * 1;
      return mk(`Sortie longue · ${am.n > 1 ? `${am.n} × ${fr(am.km)} km` : fr(am.km) + ' km'} à l’allure marathon`, 'l', [{ k: 'run', km: Math.max(6, km - core), p: 'E' }, { k: 'rep', n: am.n, d: am.km * 1000, p: 'M', rec: am.n > 1 ? { d: 1000, how: 'trot facile' } : null }], { zone: 'Z2 + Z3', hr: `${HR.E}, puis ${HR.M} sur les blocs`, fuel: true });
    },
    seuil: (km, n, min, o = {}) => { const rec = { t: Math.max(60, Math.round(min / 5) * 60), how: 'trot' }; const g = { k: 'rep', n, t: min * 60, p: 'T', rec }; const core = repKm(g); const w = Math.max(3, Math.round((km - core) / 2)), c = Math.max(2, K(km - core - w));
      return mk(`Seuil ${n} × ${min} min`, 'q', [wuSeg(w), { k: 'drills' }, { k: 'strides', n: 3 }, g, cdSeg(c)], { zone: ZONE.T, hr: HR.T, renfo: o.renfo }); },
    seuilPiste: (km, n, d, o = {}) => { const g = { k: 'rep', n, d, p: 'T', rec: { t: 60, how: 'trot' }, lap: true }; const core = repKm(g); const w = Math.max(3, Math.round((km - core) / 2)), c = Math.max(2, K(km - core - w));
      return mk(`Seuil sur piste ${n} × ${d} m`, 'q', [wuSeg(w), { k: 'drills' }, { k: 'strides', n: 3 }, g, cdSeg(c)], { zone: ZONE.T, hr: HR.T, piste: true, renfo: o.renfo }); },
    vma: (km, n, d, o = {}) => { const rec = { t: Math.max(60, Math.round(d / 1000 * PACE.I * 0.85 / 30) * 30), how: 'trot' }; const g = { k: 'rep', n, d, p: 'I', rec, lap: true }; const core = repKm(g); const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      return mk(`${o.title || 'VMA'} ${n} × ${d} m`, 'v', [wuSeg(w), { k: 'drills' }, { k: 'strides', n: 4 }, g, cdSeg(c)], { zone: ZONE.I, hr: HR.I, piste: true, renfo: o.renfo }); },
    vitesse: (km, n, d, o = {}) => { const g = { k: 'rep', n, d, p: 'R', rec: { d, how: d <= 200 ? 'marche' : 'trot' }, lap: true }; const core = repKm(g); const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      return mk(`Vitesse sur piste ${n} × ${d} m`, 'v', [wuSeg(w), { k: 'drills' }, { k: 'strides', n: 4 }, g, cdSeg(c)], { zone: ZONE.R, hr: HR.R, piste: true, renfo: o.renfo }); },
    cotes: (km, n, sec, o = {}) => { const g = { k: 'rep', n, t: sec, p: 'hill', rec: { how: 'descente' } }; const core = repKm(g); const w = Math.max(3, K(km - core - 2));
      return mk(`Côtes ${n} × ${tps(sec)}`, 'v', [wuSeg(w), { k: 'drills' }, g, cdSeg(2)], { zone: ZONE.hill, hr: HR.hill, renfo: o.renfo }); },
    fartlek: (km, n, o = {}) => { const g = { k: 'rep', n, t: 60, p: 'fart', rec: { t: 60, how: 'trot' } }; const core = repKm(g); const w = Math.max(3, K(km - core - 2));
      return mk(`Footing et ${n} × 1 min allègres`, 'e', [wuSeg(w), g, cdSeg(2)], { zone: ZONE.fart, hr: HR.fart, renfo: o.renfo }); },
    am: (km, n, dkm, o = {}) => { const g = { k: 'rep', n, d: dkm * 1000, p: 'M', rec: { t: 120, how: 'trot' } }; const core = repKm(g); const w = Math.max(3, Math.round((km - core) / 2)), c = Math.max(2, K(km - core - w));
      return mk(`Allure marathon ${n} × ${fr(dkm)} km`, 'q', [wuSeg(w), { k: 'strides', n: 3 }, g, cdSeg(c)], { zone: ZONE.M, hr: HR.M, renfo: o.renfo }); },
    repos: (renfo) => ({ t: 'Repos', f: 'r', spec: null, km: 0, renfo: !!renfo }),
    race: () => ({ t: 'Marathon', f: 'race', km: 42.2, spec: { seq: [{ k: 'run', km: 5, p: 'M', label: '0 – 5 km', note: 'à 4:40/km, un peu sous l’allure' }, { k: 'run', km: 30, p: 'M', label: '5 – 35 km', note: 'à 4:37/km, régulier' }, { k: 'run', km: 7.2, p: 'M', label: '35 km → arrivée', note: 'ce qui reste' }], zone: 'Z3', hr: 'FC 158–170', fuel: true } })
  };

  // Résumé d'une ligne (face avant) et étapes détaillées (dos)
  // Renfo du jour : séance A le 1er jour marqué de la semaine, B le 2e (core/strength.ts, sessionKeyFor)
  const RF_MIN = { 'base-A': 35, 'base-B': 35, 'spec-A': 40, 'spec-B': 40, taper: 20 };
  const RF_T = { 'base-A': 'Force générale A', 'base-B': 'Force générale B', 'spec-A': 'Force lourde et pliométrie A', 'spec-B': 'Force lourde et pliométrie B', taper: 'Entretien de la force' };
  // Plan › « Renfo dans le plan » : gardé sur le téléphone (clé coach-renfo, '0' = sans renfo). Avant, l'interrupteur
  // n'était ni enregistré ni branché : le renfo restait dans le plan.
  const renfoOn = () => { try { return localStorage.getItem('coach-renfo') !== '0'; } catch (e) { return true; } };
  const renfoKey = (w, i) => {
    if (!renfoOn()) return null;
    const D = W[w] && W[w].days; if (!D || !D[i] || !D[i].renfo) return null;
    const nth = D.slice(0, i).filter((x) => x.renfo).length % 2, nm = (PH[phaseOf(w)] || {}).n;
    return nm === 'Spécifique' ? (nth ? 'spec-B' : 'spec-A') : nm === 'Affûtage' ? (nth ? null : 'taper') : (nth ? 'base-B' : 'base-A');
  };
  // renfo individualisé (moteur, cahier du coach lot 4) : niveau selon l'expérience, sauts selon les prérequis, spécialité
  const renfoOpts = (w, eqP) => {
    const R = ENGINE && ENGINE.renfo;
    if (!R) return { level: eqP === 2 ? 2 : 1, opts: {} };
    return { level: w + 1 >= R.niveau2Des ? 2 : 1, opts: { sauts: R.sautsDes != null && w + 1 >= R.sautsDes, spec: R.spec } };
  };
  const brief = (s) => {
    const sp = s.spec; if (!sp) return '';
    if (s.f === 'race') return s.inter ? `${s.prio === 'A' ? 'course principale' : s.prio === 'C' ? 'course en charge, comme une séance' : 'course de préparation'} · objectif ${hmsT(s.sec)} · départ à ${mmss(s.sec / (s.dist || s.km))}/km` : RACE_TXT;
    const rep = sp.seq.find((g) => g.k === 'rep'), wu = sp.seq.find((g) => g.k === 'wu');
    // séance en plusieurs blocs (pyramide, échelle, 30/30, Mona…) : le titre dit la forme, on ajoute l'allure et le cardio
    if (sp.seq.filter((g) => g.k === 'rep').length > 1) return [wu ? `${fr(wu.km)} km d’éch.` : '', rep.p === 'fart' || sp.jeu === 'mona' ? 'au ressenti' : `à ${paceR(rep.p)}`, sp.hr].filter(Boolean).join(' · ');
    if (s.f === 'l' && rep) return `${fr(sp.seq[0].km)} km facile + ${rep.n > 1 ? repName(rep) : fr(rep.d / 1000) + ' km'} à ${paceR(rep.p || 'M')} · ${HR[rep.p || 'M']}`;
    if (rep && rep.p !== 'fart') return [wu ? `${fr(wu.km)} km d’éch.` : '', rep.p === 'hill' ? `${repName(rep)} en côte` : rep.d ? `${repName(rep)} en ${tR(rep.d / 1000 * PACE[rep.p], rep.p)} (${paceR(rep.p)})` : `${repName(rep)} à ${paceR(rep.p)}`, rep.rec ? `récup. ${recTxt(rep.rec)}` : ''].filter(Boolean).join(' · ');
    const run = sp.seq.find((g) => g.k === 'run');
    return [run ? pace(run.p) : '', sp.hr, sp.seq.some((g) => g.k === 'strides') ? `${sp.seq.find((g) => g.k === 'strides').n} lignes droites` : rep ? `${rep.n} × 1 min allègres` : ''].filter(Boolean).join(' · ');
  };
  const stepsHTML = (s) => {
    const sp = s.spec; if (!sp) return '';
    const li = (b, t) => `<li><b>${b}</b><span>${t}</span></li>`;
    const rows = sp.seq.map((g) => {
      if (g.k === 'walk') return li('Course-marche', `${g.n} fois : ${tps(g.run)} de course très facile, puis ${g.walk ? tps(g.walk) + ' de marche' : 'sans marcher'}. Tu dois pouvoir parler en courant.`);
      if (g.k === 'wu') return li('Échauffement', `${fr(g.km)} km à ${pace('E')}, ${HR.E}`);
      if (g.k === 'cd') return li('Retour au calme', `${fr(g.km)} km très facile, ${HR.REC}`);
      if (g.k === 'drills') return li('Gammes', '5 min : montées de genoux, talons-fesses, pas chassés, foulées bondissantes');
      if (g.k === 'strides') return li(`${g.n} lignes droites`, '80 m en accélérant progressivement, retour en marchant');
      if (g.k === 'run') return li(g.label || `${fr(g.km)} km`, g.note || (sp.lp && g.p === 'E' ? `vers ${mmss(sp.lp)}/km (endurance ${pace('E')}), ${HR.E}` : `à ${pace(g.p)}, ${HR[g.p] || HR.E}`));
      if (g.k === 'rep') {
        const p = g.p === 'hill' ? 'en côte de 6 à 8 %, effort fort et contrôlé' : g.p === 'fart' ? 'allègre, sans forcer' : `à ${paceR(g.p)}${g.d ? ` · ${tR(g.d / 1000 * PACE[g.p], g.p)} la répétition` : ''}`;
        const lap = (g.lap || sp.piste) && g.d > 400 && lapTxt(g.d, g.p) ? ` · ${lapTxt(g.d, g.p)}` : '';
        return li(repName(g), `${p}${lap} · ${HR[g.p] || ''}`.replace(/ · $/, '') + (g.rec ? `<em class="rec">Récupération : ${recTxt(g.rec)}${g.rec.t || g.rec.how === 'descente' ? '' : ''}</em>` : ''));
      }
      return '';
    }).join('');
    const fuel = sp.fuel ? li('Boire et manger', s.km >= 30 ? '60 à 90 g de glucides par heure, boire 400 à 800 ml par heure' : '30 à 60 g de glucides par heure dès la 1re heure, boire régulièrement') : '';
    return `<div class="bk-kv"><span><b>${dur(specSec(sp))}</b><small>durée</small></span><span><b>${fr(s.km)} km</b><small>distance</small></span><span><b>${sp.zone}</b><small>zone</small></span></div>
      <p class="bk-h mono">Déroulé${sp.piste ? ' · sur piste' : ''}</p><ol class="steps3">${rows}${fuel}</ol>${sp.seq.some((g) => g.k === 'rep' && BAND[g.p]) ? '<p class="bk-p small mono">Fourchette : ±1,5 % autour de l’allure de Daniels au seuil et à l’allure marathon, ±2 % en VMA et en vitesse (règle de terrain).</p>' : ''}${sp.piste && !pisteOn ? '<p class="bk-p small">Sans piste : fais les répétitions au temps, sur une route plate (même allure, même récupération).</p>' : ''}`;
  };
  // Profil de la séance : largeur = durée, hauteur = intensité
  const H_ = { E: 0.32, REC: 0.22, M: 0.55, T: 0.72, I: 0.9, R: 1, hill: 0.95, fart: 0.6, rec: 0.16 };
  const segments = (s) => {
    const parts = []; s.spec.seq.forEach((g) => {
      if (g.k === 'rep') for (let i = 0; i < g.n; i++) { parts.push([g.t || (g.d / 1000 * paceMid(g.p)), g.p, 1]); if (i < g.n - 1 && g.rec) parts.push([recSec(g), 'rec', 0]); }
      else if (g.k === 'strides') parts.push([g.n * 60, 'E', 0]);
      else if (g.k !== 'drills') parts.push([segSec(g), g.p || 'E', 0]);
    });
    return parts;
  };
  const shape = (s) => {
    if (!s.spec) return '';
    const parts = segments(s);
    const tot = parts.reduce((a, p) => a + p[0], 0); let x = 0;
    return `<svg class="shp" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true">${parts.map(([t, p, hard]) => { const w = t / tot * 100, h = (H_[p] || .3) * 16; const r = `<rect x="${x.toFixed(2)}" y="${(16 - h).toFixed(2)}" width="${Math.max(0.4, w - 0.3).toFixed(2)}" height="${h.toFixed(2)}" class="${hard ? 'hd' : ''}"/>`; x += w; return r; }).join('')}</svg>`;
  };

  /* ═════════ Le plan complet : 25 semaines ═════════ */
  let PH = [
    { n: 'Base', c: 'Base', a: 1, b: 5, but: 'Monter le volume facile par paliers et habituer tendons et muscles.', cle: 'Footings, sortie longue, lignes droites, côtes courtes.', s: ['seiler', 'terrain'] },
    { n: 'Développement', c: 'Développement', a: 6, b: 12, but: 'Relever le seuil et la VO2 max, sur une base facile qui continue de grandir.', cle: 'Seuil en blocs, VMA sur piste, côtes.', s: ['jones', 'billat'] },
    { n: 'Spécifique', c: 'Spécifique', a: 13, b: 22, but: 'Rendre l’allure marathon facile à tenir, longtemps. Le volume atteint son pic.', cle: 'Sorties longues avec blocs à l’allure marathon, seuil long.', s: ['daniels', 'maunder'] },
    { n: 'Affûtage', c: 'Affût.', a: 23, b: 25, but: 'Faire disparaître la fatigue sans perdre la forme : volume réduit de 41 à 60 %, intensité gardée.', cle: 'Séances courtes à l’allure de course.', s: ['bosquet'] }
  ];
  const phaseOf = (w) => PH.findIndex((p) => w >= p.a && w <= p.b);
  let VOL = [52.5, 56, 60, 64, 54, 68.5, 73, 78, 66, 80, 82, 84, 71, 84, 85, 86, 73, 86, 86, 84, 74, 80, 64, 48, 30];
  let LIGHT = new Set([5, 9, 13, 17, 21]);
  const monday = (w) => new Date(START.getFullYear(), START.getMonth(), START.getDate() + (w - 1) * 7);
  const dayDate = (w, i) => new Date(START.getFullYear(), START.getMonth(), START.getDate() + (w - 1) * 7 + i);
  const PICK = (arr, w) => arr[w % arr.length];
  // Gabarits : chaque jour = fonction (km alloué) → séance ; part = part du volume de la semaine
  const tpl = (w) => {
    const ph = phaseOf(w), light = LIGHT.has(w);
    if (w === 25) return [[0.23, (k) => S_.footing(k)], [0.33, (k) => S_.am(k, 3, 1, { renfo: false })], [0, () => S_.repos()], [0.23, (k) => S_.footing(k, { rec: true, title: 'Footing très facile' })], [0, () => S_.repos()], [0.21, (k) => S_.footing(k, { strides: 4, title: 'Footing et lignes droites' })], ['race', () => S_.race()]];
    if (ph === 0) return [[0.14, (k) => S_.footing(k)], [0.16, (k) => S_.footing(k, { strides: 6, title: 'Footing et lignes droites', renfo: 1 })], [0, () => S_.repos()], [0.18, (k) => S_.footing(k, { title: 'Endurance fondamentale' })], [0, () => S_.repos()], [0.16, (k) => w % 2 ? S_.fartlek(k, 6) : S_.cotes(k, 8, 20)], ['long', (k) => S_.longue(k)]];
    if (ph === 1) {
      const q1 = light ? (k) => S_.footing(k, { strides: 6, title: 'Footing et lignes droites', renfo: 1 }) : (k) => [() => S_.vma(k, 6, 1000, { renfo: 1 }), () => S_.vma(k, 5, 1200, { renfo: 1 }), () => S_.vma(k, 8, 800, { renfo: 1 }), () => S_.vitesse(k, 12, 200, { renfo: 1 })][w % 4]();
      const q2 = light ? (k) => S_.seuil(k, 2, 8) : (k) => [() => S_.seuil(k, 3, 10), () => S_.seuilPiste(k, 6, 1000), () => S_.seuil(k, 3, 12), () => S_.seuil(k, 2, 15)][w % 4]();
      return [[0.12, (k) => S_.footing(k, { rec: true, title: 'Footing de récupération' })], [0.17, q1], [0, () => S_.repos()], [0.15, (k) => S_.footing(k, { title: 'Endurance fondamentale' })], [0.10, (k) => S_.footing(k, { rec: true, title: 'Footing de récupération' })], [0.19, q2], ['long', (k) => S_.longue(k)]];
    }
    if (ph === 2) {
      const q = light ? (k) => S_.footing(k, { strides: 6, title: 'Footing et lignes droites', renfo: 1 }) : (k) => [() => S_.seuil(k, 3, 10, { renfo: 1 }), () => S_.seuil(k, 2, 12, { renfo: 1 }), () => S_.seuilPiste(k, 6, 1000, { renfo: 1 }), () => S_.seuil(k, 3, 10, { renfo: 1 })][w % 4]();
      const am = light ? null : PICK([{ n: 1, km: 6 }, { n: 2, km: 4 }, { n: 1, km: 8 }, { n: 2, km: 5 }], w);
      return [[0.11, (k) => S_.footing(k, { rec: true, title: 'Footing de récupération' })], [0.17, q], [0, () => S_.repos()], [0.16, (k) => S_.footing(k, { title: 'Endurance fondamentale' })], [0.09, (k) => S_.footing(k, { rec: true, title: 'Footing de récupération' })], [0.13, (k) => S_.footing(k, { strides: 6, title: 'Footing et lignes droites' })], ['long', (k) => S_.longue(k, am)]];
    }
    return [[0.14, (k) => S_.footing(k)], [0.2, (k) => S_.am(k, w === 23 ? 3 : 2, 3, { renfo: w === 23 })], [0, () => S_.repos()], [0.18, (k) => S_.footing(k, { title: 'Endurance fondamentale' })], [0, () => S_.repos()], [0.14, (k) => S_.footing(k, { strides: 6, title: 'Footing et lignes droites' })], ['long', (k) => S_.longue(k)]];
  };
  // Semaines 5 à 7 : celles du prototype (statuts et chiffres de la semaine en cours)
  const done = (s, st, d) => Object.assign(s, { st, d });
  const FIXED = {
    5: () => [done(S_.footing(8, { rec: true, title: 'Footing de récupération' }), 'ok', '5:16/km'), done(S_.vma(10.2, 10, 400, { title: 'VMA', renfo: 1 }), 'ok', '400 m en 1:25 à 1:27'), S_.repos(), done(S_.seuil(14.1, 2, 15), 'ok', 'blocs à 3:54 et 3:56/km'), done(S_.footing(8), 'miss', ''), S_.repos(), done(S_.longue(24, null, { title: 'Sortie longue progressive' }), 'ok', '4:58/km, fin à 4:40')],
    6: () => [done(S_.footing(8, { rec: true, title: 'Footing de récupération' }), 'mid', '5:02/km, trop vite'), done(S_.vma(12, 6, 1000, { title: 'VMA', renfo: 1 }), 'ok', 'répétitions à ±3 s'), S_.repos(), done(S_.footing(10, { title: 'Endurance fondamentale' }), 'ok', '4:52/km'), done(S_.footing(7, { rec: true, title: 'Footing de récupération' }), 'ok', '7,3 km à 5:14/km'), S_.seuil(13.2, 3, 10, { renfo: 1 }), S_.longue(18, { n: 1, km: 3 })],
    7: () => [S_.footing(8, { rec: true, title: 'Footing de récupération' }), S_.seuil(13, 4, 8, { renfo: 1 }), S_.repos(), S_.footing(11, { title: 'Endurance fondamentale' }), S_.footing(7, { rec: true, title: 'Footing de récupération' }), S_.cotes(11, 8, 60), S_.longue(22)]
  };
  const W = {};
  let prevLong = [];
  for (let w = 1; w <= TOTAL; w++) {
    let days;
    if (FIXED[w]) days = FIXED[w]();
    else {
      const T = tpl(w), V = Math.round(VOL[w - 1]);
      const cap = prevLong.length ? Math.min(32, Math.floor(Math.max(...prevLong.slice(-4)) * 1.1)) : 99;
      const others = T.reduce((a, [p]) => a + (typeof p === 'number' ? Math.round(V * p) : 0), 0);
      days = T.map(([p, fn]) => p === 'long' ? fn(Math.min(cap, Math.round(V - others))) : p === 'race' ? fn() : fn(Math.round(V * p)));
      // si la sortie longue a été plafonnée, le reste va sur l'endurance fondamentale
      const gap = Math.round(V - days.filter((s) => s.f !== 'race').reduce((a, s) => a + s.km, 0));
      if (gap && w < 25) { const k = days.findIndex((s) => /Endurance fondamentale/.test(s.t)); if (k > -1) days[k] = S_.footing(Math.max(4, days[k].km + gap), { title: 'Endurance fondamentale' }); }
      days.forEach((x, i) => {
        if (w < NOW) {
          if (x.f === 'r') { x.st = x.renfo ? 'rok' : ''; x.d = x.renfo ? 'renfo fait' : ''; return; }
          const miss = (w === 3 && i === 4), mid = (w === 2 && i === 3) || (w === 4 && i === 5);
          x.st = miss ? 'miss' : mid ? 'mid' : 'ok';
          x.d = miss ? '' : mid ? (x.f === 'e' ? '4:24/km, trop vite' : 'dernier bloc 8 s trop lent') : x.f === 'q' || x.f === 'v' ? 'répétitions à ±4 s' : PICK(['4:49/km', '4:55/km', '4:51/km', '5:01/km'], w + i);
        } else x.st = x.f === 'r' ? '' : 'p';
      });
    }
    days.forEach((x, i) => { x.det = w + '-' + i; if (x.st === undefined) x.st = x.f === 'r' ? (w < NOW ? 'rok' : '') : 'p'; });
    const lg = Math.max(...days.filter((x) => x.f === 'l').map((x) => x.km), 0); if (lg) prevLong.push(lg);
    W[w] = { days };
  }

  /* ═════════ Une seule ligne de temps (sans le grand « 19 ») ═════════ */
  $$('.goal-n, .goal-u', plan).forEach((n) => { n.hidden = true; });
  const oldPh = $('.phases', plan); if (oldPh) oldPh.hidden = true;
  const goalKv = $('.goal-kv', plan);
  let EST = null;
  if (goalKv && !$('.goal-st', plan)) goalKv.insertAdjacentHTML('afterend', '<p class="goal-st mono"><i></i>temps visé réaliste · plan de 25 semaines · 52 → 86 km/sem</p>');
  let MAX = 86, RACEW = new Set();
  // chaque barre de semaine est découpée en ses sorties (de bas en haut, du lundi au dimanche) :
  // rouge = qualité (seuil, VMA, course), noir = facile et sortie longue ; pleine = faite, contour = à venir
  const segs = (w) => {
    const D = (W[w] && W[w].days) || [];
    const R = D.filter((x) => x.km > 0 && !x.cancel && !x.skipped);
    if (!R.length) return '';
    return `<span class="sg">${R.map((x) => { const q = ['q', 'v'].includes(x.f), race = x.f === 'race', past = ['ok', 'mid', 'rok'].includes(x.st) || x.manual, miss = x.st === 'miss';
      return `<i class="${q ? 'q' : ''}${race ? ' rc' : ''}${past ? ' f' : ''}${miss ? ' m' : ''}" style="flex:${x.km}"></i>`; }).join('')}</span>`;
  };
  const tl = document.createElement('section');
  tl.className = 'tl';
  const tlHTML = () => `<div class="sec-h"><span class="mono">Ton plan en ${TOTAL} semaine${TOTAL > 1 ? 's' : ''}</span></div>
    <div class="tl-ch">${PH.map((p) => `<div class="pg" style="flex:${p.b - p.a + 1}">${Array.from({ length: p.b - p.a + 1 }, (_, k) => { const w = p.a + k, v = VOL[w - 1];
      const cl = [w < NOW ? 'done' : w === NOW ? 'now' : 'next', LIGHT.has(w) ? 'light' : '', (w === TOTAL && RACE_TXT) || RACEW.has(w) ? 'race' : ''].join(' ');
      return `<button type="button" class="${cl}" data-w="${w}" style="height:${Math.max(6, v / MAX * 100)}%" aria-label="Semaine ${w}, ${fr(v)} km">${segs(w)}${(() => { const pk = v === MAX && !VOL.slice(0, w - 1).includes(MAX); /* semaine en cours = semaine du pic : une seule étiquette (elles se chevauchaient) */ return w === NOW ? `<b class="mono">auj.${pk ? ' · ' + Math.round(MAX) + ' km' : ''}</b>` : pk ? `<b class="mono pk">${Math.round(MAX)} km</b>` : ''; })()}</button>`; }).join('')}</div>`).join('')}
    </div>
    <div class="tl-ph">${PH.map((p, i) => `<button type="button" class="tl-p" style="flex:${p.b - p.a + 1}" aria-pressed="false" data-p="${i}"><i></i><span>${p.c}</span></button>`).join('')}</div>
    <div class="ph-info wk-back" aria-live="polite" hidden></div>`;
  tl.innerHTML = tlHTML();
  ($('.goal', plan) || oldPh).after(tl);
  const info = $('.ph-info', tl);
  const showPh = (i) => {
    $$('.tl-p', tl).forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    $$('.tl-ch .pg', tl).forEach((g, k) => g.classList.toggle('dim', k !== i));
  };
  // Le dos de la barre : la phase et les garde-fous de la semaine touchée (cachés tant qu'on ne touche pas)
  let backOpen = false;
  const fillBack = () => {
    const p = PH[phaseOf(cur)], m = monday(cur), e = dayDate(cur, 6);
    info.innerHTML = `<div class="wb-top"><p class="mono ph-k">Semaine ${cur} · ${m.getDate()} ${MOIS[m.getMonth()]} – ${e.getDate()} ${MOIS[e.getMonth()]}${cur === NOW ? ' · tu es ici' : ''}</p><button type="button" class="wb-x" aria-label="Fermer">×</button></div>
      <p class="mono wb-ph">${p.n} · sem. ${p.a} – ${p.b}</p><p class="ph-but">${p.but}</p><p class="ph-cle"><b>Séances clés</b> — ${p.cle}</p>${src(p.s)}`;
    info.appendChild(guard); renderGuard(false);
  };
  const openBack = (w) => {
    const same = backOpen && w === cur; go(w, Math.sign(w - cur)); showPh(phaseOf(w));
    $$('.tl-ch button', tl).forEach((b) => b.classList.toggle('open', !same && +b.dataset.w === w));
    if (same) return closeBack();
    backOpen = true; fillBack(); info.hidden = false;
    anim(info, [{ opacity: 0, transform: 'perspective(800px) rotateX(-70deg)', transformOrigin: 'top' }, { opacity: 1, transform: 'none', transformOrigin: 'top' }], { d: 550, e: 'cubic-bezier(.2,.9,.3,1.1)' });
    $$('.guard li', info).forEach((li, k) => anim(li, [{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none' }], { d: 450, delay: 250 + k * 70 }));
  };
  const closeBack = () => { backOpen = false; $$('.tl-ch button', tl).forEach((b) => b.classList.remove('open')); anim(info, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-6px)' }], { d: 250 }).onfinish = () => { info.hidden = true; }; };
  tl.addEventListener('click', (e) => {
    if (e.target.closest('.wb-x')) return closeBack();
    const b = e.target.closest('.tl-p'); if (b) showPh(+b.dataset.p);
    const wb = e.target.closest('.tl-ch button'); if (wb) openBack(+wb.dataset.w);
  });
  showPh(phaseOf(NOW));

  /* ═════════ Rendu d'une semaine ═════════ */
  let cur = NOW, pisteOn = true, ours = false, ENGINE = null;
  ['wk-prev', 'wk-next'].forEach((id) => { const o = document.getElementById(id), n = o.cloneNode(true); o.replaceWith(n); });
  $('#wk-prev').addEventListener('click', () => { if (cur > 1) go(cur - 1, -1); });
  $('#wk-next').addEventListener('click', () => { if (cur < TOTAL) go(cur + 1, 1); });
  $('#wk-bar').hidden = true; // un seul graphique : les sorties sont dans les barres des semaines
  const FAMC = { e: 'facile', q: 'seuil', v: 'vo2', l: 'longue', r: 'repos', race: 'longue' };
  const isPastS = (s) => ['ok', 'mid', 'miss', 'rok'].includes(s.st);
  const isHard = (s) => ['q', 'v', 'l', 'race'].includes(s.f) && !s.cancel;
  const isQual = (s) => ['q', 'v'].includes(s.f) && !s.cancel;
  const status = (s) => s.skipped ? ['mid', 'Pas faite'] : s.manual || s.vu ? ['ok', 'Faite'] : s.adapted ? ['mid', 'Adaptée'] : ({ ok: ['ok', 'Dans la cible'], mid: ['mid', 'À côté'], miss: ['mid', 'Manquée'], p: ['p', 'Prévu'] })[s.st] || null;
  const subText = (s, today) => {
    if (s.skipped) return 'pas faite · pas rattrapée';
    if (s.manual) return 'fait · déclaré à la main, sans données';
    if (s.vu) return 'fait · ' + s.vu;
    if (s.st === 'miss') return 'manqué';
    if (isPastS(s)) return s.d ? (s.st === 'rok' ? s.d : 'fait · ' + s.d) : '';
    if (s.cancel) return 'pas rattrapée';
    if (s.f !== 'r' && s.d && !s.st) return s.d; // jour d'avant la création du plan
    if (s.f === 'r') return s.adapted ? 'pas de course' : s.off ? 'prévu dans ton objectif' : s.autre ? 'vélo ou natation faciles possibles' : '';
    return (today ? 'aujourd’hui · ' : '') + brief(s);
  };
  const weekKm = (w) => W[w].days.filter((s) => s.f !== 'race' || s.charge).reduce((a, s) => a + (s.cancel ? 0 : s.km), 0);
  const runs = (w) => W[w].days.filter((s) => s.km > 0 && !s.cancel).length;
  const card = (s, i, w) => {
    const today = w === NOW && i === TODAY, d = dayDate(w, i), stt = status(s);
    const cls = ['dc', 'fam-' + FAMC[s.f], s.f === 'r' ? 'repos' : '', today ? 'today' : '', s.manual ? 'manual' : '', s.adapted ? 'adapted' : '', s.cancel ? 'cancel' : ''].join(' ');
    const chips = [s.spec && s.spec.piste && !s.cancel ? `<span class="chip2 pst">${pisteOn ? 'Piste' : 'Sur route'}</span>` : '', renfoKey(w, i) ? `<span class="chip2 r">+ Renfo ${RF_MIN[renfoKey(w, i)]} min</span>` : ''].join('');
    return `<li class="v6"><button type="button" class="${cls}" data-i="${i}">
      <span class="dd">${jl()[i]}<b>${d.getDate()}</b></span>
      <span><span class="dt2">${s.t}</span>${subText(s, today) ? `<span class="ds">${subText(s, today)}</span>` : ''}${s.spec && !s.cancel && !isPastS(s) ? shape(s) : ''}${chips ? `<span class="chips2">${chips}</span>` : ''}</span>
      <span class="dk2">${s.km && !s.cancel ? `<span class="km2">${fr(s.km)} km</span>` : ''}${s.spec && !s.cancel ? `<span class="zn mono">${s.spec.zone}</span>` : ''}${stt ? `<span class="st2"><i class="${stt[0]}"></i>${stt[1]}</span>` : ''}</span>
    </button></li>`;
  };
  // phrase du coach : écrite d'après les séances de la semaine affichée (core/phrasesemaine.ts)
  const COACH = (w) => {
    const TD = window.TempoDonnees; if (!ENGINE || !TD || !TD.phraseSemaine) return '';
    return TD.phraseSemaine(W[w].days, { passee: w < NOW, legere: LIGHT.has(w), medical: !!(ENGINE.sante && ENGINE.sante.bloque), affutage: (PH[phaseOf(w)] || {}).n === 'Affûtage' });
  };
  // allures de qualité de la semaine : elles glissent du niveau actuel vers celui de l'objectif (core/engine.ts, wk.paces)
  const paceWeek = (w) => { const p = ENGINE && ENGINE.weeks && ENGINE.weeks[w - 1] && ENGINE.weeks[w - 1].paces; if (p) Object.assign(PACE, { M: Math.round(p.M), T: Math.round(p.T), I: Math.round(p.I), R: Math.round(p.R) }, derivees(p)); };
  const render = (dir, changed = []) => {
    const w = cur, D = W[w].days, SK = window.TempoVrai && window.TempoVrai.semaineKm; // km faits cette semaine : le même chiffre que dans Aujourd'hui
    paceWeek(w);
    const m = monday(w), e = dayDate(w, 6);
    $('#wk-k').textContent = `${w === NOW ? 'Cette semaine' : `Semaine ${w} sur ${TOTAL}`} · ${m.getDate()} ${m.getMonth() === e.getMonth() ? '' : MOIS[m.getMonth()] + ' '}– ${e.getDate()} ${MOIS[e.getMonth()]}` + (w === NOW ? '' : w < NOW ? ' · faite' : '');
    $('#wk-km').textContent = w === 25 ? `${fr(weekKm(w))} km + la course` : `${w === NOW && ENGINE && SK ? `${fr(SK.fait)} / ` : ''}${fr(weekKm(w))} km · ${runs(w)} sorties`;
    const tb = $(`.tl-ch button[data-w="${w}"]`, tl); if (tb) { const og = $('.sg', tb); if (og) og.outerHTML = segs(w); else tb.insertAdjacentHTML('afterbegin', segs(w)); }
    $('#days').innerHTML = D.map((s, i) => card(s, i, w)).join('');
    const co = $('.coach', plan); if (co) co.textContent = COACH(w);
    $('#wk-prev').disabled = w === 1; $('#wk-next').disabled = w === TOTAL;
    $$('.tl-ch button', tl).forEach((b) => b.classList.toggle('sel', +b.dataset.w === w));
    if (backOpen) fillBack(); renderLog();
    const dx = dir ? dir * 40 : 0;
    if (changed.length) changed.forEach((i) => { const li = $$('#days > li')[i]; if (li) anim(li, [{ transform: 'scale(.97)' }, { transform: 'none' }], { d: 520, delay: 80 }); });
    else $$('#days li').forEach((li, i) => anim(li, [{ opacity: 0, transform: `translateX(${dx}px) translateY(${dir ? 0 : 18}px)` }, { opacity: 1, transform: 'none' }], { d: 600, delay: 60 + i * 45 }));
    if (tb) $$('.sg i', tb).forEach((b, i) => anim(b, [{ opacity: 0 }, { opacity: 1 }], { d: 400, delay: i * 50 }));
  };
  const go = (w, dir) => { cur = w; render(dir); };

  /* ═════════ Garde-fous ═════════ */
  const pct = (x) => (x >= 0 ? '+' : '−') + fr(Math.abs(x * 100)) + ' %';
  const guardRows = (w) => {
    const V = weekKm(w), rows = [];
    if (w === 1) rows.push(['Point de départ', `${fr(V)} km, proche de ton volume déclaré`, 1]);
    else if (w >= 23) rows.push(['Affûtage', `${pct(V / 86 - 1)} sur le pic de 86 km`, 1]);
    else if (!weekKm(w - 1) || !V) rows.push(['Semaine légère', `${fr(V)} km, à cause de tes jours sans course`, 1]);
    else if (LIGHT.has(w)) rows.push(['Semaine légère', `${pct(V / weekKm(w - 1) - 1)} sur la semaine ${w - 1}`, 1]);
    else { let p = w - 1; while (LIGHT.has(p)) p--; const r = V / weekKm(p) - 1; rows.push([r > 0.005 ? 'Hausse du volume' : 'Volume stable', `${pct(r)} sur la semaine ${p}${p !== w - 1 ? ', la dernière pleine' : ''}`, r <= 0.075 ? 1 : 0]); }
    const lg = Math.max(0, ...W[w].days.filter((s) => s.f === 'l' && !s.cancel).map((s) => s.km));
    const prev = []; for (let k = Math.max(1, w - 4); k < w; k++) prev.push(...W[k].days.filter((s) => s.f === 'l').map((s) => s.km));
    if (lg && prev.length) { const lim = Math.max(...prev) * 1.1; rows.push(['Plus longue sortie', `${fr(lg)} km, ≤ ${fr(lim)} km (${fr(Math.max(...prev))} km + 10 %)`, lg <= lim + 0.01 ? 1 : 0]); }
    const totS = W[w].days.reduce((a, s) => a + (s.cancel ? 0 : specSec(s.spec)), 0), hardS = W[w].days.reduce((a, s) => a + (s.cancel || !s.spec ? 0 : s.spec.seq.filter((g) => g.k === 'rep' && g.p !== 'fart').reduce((b, g) => b + g.n * (g.t || g.d / 1000 * paceMid(g.p)), 0)), 0);
    if (totS) rows.push(['Temps facile', `≈ ${Math.round((1 - hardS / totS) * 100)} % (repère : ≥ 80 %)`, 1 - hardS / totS >= 0.78 ? 1 : 0]);
    return rows;
  };
  const guard = document.createElement('div');
  guard.className = 'guard';
  // km soutenus d'une sortie longue : à l'allure marathon ou au seuil (une sortie longue avec 6 km au seuil est une séance
  // dure, comme pour le moteur ; avant, seule l'allure marathon comptait)
  const amKm = (s) => s.spec ? s.spec.seq.filter((g) => g.k === 'rep' && (g.p === 'M' || g.p === 'T')).reduce((a, g) => a + g.n * (g.d || 0) / 1000, 0) : 0;
  const isHardPair = (s) => !s.cancel && (['q', 'v', 'race'].includes(s.f) || (s.f === 'l' && amKm(s) >= 6));
  // séances dures qui se suivent autour des jours i et k de la semaine w (dimanche précédent et lundi suivant compris),
  // si on échangeait ces deux jours : [[jour, jour suivant], …] en index -1..7 dans la semaine w
  const pairesDures = (w, i, k) => {
    const D = W[w].days.slice(); [D[i], D[k]] = [D[k], D[i]];
    const at = (j) => j < 0 ? (W[w - 1] && W[w - 1].days[6]) : j > 6 ? (W[w + 1] && W[w + 1].days[0]) : D[j];
    const out = [];
    for (let j = -1; j <= 6; j++) { if (![i, k].some((x) => x === j || x === j + 1)) continue; const a = at(j), b = at(j + 1); if (a && b && isHardPair(a) && isHardPair(b) && !(j < 0 ? isPastS(b) && isPastS(a) : false)) out.push([j, j + 1]); }
    return out.filter((x, n) => out.findIndex((y) => y[0] === x[0]) === n);
  };
  const hardPairs = () => { const D = W[cur].days, out = []; D.forEach((s, i) => { if (D[i + 1] && isHardPair(s) && isHardPair(D[i + 1]) && !isPastS(s)) out.push(i); }); return out; };
  function renderGuard(animate) {
    const rows = guardRows(cur), hp = hardPairs();
    // garde-fous du moteur déclenchés cette semaine (règle, valeur observée, limite) : jamais cachés (audit du 18 déc. 2026)
    const GF = { 'séances': 'Nombre de séances', jours: 'Jours disponibles', hausse: 'Hausse du volume', longue: 'Sortie longue', 'part-longue': 'Part de la sortie longue', 'longue-35': 'Sortie longue', 'durée': 'Durée de séance', 'durée-semaine': 'Temps disponible', 'dur-dur': 'Deux séances dures d’affilée', '80/20': 'Part d’intensité', 'séances-total': 'Nombre de séances', matin: 'Footing du matin', baisse: 'Volume de départ', 'après-course': 'Après la course', allures: 'Allures', 'charge-intense': 'Minutes intenses', 'charge-dures': 'Séances dures', 'charge-meca': 'Charge mécanique', 'allégée': 'Semaine légère', multisport: 'Autres sports' };
    const wNum = cur;
    ((ENGINE && ENGINE.gardeFous) || []).filter((g) => g.w === wNum || (g.w <= 1 && wNum === 1)).forEach((g) => rows.push([`<span>Contrôle du moteur</span> · <span>${GF[g.rule] || g.rule}</span>`, `<span>${g.msg}</span>`, 0]));
    if (cur >= NOW) rows.push(hp.length ? ['Deux séances dures d’affilée', `${JOURS[hp[0]].toLowerCase()} et ${JOURS[hp[0] + 1].toLowerCase()} : garde un jour facile entre les deux`, 0] : ['Récupération entre séances dures', 'au moins un jour facile entre deux', 1]);
    guard.innerHTML = `<p class="mono g-k">Garde-fous de la semaine</p><ul>${rows.map(([a, b, ok]) => `<li class="${ok ? '' : 'warn'}"><i class="${ok ? 'ok' : 'off'}" aria-hidden="true">${ok ? '✓' : '!'}</i><span><b>${a}</b><small>${b}</small></span></li>`).join('')}</ul><button type="button" class="g-why mono">D’où viennent ces repères ? →</button>`;
    if (animate) $$('li', guard).forEach((li, k) => anim(li, [{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none' }], { d: 450, delay: 120 + k * 70 }));
  }
  guard.addEventListener('click', (e) => {
    if (!e.target.closest('.g-why')) return;
    openSheet('Garde-fous', 'D’où viennent ces repères', `<p><b>Plus longue sortie</b> — Une sortie qui dépasse de plus de 10 % la plus longue des 30 derniers jours augmente le risque de blessure, d’après le suivi de 5 205 coureurs et 588 071 séances.</p>${src(['frandsen'])}<p><b>Hausse du volume</b> — +7 % par semaine au plus et une semaine légère sur quatre : ce n’est pas un seuil prouvé, c’est une règle prudente de Tempo.</p>${src(['terrain'])}<p><b>Temps facile</b> — Les meilleurs coureurs d’endurance passent environ 80 % de leur temps sous le premier seuil.</p>${src(['seiler'])}<p><b>Séances dures</b> — Un jour facile entre deux séances dures laisse le temps de récupérer. C’est une pratique d’entraîneurs, pas un seuil mesuré.</p>${src(['h48', 'meeusen'])}`);
  });

  /* ═════════ Le chrono estimé : d'où il vient ═════════ */
  if (goalKv) {
    // la fiche s'ouvre en touchant « Estimé aujourd'hui » (demande de judo, 24 déc. 2026 : plus de lien à part)
    const p = goalKv.children[1];
    p.classList.add('goal-est'); p.setAttribute('role', 'button'); p.tabIndex = 0;
    p.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.click(); } });
    // données réelles du plan (moteur) : niveau, temps de Daniels, correction par le volume au-delà du semi, ± 2,5 %
    p.addEventListener('click', () => {
      const pl = EST;
      if (!pl) return openSheet('Estimation', 'Pas encore d’estimation', '<p><span>Il faut un temps de référence récent (moins de 2 ans) ou quelques semaines de séances avec cardio.</span> <span>Tempo donnera une estimation dès qu’il en aura.</span></p>');
      const gt = $('.goal-t', plan), tt = (gt && gt.innerText.trim().split('\n')[0]) || 'Ton objectif'; // le nom seul, sans la ligne du lieu et de la date
      const pur = window.TempoEngine && window.TempoEngine.timeOf ? window.TempoEngine.timeOf(pl.vdot, pl.goalM) : pl.pred;
      const long = pl.goalM > 21100, lo = pl.pred * 0.975, hi = pl.pred * 1.025;
      const kv = `<div class="kv3"><span>${pl.actuel ? 'VDOT actuel' : 'Niveau (VDOT)'}</span><span>${pl.actuel ? fr(pl.vdot) : window.TempoEngine && window.TempoEngine.niveauTexte ? window.TempoEngine.niveauTexte(pl.vdot, window.TempoEngine.vdotEstime(pl.src && pl.src.vdot)) : fr(pl.vdot)}</span><span>Volume actuel</span><span>${Math.round(pl.kmNow)} km/sem</span><span>Temps « pur » au VDOT</span><span>${hmsT(pur)}</span>${long ? `<span>Corrigé par le volume</span><span>${hmsT(pl.pred)}</span>` : ''}</div>`;
      const why = long ? '<p><b>Pourquoi une fourchette</b> — <span>Au-delà du semi, le niveau seul surestime quand le volume est faible : Tempo allonge le temps de Daniels jusqu’à 9 % sous 60 km par semaine (règle de terrain), et garde ± 2,5 % de marge.</span></p>'
        : '<p><b>Pourquoi une fourchette</b> — <span>Temps de Daniels pour ton niveau, avec ± 2,5 % de marge : forme du jour, parcours, météo.</span></p>';
      const vis = pl.target ? `<p class="note-np">${pl.target < lo ? `Le temps visé (${hmsT(pl.target)}) est plus rapide que la fourchette : ambitieux, les allures du plan partent de ton niveau actuel.` : pl.target > hi ? `Le temps visé (${hmsT(pl.target)}) est plus lent que la fourchette : prudent.` : `Le temps visé (${hmsT(pl.target)}) est dans la fourchette : objectif réaliste.`}</p>` : '';
      openSheet(tt.trim(), `Estimé ${hmsT(lo)} – ${hmsT(hi)}`, kv + (pl.actuel ? '<p><span>L’estimation suit ton VDOT actuel : elle change avec tes séances et tes courses.</span></p>' : '') + why + src(['daniels']) + vis);
    });
  }

  /* ═════════ Le dos de chaque carte ═════════ */
  const FAM = {
    e: { p: 'L’essentiel du plan est facile : environ 80 % du temps sous le premier seuil. C’est ce volume qui construit l’endurance, et il laisse assez de fraîcheur pour réussir les séances dures.', s: ['seiler'] },
    q: { p: 'Le seuil est l’allure que tu tiens environ une heure. Le relever, c’est rendre ton allure de course moins coûteuse. On y travaille en blocs, sans jamais le dépasser.', s: ['jones', 'recup'] },
    v: { p: 'La VO2 max fixe ton plafond. Des répétitions de 1 à 5 min proches de la VMA accumulent du temps à ce plafond, le stimulus qui le relève. La récupération, presque aussi longue que l’effort, permet de tenir l’allure jusqu’au bout.', s: ['billat', 'recup'] },
    l: { p: 'La sortie longue entraîne la durabilité : tenir l’allure quand la fatigue s’installe. Sur marathon, c’est ce qui sépare un chrono tenu d’un mur au 30e km.', s: ['maunder'] },
    r: { p: 'Les progrès se font pendant la récupération, pas pendant la séance. Sans jours faciles ni repos, la fatigue s’accumule et la forme baisse.', s: ['meeusen'] },
    race: { p: 'Partir à l’allure visée et la tenir : sur des millions de marathons, l’allure régulière est la stratégie qui coûte le moins de minutes.', s: ['daniels'] }
  };
  const DET = {
    '6-0': { rows: [['Allure', '≥ 5:12/km', '5:02/km', 0], ['Cardio', '< 150', '156', 0], ['Distance', '8 km', '8 km', 1]], why: 'Le lendemain d’une sortie longue, ce footing devait rester très lent. Courir plus vite les jours faciles ajoute de la fatigue sans stimulus en plus.' },
    '6-1': { rows: [['Répétitions', '6 × 1000 m', '6', 1], ['Allure', '3:34/km', '3:32 à 3:36', 1], ['Récupération', '3 min de trot', '3 min', 1]], why: 'Six blocs à ton allure VMA : environ 21 min près de la VO2 max.' },
    '6-2': { why: 'Une journée sans course après la VMA : la fatigue redescend avant la séance de seuil.' },
    '6-3': { rows: [['Allure', '4:31 – 5:03', '4:52/km', 1], ['Distance', '10 km', '10 km', 1], ['Sous le 1er seuil', '≥ 90 %', '96 %', 1]], why: 'Du volume facile, sans fatigue en plus.' },
    '6-4': { rows: [['Allure', '≥ 5:12/km', '5:14/km', 1], ['Distance', '7 km', '7,3 km', 1]], why: 'Délier les jambes avant le seuil de samedi.' },
    '6-5': { why: 'On passe de 25 à 30 min au seuil cette semaine : c’est l’allure qui porte le marathon.', ok: 'Les trois blocs entre 3:52 et 3:58, cardio du dernier bloc sous 178. Si l’allure baisse et que le cardio monte, coupe le bloc : tu es au-dessus du seuil.' },
    '6-6': { why: 'Les 3 derniers km habituent les jambes à l’allure visée quand elles sont déjà fatiguées.', ok: 'Dérive cardio sous 5 % sur la partie facile (repère de terrain), allure marathon tenue sans forcer.', s2: ['friel'] },
    '7-1': { why: '32 min au seuil en blocs de 8 min : plus de temps à la bonne intensité sans la dépasser.', ok: 'Quatre blocs réguliers à ±5 s, cardio sous 178.' },
    '7-5': { why: 'Force et VO2 max avec moins de choc qu’en descente ou sur piste.', ok: 'Effort égal sur les 8 montées : la dernière aussi rapide que la première.', s2: ['barnes'] },
    '7-6': { why: 'La plus longue du bloc : 22 km, moins de 10 % au-dessus de ta plus longue des 30 jours (24 km).', ok: 'Cardio stable du début à la fin, dérive sous 5 %.', s2: ['frandsen'] }
  };
  const GEN = {
    e: (s) => (/Fartlek|30 s allègres/.test(s.t) ? { why: 'Fartlek veut dire « jeu de vitesse » en suédois : des accélérations au ressenti, sans pression de chrono. Ludique, il réveille les jambes sans fatiguer.', ok: 'Accélérations franches mais relâchées ; le reste vraiment facile.' }
      : { why: /récupération|très facile/i.test(s.t) ? 'Du volume très facile au lendemain d’une séance exigeante : il entretient l’endurance sans ajouter de fatigue.' : 'Du volume facile : il construit l’endurance sans coût de récupération.', ok: /récupération|très facile/i.test(s.t) ? `${HR.REC.startsWith('FC') ? HR.REC.replace('FC <', 'Cardio sous') : 'Très facile'} du début à la fin, même si l’allure te semble lente.` : `Au moins 90 % du temps sous ton premier seuil${HR.E.startsWith('FC') ? ' (' + HR.E + ')' : ''}.` }),
    q: (s) => (/le dernier à l’allure 10 km/.test(s.t) ? { why: 'Les kilomètres au seuil de Daniels, puis le dernier un peu plus vite : finir fort sans basculer dans le rouge.', ok: 'Kilomètres au seuil à ±3 s, le dernier 5 à 10 s plus vite.' }
      : /les 5 dernières à l’allure 10 km/.test(s.t) ? { why: 'Un tempo qui finit plus vite : tenir le seuil, puis accélérer quand la fatigue monte, comme dans la fin d’un 10 km.', ok: 'Allure seuil régulière, puis une vraie accélération sur les 5 dernières minutes.' }
      : /Seuil \d+ × 1 km/.test(s.t) ? { why: 'Les « cruise intervals » de Daniels : des kilomètres au seuil avec 1 min de récupération. Autant de temps au seuil qu’un tempo, en moins usant.', ok: 'Chaque kilomètre à ±3 s de l’allure seuil.' }
      : /Tempo continu/.test(s.t) ? { why: 'Tenir l’allure seuil d’un seul bloc : le corps apprend à éliminer la fatigue à cette allure, la tête apprend à tenir un effort dur mais contrôlé.', ok: 'Allure régulière du début à la fin, sans finir à bloc.' }
      : /Changements d’allure/.test(s.t) ? { why: 'Alterner vite et facile sans t’arrêter : le corps apprend à récupérer en courant, et la séance passe beaucoup plus vite qu’un long bloc.', ok: 'Chaque partie rapide régulière ; les parties faciles vraiment faciles.' }
      : /progressif/i.test(s.t) ? { why: 'Partir facile et finir au seuil : apprendre à accélérer quand la fatigue arrive, comme dans la fin d’une course.', ok: 'Chaque partie plus rapide que la précédente, sans à-coup.' }
      : /alternée/.test(s.t) ? { why: 'L’allure de course sans jamais t’arrêter : les kilomètres faciles entre les blocs restent en mouvement, comme en course.', ok: 'Blocs à l’allure visée ; le kilomètre facile ne doit pas devenir une marche.' }
      : { why: /marathon/i.test(s.t) ? 'Mémoriser l’allure de course pour qu’elle devienne automatique, jambes fraîches.' : 'Du temps au seuil, en blocs, pour faire reculer la fatigue à l’allure marathon.', ok: /marathon/i.test(s.t) ? `Blocs à ${mmss(ENGINE ? PACE.M - 2 : 275)} – ${mmss(ENGINE ? PACE.M + 2 : 279)}, sans accélérer en fin de bloc.` : `Blocs réguliers à ±5 s${HR.T.startsWith('FC') ? ', ' + HR.T.toLowerCase().replace('fc', 'cardio') : ''}.` }),
    v: (s) => (/Pyramide/.test(s.t) ? { why: 'La VMA en montant puis en redescendant : l’effort change sans arrêt, la tête reste occupée, et le temps passé près de la VO2 max est le même qu’en répétitions égales. Les paliers courts se courent plus vite (vers l’allure 3 km), les longs un peu moins (vers l’allure 5 km).', ok: 'Chaque palier à son allure, le dernier aussi rapide que le premier.' }
      : /30\/30/.test(s.t) ? { why: 'Le 30/30 de Véronique Billat : 30 s vite, 30 s en trottinant. Les récupérations courtes gardent le cœur haut : beaucoup de temps près de la VO2 max avec des efforts courts, faciles à tenir.', ok: 'Les 30 s rapides toutes à la même allure ; la récupération en trottinant, jamais en marchant.', s2: ['billat'] }
      : /Échelle/.test(s.t) ? { why: 'Les répétitions raccourcissent et l’allure monte, de l’allure 5 km vers l’allure 3 km : tu finis vite, ce qui apprend à accélérer fatigué.', ok: 'Allure tenue à chaque palier, le dernier le plus vif.' }
      : /Mona/.test(s.t) ? { why: 'Le fartlek de l’Australien Steve Moneghetti : 20 min sans arrêt, des efforts de 90 s à 15 s, récupérations à allure modérée. Varié et ludique, il travaille seuil, VMA et vitesse dans la même séance.', ok: 'Les 15 s de la fin aussi vives que les premières, et aucune récupération en marchant.' }
      : { why: /Côtes/.test(s.t) ? 'Force et VO2 max avec moins de choc qu’en descente ou sur piste.' : /Vitesse/.test(s.t) ? 'Vitesse et économie de course : courir vite en restant relâché. Récupération complète, en marchant.' : 'Du temps proche de la VO2 max, le stimulus qui la relève.', ok: /Vitesse/.test(s.t) ? 'Chaque répétition à ±1 s, foulée relâchée jusqu’au bout.' : 'Répétitions à ±3 s, la dernière aussi rapide que la première.', s2: /Côtes/.test(s.t) ? ['barnes'] : [] }),
    l: (s) => ({ why: /de fin au seuil/.test(s.t) ? 'L’endurance, puis quelques kilomètres au seuil : accélérer quand les jambes sont fatiguées, comme en fin de course.' : /de fin à l’allure marathon/.test(s.t) ? 'L’endurance, puis une fin plus soutenue : tenir une allure franche quand la fatigue arrive.' : /allure marathon/.test(s.t) ? 'L’endurance du marathon et l’allure de course quand la fatigue arrive.' : 'L’endurance, sans dépasser de plus de 10 % ta plus longue sortie récente.', ok: 'Dérive cardio sous 5 % (repère de terrain), fin de sortie sans chute d’allure.', s2: ['friel', 'frandsen'] }),
    r: () => ({ why: 'Une journée sans course : la fatigue redescend avant la séance suivante.' }),
    race: (s) => ({ why: s.prio === 'B' ? 'Course de préparation : un test grandeur nature de ton allure, de ton échauffement et de ton ravitaillement.' : 'Le jour J.', ok: 'Allure régulière : écart sous 2 % entre la première et la seconde moitié.' })
  };
  // déplacer la séance : un jour de la semaine au choix, échangé avec ce qui y est prévu (jours passés et course exclus)
  const moveHTML = (i, w) => `<div class="bk-mv"><p class="bk-h mono">Déplacer à un autre jour</p><div class="mv-days" role="group" aria-label="Déplacer à un autre jour">${jl().map((l, k) => { const d = dayDate(w, k), o = W[w].days[k], ok = k !== i && movable(k) && !(o && o.off);
    const risque = ok && pairesDures(w, i, k).length > pairesDures(w, i, i).length;
    return `<button type="button" class="mv-d${k === i ? ' cur' : ''}${risque ? ' risque' : ''}" data-act="move" data-k="${k}" ${ok ? '' : 'disabled'} aria-label="${JOURS[k]} ${d.getDate()}${o && o.f !== 'r' && o.km ? ' : ' + o.t : ' : repos'}"><b>${l}</b><span>${d.getDate()}</span><i class="${o && o.f === 'r' ? 'r' : o && ['q', 'v'].includes(o.f) ? 'q' : 'e'}"></i>${risque ? '<em aria-hidden="true">!</em>' : ''}</button>`; }).join('')}</div><p class="bk-p small"><span>La séance prévue ce jour-là prend sa place.</span></p>${jl().some((_, k) => k !== i && movable(k) && pairesDures(w, i, k).length > pairesDures(w, i, i).length) ? '<p class="bk-p small mv-warn"><b aria-hidden="true">!</b> <span>Deux séances dures se suivraient : garde un jour facile entre les deux.</span></p>' : ''}</div>`;
  const backHTML = (s, i, w) => {
    const x = Object.assign({}, (GEN[s.f] || GEN.e)(s), DET[s.det] && !s.adapted && !ENGINE ? DET[s.det] : {}), f = FAM[s.f] || FAM.e;
    const past = isPastS(s), today = w === NOW && i === TODAY, stt = status(s), d = dayDate(w, i);
    let body = '';
    if (x.rows && past) body += `<div class="cmp3"><span class="h">Mesure</span><span class="h">Prévu</span><span class="h">Fait</span>${x.rows.map(([a, p, fa, ok]) => `<span>${a}</span><span>${p}</span><span class="${ok ? 'ok' : 'off'}">${fa}</span>`).join('')}</div>`;
    if (past && !x.rows && s.f !== 'r') body += `<p class="bk-h mono">Fait</p><p class="bk-p">${subText(s, false) || 'Pas de données.'}</p>`;
    if (s.spec && !s.cancel) body += (past ? '<details class="bk-prev"><summary class="mono">Ce qui était prévu</summary>' + stepsHTML(s) + '</details>' : stepsHTML(s));
    if (s.adapted) body += `<p class="bk-h mono">Adaptée</p><p class="bk-p">${s.adapted}</p>`;
    body += `<p class="bk-h mono">Pourquoi cette séance</p><p class="bk-p">${s.why || x.why}</p>`;
    if (x.ok && !past && !s.cancel) body += `<p class="bk-h mono">Réussie si</p><p class="bk-p">${x.ok}</p>`;
    if (window.TempoBody && !s.cancel) body += window.TempoBody.forSession(s);
    const rk = renfoKey(w, i), RC = window.TempoRenfoCore;
    if (rk && RC) {
      let eqP = 1; try { eqP = JSON.parse(localStorage.getItem('tempo-renfo-eq') || '1'); } catch {}
      const ro = renfoOpts(w, eqP), rs = RC.buildSession(rk, eqP, ro.level, [], ro.opts);
      body += `<div class="bk-rf"><p class="bk-h mono">Renfo ${past ? 'fait' : 'prévu'} après la course</p><button type="button" class="bk-rf-h" data-act="renfo" data-k="${rk}"><b>${rs.title}</b><span class="mono">${rs.minutes} min · ${rs.items.length} exercices</span><i>→</i></button>
        <ol>${rs.items.map((it) => `<li><button type="button" data-act="renfo" data-k="${rk}" data-ex="${it.ex.id}"><span class="rf-mini">${RC.figureSvg(it.ex, 44, false)}</span><span class="nm">${it.ex.name}</span><span class="ds mono">${it.dose}</span></button></li>`).join('')}</ol>
        <p class="bk-p small">${rs.load} Touche un exercice pour le voir bouger et comprendre ce qu’il fait.</p></div>`;
    }
    // mobilité (cahier du coach, lot 4) : 5 min avant les séances dures et la sortie longue, 10 min deux jours faciles par semaine
    const MB = RC && RC.joursMobilite && W[w] && !s.cancel ? RC.joursMobilite(W[w].days) : null;
    const mk = MB ? (MB.avant.includes(i) ? 'avant' : MB.pieds.includes(i) ? 'pieds' : null) : null;
    if (mk) {
      const m = RC.buildMobilite(mk);
      body += `<div class="bk-rf bk-mob"><p class="bk-h mono">${mk === 'avant' ? 'Avant la séance' : 'Dans la journée'}</p><p class="bk-rf-h"><b>${m.title}</b><span class="mono">${m.minutes} min · ${m.items.length} exercices</span></p>
        <ol>${m.items.map((it) => `<li><span class="rf-mini">${RC.figureSvg(it.ex, 44, false)}</span><span class="nm">${it.ex.name}</span><span class="ds mono">${it.dose}</span></li>`).join('')}</ol></div>`;
    }
    body += `<div class="sci"><span class="mono">La philosophie</span><p>${f.p}</p></div>${src([...f.s, ...(x.s2 || [])])}`;
    const send = !past && s.spec && !s.cancel && s.f !== 'race' ? `<button type="button" class="bk-back" data-act="watch">Vers la montre</button>` : '';
    // jour de qualité : choisir une autre séance de qualité de la même semaine (proposées par le moteur, dans les mêmes limites)
    if (!past && s.alt && s.alt.length && !s.cancel && !s.skipped && !s.manual && !s.nolio && (!s.st || s.st === 'p'))
      body += `<div class="bk-alt"><p class="bk-h mono">Changer de séance</p><p class="bk-p small"><span>Pas envie de celle-ci ? Une autre séance de qualité, dans le même temps disponible.</span>${s.spec && s.spec.piste ? ' <span>Toujours sur la piste.</span>' : ''}</p><div class="chips3">${s.alt.map((x, j) => `<button type="button" class="ch3" data-act="alt" data-k="${j}"><span>${x.t}</span> <small class="mono">${fr(Math.round(x.km))} km</small></button>`).join('')}</div></div>`;
    const canSkip = w === NOW && i <= TODAY && !s.nolio;
    const act = past || s.f === 'r' ? '' : s.skipped ? `<button type="button" class="bk-done off" data-act="unskip">✕ Pas faite · annuler</button>` : s.cancel ? '' : s.manual ? `<button type="button" class="bk-done on" data-act="undo">✓ Faite · annuler</button>` : `<button type="button" class="bk-done" data-act="done">Séance faite</button>${canSkip ? '<button type="button" class="bk-done no" data-act="skip">Pas faite</button>' : ''}`;
    // ressenti : jours passés et semaine en cours (effort, fatigue, douleur, pas le temps, malade, blessé)
    const canFeel = !s.cancel && !s.nolio && (w < NOW || w === NOW) && !(s.f === 'r' && w < NOW);
    const isDone = s.f !== 'r' && ((past && s.st !== 'miss') || (s.manual && !s.skipped));
    if (canFeel) body += feelHTML(s, isDone, !past && !s.manual && s.f !== 'r');
    return `<div class="bk-top"><span class="mono">${JOURS[i]} ${d.getDate()} ${MOIS[d.getMonth()]}${stt ? ' · ' + stt[1].toLowerCase() : today ? ' · aujourd’hui' : ''}</span><button type="button" class="bk-flip" data-act="flip" aria-label="Retourner la carte">↺</button></div>
      <p class="bk-t">${s.t}</p>${w === cur && movable(i) ? moveHTML(i, w) : ''}${body}<div class="bk-act">${act}${send}<button type="button" class="bk-back" data-act="flip">Retourner</button></div>`;
  };

  /* ═════════ Ressenti manuel ═════════ */
  const RPE = ['Très facile', 'Facile', 'Correct', 'Dur', 'Très dur'];
  const ZONES = ['Pied', 'Cheville', 'Mollet', 'Tibia', 'Genou', 'Cuisse', 'Hanche', 'Dos'];
  const TPS = [['20 min', 20], ['30 min', 30], ['45 min', 45], ['1 h', 60], ['Aucun', 0]];
  function feelHTML(s, isDone, planned) {
    const F = s.feel || {}, P = F.pain || {};
    const chip = (act, v, label, on) => `<button type="button" class="ch3" data-act="${act}" data-v="${v}" aria-pressed="${!!on}">${label}</button>`;
    return `<div class="feel">
      <p class="bk-h mono">Ton ressenti${F.saved ? ' · enregistré' : ''}</p>
      ${isDone ? `<p class="fl-l">Effort perçu</p><div class="chips3 rpe">${RPE.map((l, j) => chip('rpe', j + 1, l, F.rpe === j + 1)).join('')}</div>` : ''}
      <p class="fl-l">${isDone ? 'Et depuis ?' : 'Avant la séance'}</p>
      <div class="chips3">${chip('sig', 'fat', 'Fatigue', F.fat)}${chip('sig', 'pain', 'Douleur', P.on)}${planned ? chip('sig', 'tps', 'Pas le temps', F.tps != null) : ''}${chip('sig', 'mal', 'Malade', !!F.mal)}${chip('sig', 'bless', 'Blessé', F.bless)}</div>
      <div class="fl-x mal-x" ${F.mal ? '' : 'hidden'}><p class="fl-l">Tes symptômes</p><div class="chips3">${chip('malt', 'haut', 'Nez, gorge seulement', F.mal === 'haut')}${chip('malt', 'bas', 'Fièvre, toux, courbatures', F.mal === 'bas')}</div></div>
      <div class="fl-x bless-x" ${F.bless ? '' : 'hidden'}><p class="fl-l">Tempo arrête la course cette semaine et prépare une reprise douce la suivante.</p></div>
      <div class="fl-x pain-x" ${P.on ? '' : 'hidden'}>
        <p class="fl-l">Où ?</p><div class="chips3">${ZONES.map((z) => chip('zone', z, z, P.zone === z)).join('')}</div>
        <label class="fl-l fl-r">Intensité <b class="pv">${P.lvl || 3}</b> / 10<input type="range" class="pain-r" min="1" max="10" value="${P.lvl || 3}" aria-label="Intensité de la douleur sur 10"></label>
      </div>
      ${planned ? `<div class="fl-x tps-x" ${F.tps != null ? '' : 'hidden'}><p class="fl-l">Temps disponible</p><div class="chips3">${TPS.map(([l, v]) => chip('tps', v, l, F.tps === v)).join('')}</div></div>` : ''}
      <textarea class="fl-n" rows="2" placeholder="Tes sensations, en quelques mots (facultatif)">${F.note || ''}</textarea>
      <button type="button" class="bk-save" data-act="save">Enregistrer et adapter ma semaine</button>
    </div>`;
  }
  const readFeel = (root) => {
    const on = (sel) => $$(sel, root).find((b) => b.getAttribute('aria-pressed') === 'true');
    const rp = on('[data-act=rpe]'), z = on('[data-act=zone]'), t = on('[data-act=tps]'), mt = on('[data-act=malt]');
    const sig = (v) => $(`[data-act=sig][data-v=${v}]`, root)?.getAttribute('aria-pressed') === 'true';
    return { rpe: rp ? +rp.dataset.v : null, fat: sig('fat'), pain: { on: sig('pain'), zone: z ? z.dataset.v : null, lvl: +($('.pain-r', root)?.value || 3) }, tps: sig('tps') ? (t ? +t.dataset.v : 30) : null, mal: sig('mal') ? (mt ? mt.dataset.v : 'bas') : null, bless: sig('bless'), note: $('.fl-n', root).value.trim(), saved: true };
  };

  /* ═════════ Adapter la semaine (la structure de la séance suit) ═════════ */
  const LOG = {}; let logId = 0;
  const swapIn = (s, n) => { Object.keys(s).forEach((k) => { if (!['det', 'st', 'feel', 'manual'].includes(k)) delete s[k]; }); Object.assign(s, n); };
  // une adaptation ne rallonge jamais une sortie : 4 km au moins, sauf si elle était déjà plus courte
  const auPlus = (s, km) => { const v = Math.max(4, K(km)); return s.km > 0 ? Math.min(v, s.km) : v; };
  const toEasy = (s, km) => swapIn(s, S_.footing(auPlus(s, km), { rec: true, title: 'Footing facile, sans douleur' }));
  const toRest = (s) => swapIn(s, { ...S_.repos(), t: 'Repos ou vélo facile 30 min' });
  const lighten = (s) => {
    const rep = s.spec && s.spec.seq.find((g) => g.k === 'rep');
    if (rep && rep.n > 2 && s.f !== 'l') { rep.n -= 1; s.t = s.t.replace(/(\d+) ×/, `${rep.n} ×`); s.km = specKm(s.spec); return; }
    if (s.f === 'l') { swapIn(s, S_.longue(K(s.km * 0.8))); s.t = 'Sortie longue, tout facile'; return; }
    if (rep && rep.d) { rep.d = Math.round(rep.d * 0.8 / 100) * 100; s.km = specKm(s.spec); return; }
    if (rep && rep.t) { rep.t = Math.round(rep.t * 0.8 / 60) * 60 || 60; s.t = s.t.replace(/× \d+ min/, `× ${rep.t / 60} min`); s.km = specKm(s.spec); return; }
    scale(s, 0.8);
  };
  const scale = (s, k) => { if (s.f === 'e' || !s.spec) swapIn(s, S_.footing(auPlus(s, s.km * k), { rec: /récupération/i.test(s.t), title: s.t })); };

  const adaptWeek = (w, pos, F) => {
    const D = W[w].days, changes = [], touched = new Set(), notes = [], srcs = [];
    const fut = () => D.map((s, k) => ({ s, k })).filter(({ s, k }) => k > pos && !isPastS(s) && !s.manual && !touched.has(s));
    const self = D[pos], selfPlanned = !isPastS(self) && !self.manual;
    const change = (s, k, why, fn) => {
      if (touched.has(s)) return; const before = JSON.parse(JSON.stringify(s)), was = `${s.t}${s.km ? ' ' + fr(s.km) + ' km' : ''}`;
      fn(s); s.adapted = why; touched.add(s);
      changes.push({ s, before, k, txt: `<b>${JOURS[k]}</b> · ${was} → ${s.cancel ? 'annulée' : `${s.t}${s.km ? ' ' + fr(s.km) + ' km' : ''}`}` });
    };
    const shorten = (s, T) => {
      if (s.f === 'q' || s.f === 'v') {
        if (T < 30) swapIn(s, S_.footing(K(T / 5), { title: 'Footing' }));
        else swapIn(s, s.f === 'q' ? S_.seuil(K(T / 4.6), 2, T >= 45 ? 10 : 7) : S_.vma(K(T / 4.6), T >= 45 ? 5 : 4, 800, { title: 'VMA' }));
        s.t += ` · version ${T} min`;
      } else swapIn(s, S_.footing(K(T / 4.8), { title: s.f === 'l' ? 'Sortie longue raccourcie' : 'Footing' }));
    };
    const pain = F.pain && F.pain.on, lvl = pain ? F.pain.lvl : 0, zone = pain && F.pain.zone ? F.pain.zone.toLowerCase() : null;
    const where = zone ? (['cheville', 'cuisse', 'hanche'].includes(zone) ? ' à la ' + zone : ' au ' + zone) : '';
    if (F.tps != null && selfPlanned && self.f !== 'r') {
      if (F.tps === 0) change(self, pos, 'Pas le temps aujourd’hui : la séance saute et n’est pas rattrapée.', (s) => { s.cancel = true; s.t = 'Annulée · pas le temps'; });
      else change(self, pos, `Raccourcie à ${F.tps} min : on garde le cœur de la séance.`, (s) => shorten(s, F.tps));
      notes.push('Une séance raccourcie garde son cœur. Une séance annulée n’est pas recasée : la rattraper ferait deux jours durs d’affilée.'); srcs.push('rattrape', 'h48');
    }
    if (pain) {
      const why = `Douleur${where} à ${lvl}/10`;
      if (selfPlanned && !self.cancel && self.f !== 'r') change(self, pos, why + (lvl >= 6 ? ' : pas de course aujourd’hui.' : lvl >= 3 ? ' : séance facile à la place.' : ' : séance raccourcie, surveille.'), (s) => lvl >= 6 ? toRest(s) : lvl >= 3 ? toEasy(s, Math.min(s.km || 6, 7)) : isHard(s) && lighten(s));
      const F2 = fut();
      if (lvl >= 6) { F2.slice(0, 2).forEach(({ s, k }) => { if (s.f !== 'r') change(s, k, why + ' : 48 h sans course.', toRest); }); F2.slice(2).filter(({ s }) => isHard(s)).forEach(({ s, k }) => change(s, k, why + ' : pas d’intensité cette semaine.', (x) => toEasy(x, x.f === 'l' ? x.km * 0.6 : Math.min(x.km, 8)))); }
      else if (lvl >= 3) { F2.slice(0, 2).forEach(({ s, k }) => { if (isHard(s)) change(s, k, why + ' : pas d’intensité pendant 48 h.', (x) => toEasy(x, x.f === 'l' ? x.km * 0.6 : Math.min(x.km, 8))); else if (s.f === 'e') change(s, k, why + ' : footing raccourci.', (x) => scale(x, 0.8)); }); F2.slice(2).filter(({ s }) => isHard(s)).slice(0, 1).forEach(({ s, k }) => change(s, k, why + ' : prochaine séance dure raccourcie.', lighten)); }
      else F2.filter(({ s }) => isQual(s)).slice(0, 1).forEach(({ s, k }) => change(s, k, why + ' : prochaine séance dure raccourcie.', lighten));
      notes.push(lvl >= 6 ? 'Douleur forte : on arrête de courir 48 h. Si elle dure plus de 3 jours, augmente en courant ou te fait boiter, consulte. Tempo n’est pas un médecin.' : lvl >= 3 ? 'Douleur modérée : on garde du facile, sans intensité 48 h. Une douleur qui reste sous 5/10 et ne s’aggrave pas le lendemain permet en général de continuer, selon le modèle de suivi de la douleur.' : 'Douleur légère : tu peux courir. Si elle monte pendant la séance ou est plus forte le lendemain matin, signale-la de nouveau.');
      srcs.push('silbernagel');
    }
    // malade : « règle du cou » (Eichner 1993, règle de terrain) ; blessé : plus de course cette semaine, reprise douce la suivante
    const NX = W[w + 1];
    const nextOpen = () => NX ? NX.days.map((s, k) => ({ s, k })).filter(({ s }) => !isPastS(s) && !s.manual && !s.adapted && s.f !== 'r' && s.f !== 'race' && !s.cancel) : [];
    const changeN = (s, k, why, fn) => { if (s.adapted) return; const before = JSON.parse(JSON.stringify(s)), was = `${s.t}${s.km ? ' ' + fr(s.km) + ' km' : ''}`; fn(s); s.adapted = why; changes.push({ s, before, k, txt: `<b>${JOURS[k]} (sem. ${w + 1})</b> · ${was} → ${s.t}${s.km ? ' ' + fr(s.km) + ' km' : ''}` }); };
    const offRun = (s) => swapIn(s, { ...S_.repos(), t: 'Repos · pas de course' });
    if (F.bless) {
      const why = 'Blessure déclarée';
      if (selfPlanned && self.f !== 'r' && self.f !== 'race') change(self, pos, why + ' : pas de course.', offRun);
      fut().forEach(({ s, k }) => { if (s.f !== 'r' && s.f !== 'race') change(s, k, why + ' : pas de course cette semaine.', offRun); });
      nextOpen().forEach(({ s, k }, j) => changeN(s, k, why + ' : reprise douce, sans intensité.', (x) => j < 2 ? toEasy(x, Math.min(x.km || 5, 5)) : toEasy(x, Math.min(x.km || 6, x.f === 'l' ? x.km * 0.6 : 8))));
      notes.push('Blessure : pas de course cette semaine. Une activité qui ne fait pas mal (vélo, natation) entretient la forme. Consulte si la douleur dure plus de 3 jours, te fait boiter ou te réveille la nuit. Tempo n’est pas un médecin. Indique « Douleur » sur une séance quand tu reprends : le plan suivra.');
      srcs.push('silbernagel', 'reprise');
    } else if (F.mal) {
      const bas = F.mal === 'bas';
      if (bas) {
        const why = 'Malade (fièvre ou symptômes sous le cou)';
        if (selfPlanned && self.f !== 'r' && self.f !== 'race') change(self, pos, why + ' : pas de course.', offRun);
        const F2 = fut(); F2.slice(0, 2).forEach(({ s, k }) => { if (s.f !== 'r' && s.f !== 'race') change(s, k, why + ' : repos.', offRun); });
        F2.slice(2).forEach(({ s, k }) => { if (s.f !== 'race' && s.f !== 'r') change(s, k, why + ' : reprise en facile.', (x) => toEasy(x, Math.min(x.km || 6, x.f === 'l' ? x.km * 0.6 : 7))); });
        nextOpen().filter(({ s }) => isHard(s)).slice(0, 1).forEach(({ s, k }) => changeN(s, k, why + ' : première séance dure raccourcie.', lighten));
        notes.push('Fièvre, toux, courbatures ou symptômes sous le cou : pas de course tant qu’ils durent. Courir avec de la fièvre est à éviter. Ensuite, autant de jours faciles que de jours malade avant de reprendre l’intensité.');
      } else {
        const why = 'Rhume (symptômes au-dessus du cou)';
        if (selfPlanned && isHard(self)) change(self, pos, why + ' : footing facile à la place.', (x) => toEasy(x, Math.min(x.km || 6, 7)));
        fut().slice(0, 2).forEach(({ s, k }) => { if (isHard(s)) change(s, k, why + ' : pas d’intensité pendant 48 h.', (x) => toEasy(x, x.f === 'l' ? x.km * 0.7 : Math.min(x.km, 8))); });
        notes.push('Nez qui coule ou mal de gorge seulement : un footing facile est possible si tu te sens bien, sans intensité pendant 48 h. Si la fièvre arrive ou si les symptômes descendent sous le cou, indique-le : Tempo arrête la course.');
      }
      srcs.push('cou', 'reprise');
    }
    if (F.fat || F.rpe === 5) {
      const why = F.fat ? 'Fatigue déclarée' : 'Séance ressentie très dure';
      if (selfPlanned && !self.cancel && isHard(self) && !touched.has(self)) change(self, pos, why + ' : séance raccourcie.', lighten);
      const F2 = fut();
      const q = F2.find(({ s }) => isHard(s)); if (q) change(q.s, q.k, why + ' : un bloc de moins.', lighten);
      const e = F2.find(({ s }) => s.f === 'e' && !touched.has(s)); if (e) change(e.s, e.k, why + ' : footing raccourci de 20 %.', (x) => scale(x, 0.8));
      notes.push('L’effort perçu est un bon indicateur de la charge réelle. Quand il est très haut ou que la fatigue s’installe, raccourcir la séance tout de suite coûte moins que de forcer.'); srcs.push('foster', 'meeusen');
    }
    if (F.rpe && F.rpe <= 2 && isHard(self)) notes.push('Séance dure ressentie facile : bon signe. Tempo garde le plan ; si ça se répète, le dynamique relèvera les allures lundi.');
    return { changes, notes, srcs };
  };
  /* ═════════ Séance pas faite → la semaine suivante s'adapte (mode dynamique) ═════════ */
  let mode = 'dynamique';
  const doneKm = (s) => (isPastS(s) && s.st !== 'miss') || (s.manual && !s.skipped) ? (s.cancel ? 0 : s.km || 0) : 0;
  const adaptNext = (w, pos) => {
    const N = W[w + 1], self = W[w].days[pos], changes = [], notes = [], srcs = [];
    if (!N) return { changes, notes: ['C’était la dernière semaine du plan : rien à adapter après.'], srcs };
    const missed = W[w].days.filter((s) => s.skipped || s.st === 'miss').length;
    const open = N.days.map((s, k) => ({ s, k })).filter(({ s }) => !isPastS(s) && !s.manual && s.f !== 'race' && s.f !== 'r' && !s.cancel);
    const change = (s, k, why, fn) => { if (s.adapted) return; const before = JSON.parse(JSON.stringify(s)), was = `${s.t}${s.km ? ' ' + fr(s.km) + ' km' : ''}`; fn(s); s.adapted = why; changes.push({ s, before, k, txt: `<b>${JOURS[k]} (sem. ${w + 1})</b> · ${was} → ${s.t}${s.km ? ' ' + fr(s.km) + ' km' : ''}` }); };
    if (self.f === 'l') {
      const recent = []; for (let x = Math.max(1, w - 4); x <= w; x++) W[x].days.forEach((s) => recent.push(doneKm(s)));
      const cap = Math.floor(Math.max(...recent, 0) * 1.1), L = open.find(({ s }) => s.f === 'l');
      if (L && cap && L.s.km > cap) change(L.s, L.k, `Sortie longue manquée : la suivante ne dépasse pas ta plus longue des 30 derniers jours + 10 % (${fr(cap)} km).`, (x) => { const t = x.t; swapIn(x, S_.longue(cap)); x.t = t.replace(/\s*·.*$/, '') + ' · raccourcie'; });
      notes.push('La sortie longue n’est pas rattrapée. La prochaine est plafonnée pour ne pas faire un saut de distance : c’est le facteur de blessure le mieux démontré.'); srcs.push('frandsen');
    } else if (isQual(self)) {
      const Q = open.find(({ s }) => isQual(s));
      if (Q) change(Q.s, Q.k, 'Séance de qualité manquée : la suivante reprend avec un bloc de moins, puis le plan reprend son cours.', lighten);
      notes.push('Une séance de qualité manquée n’est pas recasée dans la semaine : la rattraper ferait deux jours durs d’affilée. La suivante est un peu raccourcie pour reprendre en douceur (règle de terrain).'); srcs.push('rattrape', 'h48');
    } else notes.push('Un footing manqué ne change pas l’entraînement : rien à rattraper, la semaine suivante reste telle quelle.');
    if (missed >= 2) {
      open.filter(({ s }) => s.f === 'e').forEach(({ s, k }) => change(s, k, `${missed} séances pas faites cette semaine : footings réduits de 10 % pour reprendre progressivement.`, (x) => scale(x, 0.9)));
      notes.push(`${missed} séances pas faites cette semaine : la suivante reprend un peu en dessous du plan, plutôt que de remonter d’un coup.`);
    }
    return { changes, notes, srcs };
  };
  const skip = (i) => {
    const s = W[cur].days[i]; s.skipped = true; s.manual = false;
    if (mode !== 'dynamique') { render(0, [i]); toast('Séance notée comme pas faite. Plan statique : la semaine suivante ne change pas.'); return; }
    const r = adaptNext(cur, i), id = ++logId; s.skipLog = id;
    (LOG[cur] = LOG[cur] || []).push({ id, title: `${JOURS[i]} · ${s.t.toLowerCase()} pas faite · semaine ${cur + 1} adaptée`, ...r });
    render(0, [i]);
    const box = $('.adapt', plan); if (box) { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); anim(box, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { d: 500 }); }
    toast(r.changes.length ? `Pas rattrapée. ${r.changes.length} séance${r.changes.length > 1 ? 's' : ''} de la semaine ${cur + 1} adaptée${r.changes.length > 1 ? 's' : ''}.` : 'Pas rattrapée. La semaine suivante ne change pas.');
  };
  const unskip = (i) => {
    const s = W[cur].days[i], L = LOG[cur] || [], k = L.findIndex((l) => l.id === s.skipLog);
    if (k >= 0) { L[k].changes.slice().reverse().forEach((c) => { Object.keys(c.s).forEach((key) => delete c.s[key]); Object.assign(c.s, c.before); }); L.splice(k, 1); }
    delete s.skipped; delete s.skipLog; render(0, [i]); toast('Séance remise à « prévue ». La semaine suivante est revenue comme avant.');
  };
  function renderLog() {
    let box = $('.adapt', plan); const L = (LOG[cur] || []);
    if (!L.length) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.className = 'adapt'; box.setAttribute('aria-live', 'polite'); $('#days').before(box); }
    box.innerHTML = `<p class="mono a-k">Le plan s’est adapté</p>${L.slice().reverse().map((l) => `<div class="a-it"><p class="a-t">${l.title}</p>${l.items ? `<ul>${l.items.map((x) => `<li>${x}</li>`).join('')}</ul>` : l.changes.length ? `<ul>${l.changes.map((c) => `<li>${c.txt}</li>`).join('')}</ul>` : '<p class="a-n">Rien à changer dans le plan.</p>'}${l.notes.map((n) => `<p class="a-n">${n}</p>`).join('')}${l.srcs.length ? src(l.srcs) : ''}${l.changes.length ? `<button type="button" class="a-undo mono" data-log="${l.id}">Annuler cette adaptation</button>` : ''}</div>`).join('')}`;
  }
  plan.addEventListener('click', (e) => {
    const u = e.target.closest('.a-undo'); if (!u) return;
    const L = LOG[cur], k = L.findIndex((l) => l.id === +u.dataset.log), l = L[k];
    // c.w / c.k : adaptation du moteur adaptatif, enregistrée avec le plan (après relance de l'appli, c.s n'est plus l'objet du jour)
    const cible = (c) => (c.w && W[c.w] ? W[c.w].days[c.k] : c.s);
    l.changes.slice().reverse().forEach((c) => { const s = cible(c); if (!s) return; Object.keys(s).forEach((key) => delete s[key]); Object.assign(s, JSON.parse(JSON.stringify(c.before))); });
    W[cur].days.forEach((d) => { if (d.skipLog === l.id) { delete d.skipped; delete d.skipLog; } });
    L.splice(k, 1); render(0, l.changes.map((c) => W[cur].days.indexOf(cible(c)))); setTimeout(savePlan, 0);
    toast('Adaptation annulée : la semaine est revenue comme avant.');
  });

  /* ═════════ Clics : retourner, faite, ressenti, montre ═════════ */
  const flip = (li, toBack) => {
    const i = $$('#days > li').indexOf(li), c = $('.dc', li); let back = $('.dc-back', li);
    const s = W[cur].days[i];
    anim(li, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg)' }], { d: 220, e: 'cubic-bezier(.5,0,.75,0)', fill: 'none' }).onfinish = () => {
      if (toBack) {
        if (!back) { back = document.createElement('div'); li.appendChild(back); }
        back.className = 'dc-back fam-' + FAMC[s.f];
        back.innerHTML = backHTML(s, i, cur); c.hidden = true; back.hidden = false; li.classList.add('flipped');
      } else { if (back) back.hidden = true; c.hidden = false; li.classList.remove('flipped'); }
      anim(li, [{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0)' }], { d: 380, e: 'cubic-bezier(.2,.9,.3,1.15)', fill: 'none' });
      if (toBack) $$('.dc-back > *', li).forEach((el, k) => anim(el, [{ opacity: 0 }, { opacity: 1 }], { d: 300, delay: 120 + k * 30 }));
      (toBack ? $('.bk-flip', li) : c).focus({ preventScroll: true });
    };
  };
  // jour de qualité : une autre séance de la même semaine prend la place
  const changerSeance = (i, k) => {
    const s = W[cur].days[i], nv = s.alt && s.alt[k]; if (!nv) return;
    const garde = (x) => ({ t: x.t, f: x.f, k: x.k, spec: x.spec, km: x.km, sec: x.sec, renfo: x.renfo });
    const changer = (j, x, n) => { const o = W[cur].days[j]; W[cur].days[j] = { ...garde(x), renfo: o.renfo, det: o.det, st: o.st, d: o.d, alt: [garde(o), ...o.alt.filter((_, m) => m !== n)] }; };
    changer(i, nv, k);
    // l'autre séance de qualité de la semaine, si elle travaille la même chose, passe à une autre forme (pas deux fois la même séance)
    const redo = [i];
    if (nv.k) W[cur].days.forEach((o, j) => {
      if (j === i || o.k !== nv.k || !o.alt || isPastS(o) || o.manual || o.skipped || (o.st && o.st !== 'p')) return;
      const n = o.alt.findIndex((x) => x.k && x.k !== nv.k); if (n < 0) return;
      changer(j, o.alt[n], n); redo.push(j);
      setTimeout(() => toast(`${JOURS[j]} adapté : ${W[cur].days[j].t}.`), 1600);
    });
    render(0, redo); setTimeout(savePlan, 0);
    toast(`Séance changée : ${nv.t}.`);
  };
  const noterRessenti = (i, F) => {
    const r = adaptWeek(cur, i, F); setTimeout(savePlan, 0);
    const title = `${JOURS[i]} · ${[F.rpe ? 'effort ' + RPE[F.rpe - 1].toLowerCase() : '', F.fat ? 'fatigue' : '', F.pain.on ? `douleur ${F.pain.lvl}/10${F.pain.zone ? ' (' + F.pain.zone.toLowerCase() + ')' : ''}` : '', F.tps != null ? (F.tps ? `${F.tps} min disponibles` : 'pas le temps') : '', F.mal ? (F.mal === 'bas' ? 'malade (fièvre ou sous le cou)' : 'rhume') : '', F.bless ? 'blessé' : ''].filter(Boolean).join(', ')}`;
    (LOG[cur] = LOG[cur] || []).push({ id: ++logId, title, ...r });
    render(0, r.changes.map((c) => W[cur].days.indexOf(c.s)));
    const box = $('.adapt', plan); if (box) { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); anim(box, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { d: 500 }); }
    toast(r.changes.length ? `${r.changes.length} séance${r.changes.length > 1 ? 's' : ''} adaptée${r.changes.length > 1 ? 's' : ''}.` : 'Ressenti noté. Rien à changer dans ta semaine.');
  };
  let suppressClick = false, drag = null;
  const daysEl = $('#days');
  daysEl.addEventListener('input', (e) => { const r = e.target.closest('.pain-r'); if (r) r.closest('label').querySelector('.pv').textContent = r.value; });
  daysEl.addEventListener('click', (e) => {
    if (suppressClick) { suppressClick = false; e.stopImmediatePropagation(); e.preventDefault(); return; }
    const act = e.target.closest('[data-act]');
    if (act) {
      e.stopImmediatePropagation();
      const li = act.closest('li'), i = $$('#days > li').indexOf(li), s = W[cur].days[i], a = act.dataset.act;
      if (a !== 'flip') setTimeout(savePlan, 0); // le clic s'arrête ici : sans ça, au clavier, rien n'était enregistré
      if (a === 'flip') return flip(li, false);
      if (a === 'move') { const k = +act.dataset.k; if (k === i || !movable(i) || !movable(k)) return; flip(li, false); setTimeout(() => echanger(i, k), 620); return; }
      if (a === 'watch') { // seule la séance du jour part vers la montre (fiche « Vers la montre » d'Aujourd'hui) ; avant, ce bouton annonçait un envoi qui n'avait pas lieu
        if (cur === NOW && i === TODAY) { const b = document.createElement('button'); b.dataset.fiche = 'fit'; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); } else toast('L’envoi vers la montre se fait le jour de la séance.');
        return;
      }
      if (a === 'renfo') { const k = act.dataset.k, ex = act.dataset.ex; window.TempoNav.go('muscu'); setTimeout(() => window.TempoRenfo && window.TempoRenfo.focus(k, ex), 650); return; }
      if (a === 'skip') return skip(i);
      if (a === 'alt') {
        changerSeance(i, +act.dataset.k); return;
      }
      if (a === 'unskip') return unskip(i);
      if (a === 'done' || a === 'undo') { s.manual = a === 'done'; render(0, [i]); toast(a === 'done' ? 'Séance notée comme faite. Sans données de montre, Tempo ne peut pas la juger.' : 'Séance remise à « prévue ».'); return; }
      if (a === 'rpe' || a === 'zone' || a === 'tps' || a === 'malt') { $$(`[data-act=${a}]`, act.parentElement).forEach((b) => b.setAttribute('aria-pressed', b === act && b.getAttribute('aria-pressed') !== 'true')); return; }
      if (a === 'sig') {
        const on = act.getAttribute('aria-pressed') !== 'true'; act.setAttribute('aria-pressed', on);
        const x = $(`.${act.dataset.v}-x`, li); if (x) { x.hidden = !on; if (on) anim(x, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { d: 350 }); }
        return;
      }
      if (a === 'save') {
        const F = readFeel($('.feel', li)); s.feel = F;
        if (!F.rpe && !F.fat && !F.pain.on && F.tps == null && !F.mal && !F.bless) { s.feel.saved = !!F.note; flip(li, false); toast(F.note ? 'Ressenti noté. Rien à changer dans ta semaine.' : 'Choisis au moins un ressenti à enregistrer.'); return; }
        noterRessenti(i, F); return;
      }
    }
    if (e.target.closest('.dc-back')) { e.stopImmediatePropagation(); return; }
    const c = e.target.closest('.dc'); if (!c) return;
    e.stopImmediatePropagation();
    flip(c.closest('li'), true);
  }, true);

  /* ═════════ Appui long : échanger deux jours ═════════ */
  const movable = (i) => { const s = W[cur].days[i]; return s && !isPastS(s) && !s.manual && s.f !== 'race' && !s.nolio && !s.off; }; // s.off : jour sans course de l'objectif, rien ne s'y pose
  const LONG = 420;
  let appui = false; // doigt posé sur un jour : rien ne doit changer la hauteur de la page sous lui (voir toast)
  addEventListener('pointerup', () => { appui = false; }); addEventListener('pointercancel', () => { appui = false; });
  daysEl.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('.dc'); if (!c || c.hidden || e.button > 0) return;
    const i = $$('#days .dc').indexOf(c); if (!movable(i)) return;
    appui = true;
    const x0 = e.clientX, y0 = e.clientY;
    const t = setTimeout(() => { off(); startDrag(c, i, e); }, LONG);
    const mv = (ev) => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) { clearTimeout(t); off(); } };
    const up = () => { clearTimeout(t); off(); };
    const off = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  daysEl.addEventListener('contextmenu', (e) => { if (e.target.closest('.dc')) e.preventDefault(); });
  // au doigt, le navigateur fait défiler la page dès que le doigt bouge et coupe le geste (pointercancel) :
  // pendant un échange, on bloque ce défilement. L'écouteur doit exister dès le début du toucher pour être écouté.
  daysEl.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
  const echanger = (i, k) => {
    const avant = pairesDures(cur, i, i).length, apres = pairesDures(cur, i, k);
    const D = W[cur].days; [D[i], D[k]] = [D[k], D[i]];
    render(0, [i, k]); savePlan();
    if (apres.length && apres.length >= avant) {
      // on prévient, sans bloquer : c'est l'athlète qui décide
      const [a, b] = apres[0], at = (j) => j < 0 ? W[cur - 1].days[6] : j > 6 ? W[cur + 1].days[0] : D[j];
      const nom = (j) => `<span>${JOURS[(j + 7) % 7].toLowerCase()}</span>`, sess = (j) => `<b translate="no">${esc(at(j).t)}</b>`;
      toast(`<b class="t-k">!</b> <span>Attention : deux séances dures se suivent.</span> ${sess(a)} (${nom(a)}) <span>puis</span> ${sess(b)} (${nom(b)}). <span>Garde au moins un jour facile entre les deux pour récupérer.</span>`, { warn: true });
    } else toast(`Séance déplacée au ${JOURS[k].toLowerCase()}. Les garde-fous sont à jour.`);
  };
  const startDrag = (c, i, e0) => {
    const li = c.closest('li'), r = li.getBoundingClientRect();
    drag = { i, y0: e0.clientY, s0: plan.scrollTop, target: null };
    if (navigator.vibrate) navigator.vibrate(12);
    plan.classList.add('dragging'); li.classList.add('lift'); li.style.pointerEvents = 'none'; li.style.transform = 'scale(1.03)';
    const move = (e) => {
      e.preventDefault();
      li.style.transform = `translateY(${e.clientY - drag.y0 + plan.scrollTop - drag.s0}px) scale(1.03)`;
      const under = document.elementFromPoint(r.left + r.width / 2, e.clientY), tc = under && under.closest('#days .dc');
      const ti = tc ? $$('#days .dc').indexOf(tc) : -1;
      drag.target = ti > -1 && ti !== i && movable(ti) ? ti : null;
      $$('#days .dc').forEach((d, k) => d.classList.toggle('drop', k === drag.target));
      const sc = plan.getBoundingClientRect(); if (e.clientY > sc.bottom - 90) plan.scrollTop += 8; else if (e.clientY < sc.top + 90) plan.scrollTop -= 8;
    };
    const end = (ev) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      suppressClick = true; setTimeout(() => { suppressClick = false; }, 400);
      li.style.pointerEvents = ''; li.style.transform = ''; li.classList.remove('lift'); plan.classList.remove('dragging');
      const tgt = drag.target; drag = null;
      $$('#days .dc.drop').forEach((d) => d.classList.remove('drop'));
      if (tgt != null) echanger(i, tgt);
    };
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  };
  function toast(msg, o = {}) {
    let t = $('.pl-toast', plan); if (!t) { t = document.createElement('p'); t.className = 'pl-toast'; t.setAttribute('role', 'status'); $('.wk-head', plan).before(t); }
    if (o.warn) t.innerHTML = msg; else t.textContent = msg;
    t.classList.toggle('warn', !!o.warn); t.hidden = false;
    document.dispatchEvent(new CustomEvent('tempo-dit', { detail: t.innerHTML })); // mode simplifié : le message s'affiche en bas de l'écran
    if (o.warn) { t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    anim(t, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { d: 400 });
    // le message est au-dessus des jours : s'il disparaissait pendant un échange au doigt, les jours remonteraient et le geste raterait sa cible
    const cacher = () => { if (appui) { t._h = setTimeout(cacher, 300); return; } t.hidden = true; };
    clearTimeout(t._h); t._h = setTimeout(() => { anim(t, [{ opacity: 1 }, { opacity: 0 }], { d: 400 }).onfinish = cacher; }, o.warn ? 9000 : 3600);
  }
  /* ═════════ Réglages : statique / dynamique, piste ═════════ */
  const tog = $('.toggles2', plan);
  if (tog) {
    const li = document.createElement('li'); li.className = 'mode-li';
    li.innerHTML = `<div class="mode-top"><span><b>Type de plan</b><small>modifiable à tout moment</small></span>
      <div class="seg" role="radiogroup" aria-label="Type de plan"><button type="button" role="radio" aria-checked="false" data-m="statique">Statique</button><button type="button" role="radio" aria-checked="true" data-m="dynamique">Dynamique</button></div></div>
      <p class="mode-x"></p>`;
    tog.prepend(li);
    const X = {
      dynamique: '<b>Dynamique</b> <span>Tempo relit tes séances : faites, à côté ou pas faites, avec ta fatigue, ton cœur au repos et ta VFC. Une séance pas faite n’est jamais rattrapée : la semaine suivante s’adapte (sortie longue plafonnée, séance de qualité raccourcie, footings réduits si plusieurs séances sautent). Chaque lundi, Tempo fait le bilan de la semaine passée et adapte la semaine qui commence, sans refaire le plan. Il raccourcit les séances des jours suivants seulement si plusieurs signaux de récupération vont dans le même sens. Jamais de séance ajoutée ni de hausse : les garde-fous ne changent jamais.</span>',
      statique: '<b>Statique</b> <span>Le plan reste celui du départ, semaine après semaine. Seuls tes échanges de jours le modifient. Une séance pas faite est notée, mais rien n’est recalculé pour les semaines suivantes.</span>'
    };
    const set = (m, a) => {
      mode = m; if (a) { try { localStorage.setItem('coach-mode', m); } catch (e) {} } // lu par le moteur adaptatif (v2/vrai.ts)
      $$('.seg button', li).forEach((b) => b.setAttribute('aria-checked', b.dataset.m === m));
      $('.mode-x', li).innerHTML = X[m];
      const r = $('.top .r', plan); if (r) r.innerHTML = m === 'dynamique' ? 'Plan dynamique<br>revu chaque lundi' : 'Plan statique<br>fixé au départ';
      if (a) anim($('.mode-x', li), [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { d: 400 });
    };
    li.addEventListener('click', (e) => { const b = e.target.closest('.seg button'); if (b) set(b.dataset.m, true); });
    set((() => { try { return localStorage.getItem('coach-mode') === 'statique' ? 'statique' : 'dynamique'; } catch (e) { return 'dynamique'; } })(), false);
    const pisteSw = $$('.sw-t', tog).find((b) => /piste/i.test(b.getAttribute('aria-label') || ''));
    // « Accès à une piste » est gardé sur le téléphone (clé coach-piste, comprise dans la sauvegarde) ; sans choix enregistré,
    // on reprend la réponse de l'onboarding. Avant, l'interrupteur repartait toujours sur « oui » à la relance de l'appli.
    if (pisteSw) {
      let v = null; try { v = localStorage.getItem('coach-piste'); } catch (e) {}
      if (v == null) { try { const j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); v = j && j.O && j.O.g && j.O.g.piste === 'non' ? '0' : '1'; } catch (e) { v = '1'; } }
      pisteOn = v !== '0'; pisteSw.setAttribute('aria-checked', String(pisteOn));
    }
    const renfoSw = $$('.sw-t', tog).find((b) => /renfo/i.test(b.getAttribute('aria-label') || ''));
    if (renfoSw) {
      renfoSw.setAttribute('aria-checked', String(renfoOn()));
      renfoSw.addEventListener('click', () => setTimeout(() => {
        const on = renfoSw.getAttribute('aria-checked') === 'true';
        try { localStorage.setItem('coach-renfo', on ? '1' : '0'); } catch (e) {}
        render(0); document.dispatchEvent(new Event('tempo-renfo'));
        toast(on ? 'Renfo remis dans ton plan.' : 'Renfo retiré de ton plan. Tu peux le remettre ici à tout moment.');
      }, 0));
    }
    if (pisteSw) pisteSw.addEventListener('click', () => setTimeout(() => { pisteOn = pisteSw.getAttribute('aria-checked') === 'true'; try { localStorage.setItem('coach-piste', pisteOn ? '1' : '0'); } catch (e) {} render(0); toast(pisteOn ? 'Piste : les répétitions se font au tour de piste.' : 'Sans piste : les répétitions se font au temps, sur route plate.'); }, 0));
  }

  /* ═════════ Entrée dans l'écran ═════════ */
  render(0);
  // l'ancien rendu de v2.js réécrit la liste en entrant dans l'onglet : on reprend la main aussitôt
  new MutationObserver(() => { const li = $('#days > li'); if (li && !li.classList.contains('v6')) render(0); }).observe($('#days'), { childList: true });
  const enter = () => {
    $$('.tl-ch button', plan).forEach((b, k) => anim(b, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { d: 700, delay: 250 + k * 26, e: 'cubic-bezier(.34,1.4,.64,1)' }));
    $$('.tl-p', plan).forEach((b, k) => anim(b, [{ opacity: 0 }, { opacity: 1 }], { d: 500, delay: 500 + k * 80 }));
  };
  let was = false;
  new MutationObserver(() => { const on = plan.classList.contains('active'); if (on && !was) enter(); was = on; }).observe(plan, { attributes: true, attributeFilter: ['class'] });
  /* ═════════ Plan créé par le moteur (engine.js) à partir de l'onboarding ═════════ */
  function load(pl) {
    ENGINE = pl;
    const r = (x) => Math.round(x);
    if (pl.paces) Object.assign(PACE, { E: [r(pl.paces.E[0]), r(pl.paces.E[1])], REC: Math.max(r(pl.paces.REC), r(pl.paces.E[1]) + 10), M: r(pl.paces.M), T: r(pl.paces.T), I: r(pl.paces.I), R: r(pl.paces.R) }, derivees(pl.paces)); // plans créés avant le correctif : récupération jamais plus rapide que le footing
    if (pl.kit && pl.kit.HR) Object.assign(HR, { K3: pl.kit.HR.I, K5: pl.kit.HR.I, K10: pl.kit.HR.T }, pl.kit.HR);
    const now = new Date(); const dow = (now.getDay() + 6) % 7;
    const lundi = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow);
    // plan enregistré : il démarre le lundi de sa création ; la semaine en cours se déduit de la date du jour
    if (!pl.debut) pl.debut = lundi.getTime();
    if (!pl.cree) pl.cree = Date.now();
    START = new Date(pl.debut); TOTAL = pl.weeks.length; TODAY = dow;
    NOW = Math.max(1, Math.min(TOTAL, Math.floor((lundi - START) / (7 * 864e5) + 0.5) + 1));
    // estimation affichée en haut du Plan : celle du moteur (même calcul que la fiche « Estimé aujourd'hui »)
    // objectif déclassé (ex. 10 km jugé trop long pour le temps disponible, plan d'un 5 km) : l'estimation reste celle de la
    // course que la personne a choisie, pas de la distance préparée (bug du 12 déc. 2026 : 10 km estimé à 25 min = temps du 5 km)
    const TE = window.TempoEngine, gA = pl.goalAsked && pl.goalAsked !== pl.goalM && TE && TE.predict ? pl.goalAsked : 0;
    const gM = gA || pl.goalM, prPlan = gA ? TE.predict(pl.vdot, gA, pl.kmNow || 0) : pl.pred;
    // l'estimation suit le VDOT actuel (celui de Progrès › Niveau), pas celui du jour où le plan a été fait (demande de judo,
    // 24 déc. 2026) ; sans VDOT actuel, celui du plan. Le temps à viser et les allures du plan ne bougent pas.
    let vA = null; try { const N = window.TempoDonnees && window.TempoDonnees.niveau && window.TempoDonnees.niveau(); vA = N && N.vdot > 15 && N.vdot < 90 ? N.vdot : null; } catch (e) { vA = null; }
    const actuel = !!(vA && gM && prPlan && TE && TE.predict), pr = actuel ? TE.predict(vA, gM, pl.kmNow || 0) : prPlan;
    const enS = (x) => { const p = String(x || '').split(':').map(Number); return p.length && !p.some(isNaN) ? p.reduce((a, b) => a * 60 + b, 0) || null : null; };
    const tg = gA ? (pl.targetAsked || enS(window.TempoOnboarding && window.TempoOnboarding.state && (window.TempoOnboarding.state().g || {}).target)) : pl.target;
    EST = gM && pr && pl.vdot ? { actuel, vdot: actuel ? vA : pl.vdot, goalM: gM, pred: pr, kmNow: pl.kmNow || 0, target: tg || null, src: pl.src } : null;
    if (EST) { const dd = $$('.goal-kv .v', plan); if (dd[1]) dd[1].textContent = `${hmsT(EST.pred * 0.975)} – ${hmsT(EST.pred * 1.025)}`; if (dd[0] && !EST.target && /≈|venir/.test(dd[0].textContent)) dd[0].textContent = '≈ ' + hmsT(prPlan); }
    // le temps à viser part du niveau du plan, l'estimation du niveau d'aujourd'hui : quand ils diffèrent, on le dit
    const ec = $('.goal-ec', plan); if (ec) ec.remove();
    if (EST && EST.actuel && !EST.target && goalKv && Math.abs(vA - pl.vdot) >= 0.5) {
      const v = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
      goalKv.insertAdjacentHTML('afterend', `<p class="goal-ec body-s"><span>Ton plan part d’un VDOT de ${v(pl.vdot)}, tu es à ${v(vA)} aujourd’hui.</span> <span>${vA > pl.vdot ? 'Il montera quand tes séances de qualité le confirmeront.' : 'Refais-le depuis « Modifier l’objectif » pour partir de ce niveau.'}</span></p>`);
    }
    // trail : une allure au km n'a pas de sens avec du dénivelé ; durée estimée sur le km-effort, effort au ressenti
    RACE_TXT = pl.trail ? `durée estimée ${hmsT(pl.target || pl.pred)} · effort au ressenti` : pl.goalM ? `objectif ${hmsT(pl.target || pl.pred)} · départ à ${mmss((pl.target || pl.pred) / (pl.goalM / 1000))}/km` : '';
    const TXT = { Base: ['Monter le volume facile par paliers et habituer tendons et muscles.', 'Footings, sortie longue, lignes droites, côtes courtes.', ['seiler', 'terrain']], Développement: ['Relever le seuil et la VO2 max, sur une base facile qui continue de grandir.', 'Seuil en blocs, VMA, côtes.', ['jones', 'billat']], Spécifique: ['Rendre l’allure de course facile à tenir. Le volume atteint son pic.', 'Séances à l’allure de course, seuil, sortie longue.', ['daniels', 'maunder']], Affûtage: ['Faire disparaître la fatigue sans perdre la forme : volume réduit, intensité gardée.', 'Séances courtes à l’allure de course.', ['bosquet']], 'Plan du coach': ['Le plan de ton coach, lu sur Nolio et affiché tel quel. Tempo ne le modifie pas.', 'Les séances prévues par ton coach.', []] };
    PH = pl.phases.map((p) => ({ n: p.n, c: p.n === 'Développement' && pl.phases.length > 3 ? 'Dévelop.' : p.n === 'Affûtage' ? 'Affût.' : p.n, a: p.a, b: p.b, but: TXT[p.n][0], cle: TXT[p.n][1], s: TXT[p.n][2] }));
    VOL = pl.weeks.map((w) => w.vol); LIGHT = new Set(pl.weeks.filter((w) => w.light).map((w) => w.w)); MAX = Math.max(...VOL);
    Object.keys(W).forEach((k) => delete W[k]);
    // vraies sorties (TempoDonnees) : un jour passé est fait (dans la cible si 70 à 130 % du prévu, core/seances.ts), à côté, ou manqué ;
    // ce que la personne a coché elle-même (Faite, Pas faite, adaptée) passe avant
    const runs = (window.TempoDonnees && window.TempoDonnees.sorties && window.TempoDonnees.sorties()) || [];
    const fin = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    pl.weeks.forEach((wk) => {
      wk.days.forEach((x, i) => {
        x.det = wk.w + '-' + i;
        const t0 = new Date(START.getFullYear(), START.getMonth(), START.getDate() + (wk.w - 1) * 7 + i).getTime();
        const RJ = runs.filter((r) => r.date >= t0 && r.date < t0 + 864e5), km = RJ.reduce((a, r) => a + r.km, 0), mn = Math.round(RJ.reduce((a, r) => a + (r.min || 0), 0));
        const fait = km || mn; // sortie notée à la main sans distance : jugée sur sa durée
        x.vu = x.adapted && fait ? (km ? `${fr(Math.round(km * 10) / 10)} km faits` : `${mn} min faites`) : ''; // séance adaptée puis courue
        if (x.skipped || x.manual || x.adapted) return;
        if (x.f === 'r') { x.st = ''; return; }
        if (t0 >= fin) { x.st = 'p'; return; }
        if (t0 < new Date(new Date(pl.cree).toDateString()).getTime() && !fait) { x.st = ''; x.d = 'avant le début du plan'; return; }
        const r = km ? (x.km ? km / x.km : 0) : x.sec ? mn * 60 / x.sec : 0;
        x.st = fait ? (r >= 0.7 && r <= 1.3 ? 'ok' : 'mid') : t0 + 864e5 <= now.getTime() ? 'miss' : 'p';
        x.d = km ? `${fr(Math.round(km * 10) / 10)} km faits` : mn ? `${mn} min faites` : '';
      });
      W[wk.w] = { days: wk.days };
    });
    if (pl.log) { Object.assign(LOG, pl.log); logId = Math.max(0, ...Object.values(LOG).flat().map((l) => l.id || 0)); }
    Object.assign(window.TempoPlan, { NOW, TODAY });
    RACEW = new Set(pl.weeks.filter((wk) => wk.days.some((x) => x.f === 'race')).map((wk) => wk.w));
    tl.innerHTML = tlHTML(); showPh(phaseOf(NOW));
    const gs = $('.goal-st', plan); if (gs) gs.innerHTML = `<i></i>${pl.statut === 'conditions' ? 'réalisable sous conditions' : pl.statut === 'finir' ? 'réalisable pour finir' : pl.statut === 'non' ? 'objectif non réalisable' : pl.goalAsked ? 'objectif adapté' : 'plan sur mesure'} · ${TOTAL} semaine${TOTAL > 1 ? 's' : ''} · ${VOL[0]} → ${MAX} km/sem`;
    goalExtras(pl);
    // Aujourd'hui : durée du renfo du jour, la même que dans Plan et Muscu
    renfoJour(); vu = JSON.stringify(W[NOW] || null);
    cur = NOW; render(0);
  }
  function renfoJour() {
    const rl = $('#card-today .renfo-line'), rk = renfoKey(NOW, TODAY); if (rl) { if (rk) $('b', rl).textContent = `Renfo · ${RF_MIN[rk]} min`; else rl.style.display = 'none'; }
  }
  // sous l'objectif : les autres courses, « Modifier l'objectif », et la mise à jour d'un plan fait par un ancien moteur
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function goalExtras(pl) {
    $$('.goal-x', plan).forEach((x) => x.remove());
    const anchor = $('.goal-st', plan) || $('.goal-kv', plan); if (!anchor) return;
    if (pl.nolio) {
      const c = pl.course, gt = $('.goal-t', plan), lab = $('.goal-l > .mono', plan), kv = $('.goal-kv', plan);
      if (lab) lab.textContent = 'Plan de ton coach';
      if (gt) gt.innerHTML = c ? `<span translate="no">${esc(c.name)}</span><br><span class="grey">${esc(new Date(c.date + 'T12:00:00').toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' }))}</span>` : 'Séances de ton coach<br><span class="grey">lues sur Nolio</span>';
      if (kv) kv.hidden = true;
      const gs = $('.goal-st', plan); if (gs) gs.innerHTML = `<i></i>plan Nolio · ${TOTAL} semaine${TOTAL > 1 ? 's' : ''} · relu à chaque synchro`;
      anchor.insertAdjacentHTML('afterend', '<div class="goal-x"><p class="goal-nolio"><span>Ton coach a préparé ce plan sur Nolio : Tempo l’affiche tel quel, sans le modifier ni le déplacer.</span> <span>Pour revenir au plan de Tempo, déconnecte Nolio dans Moi.</span></p></div>');
      return;
    }
    const kv0 = $('.goal-kv', plan); if (kv0) kv0.hidden = false;
    const nolio = window.TempoVrai && window.TempoVrai.planNolio;
    const cs = (pl.courses || []).filter((c) => c && c.date);
    const list = cs.length ? `<ul class="goal-cs">${cs.map((c) => `<li class="${c.prio === 'A' ? 'a' : ''}"><span class="mono">${esc(new Date(c.date + 'T12:00:00').toLocaleDateString('fr-BE', { weekday: 'short', day: 'numeric', month: 'short' }))}</span><b translate="no">${esc(c.name)}</b><span class="mono">${c.prio === 'A' ? 'principale' : 'préparation'}</span></li>`).join('')}</ul>` : '';
    // jours sans course indiqués dans l'objectif : rappelés ici tant qu'ils ne sont pas passés
    const dj = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' }), auj = new Date(), ajd = `${auj.getFullYear()}-${String(auj.getMonth() + 1).padStart(2, '0')}-${String(auj.getDate()).padStart(2, '0')}`;
    const ab = (pl.absences || []).filter((p) => p && p.a >= ajd);
    const abs = ab.length ? `<ul class="goal-cs">${ab.map((p) => `<li><span class="mono"><span>${esc(dj(p.de))}</span>${p.a !== p.de ? ` – <span>${esc(dj(p.a))}</span>` : ''}</span><b>${p.peu ? 'Un peu de course' : 'Sans course'}</b><span></span></li>`).join('')}</ul>` : '';
    const vieux = !pl.v || pl.v < ((window.TempoOnboarding && window.TempoOnboarding.PLAN_V) || 8);
    const maj = vieux ? `<div class="goal-maj"><p><b>Moteur revu.</b> <span>Tes allures sont celles de ton niveau actuel.</span> <span>Ta course reste le jour J, avec un statut clair.</span> <span>Tes durées sont tenues et tes footings ne sont plus émiettés en 3 km.</span> ${pl.v >= 16 ? '<b>Pauses selon Daniels.</b> <span>Après une pause, ton chrono baisse selon le tableau de Daniels (environ 2 % par semaine), et plus du tout si une séance faite depuis vaut autant.</span> <span>Un temps de la montre bien plus rapide que ton objectif est écarté.</span> ' : ''}${pl.v >= 12 ? '<b>Plus de progression.</b> <span>Sans facteur de risque, le volume peut monter de 10 % par semaine.</span> <span>Les séances suivent les limites de Daniels, sans plafond ajouté par Tempo.</span> <span>3 séances clés dès 6 mois de course et 6 sorties par semaine.</span> ' + (pl.v < 14 ? '<b>Plus de qualité.</b> <span>Coureur confirmé : 3 séances clés par semaine et une sortie longue qui travaille.</span> <span>Des séances dès la base, et jamais deux footings de suite.</span> <span>En marathon, un tempo à l’allure marathon chaque semaine.</span>' : '') + (pl.v === 12 ? ' <b>Niveau plus sûr.</b> ' : '') + (pl.v === 12 ? '<span>Une activité aberrante (vélo enregistré en course, GPS qui saute) ne fixe plus ton niveau ni tes allures.</span> <span>Et tu peux courir une course intermédiaire « en charge », sans affûtage.</span>' : '') : pl.v >= 8 ? '<b>Plan revu avec un coach.</b> ' + (pl.v >= 10 ? '' : '<span>Le nombre de séances par semaine est celui que tu as choisi, footings du matin compris.</span> <span>Plus de séance le lendemain d’un marathon.</span> <span>Le volume proposé garde toujours ton objectif préparable.</span> <span>Sortie longue de 35 km au plus, et jamais une trop grosse part de la semaine.</span> <span>Footings et seuil tirés de tes chronos de 3 km et plus.</span> <span>Trail : côtes, descentes et dénivelé dans la sortie longue.</span>') + '<span>Charge de chaque semaine estimée : jamais plus de 7 % d’une semaine à l’autre.</span> <span>Semaines légères vraiment plus légères, plus souvent dès 50 ans, après une blessure ou avec beaucoup d’autres sports.</span> <span>Une séance de qualité courte même avec peu de temps.</span> <span>Renfo selon ton expérience, et mobilité avant les séances dures.</span>' : pl.v === 7 ? '<b>Footings plus lents.</b> <span>Endurance recalculée depuis ton chrono, plus tranquille.</span>' : pl.v === 6 ? '<b>Allures tirées de tes chronos.</b> <span>Footings et sortie longue suivent maintenant ton chrono, plus le cardio de ta montre.</span>' : pl.v === 5 ? '<b>Nouveau : allures variées et zones recalculées.</b> <span>Pyramides et échelles changent d’allure selon la longueur, certaines séances de seuil finissent plus vite, et la sortie longue a parfois une fin soutenue.</span> <span>Zones cardiaques par ta FC de repos (Karvonen), et toutes les allures tirées de tes chronos.</span>' : pl.v === 4 ? '<b>Nouveau : changer de séance.</b> <span>Les jours de qualité, tu peux choisir une autre séance de qualité.</span> <span>Et ton jour de piste ne porte plus que des séances sur la piste.</span>' : pl.v >= 2 ? '<b>Allures corrigées.</b> <span>Footings et sortie longue sont maintenant calés sur ton cardio : l’allure à laquelle tu cours vraiment en zone 2.</span> ' + (pl.v === 2 ? '<span>Et une séance mal mesurée (GPS, vélo enregistré en course) ne fixe plus un niveau trop élevé.</span>' : '') : pl.v === 2 ? '<b>Allures corrigées.</b> <span>Une séance mal mesurée (GPS, vélo enregistré en course) pouvait fixer un niveau bien trop élevé et des allures impossibles. Tempo l’écarte maintenant.</span>' : '<b>Nouvelles séances disponibles.</b> <span>Ton plan a été fait avant les séances variées (pyramides, 30/30, fartleks) et avant la course posée à sa vraie date.</span>'}</p><button type="button" class="pill" data-plan-maj>Mettre à jour mon plan</button><p class="mono">Même objectif ; le plan repart de cette semaine, d’après tes données du jour.</p></div>` : '';
    // santé « stop » (cœur, hypertension, activité encadrée, douleur à la poitrine, malaise) : course suspendue jusqu'à l'accord du médecin
    const sa = pl.sante && pl.sante.bloque ? `<div class="goal-maj"><p><b>Avis médical attendu.</b> ${pl.sante.niveau >= 4 ? '<span>Tu as signalé une douleur à la poitrine ou un malaise.</span> <span>Consulte un médecin avant de courir : Tempo ne prépare aucune séance d’ici là.</span>' : '<span>Tu as signalé un problème cardiaque, de l’hypertension ou une activité encadrée.</span> <span>En attendant l’avis de ton médecin : endurance douce, sans course ni intensité.</span>'}</p><button type="button" class="pill" data-sante-ouvre>Mon médecin m’a donné son accord</button><p class="mono">Le plan complet, avec ta course, repart alors de cette semaine.</p></div>`
      : pl.sante && pl.sante.accord ? '<div class="goal-maj sante-ok"><p><b>Accord de ton médecin indiqué.</b> <span>Le plan complet est actif.</span> <span>Arrête la séance en cas de douleur à la poitrine, de malaise ou d’essoufflement inhabituel.</span></p><button type="button" class="pill ghost" data-sante-retire>Retirer cet accord</button></div>' : '';
    // course non réalisable : ce qui tiendrait, proposé d'office ; « Garder ma course » le range (choix de judo, 25 déc. 2026)
    const A = pl.statut === 'non' && pl.alternative, garde = (() => { try { return localStorage.getItem('tempo-alt-garde') === String(pl.cree || ''); } catch (e) { return false; } })();
    const alt = A && !garde && !nolio ? `<div class="goal-maj goal-alt"><p><b>Ce qui tiendrait.</b> ${A.dist ? `<span>${esc(A.nom)} à la même date.</span> ` : ''}${A.weeks ? `<span>Ta course dans ${A.weeks} semaines.</span> ` : ''}<span>Tu peux aussi garder ta course : le plan la prépare au mieux.</span></p>${A.dist ? `<button type="button" class="pill" data-alt-dist="${esc(A.dist)}">Passer à ${esc(A.nom)}</button>` : ''}${A.weeks ? '<button type="button" class="pill" data-goal-open>Choisir une course plus tard</button>' : ''}<button type="button" class="pill" data-alt-garde>Garder ma course</button></div>` : '';
    anchor.insertAdjacentHTML('afterend', `<div class="goal-x">${sa}${alt}${list}${abs}${maj}${nolio ? '' : '<button type="button" class="goal-edit" data-goal-open><span>Modifier l’objectif ou ajouter une course</span><span aria-hidden="true">→</span></button><button type="button" class="goal-edit" data-absences><span>Jours où tu ne pourras pas courir</span><span aria-hidden="true">→</span></button>'}</div>`);
  }
  plan.addEventListener('click', (e) => {
    const d = e.target.closest('[data-alt-dist]'); if (d && window.TempoOnboarding && window.TempoOnboarding.prendreDistance && !window.TempoOnboarding.prendreDistance(d.dataset.altDist)) toast('Mise à jour impossible : la date de ta course est passée. Modifie ton objectif.');
    if (e.target.closest('[data-alt-garde]')) { try { localStorage.setItem('tempo-alt-garde', String((ENGINE && ENGINE.cree) || '')); } catch (x) {} const b = e.target.closest('.goal-alt'); if (b) b.remove(); }
  });
  plan.addEventListener('click', (e) => { if (e.target.closest('[data-plan-maj]') && window.TempoOnboarding && !window.TempoOnboarding.majPlan()) toast('Mise à jour impossible : la date de ta course est passée. Modifie ton objectif.'); });
  const hmsT = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
  // plan enregistré sur le téléphone (clé tempo-profil) : ce que la personne coche ou adapte est gardé
  let saveT = 0, vu = '';
  const ecrire = () => {
    clearTimeout(saveT); saveT = 0; if (!ENGINE || ENGINE.nolio) return;
    try { const j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); if (j && j.v === 2 && j.EP && (!j.EP.cree || j.EP.cree === ENGINE.cree)) /* plan refait entre-temps : on ne remet pas l'ancien */ { ENGINE.log = LOG; j.EP = ENGINE; localStorage.setItem('tempo-profil', JSON.stringify(j)); } } catch (e) {}
    // la semaine en cours a changé : Aujourd'hui suit tout de suite (avant : seulement après avoir relancé l'appli)
    const s = JSON.stringify(W[NOW] || null), TD = window.TempoDonnees; if (s === vu) return; vu = s;
    if (TD && TD.majPlan) TD.majPlan();
  };
  const savePlan = () => { if (!ENGINE || ENGINE.nolio) return; /* le plan du coach (Nolio) n'est jamais enregistré à la place du tien */ clearTimeout(saveT); saveT = setTimeout(ecrire, 400); };
  addEventListener('pagehide', () => { if (saveT) ecrire(); });
  const kmFaits = () => { const SK = window.TempoVrai && window.TempoVrai.semaineKm; if (ENGINE && SK && cur === NOW) $('#wk-km').textContent = `${fr(SK.fait)} / ${fr(weekKm(cur))} km · ${runs(cur)} sorties`; };
  document.addEventListener('tempo-plan-maj', () => { kmFaits(); renfoJour(); });
  plan.addEventListener('click', savePlan); plan.addEventListener('pointerup', savePlan);
  // ouvre le dos de la carte du jour sur le ressenti (bouton « Ton ressenti » d'Aujourd'hui)
  const ressenti = () => {
    if (cur !== NOW) { cur = NOW; render(0); }
    const li = $$('#days > li')[TODAY]; if (!li) return;
    li.scrollIntoView({ block: 'center' });
    if (!li.classList.contains('flipped')) flip(li, true);
    setTimeout(() => { const f = $('.feel', li); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 700);
  };
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-ressenti]')) return; window.TempoNav.go('plan'); setTimeout(ressenti, 450); });
  /* ═════════ Mode simplifié (simple.js) : les mêmes données et les mêmes actions, sans passer par les cartes ═════════ */
  const RANG = { E: 0, REC: 0, rec: 0, M: 1, T: 2, I: 2, R: 2, K3: 2, K5: 2, K10: 2, hill: 2, fart: 1 }; // 0 facile, 1 soutenu, 2 dur
  const montrer = (w) => { if (w !== cur) { cur = w; render(0); } };
  const simple = {
    vue: () => ({ total: TOTAL, vol: VOL.slice(), legeres: [...LIGHT], max: MAX, courses: [...RACEW], est: EST, moteur: ENGINE, nolio: !!(ENGINE && ENGINE.nolio), now: NOW, today: TODAY }),
    semaine: (w) => { montrer(w); return { w, lundi: monday(w), km: weekKm(w), log: (LOG[w] || []).length, jours: W[w].days.map((s, i) => simple.jour(w, i)) }; },
    jour: (w, i) => { montrer(w); const s = W[w].days[i]; return { w, i, s, date: dayDate(w, i), auj: w === NOW && i === TODAY, passe: isPastS(s), statut: status(s), sous: subText(s, false), bouge: movable(i), sec: s.sec || (s.spec ? specSec(s.spec) : 0), renfo: renfoKey(w, i),
      cocher: !isPastS(s) && s.f !== 'r' && !s.cancel, passer: w === NOW && i <= TODAY && !s.nolio, sentir: !s.cancel && !s.nolio && w <= NOW && !(s.f === 'r' && w < NOW) }; },
    profil: (s) => (s.spec ? segments(s).map(([t, p]) => ({ t, h: H_[p] || 0.3, r: RANG[p] ?? 0 })) : []),
    /** footing de récupération : l'allure à ne pas dépasser, comme dans le mode pro ; '' sinon */
    lente: (s) => (s.spec && s.spec.seq.length === 1 && s.spec.seq[0].k === 'run' && s.spec.seq[0].p === 'REC' ? mmss(PACE.REC) : ''),
    etapes: (s) => (s.spec ? s.spec.seq.map((g) => {
      const al = (p) => (p === 'hill' ? 'fort' : p === 'fart' ? 'vif' : mmss(paceMid(p))), mn = (x) => dur(x);
      if (g.k === 'wu') return { n: 'Échauffement', d: mn(segSec(g)), a: al('E'), r: 0 };
      if (g.k === 'cd') return { n: 'Retour au calme', d: mn(segSec(g)), a: al('REC'), r: 0 };
      if (g.k === 'drills') return { n: 'Gammes', d: '5 min', a: '', r: 0 };
      if (g.k === 'strides') return { n: `${g.n} lignes droites`, d: '80 m', a: 'vif', r: 1 };
      if (g.k === 'walk') return { n: 'Course et marche', d: `${g.n} fois`, a: '', r: 0 };
      if (g.k === 'run') return { n: g.label || `${fr(g.km)} km`, d: mn(s.spec.lp && g.p === 'E' ? g.km * s.spec.lp : segSec(g)), a: s.spec.lp && g.p === 'E' ? mmss(s.spec.lp) : al(g.p || 'E'), r: RANG[g.p] ?? 0 };
      return { n: repName(g), d: g.rec && g.n > 1 ? recTxt(g.rec) : '', a: al(g.p), r: 2, rec: !!(g.rec && g.n > 1) };
    }) : []),
    pourquoi: (w, i) => { montrer(w); const s = W[w].days[i], x = (GEN[s.f] || GEN.e)(s), f = FAM[s.f] || FAM.e; return { why: s.why || x.why, ok: isPastS(s) || s.cancel ? '' : x.ok || '', adaptee: s.adapted || '', plus: `${s.spec && !s.cancel ? stepsHTML(s) : ''}${window.TempoBody && !s.cancel ? window.TempoBody.forSession(s) : ''}<div class="sci"><span class="mono">La philosophie</span><p>${f.p}</p></div>${src([...f.s, ...(x.s2 || [])])}` }; },
    risque: (w, i, k) => { montrer(w); return pairesDures(w, i, k).length > pairesDures(w, i, i).length; },
    faite: (w, i, oui) => { montrer(w); W[w].days[i].manual = oui; render(0, [i]); savePlan(); },
    passer: (w, i, oui) => { montrer(w); if (oui) skip(i); else unskip(i); savePlan(); },
    deplacer: (w, i, k) => { montrer(w); if (k !== i && movable(i) && movable(k)) echanger(i, k); },
    changer: (w, i, k) => { montrer(w); changerSeance(i, k); savePlan(); },
    zones: ZONES,
    /** ressenti : { fat, tps, mal: 'haut' | 'bas', bless, pain: { on, zone, lvl }, rpe } — la semaine s'adapte comme dans le mode pro */
    sentir: (w, i, x) => { montrer(w); const F = { rpe: null, fat: false, pain: { on: false, zone: null, lvl: 3 }, tps: null, mal: null, bless: false, note: '', saved: true, ...x }; W[w].days[i].feel = F; noterRessenti(i, F); }
  };
  window.TempoPlan = { W, NOW, TODAY, brief, specSec, renfoKey, renfoOn, renfoOpts, RF_MIN, RF_T, phaseOf, load, ressenti, simple };
})();
