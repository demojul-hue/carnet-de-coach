// Backtest du niveau (VDOT) : ancien moteur (niveau-v1.ts, PR 39) contre le nouveau (app/src/core/niveaucombine.ts), sur des
// coureurs simulés dont le vrai niveau est connu chaque jour (mission de judo du 19 déc. 2026, phase 4).
//
// Le simulateur ne reprend PAS les hypothèses du moteur (sinon le test serait circulaire) : courses parfois ratées (chaleur,
// effort non maximal), fractionné couru entre l'allure 3 km et 5 km, VO2max de montre biaisée par coureur, cardio biaisé,
// chronos déclarés un peu flatteurs, pertes de pause qui varient d'un coureur à l'autre autour du tableau de Daniels.
// Aucune donnée future n'entre dans une estimation : à chaque date, seules les mesures antérieures sont données au moteur.
//
// Usage : node --experimental-strip-types scripts/backtest/simuler.ts [dossier de sortie] [coureurs par profil = 30]
import fs from 'node:fs';
import { combiner, reglages, type Source, type Reglages } from '../../app/src/core/niveaucombine.ts';
import { combiner as combinerV1 } from './niveau-v1.ts';
import { fvdotPause } from '../../app/src/core/engine.ts';

const DAY = 864e5, WEEK = 7 * DAY;
type Profil = 'débutant' | 'régulier' | 'expérimenté' | 'demi-fond' | 'marathon' | 'arrêt prolongé' | 'sport croisé';
export const PROFILS: Profil[] = ['débutant', 'régulier', 'expérimenté', 'demi-fond', 'marathon', 'arrêt prolongé', 'sport croisé'];

const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
const U = (r: () => number, a: number, b: number) => a + (b - a) * r();

export interface Coureur {
  profil: Profil; t0: number; fin: number;
  /** vrai niveau d'endurance et de vitesse au temps t */
  E: (t: number) => number; V: (t: number) => number;
  jours: number[]; km: { t: number; km: number }[]; autres: { t: number; h: number }[];
  obs: (Source & { vraiM?: number })[];
}

/** Un coureur : 52 semaines, trajectoire du niveau, jours courus, mesures. */
export function coureur(profil: Profil, seed: number, now = Date.UTC(2026, 11, 1)): Coureur {
  const r = rng(seed), N = 52, t0 = now - N * WEEK;
  const base = profil === 'débutant' ? U(r, 28, 36) : profil === 'régulier' ? U(r, 40, 50) : U(r, 50, 66);
  const gain = profil === 'débutant' ? U(r, 4, 8) : profil === 'régulier' ? U(r, 0, 3) : U(r, -1, 2.5); // sur l'année
  const offV = profil === 'demi-fond' ? U(r, 3, 6) : profil === 'marathon' ? -U(r, 1, 3) : U(r, -1, 1.5); // vitesse − endurance
  // pause : arrêt prolongé (8 à 16 semaines sans courir) ou sport croisé (même pause, vélo) ; perte = Daniels × facteur du coureur
  const pause = profil === 'arrêt prolongé' || profil === 'sport croisé' ? (() => { const a = Math.round(U(r, 18, 30)), d = Math.round(U(r, 8, 16)); return { a: t0 + a * WEEK, b: t0 + (a + d) * WEEK }; })() : null;
  const indiv = U(r, 0.5, 1.5), croise = profil === 'sport croisé';
  const marche: number[] = [0]; for (let w = 1; w <= N + 1; w++) marche.push(marche[w - 1] + gauss(r) * 0.2); // ±0,2 pt/√sem.
  const E = (t: number) => {
    const w = Math.max(0, Math.min(N, (t - t0) / WEEK)), lin = base + gain * w / N + marche[Math.floor(w)];
    if (!pause || t < pause.a) return lin;
    const perte = (1 - fvdotPause(Math.min(t, pause.b) - pause.a > 0 ? (Math.min(t, pause.b) - pause.a) / DAY : 0, croise)) * indiv;
    if (t <= pause.b) return lin * (1 - perte);
    const rep = Math.min(1, (t - pause.b) / (8 * WEEK)); // reprise : retour au niveau en 8 semaines
    return lin * (1 - perte * (1 - rep));
  };
  const V = (t: number) => E(t) + offV;
  const jours: number[] = [], km: { t: number; km: number }[] = [], autres: { t: number; h: number }[] = [];
  const parSem = profil === 'débutant' ? 3 : profil === 'régulier' ? 4 : 6;
  for (let w = 0; w < N; w++) for (let d = 0; d < 7; d++) {
    const t = t0 + w * WEEK + d * DAY + 8 * 3600e3;
    if (pause && t >= pause.a && t < pause.b) { if (croise && d % 2 === 0) autres.push({ t, h: 1.5 }); continue; }
    if (r() < parSem / 7) { jours.push(t); km.push({ t, km: Math.round(U(r, 6, 16)) }); }
  }
  const obs: Coureur['obs'] = [];
  const dists = profil === 'demi-fond' ? [1500, 3000, 5000, 10000] : profil === 'marathon' ? [10000, 21097.5, 42195] : [5000, 10000, 21097.5];
  const vrai = (m: number, t: number) => (m <= 5100 ? (m >= 2900 ? (V(t) + E(t)) / 2 : V(t)) : E(t));
  // courses : toutes les 5 à 10 semaines ; 70 % réussies (±1,5 %), 15 % chaleur ou parcours dur (−3 %), 15 % pas à fond (−2 à −6 %)
  for (let t = t0 + U(r, 2, 6) * WEEK; t < now; t += U(r, 5, 10) * WEEK) {
    if (pause && t >= pause.a && t < pause.b) continue;
    const m = dists[Math.floor(r() * dists.length)], x = r(), f = x < 0.7 ? 1 + gauss(r) * 0.015 : x < 0.85 ? 0.97 + gauss(r) * 0.01 : 1 - U(r, 0.02, 0.06);
    const marque = r() < 0.6;
    obs.push({ type: 'course', label: 'Course', detail: '', date: t, brut: vrai(m, t) * f, m, groupe: 'sortie:' + t, s: marque ? 0.02 : 0.025, vraiM: vrai(m, t) });
  }
  // chronos déclarés au départ : 1 à 3, dans l'année d'avant, un peu flatteurs (+1 % en moyenne)
  for (let i = 0, n = 1 + Math.floor(r() * 3); i < n; i++) {
    const t = t0 - U(r, 2, 50) * WEEK, m = dists[Math.floor(r() * dists.length)], vt = vrai(m, t0) - gain * (t0 - t) / (N * WEEK);
    obs.push({ type: 'saisi', label: 'Chrono saisi', detail: '', date: t, brut: vt * (1.01 + gauss(r) * 0.015), m });
  }
  // fractionné hebdomadaire (pas pour les débutants) : I entre l'allure 3 km et 5 km (VDOT +0 à +5 %), T un peu vite (+0 à +4 %)
  if (profil !== 'débutant') for (let w = 0; w < N; w++) {
    const t = t0 + w * WEEK + 2 * DAY; if (pause && t >= pause.a && t < pause.b + 3 * WEEK) continue;
    const k: 'I' | 'T' = r() < 0.5 ? 'I' : 'T';
    obs.push({ type: 'fractionne', label: 'Fractionné', detail: '', date: t, brut: (k === 'I' ? V(t) * U(r, 1.0, 1.05) : E(t) * U(r, 1.0, 1.04)), k, groupe: 'sortie:' + t, s: r() < 0.7 ? 0.05 : 0.065 });
  }
  // vitesse critique (toutes les 2 semaines, si efforts) ; VO2max de la montre (biais du coureur) ; seuil COROS (1 sur 2) ; cardio
  const biaisVo2 = 0.04 + gauss(r) * 0.04, coros = r() < 0.5, biaisCardio = gauss(r) * 0.06, avecCardio = r() < 0.7;
  for (let w = 0; w < N; w += 2) {
    const t = t0 + w * WEEK + 5 * DAY; if (pause && t >= pause.a && t < pause.b) continue;
    if (profil !== 'débutant') obs.push({ type: 'cs', label: 'Vitesse critique', detail: '', date: t, brut: (V(t) + E(t)) / 2 * (1 + gauss(r) * 0.03), groupe: 'cs:' + t });
    obs.push({ type: 'vo2Montre', label: 'VO2max montre', detail: '', date: t, brut: E(t) * (1 + biaisVo2 + gauss(r) * 0.015) });
    if (coros) obs.push({ type: 'seuilMontre', label: 'Seuil montre', detail: '', date: t, brut: E(t) * (1 + gauss(r) * 0.04) });
    if (avecCardio) obs.push({ type: 'cardio', label: 'Cardio', detail: '', date: t, brut: E(t) * (1 + biaisCardio + gauss(r) * 0.04) });
  }
  obs.sort((a, b) => a.date - b.date);
  return { profil, t0, fin: now, E, V, jours, km, autres, obs };
}

/** Ce que l'appli donnerait au moteur à la date `t` : sources comme niveausources.ts les choisit (3 dernières courses de
 *  l'année, chronos saisis, 3 derniers fractionnés et dernière vitesse critique sur 6 semaines, dernière mesure montre). */
export function sourcesA(C: Coureur, t: number): Source[] {
  const av = C.obs.filter((o) => o.date < t);
  const der = (type: string, n: number, fen = 400) => av.filter((o) => o.type === type && o.date >= t - fen * DAY).slice(-n);
  return [...der('course', 3, 365), ...der('saisi', 9, 3 * 365), ...der('fractionne', 3, 42), ...der('cs', 1, 42), ...der('vo2Montre', 1), ...der('seuilMontre', 1), ...der('cardio', 1, 42)]
    .map(({ vraiM, ...s }) => s as Source);
}

export interface Ligne { profil: Profil; seed: number; t: number; vraiE: number; vraiV: number; ancien: number; nouveauE: number; nouveauV: number; bas: number; haut: number; nouveau: number }

export function evaluer(C: Coureur, seed: number, p: Partial<Reglages> = {}): Ligne[] {
  const out: Ligne[] = [];
  for (let t = C.t0 + 8 * WEEK; t <= C.fin; t += 2 * WEEK) {
    const S = sourcesA(C, t); if (!S.length) continue;
    const jours = C.jours.filter((x) => x < t), km = C.km.filter((x) => x.t < t);
    const croise = (a: number, b: number) => C.autres.filter((x) => x.t > a && x.t < b).reduce((s, x) => s + x.h, 0) >= Math.max(1, (b - a) / WEEK);
    const ctx = { now: t, jours, km, croise, debutant: C.profil === 'débutant' };
    const A = combinerV1(S as any, ctx);
    const Nn = reglages(p, () => combiner(S, ctx));
    if (A.vdot == null || Nn.vdot == null || !Nn.plan) continue;
    out.push({ profil: C.profil, seed, t, vraiE: C.E(t), vraiV: C.V(t), ancien: A.vdot, nouveauE: Nn.plan.vdotE ?? Nn.plan.vdot, nouveauV: Nn.plan.vdot, bas: Nn.bas!, haut: Nn.haut!, nouveau: Nn.vdot });
  }
  return out;
}

export interface Mesures { n: number; mae: number; rmse: number; biais: number; tropVite: number; stab: number; couverture?: number }
export function mesurer(L: Ligne[], est: (l: Ligne) => number, vrai: (l: Ligne) => number, couv?: boolean): Mesures {
  const e = L.map((l) => est(l) - vrai(l)), n = e.length;
  const mae = e.reduce((a, x) => a + Math.abs(x), 0) / n, rmse = Math.sqrt(e.reduce((a, x) => a + x * x, 0) / n), biais = e.reduce((a, x) => a + x, 0) / n;
  const tropVite = e.filter((x) => x > 1).length / n;
  let ds = 0, nd = 0; for (let i = 1; i < L.length; i++) if (L[i].seed === L[i - 1].seed && L[i].profil === L[i - 1].profil) { ds += Math.abs(est(L[i]) - est(L[i - 1]) - (vrai(L[i]) - vrai(L[i - 1]))); nd++; }
  const m: Mesures = { n, mae, rmse, biais, tropVite, stab: nd ? ds / nd : 0 };
  if (couv) m.couverture = L.filter((l) => vrai(l) >= l.bas && vrai(l) <= l.haut).length / n;
  return m;
}

export function campagne(nParProfil = 30, p: Partial<Reglages> = {}): Ligne[] {
  const L: Ligne[] = [];
  PROFILS.forEach((pr, i) => { for (let k = 0; k < nParProfil; k++) { const seed = 1000 * (i + 1) + k; L.push(...evaluer(coureur(pr, seed), seed, p)); } });
  return L;
}

const f2 = (x: number) => x.toFixed(2).replace('.', ',');
const pc = (x: number) => Math.round(x * 100) + ' %';
export function tableau(L: Ligne[]): string {
  const rows = ['| Profil | Erreur du niveau, ancien → nouveau | Biais du niveau, ancien → nouveau | Plan trop vif (> +1 pt), ancien → nouveau | Biais du plan prudent | Vitesse : erreur, ancien → nouveau | Stabilité, ancien → nouveau | Vrai niveau dans la fourchette |', '| --- | --- | --- | --- | --- | --- | --- | --- |'];
  for (const pr of [...PROFILS, 'tous'] as const) {
    const S = pr === 'tous' ? L : L.filter((l) => l.profil === pr);
    const vE = (l: Ligne) => l.vraiE, vmax = (l: Ligne) => Math.max(l.vraiV, l.vraiE);
    const aE = mesurer(S, (l) => l.ancien, vE), nE = mesurer(S, (l) => l.nouveau, vE, true), pE = mesurer(S, (l) => l.nouveauE, vE);
    const aV = mesurer(S, (l) => l.ancien, vmax), nV = mesurer(S, (l) => l.nouveauV, vmax);
    rows.push(`| ${pr} | ${f2(aE.mae)} → ${f2(nE.mae)} | ${f2(aE.biais)} → ${f2(nE.biais)} | ${pc(aE.tropVite)} → ${pc(pE.tropVite)} | ${f2(pE.biais)} | ${f2(aV.mae)} → ${f2(nV.mae)} | ${f2(aE.stab)} → ${f2(nE.stab)} | ${pc(nE.couverture!)} |`);
  }
  return rows.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] || '/tmp/backtest', n = +(process.argv[3] || 30);
  fs.mkdirSync(dir, { recursive: true });
  const L = campagne(n);
  const md = tableau(L);
  fs.writeFileSync(`${dir}/resultats.md`, md + '\n');
  fs.writeFileSync(`${dir}/lignes.csv`, 'profil,seed,date,vrai_endurance,vrai_vitesse,ancien,nouveau_endurance,nouveau_vitesse,bas,haut\n' + L.map((l) => [l.profil, l.seed, new Date(l.t).toISOString().slice(0, 10), l.vraiE.toFixed(2), l.vraiV.toFixed(2), l.ancien, l.nouveauE, l.nouveauV, l.bas, l.haut].join(',')).join('\n') + '\n');
  console.log(md);
}
