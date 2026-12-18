import test from 'node:test';
import assert from 'node:assert/strict';
import { lireNiveauCoros } from '../src/coros.js';
import { lireVo2Garmin } from '../src/garmin.js';

test('COROS : VO2max, allure et FC au seuil lues dans un objet', () => {
  const r = lireNiveauCoros({ data: { fitness: { vo2max: 61.2, thresholdPace: 225, thresholdHr: 172 } } }, '');
  assert.deepEqual(r, { vo2max: 61.2, seuilAllure: 225, seuilFc: 172 });
});

test('COROS : lues dans le texte quand la réponse est du texte', () => {
  const r = lireNiveauCoros({ _text: 'x' }, 'Current fitness\nVO2max: 58\nThreshold pace: 3:52 /km\nThreshold heart rate: 171 bpm');
  assert.deepEqual(r, { vo2max: 58, seuilAllure: 232, seuilFc: 171 });
});

test('COROS : valeurs absentes ou impossibles ignorées', () => {
  assert.deepEqual(lireNiveauCoros({ vo2max: 4, thresholdPace: 50 }, ''), { vo2max: null, seuilAllure: null, seuilFc: null });
});

test('Garmin : dernière VO2max de course avec sa date', () => {
  const j = [{ generic: { calendarDate: '2026-12-01', vo2MaxPreciseValue: 57.4 } }, { generic: { calendarDate: '2026-12-15', vo2MaxValue: 58 } }, { generic: { calendarDate: '2026-12-16' } }];
  assert.deepEqual(lireVo2Garmin(j), { vo2max: 58, date: '2026-12-15' });
  assert.equal(lireVo2Garmin([]), null);
});
