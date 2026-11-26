import test from 'node:test';
import assert from 'node:assert/strict';
import { tempsDaniels, tempsRealiste, marathonVickers, exposant } from '../src/core/predire.ts';

const hms = (s: number) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;

test('Daniels : repères connus (VDOT 50 ≈ 19:57 au 5 km, 3:10 au marathon)', () => {
  assert.ok(Math.abs(tempsDaniels(50, 5000) - (19 * 60 + 57)) < 10);
  assert.equal(hms(tempsDaniels(50, 42195)), '3:10');
});

test('jusqu’au semi : Daniels inchangé', () => {
  assert.equal(tempsRealiste(45, 10000, { kmSemaine: 20 }), tempsDaniels(45, 10000));
  assert.equal(tempsRealiste(45, 21097.5, { kmSemaine: 20 }), tempsDaniels(45, 21097.5));
});

test('marathon : plus lent que Daniels, et d’autant plus que le volume est faible (Vickers 2016)', () => {
  const d = tempsDaniels(45, 42195);
  const t30 = tempsRealiste(45, 42195, { kmSemaine: 30 }), t60 = tempsRealiste(45, 42195, { kmSemaine: 60 });
  assert.ok(t30 > d + 15 * 60, `30 km/sem : ${hms(t30)} contre ${hms(d)}`);
  assert.ok(t60 < t30 && t60 > d, `60 km/sem : ${hms(t60)}`);
  // l'écart entre 30 et 50 milles/sem rapporté par l'étude est d'environ 25 min chez les hommes
  const ecart = marathonVickers(tempsDaniels(45, 21097.5), 48) - marathonVickers(tempsDaniels(45, 21097.5), 80);
  assert.ok(ecart > 6 * 60 && ecart < 30 * 60);
  // très gros volume : jamais plus rapide que Daniels
  assert.ok(tempsRealiste(45, 42195, { kmSemaine: 200 }) >= d);
});

test('marathon déjà couru : l’écart mesuré prime', () => {
  assert.equal(tempsRealiste(50, 42195, { kmSemaine: 20, marDef: 1.5 }), tempsDaniels(48.5, 42195));
});

test('au-delà du marathon (trail en km-effort) : extrapolé avec l’exposant semi → marathon', () => {
  const c = { kmSemaine: 40 };
  const k = exposant(45, c); assert.ok(k > 1.07 && k < 1.25, `k = ${k}`);
  const t62 = tempsRealiste(45, 62000, c); assert.ok(t62 > tempsRealiste(45, 42195, c) * 1.4);
  const t30 = tempsRealiste(45, 30000, c); assert.ok(t30 > tempsDaniels(45, 30000) && t30 < tempsRealiste(45, 42195, c));
});
