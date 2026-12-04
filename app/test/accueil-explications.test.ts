import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPLICATIONS } from '../src/core/accueil.ts';
import { timeOf } from '../src/core/engine.ts';

test('Six cases : chaque case a son explication (quoi, comment lire, pourquoi)', () => {
  for (const id of ['fraicheur', 'forme', 'charge', 'coeur', 'jambes', 'niveau'] as const) {
    const e = EXPLICATIONS[id];
    assert.ok(e.quoi.length > 20 && e.lire.length >= 2 && e.pourquoi.length > 20, id);
  }
});

test('Six cases : les repères du Niveau correspondent aux tables de Daniels (10 km, à la minute près)', () => {
  for (const [v, min] of [[40, 50], [45, 45], [50, 41]]) assert.equal(Math.round(timeOf(v, 10000) / 60), min);
});
