import test from 'node:test';
import assert from 'node:assert/strict';
import { zonesAllure } from '../src/core/zonesallure.ts';
import { pacesOf } from '../src/core/engine.ts';

test('Zones d’allure : contiguës, dans l’ordre, chaque allure de Daniels dans sa zone', () => {
  for (const vd of [30, 35, 37.4, 45, 60, 75]) {
    const P = pacesOf(vd), z = zonesAllure(P);
    for (let i = 0; i < 5; i++) assert.ok(z[i][0] < z[i][1], `Z${i + 1} dans l’ordre (VDOT ${vd})`);
    for (let i = 1; i < 5; i++) assert.ok(Math.abs(z[i][1] - z[i - 1][0]) < 1e-9, `Z${i + 1} touche Z${i}`);
    assert.deepEqual(z[1], P.E);
    const dans = (x: number, [a, b]: [number, number]) => x >= a - 1e-9 && x <= b + 1e-9;
    assert.ok(dans(P.M, z[2]) && dans(P.T, z[3]) && dans(P.I, z[4]) && dans(P.R, z[4]));
  }
});

test('Allures de Daniels (VDOT 35 et 37,4) : comparées au tableau de judo (Gemini)', () => {
  const ms = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const P = pacesOf(35);
  assert.deepEqual([ms(P.E[0]), ms(P.E[1]), ms(P.M), ms(P.T), ms(P.I)], ['6:30', '7:45', '6:04', '5:40', '5:13']);
  const Q = pacesOf(37.4);
  assert.deepEqual([ms(Q.E[0]), ms(Q.E[1]), ms(Q.T), ms(Q.I)], ['6:10', '7:22', '5:22', '4:57']);
});
