import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paroles, nouveautes, type CoachIn } from '../src/core/coach.ts';

const base: CoachIn = { verdict: 'pret', hasPlan: true, seance: { titre: 'Footing', repos: false, min: null, km: 10 }, joursSansCourir: 1, acwr: 1.0, chaud: false };
const textes = (x: CoachIn) => paroles(x).map((p) => p.texte);

test('Coach : repos conseillé → il dit de se reposer, ton prudent', () => {
  const p = paroles({ ...base, verdict: 'repos' })[0];
  assert.equal(p.ton, 'warn'); assert.match(p.texte, /repose/i);
});

test('Coach : sans assez de données, il ne prétend pas que tu es frais', () => {
  const t = paroles({ ...base, verdict: 'inconnu' });
  assert.match(t[0].texte, /recul/);
  assert.ok(!t.some((p) => p.ton === 'ok' && /frais/i.test(p.texte)));
});

test('Coach : sans plan, il propose d’ajouter une course', () => {
  assert.ok(paroles({ ...base, hasPlan: false, seance: null }).some((p) => p.id === 'objectif'));
});

test('Coach : jour de repos prévu au plan', () => {
  assert.ok(textes({ ...base, seance: { titre: 'Repos', repos: true, min: null, km: 0 } }).some((t) => /repos/i.test(t)));
});

test('Coach : longue pause, forte hausse de charge et chaleur déclenchent chacun un conseil', () => {
  const t = paroles({ ...base, joursSansCourir: 6, acwr: 1.7, chaud: true });
  assert.ok(t.some((p) => p.id === 'pause' && /6 jours/.test(p.texte)));
  assert.ok(t.some((p) => p.id === 'charge'));
  assert.ok(t.some((p) => p.id === 'chaleur'));
});

test('Coach : valeurs absentes ou aberrantes, il parle quand même sans planter', () => {
  const t = paroles({ verdict: 'pret', hasPlan: true, seance: null, joursSansCourir: null, acwr: NaN, chaud: false });
  assert.ok(t.length >= 1);
  for (const p of t) assert.ok(p.texte.length > 10 && !/NaN|undefined/.test(p.texte));
});

test('Coach : nouveautés depuis la dernière visite', () => {
  const j = 86400000; const runs = [{ date: 10 * j, km: 8 }, { date: 11 * j, km: 12.5 }, { date: 5 * j, km: 30 }];
  assert.equal(nouveautes(null, runs), null, 'première visite : rien à annoncer');
  assert.equal(nouveautes(11 * j, runs), null);
  const n = nouveautes(8 * j, runs)!;
  assert.equal(n.id, 'nouveau'); assert.match(n.texte, /2 nouvelles sorties/); assert.match(n.texte, /20,5/);
  assert.match(nouveautes(10 * j, runs)!.texte, /1 nouvelle sortie/);
});

test('Coach : toutes ses phrases ont une traduction EN et PT', () => {
  const dict = (l: string) => JSON.parse(readFileSync(new URL(`../../i18n/${l}.json`, import.meta.url), 'utf8')) as Record<string, string>;
  const mask = (s: string) => { let i = 0; return s.replace(/\d+(?:[.,]\d+)*/g, () => `{${i++}}`); };
  const all = new Set<string>();
  const ins: CoachIn[] = [base, { ...base, verdict: 'repos' }, { ...base, verdict: 'doucement' }, { ...base, verdict: 'inconnu' },
    { ...base, hasPlan: false, seance: null }, { ...base, seance: { titre: 'Repos', repos: true, min: null, km: 0 } },
    { ...base, joursSansCourir: 6, acwr: 1.7, chaud: true }];
  for (const x of ins) for (const p of paroles(x)) all.add(p.texte);
  const j = 86400000; for (const s of [8 * j, 10 * j]) all.add(nouveautes(s, [{ date: 10 * j, km: 8 }, { date: 11 * j, km: 12.5 }])!.texte);
  for (const l of ['en', 'pt']) { const d = dict(l); for (const t of all) assert.ok(mask(t) in d, `${l} : « ${mask(t)} » sans traduction`); }
});

import { parolesDebutant } from '../src/core/coach.ts';
import { planDebutant } from '../src/core/beginner.ts';
import { suivi } from '../src/core/suivi.ts';

const plan = planDebutant({ kind: '30min', niveau: 0, parSemaine: 3, debut: '2026-11-02' });
const jour = (iso: string) => Date.parse(iso + 'T12:00:00Z');
const run = (date: string, rpe = 4) => ({ id: date, date, min: 20, rpe });
const ids = (s: ReturnType<typeof suivi>) => parolesDebutant(s).map((p) => p.id);

test('Coach débutant : jour de séance non faite, jour de séance faite, jour de repos', () => {
  assert.equal(ids(suivi(plan, [], jour('2026-11-04')))[0], 'seance');   // mercredi : séance prévue
  assert.equal(ids(suivi(plan, [run('2026-11-04')], jour('2026-11-04')))[0], 'faite');
  assert.equal(ids(suivi(plan, [], jour('2026-11-03')))[0], 'repos');    // mardi : repos
});

test('Coach débutant : avant le début et après la fin', () => {
  assert.equal(ids(suivi(plan, [], jour('2026-10-20')))[0], 'avant');
  assert.equal(ids(suivi(plan, [], jour('2027-03-01')))[0], 'fini');
});

test('Coach débutant : il propose de refaire la semaine, et passe avant le reste', () => {
  const m = parolesDebutant(suivi(plan, [run('2026-11-02')], jour('2026-11-11')));
  assert.equal(m[0].id, 'manquee'); assert.equal(m[0].ton, 'info');
  const d = parolesDebutant(suivi(plan, [run('2026-11-02', 9), run('2026-11-04', 8), run('2026-11-07', 8)], jour('2026-11-11')));
  assert.equal(d[0].id, 'dure');
});

test('Coach débutant : félicite une série de semaines tenues', () => {
  const s = suivi(plan, [run('2026-11-02'), run('2026-11-04'), run('2026-11-07'), run('2026-11-09'), run('2026-11-11'), run('2026-11-14'), run('2026-11-16')], jour('2026-11-17'));
  const t = parolesDebutant(s).find((p) => p.id === 'serie');
  assert.ok(t && /2 semaines d’affilée/.test(t.texte));
});

test('Coach débutant : toutes ses phrases ont une traduction EN et PT', () => {
  const dict = (l: string) => JSON.parse(readFileSync(new URL(`../../i18n/${l}.json`, import.meta.url), 'utf8')) as Record<string, string>;
  const mask = (s: string) => { let i = 0; return s.replace(/\d+(?:[.,]\d+)*/g, () => `{${i++}}`); };
  const all = new Set<string>();
  const cas = [suivi(plan, [], jour('2026-11-04')), suivi(plan, [run('2026-11-04')], jour('2026-11-04')), suivi(plan, [], jour('2026-11-03')),
    suivi(plan, [], jour('2026-10-20')), suivi(plan, [], jour('2027-03-01')), suivi(plan, [run('2026-11-02')], jour('2026-11-11')),
    suivi(plan, [run('2026-11-02', 9), run('2026-11-04', 8), run('2026-11-07', 8)], jour('2026-11-11')),
    suivi(plan, [run('2026-11-02'), run('2026-11-04'), run('2026-11-07'), run('2026-11-09'), run('2026-11-11'), run('2026-11-14'), run('2026-11-16')], jour('2026-11-17'))];
  for (const s of cas) for (const p of parolesDebutant(s)) all.add(p.texte);
  for (const l of ['en', 'pt']) { const d = dict(l); for (const t of all) assert.ok(mask(t) in d, `${l} : « ${mask(t)} » sans traduction`); }
});

test('séance du jour déjà faite : on ne la propose plus, on parle de récupération', () => {
  const t = paroles({ ...base, seance: { titre: 'Sortie longue', repos: false, min: null, km: 11, faite: true } }).map((p) => p.texte);
  assert.ok(t.some((x) => /faite/.test(x)) && !t.some((x) => /prête|bon jour pour courir/.test(x)));
});
