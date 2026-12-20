import test from 'node:test';
import assert from 'node:assert/strict';
import { decouper, zoneAllure } from '../src/core/blocs.ts';

// coureur à 1:15 au semi : allures de Daniels
const a = { E: [283, 327] as [number, number], M: 222, T: 212, I: 195, R: 182 };

test('zone d’allure la plus proche', () => {
  assert.equal(zoneAllure(180, a), 'R'); assert.equal(zoneAllure(196, a), 'I'); assert.equal(zoneAllure(213, a), 'T');
  assert.equal(zoneAllure(224, a), 'M'); assert.equal(zoneAllure(290, a), 'E');
});

test('seuil au kilomètre : échauffement, 3 blocs de 3 km, récupérations et retour au calme', () => {
  const sp = [290, 285, 285, 212, 212, 212, 330, 212, 212, 212, 330, 212, 212, 212, 295, 300];
  const d = decouper({ km: 16, mov: 4000, splits: sp }, a)!;
  assert.equal(d.source, 'km'); assert.equal(d.blocs.length, 3); assert.equal(d.zone, 'T');
  assert.deepEqual(d.blocs.map((b) => b.d), [3000, 3000, 3000]); assert.deepEqual(d.recs, [330, 330]);
  assert.equal(d.echauf.t, 860); assert.equal(d.retour.t, 595); assert.equal(Math.round(d.allure), 212);
});

test('tours manuels : 2 × 15 min au seuil', () => {
  const laps = [{ t: 900, d: 3000 }, { t: 900, d: 4245 }, { t: 180, d: 500 }, { t: 900, d: 4250 }, { t: 600, d: 2000 }];
  const d = decouper({ km: 14, mov: 3480, laps }, a)!;
  assert.equal(d.source, 'tours'); assert.equal(d.blocs.length, 2); assert.equal(d.zone, 'T'); assert.equal(d.travail, 1800);
});

test('pas de blocs : footing régulier, footing vallonné, un kilomètre rapide isolé, course d’une traite', () => {
  assert.equal(decouper({ km: 12, mov: 3500, splits: Array(12).fill(292) }, a), null);
  assert.equal(decouper({ km: 12, mov: 3600, asc: 300, splits: [280, 320, 260, 330, 270, 310, 300, 290, 320, 270, 300, 350] }, a), null);
  assert.equal(decouper({ km: 10, mov: 2900, splits: [295, 290, 292, 250, 293, 291, 290, 294, 296, 290] }, a), null);
  assert.equal(decouper({ km: 10, mov: 2120, splits: Array(10).fill(212) }, a), null);
});

test('répétitions déjà retrouvées par core/reps.ts : ce sont les blocs', () => {
  const reps = { reps: Array(10).fill(0).map(() => ({ d: 400, t: 78, v: 400 / 78, hr: null })), recs: Array(9).fill(60), source: 'tours' as const };
  const d = decouper({ km: 10, mov: 2900, reps }, a)!;
  assert.equal(d.source, 'reps'); assert.equal(d.blocs.length, 10); assert.equal(d.zone, 'I');
});
