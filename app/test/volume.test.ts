import test from 'node:test';
import assert from 'node:assert/strict';
import { volume6Mois } from '../src/core/resume.ts';
import { volumePropose } from '../src/core/planrules.ts';

const DAY = 864e5, now = Date.UTC(2026, 11, 6);
const semaines = (kms: number[]) => kms.flatMap((km, i) => [{ date: now - (i * 7 + 2) * DAY, km: km / 2 }, { date: now - (i * 7 + 5) * DAY, km: km / 2 }]);

test('volume des 6 derniers mois : moyenne et meilleure moyenne sur 8 semaines', () => {
  const kms = Array.from({ length: 26 }, (_, i) => (i >= 8 && i < 16 ? 90 : 60)); // 8 semaines à 90 il y a 2 à 4 mois
  const v = volume6Mois(semaines(kms), now)!;
  assert.equal(v.sem, 26); assert.equal(v.haut, 90); assert.ok(Math.abs(v.moy - (90 * 8 + 60 * 18) / 26) <= 1);
  assert.equal(volume6Mois([], now), null);
  assert.equal(volume6Mois([{ date: now - 300 * DAY, km: 10 }], now), null, 'rien dans les 6 derniers mois');
});

test('volume des 6 derniers mois : historique court, compté depuis la première sortie', () => {
  const v = volume6Mois(semaines([40, 40, 40]), now)!;
  assert.equal(v.sem, 3); assert.equal(v.moy, 40); assert.equal(v.haut, 40);
});

test('volume proposé : va vers le niveau, sans dépasser +25 % de ce qui a été tenu ni la limite de sécurité', () => {
  const p = volumePropose({ kmNow: 75, moy6m: 70, haut6m: 85, vdot: 57, dist: 42195, secu: 120 });
  assert.ok(p.niveau > 95 && p.niveau < 110, String(p.niveau));
  assert.equal(p.conseil, p.niveau); assert.ok(p.bas < p.conseil && p.haut > p.conseil && p.haut <= 120);
  const prudent = volumePropose({ kmNow: 30, moy6m: 25, haut6m: 30, vdot: 60, dist: 42195, secu: 61 });
  assert.equal(prudent.conseil, Math.round(30 * 1.25), 'pas plus de +25 % au-dessus de ce qui a été tenu');
  const borne = volumePropose({ kmNow: 75, moy6m: 70, haut6m: 85, vdot: 57, dist: 42195, secu: 93 });
  assert.equal(borne.conseil, 93); assert.ok(borne.haut <= 93);
  const fort = volumePropose({ kmNow: 120, moy6m: 115, haut6m: 130, vdot: 55, dist: 21097.5, secu: 200 });
  assert.equal(fort.conseil, 130, 'un coureur qui court déjà plus que la référence de son niveau garde son volume');
});
