// Les colonnes 3D de l'onglet Évolution : kilomètres des dernières semaines, mis à l'échelle de la plus haute.
export interface Colonne { t: number; km: number; /** 0 à 1, rapporté à la semaine la plus chargée. */ h: number; /** nettement sous la moyenne : semaine allégée ou coupure. */ legere: boolean }
export interface Colonnes { semaines: Colonne[]; max: number; moyenne: number }

export function semainesRecentes(weeks: Array<{ t: number; km: number }>, n = 12): Colonnes {
  const w = weeks.slice(-n).map((x) => ({ t: x.t, km: Number.isFinite(x.km) && x.km > 0 ? x.km : 0 }));
  const max = w.reduce((m, x) => Math.max(m, x.km), 0);
  const moyenne = w.length ? w.reduce((s, x) => s + x.km, 0) / w.length : 0;
  return { max, moyenne, semaines: w.map((x) => ({ ...x, h: max > 0 ? x.km / max : 0, legere: moyenne > 0 && x.km < 0.75 * moyenne })) };
}
