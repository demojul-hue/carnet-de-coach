import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptPlan, readinessFrom, scalePaces, dropRep, repSpec, type Plan, type PlanDay, type RunLite } from '../src/core/adapt.ts';

const DAY = 86400e3;
const MON = Date.UTC(2026, 9, 19); // lundi 19 octobre 2026
const E = (km: number): PlanDay => ({ k: 'E', title: 'Footing', det: `${km} km, allure 5:40–6:20/km`, km, z: 'Z1–Z2' });
const X = (): PlanDay => ({ k: 'X', title: 'Repos', det: '', km: 0, z: '' });
const Q = (): PlanDay => ({ k: 'Q', title: 'Seuil', det: '3 km d’éch./retour au calme, 3 × 10 min à 4:30/km, récup. 1 min trot', km: 10, z: 'Z3' });
const L = (km = 18): PlanDay => ({ k: 'L', title: 'Sortie longue', det: `${km} km en endurance`, km, z: 'Z2' });
const week = (i: number) => ({ t: MON + i * 7 * DAY, phase: 'développement', pc: { E: [340, 380] as [number, number], T: 270, I: 240, R: 225 },
  days: [X(), Q(), E(8), E(8), X(), E(6), L()] });
const plan = (): Plan => ({ W: [week(0), week(1), week(2)] });
const day = (p: Plan, t: number) => { const w = p.W.find((w) => t >= w.t && t < w.t + 7 * DAY)!; return w.days[Math.round((t - w.t) / DAY)]; };
const run = (t: number, km: number, extra: Partial<RunLite> = {}): RunLite => ({ date: t + 7 * 3600e3, km, mov: km * 330, ...extra });
const ok = { hrv: 'ok' as const, rhrDelta: 0, tsb: -5, acwr: 1.0 };
const allDone = (upTo: number) => { const r: RunLite[] = []; for (let t = MON - 14 * DAY; t < upTo; t += DAY) { const d = t >= MON ? day(plan(), t) : E(8); if (d && d.km) r.push(run(t, d.km)); } return r; };

test('Outils : allures, répétitions, lecture de la séance', () => {
  assert.equal(scalePaces('4 × 7 min à 4:32/km, puis 5:00/km', 0.99), '4 × 7 min à 4:29/km, puis 4:57/km');
  assert.equal(dropRep('3 × 10 min'), '2 × 10 min'); assert.equal(dropRep('2 × 10 min'), '2 × 10 min');
  assert.deepEqual(repSpec(Q()), { sec: 600, pace: 270 });
  assert.deepEqual(repSpec({ ...Q(), det: '5 × 1000 m à 4:00/km' }), { sec: 240, pace: 240 });
});

test('Plan dynamique : rien à changer quand tout va bien, et le plan statique n’est jamais modifié', () => {
  const p = plan(); const before = JSON.stringify(p);
  const r = adaptPlan(p, { today: MON + 3 * DAY, runs: allDone(MON + 3 * DAY), readiness: ok });
  assert.deepEqual(r.log, []); assert.equal(JSON.stringify(p), before);
});

test('Plan dynamique : séance de seuil manquée mardi → déplacée jeudi, 48 h avant la sortie longue', () => {
  const runs = allDone(MON + 3 * DAY).filter((x) => x.date < MON + DAY || x.date > MON + 2 * DAY); // mardi non fait
  const r = adaptPlan(plan(), { today: MON + 3 * DAY, runs, readiness: ok });
  const thu = day(r.plan, MON + 3 * DAY);
  assert.equal(thu.title, 'Seuil'); assert.equal(thu.adj![0].rule, 'manquée'); assert.match(thu.adj![0].reason, /La séance Seuil du 20 oct\. n’a pas été faite/);
  assert.deepEqual(thu.adj![0].parts.slice(0, 2), ['La séance', { b: 'Seuil' }], 'nom de séance isolé pour la traduction');
  assert.equal(thu.adj![0].from!.title, 'Footing');
});

test('Plan dynamique : séance trop facile → allures 1 % plus rapides la semaine suivante', () => {
  const runs = allDone(MON + 3 * DAY).map((x) => (x.date >= MON + DAY && x.date < MON + 2 * DAY ? { ...x, mms: { '600': 1000 / 258 } } : x)); // 4:18/km tenus
  const r = adaptPlan(plan(), { today: MON + 3 * DAY, runs, readiness: ok });
  const next = day(r.plan, MON + 8 * DAY);
  assert.equal(next.adj![0].rule, 'trop facile'); assert.match(next.det, /3 × 10 min à 4:27\/km/);
  assert.match(next.adj![0].reason, /4:18\/km tenus contre 4:30\/km/);
});

test('Plan dynamique : séance trop dure → une répétition de moins, allures 1,5 % plus lentes', () => {
  const runs = allDone(MON + 3 * DAY).map((x) => (x.date >= MON + DAY && x.date < MON + 2 * DAY ? { ...x, mms: { '600': 1000 / 282 } } : x)); // 4:42/km
  const next = day(adaptPlan(plan(), { today: MON + 3 * DAY, runs, readiness: ok }).plan, MON + 8 * DAY);
  assert.equal(next.adj![0].rule, 'trop dure'); assert.match(next.det, /2 × 10 min à 4:34\/km/);
  const rpe = runs.map((x) => (x.date >= MON + DAY && x.date < MON + 2 * DAY ? { ...x, mms: { '600': 1000 / 270 }, rpe: 10 } : x));
  assert.equal(day(adaptPlan(plan(), { today: MON + 3 * DAY, runs: rpe, readiness: ok }).plan, MON + 8 * DAY).adj![0].rule, 'trop dure', 'effort noté 10/10');
});

test('Plan dynamique : VFC basse → la séance de demain devient un footing, reportée de 2 jours', () => {
  const today = MON + 7 * DAY; // lundi ; seuil prévu mardi
  const r = adaptPlan(plan(), { today, runs: allDone(today), readiness: { ...ok, hrv: 'low' } });
  const tue = day(r.plan, today + DAY), thu = day(r.plan, today + 3 * DAY);
  assert.equal(tue.k, 'E'); assert.equal(tue.adj![0].rule, 'récupération'); assert.match(tue.adj![0].reason, /VFC sous ta zone normale/);
  assert.equal(thu.title, 'Seuil'); assert.ok(r.log.some((l) => l.src.includes('plews2013')));
  const rhr = adaptPlan(plan(), { today, runs: allDone(today), readiness: { ...ok, rhrDelta: 6 } });
  assert.match(day(rhr.plan, today + DAY).adj![0].reason, /FC de repos 6 bpm/);
});

test('Plan dynamique : fatigue élevée → −20 % sur 3 jours ; volume trop bas → −10 % sur 7 jours', () => {
  const today = MON + 7 * DAY;
  const f = adaptPlan(plan(), { today, runs: allDone(today), readiness: { ...ok, tsb: -31 } });
  assert.equal(day(f.plan, today + 2 * DAY).km, 6.4); assert.match(day(f.plan, today + 2 * DAY).det, /^6,4 km/);
  assert.equal(day(f.plan, today + 3 * DAY).km, 8, 'au-delà de 3 jours : inchangé');
  const few = allDone(today).filter((_, i) => i % 3 === 0);
  const g = adaptPlan(plan(), { today, runs: few, readiness: ok });
  assert.equal(day(g.plan, today + 6 * DAY).km, 16.2); assert.equal(day(g.plan, today + 6 * DAY).adj![0].rule, 'régularité');
});

test('Indicateurs : fraîcheur et rapport charge aiguë / chronique', () => {
  const pmc = Array.from({ length: 35 }, (_, i) => ({ t: i, tsb: -i, load: i >= 28 ? 100 : 50 }));
  const r = readinessFrom(pmc, { hrv: { state: 'low' }, rhr: { now: 50, base: 46 } });
  assert.equal(r.hrv, 'low'); assert.equal(r.rhrDelta, 4); assert.equal(r.tsb, -34); assert.equal(+r.acwr!.toFixed(2), 1.6);
});

test('Plan dynamique : 3 km de plus sur un footing → retirés des footings suivants', () => {
  const today = MON + 3 * DAY; // jeudi
  const runs = allDone(today).map((r) => (new Date(r.date).getUTCDay() === 3 ? { ...r, km: 11 } : r)); // mercredi : 11 km au lieu de 8
  const g = adaptPlan(plan(), { today, runs, readiness: ok });
  assert.equal(day(g.plan, today).km, 5.6, 'jeudi 8 km → 5,6 km (70 % au plus bas)');
  assert.equal(day(g.plan, today + 2 * DAY).km, 5.4, 'samedi : le reste du surplus (0,6 km)');
  const a = day(g.plan, today).adj!.find((x) => x.rule === 'surplus')!;
  assert.match(a.reason, /11 km au lieu de 8/); assert.match(a.reason, /raccourci de 2,4 km/);
});

test('Plan dynamique : une répétition de plus sur la séance de qualité, une sortie un jour de repos', () => {
  const today = MON + 3 * DAY;
  const runs = allDone(today).map((r) => (new Date(r.date).getUTCDay() === 2 ? { ...r, km: 11.2 } : r)); // mardi : 11,2 km au lieu de 10
  runs.push(run(MON, 4)); // lundi (repos) : 4 km
  const g = adaptPlan(plan(), { today, runs, readiness: ok });
  const a = g.log.filter((l) => l.rule === 'surplus');
  assert.ok(a.length >= 1); assert.match(a[0].reason, /une répétition/); assert.match(a[0].reason, /jour de repos/);
  assert.match(a[0].reason, /5,2 km de plus/);
  // un petit écart (1 km sur un footing) ne change rien
  const p2 = adaptPlan(plan(), { today, runs: allDone(today).map((r) => (new Date(r.date).getUTCDay() === 3 ? { ...r, km: 9 } : r)), readiness: ok });
  assert.equal(p2.log.filter((l) => l.rule === 'surplus').length, 0);
});
