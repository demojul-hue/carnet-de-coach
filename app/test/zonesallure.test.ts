import test from 'node:test';
import assert from 'node:assert/strict';
import { zonesAllure } from '../src/core/zonesallure.ts';

test('Zones d’allure : Z3 reste une plage étroite autour de l’allure marathon', () => {
  // facile lent au cardio (5:42–6:12), marathon 3:45, seuil 3:33, VO2max 3:20 : avant, Z3 = 3:45–5:42
  const z = zonesAllure(342, 372, 225, 213, 200);
  assert.deepEqual(z[2], [225, 225 * 1.08]);
  for (let i = 1; i < 5; i++) assert.ok(z[i][0] <= z[i][1], `zone ${i + 1} dans l’ordre`);
  for (let i = 1; i < 5; i++) assert.ok(z[i][1] <= z[i - 1][0] + 1e-9, `Z${i + 1} plus rapide que Z${i}`);
  // facile proche du marathon : Z3 s'arrête au début de Z2
  assert.deepEqual(zonesAllure(235, 260, 225, 213, 200)[2], [225, 235]);
});
