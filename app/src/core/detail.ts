// Détail d'une séance de course : résumé, tours enregistrés par la montre, temps au kilomètre.
// Calculs purs (testés dans app/test/detail.test.ts). Aucune valeur inventée : une donnée absente n'est pas affichée.

export interface Tour { n: number; temps: string; dist: string; allure: string; fc: string; rapide: boolean }
export interface Detail {
  titre: string;
  resume: [string, string][];
  tours: Tour[];
  km: { n: number; temps: string; ecart: number }[];
  source: 'tours' | 'km' | 'aucun';
}

const fr = (n: number, d = 2): string => n.toFixed(d).replace('.', ',');
/** Durée : « 5:15,7 » sous l'heure (comme la montre, au dixième), « 1:02:03 » au-delà. */
export const duree = (s: number, dixiemes = false): string => {
  if (!isFinite(s) || s < 0) return '—';
  // calcul en entiers (dixièmes ou secondes) : pas d'erreur d'arrondi du type 315,7 → 5:15,6
  const u = dixiemes ? 10 : 1, n = Math.round(s * u), x = n % (60 * u), m = Math.floor(n / (60 * u)) % 60, h = Math.floor(n / (3600 * u));
  const sec = dixiemes ? `${String(Math.floor(x / 10)).padStart(2, '0')},${x % 10}` : String(x).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
/** Allure en min/km ; « — » si la distance est trop courte pour être lisible. */
export const allure = (sec: number, m: number): string => {
  if (!(m > 0) || !(sec > 0)) return '—';
  const p = sec / (m / 1000); if (p > 3600) return '—';
  const n = Math.round(Math.round(p * 100) / 100); // 231,4999… → 231,5 → 232 (pas d'erreur d'arrondi)
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};

export function detailSeance(r: any): Detail {
  const resume: [string, string][] = [];
  if (r.km) resume.push(['Distance', fr(r.km) + ' km']);
  if (r.mov) resume.push(['Temps', duree(r.mov)]);
  if (r.km && r.mov) resume.push(['Allure moyenne', allure(r.mov, r.km * 1000) + ' /km']);
  if (r.elapsed && r.mov && r.elapsed - r.mov >= 60) resume.push(['Temps total, pauses comprises', duree(r.elapsed)]);
  if (r.hrAvg) resume.push(['Cardio moyen', Math.round(r.hrAvg) + ' bpm']);
  if (r.hrMax) resume.push(['Cardio max', Math.round(r.hrMax) + ' bpm']);
  const dplus = r.asc || r.elev; if (dplus) resume.push(['Dénivelé positif', Math.round(dplus) + ' m']);

  // tours : rapide = au moins 10 % plus vite que la médiane des tours (repère d'affichage, pour repérer les répétitions)
  const L = (Array.isArray(r.laps) ? r.laps : []).filter((l: any) => l && l.t > 0 && l.d >= 0);
  const v = L.filter((l: any) => l.d >= 50).map((l: any) => l.d / l.t).sort((a: number, b: number) => a - b);
  const med = v.length ? v[Math.floor(v.length / 2)] : 0;
  const tours: Tour[] = L.length >= 2 ? L.map((l: any, i: number) => ({
    n: i + 1, temps: duree(l.t, true), dist: fr(l.d / 1000), allure: allure(l.t, l.d), fc: l.hr ? String(Math.round(l.hr)) : '—',
    rapide: !!med && l.d >= 50 && l.d / l.t > med * 1.1,
  })) : [];

  // temps au kilomètre (déduits du fichier de la montre), écart à la moyenne en secondes
  const sp: number[] = Array.isArray(r.splits) ? r.splits.filter((x: number) => x > 0) : [];
  const moy = sp.length ? sp.reduce((a, b) => a + b, 0) / sp.length : 0;
  const km = sp.map((t, i) => ({ n: i + 1, temps: duree(t), ecart: Math.round(t - moy) }));

  return { titre: String(r.name || 'Course à pied'), resume, tours, km, source: tours.length ? 'tours' : km.length ? 'km' : 'aucun' };
}
