import test from 'node:test';
import assert from 'node:assert/strict';
import { partLongue, plafondVolume, profilQualite, echauffement, kmFootingMin } from '../src/core/planrules.ts';

test('Sortie longue : sa part du volume dépend du nombre de sorties (40 % à 3 sorties, 27 % à 5 et plus)', () => {
  assert.ok(Math.abs(partLongue(3, 'développement', 10000) - 0.383) < 0.01);
  assert.ok(Math.abs(partLongue(4, 'développement', 10000) - 0.30) < 0.01);
  assert.equal(partLongue(5, 'développement', 21097.5), 0.27); assert.equal(partLongue(7, 'développement', 42195), 0.27);
});

test('Sortie longue : plus grande en préparation marathon, plus petite à l’affûtage', () => {
  assert.ok(partLongue(6, 'spécifique', 42195) >= 0.32); assert.ok(partLongue(6, 'affûtage', 42195) <= 0.24);
  assert.ok(partLongue(3, 'affûtage', 10000) < partLongue(3, 'développement', 10000));
});

test('Volume : le plafond monte avec le nombre de semaines de travail, jusqu’à +30 % de ta meilleure moyenne', () => {
  const p = (n: number) => plafondVolume({ cap0: 30, best: 30, peak: 1.5, semainesTravail: n });
  assert.ok(p(2) < p(6) && p(6) < p(12)); assert.ok(p(12) <= 30 * 1.3 + 1e-9);
  assert.ok(p(0) >= 30);                       // jamais sous le volume actuel
  assert.ok(p(12) <= 30 * 1.6);                // ni plus de 60 % au-dessus du volume actuel
  assert.ok(plafondVolume({ cap0: 90, best: 95, peak: 1.5, semainesTravail: 12 }) < 95 * 1.28, 'à très haut volume, la marge est plus étroite');
});

test('Volume : le facteur propre à la distance (marathon > 10 km) joue aussi', () => {
  assert.ok(plafondVolume({ cap0: 50, best: 55, peak: 1.2, semainesTravail: 8 }) >= plafondVolume({ cap0: 50, best: 55, peak: 1.0, semainesTravail: 8 }));
});

test('Niveau du coureur : débutant sous 25 km/sem ou VDOT < 35, confirmé à 70 km et 5 sorties ou plus', () => {
  assert.equal(profilQualite({ Wk: 17, nRuns: 3, vdot: 30.5 }), 'debutant');
  assert.equal(profilQualite({ Wk: 40, nRuns: 5, vdot: 33 }), 'debutant');
  assert.equal(profilQualite({ Wk: 33, nRuns: 4, vdot: 48 }), 'regulier');
  assert.equal(profilQualite({ Wk: 96, nRuns: 7, vdot: 53 }), 'confirme');
  assert.equal(profilQualite({ Wk: 90, nRuns: 3, vdot: 53 }), 'regulier');
});

test('Échauffement + retour au calme : 3 km au minimum, 6 km au maximum, proportionnel entre les deux', () => {
  assert.equal(echauffement(17), 3); assert.equal(echauffement(40), 3); assert.ok(Math.abs(echauffement(60) - 4.2) < 1e-9); assert.equal(echauffement(100), 6);
});

test('Footing : jamais moins de 3 km, jamais de sortie supprimée faute de kilomètres', () => {
  assert.equal(kmFootingMin(3.4), 3.4); assert.equal(kmFootingMin(1.2), 3); assert.equal(kmFootingMin(NaN), 3);
});

import { volumeCible, plafondAvecCible } from '../src/core/planrules.ts';
test('Volume de référence : selon la distance, le niveau et le nombre de sorties', () => {
  assert.equal(volumeCible({ dist: 42195, vdot: 45, nRuns: 5 }), 65);
  assert.equal(volumeCible({ dist: 21097.5, vdot: 45, nRuns: 5 }), 52);
  assert.equal(volumeCible({ dist: 10000, vdot: 45, nRuns: 5 }), 40);
  assert.ok(volumeCible({ dist: 42195, vdot: 55, nRuns: 6 }) > 75);
  assert.ok(volumeCible({ dist: 42195, vdot: 35, nRuns: 5 }) < 52);
  assert.equal(volumeCible({ dist: 42195, vdot: 50, nRuns: 3 }), 47, '3 sorties par semaine : 47 km au plus');
  assert.equal(volumeCible({ dist: 1500, vdot: 50, nRuns: 5 }), 0, 'demi-fond : pas de cible de volume');
  assert.ok(volumeCible({ dist: 62000, vdot: 45, nRuns: 6 }) > 65, 'trail (km-effort) au-delà du marathon');
});
test('Plafond avec cible : relevé, mais pas au-delà de 1,7 × l’actuel + 10 km', () => {
  assert.equal(plafondAvecCible(40, 65, 30), 61);
  assert.equal(plafondAvecCible(40, 45, 30), 45);
  assert.equal(plafondAvecCible(70, 65, 50), 70, 'jamais en dessous du plafond habituel');
});
