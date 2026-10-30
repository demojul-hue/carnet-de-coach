import test from 'node:test';
import assert from 'node:assert/strict';
import { IDENTITE, estOrdre, echanger, estIdentite, appliquer, dursVoisins, cleSemaine, lireOrdre } from '../src/core/agenda.ts';

test('Agenda : l’ordre d’origine est l’identité', () => {
  assert.deepEqual(IDENTITE, [0, 1, 2, 3, 4, 5, 6]);
  assert.ok(estIdentite(IDENTITE));
});

test('Agenda : échanger deux jours (lundi et mardi) sans toucher aux autres', () => {
  const o = echanger(IDENTITE, 0, 1);
  assert.deepEqual(o, [1, 0, 2, 3, 4, 5, 6]);
  assert.ok(!estIdentite(o));
  assert.deepEqual(IDENTITE, [0, 1, 2, 3, 4, 5, 6], 'l’original n’est pas modifié');
});

test('Agenda : échanger deux fois le même couple revient à l’origine ; échanger un jour avec lui-même ne change rien', () => {
  assert.ok(estIdentite(echanger(echanger(IDENTITE, 2, 5), 2, 5)));
  assert.deepEqual(echanger(IDENTITE, 3, 3), IDENTITE);
});

test('Agenda : des jours invalides ne cassent pas l’ordre', () => {
  assert.deepEqual(echanger(IDENTITE, -1, 2), IDENTITE);
  assert.deepEqual(echanger(IDENTITE, 2, 9), IDENTITE);
  assert.deepEqual(echanger(IDENTITE, 1.5, 2), IDENTITE);
});

test('Agenda : appliquer l’ordre à la semaine', () => {
  const sem = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
  assert.deepEqual(appliquer(sem, echanger(IDENTITE, 0, 1)), ['mar', 'lun', 'mer', 'jeu', 'ven', 'sam', 'dim']);
  assert.deepEqual(appliquer(sem, IDENTITE), sem);
});

test('Agenda : une valeur enregistrée n’est acceptée que si c’est une permutation de 0 à 6', () => {
  assert.ok(estOrdre([1, 0, 2, 3, 4, 5, 6]));
  for (const bad of [null, 'x', [], [0, 1, 2], [0, 0, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 7], [0, 1, 2, 3, 4, 5, '6']]) assert.ok(!estOrdre(bad));
  assert.deepEqual(lireOrdre([9]), IDENTITE);
  assert.deepEqual(lireOrdre(undefined), IDENTITE);
  assert.deepEqual(lireOrdre([1, 0, 2, 3, 4, 5, 6]), [1, 0, 2, 3, 4, 5, 6]);
});

test('Agenda : deux séances dures qui se suivent sont signalées', () => {
  const k = ['E', 'Q', 'X', 'L', 'E', 'X', 'X'];
  assert.deepEqual(dursVoisins(k, IDENTITE), []);
  assert.deepEqual(dursVoisins(k, echanger(IDENTITE, 2, 1)), [[2, 3]]);   // la séance dure passe en mercredi, juste avant la sortie longue
  assert.deepEqual(dursVoisins(['Q', 'Q', 'E', 'E', 'E', 'E', 'E'], IDENTITE), [[0, 1]]);
});

test('Agenda : la clé d’une semaine est la date de son lundi', () => {
  assert.equal(cleSemaine(Date.parse('2026-11-02T00:00:00Z')), '2026-11-02');
});
