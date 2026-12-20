// Plus de qualité dans les plans (demande de judo, 8 déc. 2026) : 3 séances clés pour le coureur confirmé (modèle Hansons),
// base qui travaille dès la semaine 1, jamais deux footings de suite, allure marathon chaque semaine en marathon.
import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-ignore
import { PROFILS, entree } from '../../scripts/revue-coach/profils.mjs';
import { buildPlan, check } from '../src/core/engine.ts';

const ref = (t: string, y: number, m: number) => { const [a, b, c] = t.split(':').map(Number); return { s: c != null ? a * 3600 + b * 60 + c : a * 60 + b, year: y, month: m }; };
const base = (PROFILS as any[]).find((x) => x.id === 'P11');
const julien = { ...base, kmv: 90, refs: { '1500': ref('4:05', 2026, 7), semi: ref('1:14:00', 2026, 10) }, goal: { type: 'course', dist: 'mara', weeks: 16, sessions: 7, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], long: 'di', dur: 90, piste: 'oui', pisteDays: ['ma'] } };
const travail = (s: any) => s && s.spec && (['q', 'v'].includes(s.f) || s.spec.seq.some((g: any) => g.k === 'rep'));
const plain = (s: any) => s && s.f === 'e' && s.spec && !s.spec.seq.some((g: any) => g.k === 'rep' || g.k === 'strides');

// audit du 18 déc. 2026 (mission de judo, cas 7) : plus de séance la veille de la sortie longue ; le samedi reste facile
// choix de judo (19 déc. 2026) : le confirmé garde une 3e séance modérée (côtes, fartlek) le samedi avant la longue
const modere = (s: any) => ['hill', 'fart'].includes(s.k) && (s.alt || []).every((a: any) => ['hill', 'fart'].includes(a.k));
test('coureur confirmé, 7 sorties : piste le mardi, tempo à l’allure marathon le jeudi, samedi modéré, longue le dimanche', () => {
  const inp = entree(julien), pl: any = buildPlan(inp);
  assert.deepEqual(pl.qDays, ['ma', 'je', 'sa']);
  assert.ok(!pl.notes.some((n: any) => n.k === 'jours' && /sans deux jours durs/.test(n.t)));
  const pleines = pl.weeks.filter((w: any) => !w.light && w.ph >= 1 && w.ph < 3);
  assert.ok(pleines.length >= 6);
  for (const w of pleines) {
    assert.ok(travail(w.days[1]) && w.days[1].spec.piste, `S${w.w} mardi : ${w.days[1].t}`);
    assert.match(w.days[3].t, /allure marathon/, `S${w.w} jeudi : ${w.days[3].t}`);
    assert.ok(!['q', 'v'].includes(w.days[5].f) || modere(w.days[5]), `S${w.w} samedi : ${w.days[5].t}`);
  }
  assert.ok(pleines.filter((w: any) => w.days[6].spec.seq.some((g: any) => g.p === 'M')).length >= 3);
  assert.deepEqual(check(pl, inp), []);
});

test('base qui travaille : 2 séances au moins dès la semaine 1 (hors débutant)', () => {
  const pl: any = buildPlan(entree(julien));
  assert.ok(pl.weeks[0].days.filter(travail).length >= 3, pl.weeks[0].days.map((s: any) => s.t).join(' | '));
});

test('jamais deux footings de suite dans les semaines pleines, 5 sorties et plus (50 profils de la revue)', () => {
  const bad: string[] = [];
  for (const p of PROFILS as any[]) {
    const pl: any = buildPlan(entree(p)); if (pl.beginner || pl.stop || pl.n < 5) continue;
    for (const w of pl.weeks) { if (w.light || w.ph >= 3 || w.days.some((s: any) => s.f === 'race')) continue;
      for (let i = 0; i < 6; i++) if (plain(w.days[i]) && plain(w.days[i + 1]) && !/récupération/.test(w.days[i].t + w.days[i + 1].t)) bad.push(`${p.id} S${w.w} j${i}`); }
  }
  assert.deepEqual(bad.slice(0, 5), []);
});

// 9 déc. 2026 (« fini la prudence », demande de judo) : les limites propres à Tempo sont retirées pour les coureurs sans
// facteur de risque ; celles des méthodes éprouvées restent (Daniels par séance, Frandsen pour la longue, Seiler 80/20)
test('Sans facteur de risque : +10 % par semaine, pas de plafond Tempo sur le temps intense ; facteurs de risque : +5 %', () => {
  const inp = (o: any = {}) => ({ year: 2026, now: Date.UTC(2026, 11, 9), declared: { age: 35, kmv: 50, dur: '2-5', refs: { '10k': { s: 40 * 60, year: 2026 } }, ...o },
    goal: { type: 'course', dist: 'mara', weeks: 18, sessions: 6, days: ['lu', 'ma', 'me', 'je', 'sa', 'di'], long: 'di', dur: 120, peak: 120 } });
  const hausse = (pl: any) => { const f = pl.weeks.filter((w: any) => w.ph < 3 && !w.light).map((w: any) => w.vol); return Math.max(...f.slice(1).map((v: number, i: number) => v / f[i])); };
  const libre = buildPlan(inp()), prudent = buildPlan(inp({ age: 55 }));
  assert.equal(libre.hausse, 10); assert.equal(libre.intenseLibre, true);
  assert.equal(prudent.hausse, 5); assert.ok(!prudent.intenseLibre);
  assert.ok(hausse(libre) > 1.07 && hausse(libre) <= 1.13, String(hausse(libre)));
  assert.ok(hausse(prudent) <= 1.1, String(hausse(prudent)));
  assert.deepEqual(check(libre, inp()), []); assert.deepEqual(check(prudent, inp({ age: 55 })), []);
  // dès 6 mois de course, sans seuil de VDOT (Hansons 2016) : autant de séances clés que les jours le permettent sans deux jours
  // durs d'affilée (ici lu-ma-me-je-sa-di, longue le dimanche : mardi et jeudi)
  const q = (pl: any) => pl.weeks.filter((w: any) => w.ph >= 1 && w.ph < 3 && !w.light).map((w: any) => w.days.filter((s: any) => ['q', 'v'].includes(s.f)).length);
  assert.ok(q(buildPlan(inp({ refs: { '10k': { s: 52 * 60, year: 2026 } }, dur: '6-24' }))).some((n: number) => n >= 2));
});
