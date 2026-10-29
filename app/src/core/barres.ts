// Les colonnes 3D de l'onglet Évolution : kilomètres des dernières semaines, mis à l'échelle de la plus haute.
export interface Colonne { t: number; km: number; /** 0 à 1, rapporté à la semaine la plus chargée. */ h: number; /** nettement sous la moyenne : semaine allégée ou coupure. */ legere: boolean }
export interface Colonnes { semaines: Colonne[]; max: number; moyenne: number }

export function semainesRecentes(weeks: Array<{ t: number; km: number }>, n = 12): Colonnes {
  const w = weeks.slice(-n).map((x) => ({ t: x.t, km: Number.isFinite(x.km) && x.km > 0 ? x.km : 0 }));
  const max = w.reduce((m, x) => Math.max(m, x.km), 0);
  const moyenne = w.length ? w.reduce((s, x) => s + x.km, 0) / w.length : 0;
  return { max, moyenne, semaines: w.map((x) => ({ ...x, h: max > 0 ? x.km / max : 0, legere: moyenne > 0 && x.km < 0.75 * moyenne })) };
}

/** Minutes courues par semaine (lundi à dimanche) sur les n dernières semaines, pour les colonnes du mode débutant (la valeur est rangée dans `km`). */
export function minutesParSemaine(sorties: Array<{ date: string; min: number }>, now: number, n = 12): Array<{ t: number; km: number }> {
  const DAY = 86400000;
  const lundi = (t: number) => { const d = Math.floor(t / DAY) * DAY; return d - ((new Date(d).getUTCDay() + 6) % 7) * DAY; };
  const fin = lundi(now);
  const out = Array.from({ length: n }, (_, i) => ({ t: fin - (n - 1 - i) * 7 * DAY, km: 0 }));
  for (const s of sorties) {
    const t = Date.parse(s.date + 'T00:00:00Z'); if (!Number.isFinite(t) || !Number.isFinite(s.min) || s.min <= 0) continue;
    const w = out.find((x) => t >= x.t && t < x.t + 7 * DAY); if (w) w.km += s.min;
  }
  return out;
}
