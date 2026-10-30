import test from 'node:test';
import assert from 'node:assert/strict';
import { dedoublonner } from '../src/core/csv.ts';

const run = (min: number, km: number, file = '') => ({ id: String(min), date: Date.UTC(2026, 9, 1, 7, 0, 0) + min * 60000, km, mov: km * 330, file });

test('Doublons : la même sortie importée deux fois (à quelques minutes près, même distance) n’est gardée qu’une fois', () => {
  const r = dedoublonner([run(0, 10), run(1.5, 10.02)]);
  assert.equal(r.length, 1);
});

test('Doublons : on garde la version qui a un fichier .fit', () => {
  const r = dedoublonner([run(0, 10, ''), run(2, 10.01, 'activities/1.fit.gz')]);
  assert.equal(r.length, 1); assert.equal(r[0].file, 'activities/1.fit.gz');
});

test('Doublons : deux vraies sorties différentes sont conservées (distance ou heure différentes)', () => {
  assert.equal(dedoublonner([run(0, 10), run(1, 5)]).length, 2);
  assert.equal(dedoublonner([run(0, 10), run(90, 10)]).length, 2);
});

test('Doublons : l’ordre chronologique est conservé, une liste vide ne pose pas de problème', () => {
  const r = dedoublonner([run(0, 10), run(600, 8), run(1200, 12)]);
  assert.deepEqual(r.map((x) => x.km), [10, 8, 12]); assert.deepEqual(dedoublonner([]), []);
});
