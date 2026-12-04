import test from 'node:test';
import assert from 'node:assert/strict';
import { nolioVersPlan } from '../src/v2/nolio.ts';

test('Nolio → plan V2 : séances du coach à leur date, à l’identique, sans rien inventer', () => {
  const now = Date.UTC(2026, 11, 3, 10); // jeudi 3 décembre 2026
  const rows: any[] = [
    { id: 'a', date: '2026-12-03', name: 'Footing du coach', sport: 'run', km: null, min: 45 },
    { id: 'b', date: '2026-12-05', name: 'VMA 6 × 1000 m', sport: 'run', km: 12, min: 70, desc: 'Piste' },
    { id: 'c', date: '2026-12-06', name: 'Vélo souple', sport: 'bike', km: null, min: 60 },
    { id: 'd', date: '2026-12-13', name: 'Sortie longue Nolio', sport: 'run', km: 24, min: null },
  ];
  const EP = nolioVersPlan(rows, now)!;
  assert.ok(EP.nolio); assert.equal(EP.weeks.length, 2);
  const w1 = EP.weeks[0].days;
  assert.equal(w1[3].t, 'Footing du coach'); assert.equal(w1[3].sec, 2700);
  assert.equal(w1[5].f, 'q'); assert.equal(w1[5].km, 12); assert.match(w1[5].why, /Piste/);
  assert.equal(w1[6].sport, 'bike'); assert.equal(w1[6].km, 0);
  assert.equal(w1[0].f, 'r');
  assert.equal(EP.weeks[1].days[6].f, 'l'); assert.equal(EP.weeks[1].days[6].km, 24);
  assert.equal(new Date(EP.debut).getDay(), 1);
  assert.equal(nolioVersPlan([], now), null);
});
