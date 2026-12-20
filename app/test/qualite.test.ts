import test from 'node:test';
import assert from 'node:assert/strict';
import { qualite, qualiteAutre, typeDe } from '../src/core/qualite.ts';

const c = { paces: { E: [330, 370] as [number, number], T: 270, I: 245, R: 228 }, vdot: 52, hrMax: 190, zoneBpm: [137, 156, 165, 175], efNow: 1.5 };
const z = (a: number[]) => a.map((m) => m * 60);

test('Qualité : footing bien polarisé = productif ; zone grise = peu productif, conseil sur le cardio', () => {
  const ok = qualite({ capteur: 'ceinture' as const, km: 10, mov: 3500, z: z([20, 36, 2, 0, 0]) }, c);
  assert.equal(ok.type, 'footing'); assert.equal(ok.verdict, 'productive'); assert.match(ok.plus.join(' '), /zones 1–2/); assert.match(ok.conseil, /Rien à changer/);
  const gris = qualite({ capteur: 'ceinture' as const, km: 10, mov: 3200, z: z([5, 20, 25, 3, 0]) }, c);
  assert.equal(gris.verdict, 'peu productive'); assert.match(gris.moins.join(' '), /zone grise/); assert.match(gris.conseil, /5:30–6:10\/km/);
  // même footing, cardio au poignet : l'allure juge, le cardio est indicatif
  const poignet = qualite({ km: 10, mov: 3400, z: z([5, 20, 25, 3, 0]), capteur: 'poignet' }, c);
  assert.equal(poignet.verdict, 'productive'); assert.match(poignet.info.join(' '), /à titre indicatif/); assert.match(poignet.limite!, /poignet/);
});

test('Qualité : sortie longue, découplage, gestion et glucides', () => {
  const sp = Array.from({ length: 20 }, (_, i) => 350 + (i >= 10 ? 25 : 0));
  const q = qualite({ capteur: 'ceinture' as const, km: 20, mov: 7300, z: z([40, 75, 6, 0, 0]), dec: 0.09, splits: sp }, c);
  assert.equal(q.type, 'longue'); assert.match(q.moins.join(' '), /Découplage cardio\/allure de 9 %/); assert.match(q.moins.join(' '), /Deuxième moitié 7 % plus lente/);
  assert.match(q.conseil, /30 à 60 g de glucides/); assert.ok(q.src.includes('jeukendrup2014'));
  assert.match(qualite({ capteur: 'ceinture' as const, km: 18, mov: 6300, z: z([30, 70, 4, 0, 0]), dec: 0.02 }, c).plus.join(' '), /endurance tient/);
});

test('Qualité : fractionné, stimulus VO2max, trop vite, récupération cardiaque', () => {
  const r = { capteur: 'ceinture' as const, km: 10, mov: 3000, z: z([15, 15, 8, 6, 6]), mms: { '180': 1000 / 243, '300': 1000 / 248 }, hrr: [30, 28] };
  assert.equal(typeDe(r, c), 'fractionne');
  const q = qualite(r, c); assert.equal(q.verdict, 'productive'); assert.match(q.plus.join(' '), /12 min en zones 4–5/); assert.match(q.plus.join(' '), /redescend de 29 bpm/);
  const vite = qualite({ ...r, mms: { '180': 1000 / 215, '300': 1000 / 232 } }, c);
  assert.match(vite.moins.join(' '), /plus la vitesse que le VO2max/); assert.match(vite.conseil, /4:05\/km/);
});

test('Qualité : seuil régulier, course gérée, sans fichier, autres sports', () => {
  const s = qualite({ capteur: 'ceinture' as const, km: 10, mov: 2750, z: z([5, 8, 15, 12, 0]), splits: [272, 270, 271, 269, 270, 272, 271, 270, 269, 271] }, c);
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
  assert.match(q.plus[0], /8 × 400 m en 1:29 de moyenne, à 3:44\/km/);
  assert.match(q.plus.join(' '), /zone vitesse/); assert.match(q.moins.join(' '), /faibli/); assert.match(q.limite!, /n’a pas le temps de monter/);
  assert.ok(!/zone grise|zones 1–2/.test([...q.plus, ...q.moins].join(' ')));
  const vite = qualite({ ...piste, reps: { ...piste.reps, reps: Array(8).fill(0).map(() => rep(80)), recs: Array(7).fill(60) } }, c);
  assert.match(vite.moins.join(' '), /plus vite que ton allure vitesse/); assert.match(vite.moins.join(' '), /courtes pour de la vitesse/); assert.match(vite.conseil, /3:48\/km/);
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

// Analyse des sorties (20 déc. 2026, demande de judo) : jugées sur ce qui a été couru, découpées en blocs
const cj = { paces: { E: [283, 327] as [number, number], M: 222, T: 212, I: 195, R: 182 }, vdot: 63, hrMax: 190, zoneBpm: [133, 148, 162, 176] };
const somme = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

test('Analyse : 3 × 3 km au seuil jugé sur les blocs, pas sur toute la sortie', () => {
  const sp = [290, 285, 285, 212, 212, 212, 330, 212, 212, 212, 330, 212, 212, 212, 295, 300];
  const q = qualite({ km: 16, mov: somme(sp), splits: sp, z: z([10, 15, 20, 25, 2]), hrAvg: 155 }, cj);
  assert.equal(q.type, 'seuil'); assert.equal(q.verdict, 'productive');
  assert.match(q.plus[0], /3 × 3 km en 10:36 de moyenne, à 3:32\/km/); assert.match(q.plus.join(' '), /zone seuil/);
  assert.ok(!/irrégul/.test(q.moins.join(' '))); assert.equal(q.blocs!.n, 3); assert.equal(q.blocs!.zone, 'T');
});

test('Analyse : sortie longue avec 10 km à l’allure marathon en fin de sortie', () => {
  const sp = [...Array(18).fill(290), ...Array(10).fill(222)];
  const q = qualite({ km: 28, mov: somme(sp), splits: sp, z: z([25, 40, 40, 25, 0]), hrAvg: 150, dec: 0.06 }, cj);
  assert.equal(q.type, 'longue'); assert.equal(q.verdict, 'productive');
  assert.match(q.plus.join(' '), /10 km à 3:42\/km en fin de sortie, à ton allure marathon/);
  assert.match(q.plus.join(' '), /partie facile 4:50\/km/);
  // trop vite sur les blocs : point secondaire
  const sp2 = [...Array(18).fill(290), ...Array(10).fill(213)];
  const v = qualite({ km: 28, mov: somme(sp2), splits: sp2 }, cj);
  assert.equal(v.type, 'longue'); assert.match(v.moins.join(' '), /plus vite que ton allure/);
});

test('Analyse : 10 × 400 m à l’allure VO2max avec 1 min de récupération = séance VO2max, pas de la vitesse', () => {
  const reps = { reps: Array(10).fill(0).map(() => ({ d: 400, t: 78, v: 400 / 78, hr: null })), recs: Array(9).fill(60), source: 'tours' as const };
  const q = qualite({ km: 10, mov: 2900, reps }, cj);
  assert.equal(q.type, 'fractionne'); assert.equal(q.verdict, 'productive');
  assert.match(q.plus.join(' '), /zone VO2max/); assert.match(q.plus.join(' '), /Récupérations de 1:00 : bien dosées/);
});

test('Analyse : footing vallonné ramené au plat ; fin progressive reste un footing', () => {
  const h = qualite({ km: 12, mov: 3600, asc: 300, splits: [280, 320, 260, 330, 270, 310, 300, 290, 320, 270, 300, 350] }, cj);
  assert.equal(h.type, 'footing'); assert.equal(h.verdict, 'productive'); assert.match(h.plus[0], /ramenée au plat/); assert.match(h.info[0], /vallonné/);
  const sp = [...Array(8).fill(292), 245, 243];
  const p = qualite({ km: 10, mov: somme(sp), splits: sp }, cj);
  assert.equal(p.type, 'footing'); assert.match(p.info.join(' '), /footing progressif/); assert.match(p.plus[0], /partie facile 4:52\/km/);
});

test('Analyse : comparaison avec la séance comparable la plus récente', () => {
  const L = (p: number) => [{ t: 900, d: 3000 }, { t: 900, d: 900 / p * 1000 }, { t: 180, d: 500 }, { t: 900, d: 900 / p * 1000 }, { t: 600, d: 2000 }];
  const avant = { date: Date.UTC(2026, 11, 1, 12), km: 11, mov: 3480, laps: L(216) };
  const q = qualite({ date: Date.UTC(2026, 11, 15, 12), km: 11.3, mov: 3480, laps: L(212) }, { ...cj, hist: [avant] });
  assert.match(q.info.join(' '), /4 s\/km plus rapide que la séance comparable du 1 déc\. \(3:36\/km\)/);
  assert.equal(q.comparaison!.date, avant.date);
  // séance d'un autre type : pas de comparaison
  const vo2 = { date: Date.UTC(2026, 11, 8, 12), km: 10, mov: 2900, reps: { reps: Array(10).fill(0).map(() => ({ d: 400, t: 78, v: 400 / 78, hr: null })), recs: Array(9).fill(60), source: 'tours' as const } };
  assert.equal(qualite({ date: Date.UTC(2026, 11, 15, 12), km: 11.3, mov: 3480, laps: L(212) }, { ...cj, hist: [vo2] }).comparaison, null);
});

test('Analyse : verdict hiérarchisé, l’objectif de la séance d’abord', () => {
  // blocs au seuil tenus mais un peu irréguliers : un seul point secondaire = productive
  const laps = [{ t: 900, d: 3000 }, { t: 600, d: 2830 }, { t: 120, d: 350 }, { t: 600, d: 2830 }, { t: 120, d: 350 }, { t: 600, d: 2830 }, { t: 600, d: 2000 }];
  assert.equal(qualite({ km: 14, mov: 4140, laps }, cj).verdict, 'productive');
  // blocs bien trop lents pour le seuil et séance courte : peu productive
  // 3 × 300 m 12 % plus vite que l'allure du mile, 30 s de récupération : trop vite et trop peu
  const reps = { reps: Array(3).fill(0).map(() => ({ d: 300, t: 48, v: 300 / 48, hr: null })), recs: [30, 30], source: 'tours' as const };
  const q = qualite({ km: 6, mov: 1900, reps }, cj);
  assert.equal(q.type, 'fractionne'); assert.equal(q.verdict, 'peu productive');
});

test('Analyse : 12 km d’une traite vers l’allure marathon = tempo continu, pas un footing trop vif', () => {
  const q = qualite({ km: 12, mov: 12 * 226, splits: Array(12).fill(226) }, cj);
  assert.equal(q.type, 'seuil'); assert.equal(q.verdict, 'productive'); assert.match(q.plus.join(' '), /tempo continu/);
});

test('Analyse : allure d’une traite entre le footing et l’allure marathon = zone grise, dite comme telle', () => {
  const q = qualite({ km: 12, mov: 12 * 245, splits: Array(12).fill(245) }, cj);
  assert.equal(q.type, 'seuil'); assert.equal(q.verdict, 'peu productive'); assert.match(q.moins[0], /10 % plus lent que ton allure marathon.*zone grise/); assert.match(q.conseil, /Choisis/);
});
