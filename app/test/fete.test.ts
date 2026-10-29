import test from 'node:test';
import assert from 'node:assert/strict';
import { particules } from '../src/ui/fete.ts';

test('Fête : le bon nombre de confettis, chacun dans ses bornes', () => {
  let i = 0; const rnd = () => ((i++ * 0.37) % 1);
  const p = particules(36, rnd);
  assert.equal(p.length, 36);
  for (const x of p) {
    assert.ok(Math.abs(x.dx) <= 160 && x.dy >= -260 && x.dy <= 60, `${x.dx},${x.dy}`);
    assert.ok(x.rz >= 0 && x.rz <= 720 && x.d >= 0 && x.d <= 0.25);
    assert.ok(['--tartan', '--grass', '--amber', '--cobalt'].includes(x.c));
  }
});

test('Fête : un nombre invalide ne donne rien', () => {
  assert.deepEqual(particules(0, Math.random), []); assert.deepEqual(particules(-5, Math.random), []); assert.deepEqual(particules(NaN, Math.random), []);
});
