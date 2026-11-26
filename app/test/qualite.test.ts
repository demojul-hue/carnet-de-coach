import test from 'node:test';
import assert from 'node:assert/strict';
import { qualite, qualiteAutre, typeDe } from '../src/core/qualite.ts';

const c = { paces: { E: [330, 370] as [number, number], T: 270, I: 245, R: 228 }, vdot: 52, hrMax: 190, zoneBpm: [137, 156, 165, 175], efNow: 1.5 };
const z = (a: number[]) => a.map((m) => m * 60);

test('Qualité : footing bien polarisé = productif ; zone grise = peu productif, conseil sur le cardio', () => {
  const ok = qualite({ km: 10, mov: 3500, z: z([20, 36, 2, 0, 0]) }, c);
  assert.equal(ok.type, 'footing'); assert.equal(ok.verdict, 'productive'); assert.match(ok.plus[0], /zones 1–2/); assert.match(ok.conseil, /Rien à changer/);
  const gris = qualite({ km: 10, mov: 3200, z: z([5, 20, 25, 3, 0]) }, c);
  assert.equal(gris.verdict, 'peu productive'); assert.match(gris.moins.join(' '), /zone grise/); assert.match(gris.conseil, /sous 156 bpm/);
});

test('Qualité : sortie longue, découplage, gestion et glucides', () => {
  const sp = Array.from({ length: 20 }, (_, i) => 350 + (i >= 10 ? 25 : 0));
  const q = qualite({ km: 20, mov: 7300, z: z([40, 75, 6, 0, 0]), dec: 0.09, splits: sp }, c);
  assert.equal(q.type, 'longue'); assert.match(q.moins.join(' '), /Découplage cardio\/allure de 9 %/); assert.match(q.moins.join(' '), /Deuxième moitié 7 % plus lente/);
  assert.match(q.conseil, /30 à 60 g de glucides/); assert.ok(q.src.includes('jeukendrup2014'));
  assert.match(qualite({ km: 18, mov: 6300, z: z([30, 70, 4, 0, 0]), dec: 0.02 }, c).plus.join(' '), /endurance tient/);
});

test('Qualité : fractionné, stimulus VO2max, trop vite, récupération cardiaque', () => {
  const r = { km: 10, mov: 3000, z: z([15, 15, 8, 6, 6]), mms: { '180': 1000 / 243, '300': 1000 / 248 }, hrr: [30, 28] };
  assert.equal(typeDe(r, c), 'fractionne');
  const q = qualite(r, c); assert.equal(q.verdict, 'productive'); assert.match(q.plus.join(' '), /12 min en zones 4–5/); assert.match(q.plus.join(' '), /redescend de 29 bpm/);
  const vite = qualite({ ...r, mms: { '180': 1000 / 215, '300': 1000 / 232 } }, c);
  assert.match(vite.moins.join(' '), /plus la vitesse que le VO2max/); assert.match(vite.conseil, /4:05\/km/);
});

test('Qualité : seuil régulier, course gérée, sans fichier, autres sports', () => {
  const s = qualite({ km: 10, mov: 2750, z: z([5, 8, 15, 12, 0]), splits: [272, 270, 271, 269, 270, 272, 271, 270, 269, 271] }, c);
  assert.equal(s.type, 'seuil'); assert.match(s.plus.join(' '), /très réguliers/); assert.match(s.plus.join(' '), /27 min en zones 3–4/);
  const co = qualite({ km: 10, mov: 2500, vd: 52.5, splits: [252, 250, 249, 251, 250, 249, 248, 247, 246, 244] }, c);
  assert.equal(co.type, 'course'); assert.match(co.plus.join(' '), /très bien gérée/);
  assert.match(qualite({ km: 8, mov: 2900, hrAvg: 150 }, c).limite!, /Détail limité/);
  assert.match(qualiteAutre({ sport: 'swim', km: 2, mov: 2300 }, { css: 112 }).plus[0], /CSS/);
  assert.match(qualiteAutre({ sport: 'bike', km: 40, mov: 6000, hrAvg: 160 }, { hrMax: 190 }).moins[0], /zone grise/);
});

test('Qualité : fractionné sur piste jugé sur les répétitions, pas sur les zones cardiaques', () => {
  const rep = (t: number) => ({ d: 400, t, v: 400 / t, hr: 168 });
  const piste = { km: 9, mov: 3300, z: z([20, 25, 10, 0, 0]), reps: { reps: [88, 89, 88, 90, 89, 88, 89, 95].map(rep), recs: Array(7).fill(90), source: 'tours' as const } };
  const q = qualite(piste, c);
  assert.equal(q.type, 'fractionne', 'pas un footing en zone grise');
  assert.match(q.plus[0], /8 × 400 m en 1:29 de moyenne, à 3:42\/km/);
  assert.match(q.plus.join(' '), /zone vitesse/); assert.match(q.moins.join(' '), /faibli/); assert.match(q.limite!, /n’a pas le temps de monter/);
  assert.ok(!/zone grise|zones 1–2/.test([...q.plus, ...q.moins].join(' ')));
  const vite = qualite({ ...piste, reps: { ...piste.reps, reps: Array(8).fill(0).map(() => rep(80)), recs: Array(7).fill(60) } }, c);
  assert.match(vite.moins.join(' '), /plus rapides que ton allure vitesse/); assert.match(vite.moins.join(' '), /courtes pour de la vitesse/); assert.match(vite.conseil, /3:48\/km/);
  // 5 × 1000 m en 4:03 : VO2max, récupérations de 3 min
  const km = qualite({ km: 11, mov: 3600, reps: { reps: Array(5).fill(0).map(() => ({ d: 1000, t: 243, v: 1000 / 243, hr: 176 })), recs: [180, 180, 180, 180], source: 'tours' } }, c);
  assert.match(km.plus.join(' '), /zone VO2max/); assert.match(km.plus.join(' '), /20 min de travail/);
});

test('Qualité : séance prévue ou nommée « piste » reconnue comme fractionné même sans répétitions', () => {
  const r = { km: 9, mov: 3300, z: z([20, 25, 10, 0, 0]) };
  assert.equal(typeDe(r, c), 'footing');
  assert.equal(typeDe(r, { ...c, prevu: { k: 'Q', title: 'Séance sur piste', det: '10 × 400 m' } }), 'fractionne');
  assert.equal(typeDe({ ...r, name: 'Track Run' }, c), 'fractionne');
  assert.match(qualite({ ...r, name: 'Piste' }, c).limite!, /tours \(lap\)/);
});

test('Bloc au seuil au milieu d’un footing : seuil, pas course ; vraie course : course', () => {
  // 14 km en 70 min dont 20 min au seuil (4:28/km) : le meilleur effort ne couvre qu'une partie de la sortie
  const bloc = { km: 14, mov: 4200, vd: 51.5, perf: { d: 4480 }, mms: { '60': 1000 / 255, '180': 1000 / 262, '600': 1000 / 266, '1200': 1000 / 268 } };
  assert.equal(typeDe(bloc, c), 'seuil');
  const course = { km: 10.2, mov: 2560, vd: 52, perf: { d: 10000, whole: false }, mms: { '60': 1000 / 240, '180': 1000 / 248, '600': 1000 / 250, '1200': 1000 / 251 } };
  assert.equal(typeDe(course, c), 'course');
});

import { pourquoi } from '../src/core/qualite.ts';
test('pourquoi : les raisons principales du verdict', () => {
  assert.deepEqual(pourquoi({ verdict: 'productive', plus: ['14 min près de la VO2max.', 'Bonne gestion.'], moins: [] }), { ok: ['14 min près de la VO2max.'], ko: [] });
  assert.deepEqual(pourquoi({ verdict: 'correcte', plus: ['Bon volume.'], moins: ['Allure trop rapide pour un footing.'] }), { ok: ['Bon volume.'], ko: ['Allure trop rapide pour un footing.'] });
  assert.deepEqual(pourquoi({ verdict: 'peu productive', plus: ['Régulier.'], moins: ['Trop court.', 'Cardio trop haut.', 'X'] }), { ok: [], ko: ['Trop court.', 'Cardio trop haut.'] });
});
