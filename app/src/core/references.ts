// Références chrono saisies à l'onboarding (clé tempo-profil, O.refs) et meilleurs temps affichés dans Progrès.
// La saisie prime sur les temps trouvés dans les séances (meilleurs segments Strava ou de la montre, souvent faussés par le
// GPS), comme le test d'effort prime sur la montre. Le seuil de 8 % est le même que celui du plan (core/engine.ts) :
// règle de terrain de Tempo, pas une valeur publiée.
import { lireCible } from './temps.ts';

const vo2 = (v: number): number => -4.6 + 0.182258 * v + 0.000104 * v * v;
const pct = (t: number): number => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
/** VDOT de Daniels et Gilbert pour une distance (m) courue en sec secondes. */
export const vdotDe = (m: number, sec: number): number => { const t = sec / 60; return vo2(m / t) / pct(t); };

export interface Reference { L: number; t: number; y: number; /** mois (1 à 12), facultatif : sans lui, le 15 juillet */ m?: number }
/** Date d'une référence : son mois s'il est connu, sinon le milieu de l'année. */
export const dateRef = (d: { y: number; m?: number }): number => Date.UTC(d.y, d.m ? d.m - 1 : 6, d.m ? 15 : 1);
export interface Record { ev: string; L: number; y: number; t: number; date?: number; name?: string; decl?: boolean }

const DIST: { [k: string]: number } = { '800': 800, '1500': 1500, '3000': 3000, '5k': 5000, '10k': 10000, semi: 21097.5, mara: 42195 };
export const MARGE = 1.08;

/** Les références lisibles de l'onboarding ; sans année, l'année en cours (comme le plan). */
export function refsDeclarees(refs: unknown, annee: number): Reference[] {
  if (!refs || typeof refs !== 'object') return [];
  const out: Reference[] = [];
  for (const [k, r] of Object.entries(refs as { [k: string]: any })) {
    const L = DIST[k]; if (!L || !r || !r.time) continue;
    const t = lireCible(r.time, L); if (t == null || t <= 0) continue;
    const y = +r.year > 1900 && +r.year <= annee + 1 ? Math.round(+r.year) : annee;
    const m = +r.month >= 1 && +r.month <= 12 ? Math.round(+r.month) : undefined;
    out.push(m ? { L, t, y, m } : { L, t, y });
  }
  return out;
}

/**
 * Meilleurs temps par année : les références saisies remplacent les temps mesurés de la même année et ceux, plus rapides,
 * des années d'avant ; un temps mesuré plus de 8 % au-dessus (en VDOT) de la meilleure référence des 2 dernières années
 * est écarté. Les temps mesurés des années suivantes restent (un nouveau record est possible).
 */
export function fusionRecords(mesures: Record[], refs: Reference[], annee: number, noms: { [L: number]: string }): Record[] {
  if (!refs.length) return mesures.slice();
  const recentes = refs.filter((d) => annee - d.y <= 2);
  const cap = recentes.length ? Math.max(...recentes.map((d) => vdotDe(d.L, d.t))) * MARGE : Infinity;
  const gardes = mesures.filter((r) => {
    const d = refs.find((x) => x.L === r.L);
    if (d && r.y <= d.y && (r.y === d.y || r.t < d.t)) return false;
    return vdotDe(r.L, r.t) <= cap;
  });
  for (const d of refs) if (noms[d.L]) gardes.push({ ev: noms[d.L], L: d.L, y: d.y, t: d.t, date: dateRef(d), name: 'Ta référence (onboarding)', decl: true });
  return gardes;
}
