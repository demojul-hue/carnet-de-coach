import test from 'node:test';
import assert from 'node:assert/strict';
import { nomAuto, nomSortie } from '../src/core/noms.ts';

test('noms automatiques de la montre et de Strava en français', () => {
  for (const [en, fr] of [['Outdoor Run', 'Course à pied'], ['Morning Run', 'Course à pied'], ['Track Run', 'Course sur piste'], ['Road Bike', 'Vélo'], ['Pool Swim', 'Natation'], ['Hike', 'Randonnée'], ['Treadmill Running', 'Tapis de course']]) assert.equal(nomSortie(en), fr);
});
test('un nom choisi par la personne reste tel quel, et l’appli en anglais garde l’anglais', () => {
  assert.equal(nomAuto('Run avec Paul'), null); assert.equal(nomSortie('Seuil 3 x 10'), 'Seuil 3 x 10');
  assert.equal(nomSortie('Outdoor Run', 'en'), 'Outdoor Run'); assert.equal(nomSortie(''), 'Course à pied');
});
