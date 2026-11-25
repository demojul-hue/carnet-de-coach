// Distances de course libres (15 km, 20 km, 30 km…) : en plus des distances classiques, un objectif peut viser n'importe
// quelle distance entre 1 et 200 km. Le plan prend les paramètres (affûtage, bloc spécifique, récupération, volume au
// pic) de la distance classique la plus proche en rapport (règle de terrain : un 15 km se prépare entre un 10 km et un semi).
export interface ParamsPlan { taper: number; spec: number; rec: number; peak: number }

export const DIST_MIN = 1000, DIST_MAX = 200000;
/** Distance libre valable (mètres), ou null. */
export function distanceLibre(km: unknown): number | null {
  const v = typeof km === 'string' ? parseFloat(km.replace(',', '.')) : typeof km === 'number' ? km : NaN;
  if (!isFinite(v)) return null; const m = Math.round(v * 1000);
  return m >= DIST_MIN && m <= DIST_MAX ? m : null;
}
/** Paramètres de plan d'une distance : ceux de la distance connue la plus proche (en rapport, pas en écart). */
export function paramsProches(d: number, connus: Record<number, ParamsPlan>): ParamsPlan | undefined {
  if (!(d > 0)) return undefined;
  let best: ParamsPlan | undefined, e = Infinity;
  for (const [k, p] of Object.entries(connus)) { const kd = +k; if (!(kd >= 800)) continue; const x = Math.abs(Math.log(d / kd)); if (x < e) { e = x; best = p; } }
  return best;
}
/** Libellé d'une distance libre : « 15 km », « 20 km », « 12,5 km ». */
export function libelleDistance(d: number, loc = 'fr-FR'): string {
  return `${(d / 1000).toLocaleString(loc, { maximumFractionDigits: 2 })} km`;
}
