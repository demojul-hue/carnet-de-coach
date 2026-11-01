// Sorties de vélo, de natation et de randonnée lues sur la montre : elles comptent dans la charge d'entraînement
// (forme, fatigue, fraîcheur) et dans le suivi des plans de triathlon, jamais dans les chiffres de course à pied
// (VDOT, kilomètres, records).
export type Sport = 'bike' | 'swim' | 'hike';
export interface Autre { id: string; source: string; date: number; sport: Sport; name: string; km: number; mov: number; hrAvg: number | null; hrMax: number | null; trimp?: number; trimpEst?: boolean; /** vélo : puissance moyenne, normalisée et meilleure sur 20 min (W) */ pw?: number | null; np?: number | null; p20?: number | null }
interface Act { id?: string | number; source?: string; type?: string; sport?: string; name?: string; start_date?: string; start_date_local?: string; distance?: number; moving_time?: number; elapsed_time?: number; average_heartrate?: number | null; max_heartrate?: number | null ; average_watts?: number | null; weighted_average_watts?: number | null; max20_watts?: number | null }

/** Vélo ou natation d'après le type renvoyé par le serveur (Ride / Swim, ou sport bike / swim). */
export function sportOf(a: Act): Sport | null {
  if (a.sport === 'bike' || a.sport === 'swim' || a.sport === 'hike') return a.sport;
  const t = String(a.type || '');
  if (/^(Ride|VirtualRide|GravelRide|MountainBikeRide|EBikeRide)$/i.test(t)) return 'bike';
  if (/^Swim$/i.test(t)) return 'swim';
  if (/^Hike$/i.test(t)) return 'hike';
  return null;
}
/** Activité du serveur → sortie de vélo ou de natation (null si ce n'en est pas une ou si elle est incomplète). */
export function toAutre(a: Act): Autre | null {
  const sport = sportOf(a); if (!sport) return null;
  const date = Date.parse(a.start_date || (a.start_date_local ? a.start_date_local + 'Z' : ''));
  const dist = +(a.distance ?? 0) || 0, mov = +(a.moving_time ?? a.elapsed_time ?? 0) || 0;
  if (!date || !mov || mov < 300 || dist <= 0) return null;
  return { id: 'w-' + a.id, source: a.source || 'montre', date, sport, name: String(a.name || ({ bike: 'Vélo', swim: 'Natation', hike: 'Randonnée' })[sport]).slice(0, 80), km: dist / 1000, mov: Math.min(mov, (sport === 'hike' ? 24 : 12) * 3600), hrAvg: +(a.average_heartrate ?? 0) || null, hrMax: +(a.max_heartrate ?? 0) || null, ...(sport === 'bike' ? { pw: w(a.average_watts), np: w(a.weighted_average_watts), p20: w(a.max20_watts) } : {}) };
}
const w = (x: unknown) => (x != null && Number.isFinite(+x!) && +x! > 30 && +x! < 2000 ? Math.round(+x!) : null);
/** Même séance vue par deux montres (COROS et Garmin) : même sport, départ à 10 min près, distance à 5 % près. */
export const sameAutre = (a: Autre, b: Autre) => a.id === b.id || (a.sport === b.sport && Math.abs(a.date - b.date) < 10 * 60000 && Math.abs(a.km - b.km) <= Math.max(0.1, 0.05 * Math.max(a.km, b.km)));
export function mergeAutres(base: Autre[], extra: Autre[]): Autre[] {
  const out = base.slice(); for (const x of extra) if (!out.some((y) => sameAutre(x, y))) out.push(x);
  return out.sort((a, b) => a.date - b.date);
}
/** Coefficient appliqué à la charge moyenne d'une minute de course quand la FC manque : règle de terrain
 *  (une heure de vélo facile fatigue moins les jambes qu'une heure de course ; la natation porte le corps). */
export const SANS_FC: Record<Sport, number> = { bike: 0.8, swim: 0.85, hike: 0.5 }; // randonnée : longue mais peu intense
/** Charge (TRIMP de Banister) : avec la FC moyenne si elle existe, sinon durée × charge par minute de course × coefficient. */
export function chargeAutre(o: Autre, trimpW: (bpm: number) => number, perMinRun: number): { trimp: number; est: boolean } {
  if (o.hrAvg && o.hrAvg > 60 && o.sport !== 'swim') return { trimp: (o.mov / 60) * trimpW(o.hrAvg), est: false };
  // natation : la FC au poignet est peu fiable dans l'eau, on garde l'estimation par la durée
  return { trimp: (o.mov / 60) * perMinRun * SANS_FC[o.sport], est: true };
}
/** Minutes faites par jour (clé AAAA-MM-JJ) et par sport, course comprise, pour juger une séance du plan multisport. */
export function minutesParJour(autres: Autre[], runs: { date: number; mov: number }[]) {
  const m = new Map<string, { bike: number; swim: number; run: number; hike: number }>();
  const add = (t: number, s: 'bike' | 'swim' | 'run' | 'hike', min: number) => { const k = new Date(t).toISOString().slice(0, 10); const o = m.get(k) || { bike: 0, swim: 0, run: 0, hike: 0 }; o[s] += min; m.set(k, o); };
  for (const o of autres) add(o.date, o.sport, o.mov / 60);
  for (const r of runs) add(r.date, 'run', r.mov / 60);
  return m;
}
/** Minutes faites qui correspondent à une séance prévue : le sport de la séance, ou tous les sports pour une double séance. */
export function minutesPour(sport: string, jour: { bike: number; swim: number; run: number; hike?: number } | undefined): number | null {
  if (!jour) return null;
  const v = sport === 'bike' ? jour.bike : sport === 'swim' ? jour.swim : sport === 'run' ? jour.run : jour.bike + jour.swim + jour.run;
  return v > 0 ? v : null;
}
