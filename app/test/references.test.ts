import test from 'node:test';
import assert from 'node:assert/strict';
import { fusionRecords, refsDeclarees, type Record } from '../src/core/references.ts';

const NOMS = { 5000: '5 km', 10000: '10 km', 21097.5: 'Semi', 42195: 'Marathon' };

test('Références : lues depuis les réponses de l’onboarding, année en cours par défaut', () => {
  const r = refsDeclarees({ '10k': { time: '38:30', year: '2025' }, semi: { time: '1:25:00', year: '' }, '5k': { time: '' }, autre: { time: '1:00:00', dist: '15' } }, 2026);
  assert.deepEqual(r, [{ L: 10000, t: 2310, y: 2025 }, { L: 21097.5, t: 5100, y: 2026 }]);
});

test('Références : la saisie remplace le meilleur segment Strava de la même année', () => {
  const m: Record[] = [{ ev: '10 km', L: 10000, y: 2025, t: 2200 }, { ev: '10 km', L: 10000, y: 2024, t: 2400 }];
  const out = fusionRecords(m, [{ L: 10000, t: 2310, y: 2025 }], 2026, NOMS);
  const r25 = out.filter((r) => r.y === 2025);
  assert.equal(r25.length, 1); assert.equal(r25[0].t, 2310); assert.equal(r25[0].decl, true);
  assert.ok(out.some((r) => r.y === 2024 && r.t === 2400), 'une année d’avant, plus lente, reste');
});

test('Références : un temps mesuré plus rapide et plus ancien que la saisie est écarté', () => {
  const out = fusionRecords([{ ev: '10 km', L: 10000, y: 2023, t: 2250 }], [{ L: 10000, t: 2310, y: 2025 }], 2026, NOMS);
  assert.ok(!out.some((r) => r.y === 2023));
});

test('Références : un nouveau record mesuré après la saisie reste', () => {
  const out = fusionRecords([{ ev: '10 km', L: 10000, y: 2026, t: 2280 }], [{ L: 10000, t: 2310, y: 2025 }], 2026, NOMS);
  assert.ok(out.some((r) => r.y === 2026 && r.t === 2280 && !r.decl));
});

test('Références : un temps mesuré bien au-dessus du niveau saisi (> 8 % en VDOT) est écarté, sur toute distance', () => {
  // 10 km en 38:30 ≈ VDOT 53 ; un « 5 km en 15:30 » (≈ VDOT 66) vient d'une erreur de mesure
  const out = fusionRecords([{ ev: '5 km', L: 5000, y: 2026, t: 930 }, { ev: '5 km', L: 5000, y: 2026, t: 1110 }], [{ L: 10000, t: 2310, y: 2025 }], 2026, NOMS);
  assert.deepEqual(out.filter((r) => r.L === 5000).map((r) => r.t), [1110]);
});

test('Références : sans saisie, les temps mesurés sont gardés tels quels', () => {
  const m: Record[] = [{ ev: '5 km', L: 5000, y: 2026, t: 1100 }];
  assert.deepEqual(fusionRecords(m, [], 2026, NOMS), m);
});

test('Référence avec mois (11 déc. 2026) : datée au 15 du mois ; sans mois, au 1er juillet comme avant', async () => {
  const { refsDeclarees, dateRef } = await import('../src/core/references.ts');
  const r = refsDeclarees({ '10k': { time: '52:00', year: '2026', month: '11' }, '5k': { time: '24:00', year: '2025' } }, 2026);
  const dix = r.find((x) => x.L === 10000)!, cinq = r.find((x) => x.L === 5000)!;
  assert.equal(dix.m, 11); assert.equal(new Date(dateRef(dix)).toISOString().slice(0, 10), '2026-11-15');
  assert.equal(cinq.m, undefined); assert.equal(new Date(dateRef(cinq)).toISOString().slice(0, 10), '2025-07-01');
  assert.equal(refsDeclarees({ '10k': { time: '52:00', year: '2026', month: '13' } }, 2026)[0].m, undefined);
});
