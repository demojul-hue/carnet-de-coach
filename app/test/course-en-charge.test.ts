// Course intermédiaire « en charge » (demande de judo, 8 déc. 2026) : courue comme une séance, sa semaine n'est pas allégée
// et garde son volume, course comprise.
import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-ignore
import { PROFILS, entree } from '../../scripts/revue-coach/profils.mjs';
import { buildPlan, check } from '../src/core/engine.ts';

const base = (PROFILS as any[]).find((x) => x.id === 'P11');
const plan = (o: any, sem = { sessions: 6, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], dur: 75 }) => {
  const p = { ...base, kmv: 80, goal: { type: 'course', dist: 'marathon', weeks: 16, long: 'di', piste: 'non', ...sem, others: o ? [o] : [] } };
  const inp = entree(p); inp.goal.others = p.goal.others; return { pl: buildPlan(inp) as any, inp };
};

test('semi en charge dans une préparation marathon : semaine pleine, volume gardé, course comptée', () => {
  const sans = plan(null).pl, { pl, inp } = plan({ m: 21097, w: 10, d: 6, prio: 'C', name: 'Semi' });
  const wk = pl.weeks[9], r = wk.days.find((s: any) => s.f === 'race');
  assert.ok(r && r.charge && /en charge/.test(r.t));
  assert.equal(wk.light, false); assert.ok(!wk.race);
  assert.ok(wk.vol >= sans.weeks[9].vol - 1, `${wk.vol} < ${sans.weeks[9].vol}`);
  assert.ok(wk.vol >= wk.days.filter((s: any) => s.f !== 'race').reduce((a: number, s: any) => a + s.km, 0) + 21); // la course compte
  // 2 jours faciles après un semi (même règle qu'avant) : 3 % de moins sur main, 6 % depuis les footings plus longs du 25 déc. 2026
  assert.ok(pl.weeks[10].vol >= sans.weeks[10].vol * 0.93 && !pl.weeks[10].light, `semaine d’après gardée : ${pl.weeks[10].vol} contre ${sans.weeks[10].vol}`);
  assert.ok(!wk.days.some((s: any) => s.f === 'l'), 'la course remplace la sortie longue');
  assert.ok(pl.notes.some((n: any) => n.k === 'charge'));
  assert.deepEqual(check(pl, inp), []);
  // la même course « de préparation » allège sa semaine
  const B = plan({ m: 21097, w: 10, d: 6, prio: 'B', name: 'Semi' }).pl;
  assert.equal(B.weeks[9].light, true); assert.ok(B.weeks[9].vol < wk.vol);
});

test('5 km en charge un jour de repos : échauffement et retour au calme, même nombre de séances', () => {
  const sem = { sessions: 5, days: ['lu', 'ma', 'je', 'sa', 'di'], dur: 70 };
  const sans = plan(null, sem).pl, { pl, inp } = plan({ m: 5000, w: 6, d: 2, prio: 'C' }, sem);
  const wk = pl.weeks[5], r = wk.days.find((s: any) => s.f === 'race');
  assert.equal(r.dist, 5); assert.ok(r.km > 5 && r.spec.seq.length === 3);
  assert.equal(wk.days.filter((s: any) => s.f !== 'r').length, 5);
  // −5 % au plus (avant : −2 km ; depuis la revue des 200 plans, la semaine sans course garde le volume actuel, 80 km, et les
  // footings ne s'allongent que d'un tiers autour de la course)
  // audit du 18 déc. 2026 (choix de judo) : le temps déclaré n'est plus dépassé (avant : footing de 74 min pour 70), d'où −7 % au plus
  assert.ok(wk.vol >= sans.weeks[5].vol * 0.93, `${wk.vol} vs ${sans.weeks[5].vol}`);
  assert.deepEqual(check(pl, inp), []);
});
