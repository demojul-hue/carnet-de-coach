// L'agenda de la semaine, à ta main : on peut échanger deux jours (le lundi et le mardi par exemple).
// `ordre[k]` = indice (0 = lundi) du jour d'origine dont la séance occupe le jour k. L'ordre d'origine est l'identité.
// Module pur : le stockage et l'affichage sont dans ui/plan.ts.

export type Ordre = number[];
export const IDENTITE: Ordre = [0, 1, 2, 3, 4, 5, 6];
const jourOk = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 6;

export function estOrdre(x: unknown): x is Ordre {
  return Array.isArray(x) && x.length === 7 && x.every(jourOk) && new Set(x).size === 7;
}
/** Relit un ordre enregistré ; tout ce qui n'est pas une permutation de 0 à 6 redonne l'ordre d'origine. */
export const lireOrdre = (x: unknown): Ordre => (estOrdre(x) ? [...x] : [...IDENTITE]);
export const estIdentite = (o: Ordre) => o.every((v, k) => v === k);

/** Échange les séances des jours a et b (nouvel ordre, l'ancien n'est pas modifié). */
export function echanger(o: Ordre, a: number, b: number): Ordre {
  const n = [...o];
  if (!jourOk(a) || !jourOk(b) || a === b) return n;
  [n[a], n[b]] = [n[b], n[a]];
  return n;
}
/** Les jours de la semaine dans l'ordre choisi. */
export const appliquer = <T,>(jours: T[], o: Ordre): T[] => o.map((src) => jours[src]);

const DURS = new Set(['Q', 'L', 'R']);
/** Couples de jours qui se suivent et portent tous deux une séance dure (qualité, sortie longue, course). */
export function dursVoisins(kinds: string[], o: Ordre): Array<[number, number]> {
  const dur = (k: number) => DURS.has(kinds[o[k]]);
  const out: Array<[number, number]> = [];
  for (let k = 0; k < 6; k++) if (dur(k) && dur(k + 1)) out.push([k, k + 1]);
  return out;
}
/** Clé d'une semaine : la date de son lundi, AAAA-MM-JJ. */
export const cleSemaine = (t: number) => new Date(t).toISOString().slice(0, 10);
