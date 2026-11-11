import test from 'node:test';
import assert from 'node:assert/strict';
import { resumeForme, chemin } from '../src/core/forme.ts';

const DAY = 864e5, T = 100 * DAY;
const serie = (f: (i: number) => number) => Array.from({ length: 120 }, (_, i) => ({ t: T - (119 - i) * DAY, ctl: f(i), atl: f(i) + 5 }));

test('forme sur 12 semaines : tendance et phrase', () => {
  assert.equal(resumeForme([], T), null);
  const monte = resumeForme(serie((i) => 30 + i * 0.25), T)!;
  assert.equal(monte.courbe.length, 84); assert.equal(monte.tendance, 'monte'); assert.ok(monte.delta > 20 && monte.rampe < 7);
  assert.equal(resumeForme(serie(() => 50), T)!.tendance, 'stable');
  assert.equal(resumeForme(serie((i) => 80 - i * 0.3), T)!.tendance, 'baisse');
  assert.equal(resumeForme(serie((i) => (i < 112 ? 40 : 40 + (i - 111) * 1.5)), T)!.tendance, 'vite');
  assert.ok(resumeForme(serie(() => 50), T)!.max >= 55);
});

test('chemin SVG', () => {
  assert.equal(chemin([0, 10], 100, 50, 10), 'M0.0 50.0 L100.0 0.0');
  assert.equal(chemin([], 100, 50, 10), '');
});
