import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combiner, vdotOf, vdotAllure, tempsPour, type Source, type TypeSource } from '../src/core/niveaucombine.ts';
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

test('une source très éloignée des autres perd son poids, sans être retirée, et c’est dit', () => {
  const S: Source[] = [
    { type: 'course', label: '', detail: '', date: now - 10 * DAY, brut: 55, m: 10000 },
    { type: 'cs', label: '', detail: '', date: now - 3 * DAY, brut: 55.5 },
    { type: 'saisi', label: '', detail: '', date: now - 20 * DAY, brut: 54.8, m: 5000 },
    { type: 'cardio', label: '', detail: '', date: now - 2 * DAY, brut: 70 },
  ];
  const N = combiner(S, { now, jours: tous(now - 60 * DAY, now - DAY) });
  const c = N.sources.find((s) => s.type === 'cardio')!;
  assert.equal(c.statut, 'réduite'); assert.match(c.raison, /au-dessus/); assert.ok(c.part <= 4, String(c.part));
  assert.ok(Math.abs(N.vdot! - 55.2) < 0.5);
});

test('course il y a un mois puis plus rien : baisse de Daniels (−7,5 %)', () => {
  const t = now - 30 * DAY;
  const N = combiner([{ type: 'course', label: '', detail: '', date: t, brut: 64 }], { now, jours: [t - 2 * DAY, t] });
  assert.equal(N.sources[0].pause.jours, 30);
  assert.ok(Math.abs(N.vdot! - 64 * 0.925) < 0.2, String(N.vdot));
});

test('scénario de judo : course il y a 6 mois, rien, puis 6 × 1000 au même niveau : la séance pèse le plus, sans plancher', () => {
  const tC = now - 182 * DAY, tS = now - 2 * DAY, P = pacesOf(64);
  const runs: RunN[] = [
    { date: tC, km: 10, mov: tempsPour(64, 10000), name: '10 km de Ciney', asc: 0 },
    { date: tS, km: 12, mov: 3000, reps: { reps: Array.from({ length: 6 }, () => ({ d: 1000, t: P.I, v: 1000 / P.I })), recs: [120, 120, 120, 120, 120] } },
  ];
  const S = sourcesNiveau({ now, runs });
  const N = combiner(S.sources, { now, jours: runs.map((r) => r.date) });
  const course = N.sources.find((s) => s.type === 'course')!, fr = N.sources.find((s) => s.type === 'fractionne')!;
  assert.ok(course.vdot < 52, `course baissée : ${course.vdot}`);
  assert.ok(fr.part > 50, `la séance pèse le plus : ${fr.part} %`);
  assert.ok(N.vdot! > course.vdot + 3 && N.vdot! < 64, String(N.vdot));
});

test('audit C1 : le fractionné n’est plus un plancher (course 55 + 1 000 m à l’allure 3 km)', () => {
  const N = combiner([{ type: 'course', label: '', detail: '', date: now - 14 * DAY, brut: 55, m: 10000, s: 0.02 },
    { type: 'fractionne', label: '', detail: '', date: now - 7 * DAY, brut: 57.5, k: 'I' }], { now, jours: tous(now - 120 * DAY, now - DAY) });
  assert.ok(N.vdot! < 56, String(N.vdot)); assert.ok(N.plan!.vdot < 56.5, JSON.stringify(N.plan));
});

test('audit C2 : deux sources en désaccord, aucune retirée, fourchette large et confiance faible', () => {
  const N = combiner([{ type: 'course', label: '', detail: '', date: now - 7 * DAY, brut: 50, m: 10000 },
    { type: 'course', label: '', detail: '', date: now - 14 * DAY, brut: 54, m: 10000 }], { now, jours: tous(now - 120 * DAY, now - DAY) });
  assert.ok(N.sources.every((s) => s.statut !== 'écartée'));
  assert.ok(N.vdot! > 50.5 && N.vdot! < 53.5, String(N.vdot));
  assert.ok(N.haut! - N.bas! > 3, `${N.bas}–${N.haut}`); assert.equal(N.confiance!.niveau, 'faible');
});

test('audit C3 : une course de 5 mois, entraînement continu, pèse encore plus que la VO2max de la montre', () => {
  const N = combiner([{ type: 'course', label: '', detail: '', date: now - 150 * DAY, brut: 55, m: 10000 },
    { type: 'vo2Montre', label: '', detail: '', date: now, brut: 58 }], { now, jours: tous(now - 300 * DAY, now - DAY) });
  const c = N.sources.find((s) => s.type === 'course')!;
  assert.ok(c.part > 60, String(c.part)); assert.ok(N.vdot! < 56.5, String(N.vdot));
});

test('audit C3 : la même course après une vraie pause perd du poids et de la valeur', () => {
  const t = now - 150 * DAY, jours = [...tous(now - 300 * DAY, t), ...tous(now - 20 * DAY, now - DAY)];
  const S: Source[] = [{ type: 'course', label: '', detail: '', date: t, brut: 55, m: 10000 }, { type: 'vo2Montre', label: '', detail: '', date: now, brut: 58 }];
  const avec = combiner(S, { now, jours }), sans = combiner(S, { now, jours: tous(now - 300 * DAY, now - DAY) });
  assert.ok(avec.sources.find((s) => s.type === 'course')!.vdot < 50);
  assert.ok(avec.sources.find((s) => s.type === 'course')!.sigma > sans.sources.find((s) => s.type === 'course')!.sigma);
});

test('audit C4 : profil demi-fond, un niveau d’endurance plus bas pour le plan', () => {
  const N = combiner([{ type: 'course', label: '', detail: '', date: now - 21 * DAY, brut: 60, m: 1500 },
    { type: 'course', label: '', detail: '', date: now - 14 * DAY, brut: 55, m: 10000 }], { now, jours: tous(now - 120 * DAY, now - DAY) });
  assert.ok(N.plan!.vdotE != null && N.plan!.vdotE < N.plan!.vdot - 1, JSON.stringify(N.plan));
  assert.ok(N.vitesse!.vdot > N.endurance!.vdot + 1.5, `${N.vitesse!.vdot} / ${N.endurance!.vdot}`);
});

test('audit C6 : trois chronos du même jour ne comptent pas trois fois', () => {
  const ctx = { now, jours: tous(now - 400 * DAY, now - DAY) }, t = now - 56 * DAY;
  const course: Source = { type: 'course', label: '', detail: '', date: now - 14 * DAY, brut: 55, m: 10000 };
  const un = combiner([course, { type: 'saisi', label: '', detail: '', date: t, brut: 58, m: 5000 }], ctx);
  const trois = combiner([course, ...[0, 1, 2].map((): Source => ({ type: 'saisi', label: '', detail: '', date: t, brut: 58, m: 5000 }))], ctx);
  const indep = 55 + (58 - 55) * 3 * (1 / 1.67 ** 2) / (1 / 1.17 ** 2 + 3 / 1.67 ** 2); // ce que donnerait l'indépendance
  assert.ok(trois.vdot! - un.vdot! < (indep - un.vdot!) * 0.6, `${un.vdot} → ${trois.vdot} (indépendance : ${indep.toFixed(1)})`);
});

test('parts : positives, 100 % au total, sur 300 jeux de sources tirés au sort', () => {
  let seed = 7; const r = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const types: TypeSource[] = ['course', 'saisi', 'test', 'cs', 'fractionne', 'seuilMontre', 'vo2Montre', 'cardio'];
  for (let k = 0; k < 300; k++) {
    const n = 1 + Math.floor(r() * 8), S: Source[] = [];
    for (let i = 0; i < n; i++) { const type = types[Math.floor(r() * types.length)];
      S.push({ type, label: '', detail: '', date: now - Math.floor(r() * 300) * DAY, brut: 40 + r() * 25, m: type === 'course' || type === 'saisi' ? [1500, 5000, 10000, 21097.5][Math.floor(r() * 4)] : undefined, k: type === 'test' || type === 'fractionne' ? (r() < 0.5 ? 'I' : 'T') : undefined, groupe: r() < 0.3 ? 'g' : undefined }); }
    const N = combiner(S, { now, jours: tous(now - 400 * DAY, now - DAY, 1 + Math.floor(r() * 5)) });
    const tot = N.sources.reduce((a, s) => a + s.part, 0);
    assert.ok(N.sources.every((s) => s.part >= 0) && tot >= 97 && tot <= 103, `jeu ${k} : total ${tot}`);
    assert.ok(N.vdot! >= Math.min(...S.map((s) => s.brut)) * 0.79 && N.vdot! <= Math.max(...S.map((s) => s.brut)) * 1.1, `jeu ${k} : ${N.vdot}`);
  }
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
  const run = (j: number): RunN => ({ date: now - j * DAY, km: 10, mov: 3000, hrQ: { ok: true, r: [] }, capteur: 'ceinture', blocs: [{ v, hr }, { v, hr }, { v, hr }] });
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

test('audit C8 : des footings nommés « Course » ne passent pas pour des courses ; une course marquée, si', () => {
  const runs: RunN[] = [];
  for (let d = 2; d < 90; d += 2) runs.push({ date: now - d * DAY, km: 10, mov: tempsPour(45, 10000), name: 'Course' });
  runs.push({ date: now - 20 * DAY, km: 10, mov: tempsPour(55, 10000), name: 'Course', race: true, asc: 0 });
  const S = sourcesNiveau({ now, runs });
  const c = S.sources.filter((s) => s.type === 'course');
  assert.equal(c.length, 1); assert.ok(Math.abs(c[0].brut - 55) < 0.2, String(c[0].brut));
});

// backtest sur les données réelles de judo (19 déc. 2026) : défauts trouvés et corrigés
test('données réelles : dénivelé lu dans asc, séance de piste jamais prise pour une course', () => {
  const runs: RunN[] = [];
  for (let d = 2; d < 90; d += 2) runs.push({ date: now - d * DAY, km: 10, mov: tempsPour(45, 10000) });
  // course vallonnée : D+ seulement dans asc (elev = 0 chez COROS)
  runs.push({ date: now - 10 * DAY, km: 15, mov: tempsPour(55, 15000), name: 'Course', asc: 600, elev: 0 });
  // séance de piste au cardio de course : 6 répétitions avec récupérations
  const reps = Array.from({ length: 6 }, () => ({ d: 1000, t: 200, v: 5, hr: 175 }));
  runs.push({ date: now - 12 * DAY, km: 8, mov: tempsPour(60, 8000), hrAvg: 175, reps: { reps, recs: [90, 90, 90, 90, 90] } });
  const S = sourcesNiveau({ now, runs, hrMax: 190 });
  assert.equal(S.sources.filter((s) => s.type === 'course').length, 0);
});

test('données réelles : des « répétitions » au cardio de footing ne sont pas du fractionné', () => {
  const runs: RunN[] = [];
  for (let d = 2; d < 90; d += 2) runs.push({ date: now - d * DAY, km: 10, mov: tempsPour(50, 10000) });
  const lentes = Array.from({ length: 7 }, () => ({ d: 1800, t: 550, v: 1800 / 550, hr: 140 }));
  runs.push({ date: now - 3 * DAY, km: 14, mov: 4300, reps: { reps: lentes, recs: [26, 26, 26, 26, 26, 26] } });
  const vives = Array.from({ length: 6 }, () => ({ d: 1000, t: 200, v: 5, hr: 182 }));
  runs.push({ date: now - 5 * DAY, km: 10, mov: 2700, reps: { reps: vives, recs: [150, 150, 150, 150, 150] } });
  const fr = sourcesNiveau({ now, runs, hrMax: 190 }).sources.filter((s) => s.type === 'fractionne');
  assert.equal(fr.length, 1); assert.equal(fr[0].date, now - 5 * DAY);
});

test('données réelles : le profil par distance ne pousse pas le niveau au-delà de toutes les sources', () => {
  const S: Source[] = [
    { type: 'saisi', label: 'Chrono saisi', detail: '', date: now - 40 * DAY, brut: 63.4, m: 10000 },
    { type: 'saisi', label: 'Chrono saisi', detail: '', date: now - 60 * DAY, brut: 21.6, m: 800 },
    { type: 'course', label: 'Course', detail: '', date: now - 20 * DAY, brut: 55, m: 5700, s: 0.035 },
    { type: 'course', label: 'Course', detail: '', date: now - 45 * DAY, brut: 61.3, m: 7000, s: 0.035 },
  ];
  const N = combiner(S, { now });
  const e = N.endurance || N; assert.ok(e.vdot! <= 63.4, JSON.stringify([N.endurance, N.vitesse]));
  // le 800 m saisi à 21,6 est une faute de frappe : affiché, écarté avec sa raison
  const s8 = N.sources.find((x) => x.m === 800)!; assert.equal(s8.statut, 'écartée'); assert.match(s8.raison, /faute de frappe/);
});

test('dénivelé : une course vallonnée est ramenée au plat (Daniels, 0,34 s par mètre de D+)', () => {
  const runs: RunN[] = [];
  for (let d = 2; d < 90; d += 2) runs.push({ date: now - d * DAY, km: 10, mov: tempsPour(45, 10000) });
  const t = tempsPour(60, 20000);
  runs.push({ date: now - 10 * DAY, km: 20, mov: t, name: 'Course', race: true, asc: 200 });
  const c = sourcesNiveau({ now, runs }).sources.find((s) => s.type === 'course')!;
  assert.ok(Math.abs(c.brut - vdotOf(20000, t - 200 * (13.5 - 8) / 16.09)) < 0.01 && c.brut > 60.5, String(c.brut));
});

test('pause : la baisse s’efface après autant de jours de reprise que de jours d’arrêt', () => {
  const S: Source[] = [{ type: 'course', label: 'Course', detail: '', date: now - 80 * DAY, brut: 60, m: 10000, s: 0.02 }];
  const jours = (repriseJ: number) => [...tous(now - 90 * DAY, now - 78 * DAY), ...tous(now - repriseJ * DAY, now)];
  const sans = combiner(S, { now, jours: [...tous(now - 90 * DAY, now - 78 * DAY), now - DAY] }).sources[0].pause.f; // arrêt jusqu'à hier
  const moitie = combiner(S, { now, jours: jours(25) }).sources[0].pause.f; // ≈ 50 j d'arrêt puis 25 j de reprise
  const fini = combiner(S, { now, jours: jours(40) }).sources[0].pause.f; // 36 j d'arrêt puis 40 j de reprise
  assert.ok(sans < moitie && moitie < 1 && fini === 1, JSON.stringify([sans, moitie, fini]));
});

test('calage : la vitesse critique est corrigée de son écart médian à tes courses passées', () => {
  const runs: RunN[] = [];
  // footings toutes les 2 j avec meilleurs efforts « tranquilles » (vitesse critique ≈ 50) ; courses à 60 tous les 2 mois
  for (let d = 1; d < 500; d += 2) runs.push({ date: now - d * DAY, km: 10, mov: tempsPour(45, 10000), mms: { 180: 4.6, 300: 4.4, 600: 4.2, 1200: 4.05 } });
  for (let d = 30; d < 500; d += 60) runs.push({ date: now - d * DAY, km: 10, mov: tempsPour(60, 10000), race: true, asc: 0 });
  const cs = sourcesNiveau({ now, runs }).sources.find((s) => s.type === 'cs')!;
  assert.ok(/calée sur \d+ courses/.test(cs.detail) && cs.brut > 59 && cs.brut < 61, cs.detail + ' ' + cs.brut);
});

test('version 3 : une période sans sortie ni rien de la montre n’est pas une pause (couru sans montre ?)', () => {
  const S: Source[] = [{ type: 'course', label: 'Course', detail: '', date: now - 70 * DAY, brut: 60, m: 10000, s: 0.02 }];
  const jours = [...tous(now - 90 * DAY, now - 70 * DAY), now - DAY]; // 69 jours sans sortie jusqu'à hier
  const arret = combiner(S, { now, jours, preuve: () => true }).sources[0];
  const inconnu = combiner(S, { now, jours, preuve: () => false }).sources[0];
  assert.ok(arret.pause.f < 0.9 && inconnu.pause.f === 1 && inconnu.pause.inconnue && inconnu.sigma > arret.sigmaMesure, JSON.stringify([arret.pause, inconnu.pause, inconnu.sigma]));
});

test('chrono saisi : écarté s’il double une course retenue, gardé si la sortie mesurée est trop ancienne pour compter', () => {
  const tSemi = now - 56 * DAY, tMara = now - 378 * DAY;
  const runs: RunN[] = [
    { date: tSemi, km: 21.3, mov: 4476, name: 'Semi de Liège', race: true, asc: 0 },
    { date: tMara, km: 42.5, mov: 9556, name: 'Marathon', race: true, asc: 0 },
  ];
  const refs = [{ m: 21097.5, s: 4470, t: tSemi - 5 * DAY }, { m: 42195, s: 9539, t: tMara - 5 * DAY }];
  const S = sourcesNiveau({ now, runs, refs }).sources;
  assert.equal(S.filter((s) => s.type === 'course').length, 1, 'semi mesuré retenu');
  const saisis = S.filter((s) => s.type === 'saisi');
  assert.deepEqual(saisis.map((s) => s.m), [42195], 'seul le marathon saisi compte (le semi double la course mesurée)');
});

test('course sans dénivelé reçu : montrée écartée, la course suivante avec dénivelé prend sa place', () => {
  const runs: RunN[] = [
    { date: now - 20 * DAY, km: 21.1, mov: tempsPour(64, 21097.5), name: 'Semi', race: true, asc: 0 },
    { date: now - 40 * DAY, km: 23, mov: tempsPour(57, 23000), name: 'Course', race: true },
    { date: now - 60 * DAY, km: 10, mov: tempsPour(64, 10000), name: '10 km', race: true, asc: 0 },
    { date: now - 90 * DAY, km: 5, mov: tempsPour(64, 5000), name: '5 km', race: true, asc: 0 },
  ];
  const S = sourcesNiveau({ now, runs }).sources;
  assert.equal(S.filter((s) => s.type === 'course' && !s.ecartee).length, 3);
  assert.match(S.find((s) => s.m === 23000)!.ecartee!, /dénivelé non reçu/);
  const N = combiner(S, { now, jours: runs.map((r) => r.date) });
  const j = N.sources.find((s) => s.m === 23000)!;
  assert.equal(j.statut, 'écartée'); assert.equal(j.part, 0);
  const sans = combiner(S.filter((s) => s.m !== 23000), { now, jours: runs.map((r) => r.date) });
  assert.equal(N.vdot, sans.vdot);
});

test('cardio pas encore calé sur des courses : ne compte pas quand des courses donnent le niveau', () => {
  const v = 1000 / 240, hr = 150;
  const run = (j: number): RunN => ({ date: now - j * DAY, km: 10, mov: 3000, hrQ: { ok: true, r: [] }, capteur: 'ceinture', blocs: [{ v, hr }, { v, hr }, { v, hr }] });
  const avec = sourcesNiveau({ now, runs: [run(1), run(3), run(5), run(7), { date: now - 30 * DAY, km: 10, mov: tempsPour(60, 10000), race: true, asc: 10 }], hrMax: 190, hrRest: 50 });
  assert.ok(!avec.sources.some((s) => s.type === 'cardio'));
  assert.match(avec.absentes.find((a) => a.type === 'cardio')!.raison, /pas encore calé/);
  const seul = sourcesNiveau({ now, runs: [run(1), run(3), run(5), run(7)], hrMax: 190, hrRest: 50 });
  assert.ok(seul.sources.some((s) => s.type === 'cardio'), 'sans course, le cardio reste la seule estimation');
});

test('course seulement devinée au cardio, 3 points sous la meilleure course de l’année : écartée (cross, trail ?)', () => {
  const hrMax = 190;
  const runs: RunN[] = [
    { date: now - 20 * DAY, km: 21.1, mov: tempsPour(64, 21097.5), name: 'Semi de Liège', asc: 0 },
    { date: now - 200 * DAY, km: 8.2, mov: tempsPour(55, 8200), name: 'Outdoor Run', race: false, hrAvg: 182, asc: 30 },
  ];
  const S = sourcesNiveau({ now, runs, hrMax }).sources.filter((s) => s.type === 'course');
  const cross = S.find((s) => s.m === 8200);
  assert.match(cross!.ecartee!, /cross, trail/);
  assert.equal(S.filter((s) => !s.ecartee).length, 1);
});

test('cardio : seulement les sorties mesurées avec une ceinture cardio', () => {
  const v = 1000 / 240, hr = 150;
  const run = (j: number, capteur: 'ceinture' | 'poignet' | null): RunN => ({ date: now - j * DAY, km: 10, mov: 3000, hrQ: { ok: true, r: [] }, capteur, blocs: [{ v, hr }, { v, hr }, { v, hr }] });
  const poignet = sourcesNiveau({ now, runs: [run(1, 'poignet'), run(3, null), run(5, 'poignet'), run(7, null)], hrMax: 190, hrRest: 50 });
  assert.ok(!poignet.sources.some((s) => s.type === 'cardio'));
  assert.match(poignet.absentes.find((a) => a.type === 'cardio')!.raison, /ceinture cardio/);
  assert.equal(poignet.cardio.ecartees.ceinture, 4);
  const ceinture = sourcesNiveau({ now, runs: [run(1, 'ceinture'), run(3, 'ceinture'), run(5, 'ceinture'), run(7, 'ceinture')], hrMax: 190, hrRest: 50 });
  assert.ok(ceinture.sources.some((s) => s.type === 'cardio'));
});
