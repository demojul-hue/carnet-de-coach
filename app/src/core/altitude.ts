// Altitude et voyages. Module pur, testé dans app/test/altitude.test.ts.
//
//  - Altitude du lieu où tu es (fournie par Open-Meteo avec la météo de ta position). La VO2max baisse d'environ 6,3 %
//    par 1000 m au-dessus de 300 m (Wehrlin 2006). À partir de 1000 m, les allures des séances dures (seuil, VO2max,
//    allures de course) sont allongées d'environ trois quarts de cette baisse : estimation de Tempo. Les séances de
//    vitesse (répétitions courtes) gardent leur allure, avec plus de récupération (conseil de Daniels).
//  - Acclimatation : les 5 premiers jours au-dessus de 2000 m (3 jours au-dessus de 1500 m), séances dures remplacées par
//    un footing et volume réduit de 20 % (règle de terrain ; Bärtsch 2008 pour les premiers jours difficiles).
//  - Décalage horaire de 3 h ou plus : l'horloge interne se recale d'environ une heure par jour (Waterhouse 2007) ; pas
//    de séance dure pendant ⌈décalage ÷ 2⌉ jours, 4 au plus (règle de terrain).
import { scalePaces, type Adjust, type Part } from './adapt.ts';
import type { Jour, PlanLike } from './reprise.ts';

const DAY = 86400e3;
export interface Lieu { /** altitude en mètres */ alt: number | null; /** arrivée à cette altitude (ms), ou null si inconnue */ depuis: number | null; /** décalage horaire subi (h, signé) et date */ tz?: { h: number; depuis: number } | null }
export interface LogA { date: string; rule: 'altitude' | 'voyage'; reason: string; parts: Part[]; src: string[] }

const jour = (t: number) => Math.floor(t / DAY) * DAY;
const key = (t: number) => new Date(t).toISOString().slice(0, 10);
const r1 = (x: number) => Math.round(x * 10) / 10;
const kmTxt = (x: number) => String(r1(x)).replace('.', ',');
const pct = (x: number) => String(Math.round(x * 1000) / 10).replace('.', ',');

/** Baisse de VO2max (fraction) à cette altitude ; 0 sous 1000 m. */
export const baisseVO2 = (alt: number | null) => (alt == null || alt < 1000 ? 0 : (0.063 * (alt - 300)) / 1000);
/** Facteur appliqué aux allures des séances dures (> 1 : plus lent). */
export const facteurAllure = (alt: number | null) => 1 + 0.75 * baisseVO2(alt);
/** Jours d'acclimatation (séances faciles) selon l'altitude. */
export const joursAcclim = (alt: number | null) => (alt == null ? 0 : alt >= 2000 ? 5 : alt >= 1500 ? 3 : 0);
/** Jours sans séance dure après un décalage horaire. */
export const joursDecalage = (h: number) => (Math.abs(h) < 3 ? 0 : Math.min(4, Math.ceil(Math.abs(h) / 2)));

/** Ce que Tempo dit du lieu, en une ou deux phrases (null si rien à signaler). */
export function resumeLieu(l: Lieu, today: number): { titre: string; texte: string[]; acclim: number } | null {
  const t0 = jour(today); const out: string[] = [];
  const a = l.alt; const b = baisseVO2(a); let acclim = 0;
  if (b > 0) {
    out.push(`Tu es à ${Math.round(a!)} m : ta VO2max y est environ ${pct(b)} % plus basse qu’au niveau de la mer.`);
    out.push(`Les allures des séances dures sont allongées de ${pct(facteurAllure(a) - 1)} % ; cours les footings à la sensation ou au cardio.`);
    const n = joursAcclim(a); if (n && l.depuis != null) { const j = Math.floor((t0 - jour(l.depuis)) / DAY); if (j < n) { acclim = n - j; out.push(`Acclimatation : encore ${acclim} jour${acclim > 1 ? 's' : ''} de séances faciles.`); } }
  }
  if (l.tz && joursDecalage(l.tz.h)) {
    const j = Math.floor((t0 - jour(l.tz.depuis)) / DAY); const n = joursDecalage(l.tz.h);
    if (j < n) out.push(`Décalage horaire de ${Math.abs(l.tz.h)} h : pas de séance dure pendant encore ${n - j} jour${n - j > 1 ? 's' : ''}, et de la lumière du jour le matin.`);
  }
  return out.length ? { titre: b > 0 ? 'En altitude' : 'En voyage', texte: out, acclim } : null;
}

/** Applique altitude, acclimatation et décalage horaire aux 7 prochains jours (le lieu peut changer ensuite). */
export function appliquerLieu<P extends PlanLike>(plan0: P, l: Lieu, today: number): { plan: P; log: LogA[] } {
  const t0 = jour(today); const f = facteurAllure(l.alt); const b = baisseVO2(l.alt);
  const nAcc = joursAcclim(l.alt); const finAcc = l.depuis != null && nAcc ? jour(l.depuis) + nAcc * DAY : -Infinity;
  const finTz = l.tz && joursDecalage(l.tz.h) ? jour(l.tz.depuis) + joursDecalage(l.tz.h) * DAY : -Infinity;
  if (f === 1 && finAcc <= t0 && finTz <= t0) return { plan: plan0, log: [] };
  const plan: P = structuredClone(plan0); const log: LogA[] = [];
  const dur = (d: Jour) => d.k === 'Q' || d.k === 'R' || (d.parts || []).some((p) => p.hard);
  const add = (d: Jour, t: number, rule: 'altitude' | 'voyage', parts: Part[], src: string[], from: Jour) => {
    const reason = parts.map((p) => (typeof p === 'string' ? p : p.b)).join(' ');
    const a: Adjust = { rule, reason, parts, src, from: { title: from.title, km: from.km, det: from.det } };
    d.adj = [...(d.adj || []), a]; log.push({ date: key(t), rule, reason, parts, src });
  };
  const facile = (d0: Jour, red: number): Jour => {
    if (d0.parts) { const ps = d0.parts.map((p) => ({ ...p, hard: false, min: Math.max(10, Math.round((p.min * red) / 5) * 5), det: p.hard ? `Version facile : ${Math.max(10, Math.round((p.min * red) / 5) * 5)} min en endurance.` : p.det })); return { ...d0, k: 'E', parts: ps, min: ps.reduce((s, p) => s + p.min, 0), det: ps.map((p) => p.det).join(' · ') }; }
    const km = r1(Math.max(2, d0.km * red)); return { ...d0, k: 'E', title: 'Footing', km, det: `${kmTxt(km)} km facile, à la sensation`, z: 'Z1–Z2' };
  };
  for (const w of plan.W) w.days.forEach((d0, i) => {
    const t = w.t + i * DAY; if (t < t0 || t >= t0 + 7 * DAY || d0.k === 'X') return;
    if (t < finTz && dur(d0)) {
      const d = facile(d0, 1); add(d, t, 'voyage', [`Décalage horaire de ${Math.abs(l.tz!.h)} h : ton horloge interne se recale d’environ une heure par jour.`, 'La séance', { b: d0.title }, 'devient un footing.'], ['waterhouse2007'], d0); w.days[i] = d; return;
    }
    if (t < finAcc && (dur(d0) || d0.k === 'L' || d0.km || d0.min)) {
      const d = facile(d0, 0.8); add(d, t, 'altitude', [`Acclimatation à ${Math.round(l.alt!)} m : séances faciles et 20 % de volume en moins les ${nAcc} premiers jours.`], ['bartsch2008'], d0); w.days[i] = d; return;
    }
    if (f > 1 && dur(d0)) {
      const d = { ...d0 }; const vitesse = /vitesse/i.test(d0.title) && !/allure/i.test(d0.title);
      if (!vitesse) d.det = scalePaces(d0.det, f);
      if (d.parts) d.parts = d.parts.map((p) => (p.sport === 'run' && p.hard ? { ...p, det: scalePaces(p.det, f) } : p));
      add(d, t, 'altitude', vitesse ? [`Altitude ${Math.round(l.alt!)} m : allures de vitesse inchangées, récupération allongée d’un tiers.`] : [`Altitude ${Math.round(l.alt!)} m : VO2max environ ${pct(b)} % plus basse, allures ${pct(f - 1)} % plus lentes.`, 'Vise le même effort, pas la même allure.'], ['wehrlin2006'], d0);
      w.days[i] = d;
    }
  });
  return { plan, log };
}
