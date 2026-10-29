import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCS, PRINCIPES } from '../src/core/methode.ts';
import { SOURCES } from '../src/core/sources.ts';

const ids = new Set(SOURCES.map((s: { id: string }) => s.id));

test('Comment ça marche : chaque bloc est complet et ses sources existent', () => {
  assert.equal(BLOCS.length, new Set(BLOCS.map((b) => b.id)).size, 'identifiants uniques');
  for (const b of BLOCS) {
    assert.ok(b.titre && b.sous && b.quoi.length > 20 && b.pourquoi.length > 20, b.id);
    for (const s of b.src) assert.ok(ids.has(s), `${b.id} : source ${s} inconnue`);
  }
});

test('Comment ça marche : l’ordre des blocs suit buildPlan (statique → bilan → météo → dynamique)', () => {
  const order = BLOCS.map((b) => b.id);
  for (const [a, b] of [['statique', 'bilan'], ['bilan', 'meteo'], ['meteo', 'dynamique'], ['sorties', 'aujourdhui']])
    assert.ok(order.indexOf(a) < order.indexOf(b), `${a} avant ${b}`);
  assert.equal(order[0], 'sorties');
  assert.equal(order[order.length - 1], 'aujourdhui');
});

test('Comment ça marche : les principes citent des sources connues', () => {
  assert.ok(PRINCIPES.length >= 6);
  for (const p of PRINCIPES) {
    assert.ok(p.texte.length > 20 && p.src.length > 0, p.id);
    for (const s of p.src) assert.ok(ids.has(s), `${p.id} : source ${s} inconnue`);
  }
});

test('Comment ça marche : un seuil de terrain est dit tel quel', () => {
  const stat = BLOCS.find((b) => b.id === 'statique')!;
  assert.match(stat.limite ?? '', /règle de terrain/);
});
