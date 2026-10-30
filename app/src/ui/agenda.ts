// L'agenda de la semaine choisi par la personne (voir core/agenda.ts) : gardé sur l'appareil, une entrée par semaine.
import { store } from '../core/util';
import { cleSemaine, estIdentite, lireOrdre, type Ordre } from '../core/agenda';

const CLE = 'coach-ordre';
export const ordreDe = (w: { t: number }): Ordre => lireOrdre((store.get(CLE) || {})[cleSemaine(w.t)]);
export function fixerOrdre(w: { t: number }, o: Ordre) {
  const m = (store.get(CLE) || {}) as Record<string, Ordre>, k = cleSemaine(w.t);
  if (estIdentite(o)) delete m[k]; else m[k] = o;
  store.set(CLE, m);
}
/** Les jours de la semaine tels que la personne les a rangés (les autres modules lisent le plan par ici). */
export function joursRanges<T>(w: { t: number; days: T[] }): T[] { const o = ordreDe(w); return o.map((src) => w.days[src]); }
