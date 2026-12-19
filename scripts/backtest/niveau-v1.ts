// Copie du niveau combiné de la PR 39 (main b938b79), gardée pour le backtest ancien / nouveau (scripts/backtest).
// Niveau (VDOT) combiné : toutes les sources disponibles comptent, chacune selon sa précision (choix de judo, 18 déc. 2026,
// « combinaison pondérée », version rigoureuse). Module pur, testé dans app/test/niveaucombine.test.ts.
//
// 1. Chaque source est traduite en VDOT (tables de Daniels) : course ou chrono saisi, test d'effort (VMA, allure au 2e seuil),
//    vitesse critique tirée des meilleurs efforts de 3 à 20 min (Smyth et Muniz-Pumares 2020), séance de fractionné,
//    seuil et VO2max calculés par la montre, cardio filtré (relation de Swain 1997, seulement sur des blocs réguliers).
// 2. Une pause depuis la mesure la fait baisser (tableau de Daniels, FVDOT-1 ou FVDOT-2 avec sport croisé).
// 3. Chaque source a une erreur typique σ (en % du VDOT), qui grandit avec l'âge de la mesure (+0,5 % par semaine) ;
//    son poids vaut 1 ÷ σ² (moyenne pondérée par l'inverse de la variance, méthode statistique classique).
// 4. Une source qui s'écarte des autres de plus de 3 points et de plus de 2 σ (la sienne et celle des autres réunies) est
//    écartée et signalée. Une séance de fractionné compte comme un plancher : le niveau ne descend pas sous elle.
// 5. Le niveau est la moyenne pondérée des sources retenues, avec sa fourchette ± 1 σ combinée.
// Les σ viennent des études quand elles existent (montres : Molina-Garcia 2022) ; les autres et le +0,5 %/semaine sont des
// règles de terrain de Tempo, dites comme telles dans l'appli.
import { fvdotPause } from '../../app/src/core/engine.ts';

const DAY = 864e5;
const vo2 = (v: number) => -4.6 + 0.182258 * v + 0.000104 * v * v; // v en m/min
const pct = (t: number) => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
export const vdotOf = (m: number, sec: number) => { const t = sec / 60; return vo2(m / t) / pct(t); };
export const tempsPour = (vd: number, m: number) => { let lo = 1, hi = 1000; for (let i = 0; i < 70; i++) { const t = (lo + hi) / 2; vdotOf(m, t * 60) > vd ? lo = t : hi = t; } return (lo + hi) / 2 * 60; };
/** VDOT dont l'allure de seuil (T, 88 % de la VO2max) ou VMA (I, 97,5 %) vaut `sec` par km (Daniels). */
export const vdotAllure = (sec: number, k: 'T' | 'I') => vo2(60000 / sec) / (k === 'T' ? 0.88 : 0.975);

export type TypeSource = 'course' | 'saisi' | 'test' | 'cs' | 'fractionne' | 'seuilMontre' | 'vo2Montre' | 'cardio';
/** Erreur typique de chaque source (fraction du VDOT) et source scientifique (core/sources.ts). */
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
export const DERIVE = 0.005; // +0,5 % d'erreur par semaine d'âge (règle de terrain)

export interface Source { type: TypeSource; label: string; detail: string; date: number; brut: number }
export interface SourceJugee extends Source {
  vdot: number; pause: { f: number; jours: number; croise: boolean }; sigma: number; poids: number; part: number;
  statut: 'retenue' | 'écartée'; raison: string; t10: number;
}
export interface Niveau { vdot: number | null; bas: number | null; haut: number | null; sources: SourceJugee[]; predictions: { m: number; t: number }[] }

export interface Contexte { now: number; jours?: number[]; croise?: (a: number, b: number) => boolean }

/** Pause la plus longue entre la date de la mesure et aujourd'hui, comptée sur les jours de course connus. */
export function pauseDepuis(t: number, ctx: Contexte): { jours: number; a: number; b: number } {
  if (!ctx.jours || !ctx.jours.length) return { jours: 0, a: t, b: t };
  // la pause ne se compte qu'à partir du début des données : avant, on ne sait pas (même règle que engine.ts merge)
  const t0 = Math.max(t, Math.min(...ctx.jours));
  const js = ctx.jours.filter((x) => x > t0 && x <= ctx.now).sort((a, b) => a - b);
  let g = 0, a = t0, b = t0, prev = t0; for (const x of js.concat(ctx.now)) { if (x - prev > g) { g = x - prev; a = prev; b = x; } prev = x; }
  return { jours: g / DAY, a, b };
}

const r1 = (x: number) => Math.round(x * 10) / 10;

export function combiner(sources: Source[], ctx: Contexte): Niveau {
  const J: SourceJugee[] = sources.filter((s) => s.brut > 15 && s.brut < 90).map((s) => {
    const P = pauseDepuis(s.date, ctx), croise = P.jours > 5 && !!ctx.croise && ctx.croise(P.a, P.b);
    const f = fvdotPause(P.jours, croise), vd = s.brut * f;
    const sem = Math.max(0, (ctx.now - s.date) / (7 * DAY)), rel = Math.hypot(ERREUR[s.type].s, DERIVE * sem);
    const sigma = rel * vd;
    return { ...s, vdot: r1(vd), pause: { f, jours: Math.round(P.jours), croise }, sigma: Math.round(sigma * 100) / 100, poids: 1 / (sigma * sigma), part: 0, statut: 'retenue' as const, raison: '', t10: Math.round(tempsPour(vd, 10000)) };
  });
  // écarts : on retire tour à tour la source la plus éloignée de la moyenne des autres, tant qu'elle dépasse 3 points et 2 σ
  const moy = (xs: SourceJugee[]) => { const w = xs.reduce((a, x) => a + x.poids, 0); return xs.reduce((a, x) => a + x.poids * x.vdot, 0) / w; };
  for (;;) {
    const ret = J.filter((x) => x.statut === 'retenue'); if (ret.length < 2) break;
    let pire: SourceJugee | null = null, ecart = 0;
    for (const x of ret) {
      const autres = ret.filter((y) => y !== x), m = moy(autres), e = Math.abs(x.vdot - m);
      const sm = 1 / Math.sqrt(autres.reduce((a, y) => a + y.poids, 0)); // incertitude des autres sources réunies
      if (e > 3 && e > 2 * Math.hypot(x.sigma, sm) && e > ecart) { pire = x; ecart = e; }
    }
    if (!pire) break;
    const m = moy(ret.filter((y) => y !== pire));
    (pire as any).statut = 'écartée'; pire.raison = `${pire.vdot > m ? 'au-dessus' : 'en dessous'} des autres sources de ${String(r1(ecart)).replace('.', ',')} points`;
  }
  const ret = J.filter((x) => x.statut === 'retenue');
  if (!ret.length) return { vdot: null, bas: null, haut: null, sources: J, predictions: [] };
  const W = ret.reduce((a, x) => a + x.poids, 0), sd = Math.max(0.3, 1 / Math.sqrt(W));
  // une séance de fractionné est un plancher (« au moins ce niveau ») : Tempo ne sait pas si elle était courue à fond
  const plancher = Math.max(0, ...ret.filter((x) => x.type === 'fractionne').map((x) => x.vdot));
  const vd = Math.max(moy(ret), plancher);
  J.forEach((x) => { x.part = x.statut === 'retenue' ? Math.round(x.poids / W * 100) : 0; });
  J.sort((a, b) => (a.statut === b.statut ? b.part - a.part || b.date - a.date : a.statut === 'retenue' ? -1 : 1));
  return { vdot: r1(vd), bas: r1(vd - sd), haut: r1(vd + sd), sources: J,
    predictions: [5000, 10000, 21097.5, 42195].map((m) => ({ m, t: Math.round(tempsPour(vd, m)) })) };
}
