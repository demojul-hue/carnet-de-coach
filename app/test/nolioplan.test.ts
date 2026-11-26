import test from 'node:test';
import assert from 'node:assert/strict';
import { planNolio, etapesDe, resume } from '../src/core/nolioplan.ts';

const LUN = Date.parse('2026-11-23T00:00:00Z'); // lundi
const today = LUN + 2 * 86400000 + 8 * 3600e3; // mercredi

test('plan Nolio : rangé en semaines, noms et durées gardés à l’identique', () => {
  const P = planNolio([
    { id: 'ptrn_1', date: '2026-11-26', name: 'Seuil 3 × 10 min', sport: 'run', km: null, min: 70, desc: 'Au seuil' },
    { id: 'ptrn_2', date: '2026-11-29', name: 'Sortie longue', sport: 'run', km: 22, min: null },
    { id: 'ptrn_3', date: '2026-12-01', name: 'Vélo souple', sport: 'bike', km: 30, min: 60 },
    { id: 'pcmp_1', date: '2026-12-06', name: 'Cross de Liège', sport: 'run', km: 10, min: null, comp: true },
    { id: 'old', date: '2026-11-10', name: 'Ancienne', sport: 'run', km: 8, min: null },
  ], { today, easyPace: 330 })!;
  assert.equal(P.W.length, 2);
  const w0 = P.W[0];
  assert.equal(w0.days[3].title, 'Seuil 3 × 10 min'); assert.equal(w0.days[3].k, 'Q'); assert.equal(w0.days[3].min, 70); assert.equal(w0.days[3].det, 'Au seuil');
  assert.equal(w0.days[3].km, 12.7); // 70 min à 5:30/km, pour les totaux
  assert.equal(w0.days[6].k, 'L'); assert.equal(w0.days[6].km, 22);
  assert.equal(w0.days[0].k, 'X');
  assert.equal(P.W[1].days[1].sport, 'bike'); assert.equal(P.W[1].days[1].km, 0);
  assert.equal(P.W[1].days[6].k, 'R'); assert.equal(P.W[1].days[6].title, 'Course · Cross de Liège');
  assert.deepEqual(P.course, { name: 'Cross de Liège', date: '2026-12-06', km: 10 });
});

test('plan Nolio : deux séances le même jour, la course à pied reste la carte principale', () => {
  const P = planNolio([
    { id: 'a', date: '2026-11-27', name: 'Renfo', sport: 'autre', km: null, min: 30 },
    { id: 'b', date: '2026-11-27', name: 'Footing', sport: 'run', km: 8, min: null },
  ], { today, easyPace: 330 })!;
  const d = P.W[0].days[4];
  assert.equal(d.title, 'Footing'); assert.equal(d.sport, 'run'); assert.deepEqual(d.nolio, ['a', 'b']); assert.match(d.det, /\+ Footing · 8 km|\+ Renfo/);
});

test('plan Nolio : rien à venir → pas de plan Nolio', () => {
  assert.equal(planNolio([{ id: 'x', date: '2026-10-01', name: 'Vieux', sport: 'run', km: 5, min: null }], { today, easyPace: 330 }), null);
});

test('plan Nolio : séance structurée → étapes et résumé', () => {
  const st = etapesDe([
    { kind: 'step', intensity: 'warmup', duration: { value: 900, unit: 's' }, targets: [{ type: 'no_target' }] },
    { kind: 'repeat', times: 5, steps: [
      { kind: 'step', intensity: 'work', distance: { value: 1, unit: 'km' }, targets: [{ type: 'raw', value: '4:05', value_max: '3:58', unit: '/km' }] },
      { kind: 'step', intensity: 'rest', duration: { value: 2, unit: 'min' }, targets: [{ type: 'no_target' }] }] },
  ])!;
  assert.equal(st[0].durationS, 900); assert.equal(st[1].reps, 5);
  assert.deepEqual(st[1].steps![0], { kind: 'active', label: 'Effort', distanceM: 1000, paceLow: 238, paceHigh: 245 });
  assert.equal(resume(st), '15 min · 5 × (1 km · 2 min)');
  assert.equal(etapesDe([]), null);
});
