/* eslint-disable @typescript-eslint/no-explicit-any */
// @ts-nocheck — générateur de données de test (200 profils simulés), pas du code de l'appli
// 200 profils simulés (pas de vraies personnes) : niveaux calés sur des ordres de grandeur publics
// (temps moyen d'un marathon ≈ 4 h 30, hommes ≈ 4 h 20, femmes ≈ 4 h 50 d'après RunRepeat 2019 ;
//  record du monde 2:00:35, Kiptum 2023 ; 1:59:40 de Kipchoge en 2019, hors homologation).
import { vdotOf, timeOf } from '../src/core/engine.ts';
const E = { vdotOf, timeOf };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const pick = (a) => a[Math.floor(rnd() * a.length)], between = (a, b) => a + rnd() * (b - a), ri = (a, b) => Math.round(between(a, b));
const DAYS = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];
const CATS = [
  ['C0 jamais couru', 20, null, [0, 0], [2, 3], [30, 45]],
  ['C1 reprise', 15, [17400, 21600], [3, 15], [2, 4], [30, 60]],
  ['C2 occasionnel', 20, [16200, 19800], [8, 25], [2, 4], [30, 60]],
  ['C3 marathon 4:30–5:30', 35, [16200, 19800], [25, 45], [3, 4], [45, 60]],
  ['C4 marathon 3:45–4:30', 35, [13500, 16200], [35, 55], [3, 5], [45, 90]],
  ['C5 marathon 3:15–3:45', 30, [11700, 13500], [45, 70], [4, 6], [60, 90]],
  ['C6 marathon 2:50–3:15', 20, [10200, 11700], [60, 95], [5, 6], [60, 90]],
  ['C7 marathon 2:25–2:50', 13, [8700, 10200], [90, 140], [6, 7], [90, 90]],
  ['C8 élite 2:03–2:25', 7, [7380, 8700], [150, 200], [7, 7], [90, 90]],
  ['C9 niveau mondial 1:59:40–2:03', 5, [7180, 7380], [190, 220], [7, 7], [90, 90]]
];
const out = [];
CATS.forEach(([cat, N, mt, km, ses, dur], ci) => {
  for (let i = 0; i < N; i++) {
    const sexe = rnd() < (ci >= 8 ? 0.15 : 0.45) ? 'f' : 'h';
    const age = ci === 0 ? ri(16, 60) : ci >= 8 ? ri(21, 38) : ri(20, 72);
    let T = mt ? between(mt[0], mt[1]) : null; if (ci === 9 && i === 0) T = 7180; if (ci === 9 && i === 1) T = 7235;
    const vd = T ? E.vdotOf(42195, T) : null;
    const kmv = Math.round(between(km[0], km[1]));
    const sessions = ri(ses[0], ses[1]);
    const days = DAYS.slice().sort(() => rnd() - 0.5).slice(0, Math.min(7, sessions + (rnd() < 0.3 ? 1 : 0))).sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b));
    const src = ci === 0 ? 'manuel' : pick(['montre', 'montre', 'strava', 'manuel']);
    const refs = {}, watch = {}, strava = {};
    if (vd) {
      const ref = pick(ci >= 6 ? ['semi', '10k', 'semi'] : ['5k', '10k', 'semi']); const m = { '5k': 5000, '10k': 10000, semi: 21097.5 }[ref];
      const s = Math.round(E.timeOf(vd, m)), year = ci === 1 ? pick([2022, 2023, 2024]) : pick([2025, 2026]);
      // 12 % des profils déclarent un temps plus flatteur que la réalité mesurée (conflit voulu)
      const brag = rnd() < 0.12 ? 0.93 : 1;
      refs[ref] = { s: Math.round(s * brag), year };
      if (src === 'montre') { watch.km4w = Math.round(kmv * between(0.75, 1.2)); watch.long30 = Math.round(Math.max(watch.km4w * between(0.25, 0.4), watch.km4w / sessions * between(1.1, 1.4))); watch.perfs = year >= 2025 ? [{ m, s, year }] : []; watch.hrMaxMeasured = ri(170, 200) - Math.round(age / 6); watch.hrRest = ri(38, 62); watch.age = age; watch.sexe = sexe; }
      if (src === 'strava') { strava.km4w = Math.round(kmv * between(0.8, 1.15)); strava.long30 = Math.round(Math.max(strava.km4w * between(0.25, 0.38), strava.km4w / sessions * between(1.1, 1.4))); strava.perfs = year >= 2025 ? [{ m, s, year }] : []; }
    }
    const goalDist = ci <= 1 ? pick(['5k', '10k', null, null]) : ci === 2 ? pick(['5k', '10k', 'semi']) : ci <= 5 ? pick(['mara', 'mara', 'mara', 'semi', '10k']) : pick(['mara', 'mara', 'mara', 'semi', '10k', '5k']);
    const odd = ci === 0 && i < 3; // trois débutants visent un marathon (irréaliste, voulu)
    const dist = odd ? 'mara' : goalDist;
    const type = dist ? 'course' : pick(['regulier', 'reprise']);
    const weeks = type === 'course' ? (dist === 'mara' ? ri(odd ? 16 : 10, 26) : ri(4, 18)) : null;
    const gm = { '5k': 5000, '10k': 10000, semi: 21097.5, mara: 42195 }[dist];
    const target = vd && gm && rnd() < 0.7 ? Math.round(E.timeOf(vd, gm) * between(0.9, 1.02)) : null;
    const health = {}; const hr = rnd(); if (hr < 0.05) health.blessure = 'oui'; else if (hr < 0.08) health.coeur = 'oui'; else if (hr < 0.1 && sexe === 'f' && age < 45) health.grossesse = 'oui';
    const durMin = pick([30, 45, 60, 90].filter((d) => d >= dur[0] && d <= dur[1]));
    const piste = rnd() < (ci >= 5 ? 0.6 : 0.25) ? 'oui' : 'non';
    const bi = ci >= 7 ? 'oui' : 'non', doubles = ci >= 9 ? ri(5, 6) : ci >= 8 ? ri(3, 5) : ci >= 7 ? ri(1, 3) : 0;
    out.push({ id: out.length + 1, cat, ci, T, vd, sexe, age, src,
      input: { year: 2026, watch, strava, declared: { age, sexe, kmv: ci === 0 ? 0 : kmv, cur: ci === 0 ? 'jamais' : ci === 1 ? 'rep' : ci === 2 ? 'occ' : 'reg', refs, sante: health, sports: [] },
        goal: { type, dist, weeks, target, sessions: sessions, days, long: days.includes('di') ? 'di' : days[days.length - 1], dur: durMin, piste, pisteDays: piste === 'oui' ? days.filter((d) => ['ma', 'me', 'je'].includes(d)).slice(0, 1) : [], bi, doubles } } });
  }
});
export const PROFILS: any[] = out;
