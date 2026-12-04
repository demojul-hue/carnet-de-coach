import test from 'node:test';
import assert from 'node:assert/strict';
import { vdotOf, timeOf, pacesOf, merge, buildPlan, check } from '../src/core/engine.ts';
import { PROFILS } from './profils200.ts';

test('Moteur : VDOT de Daniels (10 km en 45:10 → 45,1 ; 2:00:35 au marathon → ≈ 85,5)', () => {
  assert.equal(Math.round(vdotOf(10000, 2710) * 10) / 10, 45.1);
  assert.ok(Math.abs(vdotOf(42195, 7235) - 85.5) < 0.3);
  assert.ok(Math.abs(timeOf(45.1, 10000) - 2710) < 5);
  const P = pacesOf(50); assert.ok(P.E[1] > P.E[0] && P.E[0] > P.M && P.M > P.T && P.T > P.I && P.I > P.R);
});

test('Moteur : 200 profils simulés, du débutant au niveau mondial, passent toutes les règles', () => {
  assert.equal(PROFILS.length, 200);
  const bad = PROFILS.map((p) => [p.id, check(buildPlan(p.input), p.input)]).filter(([, x]) => (x as any[]).length);
  assert.deepEqual(bad, []);
});

test('Moteur : un débutant qui vise un marathon reçoit une distance atteignable, et le message le dit', () => {
  const p = PROFILS.find((x) => x.ci === 0 && x.input.goal.dist === 'mara');
  const pl = buildPlan(p.input);
  assert.ok(pl.goalAsked === 42195 && pl.goalM < 42195);
  assert.ok(pl.notes.some((n: any) => n.k === 'faisable'));
  assert.ok(pl.weeks.slice(0, 4).every((w: any) => w.days.every((s: any) => !['q', 'v'].includes(s.f))));
});

test('Moteur : le mesuré passe devant le déclaré, et l’écart est signalé', () => {
  const r = merge({ year: 2026, watch: { km4w: 40, perfs: [{ m: 10000, s: 2710, year: 2026, month: 11 }] }, declared: { kmv: 20, refs: { '10k': { s: 2500, year: 2026, month: 11 } } } });
  assert.equal(r.profile.kmWeek, 40); assert.equal(r.src.kmWeek, 'montre');
  assert.equal(r.profile.vdot, 45.1); assert.equal(r.warn.length, 2);
});

test('Moteur : une performance ancienne n’est pas périmée d’office ; elle suit l’entraînement depuis', () => {
  const DAY = 864e5, now = Date.UTC(2026, 11, 3);
  const runs = (fn: (d: number) => number) => { const r = []; for (let d = 360; d >= 0; d -= 2) { const s = fn(d); if (s) r.push({ t: now - d * DAY, km: 10, sec: 10 * s, hr: 150 }); } return r; };
  const base = { year: 2026, declared: { refs: { '10k': { s: 2710, year: 2026, month: 5 } } } };
  assert.equal(merge(base).profile.vdot, 45.1); // sans données : gardée telle quelle
  assert.ok(merge({ ...base, watch: { hrMaxMeasured: 190, hrRest: 50, runs: runs((d) => (d > 200 ? 330 : d > 100 ? 320 : 310)) } }).profile.vdot > 45.1); // progrès au cardio
  assert.ok(merge({ ...base, watch: { runs: runs((d) => (d < 60 && d > 25 ? 0 : 330)) } }).profile.vdot < 45.1); // pause de 5 semaines
});

test('Moteur : 1 000 profils tirés au hasard ne font rien planter', () => {
  let seed = 3; const r = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];
  const D = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];
  for (let i = 0; i < 1000; i++) {
    let days = D.filter(() => r() < 0.5); if (!days.length) days = ['di'];
    const inp = { year: 2026, watch: r() < 0.3 ? { km4w: Math.round(r() * 120), long30: Math.round(r() * 30) } : {}, declared: { kmv: pick([null, 0, 5, 40]), cur: pick([null, 'jamais', 'rep', 'reg']), sante: pick([{}, { coeur: 'oui' }, { blessure: 'oui' }]) }, goal: { type: pick(['course', 'regulier']), dist: pick(['5k', '10k', 'semi', 'mara']), weeks: pick([2, 8, 20]), sessions: pick([1, 3, 5, 7]), days, long: pick(days), dur: pick([30, 60, 90]) } };
    const pl = buildPlan(inp);
    assert.ok(pl.weeks.length >= 1 && pl.weeks.every((w: any) => w.days.every((s: any) => s.km >= 0 && !Number.isNaN(s.sec))));
  }
});

test('Moteur : plan 5 km varié — plusieurs formes de séance, jamais la même deux semaines de suite au même jour', () => {
  const input = { year: 2026, declared: { kmv: 85, refs: { '5k': { s: 16 * 60 + 30, year: 2026 } } }, goal: { type: 'course', dist: '5k', weeks: 12, sessions: 6, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], long: 'di', dur: 90 } };
  const pl = buildPlan(input);
  assert.deepEqual(check(pl, input), []);
  const q = pl.weeks.filter((w: any) => !w.light && w.ph < 3).map((w: any) => w.days.map((s: any) => (['q', 'v'].includes(s.f) ? s.t.replace(/\d+ ×/g, '# ×') : '')));
  const formes = new Set(q.flat().filter(Boolean));
  assert.ok(formes.size >= 6, `${formes.size} formes : ${[...formes].join(' | ')}`);
  for (let i = 1; i < q.length; i++) q[i].forEach((t: string, d: number) => { if (t) assert.notEqual(t, q[i - 1][d], `semaine ${i + 1}, jour ${d} : ${t}`); });
  assert.ok([...formes].some((t: any) => /Pyramide|Échelle|30\/30|Mona/.test(t)));
});
