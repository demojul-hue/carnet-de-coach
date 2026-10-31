// Plans multisports : triathlon (S, M, 70.3, Ironman), vélo (cyclosportive, contre-la-montre), natation.
// Module pur, testé dans app/test/multisport.test.ts.
//
// Principes (repris des plans de course à pied) : 80 % du temps en endurance facile et 20 % d'intensité (Seiler 2010),
// progression de la charge par blocs de 3 semaines suivis d'une semaine allégée, phase spécifique proche de l'effort de
// course, affûtage (Mujika 2003). Triathlon : environ 20 % du temps en natation, 50 % à vélo et 30 % en course à pied ;
// enchaînements vélo-course (« briques ») en préparation spécifique, car courir après le vélo s'apprend (Millet 2009).
// Vélo : zones en % de la puissance seuil (FTP) de Coggan (endurance 56–75 %, tempo 76–90 %, sweet spot 88–94 %,
// seuil 95–105 %, VO2max 106–120 %). Natation : allure seuil (CSS, « critical swim speed », Wakayoshi 1992), séries de
// 100 à 400 m avec récupération courte, et technique à chaque séance pour les nageurs moins expérimentés.
// Les durées d'entraînement par semaine sont des fourchettes usuelles des plans d'entraîneurs, pas des résultats d'étude.

export type Sport = 'swim' | 'bike' | 'run';
export type Kind = 'tri' | 'bike' | 'swim';
export interface Event { kind: Kind; lbl: string; swim: number; bike: number; run: number; hours: [number, number]; spec: number; taper: number; rec: number; longRun: number; longBike: number; openWater?: boolean; clm?: boolean }
export const EVENTS: Record<string, Event> = {
  'tri-S': { kind: 'tri', lbl: 'Triathlon S (sprint)', swim: 750, bike: 20, run: 5, hours: [4, 7], spec: 6, taper: 1, rec: 1, longRun: 60, longBike: 120 },
  'tri-M': { kind: 'tri', lbl: 'Triathlon M (olympique)', swim: 1500, bike: 40, run: 10, hours: [6, 9], spec: 8, taper: 1, rec: 1, longRun: 80, longBike: 150 },
  'tri-70.3': { kind: 'tri', lbl: 'Triathlon 70.3 (L)', swim: 1900, bike: 90, run: 21.1, hours: [8, 12], spec: 10, taper: 2, rec: 2, longRun: 110, longBike: 240 },
  'tri-IM': { kind: 'tri', lbl: 'Triathlon Ironman (XL)', swim: 3800, bike: 180, run: 42.2, hours: [10, 16], spec: 12, taper: 3, rec: 3, longRun: 150, longBike: 330 },
  'velo-100': { kind: 'bike', lbl: 'Cyclosportive 100 km', swim: 0, bike: 100, run: 0, hours: [5, 9], spec: 8, taper: 1, rec: 1, longRun: 0, longBike: 240 },
  'velo-160': { kind: 'bike', lbl: 'Cyclosportive 160 km', swim: 0, bike: 160, run: 0, hours: [7, 12], spec: 10, taper: 2, rec: 1, longRun: 0, longBike: 330 },
  'velo-clm': { kind: 'bike', lbl: 'Contre-la-montre 20 km', swim: 0, bike: 20, run: 0, hours: [5, 8], spec: 6, taper: 1, rec: 1, longRun: 0, longBike: 150, clm: true },
  'nat-1500': { kind: 'swim', lbl: 'Natation 1500 m', swim: 1500, bike: 0, run: 0, hours: [3, 6], spec: 6, taper: 1, rec: 1, longRun: 0, longBike: 0 },
  'nat-5k': { kind: 'swim', lbl: 'Natation eau libre 5 km', swim: 5000, bike: 0, run: 0, hours: [4, 8], spec: 8, taper: 1, rec: 1, longRun: 0, longBike: 0, openWater: true },
};
export const isMulti = (d: unknown) => typeof d === 'string' && d in EVENTS;

export interface Ath { pc: { E: [number, number]; T: number; I: number; HM: number; M: number; K10: number }; vdot: number; ftp?: number | null; css?: number | null; weeklyHours?: number | null }
export interface Session { sport: Sport; title: string; det: string; min: number; km: number; z: string; hard: boolean }
export interface MsDay { k: 'Q' | 'E' | 'L' | 'R' | 'X'; sport: Sport | 'multi' | 'brick'; title: string; det: string; km: number; min: number; z: string; parts: Session[]; strength?: boolean }

const fP = (s: number) => { const m = Math.floor(s / 60); const r = Math.round(s - m * 60); return r === 60 ? `${m + 1}:00` : `${m}:${String(r).padStart(2, '0')}`; };
const fT = (s: number) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const r5 = (x: number) => Math.max(5, Math.round(x / 5) * 5);
const r100 = (x: number) => Math.max(100, Math.round(x / 100) * 100);
const fr = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',');

/* ------------------------------------------------------------------ estimation du temps de course */
/** Temps estimé (s) : natation à l'allure CSS + 8 s/100 m, vélo selon la distance, course à pied au niveau actuel
 *  ralentie par la fatigue du vélo, plus les transitions. Une estimation, pas une prédiction validée. */
export function estimate(key: string, a: Ath, runTime: (d: number) => number) {
  const e = EVENTS[key]; const css = a.css || 125;
  const swim = e.swim ? (e.swim / 100) * (css + (e.kind === 'tri' ? 8 : 3)) : 0;
  const kmh = e.kind === 'bike' ? (e.clm ? 35 : e.bike >= 150 ? 26 : 28) : e.bike >= 150 ? 27 : e.bike >= 80 ? 29 : 30;
  const ftpAdj = a.ftp ? Math.max(0.85, Math.min(1.2, Math.cbrt(a.ftp / 230))) : 1; // vitesse ≈ racine cubique de la puissance
  const bike = e.bike ? (e.bike / (kmh * ftpAdj)) * 3600 : 0;
  const slow = e.run >= 40 ? 1.2 : e.run >= 20 ? 1.1 : e.run >= 10 ? 1.06 : 1.04;
  const run = e.run ? runTime(e.run * 1000) * slow : 0;
  const tr = e.kind === 'tri' ? (e.run >= 40 ? 600 : e.run >= 20 ? 360 : 180) : 0;
  return { swim, bike, run, tr, total: swim + bike + run + tr };
}

/* ------------------------------------------------------------------ séances */
const z = (a: Ath, lo: number, hi: number) => (a.ftp ? `${Math.round((a.ftp * lo) / 100)}–${Math.round((a.ftp * hi) / 100)} W` : `${lo}–${hi} % de ta FTP`);
const cssTxt = (a: Ath, d = 0) => (a.css ? `${fP(a.css + d)}/100 m` : d > 5 ? 'allure facile et régulière' : 'allure soutenue mais régulière (7 sur 10)');
const swimSpeed = (a: Ath) => (a.css || 125) + 15; // s/100 m en moyenne sur une séance, récupérations comprises

export function swim(type: 'css' | 'endurance' | 'technique' | 'course' | 'eau', min: number, a: Ath, prog = 0.5, ev?: Event): Session {
  const total = r100((min * 60 * 100) / swimSpeed(a)); const wu = Math.min(400, r100(total * 0.2)); const main = Math.max(200, total - wu - 200);
  if (type === 'technique') {
    const ed = r100(main * 0.5);
    return { sport: 'swim', title: 'Natation · technique', z: 'Z1–Z2', hard: false, min, km: total / 1000,
      det: `${wu} m d’échauffement, ${ed} m d’éducatifs (rattrapé, poings fermés, 6 battements par bras), ${r100(main - ed)} m en nage complète souple, 4 × 50 m rapides, 200 m souples` };
  }
  if (type === 'css') {
    const rep = prog < 0.4 ? 100 : prog < 0.75 ? 200 : 400; const n = Math.max(3, Math.round(main / rep));
    return { sport: 'swim', title: 'Natation · allure seuil (CSS)', z: 'Z4', hard: true, min, km: total / 1000,
      det: `${wu} m d’échauffement, ${n} × ${rep} m à ${cssTxt(a)}, récup. ${rep >= 400 ? 30 : rep >= 200 ? 20 : 15} s, 200 m souples` };
  }
  if (type === 'course' && ev) {
    const rep = ev.swim >= 3000 ? 1000 : ev.swim >= 1500 ? 500 : 250; const n = Math.max(2, Math.round(main / rep));
    return { sport: 'swim', title: 'Natation · allure de course', z: 'Z3', hard: true, min, km: total / 1000,
      det: `${wu} m d’échauffement, ${n} × ${rep} m à ${cssTxt(a, 3)}, récup. 30 s, 200 m souples` };
  }
  if (type === 'eau') return { sport: 'swim', title: 'Natation en eau libre', z: 'Z2–Z3', hard: false, min, km: total / 1000,
    det: `${fr(total / 1000)} km en eau libre si possible (sinon en piscine sans pousser au mur) : regarde devant toutes les 6 à 9 mouvements, 4 départs rapides de 50 m` };
  return { sport: 'swim', title: 'Natation · endurance', z: 'Z2', hard: false, min, km: total / 1000,
    det: `${wu} m d’échauffement, ${Math.max(2, Math.round(main / 400))} × 400 m à ${cssTxt(a, 8)} (dont une au pull-buoy), récup. 20 s, 200 m souples` };
}

export function bike(type: 'endurance' | 'ss' | 'vo2' | 'force' | 'allure' | 'clm' | 'recup', min: number, a: Ath, prog = 0.5, ev?: Event): Session {
  const m = r5(min); const wu = Math.min(20, r5(m * 0.2));
  if (type === 'ss') { const rep = prog < 0.4 ? 10 : prog < 0.75 ? 15 : 20; const n = Math.max(2, Math.min(4, Math.floor((m - wu - 10) / (rep + 5))));
    return { sport: 'bike', title: 'Vélo · sweet spot', z: 'Z3–Z4', hard: true, min: m, km: 0, det: `${wu} min d’échauffement, ${n} × ${rep} min à ${z(a, 88, 93)} (7 sur 10), récup. 5 min facile, le reste en endurance` }; }
  if (type === 'vo2') { const n = prog < 0.5 ? 4 : 5;
    return { sport: 'bike', title: 'Vélo · VO2max', z: 'Z5', hard: true, min: m, km: 0, det: `${wu} min d’échauffement, ${n} × 4 min à ${z(a, 106, 115)} (9 sur 10), récup. 4 min très facile, le reste en endurance` }; }
  if (type === 'force') return { sport: 'bike', title: 'Vélo · force en côte', z: 'Z3', hard: true, min: m, km: 0,
    det: `${wu} min d’échauffement, 5 × 6 min en côte à 60–70 tours/min et ${z(a, 80, 88)}, récup. en descente, le reste en endurance` };
  if (type === 'allure' && ev) { const pct = ev.bike >= 150 ? [68, 75] : ev.bike >= 80 ? [75, 82] : [85, 92]; const rep = ev.bike >= 80 ? (prog < 0.5 ? 20 : 30) : 10; const n = Math.max(2, Math.min(4, Math.floor((m - wu - 10) / (rep + 5))));
    return { sport: 'bike', title: 'Vélo · allure de course', z: 'Z3', hard: true, min: m, km: 0, det: `${wu} min d’échauffement, ${n} × ${rep} min à ${z(a, pct[0], pct[1])} en position de course, récup. 5 min, mange et bois comme en course` }; }
  if (type === 'clm') return { sport: 'bike', title: 'Vélo · seuil (contre-la-montre)', z: 'Z4', hard: true, min: m, km: 0,
    det: `${wu} min d’échauffement, 2 × ${prog < 0.5 ? 15 : 20} min à ${z(a, 95, 100)} en position aéro, récup. 5 min, le reste en endurance` };
  if (type === 'recup') return { sport: 'bike', title: 'Vélo · récupération', z: 'Z1', hard: false, min: m, km: 0, det: `${m} min très facile, souple (90 tours/min), à ${z(a, 45, 55)}` };
  return { sport: 'bike', title: 'Vélo · endurance', z: 'Z2', hard: false, min: m, km: 0, det: `${m} min à ${z(a, 56, 75)} (3 à 4 sur 10), cadence 85–95 tours/min${m >= 120 ? ', mange 40 à 60 g de glucides par heure' : ''}` };
}

export function run(type: 'footing' | 'seuil' | 'vo2' | 'longue' | 'brique' | 'allure', min: number, a: Ath, prog = 0.5, ev?: Event): Session {
  const m = r5(min); const e = (a.pc.E[0] + a.pc.E[1]) / 2; const km = (m * 60) / e;
  const easy = `allure ${fP(a.pc.E[0])}–${fP(a.pc.E[1])}/km`;
  if (type === 'seuil') { const rep = prog < 0.5 ? 6 : 8; const n = Math.max(2, Math.min(5, Math.floor((m - 20) / (rep + 1))));
    return { sport: 'run', title: 'Course · seuil', z: 'Z4', hard: true, min: m, km: km * 1.05, det: `15 min facile, ${n} × ${rep} min à ${fP(a.pc.T)}/km, récup. 1 min trot, retour au calme` }; }
  if (type === 'vo2') return { sport: 'run', title: 'Course · VO2max', z: 'Z5', hard: true, min: m, km: km * 1.05, det: `15 min facile, 5 × 3 min à ${fP(a.pc.I)}/km, récup. 2 min trot, retour au calme` };
  if (type === 'allure' && ev) { const pace = ev.run >= 40 ? a.pc.M * 1.08 : ev.run >= 20 ? a.pc.HM * 1.05 : a.pc.K10 * 1.03; const work = Math.max(10, Math.round((m - 20) * 0.7));
    return { sport: 'run', title: 'Course · allure de course', z: 'Z3', hard: true, min: m, km: km * 1.05, det: `15 min facile, ${work} min à ${fP(pace)}/km (allure visée en triathlon), retour au calme` }; }
  if (type === 'brique' && ev) { const pace = ev.run >= 40 ? a.pc.M * 1.08 : ev.run >= 20 ? a.pc.HM * 1.05 : a.pc.K10 * 1.03;
    return { sport: 'run', title: 'Enchaînement course à pied', z: 'Z3', hard: true, min: m, km, det: `Juste après le vélo, chaussures prêtes : ${m} min dont la moitié à ${fP(pace)}/km. Apprends à trouver ta foulée sur des jambes lourdes` }; }
  if (type === 'longue') return { sport: 'run', title: 'Course · sortie longue', z: 'Z2', hard: false, min: m, km, det: `${fr(km)} km (${m} min) en endurance, ${easy}` };
  return { sport: 'run', title: 'Course · footing', z: 'Z1–Z2', hard: false, min: m, km, det: `${fr(km)} km (${m} min), ${easy}` };
}

/* ------------------------------------------------------------------ semaines */
export type Phase = 'développement' | 'spécifique' | 'affûtage' | 'course' | 'récup' | 'entretien';
const SHARE: Record<Kind, Record<Sport, number>> = { tri: { swim: 0.2, bike: 0.5, run: 0.3 }, bike: { swim: 0, bike: 1, run: 0 }, swim: { swim: 1, bike: 0, run: 0 } };

/** Une semaine : les séances jour par jour (lundi = 0), à partir du temps total visé (minutes). */
export function week(key: string, phase: Phase, minutes: number, a: Ath, prog: number, deload: boolean, raceDay = 6, est?: ReturnType<typeof estimate>): MsDay[] {
  const ev = EVENTS[key]; const sh = { ...SHARE[ev.kind] }; if (key === 'tri-IM') { sh.swim = 0.15; sh.bike = 0.55; }
  const T = minutes * (deload ? 0.7 : 1); const S = T * sh.swim, B = T * sh.bike, R = T * sh.run;
  const days: Session[][] = Array.from({ length: 7 }, () => []);
  const spec = phase === 'spécifique', taper = phase === 'affûtage';
  if (phase === 'course') {
    if (ev.kind !== 'swim') days[1].push(bike('endurance', 45, a));
    if (ev.swim) days[2].push(swim('technique', 30, a));
    if (ev.kind === 'tri') days[3].push(run('footing', 25, a));
    if (raceDay >= 2) { if (ev.swim) days[raceDay - 1].push(swim('technique', 20, a)); else days[raceDay - 1].push(bike('recup', 30, a)); }
    return assemble(days, ev, phase, raceDay, est);
  }
  if (phase === 'récup') {
    if (ev.swim) days[1].push(swim('technique', Math.min(40, S * 0.5 || 30), a));
    if (ev.bike) days[3].push(bike('recup', Math.min(60, B * 0.3 || 45), a));
    if (ev.run) days[5].push(run('footing', 30, a));
    return assemble(days, ev, phase);
  }
  if (ev.kind === 'tri') {
    const nSwim = T >= 360 ? 3 : 2;
    days[1].push(swim(spec ? 'course' : 'css', S / nSwim, a, prog, ev));
    days[1].push(run(spec && ev.run < 20 ? 'vo2' : spec ? 'allure' : 'seuil', R * 0.25, a, prog, ev));
    days[2].push(bike(spec ? (ev.bike >= 80 ? 'allure' : 'vo2') : prog < 0.5 ? 'force' : 'ss', B * 0.25, a, prog, ev));
    days[3].push(swim(spec && ev.openWater !== false && ev.swim >= 1500 ? 'eau' : 'endurance', S / nSwim, a, prog));
    days[3].push(run('footing', R * 0.2, a));
    if (nSwim === 3) days[4].push(swim('technique', S / nSwim, a));
    const longB = Math.min(ev.longBike, B * (T >= 480 ? 0.55 : 0.75)); days[5].push(bike('endurance', longB, a));
    if (spec || taper) days[5].push(run('brique', Math.min(40, R * 0.15), a, prog, ev));
    days[6].push(run('longue', Math.min(ev.longRun, R * (spec || taper ? 0.4 : 0.55)), a));
    if (T >= 480) days[6].push(bike('recup', B * 0.2, a));
  } else if (ev.kind === 'bike') {
    days[1].push(bike(ev.clm ? 'vo2' : prog < 0.5 && !spec ? 'force' : 'ss', B * 0.2, a, prog, ev));
    days[2].push(bike('endurance', B * 0.15, a));
    days[3].push(bike(ev.clm ? 'clm' : spec ? 'allure' : 'ss', B * 0.2, a, prog, ev));
    days[5].push(bike('endurance', Math.min(ev.longBike, B * 0.35), a));
    days[6].push(bike(spec && !ev.clm ? 'allure' : 'endurance', B * 0.1, a, prog, ev));
  } else {
    days[1].push(swim(spec ? 'course' : 'css', S * 0.3, a, prog, ev));
    days[2].push(swim('technique', S * 0.2, a));
    days[3].push(swim('endurance', S * 0.3, a, prog));
    days[5].push(swim(ev.openWater ? 'eau' : spec ? 'course' : 'endurance', S * 0.2, a, prog, ev));
  }
  if (taper) for (const d of days) for (let i = 0; i < d.length; i++) d[i] = { ...d[i], min: r5(d[i].min * 0.65), det: d[i].det, km: d[i].km * 0.65 };
  return assemble(days, ev, phase);
}

function assemble(days: Session[][], ev: Event, phase: Phase, raceDay = -1, est?: ReturnType<typeof estimate>): MsDay[] {
  return days.map((ss, i): MsDay => {
    if (i === raceDay) {
      const parts = est ? [ev.swim ? `natation ≈ ${fT(est.swim)}` : '', ev.bike ? `vélo ≈ ${fT(est.bike)}` : '', ev.run ? `course ≈ ${fT(est.run)}` : ''].filter(Boolean).join(', ') : '';
      return { k: 'R', sport: ev.kind === 'tri' ? 'multi' : ev.kind === 'bike' ? 'bike' : 'swim', title: `Course · ${ev.lbl}`, det: parts ? `Temps estimé : ${parts}. Pars prudemment, mange et bois selon ton plan.` : 'Pars prudemment, mange et bois selon ton plan.', km: ev.run, min: Math.round((est?.total || 0) / 60), z: 'Course', parts: [] };
    }
    if (!ss.length) return { k: 'X', sport: 'run', title: 'Repos', det: '', km: 0, min: 0, z: '', parts: [] };
    const min = ss.reduce((s, x) => s + x.min, 0); const km = ss.filter((x) => x.sport === 'run').reduce((s, x) => s + x.km, 0);
    const hard = ss.some((x) => x.hard); const long = ss.some((x) => /sortie longue/.test(x.title) || (x.sport === 'bike' && x.min >= 150));
    const brick = ss.some((x) => x.title === 'Enchaînement course à pied');
    const title = ss.length === 1 ? ss[0].title : brick ? 'Enchaînement vélo + course' : ss.map((x) => x.title.split(' · ')[0]).join(' + ');
    const det = ss.length === 1 ? ss[0].det : ss.map((x) => `${x.title} (${x.min} min) : ${x.det}`).join(' — ');
    return { k: long ? 'L' : hard ? 'Q' : 'E', sport: brick ? 'brick' : ss.length > 1 ? 'multi' : ss[0].sport, title, det, km: Math.round(km * 10) / 10, min, z: ss.map((x) => x.z).join(' + '), parts: ss };
  });
}

/** Temps d'entraînement par semaine (minutes) : du niveau actuel vers le haut de la fourchette, +6 % par semaine. */
export function hoursPlan(key: string, nWeeks: number, startHours: number | null) {
  const [lo, hi] = EVENTS[key].hours; let h = Math.max(lo, Math.min(hi, startHours ?? lo)); const out: number[] = [];
  for (let i = 0; i < nWeeks; i++) { out.push(Math.round(h * 60)); h = Math.min(hi, h * 1.06); }
  return out;
}
