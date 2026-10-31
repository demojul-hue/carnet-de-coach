import test from 'node:test';
import assert from 'node:assert/strict';
import { mixWeek, type Day } from '../src/core/mix.ts';
import { week, type Ath } from '../src/core/multisport.ts';

const a: Ath = { pc: { E: [330, 370], T: 270, I: 245, HM: 285, M: 300, K10: 265 }, vdot: 50, ftp: 250, css: 105 };
const E = (km: number): Day => ({ k: 'E', title: 'Footing', det: `${km} km facile`, km, z: 'Z2' });
const X: Day = { k: 'X', title: 'Repos', det: '', km: 0, z: '' };
const Q: Day = { k: 'Q', title: 'Seuil', det: '…', km: 12, z: 'Z4' };
const L: Day = { k: 'L', title: 'Sortie longue', det: '…', km: 20, z: 'Z2' };
const runWeek = [E(8), Q, E(10), X, E(8), X, L];

test('Mix : un coureur remplace des footings par du vélo et de la natation, jamais la qualité ni la sortie longue', () => {
  const w = mixWeek(runWeek, 'run', { bike: 1, swim: 1 }, a, { phase: 'développement', paceE: 350 });
  assert.equal(w.filter((d) => d.sport === 'bike').length, 1); assert.equal(w.filter((d) => d.sport === 'swim').length, 1);
  assert.equal(w[1].title, 'Seuil'); assert.equal(w[6].title, 'Sortie longue');
  assert.equal(w.filter((d) => d.k === 'E' && !d.sport).length, 1, 'il reste un footing');
  const b = w.find((d) => d.sport === 'bike')!; assert.equal(b.km, 0); assert.ok(b.min! >= 60 && b.min! <= 85, `vélo ${b.min} min (≈ 1,4 × le footing)`);
  assert.match(b.det, /W/);
});

test('Mix : pas de mélange à l’approche de la course ; jours de repos utilisés au besoin, en gardant un jour sans rien', () => {
  assert.equal(mixWeek(runWeek, 'run', { bike: 2 }, a, { phase: 'affûtage', paceE: 350 }), runWeek);
  const three = [E(8), Q, X, X, X, X, L];
  const w = mixWeek(three, 'run', { bike: 2, swim: 2 }, a, { phase: 'développement', paceE: 350 });
  assert.ok(w.filter((d) => d.k === 'X').length >= 1, 'au moins un jour de repos');
  assert.ok(w.filter((d) => d.mix).length >= 3);
  // pas la veille de la sortie longue (jour 5) tant qu'un autre jour est libre
  assert.notEqual(w[5].sport, 'bike'); 
});

test('Mix : un cycliste ajoute de la course à pied et de la natation', () => {
  const days = week('velo-100', 'développement', 480, a, 0.3, false) as unknown as Day[];
  const w = mixWeek(days, 'bike', { run: 1, swim: 1 }, a, { phase: 'développement', paceE: 350 });
  const r = w.find((d) => d.mix && d.sport === 'run')!; assert.ok(r && r.km > 0, 'footing avec ses kilomètres');
  assert.ok(w.some((d) => d.mix && d.sport === 'swim'));
  assert.equal(w.filter((d) => d.sport === 'bike' && d.k !== 'E').length, days.filter((d) => d.sport === 'bike' && d.k !== 'E').length, 'séances clés de vélo intactes');
});

test('Mix : sans choix ou pour le sport principal lui-même, rien ne change', () => {
  assert.equal(mixWeek(runWeek, 'run', {}, a, { phase: 'développement', paceE: 350 }), runWeek);
  assert.equal(mixWeek(runWeek, 'run', { run: 2 }, a, { phase: 'développement', paceE: 350 }), runWeek);
});
