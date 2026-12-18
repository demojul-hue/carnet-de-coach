import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combiner, vdotOf, vdotAllure, tempsPour, type Source } from '../src/core/niveaucombine.ts';
import { sourcesNiveau, vitesseCritique, swainSortie, type RunN } from '../src/core/niveausources.ts';
import { qualiteCardio, blocsReguliers } from '../src/core/cardiofiable.ts';
import { pacesOf } from '../src/core/engine.ts';

const DAY = 864e5, now = Date.UTC(2026, 11, 18, 12);
const tous = (debut: number, fin: number, pas = 2) => { const j: number[] = []; for (let t = debut; t <= fin; t += pas * DAY) j.push(t); return j; };

test('conversions de Daniels : allure de seuil et VMA retrouvent le VDOT', () => {
  const P = pacesOf(60);
  assert.ok(Math.abs(vdotAllure(P.T, 'T') - 60) < 0.2);
  assert.ok(Math.abs(vdotAllure(P.I, 'I') - 60) < 0.2);
  assert.ok(Math.abs(vdotOf(10000, tempsPour(55, 10000)) - 55) < 0.05);
});

test('une seule source : son VDOT, avec une fourchette', () => {
  const N = combiner([{ type: 'course', label: 'Course', detail: '', date: now - 3 * DAY, brut: vdotOf(10000, 38 * 60) }], { now, jours: tous(now - 30 * DAY, now - DAY) });
  assert.equal(N.sources[0].statut, 'retenue');
  assert.ok(Math.abs(N.vdot! - vdotOf(10000, 38 * 60)) < 0.1);
  assert.ok(N.bas! < N.vdot! && N.haut! > N.vdot!);
  assert.equal(N.predictions.length, 4);
});

test('poids = 1 / σ² : une course récente pèse bien plus que la VO2max de la montre', () => {
  const S: Source[] = [
    { type: 'course', label: '', detail: '', date: now - 7 * DAY, brut: 60 },
    { type: 'vo2Montre', label: '', detail: '', date: now, brut: 62.5 },
  ];
  const N = combiner(S, { now, jours: tous(now - 30 * DAY, now - DAY) });
  const c = N.sources.find((s) => s.type === 'course')!, v = N.sources.find((s) => s.type === 'vo2Montre')!;
  assert.ok(c.part > 85 && v.part < 15, `${c.part} / ${v.part}`);
  assert.ok(N.vdot! > 60 && N.vdot! < 60.6);
});

test('une source très éloignée des autres est écartée et dite', () => {
  const S: Source[] = [
    { type: 'course', label: '', detail: '', date: now - 10 * DAY, brut: 55 },
    { type: 'cs', label: '', detail: '', date: now - 3 * DAY, brut: 55.5 },
    { type: 'saisi', label: '', detail: '', date: now - 20 * DAY, brut: 54.8 },
    { type: 'cardio', label: '', detail: '', date: now - 2 * DAY, brut: 70 },
  ];
  const N = combiner(S, { now, jours: tous(now - 60 * DAY, now - DAY) });
  const c = N.sources.find((s) => s.type === 'cardio')!;
  assert.equal(c.statut, 'écartée'); assert.match(c.raison, /au-dessus/);
  assert.ok(Math.abs(N.vdot! - 55.2) < 0.5);
});

test('course il y a un mois puis plus rien : baisse de Daniels (−7,5 %)', () => {
  const t = now - 30 * DAY;
  const N = combiner([{ type: 'course', label: '', detail: '', date: t, brut: 64 }], { now, jours: [t - 2 * DAY, t] });
  assert.equal(N.sources[0].pause.jours, 30);
  assert.ok(Math.abs(N.vdot! - 64 * 0.925) < 0.2, String(N.vdot));
});

test('scénario de judo : course il y a 6 mois, rien, puis 6 × 1000 au même niveau : la séance prend le dessus', () => {
  const tC = now - 182 * DAY, tS = now - 2 * DAY, P = pacesOf(64);
  const runs: RunN[] = [
    { date: tC, km: 10, mov: tempsPour(64, 10000), name: '10 km de Ciney' },
    { date: tS, km: 12, mov: 3000, reps: { reps: Array.from({ length: 6 }, () => ({ d: 1000, t: P.I, v: 1000 / P.I })), recs: [120, 120, 120, 120, 120] } },
  ];
  const S = sourcesNiveau({ now, runs });
  const N = combiner(S.sources, { now, jours: runs.map((r) => r.date) });
  const course = N.sources.find((s) => s.type === 'course')!, fr = N.sources.find((s) => s.type === 'fractionne')!;
  assert.ok(course.vdot < 52, `course baissée : ${course.vdot}`);
  assert.ok(fr.part > 75, `la séance domine : ${fr.part} %`);
  assert.ok(N.vdot! > 62.5, String(N.vdot));
});

test('chaque source absente a sa raison', () => {
  const S = sourcesNiveau({ now, runs: [] });
  assert.equal(S.sources.length, 0);
  const types = S.absentes.map((a) => a.type).sort();
  assert.deepEqual(types, ['cardio', 'course', 'cs', 'fractionne', 'saisi', 'seuilMontre', 'test', 'vo2Montre']);
  S.absentes.forEach((a) => assert.ok(a.raison.length > 10));
});

test('vitesse critique : régression sur les meilleurs efforts de 3 à 20 min', () => {
  const cs = 4.5, dp = 250, mms = Object.fromEntries([180, 300, 600, 1200].map((T) => [T, (cs * T + dp) / T]));
  const r = vitesseCritique([{ date: now - 5 * DAY, km: 10, mov: 2400, mms }], now)!;
  assert.ok(Math.abs(r.cs - 4.5) < 0.01 && Math.abs(r.dp - 250) < 1);
  // trop vieux : rien
  assert.equal(vitesseCritique([{ date: now - 60 * DAY, km: 10, mov: 2400, mms }], now), null);
});

test('cardio : Swain sur les blocs réguliers, 4 sorties propres au moins', () => {
  // FC à 75 % de la réserve pour une allure de 5:00/km : VO2max ≈ 3,5 + (VO2 − 3,5) / 0,75
  const v = 1000 / 300, hr = 50 + 0.75 * (190 - 50);
  const x = swainSortie([{ v, hr }, { v, hr }], 190, 50)!;
  assert.ok(x > 44 && x < 50, String(x));
  const run = (j: number): RunN => ({ date: now - j * DAY, km: 10, mov: 3000, hrQ: { ok: true, r: [] }, blocs: [{ v, hr }, { v, hr }, { v, hr }] });
  const trois = sourcesNiveau({ now, runs: [run(1), run(3), run(5)], hrMax: 190, hrRest: 50 });
  assert.ok(trois.absentes.some((a) => a.type === 'cardio'));
  const quatre = sourcesNiveau({ now, runs: [run(1), run(3), run(5), run(7), { ...run(9), hrQ: { ok: false, r: ['cadence'] } }], hrMax: 190, hrRest: 50 });
  assert.ok(quatre.sources.some((s) => s.type === 'cardio'));
  assert.equal(quatre.cardio.propres, 4); assert.equal(quatre.cardio.ecartees.cadence, 1);
});

// flux synthétiques : 40 min à 3,33 m/s, 1 point par seconde
function flux(o: { hr?: (i: number) => number | null; cad?: (i: number) => number; v?: (i: number) => number } = {}) {
  const n = 2400, t: number[] = [], d: number[] = [], H: (number | null)[] = [], C: number[] = [], AL: number[] = []; let x = 0;
  for (let i = 0; i < n; i++) { t.push(i); x += o.v ? o.v(i) : 3.33; d.push(x); H.push(o.hr ? o.hr(i) : 150 + Math.min(10, i / 120)); C.push(o.cad ? o.cad(i) : 85); AL.push(100); }
  return { t, d, H, C, AL };
}

test('cardio fiable : sortie propre, blocs réguliers après 10 minutes', () => {
  const q = qualiteCardio(flux(), 190);
  assert.equal(q.ok, true); assert.deepEqual(q.raisons, []);
  assert.ok(q.blocs.length >= 5 && q.blocs.every((b) => Math.abs(b.v - 3.33) < 0.02));
});

test('cardio collé sur la cadence : écarté', () => {
  const q = qualiteCardio(flux({ hr: () => 172, cad: () => 86 }), 190);
  assert.equal(q.ok, false); assert.ok(q.raisons.includes('cadence'));
});

test('sauts, trous et valeurs impossibles : écartés', () => {
  assert.ok(qualiteCardio(flux({ hr: (i) => (i % 40 < 2 ? 185 : 150) }), 190).raisons.includes('sauts'));
  assert.ok(qualiteCardio(flux({ hr: (i) => (i % 5 === 0 ? null : 150) }), 190).raisons.includes('trous'));
  assert.ok(qualiteCardio(flux({ hr: (i) => (i > 600 && i < 640 ? 200 : 150) }), 190).raisons.includes('max'));
});

test('allure irrégulière : pas de bloc', () => {
  const b = blocsReguliers(flux({ v: (i) => (Math.floor(i / 60) % 2 ? 4.5 : 2.5) }));
  assert.equal(b.length, 0);
});

test('« Jamais couru » dans l’onboarding : ni chrono saisi, ni chrono de la montre, ni niveau combiné ne fixent le plan', async () => {
  const { merge } = await import('../src/core/engine.ts');
  const base = { now, watch: { perfs: [{ m: 10000, s: 2400, t: now - 30 * DAY }] }, niveau: { vdot: 60, bas: 59, haut: 61, n: 2 } };
  const avant = merge({ ...base, declared: { cur: 'reg', refs: { '5k': { s: 1100, year: 2026, month: 10 } } } });
  assert.ok(avant.profile.vdot > 50);
  const apres = merge({ ...base, declared: { cur: 'jamais', refs: { '5k': { s: 1100, year: 2026, month: 10 } } } });
  assert.equal(apres.profile.vdot, undefined);
  assert.equal(apres.profile.status, 'jamais');
});

test('pause comptée seulement à partir du début des données (chrono ancien, séances récentes régulières)', () => {
  const t = now - 300 * DAY;
  const N = combiner([{ type: 'saisi', label: '', detail: '', date: t, brut: 50 }], { now, jours: tous(now - 60 * DAY, now - DAY) });
  assert.equal(N.sources[0].pause.f, 1);
});
