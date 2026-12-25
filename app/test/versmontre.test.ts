import test from 'node:test';
import assert from 'node:assert/strict';
import { versEtapes } from '../src/core/versmontre.ts';
import { workoutFit, crc16 } from '../src/core/fitwkt.ts';

const P = { E: [320, 350] as [number, number], M: 290, T: 270, I: 240, R: 225 };

test('séance vers la montre : échauffement, répétitions au seuil, retour au calme', () => {
  const e = versEtapes({ seq: [{ k: 'wu', km: 2.5 }, { k: 'rep', n: 4, t: 480, p: 'T', rec: { t: 90, how: 'trot' } }, { k: 'cd', km: 2 }] }, P);
  assert.deepEqual(e.map((x) => x.kind), ['warmup', 'repeat', 'cooldown']);
  assert.equal(e[0].distanceM, 2500); assert.equal(e[0].paceLow, 320); assert.equal(e[0].paceHigh, 350);
  assert.equal(e[1].reps, 4); assert.equal(e[1].steps![0].durationS, 480); assert.equal(e[1].steps![1].durationS, 90);
  assert.ok(e[1].steps![0].paceLow! < 270 && e[1].steps![0].paceHigh! > 270, 'fourchette autour de l’allure seuil');
  assert.equal(crc16(workoutFit('Seuil 4 × 8 min', 'run', e)), 0, 'le fichier .fit produit est valide');
});

test('séance vers la montre : effort au ressenti sans allure, récupération libre en côte', () => {
  const e = versEtapes({ seq: [{ k: 'rep', n: 8, t: 60, p: 'hill', rec: { how: 'descente' } }, { k: 'strides', n: 6 }, { k: 'walk', n: 5, run: 120, walk: 60 }] }, P);
  assert.equal(e[0].steps![0].paceLow, undefined);
  assert.equal(e[0].steps![1].durationS, undefined); assert.equal(e[0].steps![1].distanceM, undefined);
  assert.equal(e[1].reps, 6); assert.equal(e[2].steps![1].durationS, 60);
  assert.deepEqual(versEtapes(null, P), []);
});
