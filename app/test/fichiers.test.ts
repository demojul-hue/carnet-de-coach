import test from 'node:test';
import assert from 'node:assert/strict';
import { seanceDeFit, sportFit, type Flux } from '../src/core/fichiers.ts';
import { decodeFit } from '../src/core/fit.ts';
// @ts-expect-error encodeur de test sans types
import { encodeFit, syntheticRun } from '../../scripts/e2e/fit.mjs';

const EPOQUE = Date.UTC(1989, 11, 31) / 1000, t0 = Date.parse('2026-12-20T07:00:00Z');
const flux = (SE: Flux['SE']): Flux => ({ T: [0, 1800, 3600], D: [0, 5000, 10000], H: [120, 150, 160], SE });
const run = { sport: 1, debut: t0 / 1000 - EPOQUE, ecoule: 3700, t: 3600, d: 10000, hr: 150, hrMax: 172, asc: 120 };

test('Fichier .fit seul : date, distance, durée, cardio et dénivelé du message session', () => {
  assert.deepEqual(seanceDeFit(flux([run])), { sport: 'run', date: t0, km: 10, mov: 3600, elapsed: 3700, hrAvg: 150, hrMax: 172, elev: 120 });
});
test('Fichier .fit seul : sans totaux, on prend les enregistrements', () => {
  const s = seanceDeFit(flux([{ sport: 1, debut: run.debut }]))!; assert.equal(s.km, 10); assert.equal(s.mov, 3600); assert.equal(s.hrMax, 160);
});
test('Fichier .fit seul : sport inconnu, triathlon ou fichier sans session écartés', () => {
  assert.equal(sportFit(10), null); assert.equal(sportFit(2), 'bike'); assert.equal(sportFit(17), 'hike');
  assert.equal(seanceDeFit(flux([{ ...run, sport: 11 }])), null); assert.equal(seanceDeFit(flux([run, { ...run, sport: 2 }])), null);
  assert.equal(seanceDeFit(flux([])), null); assert.equal(seanceDeFit(null), null);
});
test('Décodeur FIT : message session lu dans un vrai fichier', () => {
  const f: Buffer = encodeFit(syntheticRun(t0, 3, 300), null, { sport: 1, debut: run.debut, t: 900, d: 3000, hr: 140, asc: 25 });
  const s = seanceDeFit(decodeFit(new Uint8Array(f)) as Flux)!;
  assert.deepEqual([s.sport, s.date, s.km, s.mov, s.hrAvg, s.elev], ['run', t0, 3, 900, 140, 25]);
});
