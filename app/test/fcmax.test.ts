import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choisirFcMax, fcMaxFormule, fcMaxVue } from '../src/core/fcmax.ts';

const DAY = 864e5, NOW = Date.UTC(2027, 0, 15);

test('formule d’âge : Tanaka chez les hommes, Gulati chez les femmes', () => {
  assert.equal(fcMaxFormule(40, 'M'), 180);
  assert.equal(fcMaxFormule(40, 'F'), 171);
  assert.equal(fcMaxFormule(null, 'M'), null);
});

test('FC max vue : 2e valeur la plus haute des 24 derniers mois, un pic isolé ne compte pas', () => {
  const runs = [190, 176, 175, 174].map((h, i) => ({ date: NOW - (i + 1) * 10 * DAY, hrMax: h }));
  assert.equal(fcMaxVue(runs, NOW), 176);
  // une sortie de plus de 24 mois ne compte pas
  assert.equal(fcMaxVue([...runs, { date: NOW - 800 * DAY, hrMax: 200 }, { date: NOW - 801 * DAY, hrMax: 199 }], NOW), 176);
  // moins de 3 sorties : rien
  assert.equal(fcMaxVue(runs.slice(0, 2), NOW), null);
});

test('la saisie passe devant tout, même plus basse que la formule', () => {
  const r = choisirFcMax({ saisie: 160, vue: 185, montre: 190, age: 40, sexe: 'M' });
  assert.deepEqual([r.bpm, r.src], [160, 'saisie']);
});

test('une FC max vue plausible est retenue comme mesurée', () => {
  const r = choisirFcMax({ vue: 172, montre: 185, age: 40, sexe: 'M' }); // formule 180, tolérance jusqu’à 165
  assert.deepEqual([r.bpm, r.src, r.ecartee], [172, 'mesurée', false]);
});

test('sans effort à fond, une FC max vue trop basse est écartée : la montre, sinon la formule', () => {
  const a = choisirFcMax({ vue: 158, montre: 182, age: 40, sexe: 'M' });
  assert.deepEqual([a.bpm, a.src, a.ecartee], [182, 'montre', true]);
  const b = choisirFcMax({ vue: 158, montre: 150, age: 40, sexe: 'M' });
  assert.deepEqual([b.bpm, b.src, b.ecartee], [180, 'estimée', true]);
  const c = choisirFcMax({ age: 40, sexe: 'F' });
  assert.deepEqual([c.bpm, c.src, c.ecartee], [171, 'estimée', false]);
});

test('âge inconnu : la valeur vue est gardée telle quelle ; sans rien, pas de chiffre inventé', () => {
  assert.deepEqual(choisirFcMax({ vue: 158 }).bpm, 158);
  assert.deepEqual(choisirFcMax({}), { bpm: null, src: null, vue: null, formule: null, ecartee: false });
});

test('valeurs hors bornes (capteur) ignorées', () => {
  const r = choisirFcMax({ saisie: 300, vue: 90, age: 30, sexe: 'M' });
  assert.deepEqual([r.bpm, r.src], [187, 'estimée']);
});
