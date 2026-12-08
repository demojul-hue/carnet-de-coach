import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pacesOf, avecDerivees } from '../src/core/engine.ts';
import { vdotSeances, vdotDeLAllure, releverPlan } from '../src/core/vdotseances.ts';

const DAY = 864e5;
const lundi = new Date(2026, 10, 2).getTime(); // lundi 2 novembre 2026
const now = lundi + 5 * 7 * DAY + 3 * DAY + 20 * 36e5; // jeudi de la 6e semaine, 20 h
const seuil = { t: 'Seuil · 3 × 8 min', f: 'q', spec: { seq: [{ k: 'wu', km: 3 }, { k: 'rep', n: 3, t: 480, p: 'T' }, { k: 'cd', km: 2 }] } };
const vma = { t: 'VMA · 6 × 800 m', f: 'v', spec: { seq: [{ k: 'rep', n: 6, d: 800, p: 'I' }] } };
const fe = { t: 'Footing', f: 'e', spec: { seq: [{ k: 'run', km: 10, p: 'E' }] } };
function plan(vd = 55) {
  const P = avecDerivees(pacesOf(vd), vd);
  const weeks = Array.from({ length: 10 }, (_, i) => ({ w: i + 1, vdot: vd, paces: avecDerivees(pacesOf(vd), vd), days: [fe, seuil, fe, vma, fe, fe, fe] }));
  return { debut: lundi, vdot: vd, paces: P, src: { vdot: 'semi' }, weeks } as any;
}
// une séance courue le jour j (depuis le début du plan), répétitions à l'allure du VDOT `v`
function seance(j: number, s: any, v: number, o: { n?: number; elev?: number } = {}) {
  const g = s.spec.seq.find((x: any) => x.k === 'rep'); const sec = (pacesOf(v) as any)[g.p];
  const reps = Array.from({ length: o.n ?? g.n }, () => g.d ? { d: g.d, t: g.d / 1000 * sec, v: 1000 / sec } : { d: g.t / sec * 1000, t: g.t, v: 1000 / sec });
  return { date: lundi + j * DAY + 18 * 36e5, km: 12, elev: o.elev ?? 40, reps: { reps } };
}

test('vdotDeLAllure retrouve le VDOT d’une allure', () => {
  for (const v of [35, 50, 63, 75]) for (const k of ['T', 'I', 'R', 'M']) assert.ok(Math.abs(vdotDeLAllure(k, (pacesOf(v) as any)[k]) - v) < 0.05, `${k} ${v}`);
});

test('3 séances de qualité nettement plus rapides que prévu : le plan monte', () => {
  const EP = plan(55);
  const runs = [seance(29, seuil, 57), seance(31, vma, 57), seance(36, seuil, 56.5), { ...seance(36, seuil, 70), date: lundi + 35 * DAY + 18 * 36e5 }];
  const R = vdotSeances(runs, EP, now);
  assert.equal(R.n, 3); assert.ok(R.ecart! >= 1.4 && R.ecart! <= 2.1, String(R.ecart)); assert.equal(R.relever, true);
});

test('2 séances ne suffisent pas ; séances lentes, incomplètes ou vallonnées ne comptent pas', () => {
  const EP = plan(55);
  assert.equal(vdotSeances([seance(29, seuil, 58), seance(31, vma, 58)], EP, now).relever, false);
  const lentes = vdotSeances([seance(29, seuil, 52), seance(31, vma, 53), seance(36, seuil, 52)], EP, now);
  assert.equal(lentes.relever, false); assert.ok(lentes.ecart! < 0);
  const R = vdotSeances([seance(29, seuil, 58), seance(31, vma, 58, { n: 4 }), seance(36, seuil, 58, { elev: 400 }), seance(10, seuil, 58)], EP, now);
  assert.equal(R.n, 1); assert.equal(R.relever, false);
});

test('releverPlan : allures des semaines à venir et niveau montent d’1 point, une fois toutes les 3 semaines', () => {
  const EP = plan(55); const avant = EP.weeks[2].paces.T, futur = EP.weeks[7].paces.T;
  releverPlan(EP, 1, now, { n: 3, ecart: 1.6 });
  assert.equal(EP.vdot, 56); assert.equal(EP.weeks[2].paces.T, avant); // semaine passée inchangée
  assert.ok(Math.abs(EP.weeks[7].paces.T - pacesOf(56).T) < 0.5); assert.ok(EP.weeks[7].paces.T < futur);
  assert.ok(Math.abs(EP.weeks[7].paces.K5! - avecDerivees(pacesOf(56), 56).K5!) < 0.5);
  assert.equal(EP.weeks[5].vdot, 56); assert.match(EP.src.vdot, /^séances/); assert.equal(EP.releves.length, 1);
  const runs = [seance(29, seuil, 58), seance(31, vma, 58), seance(36, seuil, 58)];
  assert.equal(vdotSeances(runs, EP, now + 7 * DAY).relever, false); // relevé il y a 1 semaine
  assert.equal(vdotSeances(runs, EP, now + 30 * DAY).n, 0); // les séances sortent de la fenêtre de 28 jours
});

test('le relevé laisse une trace dans « Le plan s’est adapté » de la semaine en cours', () => {
  const EP = plan(55); releverPlan(EP, 1, now, { n: 3, ecart: 1.6 });
  const L = EP.log[6]; assert.equal(L.length, 1); assert.match(L[0].title, /3 séances plus rapides/);
  assert.match(L[0].items[0], /VDOT 55 → 56/); assert.match(L[0].items[1], /Seuil : \d:\d\d → \d:\d\d\/km/); assert.equal(L[0].changes.length, 0);
});

test('pyramide : chaque groupe est comparé à sa propre allure', () => {
  const pyr = { t: 'Pyramide', f: 'v', spec: { seq: [{ k: 'rep', n: 2, d: 400, p: 'R' }, { k: 'rep', n: 2, d: 1000, p: 'I' }, { k: 'rep', n: 2, d: 400, p: 'R' }] } };
  const EP = plan(50); EP.weeks.forEach((w: any) => { w.days[3] = pyr; });
  const P = pacesOf(52), rep = (d: number, sec: number) => ({ d, t: d / 1000 * sec, v: 1000 / sec });
  const run = (j: number) => ({ date: lundi + j * DAY + 18 * 36e5, km: 11, elev: 20, reps: { reps: [rep(400, P.R), rep(400, P.R), rep(1000, P.I), rep(1000, P.I), rep(400, P.R), rep(400, P.R)] } });
  const R = vdotSeances([run(31), run(24), run(17)], EP, now);
  assert.equal(R.n, 3); assert.ok(Math.abs(R.ecart! - 2) < 0.15, String(R.ecart)); assert.equal(R.relever, true);
  const court = { ...run(31), reps: { reps: run(31).reps.reps.slice(0, 5) } };
  assert.equal(vdotSeances([court], EP, now).n, 0);
});
