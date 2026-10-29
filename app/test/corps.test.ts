import test from 'node:test';
import assert from 'node:assert/strict';
import { corpsSvg } from '../src/ui/accueil/corps.ts';

test('Corps : le remplissage monte de bas en haut selon le niveau', () => {
  const svg = corpsSvg('t', 0.78, []);
  assert.match(svg, /<mask id="mt">/);
  const y = Number(/<rect class="corps-fill"[^>]* y="(\d+)"/.exec(svg)?.[1]);
  assert.ok(Math.abs(y - 610 * (1 - 0.78)) <= 1, `y = ${y}`);
});

test('Corps : sans niveau, la silhouette reste vide', () => {
  assert.doesNotMatch(corpsSvg('t', null, []), /corps-fill/);
});

test('Corps : un niveau hors bornes est ramené entre 0 et 1', () => {
  assert.match(corpsSvg('t', 7, []), /corps-fill[^>]* y="0"/);
  assert.match(corpsSvg('t', -3, []), /corps-fill[^>]* y="610"/);
  assert.doesNotMatch(corpsSvg('t', NaN, []), /corps-fill/);
});

test('Corps : deux silhouettes ont des masques différents', () => {
  assert.match(corpsSvg('a', 0.5, []), /id="ma"/);
  assert.match(corpsSvg('b', 0.5, []), /id="mb"/);
});

test('Corps : chaque point porte la couleur de son état et son organe', () => {
  const svg = corpsSvg('t', 0.5, [
    { x: 1, y: 2, etat: 'ok', id: 'coeur' }, { x: 3, y: 4, etat: 'warn', id: 'jambes' },
    { x: 5, y: 6, etat: 'bad', id: 'charge' }, { x: 7, y: 8, etat: 'none', id: 'niveau' },
  ]);
  assert.match(svg, /data-case="coeur"[^>]*var\(--grass\)/);
  assert.match(svg, /data-case="jambes"[^>]*var\(--amber\)/);
  assert.match(svg, /data-case="charge"[^>]*var\(--bad\)/);
  assert.match(svg, /data-case="niveau"[^>]*var\(--line-2\)/);
});
