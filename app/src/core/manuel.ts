// Sorties notées à la main (personnes sans montre, ou montre oubliée). Module pur, testé dans app/test/manuel.test.ts.
//
// Donnée déclarée, pas mesurée : elle compte dans la semaine, dans le plan (séance faite) et dans la liste des sorties, jamais
// dans le VDOT, la fraîcheur ni les records. C'est la règle du projet : qualifier une donnée avant de s'en servir.

export interface SortieManuelle { id: string; /** heure locale, ms */ date: number; /** minutes */ min: number; km: number | null; /** effort perçu, 1 à 5 */ rpe: number | null }
export interface Saisie { /** AAAA-MM-JJ */ jour: string; min: string | number; km?: string | number | null; rpe?: number | null }

const DAY = 864e5;
const num = (v: unknown): number | null => { const s = String(v ?? '').trim().replace(',', '.'); if (!s) return null; const x = Number(s); return Number.isFinite(x) ? x : NaN; };
const jourDe = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

/** Contrôle la saisie : une erreur par phrase, à afficher telle quelle. */
export function lireSaisie(x: Saisie, now: number): { sortie: SortieManuelle } | { erreur: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(x.jour || ''));
  if (!m) return { erreur: 'Choisis le jour de ta sortie.' };
  const j0 = new Date(+m[1], +m[2] - 1, +m[3]).getTime();
  if (j0 > now) return { erreur: 'Ce jour n’est pas encore passé.' };
  if (j0 < now - 730 * DAY) return { erreur: 'Choisis un jour des deux dernières années.' };
  const min = num(x.min), km = num(x.km);
  if (min == null || !(min >= 1 && min <= 1440)) return { erreur: 'Indique la durée en minutes.' };
  if (km != null && !(km >= 0.1 && km <= 300)) return { erreur: 'Vérifie la distance, en kilomètres.' };
  // de 2 à 25 min/km : au-delà, c'est une faute de frappe
  if (km != null && (min / km < 2 || min / km > 25)) return { erreur: 'Durée et distance ne vont pas ensemble : vérifie-les.' };
  const rpe = x.rpe && x.rpe >= 1 && x.rpe <= 5 ? Math.round(x.rpe) : null;
  // midi ce jour-là, ou l'heure actuelle le matin même : jamais dans le futur
  const date = Math.min(j0 + 12 * 36e5, Math.max(now, j0));
  return { sortie: { id: 'h-' + now, date, min: Math.round(min), km: km == null ? null : Math.round(km * 100) / 100, rpe } };
}

/** Sorties à garder à l'affichage : une sortie mesurée le même jour, proche en distance (ou en durée sans distance), la remplace. */
export function sansDoublon(manuel: SortieManuelle[] | null | undefined, runs: { date: number; km?: number; mov?: number }[]): SortieManuelle[] {
  return (manuel || []).filter((s) => s && Number.isFinite(s.date)).filter((s) => !runs.some((r) => {
    if (jourDe(r.date) !== jourDe(s.date)) return false;
    const a = s.km != null && r.km ? s.km / r.km : r.mov ? (s.min * 60) / r.mov : 1;
    return a >= 0.75 && a <= 1.33;
  })).sort((a, b) => a.date - b.date);
}
