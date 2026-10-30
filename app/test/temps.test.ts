import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHMS, fmtHMS, lireCible } from '../src/core/temps.ts';

test('Temps : les écritures usuelles', () => {
  assert.equal(parseHMS('1:12:00'), 4320); assert.equal(parseHMS('1.12.00'), 4320); assert.equal(parseHMS('11200'), 4320);
  assert.equal(parseHMS('38:30'), 2310); assert.equal(parseHMS('1h12'), 4320); assert.equal(parseHMS(''), null); assert.equal(parseHMS('abc'), null);
  assert.equal(fmtHMS(4320), '1:12:00'); assert.equal(fmtHMS(1920), '32:00');
});

test('Temps visé : minutes et secondes pour un 10 km', () => {
  assert.equal(lireCible('32:00', 10000), 1920);
  assert.equal(lireCible('28:30', 10000), 1710);
});

test('Temps visé : « 32:00:00 » pour un 10 km était lu comme 32 heures ; on comprend 32 min', () => {
  assert.equal(lireCible('32:00:00', 10000), 1920);
});

test('Temps visé : heures et minutes quand le temps est long', () => {
  assert.equal(lireCible('1:30', 21097.5), 5400);
  assert.equal(lireCible('3:30', 42195), 12600);
  assert.equal(lireCible('1:12:00', 21097.5), 4320);
  assert.equal(lireCible('1.12.00', 21097.5), 4320);
  assert.equal(lireCible('11200', 21097.5), 4320);
});

test('Temps visé : un temps impossible pour la distance est refusé, pas deviné', () => {
  assert.equal(lireCible('2:00:00', 5000), null);       // 24 min/km
  assert.equal(lireCible('32:00:00', 42195), null);     // ni 32 h ni 32 min ne font un marathon
  assert.equal(lireCible('0:10', 10000), null);         // 1 s/km
  assert.equal(lireCible('', 10000), null); assert.equal(lireCible('abc', 10000), null);
});

test('Temps visé : sans distance connue, on garde la lecture simple', () => {
  assert.equal(lireCible('32:00', 0), 1920); assert.equal(lireCible('32:00', NaN), 1920);
});
