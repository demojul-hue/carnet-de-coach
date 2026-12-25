// Séance lue dans un fichier .fit seul (export de l'appli Suunto, de Polar Flow…), sans la liste de la montre : date, sport
// et totaux viennent du message « session » du fichier, sinon des enregistrements. Module pur, testé dans app/test/fichiers.test.ts.
import type { Sport } from './autres';

/** 31 décembre 1989, origine des dates du format FIT (secondes). */
const EPOQUE = Date.UTC(1989, 11, 31) / 1000;
export interface SessionFit { sport?: number; sub?: number; debut?: number; ecoule?: number; t?: number; d?: number; hr?: number; hrMax?: number; asc?: number }
export interface Flux { T: number[]; D: (number | null)[]; H: (number | null)[]; SE?: SessionFit[] }
export interface SeanceFit { sport: 'run' | Sport; date: number; km: number; mov: number; elapsed: number; hrAvg: number | null; hrMax: number | null; elev: number }

/** Codes de sport du profil FIT ; null = sport que Tempo ne lit pas (musculation, ski, marche…). */
export function sportFit(n: number | undefined): SeanceFit['sport'] | null {
  if (n === 1) return 'run';
  if (n === 2 || n === 21) return 'bike';
  if (n === 5) return 'swim';
  if (n === 16 || n === 17) return 'hike';
  return null;
}
/** null si le fichier n'a pas de sport connu, mélange plusieurs sports (triathlon) ou n'a ni distance ni durée. */
export function seanceDeFit(st: Flux | null): SeanceFit | null {
  const SE = (st && st.SE) || []; if (!st || !SE.length) return null;
  if (new Set(SE.map((s) => s.sport)).size > 1) return null;
  const sport = sportFit(SE[0].sport); if (!sport) return null;
  const som = (k: 't' | 'd' | 'ecoule' | 'asc') => SE.reduce((a, s) => a + (s[k] || 0), 0);
  const debut = SE[0].debut ?? st.T[0], fluxT = st.T.length ? st.T[st.T.length - 1] - st.T[0] : 0;
  const fluxD = st.D.reduce<number>((a, x) => (x != null && x > a ? x : a), 0);
  const d = som('d') || fluxD, mov = som('t') || fluxT;
  if (!(debut > 0) || d < (sport === 'swim' ? 100 : 500) || mov < 120) return null;
  const hs = st.H.filter((h): h is number => h != null && h > 0);
  return { sport, date: (debut + EPOQUE) * 1000, km: d / 1000, mov: sport === 'run' ? Math.min(mov, (d / 1000) * 600) : mov, elapsed: som('ecoule') || fluxT || mov,
    hrAvg: SE.length === 1 && SE[0].hr ? SE[0].hr : hs.length ? Math.round(hs.reduce((a, b) => a + b, 0) / hs.length) : null,
    hrMax: Math.max(0, ...SE.map((s) => s.hrMax || 0)) || (hs.length ? hs.reduce((a, b) => Math.max(a, b), 0) : null), elev: som('asc') };
}
