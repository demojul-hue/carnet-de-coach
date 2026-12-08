// Bug du 8 déc. 2026 : 10 km prévu en 55 min, puis en 26:14 après l'envoi d'une seule activité (vélo enregistré en course
// ou GPS qui saute). Les efforts invraisemblables à côté du reste ne fixent plus le niveau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { meilleursTemps, activitesAberrantes } from '../src/core/resume.ts';
import { merge, vdotOf } from '../src/core/engine.ts';

const DAY = 864e5, now = Date.UTC(2026, 11, 8);
// coureur à environ 55 min au 10 km : 12 sorties de 10 km à 5:40–6:00/km, meilleurs 5 km vers 27 min
const sorties = Array.from({ length: 12 }, (_, i) => ({ date: now - (i + 1) * 5 * DAY, km: 10, mov: 3420 + i * 10, best: { 1500: 480 + i, 5000: 1640 + i * 5, 10000: 3420 + i * 10 } }));
const velo = { date: now - 2 * DAY, km: 30, mov: 4720, best: { 1500: 200, 5000: 690, 10000: 1574, 21097.5: 3320 } }; // 10 km en 26:14

test('une activité invraisemblable ne donne pas de meilleur temps', () => {
  const runs = [...sorties, velo];
  assert.ok(activitesAberrantes(runs).has(velo));
  const p10 = meilleursTemps(runs).find((p) => p.m === 10000)!;
  assert.equal(p10.s, 3420);
});

test('une vraie course au-dessus des footings reste, même sans meilleurs efforts (archive Strava)', () => {
  const foot = Array.from({ length: 20 }, (_, i) => ({ date: now - (i + 2) * 3 * DAY, km: 10, mov: 2900 + i * 5 })); // footings à 4:50/km
  const course = { date: now - DAY, km: 10, mov: 2040 }; // 10 km en 34:00 (VDOT ≈ 61)
  assert.ok(!activitesAberrantes([...foot, course]).has(course));
});

test('une vraie course un peu au-dessus de l’entraînement reste', () => {
  const course = { date: now - DAY, km: 10, mov: 3120, best: { 5000: 1540, 10000: 3120 } }; // 52 min, ≈ +3 points
  const runs = [...sorties, course];
  assert.ok(!activitesAberrantes(runs).has(course));
  assert.equal(meilleursTemps(runs).find((p) => p.m === 10000)!.s, 3120);
});

test('moteur : un temps mesuré bien au-dessus du niveau du plan en cours est écarté', () => {
  const perfs = [{ m: 10000, s: 1574, year: 2026, month: 12 }, { m: 5000, s: 690, year: 2026, month: 12 }];
  const sans = merge({ now, watch: { perfs }, declared: {} });
  assert.ok(sans.profile.vdot > 70); // sans niveau connu, rien ne permet de l'écarter ici
  const avec = merge({ now, watch: { perfs: [...perfs, { m: 1500, s: 480, year: 2026, month: 11 }] }, declared: { niveauConnu: Math.round(vdotOf(10000, 3300)) } });
  assert.ok(!(avec.profile.vdot > 45), String(avec.profile.vdot));
  assert.ok(avec.warn.some((w) => /erreur de mesure/.test(w)));
});
