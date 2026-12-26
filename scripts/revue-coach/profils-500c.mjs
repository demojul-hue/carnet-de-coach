// 500 coureurs FICTIFS pour la 8e revue (26 déc. 2026, audit en profondeur par un coach de pointe), tous nouveaux :
// autre graine, plus de femmes, plus de coureurs confirmés à élite, plus de marathons et de trails (identifiants Q001 à Q500).
// Base reprise de la 5e revue : 1000 coureurs et une durée max le week-end (durWe, comme l'onboarding ; 10 % sans réponse). Tirés au sort de façon reproductible (graine fixe),
// avec des réponses cohérentes entre elles (chronos tirés du niveau par l'équivalence de Daniels, volume et séances selon
// le niveau). Chaque profil = les réponses de l'onboarding ; entree() les transmet au moteur comme l'appli.
import { timeOf, pacesOf } from '../../app/src/core/engine.ts';
import { entree, NOW } from './profils.mjs';
export { entree, NOW };

const DAY = 864e5, DAYS = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];
let seed = 20261228; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const pick = (a) => a[Math.floor(rnd() * a.length)], between = (a, b) => a + rnd() * (b - a), ri = (a, b) => Math.round(between(a, b));
const wpick = (pairs) => { const t = pairs.reduce((a, [, w]) => a + w, 0); let x = rnd() * t; for (const [v, w] of pairs) { x -= w; if (x <= 0) return v; } return pairs[pairs.length - 1][0]; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const hms = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const S0 = { coeur: 'non', poitrine: 'non', malaise: 'non', chronique: 'non', traitement: 'non', blessure: 'non', grossesse: 'non', encadre: 'non' };
const DM = { '800': 800, '1500': 1500, '3000': 3000, '5k': 5000, '10k': 10000, semi: 21097.5, mara: 42195 };
const NOMD = { '1500': '1 500 m', '3000': '3 000 m', '5k': '5 km', '10k': '10 km', semi: 'semi', mara: 'marathon' };
// séances de montre régulières, déterministes (même règle que profils.mjs), avec une pause éventuelle
function seances({ semaines, parSem, km, allure, fc, pause = null }) {
  const out = []; let k = 0;
  for (let d = semaines * 7; d >= 1; d--) {
    if (pause && d <= pause[0] && d >= pause[1]) continue;
    if ((d * parSem) % 7 >= parSem) continue;
    const f = 0.8 + ((k * 37) % 9) / 20; k++;
    const kmx = Math.round(km * f * 10) / 10;
    out.push({ t: NOW - d * DAY, km: kmx, sec: Math.round(kmx * allure * (1 + ((k * 13) % 7 - 3) / 100)), hr: fc + ((k * 7) % 9) - 4 });
  }
  return out;
}

// objectifs des 500 coureurs
const GOALS = [['1500', 25], ['3000', 25], ['5k', 70], ['10k', 85], ['semi', 90], ['mara', 100], ['trail', 55], ['autre', 20], ['progres', 15], ['regulier', 10], ['reprise', 5]]
  .flatMap(([g, n]) => Array(n).fill(g));
// mélange reproductible
for (let i = GOALS.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [GOALS[i], GOALS[j]] = [GOALS[j], GOALS[i]]; }

function nouveau(i, g) {
  const id = `Q${String(1 + i).padStart(3, '0')}`, notes = [];
  const sexe = rnd() < 0.55 ? 'f' : 'h';
  // niveau (VDOT réel) : débutants, loisir, intermédiaires, confirmés, experts, élite
  const tier = wpick([['debutant', g === 'mara' || g === 'trail' ? 0.4 : 1.2], ['loisir', 2.5], ['inter', 3], ['confirme', 2.5], ['expert', g === '1500' || g === '3000' ? 2.5 : 1.5], ['elite', g === '1500' || g === '3000' ? 1.2 : 0.6]]);
  const vd = { debutant: between(26, 32), loisir: between(31, 40), inter: between(40, 50), confirme: between(50, 58), expert: between(58, 68), elite: between(68, 80) }[tier] * (sexe === 'f' && tier !== 'debutant' ? 0.97 : 1);
  const age = tier === 'elite' ? ri(19, 36) : tier === 'expert' ? ri(17, 48) : wpick([[ri(15, 19), 0.6], [ri(20, 34), 3], [ri(35, 49), 3.5], [ri(50, 64), 2.2], [ri(65, 76), 0.7]]);
  const taille = sexe === 'f' ? ri(152, 180) : ri(163, 195), imc = tier === 'debutant' ? between(22, 31) : tier === 'elite' || tier === 'expert' ? between(18.5, 21.5) : between(20, 27);
  const poids = Math.round(imc * (taille / 100) ** 2);
  const cur = tier === 'debutant' ? wpick([['jamais', 2], ['occ', 2], ['rep', 1]]) : g === 'reprise' ? 'rep' : wpick([['reg', 8], ['occ', 1.2], ['rep', 0.8]]);
  const dur = cur === 'jamais' ? null : tier === 'debutant' ? pick(['lt6', '6-24']) : tier === 'loisir' ? pick(['lt6', '6-24', '2-5', '5p']) : pick(['2-5', '5p', '5p']);
  // volume actuel (km/sem) selon le niveau et la distance visée
  const fD = { '1500': 0.85, '3000': 0.9, '5k': 0.85, '10k': 0.95, semi: 1, mara: 1.15, trail: 1.1, autre: 1, progres: 0.8, regulier: 0.6, reprise: 0.4 }[g];
  // repères de volume habituel par niveau (ordres de grandeur des plans de Daniels et Pfitzinger), interpolés
  const VB = [[26, 8], [30, 12], [35, 20], [40, 28], [45, 38], [50, 50], [55, 62], [60, 75], [70, 110], [80, 160]];
  const vb = (() => { for (let k = 1; k < VB.length; k++) if (vd <= VB[k][0]) { const [a, x] = VB[k - 1], [b, y] = VB[k]; return x + (y - x) * (vd - a) / (b - a); } return 160; })();
  let kmv = cur === 'jamais' ? 0 : Math.round(clamp(vb * fD * between(0.7, 1.3), 4, 220));
  if (cur === 'rep') kmv = Math.min(kmv, ri(4, 20));
  const kmvInconnu = cur !== 'jamais' && rnd() < 0.05; // « je ne sais pas » : le moteur se rabat sur la montre ou la tranche
  // séances, biquotidien, durée
  let sessions = kmv < 12 ? pick([2, 3, 3]) : kmv < 30 ? pick([3, 3, 4]) : kmv < 50 ? pick([3, 4, 4, 5]) : kmv < 80 ? pick([4, 5, 5, 6]) : kmv < 120 ? pick([5, 6, 6, 7]) : 7;
  let bi = 'non', doubles = 0;
  if (kmv >= 100 && rnd() < 0.75) { bi = 'oui'; doubles = kmv >= 150 ? ri(3, 6) : ri(1, 3); sessions = Math.min(14, 7 + doubles - (rnd() < 0.3 ? 1 : 0)); }
  const dur2 = kmv < 15 ? pick([30, 45, 45, 60]) : kmv < 40 ? pick([45, 60, 60, 90]) : kmv < 80 ? pick([60, 60, 90]) : 90;
  // jours cochés : au moins séances − doublés, sortie longue parmi eux
  const long = wpick([['di', 6], ['sa', 2.5], ['any', 1]]);
  const nJ = clamp(sessions - doubles + (rnd() < 0.25 ? 1 : 0), 1, 7);
  const pool = DAYS.filter((d) => d !== long).sort(() => rnd() - 0.5);
  const days = [...(long === 'any' ? [] : [long]), ...pool].slice(0, nJ).sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b));
  // piste
  const pisteOk = vd >= 42 && g !== 'regulier' && g !== 'reprise' && rnd() < (g === '1500' || g === '3000' ? 0.9 : 0.25);
  const pisteDays = pisteOk ? days.filter((d) => d !== long).sort(() => rnd() - 0.5).slice(0, nJ >= 5 && rnd() < 0.4 ? 2 : 1) : [];
  // objectif
  const type = ['progres', 'regulier', 'reprise'].includes(g) ? g : 'course';
  const dist = type === 'course' ? g : type === 'progres' ? pick(['5k', '10k', 'semi']) : null;
  let km = null, dplus = 0;
  if (g === 'trail') { km = pick([15, 22, 30, 42, 55, 70, 100]); dplus = Math.round(km * between(25, 70) / 100) * 100; }
  if (g === 'autre') km = pick([8, 12, 15, 20, 25, 30, 50]);
  const WR = { '1500': [6, 12], '3000': [6, 12], '5k': [5, 14], '10k': [6, 16], semi: [8, 20], mara: [12, 26], trail: [10, 30], autre: [6, 16] }[g];
  let weeks = WR ? ri(WR[0], WR[1]) : null;
  if (WR && rnd() < 0.07) { weeks = ri(2, WR[0] - 1 || 2); notes.push('préparation courte'); }
  if (WR && rnd() < 0.03) { weeks = ri(32, 44); notes.push('course lointaine'); }
  // chronos de référence : 1 à 3, tirés du niveau (± 3 %), datés de 1 à 30 mois
  const refs = {};
  const refKeys = cur === 'jamais' ? [] : tier === 'debutant' && rnd() < 0.6 ? [] : (g === '1500' || g === '3000' ? ['800', '1500', '3000', '5k'] : ['5k', '10k', 'semi', 'mara']).sort(() => rnd() - 0.5).slice(0, ri(1, 3));
  for (const k of refKeys) {
    if (k === 'mara' && vd < 34) continue;
    const back = wpick([[ri(1, 6), 4], [ri(7, 14), 3], [ri(15, 30), 1.2], [ri(31, 48), 0.4]]), t = new Date(NOW - back * 30.44 * DAY);
    refs[k] = { s: Math.round(timeOf(vd, DM[k]) * between(0.985, 1.035)), year: t.getUTCFullYear(), month: t.getUTCMonth() + 1 };
  }
  const since = Object.keys(refs).length ? wpick([['autant', 5], ['moins', 2], ['plus', 1.5]]) : null;
  // chrono visé
  let target = null, cible = 'sans chrono';
  const gm = type === 'course' && g !== 'trail' ? (g === 'autre' ? km * 1000 : DM[g]) : null;
  if (gm && cur !== 'jamais' && rnd() < 0.85) {
    const k = wpick([['réaliste', 4], ['ambitieux', 2.5], ['hors de portée', 1.2], ['prudent', 1]]);
    const f = { réaliste: between(0.96, 0.995), ambitieux: between(0.88, 0.94), 'hors de portée': between(0.78, 0.86), prudent: between(1.01, 1.05) }[k];
    target = Math.round(timeOf(vd, gm) * f); cible = k;
  }
  // santé
  const sante = { ...S0 };
  const sr = rnd();
  if (sr < 0.07) sante.blessure = 'oui';
  else if (sr < 0.09 && age >= 40) { sante.coeur = 'oui'; sante.traitement = 'oui'; }
  else if (sr < 0.105 && sexe === 'f' && age >= 22 && age <= 42) sante.grossesse = 'oui';
  else if (sr < 0.125) { sante.chronique = 'oui'; if (rnd() < 0.5) sante.traitement = 'oui'; }
  else if (sr < 0.13) sante.malaise = 'oui';
  // cardio : FC saisies, test complet, ou montre
  const P = pacesOf(vd), fcMaxTh = Math.round(sexe === 'f' ? 206 - 0.88 * age : 208 - 0.7 * age), hrMax = fcMaxTh + ri(-8, 8), hrRest = ri(tier === 'elite' || tier === 'expert' ? 38 : 46, tier === 'debutant' ? 75 : 62);
  let test = null, watch = null;
  const cr = rnd();
  if (cr < 0.18) test = { hrMax, hrRest };
  else if (cr < 0.26) test = { date: NOW - ri(10, 300) * DAY, hrMax, hrRest, vt1: Math.round(hrRest + 0.72 * (hrMax - hrRest)), vt2: Math.round(hrRest + 0.88 * (hrMax - hrRest)), paceVt1: Math.round(P.E[0] * between(0.97, 1.03)), paceVt2: Math.round(P.T * between(0.98, 1.03)), vma: Math.round(3600 / P.I * between(0.97, 1.03) * 10) / 10 };
  if (cur !== 'jamais' && rnd() < 0.3) {
    const pause = rnd() < 0.2 ? [ri(40, 80), ri(10, 25)] : null;
    const kmW = kmv || ri(15, 40), par = clamp(sessions - doubles, 2, 6);
    watch = { km4w: kmvInconnu ? kmW : Math.round(kmW * between(0.85, 1.15)), long30: Math.round(kmW * between(0.22, 0.33)), hrRest, hrMaxMeasured: hrMax - ri(0, 6), age, sexe,
      perfs: rnd() < 0.5 && gm ? [{ m: 5000, s: Math.round(timeOf(vd, 5000) * between(0.99, 1.04)), t: NOW - ri(10, 80) * DAY }] : [],
      runs: seances({ semaines: 16, parSem: par, km: kmW / par, allure: (P.E[0] + P.E[1]) / 2, fc: Math.round(hrRest + 0.68 * (hrMax - hrRest)), pause }) };
    if (pause) notes.push(`pause de ${Math.round((pause[0] - pause[1]) / 7)} semaines vue par la montre`);
  }
  // autres sports
  const sports = wpick([[[], 4], [['velo'], 1.5], [['natation'], 0.8], [['muscu'], 1.2], [['triathlon', 'velo', 'natation'], 0.5], [['collectif'], 0.8], [['rando'], 0.8], [['yoga'], 0.6], [['skidefond'], 0.3], [['combat'], 0.3]]);
  const h = !sports.length ? '0' : sports.includes('triathlon') ? pick(['6', '10']) : pick(['1', '1', '3', '3', '6']);
  // autres courses (préparation, autre objectif, course en charge)
  const others = [];
  if (type === 'course' && weeks >= 8 && weeks <= 30 && cur !== 'jamais' && rnd() < 0.12) {
    const m = g === 'mara' ? pick([10000, 21097.5]) : g === 'semi' ? pick([5000, 10000]) : pick([5000, 10000]);
    const w = ri(Math.max(2, Math.round(weeks * 0.4)), weeks - 3), prio = wpick([['B', 3], ['A', 1], ['C', 1]]);
    others.push({ m, w, d: 6, prio, target: Math.round(timeOf(vd, m) * between(0.97, 1.02)), name: `${m === 21097.5 ? 'Semi' : (m / 1000) + ' km'} de préparation` });
  }
  const peakMoi = cur !== 'jamais' && ['course', 'progres'].includes(type) && rnd() < 0.06 ? Math.round(kmv * between(1.1, 1.8)) || null : null;
  const terrain = g === 'trail' ? ['trail', 'route'] : pisteOk ? ['route', 'piste'] : ['route'];
  // durée max le week-end (choix de l'onboarding : 1 h, 1 h 30, 2 h, 3 h ; sans réponse = 2 h supposées par le moteur)
  const durWe = rnd() < 0.1 ? null : g === 'mara' || g === 'trail' ? wpick([[90, 1], [120, 3], [180, 6]]) : g === 'semi' ? wpick([[90, 2], [120, 4], [180, 2]]) : wpick([[60, 3], [90, 3], [120, 2], [180, 1]]);
  const goal = { type, dist, km, dplus, weeks: type === 'course' ? weeks : null, target, sessions, days, long, dur: dur2, durWe, piste: pisteOk ? 'oui' : 'non', pisteDays, bi, doubles,
    raceDay: type === 'course' && rnd() < 0.12 ? pick([5, 6, 3]) : undefined, others };
  if (goal.raceDay === 6 && long === 'di') goal.raceDay = undefined;
  // titre lisible
  const nomObj = type === 'course' ? (g === 'trail' ? `trail ${km} km / ${dplus} m D+` : g === 'autre' ? `${km} km` : NOMD[g]) : type === 'progres' ? `progresser sur ${NOMD[dist]}` : type === 'regulier' ? 'courir régulièrement' : 'reprendre en douceur';
  const ref1 = Object.entries(refs)[0];
  const santeTxt = Object.entries(sante).filter(([, v]) => v === 'oui').map(([k]) => k).filter((k) => k !== 'traitement');
  const titre = [`${sexe === 'f' ? 'Femme' : 'Homme'} ${age} ans`, ({ debutant: 'débutant·e', loisir: 'loisir', inter: 'intermédiaire', confirme: 'confirmé·e', expert: 'expert·e', elite: 'élite' })[tier],
    `${nomObj}${weeks && type === 'course' ? ` dans ${weeks} sem.` : ''}`, ref1 ? `${NOMD[ref1[0]] || ref1[0] + ' m'} en ${hms(ref1[1].s)}` : 'sans chrono de référence',
    target ? `vise ${hms(target)} (${cible})` : null, `${kmvInconnu ? 'volume non renseigné' : kmv + ' km/sem'}, ${sessions} séances${bi === 'oui' ? ` dont ${doubles} doublées` : ''}`,
    santeTxt.length ? `santé : ${santeTxt.join(', ')}` : null, test ? (test.vt1 ? 'test d’effort' : 'FC saisies') : null, watch ? 'montre' : null, others.length ? `+ course ${others[0].prio}` : null, peakMoi ? `pic choisi ${peakMoi} km` : null, durWe ? `week-end ${durWe >= 60 ? Math.floor(durWe / 60) + ' h' + (durWe % 60 ? ' ' + (durWe % 60) : '') : durWe + ' min'}` : 'week-end non indiqué', ...notes].filter(Boolean).join(', ');
  return { id, titre, sexe, age, poids, taille, cur, dur, kmv: kmvInconnu ? null : kmv, refs, since, sante, sports, h, terrain, test, watch, peakMoi, goal, niveauReel: Math.round(vd * 10) / 10 };
}

export const PROFILS = GOALS.map((g, i) => nouveau(i, g));
