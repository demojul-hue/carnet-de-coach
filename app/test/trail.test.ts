import test from 'node:test';
import assert from 'node:assert/strict';
import { kmEffort, distanceEffort, trailValide, categorie, libelleTrail, adapterSemaineV2, FORMATS, longueMax } from '../src/core/trail.ts';

test('trail : km-effort ITRA = km + D+/100', () => {
  assert.equal(kmEffort({ km: 42, dplus: 2000 }), 62);
  assert.equal(distanceEffort({ km: 25, dplus: 1000 }), 35000);
  assert.equal(categorie({ km: 42, dplus: 2000 }), 'M');
  assert.equal(categorie({ km: 12, dplus: 400 }), 'XS');
  assert.equal(categorie({ km: 170, dplus: 10000 }), 'XXL');
  assert.equal(longueMax({ km: 110, dplus: 6000 }), 360); // 6 h dès 120 km-effort (revue coach des 500 plans)
  assert.equal(longueMax({ km: 42, dplus: 2000 }), 240);
  assert.equal(FORMATS.length, 5);
});

test('trail : saisie vérifiée (virgule, bornes)', () => {
  assert.deepEqual(trailValide({ km: '23,5', dplus: '1 200' }), { km: 23.5, dplus: 1200 });
  assert.equal(trailValide({ km: 2, dplus: 100 }), null);
  assert.equal(trailValide({ km: 30, dplus: -5 }), null);
  assert.equal(trailValide(null), null);
  assert.match(libelleTrail({ km: 30, dplus: 1500 }), /^Trail 30 km · 1[\s  ]?500 m D\+$/);
});

// semaine au format du moteur V2 (core/engine.ts) : sortie longue le dimanche, course, footings
const jour = (f: string, t: string, km: number, sec = km * 360) => ({ f, t, km, sec, spec: { seq: [{ k: 'run', km }] } });
const semaine = () => [jour('r', 'Repos', 0), jour('v', 'Côtes longues 6 × 4 min', 10), jour('e', 'Endurance fondamentale', 9), jour('r', 'Repos', 0), jour('e', 'Footing de récupération', 7), jour('r', 'Repos', 0), jour('l', 'Sortie longue', 24, 24 * 380)];

test('trail V2 : sortie longue sur sentier avec du D+, de plus en plus proche de la course en spécifique', () => {
  const t = { km: 25, dplus: 1000 };
  const dev = adapterSemaineV2(semaine(), { t, ph: 1, light: false, prog: 0, w: 5 });
  // 24 km-effort à 40 m/km → 24 / 1,4 ≈ 17 km réels × 40 × 0,6 ≈ 411 → 400 m (0,4 avant la revue des 500 plans)
  assert.equal(dev[6].dplus, 400); assert.match(dev[6].t, /^Sortie longue en terrain vallonné · 2 h 30 · 400 m D\+$/);
  const spe = adapterSemaineV2(semaine(), { t, ph: 2, light: false, prog: 1, w: 9 });
  assert.equal(spe[6].dplus, 1050); // × 1,5 la pente de la course en fin de spécifique
  const leg = adapterSemaineV2(semaine(), { t, ph: 2, light: true, prog: 1, w: 10 });
  assert.equal(leg[6].dplus, 700);
});

test('trail V2 : descentes une semaine sur deux en spécifique, à la fin d’un footing s’il n’y a pas de séance de descentes', () => {
  const t = { km: 42, dplus: 2000 };
  assert.match(adapterSemaineV2(semaine(), { t, ph: 2, light: false, prog: 0.5, w: 8 })[2].t, /4 descentes de 1 min/);
  assert.doesNotMatch(adapterSemaineV2(semaine(), { t, ph: 2, light: false, prog: 0.5, w: 9 })[2].t, /descentes/);
  assert.doesNotMatch(adapterSemaineV2(semaine(), { t, ph: 2, light: false, prog: 0.5, w: 8 })[4].t, /descentes/, 'pas le footing de récupération');
});

test('trail V2 : jour de course sous son vrai nom et sa vraie distance', () => {
  const d = adapterSemaineV2([{ f: 'race', t: '62 km', km: 62, sec: 22000, spec: { seq: [] } }], { t: { km: 42, dplus: 2000 }, ph: 3, light: false, prog: 0 });
  assert.equal(d[0].t, libelleTrail({ km: 42, dplus: 2000 })); assert.equal(d[0].km, 42); assert.equal(d[0].dplus, 2000);
});
