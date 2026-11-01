import test from 'node:test';
import assert from 'node:assert/strict';
import { debrief } from '../src/core/debrief.ts';

const paces = { E: [330, 370] as [number, number], T: 270, I: 245, R: 230 };
const T0 = Date.UTC(2026, 9, 5);

test('Débrief : footing respecté', () => {
  const d = debrief({ date: T0, km: 10, mov: 3500, hrAvg: 140 }, { k: 'E', title: 'Footing', det: '10 km facile', km: 10 }, { paces, hrMax: 190 });
  assert.equal(d.ton, 'ok'); assert.match(d.bien.join(' '), /Distance respectée/); assert.match(d.effet, /Rien à changer/);
});

test('Débrief : footing trop rapide et cardio haut', () => {
  const d = debrief({ date: T0, km: 10, mov: 3000, hrAvg: 170 }, { k: 'E', title: 'Footing', det: '10 km facile', km: 10 }, { paces, hrMax: 190 });
  assert.equal(d.ton, 'attention'); assert.match(d.derive.join(' '), /Trop rapide/); assert.match(d.derive.join(' '), /Cardio/); assert.match(d.effet, /Ralentis/);
});

test('Débrief : séance de qualité plus rapide que la cible annonce l’ajustement du plan dynamique', () => {
  const q = { k: 'Q' as const, title: 'Seuil', det: '2 km d’échauffement, 4 × 5 min à 4:30/km, récup. 1 min', km: 10 };
  const d = debrief({ date: T0, km: 10, mov: 2800, mms: { '300': 1000 / 255 } }, q, { paces });
  assert.match(d.bien.join(' '), /plus rapides/); assert.match(d.effet, /1 % plus rapide/);
  const lent = debrief({ date: T0, km: 10, mov: 2800, mms: { '300': 1000 / 285 } }, q, { paces });
  assert.match(lent.derive.join(' '), /plus lentes/); assert.match(lent.effet, /répétition de moins/);
});

test('Débrief : séance trop courte, jour de repos couru, sortie hors plan', () => {
  assert.match(debrief({ date: T0, km: 4, mov: 1400 }, { k: 'L', title: 'Sortie longue', det: '20 km', km: 20 }, { paces }).effet, /manquée/);
  assert.equal(debrief({ date: T0, km: 5, mov: 1700 }, { k: 'X', title: 'Repos', det: '', km: 0 }, { paces }).ton, 'attention');
  assert.equal(debrief({ date: T0, km: 5, mov: 1700 }, null, { paces }).titre, 'Sortie hors plan');
});
