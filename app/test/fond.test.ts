import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fondValide, themeDuFond, FOND_DEFAUT } from '../src/core/fond.ts';

test('fond clair par défaut, valeur inconnue ignorée', () => {
  assert.equal(FOND_DEFAUT, 'papier');
  assert.equal(fondValide(undefined), 'papier');
  assert.equal(fondValide('rose'), 'papier');
  assert.equal(fondValide('sauge'), 'sauge');
});

test('seul le fond nuit est sombre', () => {
  assert.equal(themeDuFond('nuit'), 'dark');
  for (const f of ['papier', 'craie', 'sable', 'beton', 'sauge'] as const) assert.equal(themeDuFond(f), 'light');
});
