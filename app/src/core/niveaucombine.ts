// Niveau (VDOT) combiné, version 2 (mission de judo du 19 déc. 2026 : audit et amélioration du moteur du VDOT ; audit et
// conception : Claude Doc « Audit du moteur de calcul du VDOT »). Module pur, testé dans app/test/niveaucombine.test.ts,
// comparé à la version 1 par scripts/backtest.
//
// Modèle : le niveau du coureur évolue comme une marche aléatoire ; chaque source (course, chrono saisi, test, vitesse
// critique, fractionné, mesures de la montre, cardio filtré) en est une mesure bruitée à sa date.
//  - Erreur d'une source = erreur de mesure (σ₀, propre au type de source) + évolution du niveau depuis sa date. La variance
//    d'évolution s'additionne semaine par semaine : faible si le coureur a couru normalement, plus forte pendant une pause
//    (Q_NORM, Q_PAUSE ; avant les données, Q_INCONNU). Avant : +0,5 % d'erreur par semaine en ligne droite, qui rendait une
//    course de 5 mois aussi peu fiable que le cardio.
//  - Deux sources partagent l'évolution du niveau depuis la plus récente des deux : covariance Q(max(tᵢ, tⱼ)). Des chronos
//    d'un même cycle ne comptent donc pas comme des mesures indépendantes. Deux sources tirées de la même sortie ou du même
//    test partagent en plus une part de leur erreur de mesure (RHO_MEME).
//  - Estimation = moindres carrés généralisés : v = (1ᵀΣ⁻¹x) ÷ (1ᵀΣ⁻¹1) ; part de chaque source = (Σ⁻¹1)ᵢ ÷ (1ᵀΣ⁻¹1).
//  - Une source à plus de HUBER_K écarts du résultat voit sa variance gonflée d'autant (pondération de Huber, itérée) : elle
//    n'est jamais retirée, sa raison est dite. Quand les sources se contredisent plus que leurs erreurs ne l'expliquent, la
//    fourchette est élargie du rapport de Birge.
//  - Deux niveaux : vitesse (jusqu'au 5 km, VMA, fractionné court) et endurance (3 000 m et plus, seuil, fractionné long) ;
//    vitesse critique, VO2max de la montre et cardio comptent pour les deux. Un profil de demi-fondeur n'est plus pris pour
//    une erreur, et le plan retrouve des footings, une allure marathon et un seuil tirés de l'endurance.
//  - Le fractionné n'est plus un plancher : source ordinaire ; sous le niveau, son erreur est doublée (effort sous-maximal).
//  - Référence (potentiel, sans la baisse de pause) et opérationnel (avec le tableau de Daniels) ; le plan part de
//    l'opérationnel, abaissé de PRUDENCE × σ quand l'estimation est incertaine (quantile d'une perte asymétrique).
// Les σ₀ des montres viennent d'une étude (Molina-Garcia 2022) ; les autres valeurs sont des règles de terrain de Tempo,
// réglées et contrôlées par le backtest (scripts/backtest), et dites comme telles dans l'appli.
import { fvdotPause } from './engine.ts';

const DAY = 864e5, WEEK = 7 * DAY;
const vo2 = (v: number) => -4.6 + 0.182258 * v + 0.000104 * v * v; // v en m/min
const pct = (t: number) => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
export const vdotOf = (m: number, sec: number) => { const t = sec / 60; return vo2(m / t) / pct(t); };
export const tempsPour = (vd: number, m: number) => { let lo = 1, hi = 1000; for (let i = 0; i < 70; i++) { const t = (lo + hi) / 2; vdotOf(m, t * 60) > vd ? lo = t : hi = t; } return (lo + hi) / 2 * 60; };
/** VDOT dont l'allure de seuil (T, 88 % de la VO2max) ou VMA (I, 97,5 %) vaut `sec` par km (Daniels). */
export const vdotAllure = (sec: number, k: 'T' | 'I') => vo2(60000 / sec) / (k === 'T' ? 0.88 : 0.975);

export type TypeSource = 'course' | 'saisi' | 'test' | 'cs' | 'fractionne' | 'seuilMontre' | 'vo2Montre' | 'cardio';
/** Erreur de mesure de chaque source (fraction du VDOT) et source scientifique (core/sources.ts). */
export const ERREUR: Record<TypeSource, { s: number; src: string[]; terrain: boolean }> = {
  course: { s: 0.02, src: ['daniels'], terrain: true },
  saisi: { s: 0.025, src: ['daniels'], terrain: true },
  test: { s: 0.03, src: ['daniels', 'billat1996'], terrain: true },
  cs: { s: 0.04, src: ['smyth2020', 'jones2019'], terrain: true },
  fractionne: { s: 0.05, src: ['daniels'], terrain: true },
  seuilMontre: { s: 0.05, src: ['molina2022'], terrain: true },
  vo2Montre: { s: 0.08, src: ['molina2022'], terrain: false },
  cardio: { s: 0.10, src: ['swain1997'], terrain: true },
};
export const LIB: Record<TypeSource, string> = {
  course: 'Course', saisi: 'Chrono saisi', test: 'Test d’effort', cs: 'Meilleurs efforts de 3 à 20 min', fractionne: 'Séance de fractionné',
  seuilMontre: 'Seuil de la montre', vo2Montre: 'VO2max de la montre', cardio: 'Cardio filtré',
};
/** Variance d'évolution du niveau par semaine (en fraction du VDOT, au carré) : semaine courue normalement, semaine de pause
 *  (moins d'un quart du volume habituel), semaine sans données. Règles de terrain réglées par le backtest. */
export const Q_NORM = 0.012 ** 2, Q_PAUSE = 0.02 ** 2, Q_INCONNU = 0.016 ** 2;
/** Part d'erreur de mesure commune à deux sources tirées de la même sortie ou du même test (règle de terrain). */
export const RHO_MEME = 0.5;
/** Courses, chronos et tests proches dans le temps partagent la forme du moment (pic de forme, cycle de préparation) :
 *  corrélation de leurs erreurs de mesure, RHO_PERIODE le même jour, nulle à PERIODE_J jours d'écart (règle de terrain). */
export const RHO_PERIODE = 0.5, PERIODE_J = 42;
const PERF: TypeSource[] = ['course', 'saisi', 'test'];
/** Seuil de Huber (en écarts) au-delà duquel le poids d'une source baisse (Huber 1964 ; 1,345 à 2 selon les auteurs). */
export const HUBER_K = 2;
/** Écart de profil entre vitesse et endurance (fraction du VDOT) : une source de l'autre niveau compte avec cette erreur en
 *  plus (les VDOT d'un même coureur sur 1 500 m et 10 km diffèrent souvent de quelques %, Daniels ; règle de terrain). */
export const TAU_PROFIL = 0.05;
/** Chronos : écart de profil par doublement de distance depuis la distance de référence du niveau (2 000 m pour la vitesse,
 *  15 000 m pour l'endurance) ; un 10 km renseigne mieux l'endurance qu'un 3 000 m (règle de terrain, réglée par le backtest). */
export const TAU_DIST = 0.03, REF_VITESSE = 2000, REF_ENDURANCE = 15000;
/** Moins de 2 ans de course : le niveau change plus vite (progrès du débutant) ; variance d'évolution multipliée (règle de terrain). */
export const X_DEBUTANT = 4;
/** Distance équivalente des sources sans distance, pour les ramener au niveau de vitesse ou d'endurance : vitesse critique
 *  convertie en 5 km ; allure VMA (I) ≈ course de 10 à 12 min (3 000 m) ; allure de seuil (T) ≈ course d'une heure (15 km),
 *  Daniels. VO2max de la montre et cardio n'en ont pas : ils comptent pour les deux niveaux, avec l'écart de profil. */
export const distanceEquivalente = (s: Source): number | undefined =>
  s.m || (s.type === 'cs' ? 5000 : s.k === 'I' ? 3000 : s.k === 'T' || s.type === 'seuilMontre' ? 15000 : undefined);
/** Incertitude sur la baisse de pause : la moitié de la baisse prédite par le tableau de Daniels (règle de terrain). */
export const INCERT_PAUSE = 0.5;
/** Plan : quantile d'une perte deux fois plus forte pour une allure trop vive que trop lente : 1/3 → v − 0,43 σ, σ étant
 *  l'incertitude au-delà de celle d'une course récente (règle de terrain pour le rapport 2:1). */
export const PRUDENCE = 0.43;
/** Réglages en cours (les valeurs ci-dessus) ; le backtest les fait varier avec `reglages` (scripts/backtest), l'appli jamais. */
const R0 = { Q_NORM, Q_PAUSE, Q_INCONNU, RHO_MEME, RHO_PERIODE, PERIODE_J, HUBER_K, TAU_PROFIL, TAU_DIST, X_DEBUTANT, INCERT_PAUSE, PRUDENCE };
export type Reglages = typeof R0;
let R: Reglages = { ...R0 };
export function reglages<T>(p: Partial<Reglages>, f: () => T): T { const avant = R; R = { ...R0, ...p }; try { return f(); } finally { R = avant; } }

export type Role = 'vitesse' | 'endurance';
export interface Source {
  type: TypeSource; label: string; detail: string; date: number; brut: number;
  /** distance de la course ou du chrono (m) ; allure de répétition ou de test (I = VMA, T = seuil) ; sortie ou test d'origine */
  m?: number; k?: 'I' | 'T'; groupe?: string;
  /** erreur de mesure propre (fraction), à la place de celle du type (fractionné selon sa qualité) */
  s?: number;
  /** valeur qui ne peut que sous-estimer le niveau (course dont le dénivelé n'a pas été reçu) : erreur doublée sous le niveau */
  minorant?: boolean;
}
export interface SourceJugee extends Source {
  vdot: number; pause: { f: number; jours: number; croise: boolean; reprise?: number; inconnue?: boolean }; sigma: number; sigmaMesure: number; sigmaEvol: number;
  poids: number; part: number; partVitesse: number; partEndurance: number; roles: Role[];
  statut: 'retenue' | 'réduite' | 'écartée'; raison: string; t10: number;
}
export interface Estimation { vdot: number; sd: number; reference: number; birge: number; n: number }
export interface Confiance { niveau: 'bonne' | 'moyenne' | 'faible'; raisons: string[]; independantes: number }
export interface Niveau {
  vdot: number | null; bas: number | null; haut: number | null; sources: SourceJugee[]; predictions: { m: number; t: number }[];
  vitesse: Estimation | null; endurance: Estimation | null; reference: number | null; principal: Role | null;
  confiance: Confiance | null; plan: { vdot: number; vdotE: number | null } | null;
}

export interface Contexte {
  now: number; jours?: number[]; croise?: (a: number, b: number) => boolean;
  /** la montre a-t-elle enregistré quelque chose entre a et b (sommeil, FC de repos, VFC, autre sport) ? Sans preuve, une
   *  période sans sortie est « inconnue » (couru sans montre ?) : pas de baisse de Daniels, seulement plus d'incertitude.
   *  Absent : toute période sans sortie compte comme un arrêt (ancien comportement). */
  preuve?: (a: number, b: number) => boolean;
  /** sorties de course (date, km) : continuité de l'entraînement semaine par semaine */
  km?: { t: number; km: number }[];
  /** moins de 2 ans de course (onboarding) */
  debutant?: boolean;
}

/** Pause la plus longue entre la date de la mesure et aujourd'hui, comptée sur les jours de course connus. */
export function pauseDepuis(t: number, ctx: Contexte): { jours: number; a: number; b: number } {
  if (!ctx.jours || !ctx.jours.length) return { jours: 0, a: t, b: t };
  // la pause ne se compte qu'à partir du début des données : avant, on ne sait pas (même règle que engine.ts merge)
  const t0 = Math.max(t, Math.min(...ctx.jours));
  const js = ctx.jours.filter((x) => x > t0 && x <= ctx.now).sort((a, b) => a - b);
  let g = 0, a = t0, b = t0, prev = t0; for (const x of js.concat(ctx.now)) { if (x - prev > g) { g = x - prev; a = prev; b = x; } prev = x; }
  return { jours: g / DAY, a, b };
}

const med = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Variance d'évolution cumulée (fraction², par semaine) depuis chaque date jusqu'à aujourd'hui, selon la continuité. */
export function evolution(ctx: Contexte): (t: number) => number {
  const now = ctx.now;
  const pts = ctx.km && ctx.km.length ? ctx.km.filter((r) => r.t <= now && r.km > 0) : (ctx.jours || []).filter((t) => t <= now).map((t) => ({ t, km: 1 }));
  if (!pts.length) return (t: number) => Math.max(0, (now - t) / WEEK) * R.Q_INCONNU;
  const debut = Math.min(...pts.map((p) => p.t));
  const nW = Math.ceil((now - debut) / WEEK) + 1, vol = new Array(nW).fill(0);
  for (const p of pts) vol[Math.min(nW - 1, Math.floor((now - p.t) / WEEK))] += p.km; // semaine 0 = les 7 derniers jours
  const actives = vol.filter((v) => v > 0), hab = actives.length ? med(actives) : 1;
  const q = vol.map((v, w) => {
    const r = v / hab, f = Math.min(1, Math.max(0, (0.5 - r) / 0.25)); // 0 dès la moitié du volume habituel, 1 sous le quart
    const croise = f > 0 && !!ctx.croise && ctx.croise(now - (w + 1) * WEEK, now - w * WEEK);
    return (R.Q_NORM + (R.Q_PAUSE - R.Q_NORM) * f * (croise ? 0.5 : 1)) * (ctx.debutant ? R.X_DEBUTANT : 1);
  });
  const cumul = [0]; for (let w = 0; w < nW; w++) cumul.push(cumul[w] + q[w]); // cumul[w] = semaines 0..w-1
  return (t: number) => {
    const sem = Math.max(0, (now - t) / WEEK), plein = Math.min(nW, Math.floor(sem));
    let v = cumul[plein] + (plein < nW ? (sem - plein) * q[plein] : 0);
    if (sem > nW) v += (sem - nW) * R.Q_INCONNU; // avant le début des données : on ne sait pas ce que le coureur a fait
    return v;
  };
}

export const rolesDe = (s: Source): Role[] => {
  if ((s.type === 'course' || s.type === 'saisi') && s.m) return [...(s.m <= 5100 ? ['vitesse' as const] : []), ...(s.m >= 2900 ? ['endurance' as const] : [])];
  if ((s.type === 'test' || s.type === 'fractionne') && s.k) return [s.k === 'I' ? 'vitesse' : 'endurance'];
  if (s.type === 'seuilMontre') return ['endurance'];
  return ['vitesse', 'endurance'];
};

/** Résout A y = b (Gauss avec pivot partiel ; matrices de quelques lignes, symétriques définies positives). */
function resoudre(A: number[][], b: number[]): number[] {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const y = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * y[k]; y[r] = s / M[r][r]; }
  return y;
}

interface Item { x: number; ref: number; mes: number; t: number; groupe?: string; fr: boolean; minorant?: boolean; perf: boolean; Q: number; pauseSd: number; m?: number; mReel?: boolean; autre?: boolean; profil?: number }
interface Res { m: number; sd: number; birge: number; parts: number[]; gonfle: number[]; z: number[]; inactif: boolean[] }

/** Poids Σ⁻¹1 sous contrainte de positivité : une source à poids négatif (plus ancienne et moins précise qu'une autre qui
 *  mesure la même période) est mise de côté, puis on recalcule (moindres carrés généralisés à poids positifs). */
function poidsPositifs(S: number[][]): { u: number[]; actif: boolean[] } {
  const n = S.length, actif = new Array(n).fill(true);
  for (;;) {
    const idx = actif.map((a, i) => (a ? i : -1)).filter((i) => i >= 0);
    const v = resoudre(idx.map((i) => idx.map((j) => S[i][j])), idx.map(() => 1));
    const u = new Array(n).fill(0); idx.forEach((i, k) => { u[i] = v[k]; });
    let pire = -1; idx.forEach((i) => { if (u[i] < 0 && (pire < 0 || u[i] < u[pire])) pire = i; });
    if (pire < 0 || idx.length === 1) return { u, actif };
    actif[pire] = false;
  }
}

/** Moindres carrés généralisés avec pondération de Huber (itérée) et rapport de Birge. `val` : valeur prise (opérationnelle ou référence). */
function gls(items: Item[], val: (it: Item) => number): Res | null {
  const n = items.length; if (!n) return null;
  const x = items.map(val);
  const base = (i: number, j: number, mesI: number[]) => {
    const a = items[i], b = items[j];
    if (i === j) return mesI[i] * mesI[i] + a.Q * x[i] * x[i] + ((a.profil || 0) * x[i]) ** 2 + a.pauseSd * a.pauseSd;
    const Qc = Math.min(a.Q, b.Q) * x[i] * x[j]; // évolution commune depuis la plus récente des deux
    const rho = Math.max(a.groupe && a.groupe === b.groupe ? R.RHO_MEME : 0, a.perf && b.perf ? R.RHO_PERIODE * Math.max(0, 1 - Math.abs(a.t - b.t) / (R.PERIODE_J * DAY)) : 0);
    return Qc + rho * mesI[i] * mesI[j];
  };
  let m = med(x), gonfle = new Array(n).fill(1), parts: number[] = [], W = 0, z: number[] = new Array(n).fill(0), actif: boolean[] = new Array(n).fill(true);
  for (let it = 0; it < 30; it++) {
    // erreur de mesure : doublée pour un fractionné ou une vitesse critique sous le niveau (efforts d'entraînement, souvent
    // sous-maximaux : sur les données réelles de judo, vitesse critique 6 à 14 points sous ses courses), puis gonflée par Huber
    const mes = items.map((a, i) => a.mes * x[i] * (a.fr && x[i] < m ? 2 : 1));
    const S0 = items.map((_, i) => items.map((__, j) => base(i, j, mes)));
    const S = S0.map((r, i) => r.map((v, j) => (i === j ? v * gonfle[i] : v)));
    const P = poidsPositifs(S), u = P.u; actif = P.actif; W = u.reduce((s, v) => s + v, 0);
    const m2 = u.reduce((s, v, i) => s + v * x[i], 0) / W;
    parts = u.map((v) => v / W);
    z = x.map((xi, i) => (xi - m2) / Math.sqrt(S0[i][i]));
    const g2 = z.map((zi) => Math.max(1, Math.abs(zi) / R.HUBER_K));
    const fini = Math.abs(m2 - m) < 1e-4 && g2.every((g, i) => Math.abs(g - gonfle[i]) < 1e-3);
    m = m2; gonfle = g2; if (fini) break;
  }
  // rapport de Birge : dispersion des sources au-delà de ce que leurs erreurs expliquent (χ² ÷ (n − 1))
  const mes = items.map((a, i) => a.mes * x[i] * (a.fr && x[i] < m ? 2 : 1));
  const S = items.map((_, i) => items.map((__, j) => (i === j ? base(i, j, mes) * gonfle[i] : base(i, j, mes))));
  const idx = actif.map((a, i) => (a ? i : -1)).filter((i) => i >= 0), na = idx.length;
  const r = idx.map((i) => x[i] - m), Sr = resoudre(idx.map((i) => idx.map((j) => S[i][j])), r), chi2 = r.reduce((s, v, k) => s + v * Sr[k], 0);
  const birge = na > 1 ? Math.max(1, Math.sqrt(chi2 / (na - 1))) : 1;
  return { m, sd: Math.sqrt(1 / W) * birge, birge, parts, gonfle, z, inactif: actif.map((a) => !a) };
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const fr1 = (x: number) => String(r1(x)).replace('.', ',');

export function combiner(sources: Source[], ctx: Contexte): Niveau {
  const Q = evolution(ctx);
  const J: SourceJugee[] = [];
  const items: (Item & { j: SourceJugee; roles: Role[] })[] = [];
  for (const s of sources) {
    const P = pauseDepuis(s.date, ctx), croise = P.jours > 5 && !!ctx.croise && ctx.croise(P.a, P.b);
    // la baisse s'efface avec la reprise : le tableau de Daniels vaut au retour ; après autant de jours de reprise que de jours
    // d'arrêt, plus de baisse (règle de terrain de Tempo, 19 déc. 2026, retour de judo : 4 semaines de reprise et toujours −3,5 %)
    const reprise = P.b < ctx.now - DAY ? (ctx.now - P.b) / DAY : 0, efface = P.jours > 0 ? Math.min(1, reprise / P.jours) : 0;
    // période sans sortie mais sans preuve que la montre était portée : on ne sait pas si tu as couru (retour de judo, 20 déc.)
    const inconnue = P.jours > 5 && !!ctx.preuve && !croise && !ctx.preuve(P.a, P.b);
    const fD = fvdotPause(P.jours, croise), fP = inconnue ? 1 : 1 - (1 - fD) * (1 - efface);
    const f = fP, vd = s.brut * f, s0 = s.s || ERREUR[s.type].s, q = Q(s.date), roles = rolesDe(s);
    const j: SourceJugee = { ...s, vdot: r1(vd), pause: { f, jours: Math.round(P.jours), croise, reprise: Math.round(reprise), inconnue }, sigma: 0, sigmaMesure: Math.round(s0 * vd * 100) / 100,
      sigmaEvol: Math.round(Math.sqrt(q) * vd * 100) / 100, poids: 0, part: 0, partVitesse: 0, partEndurance: 0, roles,
      statut: 'retenue', raison: '', t10: Math.round(tempsPour(vd > 15 ? vd : 30, 10000)) };
    j.sigma = Math.round(Math.hypot(j.sigmaMesure, j.sigmaEvol) * 100) / 100;
    J.push(j);
    if (!(s.brut > 15 && s.brut < 90)) { j.statut = 'écartée'; j.raison = 'valeur hors des tables de Daniels'; continue; }
    items.push({ x: vd, ref: s.brut, mes: s0, t: s.date, groupe: s.groupe, fr: s.type === 'fractionne' || s.type === 'cs' || !!s.minorant, minorant: !!s.minorant, perf: PERF.includes(s.type), m: distanceEquivalente(s), mReel: !!s.m, Q: q, pauseSd: R.INCERT_PAUSE * (1 - (inconnue ? 1 - (1 - fD) * (1 - efface) : f)) * s.brut, j, roles });
  }
  // valeur grossièrement fausse (faute de frappe : 800 m saisi en 5:39 au lieu de 1:59) : à plus de 3 × HUBER_K erreurs de la
  // médiane des autres sources, même réduite par Huber elle élargit toute la fourchette (rapport de Birge). Elle reste affichée,
  // écartée avec sa raison (au moins 3 autres sources ; backtest sur données réelles, 20 déc. 2026).
  if (items.length >= 4) {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i], autres = items.filter((_, k) => k !== i).map((o) => o.x), m = med(autres), sd = Math.hypot(it.mes * it.x, Math.sqrt(it.Q) * it.x);
      if (Math.abs(it.x - m) > 3 * R.HUBER_K * sd) { it.j.statut = 'écartée'; it.j.raison = `valeur aberrante : ${fr1(Math.abs(it.x - m))} points ${it.x > m ? 'au-dessus' : 'en dessous'} de tes autres sources (faute de frappe ?)`; items.splice(i, 1); }
    }
  }
  const vide: Niveau = { vdot: null, bas: null, haut: null, sources: J, predictions: [], vitesse: null, endurance: null, reference: null, principal: null, confiance: null, plan: null };
  if (!items.length) return vide;
  // profil du coureur : pente du VDOT selon la distance (points par doublement), régression pondérée sur ses courses et
  // chronos, rétrécie vers 0 (a priori : pente nulle à ± TAU_DIST, l'équivalence de Daniels) ; chaque chrono est ramené à la
  // distance de référence du niveau avec cette pente, et l'incertitude de la pente s'ajoute à son erreur.
  const dist = items.filter((it) => it.mReel && it.m && it.m > 0);
  let pente = 0, varPente = 0;
  if (dist.length) {
    // pente robuste : un chrono aberrant (800 m saisi en 5:39 au lieu de 1:59 ?) ne doit pas tirer la pente. Un point au bout de
    // l'échelle des distances a un grand bras de levier : Huber ne suffit pas (pente de 4 points par doublement sur les données
    // de judo). Poids de Cauchy (variance × 1 + (z/K)²), en partant de la médiane sans pente (backtest sur données réelles).
    const v0 = dist.map((it) => (it.mes * it.x) ** 2 + it.Q * it.x * it.x), d = dist.map((it) => Math.log2(it.m!));
    const x0 = med(dist.map((it) => it.x)), g = dist.map((it, i) => 1 + ((it.x - x0) / Math.sqrt(v0[i]) / R.HUBER_K) ** 2);
    for (let iter = 0; iter < 6; iter++) {
      const w = v0.map((v, i) => 1 / (v * g[i])), W = w.reduce((a, b) => a + b, 0);
      const db = d.reduce((a, v, i) => a + w[i] * v, 0) / W, xb = dist.reduce((a, it, i) => a + w[i] * it.x, 0) / W;
      const tau = R.TAU_DIST * xb, sxx = d.reduce((a, v, i) => a + w[i] * (v - db) ** 2, 0) + 1 / (tau * tau);
      pente = dist.reduce((a, it, i) => a + w[i] * (d[i] - db) * (it.x - xb), 0) / sxx; varPente = 1 / sxx;
      dist.forEach((it, i) => { const z = (it.x - xb - pente * (d[i] - db)) / Math.sqrt(v0[i]); g[i] = 1 + (z / R.HUBER_K) ** 2; });
    }
  }
  const estimer = (role: Role): (Estimation & { res: Res; its: typeof items }) | null => {
    // toutes les sources comptent : chronos ramenés à la distance de référence ; autres sources de l'autre niveau avec
    // l'écart de profil en plus
    const lRef = Math.log2(role === 'vitesse' ? REF_VITESSE : REF_ENDURANCE);
    const its = items.map((it) => { const dd = it.m ? lRef - Math.log2(it.m) : 0;
      return { ...it, autre: !it.roles.includes(role), adj: pente * dd, profil: it.m ? Math.sqrt(varPente) * Math.abs(dd) / it.x : it.roles.includes(role) ? 0 : R.TAU_PROFIL }; });
    const res = gls(its, (it) => it.x + (it as any).adj)!, ref = gls(its.map((it) => ({ ...it, pauseSd: 0 })), (it) => it.ref + (it as any).adj)!;
    // pas d'extrapolation : le profil par distance déplace le niveau entre tes sources, jamais au-delà de la plus haute ni sous
    // la plus basse (backtest sur données réelles : 20 km estimé à 66,9 avec des sources de 54 à 63, couru à 62)
    const xs = its.map((it) => it.x), rs = its.map((it) => it.ref), borne = (v: number, a: number[]) => Math.min(Math.max(v, Math.min(...a)), Math.max(...a));
    return { vdot: borne(res.m, xs), sd: res.sd, reference: borne(ref.m, rs), birge: res.birge, n: its.length, res, its };
  };
  const V = estimer('vitesse'), E = estimer('endurance');
  // les deux niveaux ne diffèrent que si chacun a au moins une source qui lui est propre
  const propres = (r: Role) => items.some((it) => it.roles.length === 1 && it.roles[0] === r);
  const Vp = V && (propres('vitesse') || !E) ? V : null, Ep = E && (propres('endurance') || !V) ? E : null;
  const P = (Ep || Vp || E || V)!, principal: Role = P === E ? 'endurance' : 'vitesse';
  // parts, statut et raison de chaque source (dans le niveau principal ; l'autre niveau a ses parts à lui)
  const noter = (est: typeof P, cle: 'partVitesse' | 'partEndurance') => est.its.forEach((it, i) => { it.j[cle] = Math.max(0, Math.round(est.res.parts[i] * 100)); });
  if (V) noter(V, 'partVitesse'); if (E) noter(E, 'partEndurance');
  P.its.forEach((it, i) => {
    const g = P.res.gonfle[i];
    it.j.part = Math.max(0, Math.round(P.res.parts[i] * 100)); it.j.poids = P.res.parts[i];
    if (g > 1.0001) { it.j.statut = 'réduite'; it.j.raison = `poids réduit : ${fr1(Math.abs(it.x - P.vdot))} points ${it.x > P.vdot ? 'au-dessus' : 'en dessous'} des autres sources`; }
    else if (P.res.inactif[i]) { if (!it.autre) it.j.raison = 'n’ajoute rien : une source plus récente et plus précise mesure la même période'; }
    else if (it.minorant && it.x < P.vdot) it.j.raison = 'sous ton niveau : dénivelé non reçu, la course était peut-être vallonnée, elle compte moins';
    else if (it.fr && it.x < P.vdot) it.j.raison = 'sous ton niveau : séance peut-être pas courue à fond, elle compte moins';
  });
  // confiance : fourchette relative, nombre de mesures indépendantes (dates à plus de 4 semaines ou sorties différentes), accord
  const dates = P.its.filter((it) => !it.autre).map((it) => it.t).sort((a, b) => b - a), blocs: number[] = [];
  dates.forEach((t) => { if (!blocs.some((b) => Math.abs(b - t) < 28 * DAY)) blocs.push(t); });
  const rel = P.sd / P.vdot, raisons: string[] = [];
  const perf = items.filter((it) => ['course', 'saisi', 'test'].includes(it.j.type)).map((it) => it.t);
  if (!perf.length) raisons.push('aucune course, chrono ni test : niveau tiré de l’entraînement et de la montre');
  else { const age = (ctx.now - Math.max(...perf)) / WEEK; if (age > 12) raisons.push(`dernière course ou chrono il y a ${Math.round(age)} semaines`); }
  if (blocs.length < 2) raisons.push('une seule période de mesure');
  if (P.birge > 1.5) raisons.push('tes sources se contredisent');
  const confiance: Confiance = { niveau: rel <= 0.015 ? 'bonne' : rel <= 0.03 ? 'moyenne' : 'faible', raisons, independantes: blocs.length };
  J.sort((a, b) => (a.statut === 'écartée') === (b.statut === 'écartée') ? b.part - a.part || b.partVitesse - a.partVitesse || b.date - a.date : a.statut === 'écartée' ? 1 : -1);
  const vd = P.vdot, sd = Math.max(0.3, P.sd);
  // plan : opérationnel, abaissé par prudence quand il est incertain ; vitesse = meilleur des deux, endurance si plus bas d'un point
  // seule l'incertitude au-delà de celle d'une course récente compte : une course de la semaine fixe les allures telles quelles (Daniels)
  const prud = (e: Estimation | null) => (e ? e.vdot - R.PRUDENCE * Math.sqrt(Math.max(0, e.sd * e.sd - (ERREUR.course.s * e.vdot) ** 2)) : 0);
  const pv = Math.max(prud(Vp), prud(Ep)) || prud(P), pe = Ep ? prud(Ep) : null;
  const plan = { vdot: r1(pv), vdotE: pe != null && pe < pv - 1 ? r1(pe) : null };
  // temps estimés : 5 km par le niveau de vitesse, 10 km et plus par celui d'endurance
  const pour = (m: number) => (m <= 5100 ? (Vp || P) : (Ep || P)).vdot;
  return { vdot: r1(vd), bas: r1(vd - sd), haut: r1(vd + sd), sources: J,
    predictions: [5000, 10000, 21097.5, 42195].map((m) => ({ m, t: Math.round(tempsPour(pour(m), m)) })),
    vitesse: Vp ? { vdot: r1(Vp.vdot), sd: r1(Vp.sd), reference: r1(Vp.reference), birge: Vp.birge, n: Vp.n } : null,
    endurance: Ep ? { vdot: r1(Ep.vdot), sd: r1(Ep.sd), reference: r1(Ep.reference), birge: Ep.birge, n: Ep.n } : null,
    reference: r1(P.reference), principal, confiance, plan };
}
