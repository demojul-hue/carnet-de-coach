import test from 'node:test';
import assert from 'node:assert/strict';
import type { PlanLike } from '../src/core/reprise.ts';
import { adaptMulti } from '../src/core/adaptMulti.ts';

const DAY = 86400e3; const T = Date.UTC(2026, 10, 2);
const part = (sport: string, min: number, hard = false) => ({ sport, title: sport, det: `${min} min ${hard ? 'au seuil' : 'en endurance'}`, min, km: 0, z: hard ? 'Z4' : 'Z2', hard });
const E = (sport: string, min: number) => ({ k: 'E' as const, sport, title: `Endurance ${sport}`, det: `${min} min en endurance`, km: 0, min, z: 'Z2', parts: [part(sport, min)] });
const Q = (sport: string, min: number) => ({ k: 'Q' as const, sport, title: `Seuil ${sport}`, det: `${min} min au seuil`, km: 0, min, z: 'Z4', parts: [part(sport, min, true)] });
const X = { k: 'X' as const, title: 'Repos', det: '', km: 0, z: '', min: 0, parts: [] };
const wk = (t: number) => ({ t, days: [E('swim', 45), Q('bike', 60), E('run', 40), X, E('bike', 60), Q('run', 50), E('bike', 120)] });
const plan = (): PlanLike => ({ multi: true, W: [wk(T - 7 * DAY), wk(T), wk(T + 7 * DAY)] });
// tout fait comme prévu jusqu'à la veille
const fidele = (jusque: number) => plan().W.flatMap((w) => w.days.map((d, i) => ({ t: w.t + i * DAY, d }))).filter((x) => x.t < jusque && (x.d.min || 0) > 0)
  .map((x) => ({ date: x.t + 3600e3, sport: (x.d.sport || 'run') as 'run', min: x.d.min as number }));

test('Multisport dynamique : séance dure manquée déplacée, avec raison', () => {
  // tout fait la semaine dernière, sauf le seuil course du samedi
  const acts = [0, 1, 2, 4, 6].map((i) => ({ date: T - 7 * DAY + i * DAY + 3600e3, sport: (['swim', 'bike', 'run', '', 'bike', '', 'bike'] as const)[i] as 'swim', min: 60 }));
  const P = plan(); P.W[1].days[5] = E('run', 40);
  const r = adaptMulti(P, { today: T, acts, readiness: {} });
  const moved = r.plan.W[1].days.find((d) => d.adj?.some((a) => a.rule === 'manquée'));
  assert.ok(moved, 'déplacée'); assert.equal(moved!.title, 'Seuil run'); assert.equal(r.plan.W[1].days[4].title, 'Seuil run');
  const sans = adaptMulti(plan(), { today: T, acts, readiness: {} });
  assert.match(sans.log.find((l) => l.rule === 'manquée')!.reason, /abandonnée/);
});

test('Multisport dynamique : VFC basse → séance dure facile ; fatigue → −20 %', () => {
  const acts = fidele(T);
  const r = adaptMulti(plan(), { today: T, acts, readiness: { hrv: 'low' } });
  assert.equal(r.plan.W[1].days[1].k, 'E'); assert.match(r.plan.W[1].days[1].title, /^Facile/);
  const f = adaptMulti(plan(), { today: T, acts, readiness: { tsb: -30 } });
  assert.equal(f.plan.W[1].days[0].min, 35); assert.equal(f.log.filter((l) => l.rule === 'fatigue').length, 3);
});

test('Multisport dynamique : régularité sous 70 % → −10 % sur les séances faciles', () => {
  const r = adaptMulti(plan(), { today: T, acts: [{ date: T - 2 * DAY, sport: 'run', min: 40 }], readiness: {} });
  assert.equal(r.plan.W[1].days[6].min, 110); assert.ok(r.log.some((l) => l.rule === 'régularité'));
});

test('Multisport dynamique : 40 min de plus à vélo → séances faciles suivantes raccourcies', () => {
  const T2 = T + 2 * DAY; // mercredi
  const acts = fidele(T2).map((a) => (a.date === T + DAY + 3600e3 ? { ...a, min: 100 } : a));
  const r = adaptMulti(plan(), { today: T2, acts, readiness: {} });
  const a = r.log.filter((l) => l.rule === 'surplus');
  assert.ok(a.length >= 1); assert.match(a[0].reason, /100 min au lieu de 60/);
  assert.equal(r.plan.W[1].days[2].min, 30, 'course facile 40 → 30 min (plancher 70 %)');
});
