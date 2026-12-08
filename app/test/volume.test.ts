import test from 'node:test';
import assert from 'node:assert/strict';
import { volumeAnnee } from '../src/core/resume.ts';
import { volumePropose } from '../src/core/planrules.ts';

const DAY = 864e5, now = Date.UTC(2026, 11, 6);
const semaines = (kms: number[]) => kms.flatMap((km, i) => [{ date: now - (i * 7 + 2) * DAY, km: km / 2 }, { date: now - (i * 7 + 5) * DAY, km: km / 2 }]);

test('volume des 12 derniers mois : moyenne et meilleure moyenne sur 8 semaines', () => {
  const kms = Array.from({ length: 52 }, (_, i) => (i >= 8 && i < 16 ? 90 : 60)); // 8 semaines à 90 il y a 2 à 4 mois
  const v = volumeAnnee(semaines(kms), now)!;
  assert.equal(v.sem, 52); assert.equal(v.haut, 90); assert.ok(Math.abs(v.moy - (90 * 8 + 60 * 44) / 52) <= 1);
  // le même bloc à 90 km il y a 8 à 10 mois compte à 90 %
  const vieux = volumeAnnee(semaines(Array.from({ length: 52 }, (_, i) => (i >= 34 && i < 42 ? 90 : 60))), now)!;
  assert.equal(vieux.haut, 81);
  assert.equal(volumeAnnee([], now), null);
  assert.equal(volumeAnnee([{ date: now - 400 * DAY, km: 10 }], now), null, 'rien dans les 12 derniers mois');
});

test('volume des 12 derniers mois : historique court, compté depuis la première sortie', () => {
  const v = volumeAnnee(semaines([40, 40, 40]), now)!;
  assert.equal(v.sem, 3); assert.equal(v.moy, 40); assert.equal(v.haut, 40);
});

test('volume proposé : dépend de l’objectif (niveau visé, distance), jamais sous le volume actuel ni au-delà de la limite de sécurité', () => {
  const p = volumePropose({ kmNow: 75, moyAn: 70, hautAn: 85, vdot: 57, dist: 42195, secu: 120 });
  assert.ok(p.niveau > 95 && p.niveau < 110, String(p.niveau));
  assert.equal(p.conseil, p.niveau); assert.ok(p.bas < p.conseil && p.haut > p.conseil && p.haut <= 120);
  // l'historique ne bride plus la proposition : un marathon visé à VDOT 60 demande bien plus que les 30 km tenus
  const objectif = volumePropose({ kmNow: 30, moyAn: 25, hautAn: 30, vdot: 60, dist: 42195, secu: 61 });
  assert.equal(objectif.conseil, 61, 'va vers l’objectif, jusqu’à la limite de sécurité');
  const plusLent = volumePropose({ kmNow: 30, moyAn: 25, hautAn: 30, vdot: 45, dist: 10000, secu: 200 });
  const plusVite = volumePropose({ kmNow: 30, moyAn: 25, hautAn: 30, vdot: 55, dist: 10000, secu: 200 });
  assert.ok(plusVite.conseil > plusLent.conseil + 15, 'un chrono plus ambitieux demande plus de volume');
  const borne = volumePropose({ kmNow: 75, moyAn: 70, hautAn: 85, vdot: 57, dist: 42195, secu: 93 });
  assert.equal(borne.conseil, 93); assert.ok(borne.haut <= 93);
  const fort = volumePropose({ kmNow: 120, moyAn: 115, hautAn: 130, vdot: 55, dist: 21097.5, secu: 200 });
  assert.equal(fort.conseil, 120, 'un coureur qui court déjà plus que la référence de son niveau garde son volume actuel');
});
