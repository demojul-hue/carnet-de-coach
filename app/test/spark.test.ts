import test from 'node:test';
import assert from 'node:assert/strict';
import { spark } from '../src/ui/accueil/spark.ts';

test('Courbe : moins de deux points, rien à dessiner', () => {
  assert.equal(spark(null, 'ok'), ''); assert.equal(spark([], 'ok'), ''); assert.equal(spark([3], 'ok'), '');
});

test('Courbe : la série est mise à l’échelle dans le cadre, le dernier point est marqué', () => {
  const s = spark([0, 5, 10], 'warn', 100, 20);
  assert.match(s, /viewBox="0 0 100 20"/); assert.match(s, /var\(--amber\)/);
  const pts = /points="([^"]+)"/.exec(s)![1].split(' ').map((p) => p.split(',').map(Number));
  assert.equal(pts.length, 3);
  assert.ok(pts[0][1] > pts[2][1], 'la valeur la plus haute est en haut du cadre');
  for (const [x, y] of pts) assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 20);
  assert.match(s, /<circle[^>]*cx="100"/);
});

test('Courbe : une série plate ne donne ni NaN ni division par zéro', () => {
  assert.doesNotMatch(spark([4, 4, 4, 4], 'ok'), /NaN|Infinity/);
});

test('Courbe : les valeurs non finies sont refusées', () => {
  assert.equal(spark([1, NaN, 3], 'ok'), '');
});
