import test from 'node:test';
import assert from 'node:assert/strict';
import { dispo, type DispoIn } from '../src/core/dispo.ts';
import { seanceDuJour, appliquerJour, annulerJour, adaptationDuJour, signauxJour } from '../src/core/seancedujour.ts';

const P = { E: [300, 330] as [number, number], T: 230, I: 215, REC: 400 };
const foot = (km: number) => ({ f: 'e', t: 'Footing', km, sec: km * 315, spec: { seq: [{ k: 'run', km, p: 'E' }], hr: '130–145' } });
const qual = () => ({ f: 'v', t: 'VMA 6 × 1000 m', km: 12, sec: 3400, spec: { seq: [{ k: 'wu', km: 3, p: 'E' }, { k: 'rep', n: 6, d: 1000, p: 'I', rec: { t: 120 } }, { k: 'cd', km: 2, p: 'E' }] } });
const longue = () => ({ f: 'l', t: 'Sortie longue', km: 24, sec: 24 * 315, spec: { seq: [{ k: 'run', km: 24, p: 'E' }] } });
// lundi footing, mardi VMA, mercredi footing, jeudi footing, vendredi repos, samedi footing, dimanche longue
const semaine = () => ({ w: 3, paces: P, days: [foot(8), qual(), foot(8), foot(10), { f: 'r', km: 0 }, foot(8), longue()] }) as any;
const jour = (e: DispoIn, j = 1, extra: any = {}) => { const wk = semaine(); return seanceDuJour({ semaine: wk, jour: j, dispo: dispo(e), entrees: e, paces: P, ...extra }); };

test('Séance du jour : disponible → séance prévue gardée', () => {
  const d = jour({ tsb: 5, acwr: 1, hrv: 'ok', rhrDelta: 0, sommeil: 'normal', stress: 'normal' });
  assert.equal(d.choix, 'garder'); assert.equal(d.changements.length, 0);
});

test('Séance du jour : fatigue due seulement à la charge du plan → séance gardée (travail normal du bloc)', () => {
  const d = jour({ tsb: -18, acwr: 1.2, hrv: 'ok', rhrDelta: 1, sommeil: 'normal', stress: 'normal' });
  assert.equal(d.choix, 'garder'); assert.match(d.phrase, /charge du plan/);
  const tres = jour({ tsb: -28, acwr: 1.1 }); // très fatigué, mais aucun signal du corps
  assert.equal(tres.choix, 'garder');
});

test('Séance du jour : une mauvaise nuit isolée ne change rien', () => {
  const d = jour({ tsb: -10, acwr: 1, hrv: 'ok', sommeil: 'isole' });
  assert.equal(d.choix, 'garder');
});

test('Séance du jour : disponibilité moyenne + un signal du corps → une répétition de moins, même allure', () => {
  const e: DispoIn = { tsb: -5, acwr: 1, hrv: 'low', rhrDelta: 0 };
  assert.ok((dispo(e).score as number) < 70 && (dispo(e).score as number) >= 40);
  const d = jour(e);
  assert.equal(d.choix, 'alleger'); assert.equal(d.changements.length, 1);
  const rep = d.changements[0].apres.spec.seq.find((g: any) => g.k === 'rep');
  assert.equal(rep.n, 5); assert.equal(rep.p, 'I');
  assert.ok(d.changements[0].apres.km < 12);
});

test('Séance du jour : disponibilité basse + deux signaux → séance reportée (échange avec un footing à 48 h)', () => {
  const e: DispoIn = { tsb: -15, acwr: 1.1, hrv: 'low', rhrDelta: 7 };
  assert.ok((dispo(e).score as number) < 40);
  const d = jour(e);
  assert.equal(d.choix, 'reporter'); assert.equal(d.titre, 'Séance reportée');
  const [a, b] = d.changements;
  assert.equal(a.i, 1); assert.equal(a.apres.f, 'e');
  assert.equal(b.i, 3); assert.equal(b.apres.f, 'v'); // jeudi : 48 h après, vendredi repos
});

test('Séance du jour : reporter impossible (affûtage) → seulement allégée, intensité gardée', () => {
  const d = jour({ tsb: -15, acwr: 1.1, hrv: 'low', rhrDelta: 7 }, 1, { avantCourse: 6 });
  assert.equal(d.choix, 'alleger'); assert.equal(d.changements[0].apres.f, 'v');
});

test('Séance du jour : débutant → pas d’échange, footing à la place', () => {
  const d = jour({ tsb: -15, acwr: 1.1, hrv: 'low', rhrDelta: 7 }, 1, { debutant: true });
  assert.equal(d.choix, 'reporter'); assert.equal(d.titre, 'Séance remplacée'); assert.equal(d.changements[0].apres.f, 'e');
});

test('Séance du jour : sortie longue allégée de 15 %, footing raccourci seulement si la disponibilité est basse', () => {
  const l = jour({ tsb: -5, hrv: 'low' }, 6);
  assert.equal(l.choix, 'alleger'); assert.equal(l.changements[0].apres.km, 20.5);
  assert.equal(jour({ tsb: -5, hrv: 'low' }, 0).choix, 'garder');
  const f = jour({ tsb: -15, hrv: 'low', rhrDelta: 7 }, 0);
  assert.equal(f.choix, 'alleger'); assert.ok(f.changements[0].apres.km < 8);
});

test('Séance du jour : repos, course, veille de course, séance faite et données absentes ne bougent pas', () => {
  const bas: DispoIn = { tsb: -15, hrv: 'low', rhrDelta: 7 };
  assert.equal(jour(bas, 4).choix, 'garder');
  assert.equal(jour(bas, 1, { faite: true }).choix, 'garder');
  const wk = semaine(); wk.days[2] = { f: 'race', km: 10 };
  assert.equal(seanceDuJour({ semaine: wk, jour: 1, dispo: dispo(bas), entrees: bas }).choix, 'garder');
  assert.equal(jour({}).choix, 'garder');
});

test('Séance du jour : la disponibilité ne touche jamais aux allures ni au VDOT', () => {
  const d = jour({ tsb: -5, hrv: 'low' });
  for (const c of d.changements) assert.deepEqual(JSON.stringify(c.apres.spec.seq.map((g: any) => g.p)), JSON.stringify(c.avant.spec.seq.map((g: any) => g.p)));
  assert.deepEqual(signauxJour({ hrv: 'low', sommeil: 'isole', stress: 'persistant' }).corps, ['VFC sous ton habitude', 'stress plus haut que d’habitude']);
});

test('Séance du jour : appliquée une fois, annulable, jamais refaite après annulation', () => {
  const now = new Date(2026, 11, 22, 7).getTime();
  const EP: any = { weeks: [semaine()], debut: new Date(2026, 11, 7).getTime() };
  const e: DispoIn = { tsb: -5, hrv: 'low' };
  const d = seanceDuJour({ semaine: EP.weeks[0], jour: 1, dispo: dispo(e), entrees: e, paces: P });
  assert.equal(appliquerJour(EP, 3, d, now), true);
  assert.equal(EP.weeks[0].days[1].spec.seq.find((g: any) => g.k === 'rep').n, 5);
  assert.equal(EP.log[3].length, 1); assert.equal(EP.log[3][0].changes[0].k, 1);
  assert.equal(adaptationDuJour(EP, now)?.titre, 'Séance raccourcie');
  assert.equal(appliquerJour(EP, 3, d, now + 3600e3), false); // pas deux fois le même jour
  assert.equal(annulerJour(EP, now), true);
  assert.equal(EP.weeks[0].days[1].spec.seq.find((g: any) => g.k === 'rep').n, 6);
  assert.equal(EP.log[3].length, 0); assert.equal(adaptationDuJour(EP, now), null);
  const d2 = seanceDuJour({ semaine: EP.weeks[0], jour: 1, dispo: dispo(e), entrees: e, paces: P });
  assert.equal(appliquerJour(EP, 3, d2, now + 7200e3), false);
});

test('Séance du jour : gardée le matin, allégée si une synchro plus tard apporte des signaux nets', () => {
  const now = new Date(2026, 11, 22, 7).getTime();
  const EP: any = { weeks: [semaine()], debut: new Date(2026, 11, 7).getTime() };
  const ok: DispoIn = { tsb: 0, hrv: 'ok' }, bas: DispoIn = { tsb: -5, hrv: 'low' };
  appliquerJour(EP, 3, seanceDuJour({ semaine: EP.weeks[0], jour: 1, dispo: dispo(ok), entrees: ok }), now);
  assert.equal(appliquerJour(EP, 3, seanceDuJour({ semaine: EP.weeks[0], jour: 1, dispo: dispo(bas), entrees: bas, paces: P }), now + 3 * 3600e3), true);
  assert.equal(EP.coach.jour['2026-12-22'].choix, 'alleger');
});
