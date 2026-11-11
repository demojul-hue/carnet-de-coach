import test from 'node:test';
import assert from 'node:assert/strict';
import { deroule, depuisBlocs, estime, totalS, allure, annonce, alerte, bilan, pasGps } from '../src/core/guide.ts';
import type { Etape } from '../src/core/fitwkt.ts';

const seuil: Etape[] = [
  { kind: 'warmup', label: 'Échauffement', distanceM: 1500, paceLow: 340, paceHigh: 370 },
  { kind: 'repeat', label: 'Seuil', reps: 3, steps: [{ kind: 'active', label: 'Seuil', durationS: 600, paceLow: 274, paceHigh: 280 }, { kind: 'recovery', label: 'Récupération', durationS: 60 }] },
  { kind: 'cooldown', label: 'Retour au calme', distanceM: 1500, paceLow: 340, paceHigh: 370 },
];

test('déroulé : répétitions à plat, numérotées, sans récupération après la dernière', () => {
  const p = deroule(seuil);
  assert.deepEqual(p.map((x) => x.genre), ['echauffement', 'effort', 'recup', 'effort', 'recup', 'effort', 'retour']);
  assert.deepEqual(p.map((x) => x.rep?.join('/') ?? ''), ['', '1/3', '', '2/3', '', '3/3', '']);
  assert.deepEqual(p[1].allure, [274, 280]);
  assert.equal(estime(p[0]), Math.round(1.5 * 355));
  assert.equal(totalS(p), 2 * Math.round(1.5 * 355) + 3 * 600 + 2 * 60);
  assert.deepEqual(deroule([{ kind: 'active', label: 'Vide', distanceM: 0 }]), []);
});

test('course-marche du débutant', () => {
  const p = depuisBlocs([{ type: 'marche', min: 5 }, { type: 'course', min: 1 }, { type: 'marche', min: 2 }, { type: 'course', min: 1 }, { type: 'marche', min: 5 }]);
  assert.equal(p.length, 5); assert.deepEqual(p[3].rep, [2, 2]); assert.equal(p[0].dureeS, 300);
  assert.deepEqual(annonce(p[1]), ['Course 1 sur 2', '1 minute, tranquille : tu dois pouvoir parler']);
  assert.deepEqual(annonce(p[2]), ['Marche', '2 minutes pour récupérer']);
});

test('voix : annonces, alertes, bilan', () => {
  const p = deroule(seuil);
  assert.equal(allure(277), '4:37');
  assert.deepEqual(annonce(p[1]), ['Seuil 1 sur 3', '10 minutes', 'Allure 4:37 du kilomètre']);
  assert.deepEqual(annonce(p[0]), ['Échauffement', '1,5 kilomètre', 'Allure entre 5:40 et 6:10']);
  assert.deepEqual(annonce(p[2]), ['Récupération', '1 minute', 'Récupère en trottinant']);
  assert.deepEqual(alerte(p[1], p[2], 60), ['Encore 1 minute']);
  assert.deepEqual(alerte(p[1], p[2], 10), ['Dans 10 secondes : récupération']);
  assert.equal(alerte(p[2], p[3], 60), null); // une minute de récup : pas d'« encore 1 minute »
  assert.deepEqual(alerte(p[6], null, 10), ['Plus que 10 secondes']);
  assert.deepEqual(alerte(p[0], p[1], 200, true), ['Encore 200 mètres']);
  assert.equal(alerte(p[0], p[1], 300, true), null);
  assert.deepEqual(bilan(p, 7, 3000, 9500), ['Séance terminée', '50 minutes, 9,5 kilomètres', 'Toutes les étapes faites, bravo']);
  assert.deepEqual(bilan(p, 3, 1200, null), ['Séance terminée', '20 minutes', '3 étapes sur 7']);
});

test('distance GPS : positions imprécises, immobiles ou impossibles écartées', () => {
  const a = { lat: 50, lon: 5, t: 0, acc: 5 };
  assert.deepEqual(pasGps(null, a), { d: 0, garde: true });
  const b = { lat: 50.0001, lon: 5, t: 5000, acc: 5 }; const r = pasGps(a, b); assert.ok(r.garde && Math.abs(r.d - 11.1) < 0.2);
  assert.equal(pasGps(a, { ...b, acc: 60 }).garde, false);
  assert.equal(pasGps(a, { lat: 50.00002, lon: 5, t: 5000, acc: 5 }).garde, false);
  assert.equal(pasGps(a, { lat: 50.001, lon: 5, t: 5000, acc: 5 }).garde, false); // 111 m en 5 s
});
