import test from 'node:test';
import assert from 'node:assert/strict';
import { recupComplete, quand, TSB_PRET } from '../src/core/recup.ts';
import { dispo } from '../src/core/dispo.ts';

test('récupération : seuil cohérent avec la disponibilité (« Prêt » à 70)', () => {
  assert.equal(dispo({ tsb: TSB_PRET + 0.01 }).verdict, 'pret');
  assert.notEqual(dispo({ tsb: TSB_PRET - 0.5 }).verdict, 'pret');
});

test('récupération : déjà frais, dans un jour ou deux, ou plus de 7 jours (rien de promis)', () => {
  const now = Date.UTC(2026, 11, 6, 12);
  assert.deepEqual(recupComplete({ ctl: 50, atl: 48, depuis: now }), { deja: true, t: now, heures: 0 });
  const r = recupComplete({ ctl: 60, atl: 75, depuis: now });
  assert.ok(!r.deja && r.heures! > 24 && r.heures! < 48, String(r.heures));
  const tsb = 60 * Math.exp(-r.heures! / 24 / 42) - 75 * Math.exp(-r.heures! / 24 / 7);
  assert.ok(tsb >= TSB_PRET);
  assert.equal(recupComplete({ ctl: 10, atl: 400, depuis: now }).t, null);
  assert.equal(recupComplete({ ctl: NaN, atl: 1, depuis: now }).t, null);
});

test('récupération : moment lisible', () => {
  const now = new Date(2026, 11, 6, 10).getTime();
  assert.equal(quand(new Date(2026, 11, 6, 17, 40).getTime(), now), 'aujourd’hui vers 18 h');
  assert.equal(quand(new Date(2026, 11, 7, 7, 10).getTime(), now), 'demain vers 7 h');
  assert.equal(quand(new Date(2026, 11, 9, 14, 0).getTime(), now), 'mercredi vers 14 h');
});
