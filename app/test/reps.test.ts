import test from 'node:test';
import assert from 'node:assert/strict';
import { repsDeTours, repsDuFlux } from '../src/core/reps.ts';

test('Répétitions d’après les tours : 8 × 400 m sur piste, échauffement et récupérations', () => {
  const laps = [{ t: 900, d: 2600 }]; // échauffement
  for (let i = 0; i < 8; i++) { laps.push({ t: 82 + (i === 7 ? 3 : 0), d: 400 }); if (i < 7) laps.push({ t: 90, d: 200 }); }
  laps.push({ t: 600, d: 1700 });
  const r = repsDeTours(laps)!;
  assert.equal(r.source, 'tours'); assert.equal(r.reps.length, 8); assert.equal(r.reps[0].d, 400); assert.equal(r.recs.length, 7); assert.equal(r.recs[0], 90);
  // tours automatiques au kilomètre, tous à la même vitesse : pas de répétitions
  assert.equal(repsDeTours(Array.from({ length: 10 }, (_, i) => ({ t: 330 + (i % 3) * 4, d: 1000 }))), null);
});

test('Répétitions d’après la vitesse seconde par seconde : 6 × 2 min', () => {
  const t: number[] = [], d: number[] = [], h: number[] = []; let x = 0, s = 0;
  const bloc = (dur: number, v: number, hr: number) => { for (let i = 0; i < dur; i++) { t.push(s++); x += v; d.push(x); h.push(hr); } };
  bloc(600, 2.9, 135); for (let i = 0; i < 6; i++) { bloc(120, 4.6, 172); bloc(90, 2.2, 140); } bloc(400, 2.8, 130);
  const r = repsDuFlux(t, d, h)!;
  assert.equal(r.source, 'vitesse'); assert.equal(r.reps.length, 6);
  assert.ok(Math.abs(r.reps[0].v - 4.6) < 0.15, `vitesse ${r.reps[0].v}`); assert.ok(r.reps[0].t >= 105 && r.reps[0].t <= 125, `durée ${r.reps[0].t}`); assert.equal(r.reps[0].hr, 172);
  // footing régulier : rien
  const t2 = Array.from({ length: 2400 }, (_, i) => i); const d2 = t2.map((i) => i * 3 + Math.sin(i / 30) * 4);
  assert.equal(repsDuFlux(t2, d2, t2.map(() => 140)), null);
});
