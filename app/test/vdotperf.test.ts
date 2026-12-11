import test from 'node:test';
import assert from 'node:assert/strict';
import { perfSeance, meilleurePerf, relevePerf, libellePerf } from '../src/core/vdotperf.ts';
import { releverPlan } from '../src/core/vdotseances.ts';
import { pacesOf, vdotOf } from '../src/core/engine.ts';

const DAY = 864e5, NOW = Date.UTC(2026, 11, 9, 12);
const footing = (j: number, km = 8) => ({ date: NOW - j * DAY, km, mov: km * 420 }); // 7:00/km
const fond = Array.from({ length: 12 }, (_, i) => footing(3 + i * 4));

test('Un 10 km en 52 min après la création du plan relève le niveau de 35 à 38,2', () => {
  const runs = [...fond, { date: NOW - 2 * DAY, km: 10, mov: 52 * 60, name: '10 km de la ville' }];
  const p = meilleurePerf(runs, NOW - 40 * DAY, 35, NOW)!;
  assert.equal(p.genre, 'course');
  assert.equal(Math.round(p.vdot * 10) / 10, 38.2);
  assert.equal(relevePerf(35, p), 3.2);
});

test('Une répétition d’un 6 × 1 000 m plus rapide que le niveau compte', () => {
  const rep = (t: number) => ({ d: 1000, t, v: 1000 / t });
  const s = { date: NOW - DAY, km: 11, mov: 3600, reps: { reps: [rep(290), rep(288), rep(270), rep(287), rep(289), rep(291)] } };
  const p = perfSeance(s)!;
  assert.equal(p.genre, 'rep'); assert.equal(p.t, 270);
  assert.ok(Math.abs(p.vdot - vdotOf(1000, 270)) < 1e-9);
  assert.ok(relevePerf(35, meilleurePerf([...fond, s], NOW - 30 * DAY, 35, NOW)) > 0);
  assert.match(libellePerf(p), /répétition de 1000 m en 4:30/);
});

test('Garde-fous : avant le plan, au-delà de +8 points, aberrant ou vallonné : rien ne monte', () => {
  const vieux = { date: NOW - 60 * DAY, km: 10, mov: 50 * 60 };
  assert.equal(relevePerf(35, meilleurePerf([...fond, vieux], NOW - 30 * DAY, 35, NOW)), 0);
  const gps = { date: NOW - DAY, km: 10, mov: 40 * 60 }; // VDOT 52 : +17 points
  const p = meilleurePerf([...fond, gps], NOW - 30 * DAY, 35, NOW);
  assert.ok(!p || p.vdot < 43);
  const cote = { date: NOW - DAY, km: 8, mov: 3000, elev: 200, best: { 1500: 300 } };
  assert.equal(perfSeance(cote)!.genre, 'course');
  assert.equal(relevePerf(35, { vdot: 35.2, d: 1, t: 1, genre: 'course', date: 0 }), 0);
});

test('Plan relevé par une performance : toutes les allures à venir, une trace dans le journal', () => {
  const P = pacesOf(35);
  const EP: any = { vdot: 35, debut: NOW - 14 * DAY, paces: { ...P }, weeks: [0, 1, 2, 3].map(() => ({ vdot: 35, paces: { ...P }, days: [] })) };
  releverPlan(EP, 3.2, NOW, { n: 1, ecart: 3.2, perf: '10 km en 52:00', date: NOW - DAY });
  assert.equal(EP.vdot, 38.2);
  assert.ok(Math.abs(EP.weeks[3].paces.T - pacesOf(38.2).T) < 0.5);
  assert.equal(EP.weeks[0].paces.T, P.T); // semaine passée inchangée
  assert.match(EP.src.vdot, /^séance · 10 km en 52:00/);
  assert.match(EP.log[3][0].title, /Niveau relevé/);
  assert.equal(EP.releves[0].perf, '10 km en 52:00');
});
