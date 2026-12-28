import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, check } from '../src/core/engine.ts';
import { PROFILS } from './profils200.ts';
import { blocs, erreurPeriode, joursAbsence, reprise } from '../src/core/absences.ts';

const S7 = [0, 1, 2, 3, 4, 5, 6], sem = (w: number, ds = S7) => ds.map((d) => ({ w, d }));
const avec = (inp: any, off: any) => ({ ...inp, goal: { ...inp.goal, off } });
const court = (s: any) => ['q', 'v'].includes(s.f);
// un coureur qui prépare un marathon en 15 semaines ou plus, 5 séances, sans avis médical
const M = PROFILS.find((p: any) => p.input.goal.dist === 'mara' && p.input.goal.type === 'course' && p.input.goal.sessions >= 5 && buildPlan(p.input).statut === 'realisable' && buildPlan(p.input).weeks.length >= 14)!.input;

test('Jours sans course : dates → semaines et jours du plan, passé et doublons écartés', () => {
  assert.deepEqual(joursAbsence([{ de: '2027-01-08', a: '2027-01-12' }, { de: '2027-01-12', a: '2027-01-12' }], '2027-01-04'), [{ w: 1, d: 4 }, { w: 1, d: 5 }, { w: 1, d: 6 }, { w: 2, d: 0 }, { w: 2, d: 1 }]);
  assert.deepEqual(joursAbsence([{ de: '2027-01-01', a: '2027-01-04' }], '2027-01-04'), [{ w: 1, d: 0 }]);
  assert.deepEqual(joursAbsence([{ de: '', a: '' }, { de: '2027-02-10', a: '2027-02-01' }], '2027-01-04'), []);
  assert.deepEqual(joursAbsence([{ de: '2027-03-27', a: '2027-03-29' }], '2027-03-22'), [{ w: 1, d: 5 }, { w: 1, d: 6 }, { w: 2, d: 0 }]); // passage à l'heure d'été
});

test('Jours sans course : une période qui ne va pas est expliquée', () => {
  const e = (de: string, a: string, c?: string) => erreurPeriode({ de, a }, '2026-12-28', c);
  assert.equal(e('2027-02-13', '2027-02-20', '2027-04-11'), null); assert.equal(e('2027-02-13', ''), null);
  assert.match(e('', '')!, /premier jour/); assert.match(e('2027-02-20', '2027-02-13')!, /avant le premier/); assert.match(e('2026-12-01', '2026-12-05')!, /passés/);
  assert.match(e('2027-04-10', '2027-04-12', '2027-04-11')!, /Ta course tombe/); assert.match(e('2027-05-01', '2027-05-02', '2027-04-11')!, /après ta course/); assert.match(e('2027-01-01', '2027-06-01')!, /3 mois/);
});

test('Jours sans course : reprise seulement après 6 jours de suite, aussi longue que l’arrêt, 4 semaines au plus', () => {
  assert.equal(reprise(blocs([0, 1, 2, 3, 4])).size, 0);
  assert.deepEqual([...reprise(blocs(S7)).values()], [0.6, 0.6, 0.6, 0.6, 0.8, 0.8, 0.8]);
  assert.equal(reprise(blocs(Array.from({ length: 40 }, (_, i) => i))).size, 28);
});

test('Jours sans course : une semaine au ski devient la semaine légère, puis reprise facile, puis le volume d’avant', () => {
  const B = buildPlan(M), P = buildPlan(avec(M, sem(7))), w = (k: number) => P.weeks[k - 1];
  assert.equal(P.weeks.length, B.weeks.length); assert.equal(w(7).vol, 0); assert.ok(w(7).light && w(7).days.every((s: any) => s.off));
  assert.ok(w(8).light && w(8).vol < w(6).vol * 0.8 && w(8).vol > w(6).vol * 0.4, String(w(8).vol)); assert.ok(!w(8).days.some(court), 'reprise sans intensité');
  assert.ok(!w(6).light, 'pas de semaine légère juste avant'); assert.ok(!w(9).light && w(9).vol >= w(6).vol * 0.9 && w(9).vol <= w(6).vol * 1.12);
  assert.ok(P.notes.some((n: any) => n.k === 'absence' && /semaine 7 devient une semaine légère/.test(n.t)));
  assert.deepEqual(P.weeks.slice(0, 3).map((x: any) => x.vol), B.weeks.slice(0, 3).map((x: any) => x.vol), 'le début du plan ne change pas');
});

test('Jours sans course : un seul jour déplace la séance ou l’enlève, et ne casse pas la semaine', () => {
  const B = buildPlan(M), wk = B.weeks[4], i = wk.days.findIndex((s: any) => s.f === 'e'), P = buildPlan(avec(M, [{ w: 5, d: i }])).weeks[4];
  assert.equal(P.days[i].f, 'r'); assert.ok(P.days[i].off); assert.ok(!P.light && P.days.some((s: any) => s.f === 'l') && P.days.filter(court).length === wk.days.filter(court).length);
});

test('Jours sans course : le jour de la course gagne toujours', () => {
  const n = buildPlan(M).weeks.length, P = buildPlan(avec(M, sem(n)));
  assert.equal(P.weeks[n - 1].days.filter((s: any) => s.f === 'race').length, 1); assert.ok(P.weeks[n - 1].days.every((s: any) => ['r', 'race'].includes(s.f)));
  assert.ok(P.notes.some((x: any) => /juste avant ta course/.test(x.t)));
});

test('Jours sans course : sans date indiquée, le plan ne change pas d’un kilomètre', () => {
  for (const p of PROFILS.filter((_: any, i: number) => i % 10 === 0)) { const j = (x: any) => JSON.stringify(x.weeks.map((w: any) => [w.vol, w.light, w.days.map((s: any) => [s.t, s.km])])); assert.equal(j(buildPlan(avec(p.input, []))), j(buildPlan(p.input))); }
});

test('Jours sans course : 200 profils, à quatre moments du plan, respectent toutes les règles', () => {
  const motifs: ((w: number) => any[])[] = [(w) => sem(w), (w) => sem(w, [4, 5, 6]), (w) => sem(w, [6]), (w) => [...sem(w, [2, 3, 4, 5, 6]), ...sem(w + 1, [0, 1, 2])], (w) => [...sem(w), ...sem(w + 1)], (w) => sem(w, [0, 1, 2, 3, 4]), (w) => S7.slice(0, 5).flatMap((k) => sem(w + k))];
  const bad: any[] = [];
  PROFILS.forEach((p: any, i: number) => {
    const W = buildPlan(p.input).weeks.length;
    [0, 0.3, 0.6, 0.9].forEach((fr, k) => { const inp = avec(p.input, motifs[(i + k) % motifs.length](Math.max(1, Math.round(1 + fr * (W - 1))))), pl = buildPlan(inp); if (pl.weeks.length !== W) bad.push([p.id, 'durée']); check(pl, inp).forEach((x) => bad.push([p.id, k, x.rule, x.w, x.msg])); });
  });
  assert.deepEqual(bad, []);
});

test('Jours où l’on court un peu : 3 sorties au plus par semaine, footings de 20 à 40 min, longue raccourcie, sans séance dure ni reprise', () => {
  const B = buildPlan(M), P = buildPlan(avec(M, sem(7).map((x) => ({ ...x, peu: true })))), w = (k: number) => P.weeks[k - 1];
  const runs = w(7).days.filter((s: any) => s.f !== 'r');
  assert.ok(runs.length >= 2 && runs.length <= 3, String(runs.length)); assert.ok(!runs.some(court), 'pas de séance dure');
  assert.ok(runs.filter((s: any) => s.f === 'e').every((s: any) => s.sec >= 19 * 60 && s.sec <= 41 * 60), runs.map((s: any) => s.sec).join());
  const L = runs.find((s: any) => s.f === 'l'), L0 = B.weeks[6].days.find((s: any) => s.f === 'l');
  assert.ok(L && L0 && L.km < L0.km && L.sec <= 91 * 60 && /raccourcie/.test(L.t), 'longue raccourcie');
  assert.ok(w(7).light && w(7).peu && !w(7).off); assert.ok(!w(8).reprise, 'pas de reprise : on a couru');
  assert.ok(P.notes.some((n: any) => n.k === 'absence' && /cours un peu/.test(n.t)));
  assert.deepEqual(check(P, avec(M, sem(7).map((x) => ({ ...x, peu: true })))).filter((x: any) => x.rule === 'absence'), []);
  // un jour sans course du tout l'emporte sur un jour « un peu »
  assert.deepEqual(joursAbsence([{ de: '2027-01-04', a: '2027-01-05', peu: true }, { de: '2027-01-05', a: '2027-01-05' }], '2027-01-04'), [{ w: 1, d: 0, peu: true }, { w: 1, d: 1 }]);
});
