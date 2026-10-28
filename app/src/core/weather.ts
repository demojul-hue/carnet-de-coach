// Météo : coût de la chaleur, de l'humidité et du vent sur une sortie, et conseils pour les séances à venir.
//
// Module pur, testé dans app/test/weather.test.ts. Les données viennent d'Open-Meteo (ui/weather.ts).
//
// Chaleur et humidité : indice WBGT estimé à l'ombre par la formule du Bureau australien de météorologie
// (WBGT ≈ 0,567 T + 0,393 e + 3,94, e = pression de vapeur en hPa). La performance est la meilleure vers 7,5 à 15 °C
// de WBGT et baisse au-delà (Mantzios 2022, 1258 courses ; Ely 2007 : 1,7 % → 4,5 % de ralentissement chez les
// meilleurs marathoniens entre 5–10 et 20–25 °C, davantage chez les coureurs plus lents). Pente retenue : 0,35 % par
// °C au-dessus de 12 °C (environ 13 à 15 °C d'air) pour un VDOT de 60, jusqu'à 0,8 % pour un VDOT de 35 ; un peu de coût aussi par grand froid.
// Vent : la résistance de l'air représente environ 0,2 % × v² du coût de la course (Pugh 1971 : ~8 % à 6 m/s) ;
// le vent de face coûte plus que le vent de dos ne rend (environ la moitié, Davies 1980). Sur une boucle, coût moyen
// ≈ a × (0,5 r + 0,75 r²), r = vent / vitesse ; vent à 10 m réduit de 40 % (hauteur du coureur, abri des bâtiments et des arbres).

export interface Wx { t: number; rh: number; dp?: number | null; ws: number; wd?: number | null; sw?: number | null; pr?: number | null }
/** Pression de vapeur (hPa). */
export const vapour = (t: number, rh: number) => (rh / 100) * 6.105 * Math.exp((17.27 * t) / (237.7 + t));
/** WBGT à l'ombre estimé (°C). */
export const wbgt = (t: number, rh: number) => 0.567 * t + 0.393 * vapour(t, rh) + 3.94;
/** Pente du ralentissement dû à la chaleur (fraction par °C de WBGT), selon le niveau. */
export const heatSlope = (vdot: number | null) => { const v = Math.max(35, Math.min(60, vdot ?? 45)); return 0.008 - ((v - 35) / 25) * (0.008 - 0.0035); };
/** Ralentissement dû à la chaleur ou au froid (fraction : 0,03 = 3 % plus lent qu'à température idéale). */
export function heatCost(w: Wx, vdot: number | null) {
  const g = wbgt(w.t, w.rh);
  if (g > 12) return (g - 12) * heatSlope(vdot);
  if (g < 0) return (0 - g) * 0.001;
  return 0;
}
/** Coût du vent sur une boucle (fraction), vent en km/h à 10 m, vitesse de course en m/s. */
export function windCost(wsKmh: number, v: number) {
  if (!(v > 0) || !(wsKmh > 0)) return 0;
  const w = (wsKmh / 3.6) * 0.6; const r = w / v; const a = 0.002 * v * v;
  return a * (0.5 * r + 0.75 * r * r);
}
export interface Cost { heat: number; wind: number; total: number; wbgt: number; label: 'idéal' | 'frais' | 'doux' | 'chaud' | 'très chaud' | 'dangereux' | 'froid' }
export function costOf(w: Wx, v: number, vdot: number | null): Cost {
  const heat = heatCost(w, vdot), wind = windCost(w.ws, v), g = wbgt(w.t, w.rh);
  const label = g >= 28 ? 'dangereux' : g >= 23 ? 'très chaud' : g >= 18 ? 'chaud' : g >= 13 ? 'doux' : g >= 5 ? 'idéal' : g >= 0 ? 'frais' : 'froid';
  return { heat, wind, total: heat + wind, wbgt: g, label };
}
/** Allure équivalente par temps idéal (s/km), à partir de l'allure réelle. */
export const neutralPace = (pace: number, c: Cost) => pace / (1 + c.total);

/* ------------------------------------------------------------------ acclimatation */
/** Sorties des 14 derniers jours par temps chaud (WBGT ≥ 18) : 5 ou plus = acclimatation en bonne voie (Périard 2015). */
export function acclimatation(runs: { date: number; wx?: { wbgt: number } | null; mov: number }[], today: number) {
  const hot = runs.filter((r) => r.date > today - 14 * 86400e3 && r.wx && r.wx.wbgt >= 18 && r.mov >= 30 * 60).length;
  return { hot, state: hot >= 8 ? 'acclimaté' : hot >= 5 ? 'en cours' : 'non acclimaté' as const };
}

/* ------------------------------------------------------------------ plan : séances des 7 prochains jours */
import type { Plan, LogEntry, Part } from './adapt';
export interface DayWx { date: string; hour: number; w: Wx; cooler?: { hour: number; w: Wx } | null }
const DAY = 86400e3;
const key = (t: number) => new Date(t).toISOString().slice(0, 10);
const fP = (s: number) => { const m = Math.floor(s / 60); const r = Math.round(s - m * 60); return r === 60 ? `${m + 1}:00` : `${m}:${String(r).padStart(2, '0')}`; };
const pct = (x: number) => String(Math.round(x * 1000) / 10).replace('.', ',');
const scale = (det: string, f: number) => det.replace(/(\d{1,2}):(\d{2})\/km/g, (_, m, s) => fP((+m * 60 + +s) * f) + '/km');

/** Ajuste les allures des séances des 7 prochains jours selon les prévisions (chaleur, vent), et conseille un horaire plus frais. */
export function applyWeather(plan0: Plan, days: DayWx[], vdot: number | null, today: number): { plan: Plan; log: LogEntry[] } {
  const plan: Plan = structuredClone(plan0); const log: LogEntry[] = [];
  const t0 = Math.floor(today / DAY) * DAY;
  const byDate = new Map(days.map((d) => [d.date, d]));
  for (const w of plan.W) w.days.forEach((d, i) => {
    const t = w.t + i * DAY; if (t < t0 || t >= t0 + 7 * DAY || d.k === 'X' || d.k === 'R' || !d.km) return;
    const fx = byDate.get(key(t)); if (!fx) return;
    const v = 1000 / ((w.pc.E[0] + w.pc.E[1]) / 2);
    const c = costOf(fx.w, d.k === 'Q' ? 1000 / w.pc.T : v, vdot);
    const parts: Part[] = []; const src: string[] = [];
    const from = { title: d.title, km: d.km, det: d.det };
    if (c.label === 'dangereux') {
      parts.push(`Prévision à ${fx.hour} h : ${Math.round(fx.w.t)} °C.`, 'Stress thermique dangereux.', d.k === 'Q' || d.k === 'L' ? 'Séance dure remplacée par un footing court, tôt le matin ou à l’intérieur.' : 'Footing court, tôt le matin ou à l’intérieur, ou repos.');
      const km = Math.min(d.km, 6);
      Object.assign(d, { k: 'E', title: 'Footing (chaleur)', det: `${String(km).replace('.', ',')} km très facile`, km, z: 'Z1', notes: [...(d.notes || []), 'Au frais, en buvant toutes les 15 à 20 min.'] });
      src.push('acsm2023', 'racinais2015');
    } else if (c.total >= 0.015 && (d.k === 'Q' || d.k === 'L')) {
      const f = 1 + c.total;
      d.det = scale(d.det, f);
      parts.push(`Prévision à ${fx.hour} h.`);
      if (c.heat >= 0.01) parts.push(`${Math.round(fx.w.t)} °C et ${Math.round(fx.w.rh)} % d’humidité.`);
      if (c.wind >= 0.01) parts.push(`Vent de ${Math.round(fx.w.ws)} km/h.`);
      parts.push(`Allures ralenties de ${pct(c.total)} % : même effort, même bénéfice qu’à température idéale.`);
      if (c.heat >= 0.01) { (d.notes ||= []).push('Bois avant et pendant.'); src.push('mantzios2022', 'ely2007'); }
      if (c.wind >= 0.01) src.push('pugh1971', 'davies1980');
      if (fx.cooler && costOf(fx.cooler.w, v, vdot).total < c.total - 0.01) parts.push(`Plus frais vers ${fx.cooler.hour} h (${Math.round(fx.cooler.w.t)} °C) si tu peux.`);
    } else return;
    (d.adj ||= []).push({ rule: 'météo', reason: parts.join(' '), parts, src, from });
    log.push({ date: key(t), rule: 'météo', reason: parts.join(' '), parts, src });
  });
  for (const w of plan.W) w.total = w.days.reduce((s, d) => s + d.km + (d.dbl || 0), 0);
  return { plan, log };
}
