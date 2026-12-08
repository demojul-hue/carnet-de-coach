import { zonesFc, enduranceSeuil } from './zonesfc.ts';
import { volumePropose } from './planrules.ts';
// Moteur de plan de Tempo v2 : profil (onboarding + montre + Strava) → plan semaine par semaine, et contrôles de sécurité.
// Calculs purs, testés dans app/test/engine.test.ts (dont les 200 profils simulés de l'audit du 3 décembre 2026).
// Sources : Daniels & Gilbert (VDOT), Frandsen 2025 (+10 % de la plus longue sortie), Seiler 2010 (80/20), Swain 1997 (cardio),
// Houmard 1992 et Mujika 2000 (désentraînement), Bosquet 2007 (affûtage), Vickers 2016 (marathon et volume). Les autres seuils
// sont des règles de terrain, dites comme telles dans l'appli.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { choisirFcMax } from './fcmax.ts';
import { evaluerSante, messageSante } from './sante.ts';
import { trailValide, distanceEffort, libelleTrail, longueMax, adapterSemaineV2 } from './trail.ts';
/* Moteur de plan de Tempo v2 : profil (onboarding + montre + Strava) → plan semaine par semaine.
 Fonctions pures, sans DOM : utilisées par l'appli (plan.js) et par les tests (scripts/audit-200). */
export const fr = (n: number): string => (Math.round(n * 10) / 10).toString().replace('.', ',');
export const mmss = (s: number): string => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const hms = (s: number): string => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
const K = (x: number): number => Math.max(1, Math.round(x));

/* ═════════ Daniels & Gilbert : VDOT ↔ temps ↔ allures ═════════ */
const vo2 = (v: number): number => -4.6 + 0.182258 * v + 0.000104 * v * v; // v en m/min
const pct = (t: number): number => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t); // t en min
export const vdotOf = (m: number, sec: number): number => { const t = sec / 60; return vo2(m / t) / pct(t); };
export const timeOf = (vd: number, m: number): number => { let lo = 1, hi = 1000; for (let i = 0; i < 70; i++) { const t = (lo + hi) / 2; vo2(m / t) / pct(t) > vd ? lo = t : hi = t; } return (lo + hi) / 2 * 60; };
const vAt = (vd: number, f: number): number => { const target = vd * f; let lo = 50, hi = 800; for (let i = 0; i < 60; i++) { const v = (lo + hi) / 2; vo2(v) < target ? lo = v : hi = v; } return (lo + hi) / 2; }; // m/min à f × VO2max
const secPerKm = (v: number): number => 60000 / v;
// allures d'entraînement (Daniels) en s/km. R = allure de course sur le mile (Daniels), comme Progrès (core/analyse.ts) ;
// avant : allure du 1 500 m − 1,5 %, soit environ 2 % trop vite (un 400 m en 1:06 au lieu de 1:08 vers VDOT 66).
export interface Paces { E: [number, number]; M: number; T: number; I: number; R: number; REC: number; K3?: number; K5?: number; K10?: number }
// allures voisines, pour varier dans une même séance (pyramide, échelle, seuil qui finit plus vite) :
// K3 = allure de course du 3 km, K5 = du 5 km, K10 = du 10 km, au même VDOT (Daniels). Gardées en rapport de I
// (K3, K5) et de T (K10) pour suivre un test d’effort ou les allures de la semaine. Pour les coureurs lents, un 3 km
// dure plus que les 12 min où l'on tient la VO2 max et se court moins vite que I : K3 reste alors 1,5 % plus vite
// que I, et K10 1,5 % plus vite que T (règle de terrain, pour que l'écart se sente).
const ecarts = (vd: number) => { const I = secPerKm(vAt(vd, 0.975)), T = secPerKm(vAt(vd, 0.88));
  return { k3: Math.min(timeOf(vd, 3000) / 3 / I, 0.985), k5: Math.max(timeOf(vd, 5000) / 5 / I, 1.005), k10: Math.min(timeOf(vd, 10000) / 10 / T, 0.985) }; };
export const avecDerivees = <P extends Paces>(P: P, vd: number): P => { const e = ecarts(vd); return Object.assign(P, { K3: P.I * e.k3, K5: P.I * e.k5, K10: P.T * e.k10 }); };
export const pacesOf = (vd: number): Paces => {
  const T = secPerKm(vAt(vd, 0.88));
  // endurance : 65 à 75 % de la vitesse au seuil (core/zonesfc.ts ; avant : E de Daniels, 65 à 74 % de la VO2max, plus vif)
  const P: any = { E: enduranceSeuil(T), M: timeOf(vd, 42195) / 42.195, T, I: secPerKm(vAt(vd, 0.975)), R: timeOf(vd, 1609.34) / 1.60934 };
  P.REC = P.E[1] + 10; return avecDerivees(P, vd);
};
// temps prédit : Daniels jusqu'au semi ; au-delà, correction par le volume (règle de terrain, d'après Vickers & Vertosick 2016 :
// les coureurs à petit volume courent le marathon plus lentement que l'équivalence ne le prévoit)
export const predict = (vd: number, m: number, kmWeek?: number): number => { const t = timeOf(vd, m); if (m <= 21100) return t; const pen = clamp((60 - (kmWeek || 0)) / 60, 0, 1) * 0.09 * (m / 42195); return t * (1 + pen); };

/* ═════════ Fusion des sources : quelle donnée gagne ═════════ */
// Ordre : mesuré (montre, Strava) > déclaré récent > déclaré ancien > estimé par défaut. Une valeur modifiée à la main
// dans l'onboarding (champ « ed ») passe devant la montre pour le profil (âge, sexe, taille, poids), jamais pour les mesures.
const DIST: Record<string, number> = { '800': 800, '1500': 1500, '3000': 3000, '5k': 5000, '10k': 10000, semi: 21097.5, mara: 42195 };
const KMB: Record<string, number> = { '0': 5, '10': 17, '25': 32, '40': 50, '60': 70 };
export function merge(o: any): { profile: any; src: Record<string, string>; warn: string[] } {
  const src: Record<string, string> = {}, out: any = {}, warn: string[] = [];
  const pick = (k: any, cands: any) => { const c = cands.find(([, v]: any) => v !== undefined && v !== null && v !== '' && !(typeof v === 'number' && isNaN(v))); if (c) { out[k] = c[1]; src[k] = c[0]; } };
  const W: any = o.watch || {}, S: any = o.strava || {}, D: any = o.declared || {};
  pick('age', [['déclaré', D.ed && D.ed.naiss ? D.age : undefined], ['montre', W.age], ['déclaré', D.age]]);
  pick('sexe', [['déclaré', D.ed && D.ed.sexe ? D.sexe : undefined], ['montre', W.sexe], ['déclaré', D.sexe]]);
  pick('poids', [['déclaré', D.ed && D.ed.poids ? D.poids : undefined], ['montre', W.poids], ['déclaré', D.poids]]);
  // volume de départ = celui réglé dans l'onboarding (la montre ou Strava le préremplissent, la personne le confirme) ;
  // les mesures ne servent que s'il manque (demande de Julien, décembre 2026)
  const decl = Number.isFinite(+D.kmv) && +D.kmv > 0 ? Math.round(+D.kmv) : undefined;
  pick('kmWeek', [['déclaré', decl], ['montre', W.km4w], ['Strava', S.km4w], ['déclaré (tranche)', D.km != null ? KMB[D.km] : undefined]]);
  pick('long30', [['montre', W.long30], ['Strava', S.long30]]);
  // la plus longue sortie vraiment mesurée (montre, Strava) : seule elle sert de plancher à la sortie longue du plan
  // (cahier du coach, lot 2 ; avant : l'estimation à 30 % du volume aussi, d'où 33 km pour un spécialiste du 5 km)
  if (out.long30 !== undefined) out.long30Mes = out.long30;
  // volume réglé plus haut que ce que montrent les sorties récentes : la sortie longue de référence suit (25 % du volume)
  if (decl && out.long30 !== undefined && out.long30 < decl * 0.25) { out.long30 = Math.round(decl * 0.25); src.long30 = 'ajusté à ton volume'; }
  if (out.long30 === undefined && out.kmWeek !== undefined) { const nS = Math.max(1, +(o.goal && o.goal.sessions) || 3); out.long30 = Math.round(Math.max(out.kmWeek * 0.3, out.kmWeek / nS * 1.2)); src.long30 = 'estimé d’après ton volume et tes séances'; }
  // une plus longue sortie incompatible avec le volume (2 km pour 90 km par semaine) est corrigée : au moins 1/10 du volume
  if (out.long30 !== undefined && out.kmWeek) out.long30 = Math.max(out.long30, Math.round(out.kmWeek / 10), out.kmWeek >= 10 ? 4 : 0);
  // FC max : même règle que Progrès (core/fcmax.ts) — saisie, puis vue dans les sorties si elle est plausible, puis réglage de la
  // montre, puis formule d'âge. Avant, la plus haute valeur vue était prise sans contrôle : trop basse sans effort à fond.
  {
    const vues = [W.hrMaxMeasured, S.hrMaxMeasured].filter((v: any) => Number.isFinite(+v) && +v > 0).map(Number);
    const sx = out.sexe === 'f' || out.sexe === 'F' ? 'F' : out.sexe ? 'M' : null;
    const T: any = o.test || {}, tMax = Number.isFinite(+T.hrMax) && +T.hrMax >= 120 && +T.hrMax <= 230 ? +T.hrMax : null;
    const F = choisirFcMax({ saisie: tMax ?? D.fcmax, vue: vues.length ? Math.max(...vues) : null, montre: W.hrMaxMontre, age: out.age, sexe: sx });
    if (F.bpm != null) { out.hrMax = F.bpm; src.hrMax = F.src === 'saisie' ? (tMax != null ? 'test d’effort' : 'saisie') : F.src === 'mesurée' ? 'mesurée dans tes sorties' : F.src === 'montre' ? 'réglage de la montre' : sx === 'F' ? 'formule de Gulati' : 'formule de Tanaka'; }
  }
  pick('hrRest', [['test d’effort', o.test && Number.isFinite(+o.test.hrRest) && +o.test.hrRest >= 30 && +o.test.hrRest <= 100 ? +o.test.hrRest : undefined], ['montre', W.hrRest]]);
  // niveau : la meilleure performance, puis ajustée par ce que l'entraînement dit de l'évolution depuis.
  // Une performance ancienne n'est pas « périmée » : la personne a pu progresser comme régresser. Ce qui tranche :
  //  1) (retiré le 7 déc. 2026, cardio de montre jugé peu fiable par Julien) le cardio à l'entraînement ne corrige plus le chrono ;
  //  2) le volume et les pauses : une pause de 2 à 4 semaines coûte ≈ 4 % de VO2max (Houmard 1992),
  //     plus longue jusqu'à 8 % ; un volume en forte baisse coûte un peu ; le volume seul ne prouve pas un progrès ;
  //  3) sans aucune donnée : la performance est gardée telle quelle jusqu'à 12 mois, puis perd 0,4 % par mois (8 % au plus),
  //     ignorée après 3 ans ; la réponse « depuis, je m'entraîne moins » retire 3 %. Le plan se réajuste après 2 à 3 semaines.
  // date du jour : o.now (l'appli la passe toujours) ; `year` seul ne sert qu'aux tests reproductibles (3 décembre de l'année).
  // Avant, l'appli ne passait que l'année : dès janvier, chaque performance paraissait vieillie de 11 mois de trop.
  const now = Number.isFinite(+o.now) && +o.now > 0 ? +o.now : o.year ? Date.UTC(o.year, 11, 3) : Date.now(), DAY = 864e5, perfs: any[] = [];
  const tOf = (p: any) => p.t || (p.year ? Date.UTC(p.year, p.month != null ? p.month - 1 : 6, 15) : now);
  (W.perfs || []).forEach((p: any) => perfs.push({ ...p, from: 'montre' }));
  (S.perfs || []).forEach((p: any) => perfs.push({ ...p, from: 'Strava' }));
  Object.entries(D.refs || {}).forEach(([k, r]: any) => { if (r && r.s && DIST[k]) perfs.push({ m: DIST[k], s: r.s, year: r.year, month: r.month, from: 'déclaré' }); });
  const runs = (W.runs && W.runs.length ? W.runs : S.runs) || [];
  const hrMaxM = out.hrMax, hrRestM = W.hrRest || S.hrRest;
  const cardio = (end: any) => { // médiane des 8 meilleures estimations sur les 90 jours qui finissent à `end`
    if (!hrMaxM || !hrRestM || hrMaxM - hrRestM < 40) return null;
    const est = runs.filter((r: any) => r.t <= end && r.t > end - 90 * DAY && r.hr && r.sec >= 1200 && r.km >= 3).map((r: any) => { const f = (r.hr - hrRestM) / (hrMaxM - hrRestM); if (f < 0.55 || f > 0.92) return null; const x = 3.5 + (vo2(r.km * 1000 / (r.sec / 60)) - 3.5) / f; return x > 20 && x < 90 ? x : null; }).filter(Boolean).sort((a: any, b: any) => b - a).slice(0, 8);
    if (est.length < 3) return null; const m = est.length >> 1; return est.length % 2 ? est[m] : (est[m - 1] + est[m]) / 2;
  };
  const volIn = (a: any, b: any) => runs.filter((r: any) => r.t > a && r.t <= b).reduce((x: any, r: any) => x + r.km, 0) / Math.max(1, (b - a) / (7 * DAY));
  const longestGap = (from: any) => { const ts = runs.filter((r: any) => r.t > from).map((r: any) => r.t).sort((a: any, b: any) => a - b); let g = 0, prev = from; ts.concat(now).forEach((t: any) => { g = Math.max(g, t - prev); prev = t; }); return g / DAY; };
  const adjust = (p: any) => {
    const t = tOf(p), months = (now - t) / (30.44 * DAY);
    if (months < 1) return { f: 1, why: '' };
    // plus de correction par le cardio à l'entraînement (avant : −10 à +6 % selon l'estimation de Swain) : choix de Julien
    // (7 déc. 2026), le cardio de la montre est souvent faux ; le niveau suit les chronos, les pauses et le volume.
    if (runs.some((r: any) => r.t > t)) {
      const gap = longestGap(t), r = volIn(now - 28 * DAY, now) / Math.max(1, volIn(t - 56 * DAY, t));
      let loss = gap >= 28 ? 0.08 : gap >= 14 ? 0.04 : 0; if (r < 0.8) loss += Math.min(0.06, (0.8 - r) * 0.2);
      return { f: 1 - Math.min(0.12, loss), why: loss ? `−${fr(Math.min(0.12, loss) * 100)} % : ${gap >= 14 ? `pause de ${Math.round(gap / 7)} semaines` : 'volume en baisse'} depuis` : 'entraînement régulier depuis, valeur gardée' };
    }
    if (months > 36) return { f: 0, why: '' };
    let f = months > 12 ? 1 - Math.min(0.08, (months - 12) * 0.004) : 1; if (D.since === 'moins') f -= 0.03;
    return { f, why: f < 1 ? `−${fr((1 - f) * 100)} % : ${months > 12 ? 'performance de plus d’un an' : ''}${D.since === 'moins' ? (months > 12 ? ', ' : '') + 'entraînement en baisse depuis' : ''}` : '' };
  };
  const scored = perfs.map((p: any) => { const raw = vdotOf(p.m, p.s), a = adjust(p); return { ...p, raw, vd: raw * a.f, why: a.why, age: (now - tOf(p)) / (30.44 * DAY) }; }).filter((p: any) => p.raw > 15 && p.raw < 90 && p.vd > 0);
  // cohérence : une performance mesurée isolée, nettement au-dessus de toutes les autres (mesurées ou déclarées, sur d'autres
  // distances), est une erreur probable (GPS qui saute, vélo enregistré en course, temps mal lu) : écartée et signalée.
  // Seuil de 6 % : règle de terrain de Tempo (les VDOT d'un même coureur sur des distances différentes restent proches).
  const isolee = (p: any) => { const autres = scored.filter((q: any) => q !== p && q.m !== p.m); if (!autres.length) return false; return p.raw > Math.max(...autres.map((q: any) => q.raw)) * 1.06; };
  // les temps validés dans l'onboarding (moins de 2 ans) font référence : un temps mesuré plus de 8 % au-dessus du meilleur
  // d'entre eux est douteux (une seule séance aberrante donne souvent des « meilleurs temps » sur plusieurs distances à la fois)
  const declRec = scored.filter((p: any) => p.from === 'déclaré' && p.age <= 24);
  const plafond = declRec.length ? Math.max(...declRec.map((q: any) => q.raw)) * 1.08 : Infinity;
  // et le cardio à l'entraînement (Swain) : un temps mesuré plus de 15 % au-dessus du niveau qu'il indique est écarté
  const vCardio = cardio(now), plafondC = vCardio ? vCardio * 1.15 : Infinity;
  const ecartees = scored.filter((p: any) => p.from !== 'déclaré' && (isolee(p) || p.raw > plafond || p.raw > plafondC));
  ecartees.forEach((p: any) => warn.push(`Ton ${lbl(p.m)} en ${hms(p.s)} (${p.from}) est bien plus rapide que tous tes autres temps : probablement une erreur de mesure, Tempo ne s’en sert pas.`));
  const measured = scored.filter((p: any) => p.from !== 'déclaré' && !ecartees.includes(p)), declared = scored.filter((p: any) => p.from === 'déclaré');
  const best = (arr: any) => arr.slice().sort((a: any, b: any) => b.vd - a.vd)[0];
  const bm = best(measured), bd = best(declared);
  // les temps saisis dans l'onboarding priment sur ceux trouvés dans les séances (meilleurs segments Strava ou montre),
  // comme le test d'effort prime sur la montre (choix de Julien, 7 déc. 2026) ; un écart net reste signalé.
  if (bm && bd && Math.abs(bm.raw - bd.raw) / bm.raw > 0.05 && Math.abs(bm.age - bd.age) < 6) warn.push(`Ton ${lbl(bd.m)} déclaré (${hms(bd.s)}) ne colle pas avec tes données mesurées (${lbl(bm.m)} en ${hms(bm.s)}) : Tempo garde ta saisie. Corrige-la dans Moi › Modifier mes réponses si elle n’est plus d’actualité.`);
  const lvl = bd || bm;
  // deux niveaux (cahier du coach, lot 2) : le meilleur chrono, toutes distances, donne la vitesse (VMA, répétitions) ;
  // le meilleur chrono de 3 000 m ou plus donne l'endurance (footings, sortie longue, marathon, seuil). Daniels conseille de
  // tirer les allures de la course la plus proche de l'effort visé : un 800 m rapide ne dit rien de l'endurance.
  // Écart d’un point au moins (règle de terrain de Tempo), sinon un seul niveau comme avant.
  if (lvl) {
    const pool = bd ? declared : measured, longues = pool.filter((p: any) => p.m >= 3000);
    const e = longues.length ? best(longues) : pool.slice().sort((a: any, b: any) => b.m - a.m)[0];
    if (e && lvl.vd - e.vd >= 1) { out.vdotE = Math.round(e.vd * 10) / 10; src.vdotE = `${e.from} · ${lbl(e.m)} en ${hms(e.s)}`; }
  }
  if (lvl) { out.vdot = Math.round(lvl.vd * 10) / 10; src.vdot = `${lvl.from} · ${lbl(lvl.m)} en ${hms(lvl.s)}${lvl.age >= 1 ? `, il y a environ ${Math.round(lvl.age)} mois` : ''}${lvl.why ? ` (${lvl.why})` : ''}`; }
  // pas de performance du tout, mais du cardio : niveau estimé par le cardio seul (prudent)
  if (!lvl) { const c = cardio(now); if (c) { out.vdot = Math.round(c * 10) / 10; src.vdot = 'estimé par ton cardio à l’entraînement (90 derniers jours)'; } }
  out.status = D.cur || (out.kmWeek > 0 ? 'reg' : 'jamais');
  out.years = D.dur || null;
  out.sports = D.sports || []; out.hoursOther = D.h; out.terrain = D.terrain || [];
  out.health = D.sante || {};
  out.santeAccord = Number(D.santeAccord) > 0 ? Number(D.santeAccord) : null; // date de l'accord du médecin (Plan)
  // conflit de volume : déclaré très différent du mesuré
  // pas d'avertissement « Tempo part du mesuré » : le volume réglé dans l'onboarding fait foi
  return { profile: out, src, warn };
}
export const lbl = (m: number): string => ({ 800: '800 m', 1500: '1 500 m', 3000: '3 000 m', 5000: '5 km', 10000: '10 km', 21097.5: 'semi', 42195: 'marathon' })[m] || `${fr(m / 1000)} km`;

/* ═════════ Séances (même structure que l'écran Plan) ═════════ */
export function kit(P: Paces, hr: { vt1: number; vt2: number; z?: number[] } | null): any {
  const paceMid = (k: string): number => k === 'E' ? (P.E[0] + P.E[1]) / 2 : k === 'REC' ? P.REC + 10 : k === 'hill' ? P.E[0] : k === 'fart' ? (P.E[0] + P.T) / 2 : (P as any)[k] as number;
  const recSec = (g: any) => !g.rec ? 0 : g.rec.how === 'descente' ? (g.t || 30) * 1.3 : g.rec.t || (g.rec.how === 'marche' ? g.rec.d * 0.75 : g.rec.d / 1000 * (P.REC + 30));
  const repKm = (g: any) => g.n * (g.d ? g.d / 1000 : g.t / paceMid(g.p)) + (g.n - 1) * (!g.rec || g.rec.how === 'marche' ? 0 : g.rec.d ? g.rec.d / 1000 : recSec(g) / (P.REC + 30));
  const segKm = (g: any) => g.k === 'rep' ? repKm(g) : g.k === 'strides' || g.k === 'drills' ? 0 : g.k === 'walk' ? g.n * (g.run / paceMid('E') + g.walk / 570) : g.km;
  const segSec = (g: any) => g.k === 'rep' ? g.n * (g.t || g.d / 1000 * paceMid(g.p)) + (g.n - 1) * recSec(g) : g.k === 'strides' ? g.n * 60 : g.k === 'drills' ? 300 : g.k === 'walk' ? g.n * (g.run + g.walk) : g.km * paceMid(g.p || 'E');
  const specKm = (sp: any) => sp ? Math.max(1, Math.round(sp.seq.reduce((a: any, g: any) => a + segKm(g), 0))) : 0;
  const specSec = (sp: any) => sp ? sp.seq.reduce((a: any, g: any) => a + segSec(g), 0) : 0;
  const z = hr && hr.z;
  const HR: Record<string, string> = z ? { E: `FC < ${z[1]}`, REC: `FC < ${z[0]}`, M: `FC ${z[1]}–${z[2]}`, T: `FC ${z[2]}–${z[3]}`, I: `FC ≥ ${z[3]} en fin de bloc`, R: 'cardio sans objet, trop court', hill: 'effort fort, contrôlé', fart: 'au ressenti' }
    : hr ? { E: `FC < ${hr.vt1}`, REC: `FC < ${hr.vt1 - 10}`, M: `FC ${hr.vt1 - 2}–${hr.vt1 + 8}`, T: `FC ${hr.vt2}–${hr.vt2 + 8}`, I: `FC ≥ ${hr.vt2 + 8} en fin de bloc`, R: 'cardio sans objet, trop court', hill: 'effort fort, contrôlé', fart: 'au ressenti' }
    : { E: 'aisance respiratoire : tu peux parler', REC: 'très facile', M: 'soutenu, phrases courtes', T: 'quelques mots', I: 'très dur, pas de phrase', R: 'vite et relâché', hill: 'effort fort, contrôlé', fart: 'au ressenti' };
  // allure 10 km : haut de Z4 (zones de Karvonen) ou un peu au-dessus du 2e seuil (test d'effort)
  Object.assign(HR, { K3: HR.I, K5: HR.I, K10: z ? `FC ${Math.round((z[2] + z[3]) / 2)}–${z[3]}` : hr ? `FC ${hr.vt2 + 4}–${hr.vt2 + 10}` : 'quelques mots, à peine' });
  const ZONE: Record<string, string> = { E: 'Z1–Z2', REC: 'Z1', M: 'Z3', T: 'Z4', I: 'Z5', R: 'Z5+', hill: 'Z5', fart: 'Z2–Z4', K3: 'Z5', K5: 'Z5', K10: 'Z4' };
  const tps = (sec: any) => sec < 60 ? `${sec} s` : sec % 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : `${sec / 60} min`;
  const mk = (t: any, f: any, seq: any, o: any = {}) => { const spec = { seq, ...o }; const s: any = { t, f, spec, renfo: !!o.renfo }; s.km = specKm(spec); s.sec = specSec(spec); return s; };
  // échauffement et retour au calme : 5 km au plus, le volume en trop va aux footings (ou au footing du matin)
  const wu = (km: any) => ({ k: 'wu', km: Math.min(km, 5), p: 'E' }), cd = (km: any) => ({ k: 'cd', km: Math.min(km, 5), p: 'REC' });
  const S = {
    footing: (km: any, o: any = {}) => mk(o.title || 'Footing', 'e', [{ k: 'run', km: K(km), p: o.rec ? 'REC' : 'E' }, ...(o.strides ? [{ k: 'strides', n: o.strides }] : [])], { zone: o.rec ? ZONE.REC : ZONE.E, hr: o.rec ? HR.REC : HR.E, renfo: o.renfo }),
    runwalk: (n: any, run: any, walk: any, o: any = {}) => mk(o.title || `Course-marche ${n} × (${tps(run)} course + ${tps(walk)} marche)`, 'e', [{ k: 'walk', n, run, walk, p: 'E' }], { zone: 'Z1–Z2', hr: HR.E, renfo: o.renfo }),
    longue: (km: any, am: any = null, o: any = {}) => {
      km = K(km);
      if (!am) return mk(o.title || 'Sortie longue', 'l', [{ k: 'run', km, p: 'E' }], { zone: 'Z2', hr: HR.E, fuel: km * paceMid('E') > 75 * 60, renfo: o.renfo });
      const core = am.n * am.km + (am.n - 1);
      return mk(`Sortie longue · ${am.n > 1 ? `${am.n} × ${fr(am.km)} km` : fr(am.km) + ' km'} à l’allure ${am.p === 'T' ? 'semi' : 'marathon'}`, 'l', [{ k: 'run', km: Math.max(4, km - core), p: 'E' }, { k: 'rep', n: am.n, d: am.km * 1000, p: am.p || 'M', rec: am.n > 1 ? { d: 1000, how: 'trot facile' } : null }], { zone: 'Z2 + Z3', hr: `${HR.E}, puis ${HR.M}`, fuel: true, renfo: o.renfo });
    },
    seuil: (km: any, n: any, min: any, o: any = {}) => { const g = { k: 'rep', n, t: min * 60, p: 'T', rec: { t: Math.max(60, Math.round(min / 5) * 60), how: 'trot' } }; const core = repKm(g); const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      return mk(`Seuil ${n} × ${min} min`, 'q', [wu(w), { k: 'drills' }, { k: 'strides', n: 3 }, g, cd(c)], { zone: ZONE.T, hr: HR.T, renfo: o.renfo }); },
    vma: (km: any, n: any, d: any, o: any = {}) => { const g = { k: 'rep', n, d, p: 'I', rec: { t: Math.max(60, Math.round(d / 1000 * P.I * 0.85 / 30) * 30), how: 'trot' }, lap: true }; const core = repKm(g); const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      return mk(`VMA ${n} × ${d} m`, 'v', [wu(w), { k: 'drills' }, { k: 'strides', n: 4 }, g, cd(c)], { zone: ZONE.I, hr: HR.I, piste: !!o.piste, renfo: o.renfo }); },
    vitesse: (km: any, n: any, d: any, o: any = {}) => { const g = { k: 'rep', n, d, p: 'R', rec: { d, how: d <= 200 ? 'marche' : 'trot' }, lap: true }; const core = repKm(g); const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      return mk(`Vitesse ${n} × ${d} m`, 'v', [wu(w), { k: 'drills' }, { k: 'strides', n: 4 }, g, cd(c)], { zone: ZONE.R, hr: HR.R, piste: !!o.piste, renfo: o.renfo }); },
    cotes: (km: any, n: any, sec: any, o: any = {}) => { const g = { k: 'rep', n, t: sec, p: 'hill', rec: { how: 'descente' } }; const core = repKm(g); const w = Math.max(2, K(km - core - 1.5));
      return mk(`Côtes ${n} × ${tps(sec)}`, 'v', [wu(w), { k: 'drills' }, g, cd(Math.max(1, K(km - core - w)))], { zone: ZONE.hill, hr: HR.hill, renfo: o.renfo }); },
    fartlek: (km: any, n: any, o: any = {}) => { const g = { k: 'rep', n, t: 60, p: 'fart', rec: { t: 60, how: 'trot' } }; const core = repKm(g); const w = Math.max(2, K(km - core - 1.5));
      return mk(`Footing et ${n} × 1 min allègres`, 'e', [wu(w), g, cd(Math.max(1, K(km - core - w)))], { zone: ZONE.fart, hr: HR.fart, renfo: o.renfo }); },
    allure: (km: any, n: any, dkm: any, p: any, o: any = {}) => { const g = { k: 'rep', n, d: dkm * 1000, p, rec: { t: p === 'M' ? 120 : 90, how: 'trot' } }; const core = repKm(g); const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      return mk(`Allure ${o.label || 'marathon'} ${n} × ${fr(dkm)} km`, 'q', [wu(w), { k: 'strides', n: 3 }, g, cd(c)], { zone: ZONE[p], hr: HR[p], renfo: o.renfo }); },
    // plusieurs blocs dans une séance (pyramide, échelle, 30/30, fartlek Mona…) : chaque bloc est un groupe « rep » ;
    // « apres » = trot entre deux blocs (en secondes), écrit comme un segment de récupération
    blocs: (km: any, title: any, f: any, groups: any[], o: any = {}) => {
      const seq: any[] = []; let core = 0;
      groups.forEach((g0: any, i: number) => {
        const { apres, ...g1 } = g0; const G = { k: 'rep', rec: null, ...(g1.d ? { lap: true } : {}), ...g1 }; seq.push(G); core += repKm(G);
        if (apres && i < groups.length - 1) { const kr = apres / (P.REC + 30); seq.push({ k: 'run', km: Math.round(kr * 100) / 100, p: 'REC', label: 'Récupération', note: `${tps(apres)} de trot` }); core += kr; }
      });
      const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      const warm = f === 'e' ? [wu(w)] : [wu(w), { k: 'drills' }, { k: 'strides', n: 3 }];
      return mk(title, f, [...warm, ...seq, cd(c)], { zone: o.zone, hr: o.hr, piste: !!o.piste, renfo: o.renfo, jeu: o.jeu || null });
    },
    // footing progressif : facile, puis allure marathon, puis seuil sur la fin
    progressif: (km: any, o: any = {}) => { km = K(km); const a = Math.max(2, Math.round(km * 0.5)), b = Math.max(1, Math.round(km * 0.3)), c = Math.max(1, km - a - b);
      return mk('Footing progressif', 'q', [{ k: 'run', km: a, p: 'E', label: `${fr(a)} km facile` }, { k: 'run', km: b, p: 'M', label: `${fr(b)} km plus soutenu` }, { k: 'run', km: c, p: 'T', label: `${fr(c)} km au seuil` }, cd(1)], { zone: 'Z2 → Z4', hr: `${HR.E}, puis ${HR.T}`, renfo: o.renfo }); },
    repos: () => ({ t: 'Repos', f: 'r', spec: null, km: 0, sec: 0, renfo: false }),
    race: (m: any, name: any, goal: any) => ({ t: name, f: 'race', km: Math.round(m / 100) / 10, sec: goal, spec: { seq: [{ k: 'run', km: m / 1000, p: m >= 21000 ? 'M' : 'T' }], zone: 'course', hr: '' } })
  };
  return { S, specKm, specSec, paceMid, repKm, segSec, HR, ZONE };
}

/* ═════════ Le plan ═════════ */
const GOALM: Record<string, number> = { '1500': 1500, '3000': 3000, '5k': 5000, '10k': 10000, semi: 21097.5, mara: 42195 };
const MINW: Record<string, number> = { '1500': 4, '3000': 4, '5k': 4, '10k': 6, semi: 8, mara: 12, trail: 10, autre: 6 };
const DAYS = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];
// volume de référence au pic (km/sem) pour un coureur de VDOT 50 avec 5 sorties ; × niveau ; règle de terrain inspirée des plans de Daniels et Pfitzinger
const PEAK: Record<string, number> = { '1500': 50, '3000': 50, '5k': 48, '10k': 55, semi: 62, mara: 75, autre: 55 };
// part de la semaine que la sortie longue ne dépasse pas (cahier du coach, lot 2 ; avant : rien, jusqu'à 69 à 78 % de la
// semaine). Règle de terrain d'après les plans de Pfitzinger et Higdon : 35 % ; semi avec 4 sorties ou moins : 40 % ;
// marathon et trail long : 50 % avec 4 sorties ou moins (plans « novice » de Higdon), 45 % au-delà. Avec 3 sorties, 50 %
// (Higdon novice : 3 footings courts et la sortie longue), avec 2 sorties, 62 % : sinon un footing devrait dépasser la sortie
// longue pour remplir la semaine.
export const partLongueMax = (goalM: number, n: number): number => Math.max(goalM >= 42000 ? (n <= 4 ? 0.5 : 0.45) : goalM >= 21000 && n <= 4 ? 0.4 : 0.35, n <= 2 ? 0.62 : n === 3 ? 0.5 : 0);
function core(input: any): any {
  const { profile: Pf, src, warn } = merge(input), G = input.goal || {};
  const notes = [], H = Pf.health || {};
  // santé (core/sante.ts, cahier du coach, P0.1) : niveau 3 = avis médical avant l'intensité (endurance douce, pas de course),
  // niveau 4 = symptôme (aucune séance) ; l'accord du médecin indiqué dans l'appli lève les deux
  const SA = evaluerSante(H, Pf.santeAccord), stop = SA.niveau >= 3, sansSeance = SA.niveau === 4;
  const injured = H.blessure === 'oui', pregnant = H.grossesse === 'oui';
  // débutant, reprise ou régulier (cahier du coach, lot 2) : moins de 8 km par semaine ne fait pas un débutant quand on a
  // déjà couru (un chrono, ou deux ans de pratique et plus) : c'est une reprise, en footing continu dès la 1re semaine.
  // Avant : tout coureur sous 8 km/sem partait en course-marche (P30, semi en 1:40 il y a 10 mois).
  const aRef = !!Pf.vdot && !/estimé/.test(src.vdot || '');
  const reprise = Pf.status !== 'jamais' && (Pf.kmWeek || 0) < 8 && (aRef || ['2-5', '5p'].includes(Pf.years));
  const beginner = Pf.status === 'jamais' || ((Pf.kmWeek || 0) < 8 && !reprise);
  // trail : distance et D+ ; le plan se calcule sur le km-effort ITRA (core/trail.ts), la course garde son vrai nom
  const TR = G.dist === 'trail' ? trailValide({ km: G.km || 10, dplus: G.dplus || 0 }) : null;
  const goalM = TR ? distanceEffort(TR) : G.dist === 'autre' ? (G.km || 10) * 1000 : GOALM[G.dist] || 10000;
  const nomCourse = TR ? libelleTrail(TR) : lbl(goalM);
  const courseVoulue = G.type === 'course' && G.weeks != null;
  const course = courseVoulue && !stop; // plan de course suspendu tant que la santé le demande
  let weeks = courseVoulue ? G.weeks : 12;
  const minW = MINW[G.dist] || 6;
  if (course && weeks < minW) notes.push({ k: 'court', t: `${weeks} semaine${weeks > 1 ? 's' : ''} pour un ${nomCourse} : c’est court. Plan d’entretien, rappels d’allure, puis affûtage.` });
  if (weeks > 30) { notes.push({ k: 'long', t: `Course dans ${weeks} semaines : Tempo construit un plan de 24 semaines et te propose d’entretenir ta forme avant.` }); weeks = 24; }
  weeks = Math.max(1, weeks);
  // séances et jours (cahier du coach, P0.4) : « séances » est le total de la semaine, footings du matin compris ;
  // jours de course = total − jours doublés. Avant : n = min(séances, jours cochés), puis les footings du matin en plus.
  const n0 = clamp(+G.sessions || 3, 1, 14);
  const days = (G.days && G.days.length ? G.days : DAYS.slice(0, Math.min(7, n0))).slice().sort((a: any, b: any) => DAYS.indexOf(a) - DAYS.indexOf(b));
  const dbl0 = G.bi === 'oui' && !beginner ? clamp(+G.doubles || 0, 0, Math.floor(n0 / 2)) : 0;
  let n = Math.min(n0 - dbl0, days.length);
  let doubles = Math.min(dbl0, n);
  const dayIdx = (d: any) => DAYS.indexOf(d);
  const longDay = days.includes(G.long) ? G.long : days[days.length - 1];
  // jours de qualité : pas la veille ni le lendemain de la sortie longue, pas deux de suite (nombre selon le total de séances)
  const nQual = stop || pregnant ? 0 : beginner ? (n >= 3 ? 1 : 0) : n + doubles >= 5 ? 2 : n + doubles >= 2 ? 1 : 0;
  const adj = (a: any, b: any) => Math.abs(dayIdx(a) - dayIdx(b)) === 1 || Math.abs(dayIdx(a) - dayIdx(b)) === 6;
  // le jour de piste choisi porte toujours une séance de qualité (même la veille ou le lendemain de la sortie longue),
  // sauf s'il tombe le jour de la sortie longue ; deux jours de piste de suite : le premier seulement
  const pisteDays: string[] = G.piste === 'oui' && Array.isArray(G.pisteDays) ? G.pisteDays.filter((d: any) => days.includes(d) && d !== longDay).sort((a: any, b: any) => dayIdx(a) - dayIdx(b)) : [];
  const qDays: string[] = []; const pref = ['ma', 'je', 'me', 've', 'sa', 'lu', 'di'];
  for (const d of pisteDays) { if (qDays.length >= nQual) break; if (qDays.some((q: any) => q === d || adj(q, d))) continue; qDays.push(d); }
  for (const d of pref) { if (qDays.length >= nQual) break; if (!days.includes(d) || d === longDay || adj(d, longDay) || qDays.some((q: any) => q === d || adj(q, d))) continue; qDays.push(d); }
  if (qDays.length < nQual) for (const d of pref) { if (qDays.length >= nQual) break; if (!days.includes(d) || d === longDay || qDays.some((q: any) => q === d || adj(q, d))) continue; qDays.push(d); }
  if (qDays.length < nQual) notes.push({ k: 'jours', t: `Avec tes jours disponibles, Tempo ne peut placer que ${qDays.length} séance${qDays.length > 1 ? 's' : ''} de qualité sans deux jours durs d’affilée.` });
  // un footing du matin se place un jour facile (ni sortie longue, ni séance de qualité) ; s'il en manque, un jour de course
  // de plus et un doublé de moins (même total)
  const runDaysOf = (k: number) => [...new Set([longDay, ...qDays, ...days])].slice(0, k).sort((a: any, b: any) => dayIdx(a) - dayIdx(b));
  const easyOf = (r: string[]) => r.filter((d: any) => d !== longDay && !qDays.includes(d)).length;
  let runDays = runDaysOf(n);
  while (doubles > easyOf(runDays) && n < days.length) { n++; doubles--; runDays = runDaysOf(n); }
  if (doubles > easyOf(runDays)) doubles = easyOf(runDays);
  const nS = n + doubles; // séances par semaine, footings du matin compris
  if (nS < n0) notes.push({ k: 'jours', t: `Avec tes jours disponibles, Tempo place ${nS} séance${nS > 1 ? 's' : ''} par semaine au lieu de ${n0} : un footing du matin ne se place qu’un jour facile, ni sortie longue ni séance de qualité.` });
  const durMax = (+G.dur || 60) * 60; // durée max d'une séance du lundi au vendredi ; le week-end, 2 h (3 h pour la sortie longue)
  const durOf = (d: any) => (d === 'sa' || d === 'di') ? Math.max(durMax, 7200) : durMax;
  const kmNow = beginner ? Math.min(Pf.kmWeek || 0, 10) : Pf.kmWeek || 20;
  // niveau : mesuré/déclaré, sinon estimation prudente par le statut
  let vd = Pf.vdot;
  if (!vd) { vd = beginner ? 28 : Pf.status === 'rep' ? 33 : clamp(28 + (kmNow || 0) * 0.25, 30, 42); notes.push({ k: 'niveau', t: 'Pas de référence de course récente : allures prudentes au départ, réajustées après 2 à 3 semaines de séances.' }); src.vdot = 'estimé (statut et volume)'; }
  // deux niveaux (merge) : endurance (chronos de 3 000 m et plus) pour les footings, la sortie longue, le marathon et le seuil ;
  // vitesse (meilleur chrono) pour la VMA et les répétitions. Le niveau du plan (prévision, volume) est celui de l'endurance,
  // sauf pour un objectif de moins de 3 000 m.
  const vdS = vd, vdE = Pf.vdotE && Pf.vdotE < vd ? Pf.vdotE : vd;
  if (goalM >= 3000 && vdE < vd) { vd = vdE; src.vdotVitesse = src.vdot; if (src.vdotE) src.vdot = src.vdotE; }
  const P = pacesOf(vd);
  if (vdS > vd + 0.05) { const Q = pacesOf(vdS); P.I = Q.I; P.R = Q.R; }
  if (vdE < vd - 0.05) { const Q = pacesOf(vdE); P.E = Q.E; P.M = Q.M; P.T = Q.T; P.REC = Q.REC; }
  if (vdE < vdS - 0.05) notes.push({ k: 'allures', t: `Allures d’endurance et de seuil tirées de ton ${src.vdotE ? src.vdotE.replace(/^[^·]*· /, '') : 'chrono le plus long'} ; VMA et vitesse de ton meilleur chrono (${src.vdot ? src.vdot.replace(/^[^·]*· /, '').replace(/,.*$/, '') : ''}). Un chrono court ne dit rien de l’endurance.` });
  if (reprise) notes.push({ k: 'reprise', t: 'Reprise : tu as déjà couru. Footing continu dès la 1re semaine, sans intensité les 2 premières, puis le volume remonte doucement. Allures réajustées après 2 à 3 semaines.' });
  const hrMax = Pf.hrMax || 190;
  // zones cardiaques : même règle que Progrès (core/zonesfc.ts) : Karvonen si la FC de repos est connue, sinon % de FC max.
  // Avant : Karvonen à 72 et 86 % avec une FC de repos de 60 inventée quand la montre n'en donnait pas.
  const ZF = zonesFc(hrMax, Pf.hrRest);
  let hr: { vt1: number; vt2: number; z?: number[] } | null = Pf.hrMax ? { vt1: ZF.bornes[1], vt2: ZF.bornes[2], z: ZF.bornes } : null;
  // test d'effort saisi (input.test : { hrMax, hrRest, vt1, vt2, paceVt1, paceVt2, vma, date }) : les seuils mesurés passent avant
  // les repères de Karvonen et les allures de Daniels (un test avec analyse des gaz ou de terrain mesure la personne ; les formules
  // l'estiment). Allures et VMA d'un test de plus de 12 mois ne servent plus (la forme a changé) ; FC max et seuils cardiaques restent.
  const TE: any = input.test || {}, num = (x: any, lo: number, hi: number) => (x != null && x !== '' && Number.isFinite(+x) && +x >= lo && +x <= hi ? +x : null);
  const tVt1 = num(TE.vt1, 90, 215), tVt2 = num(TE.vt2, 100, 225), tAge = num(TE.date, 1, 1e14) != null ? ((+input.now || Date.now()) - +TE.date) / 864e5 : 0;
  const tFrais = tAge <= 365, tPv1 = tFrais ? num(TE.paceVt1, 150, 600) : null, tPv2 = tFrais ? num(TE.paceVt2, 120, 500) : null, tVma = tFrais ? num(TE.vma, 8, 30) : null;
  if (tVt1 != null || tVt2 != null) {
    const v1 = tVt1 ?? (hr ? hr.vt1 : Math.round((tVt2 as number) * 0.88)), v2 = tVt2 ?? (hr ? hr.vt2 : Math.round((tVt1 as number) / 0.88));
    if (v2 > v1 + 4) { hr = { vt1: Math.round(v1), vt2: Math.round(v2) }; src.seuils = 'test d’effort'; } else warn.push('Test d’effort : le 2e seuil doit être au-dessus du 1er ; seuils cardiaques estimés à la place.');
  }
  // allures faciles calées sur le cardio : allure médiane des séances régulières courues en Z2 (FC entre 60 % de la FC de
  // réserve et le premier seuil), 120 derniers jours, 5 séances au moins. Les footings, la récupération et la sortie longue
  // ne sont jamais plus rapides que ça ; seule la borne rapide bouge (jamais plus vite que Daniels). Règle de Tempo
  // (demande de Julien : les allures de Daniels tirées des chronos peuvent être plus rapides que l'endurance réelle).
  const runsHR: any[] = ((input.watch && input.watch.runs && input.watch.runs.length ? input.watch.runs : input.strava && input.strava.runs) || []);
  const nowC = input.now || Date.now();
  if (hr && Pf.hrMax) { // Z2 : du début de Z2 au premier seuil (core/zonesfc.ts)
    const lo = ZF.bornes[0];
    const z2 = runsHR.filter((r: any) => r && r.hr >= lo && r.hr < hr.vt1 && r.km >= 5 && r.sec >= 1500 && r.t > nowC - 120 * 864e5 && r.t <= nowC).map((r: any) => r.sec / r.km).filter((x: number) => x > 150 && x < 600).sort((a: number, b: number) => a - b);
    if (z2.length >= 5) {
      const obs = Math.round(z2.length % 2 ? z2[z2.length >> 1] : (z2[(z2.length >> 1) - 1] + z2[z2.length >> 1]) / 2);
      // choix de Julien (7 déc. 2026) : les footings suivent le chrono (65–75 % de la vitesse au seuil), plus l'allure
      // courue en Z2 (avant : la plage se centrait sur elle, jusqu'à 5:42/km pour un semi en 1:14). Elle reste un repère.
      if (Math.abs(obs - (P.E[0] + P.E[1]) / 2) > 10) notes.push({ k: 'allures', t: `Repère : en Z2 (FC de ${Math.round(lo)} à ${hr.vt1 - 1}), ta montre te voit en moyenne à ${mmss(obs)}/km (${z2.length} séances, 120 derniers jours). Footings et sortie longue du plan : ${mmss(P.E[0])} à ${mmss(P.E[1])}/km, tirés de ton chrono.` });
    }
  }
  // allures du test : au-dessous du 1er seuil pour le facile, le 2e seuil pour le seuil, la VMA pour la VO2max
  // (vVO2max ≈ VMA ; Daniels place l'allure I à 98–100 % de vVO2max). Le marathon et la vitesse (R) gardent Daniels.
  if (tPv1 != null) { P.E = [Math.max(P.E[0], tPv1 + 5), Math.max(P.E[1], tPv1 + 35)]; P.REC = Math.max(P.REC, P.E[1] + 10); }
  if (tPv2 != null && (tPv1 == null || tPv2 < tPv1 - 5)) P.T = tPv2;
  if (tVma != null) P.I = Math.round(3600 / tVma);
  // un test garde l'ordre des allures : la vitesse (R) suit la VMA, le marathon suit le seuil (écarts de Daniels) ;
  // des valeurs qui se contredisent (VMA plus lente que le seuil) sont écartées
  const Pd0 = pacesOf(vd);
  if (P.I >= P.T - 3) { if (tVma != null) warn.push('Test d’effort : la VMA donne une allure plus lente que le seuil ; VMA ignorée.'); P.I = Pd0.I * P.T / Pd0.T; }
  P.R = Math.min(P.R, P.I * Pd0.R / Pd0.I);
  // seuil mesuré par un test : l'allure marathon le suit, avec l'écart de Daniels (avant : seulement si elle tombait plus vite
  // que le seuil ; P29 gardait un marathon tiré du chrono à côté d'un seuil tiré du test)
  if (tPv2 != null || P.M <= P.T + 3) P.M = P.T * Pd0.M / Pd0.T;
  if (P.E[0] <= P.M + 3) P.E = [Math.max(P.E[0], P.M + 15), Math.max(P.E[1], P.M + 45)];
  P.REC = Math.max(P.REC, P.E[1] + 10);
  avecDerivees(P, vd);
  if (tPv1 != null || tPv2 != null || tVma != null) {
    src.allures = 'test d’effort';
    notes.push({ k: 'test', t: `Allures tirées de ton test d’effort : facile plus lent que ${mmss(P.E[0])}/km${tPv2 != null ? `, seuil à ${mmss(P.T)}/km` : ''}${tVma != null ? `, VMA ${tVma} km/h (${mmss(P.I)}/km)` : ''}.` });
  } else if (!tFrais && (TE.paceVt1 || TE.paceVt2 || TE.vma)) notes.push({ k: 'test', t: 'Ton test d’effort a plus d’un an : ses allures ne servent plus, refais-en un pour les mettre à jour.' });
  const KT = kit(P, hr), S = KT.S;
  // objectif de temps
  const pred = predict(vd, goalM, kmNow);
  let target = G.target || null;
  // niveau visé (demande de Julien, décembre 2026) : avec un chrono plus rapide que le niveau actuel, le plan est construit
  // pour ce chrono — volume au pic et allures de qualité montent jusqu'à son niveau (équivalence de Daniels). L'écart est
  // signalé, mais c'est la personne qui décide de son objectif.
  const vdT = target && course && !TR ? vdotOf(goalM, target) : null;
  const vdGoal = vdT != null && vdT > vd && vdT < 85 ? vdT : vd;
  if (target && course && target < pred * 0.95) notes.push({ k: 'cible', t: `Ton objectif (${hms(target)}) est plus rapide de ${Math.round((1 - target / pred) * 100)} % que ce que ton niveau actuel permet d’estimer (${hms(pred)}). Le plan est construit pour ton objectif : le volume et les allures des séances de qualité montent jusqu’à son niveau. C’est au-dessus de tes capacités estimées : à toi de juger.` });
  // volume au pic
  const lvlF = clamp(Math.pow(vdGoal / 50, vdGoal >= 50 ? 2.2 : 1.4), 0.5, 3.1), sessF = clamp(nS / 5, 0.5, 1.4) * (1 + Math.max(0, nS - 7) * 0.08); // séances réelles (avant : jours de course × doublés en plus)
  let peak = (PEAK[G.dist] || 55) * lvlF * sessF;
  // ce que le temps disponible permet : (n-1) séances de semaine plafonnées + une sortie longue de 3 h au plus
  const timeCap = (runDays.filter((d: any) => d !== longDay).reduce((a: any, d: any) => a + durOf(d), 0) + 3 * 3600) / KT.paceMid('E') + doubles * 7;
  if (timeCap < kmNow * 0.95) notes.push({ k: 'temps', t: `Avec ${n} séances et ${Math.round(durMax / 60)} min au plus en semaine, ton volume plafonne vers ${Math.round(timeCap)} km par semaine, sous ton volume actuel (${Math.round(kmNow)} km). Ajoute du temps ou une séance pour le garder.` });
  // plus de plafond « 1,7 × le volume actuel + 10 km » (décembre 2026) : le volume au pic suit l'objectif ; la hausse reste
  // limitée semaine après semaine (+7 % au plus, +5 % pour moins de 6 mois de course, une semaine allégée sur quatre)
  const peakBut = Math.min(peak, 230);
  peak = Math.min(peak, timeCap, 230);
  if (!beginner) peak = Math.max(peak, Math.min(kmNow * (weeks >= 10 ? 1.15 : 1), timeCap, 230));
  // marathon : un pic d'au moins 45 km si le temps le permet (plans débutants de Higdon ou Hansons : 40 à 55 km au pic)
  if (goalM >= 42000 && !beginner && weeks >= 14) peak = Math.max(peak, Math.min(45, timeCap));
  // volume au pic choisi par le coureur (proposition de Tempo ou son propre chiffre) : respecté, dans les limites de sécurité
  const voulu = Number(G.peak), aVoulu = Number.isFinite(voulu) && voulu > 0 && !beginner;
  const limVoulu = Math.min(timeCap, 230);
  if (aVoulu) peak = Math.min(voulu, limVoulu);
  if (stop) { peak = Math.min(peak, kmNow || 10); notes.push({ k: 'sante', t: messageSante(SA) }); }
  else if (SA.accord) notes.push({ k: 'sante', t: 'Accord de ton médecin indiqué : plan complet. Signale toute douleur à la poitrine, essoufflement inhabituel ou malaise, et arrête la séance.' });
  else if (SA.niveau === 2) notes.push({ k: 'sante', t: 'Maladie chronique ou traitement : parles-en à ton médecin, surtout avant les séances intenses.' });
  if (pregnant) { peak = Math.min(peak, kmNow * 0.8 || 10); notes.push({ k: 'sante', t: 'Grossesse ou post-partum : pas d’intensité, volume réduit, avis médical conseillé (ACOG 2020).' }); }
  if (injured) notes.push({ k: 'sante', t: 'Blessure déclarée : 3 semaines de reprise en endurance facile, sans intensité, avant le plan.' });
  // phases
  const taper = !course || input.noRace ? 0 : goalM >= 42000 ? 3 : goalM >= 10000 ? 2 : 1; // 10 km : 2 semaines (70 puis 50 %), choix de Julien (déc. 2026), dans la fourchette de Bosquet 2007 (8 à 14 j)
  const build = Math.max(0, weeks - taper), baseW = Math.max(injured ? 3 : 0, Math.round(build * 0.35)), specW = Math.round(build * 0.3), devW = Math.max(0, build - baseW - specW);
  const phaseOf = (w: any) => w <= baseW ? 0 : w <= baseW + devW ? 1 : w <= build ? 2 : 3;
  const PH = [['Base', 1, baseW], ['Développement', baseW + 1, baseW + devW], ['Spécifique', baseW + devW + 1, build], ['Affûtage', build + 1, weeks]].map(([nm, a, b]: any) => ({ n: nm, a, b })).filter((p: any) => p.b >= p.a);
  // volumes semaine par semaine : +7 % au plus (au moins +1,5 km pour les petits volumes, sans dépasser +12 %), une semaine allégée sur quatre (−20 %)
  // moins de 6 mois de course : +5 % par semaine au plus (tendons et os s'adaptent plus lentement que le cœur ; règle de terrain)
  const ramp = Pf.years === 'lt6' ? 0.05 : 0.07;
  const VOL = [], LIGHT = new Set();
  let v = beginner ? Math.max(6, kmNow) : Math.max(kmNow * (injured ? 0.7 : 1), 8), lastFull = v;
  if (aVoulu && peak < v) { v = Math.max(8, peak); lastFull = v; } // pic choisi sous le volume actuel : on part de ce pic
  for (let w = 1; w <= weeks; w++) {
    const ph = phaseOf(w);
    if (ph === 3) { const k = w - build; const f = taper === 3 ? [0.75, 0.6, 0.45][k - 1] : taper === 2 ? [0.7, 0.5][k - 1] : 0.55; VOL.push(Math.max(beginner ? 4 : 6, Math.round(lastFull * f))); continue; }
    if (w > 1 && w % 4 === 0 && build - w >= 2) { LIGHT.add(w); VOL.push(Math.round(lastFull * 0.8)); continue; }
    if (w > 1) v = Math.min(peak, Math.max(v, lastFull) + clamp(lastFull * ramp, 1.5, lastFull * 0.12));
    if (injured && w <= 3) v = Math.min(v, kmNow * 0.7 + w);
    // reprise après blessure : les 3 premières semaines restent sous le volume d'avant (avant : remontées aussitôt au volume
    // actuel, ce qui annulait la reprise ; ça ne se voyait pas car le jour de qualité restait vide)
    if (!(injured && w <= 3)) v = Math.max(v, Math.min(peak, kmNow));
    lastFull = v; VOL.push(Math.round(v));
  }
  // sortie longue : plafond = plus longue des 30 derniers jours (puis des 4 dernières semaines) + 10 % (Frandsen 2025), ≤ 3 h, et une part du volume
  // trail : la sortie longue se compte en durée (core/trail.ts, longueMax : 2 h 30 à 4 h selon le km-effort), en km-effort
  const trailL = TR ? Math.floor(longueMax(TR) * 60 / P.E[1]) : 0;
  // durée au plus de la sortie longue : 3 h comptées à la borne rapide de l'endurance (route), la durée du trail sinon
  const timeLOf = () => TR ? Math.floor(longueMax(TR) * 60 / P.E[0]) : Math.floor(3 * 3600 / P.E[0]);
  const goalLong0 = TR ? Math.max(12, Math.min(trailL, goalM / 1000 * 0.6)) : goalM >= 42000 ? (vd >= 55 ? 35 : 32) : goalM >= 21000 ? Math.min(24, goalM / 1000 * 1.1) : goalM >= 10000 ? 16 : 12;
  // pour un gros volume, la sortie longue suit la semaine même sur 5 et 10 km (≈ 20 à 25 % du volume)
  const goalLongOf = (V: any) => goalM >= 42000 || TR ? goalLong0 : Math.max(goalLong0, Math.min(V * (goalM >= 21000 ? 0.25 : 0.22), goalM >= 21000 ? 30 : 26));
  let goalLong = goalLong0;
  const longs = [Pf.long30 || Math.round(kmNow * 0.3) || 0];
  const piste = G.piste === 'oui';
  const isTrack = (slot: number) => piste && pisteDays.includes(qDays[slot]);
  const weeksOut: any[] = [];
  // course-marche étirée sur la durée du plan (cahier du coach, lot 2) : les 12 paliers se répartissent sur les semaines
  // pleines avant la course (on en saute si le plan est court) ; après la table, footing de 30 min qui grandit de 10 % par semaine
  const rwWeeks: number[] = []; for (let w = 1; w <= weeks; w++) if (phaseOf(w) < 3 && !LIGHT.has(w)) rwWeeks.push(w);
  let rwMin = 30, rwLong = 30;
  const maxL = TR ? timeLOf() : Math.min(timeLOf(), 35); // route : jamais plus de 35 km (choix de Julien, 8 déc. 2026 ; avant : 40 km dès VDOT 70)
  let partNote = false;
  let rwStep = 0, prevActual = 0, prevReal = 0, qWeek = 0; // qWeek : semaines avec séances de qualité, pour faire tourner les formes
  for (let w = 1; w <= weeks; w++) {
    const ph = phaseOf(w), light = LIGHT.has(w);
    // la hausse part de ce qui a vraiment été placé la semaine d'avant (pas seulement de la cible)
    const V = ph < 3 && !light && prevActual ? Math.min(VOL[w - 1], Math.max(prevActual * 1.08, prevActual + 1.5)) : VOL[w - 1];
    const out = DAYS.map(() => S.repos());
    // —— débutant : course-marche (règle de terrain, progression type « du canapé au 5 km ») ——
    if (beginner && (kmNow < 8 || Pf.status === 'jamais')) {
      const RW = [[8, 60, 90], [8, 90, 90], [6, 120, 90], [6, 180, 90], [5, 240, 90], [4, 300, 90], [3, 480, 90], [2, 600, 60], [2, 900, 60], [1, 1200, 0], [1, 1500, 0], [1, 1800, 0]];
      const serre = course && !input.noRace && rwWeeks.length < RW.length;
      const idx = (k: number) => serre ? Math.round(k * (RW.length - 1) / Math.max(1, rwWeeks.length - 1)) : k;
      const st = RW[Math.min(RW.length - 1, light ? idx(Math.max(0, rwStep - 1)) : idx(rwStep))];
      runDays.forEach((d: any) => { const sec = Math.min(st[1], durOf(d)); out[dayIdx(d)] = st[0] > 1 ? S.runwalk(st[0], st[1], st[2]) : (() => { const f1 = S.footing(2, { title: `Footing ${Math.round(sec / 60)} min sans marcher` }); f1.km = Math.round(sec / KT.paceMid('E') * 10) / 10; f1.spec.seq[0].km = f1.km; f1.sec = sec; return f1; })(); });
      if (!light) rwStep++;
      // après la table : en minutes (avant : en km arrondis, la progression restait bloquée vers 9 km par semaine)
      if (rwStep > RW.length && ph < 3) {
        if (!light) { rwMin = Math.min(45, rwMin * 1.1); rwLong = Math.min(75, rwMin * 1.4, rwLong * 1.1); }
        const m = light ? rwMin * 0.85 : rwMin, mL = light ? rwLong * 0.85 : rwLong;
        // sortie longue : +10 % par semaine jusqu'à 1,4 × le footing (75 min au plus), et +1 km au plus sur 4 semaines
        const capRw = Math.max(...longs.slice(-4)) + 1;
        runDays.forEach((d: any) => { let mn = Math.min(d === longDay ? mL : m, durOf(d) / 60); if (d === longDay) mn = Math.min(mn, capRw * KT.paceMid('E') / 60); const s1 = d === longDay ? S.longue(2, null, { title: `Sortie longue ${Math.round(mn)} min` }) : S.footing(2, { title: `Footing ${Math.round(mn)} min` });
          // durée exacte, km au dixième (le kilomètre arrondi faisait des sauts de 30 % sur de si petites séances)
          s1.km = Math.round(mn * 60 / KT.paceMid('E') * 10) / 10; s1.spec.seq[0].km = s1.km; s1.sec = Math.round(mn * 60); out[dayIdx(d)] = s1; });
      }
      if (w === weeks && course && !input.noRace) out[dayIdx(longDay)] = S.race(goalM, nomCourse, pred);
      // débutant : pas encore d'intensité, mais la séance du jour de piste se fait sur la piste (plat, distances mesurées)
      if (piste) pisteDays.forEach((d: any) => { const s0 = out[dayIdx(d)]; if (s0.f === 'e' && s0.spec) s0.spec.piste = true; });
      weeksOut.push({ w, ph, light, vol: Math.round(out.reduce((a: any, s: any) => a + s.km, 0)), days: out });
      longs.push(Math.max(0, ...out.filter((s: any) => s.f !== 'race').map((s: any) => s.km)));
      continue;
    }
    // —— sortie longue ——
    goalLong = goalLongOf(V);
    const capL = Math.max(...longs.slice(-4)) * 1.1;
    // 3 h au plus, comptées à la borne rapide de l'endurance : depuis les footings à 65–75 % du seuil (7 déc. 2026), le milieu
    // de la plage coupait la sortie longue marathon sous les 35 km choisis par Julien (règle de terrain)
    const timeL = timeLOf();
    const shareMax = partLongueMax(goalM, n);
    const shareL0 = goalM >= 42000 ? (n <= 3 ? 0.55 : n === 4 ? 0.48 : 0.4) : goalM >= 21000 ? (n <= 3 ? 0.45 : 0.38) : (n <= 3 ? 0.42 : n === 4 ? 0.35 : 0.3);
    const shareL = Math.min(shareL0, shareMax); // Pfitzinger, Higdon : la sortie longue marathon pèse 35 à 50 % de la semaine
    const capL1 = Math.max(capL, Math.min(Math.max(...longs.slice(-4)) + 1, 10)); // +10 % (Frandsen) ou +1 km pour les sorties de moins de 10 km
    let L = ph === 3 ? Math.min(goalLong * 0.6, V * 0.4, capL) : Math.min(capL1, timeL, V * shareL, goalLong);
    // jamais en dessous de la plus longue sortie que tu fais déjà (sauf reprise après blessure et affûtage)
    // (seulement une sortie mesurée par la montre ou Strava, et dans les limites de la distance visée et de la part de la semaine)
    if (ph < 3 && !injured && !light) L = Math.max(L, Math.min(Pf.long30Mes || 0, capL1, timeL, maxL, goalLong));
    L = Math.max(1, Math.floor(L));
    // —— séances de qualité ——
    const qual: any[] = [];
    const qKm = (share: any, mn: any, d: any) => Math.max(mn, Math.min(V * share, durOf(d) / KT.paceMid('E') * 1.05));
    const capI = Math.min(V * 0.08, 10), capT = Math.min(V * 0.1, 16), capR = Math.min(V * 0.05, 8), capM = Math.min(V * 0.2, 29); // limites de Daniels
    // variété : chaque type de séance a plusieurs formes (pyramide, échelle, 30/30, tempo continu, fartlek Mona…), qui
    // tournent d'une semaine à l'autre ; la même forme ne revient jamais deux semaines de suite au même jour.
    // Les volumes restent dans les limites de Daniels (capI, capT, capR). Règle de terrain pour la rotation elle-même.
    const r30 = (x: number) => Math.max(30, Math.round(x / 30) * 30);
    // jour de piste : uniquement des répétitions mesurées sur la piste (en mètres), quelle que soit la phase.
    // En base (côtes, fartlek) : vitesse courte ou tours allègres ; semaine allégée : lignes droites sur la piste.
    const trackStrides = (km: number) => { const t = S.footing(km, { strides: 6, title: 'Footing et lignes droites sur la piste' }); t.spec.piste = true; return t; };
    // pyramide et échelle : l'allure suit la longueur, comme sur une piste (Daniels : l'allure I se court entre
    // l'allure du 3 km et celle du 5 km) ; 400 m et moins à l'allure 3 km, 1 000 m et plus à l'allure 5 km.
    const pIv = (d: number) => d <= 400 ? 'K3' : d >= 1000 ? 'K5' : 'I';
    const NV: Record<string, number> = { strides: 1, hill: 2, fart: 2, I: 3, R: 3, T: 3, M: 2, SEMI: 2 };
    const mkPiste = (kind: any, km: number, v: number) => {
      const opts = { piste: true }, I = KT.paceMid('I'), T = KT.paceMid('T');
      if (kind === 'strides') return trackStrides(km);
      if (kind === 'hill' || kind === 'fart') {
        const n = clamp(Math.round(V / 4), 4, 10);
        if (v % 2 === 1) { const t = clamp(Math.round(V / 6), 3, 8); return S.blocs(Math.max(km, t * 0.8 + 3), `Tours allègres ${t} × 400 m`, 'e', [{ n: t, d: 400, p: 'fart', rec: { d: 400, how: 'trot' } }], { zone: KT.ZONE.fart, hr: KT.HR.fart, piste: true }); }
        return S.vitesse(Math.max(km, n * 0.4 + 3), n, 200, opts);
      }
      if (kind === 'I') {
        const big = capI >= 3.6, zo = { zone: KT.ZONE.I, hr: KT.HR.I, piste: true };
        if (v === 1) { const st = big ? [400, 800, 1200, 800, 400] : [200, 400, 600, 400, 200]; const core = st.reduce((a, b) => a + b, 0) / 1000;
          return S.blocs(Math.max(km, core * 1.6 + 4), `Pyramide ${st.join('-')} m`, 'v', st.map((d) => ({ n: 1, d, p: pIv(d), apres: r30(d / 1000 * I * 0.8) })), { ...zo, jeu: 'pyramide' }); }
        if (v === 2) { const st = capI >= 4 ? [1200, 1000, 800, 600, 400] : [800, 600, 400, 200]; const core = st.reduce((a, b) => a + b, 0) / 1000;
          return S.blocs(Math.max(km, core * 1.6 + 4), `Échelle descendante ${st.join('-')} m · de plus en plus vite`, 'v', st.map((d) => ({ n: 1, d, p: pIv(d), apres: r30(d / 1000 * I * 0.8) })), { ...zo, jeu: 'echelle' }); }
        const d = V >= 70 ? 1000 : 800; const reps = clamp(Math.floor(capI * 1000 / d), 3, 10); return S.vma(Math.max(km, reps * d / 1000 + 4), reps, d, opts);
      }
      if (kind === 'R') {
        const zo = { zone: KT.ZONE.R, hr: KT.HR.R, piste: true };
        if (v === 1) { const reps = clamp(Math.floor(capR * 1000 / 300), 5, 12); return S.vitesse(Math.max(km, reps * 0.3 * 1.6 + 4), reps, 300, opts); }
        if (v === 2) { const n = clamp(Math.floor(capR * 1000 / 600), 3, 6); return S.blocs(Math.max(km, n * 0.6 * 1.8 + 4), `Vitesse ${n} × (200 + 400 m)`, 'v', [{ n, d: 200, p: 'R', rec: { d: 200, how: 'marche' }, apres: 0 }, { n, d: 400, p: 'R', rec: { d: 400, how: 'trot' } }], zo); }
        const d = 200 + (V >= 50 ? 200 : 0); const reps = clamp(Math.floor(capR * 1000 / d), 6, 16); return S.vitesse(Math.max(km, reps * d / 1000 * 1.6 + 4), reps, d, opts);
      }
      if (kind === 'T') {
        const d = [1000, 1600, 2000][v % 3]; const n = clamp(Math.floor(capT * 0.8 * 1000 / d), 2, 8);
        return S.blocs(Math.max(km, n * (d / 1000 + 0.3) + 4), `Seuil ${n} × ${d} m`, 'q', [{ n, d, p: 'T', rec: { t: d >= 2000 ? 90 : 60, how: 'trot' } }], { zone: KT.ZONE.T, hr: KT.HR.T, piste: true });
      }
      const p = kind === 'M' ? 'M' : 'T', lab = kind === 'M' ? 'marathon' : 'semi'; const tot = kind === 'M' ? clamp(capM * 0.5, 4, 16) : clamp(capT, 4, 12);
      if (v === 1 && tot >= 6) { const n = clamp(Math.round(tot / 2), 2, 6); return S.blocs(Math.max(km, n * 3 + 3), `Allure ${lab} alternée ${n} × (2 km vite + 1 km facile)`, 'q', [{ n, d: 2000, p, rec: { d: 1000, how: 'footing' } }], { zone: KT.ZONE[p], hr: KT.HR[p], piste: true }); }
      const n = clamp(Math.round(tot / 2), 2, 8); return S.blocs(Math.max(km, n * 2.3 + 4), `Allure ${lab} ${n} × 2000 m`, 'q', [{ n, d: 2000, p, rec: { t: p === 'M' ? 120 : 90, how: 'trot' } }], { zone: KT.ZONE[p], hr: KT.HR[p], piste: true });
    };
    // semaine avec un jour de piste : l'autre séance de qualité se fait sur route, au temps ou à l'allure de course
    // (seuil en minutes, tempo, changements d'allure, progressif, allure marathon ou semi), jamais des répétitions
    // en mètres qui doubleraient la piste ; VMA et vitesse restent pour la piste.
    const route = (slot: number) => !isTrack(slot) && qDays.some((_: any, i: number) => isTrack(i));
    const kindOf = (kind: any, slot: number) => route(slot) && (kind === 'I' || kind === 'R') ? 'T' : kind;
    const mkQ = (kind0: any, slot: any, forced?: number) => {
      const kind = kindOf(kind0, slot);
      const s0 = mkQ0(kind, slot, forced);
      if (s0) s0.k = kind;
      return s0;
    };
    const mkQ0 = (kind: any, slot: any, forced?: number): any => {
      // avec 3 sorties ou moins, la séance de qualité porte plus de la semaine (échauffement et retour au calme plus longs) :
      // sinon la sortie longue devait tout prendre (P19 : 76 % de la semaine pour 2 sorties ; cahier du coach, lot 2)
      const km = qKm(n <= 3 ? Math.max(0.17, (1 - shareL) / Math.max(1, n - 1) * 0.85) : 0.17, 3, qDays[slot]);
      const opts = { piste: piste && G.pisteDays && G.pisteDays.includes(qDays[slot]) };
      const pick = (n: number) => forced != null ? forced % n : (ph === 3 ? 0 : (qWeek + slot * 2) % n); // affûtage : la forme classique, la plus simple
      // trail (cahier du coach, lot 2) : côtes longues à l'effort du seuil, descentes techniques ; jamais sur la piste
      if (kind === 'hillL') { const s1 = S.cotes(km, clamp(Math.round(3 + V / 15), 4, 8), 240); s1.t = s1.t.replace('Côtes', 'Côtes longues') + ' · effort seuil'; s1.spec.zone = KT.ZONE.T; s1.spec.hr = KT.HR.T; return s1; }
      if (kind === 'desc') { const nD = clamp(Math.round(4 + V / 20), 4, 8); return S.blocs(km, `Descentes ${nD} × 1 min · pas courts et rapides`, 'q', [{ n: nD, t: 60, p: 'fart', rec: { t: 120, how: 'remontée en marchant' } }], { zone: 'Z2–Z3', hr: 'au ressenti, relâché' }); }
      if (isTrack(slot)) return mkPiste(kind, km, pick(NV[kind] || 1));
      const I = KT.paceMid('I'), T = KT.paceMid('T');
      if (kind === 'strides') return S.footing(km, { strides: 6, title: 'Footing et lignes droites' });
      if (kind === 'hill') {
        if (pick(2) === 1 && V >= 25) { const n = clamp(Math.round(4 + V / 20), 4, 8); return S.cotes(km, n, 60); }
        return S.cotes(km, clamp(Math.round(6 + V / 15), 6, 12), V > 60 ? 45 : 30);
      }
      if (kind === 'fart') {
        const v = pick(3);
        if (v === 1) return S.blocs(km, 'Fartlek pyramide 1-2-3-2-1 min', 'e', [60, 120, 180, 120, 60].map((t) => ({ n: 1, t, p: 'fart', apres: t })), { zone: KT.ZONE.fart, hr: KT.HR.fart, jeu: 'pyramide' });
        if (v === 2) { const n = clamp(Math.round(8 + V / 10), 8, 15); return S.blocs(km, `Footing et ${n} × 30 s allègres`, 'e', [{ n, t: 30, p: 'fart', rec: { t: 60, how: 'trot' } }], { zone: KT.ZONE.fart, hr: KT.HR.fart }); }
        return S.fartlek(km, clamp(Math.round(5 + V / 15), 5, 12));
      }
      if (kind === 'I') {
        const big = capI >= 3.6, v = pick(5), zo = { zone: KT.ZONE.I, hr: KT.HR.I, ...opts };
        if (v === 1) { const st = big ? [400, 800, 1200, 800, 400] : [200, 400, 600, 400, 200]; const core = st.reduce((a, b) => a + b, 0) / 1000;
          return S.blocs(Math.max(km, core * 1.6 + 4), `Pyramide ${st.join('-')} m`, 'v', st.map((d) => ({ n: 1, d, p: pIv(d), apres: r30(d / 1000 * I * 0.8) })), { ...zo, jeu: 'pyramide' }); }
        if (v === 2) { const sets = capI >= 3 ? 2 : 1, n = capI >= 5 ? 10 : capI >= 3 ? 8 : 6;
          return S.blocs(Math.max(km, sets * n * 30 / I * 2 + 4), `30/30 · ${sets} × ${n}`, 'v', Array.from({ length: sets }, () => ({ n, t: 30, p: 'I', rec: { t: 30, how: 'trot' }, apres: 180 })), { ...zo, jeu: '30-30' }); }
        if (v === 3) { const st = capI >= 4 ? [1200, 1000, 800, 600, 400] : [800, 600, 400, 200]; const core = st.reduce((a, b) => a + b, 0) / 1000;
          return S.blocs(Math.max(km, core * 1.6 + 4), `Échelle descendante ${st.join('-')} m · de plus en plus vite`, 'v', st.map((d) => ({ n: 1, d, p: pIv(d), apres: r30(d / 1000 * I * 0.8) })), { ...zo, jeu: 'echelle' }); }
        if (v === 4) { const n = clamp(Math.floor(capI * I / 60 / 3), 3, 8);
          return S.blocs(Math.max(km, n * 180 / I * 1.6 + 4), `VMA ${n} × 3 min`, 'v', [{ n, t: 180, p: 'I', rec: { t: 120, how: 'trot' } }], zo); }
        const d = V >= 70 ? 1000 : 800; const reps = clamp(Math.floor(capI * 1000 / d), 3, 10); return S.vma(Math.max(km, reps * d / 1000 + 4), reps, d, opts);
      }
      if (kind === 'R') {
        const v = pick(4), zo = { zone: KT.ZONE.R, hr: KT.HR.R, ...opts };
        if (v === 1) { const reps = clamp(Math.floor(capR * 1000 / 300), 5, 12); return S.vitesse(Math.max(km, reps * 0.3 * 1.6 + 4), reps, 300, opts); }
        if (v === 2 && V >= 35) return S.blocs(Math.max(km, 9), 'Fartlek Mona · 20 min', 'v', [{ n: 2, t: 90, p: 'T', rec: { t: 90, how: 'footing soutenu' }, apres: 90 }, { n: 4, t: 60, p: 'I', rec: { t: 60, how: 'footing soutenu' }, apres: 60 }, { n: 4, t: 30, p: 'I', rec: { t: 30, how: 'footing soutenu' }, apres: 30 }, { n: 4, t: 15, p: 'R', rec: { t: 15, how: 'footing soutenu' } }], { ...zo, zone: 'Z3–Z5', hr: 'au ressenti, de soutenu à très vite', jeu: 'mona' });
        if (v === 3) { const n = clamp(Math.floor(capR * 1000 / 600), 3, 6); return S.blocs(Math.max(km, n * 0.6 * 1.8 + 4), `Vitesse ${n} × (200 + 400 m)`, 'v', [{ n, d: 200, p: 'R', rec: { d: 200, how: 'marche' }, apres: 0 }, { n, d: 400, p: 'R', rec: { d: 400, how: 'trot' } }], zo); }
        const d = 200 + (V >= 50 ? 200 : 0); const reps = clamp(Math.floor(capR * 1000 / d), 6, 16); return S.vitesse(Math.max(km, reps * d / 1000 * 1.6 + 4), reps, d, opts);
      }
      if (kind === 'T') {
        const v = route(slot) ? [0, 2, 3, 4, 6][pick(5)] : pick(7), zo = { zone: KT.ZONE.T, hr: KT.HR.T };
        // formes qui finissent plus vite (règle de terrain, à la manière des « cruise intervals » de Daniels terminés
        // à l'allure 10 km) : le dernier kilomètre, ou les 5 dernières minutes, à l'allure 10 km
        if (v === 5) { const n = clamp(Math.floor(capT * 0.8), 3, 8); return S.blocs(Math.max(km, n * 1.3 + 4), `Seuil ${n} × 1 km · le dernier à l’allure 10 km`, 'q', [{ n: n - 1, d: 1000, p: 'T', rec: { t: 60, how: 'trot' }, apres: 60 }, { n: 1, d: 1000, p: 'K10' }], zo); }
        if (v === 6) { const min = clamp(Math.round(capT * T / 60 * 0.6 / 5) * 5, 15, 30); return S.blocs(Math.max(km, min * 60 / T + 4), `Tempo ${min} min · les 5 dernières à l’allure 10 km`, 'q', [{ n: 1, t: (min - 5) * 60, p: 'T' }, { n: 1, t: 300, p: 'K10' }], zo); }
        if (v === 1) { const n = clamp(Math.floor(capT * 0.8), 3, 8); return S.blocs(Math.max(km, n * 1.3 + 4), `Seuil ${n} × 1 km`, 'q', [{ n, d: 1000, p: 'T', rec: { t: 60, how: 'trot' } }], zo); }
        if (v === 2) { const min = clamp(Math.round(capT * T / 60 * 0.6 / 5) * 5, 15, 30); return S.blocs(Math.max(km, min * 60 / T + 4), `Tempo continu ${min} min`, 'q', [{ n: 1, t: min * 60, p: 'T' }], zo); }
        if (v === 3) { const n = clamp(Math.round(V / 12), 4, 8); return S.blocs(Math.max(km, n * 4 * 60 / T + 4), `Changements d’allure ${n} × (2 min vite, 2 min facile)`, 'q', [{ n, t: 120, p: 'T', rec: { t: 120, how: 'footing' } }], { ...zo, jeu: 'changements' }); }
        if (v === 4 && km >= 7) return S.progressif(km);
        const tot = clamp(capT * T / 60, 12, 60); const blk = tot >= 40 ? 10 : tot >= 24 ? 8 : 6; const reps = clamp(Math.floor(tot / blk), 2, 6); return S.seuil(Math.max(km, reps * blk * 60 / T + 4), reps, blk);
      }
      if (kind === 'M' || kind === 'SEMI') {
        const p = kind === 'M' ? 'M' : 'T', lab = kind === 'M' ? 'marathon' : 'semi'; const tot = kind === 'M' ? clamp(capM * 0.5, 4, 16) : clamp(capT, 4, 12);
        if (pick(2) === 1 && tot >= 6) { const n = clamp(Math.round(tot / 2), 2, 6); return S.blocs(Math.max(km, n * 3 + 3), `Allure ${lab} alternée ${n} × (2 km vite + 1 km facile)`, 'q', [{ n, d: 2000, p, rec: { d: 1000, how: 'footing' } }], { zone: KT.ZONE[p], hr: KT.HR[p] }); }
        const reps = tot >= 9 ? 3 : 2; const d = Math.round(tot / reps); return S.allure(Math.max(km, reps * d + 4), reps, d, p, { label: lab });
      }
    };
    // une séance de semaine ne dépasse pas la durée disponible : on retire des répétitions, sinon on passe à une forme plus courte
    const trim = (s: any, durMax: number) => { for (let k = 0; k < 6 && s.sec > durMax * 1.1; k++) { const g = s.spec.seq.find((x: any) => x.k === 'rep'); if (!g || g.n <= 2) break; g.n--; const w = s.spec.seq.find((x: any) => x.k === 'wu'); if (w && w.km > 2 && s.sec > durMax * 1.25) w.km--; s.t = s.t.replace(/\d+ ×/, g.n + ' ×'); s.km = KT.specKm(s.spec); s.sec = KT.specSec(s.spec); } return s; };
    const fit = (kind: any, slot: any, forced?: number) => {
      const durMax = Math.min(durOf(qDays[slot]), capL1 * KT.paceMid('E'));
      let s = mkQ(kind, slot, forced);
      if (s.sec <= durMax * 1.1) return s;
      if (isTrack(slot)) {
        const kmP = Math.max(2, Math.floor(durMax / KT.paceMid('E')) - 1);
        if (kind === 'strides') return trackStrides(kmP);
        s = trim(s, durMax); if (s.sec <= durMax * 1.1) return s;
        const v = S.vitesse(kmP, clamp(Math.round(durMax / 60 / 6), 4, 8), 200, { piste: true });
        return v.sec <= durMax * 1.1 ? v : trackStrides(kmP);
      }
      const short = S.fartlek(Math.max(2, Math.floor(durMax / KT.paceMid('E')) - 1), clamp(Math.round(durMax / 60 / 6), 3, 8));
      const kmT = Math.max(2, Math.floor(durMax / KT.paceMid('E')) - 1);
      if (kind === 'strides') return S.footing(kmT, { strides: 6, title: 'Footing et lignes droites' });
      if (kind === 'hill') { const c = S.cotes(kmT, clamp(Math.round(6 + V / 15), 6, 12), V > 60 ? 45 : 30); if (c.sec <= durMax * 1.1) return c; }
      if (kind === 'fart' || kind === 'hill' || durMax < 40 * 60) return short.sec <= durMax * 1.1 ? short : S.footing(kmT, { strides: 4, title: 'Footing et lignes droites' });
      for (let k = 0; k < 6 && s.sec > durMax * 1.1; k++) { const g = s.spec.seq.find((x: any) => x.k === 'rep'); if (!g || g.n <= 2) break; g.n--; const w = s.spec.seq.find((x: any) => x.k === 'wu'); if (w && w.km > 2 && s.sec > durMax * 1.25) w.km--; s.t = s.t.replace(/\d+ ×/, g.n + ' ×'); s.km = KT.specKm(s.spec); s.sec = KT.specSec(s.spec); }
      return s.sec <= durMax * 1.1 ? s : short;
    };
    const plan = (() => {
      if (stop || pregnant || (injured && w <= 3) || (reprise && w <= 2)) return [];
      if (V < 22) return light ? ['strides'] : [w % 2 ? 'fart' : 'hill', 'strides'];
      if (light) return ['strides'];
      if (ph === 0) return [w % 2 ? 'hill' : 'fart', 'strides'];
      // trail : côtes à chaque phase, descentes une semaine sur deux en spécifique, pas d'allure marathon
      if (TR) return ph === 1 ? ['hill', 'T'] : ph === 2 ? ['hillL', w % 2 === 0 ? 'desc' : 'T'] : ['T'];
      if (ph === 1) return goalM <= 5000 ? ['I', 'R'] : ['I', 'T'];
      if (ph === 2) return goalM >= 42000 ? ['T', 'M'] : goalM >= 21000 ? ['T', 'SEMI'] : goalM >= 10000 ? ['I', 'T'] : ['I', 'R'];
      return [goalM >= 21000 ? (goalM >= 42000 ? 'M' : 'SEMI') : 'T'];
    })();
    qDays.forEach((d: any, i: any) => { if (plan[i]) qual.push([d, fit(plan[i], i)]); });
    if (!light && plan.some((k: any) => k !== 'strides')) qWeek++;
    // allure de course dans la sortie longue (Daniels, Pfitzinger) :
    // - marathon : en développement, une semaine sur deux, fin de sortie longue à l'allure marathon (4 à 8 km) ;
    //   en spécifique, chaque semaine pleine (en alternance 2 blocs ou un bloc continu) ;
    //   3 semaines avant la course : répétition générale, jusqu'à un semi à l'allure marathon ;
    //   jamais plus que la limite de Daniels pour l'allure marathon (20 % de la semaine, 29 km au plus) ;
    // - semi : en spécifique, une semaine sur deux, des blocs à l'allure semi.
    // Une séance de qualité la veille ou le lendemain de cette sortie longue devient un footing avec lignes droites.
    let longS = S.longue(L), longAm: any = null, longTitre = '';
    const okAm = !light && !stop && !pregnant && !(injured && w <= 3) && course && !input.noRace;
    const voisinsQ = qDays.filter((q: any) => adj(q, longDay));
    if (okAm && goalM >= 42000 && goalM <= 42195 && L >= 14) {
      const capMl = Math.min(V * 0.2, 29);
      if (w === weeks - 3 && ph >= 2) {
        const blk = Math.floor(Math.min(21.1, capMl, L - 5));
        if (blk >= 10) { longAm = { n: 1, km: blk >= 21 ? 21.1 : blk, p: 'M' }; longTitre = blk >= 21 ? 'Répétition générale · semi à l’allure marathon' : `Répétition générale · ${blk} km à l’allure marathon`; }
      } else if (ph === 2) {
        const deux = w % 2 === 0, tot = Math.floor(Math.min(capMl, L * (deux ? 0.4 : 0.45), 16));
        if (tot >= 6) longAm = deux && tot >= 8 ? { n: 2, km: Math.floor(tot / 2), p: 'M' } : { n: 1, km: tot, p: 'M' };
      } else if (ph === 1 && w % 2 === 1 && !voisinsQ.length) {
        const fin = Math.floor(Math.min(capMl, clamp(L * 0.22, 4, 8)));
        if (fin >= 4) { longAm = { n: 1, km: fin, p: 'M' }; longTitre = `Sortie longue · fin à l’allure marathon (${fin} km)`; }
      }
    } else if (okAm && !TR && ph === 2 && goalM >= 21000 && goalM < 42000 && w % 2 === 0 && L >= 14 && !voisinsQ.length) {
      const blk = clamp(Math.round(L * 0.25), 3, 8); longAm = { n: blk >= 8 ? 2 : 1, km: blk >= 8 ? Math.round(blk / 2) : blk, p: 'T' };
    } else if (okAm && ph >= 1 && ph <= 2 && goalM < 42000 && G.dist !== 'trail' && L >= 12 && !voisinsQ.length && (goalM >= 21000 ? (ph === 1 && w % 2 === 1) : w % 2 === 0)) {
      // les autres distances (règle de terrain, à la manière de Pfitzinger et Daniels) : une semaine sur deux, hors base,
      // semaine allégée et affûtage, une fin de sortie longue plus soutenue. Semi en développement : fin à l'allure
      // marathon. 10 km et moins : en alternance une fin progressive à l'allure marathon et une fin rapide au seuil.
      if (goalM >= 21000 || (w / 2) % 2 === 1) { const fin = clamp(Math.round(L * 0.2), 3, 5); longAm = { n: 1, km: fin, p: 'M' }; longTitre = `Sortie longue · ${fr(fin)} km de fin à l’allure marathon`; }
      else { const fin = L >= 16 ? 3 : 2; longAm = { n: 1, km: fin, p: 'T' }; longTitre = `Sortie longue · ${fr(fin)} km de fin au seuil`; }
    }
    if (longAm) { longS = S.longue(L, longAm); if (longTitre) longS.t = longTitre; }
    if (w === weeks && course && !input.noRace) longS = S.race(goalM, nomCourse, target || pred);
    out[dayIdx(longDay)] = longS;
    qual.forEach(([d, s]: any) => { out[dayIdx(d)] = s; });
    if (longAm && longAm.p === 'M') voisinsQ.forEach((q: any) => { const i = dayIdx(q), s0 = out[i]; if (!['q', 'v'].includes(s0.f)) return; const k = Math.max(3, Math.round(s0.km * 0.8)); out[i] = piste && pisteDays.includes(q) ? trackStrides(k) : S.footing(k, { strides: 6, title: 'Footing et lignes droites' }); });
    if (longS.f === 'race') { const b = (dayIdx(longDay) + 6) % 7; if (['q', 'v'].includes(out[b].f)) out[b] = S.footing(Math.max(3, Math.round(out[b].km * 0.6)), { strides: 4, title: 'Footing court et lignes droites' }); }
    // le reste du volume en footings, plafonnés par la durée disponible ; récupération le lendemain d'une séance dure
    // jours faciles : les jours de course encore libres, dont un jour de qualité sans séance cette semaine (semaine allégée,
    // reprise) : avant, il restait vide et la semaine perdait une séance
    const easyDays = runDays.filter((d: any) => d !== longDay && out[dayIdx(d)].f === 'r');
    let rest = V - out.reduce((a: any, s: any) => a + (s.f === 'race' ? 0 : s.km), 0);
    // biquotidien : footing court le matin des jours faciles, d'abord ceux qui ne suivent pas une séance dure ; chaque
    // footing du matin compte dans le total de séances (doubles = séances − jours de course)
    const apresDur = (d: any) => ['q', 'v', 'l'].includes(out[(dayIdx(d) + 6) % 7].f) ? 1 : 0;
    const dbl: any[] = []; if (doubles && !(w === weeks && course && !input.noRace)) easyDays.slice().sort((a: any, b: any) => apresDur(a) - apresDur(b)).slice(0, doubles).forEach((d: any) => { const k = clamp(Math.round(V * 0.05), 5, 10); dbl.push([dayIdx(d), S.footing(k, { rec: true, title: 'Footing du matin' })]); });
    rest -= dbl.reduce((a, [, x]) => a + x.km, 0);
    
    // un footing ne dépasse jamais 80 % de la sortie longue (sa longueur avec 3 sorties ou moins, où la sortie longue garde
    // une part limitée de la semaine) ; s'il reste du volume, la sortie longue grandit (dans ses plafonds)
    const easyCap = (d: any, rec: any) => Math.max(Math.min(3, Math.floor(durOf(d) / KT.paceMid('E'))), Math.min(Math.floor(durOf(d) / KT.paceMid('E')), Math.floor(Math.max(L, 5) * (n <= 3 ? 1 : 0.8)), rec ? Math.floor(70 * 60 / KT.paceMid('REC')) : 999));
    const room = easyDays.reduce((a: any, d: any) => a + easyCap(d, false), 0);
    if (rest > room && longS.f === 'l') { const L2 = Math.floor(Math.min(capL, timeL, goalLong * 1.15, maxL, L + (rest - room))); if (L2 > L) { rest -= L2 - L; L = L2; longS = S.longue(L, longAm); if (longTitre) longS.t = longTitre; out[dayIdx(longDay)] = longS; } }
    // répartition : les jours les plus plafonnés (veille de sortie longue, récupération) d'abord ; ce qu'ils ne peuvent pas
    // prendre revient aux autres jours (avant : ce reste était perdu, et le volume plafonnait vers 50 km sur 5 sorties)
    const capOf = (d: any) => { const prevH = ['q', 'v', 'l'].includes(out[(dayIdx(d) + 6) % 7].f), eve = (dayIdx(d) + 1) % 7 === dayIdx(longDay); const tk = Math.floor(durOf(d) / KT.paceMid('E')); return { tk, capD: eve ? Math.min(easyCap(d, prevH), Math.max(Math.min(3, tk), Math.round(L * 0.4))) : easyCap(d, prevH) }; };
    const kOf: Record<string, number> = {};
    easyDays.slice().sort((a: any, b: any) => capOf(a).capD - capOf(b).capD).forEach((d: any, i: any, arr: any[]) => { const left = arr.length - i; const { tk, capD } = capOf(d); const k = clamp(Math.round(rest / left), Math.min(3, tk, capD), capD); kOf[d] = k; rest -= k; });
    easyDays.forEach((d: any, i: any) => { const k = kOf[d]; const prevHard = ['q', 'v', 'l'].includes(out[(dayIdx(d) + 6) % 7].f); out[dayIdx(d)] = S.footing(k, prevHard ? { rec: true, title: 'Footing de récupération' } : { title: 'Endurance fondamentale', strides: ph >= 1 && i === easyDays.length - 1 && qDays.length < 2 ? 6 : 0 }); });
    rest = V - out.reduce((a: any, s: any) => a + (s.f === 'race' ? 0 : s.km), 0) - dbl.reduce((a, [, x]) => a + x.km, 0);
    // si les minimums ont fait dépasser la cible, on raccourcit les footings (jamais sous 3 km), puis le footing du matin
    let over = out.reduce((a: any, s: any) => a + (s.f === 'race' ? 0 : s.km), 0) + dbl.reduce((a, [, x]) => a + x.km, 0) - V;
    for (const d of easyDays.slice().reverse()) { if (over <= 1) break; const s0 = out[dayIdx(d)], k = Math.max(3, Math.round(s0.km - over)); if (k < s0.km) { over -= s0.km - k; out[dayIdx(d)] = S.footing(k, { rec: /récupération/.test(s0.t), title: s0.t }); } }
    // footings du matin raccourcis (3 km au moins), jamais retirés : ils font partie du total de séances annoncé
    for (const x of dbl) { if (over <= 1) break; const k = Math.max(3, Math.round(x[1].km - over)); if (k < x[1].km) { over -= x[1].km - k; x[1] = S.footing(k, { rec: true, title: 'Footing du matin' }); } }
    // garde 80/20 : si l'intensité dépasse 20 % du temps, la 2e séance de qualité devient un footing avec lignes droites
    const hardShare = () => { const tot = out.reduce((a: any, s: any) => a + (s.f === 'race' ? 0 : s.sec), 0); const h = out.reduce((a: any, s: any) => a + (s.spec && s.f !== 'race' ? s.spec.seq.filter((g: any) => g.k === 'rep' && g.p !== 'fart').reduce((b: any, g: any) => b + g.n * (g.t || g.d / 1000 * KT.paceMid(g.p)), 0) : 0), 0); return h / Math.max(1, tot); };
    if (hardShare() > 0.2 && qual.length > 1) { const [d, s0] = qual[1]; const k = Math.max(3, Math.round(s0.km * 0.8)); out[dayIdx(d)] = pisteDays.includes(d) && piste ? trackStrides(k) : S.footing(k, { strides: 6, title: 'Footing et lignes droites' }); }
    for (let k = 0; k < 4 && hardShare() > 0.2; k++) { const q = out.find((s: any) => ['q', 'v'].includes(s.f)); const g = q && q.spec.seq.find((x: any) => x.k === 'rep'); if (!g || g.n <= 2) break; g.n--; q.t = q.t.replace(/\d+ ×/, g.n + ' ×'); q.km = KT.specKm(q.spec); q.sec = KT.specSec(q.spec); }
    if (hardShare() > 0.22) { const i = out.findIndex((s: any) => ['q', 'v'].includes(s.f)); if (i > -1) out[i] = piste && pisteDays.includes(DAYS[i]) ? trackStrides(Math.max(2, out[i].km)) : S.fartlek(Math.max(2, out[i].km), 4); }
    // « Changer de séance » : pour chaque séance de qualité, d'autres formes de la même semaine (mêmes limites de Daniels,
    // même durée disponible, sur la piste le jour de piste), gardées seulement si la semaine reste à 80/20 au plus
    if (plan.some((k: any) => k !== 'strides')) {
      const base = hardShare();
      qual.forEach(([d, s0]: any) => {
        const i = dayIdx(d), cur = out[i], slot = qDays.indexOf(d);
        if (cur !== s0 || !['q', 'v'].includes(cur.f) && !(cur.spec && cur.spec.seq.some((g: any) => g.k === 'rep'))) return;
        // une séance plus légère (fartlek, lignes droites) collée à une séance dure : pas d'alternative de qualité, sinon deux
        // séances dures de suite (cas d'une sortie longue à l'allure marathon le lendemain)
        const dur = (x: any) => x && (['q', 'v', 'race'].includes(x.f) || (x.f === 'l' && x.spec && x.spec.seq.some((g: any) => g.k === 'rep')));
        if (!['q', 'v'].includes(cur.f) && ((i > 0 && dur(out[i - 1])) || (i < 6 && dur(out[i + 1])))) return;
        // sur route, une semaine avec piste : en plus du seuil, l'allure de course (marathon, semi) ou un fartlek au temps
        const extra = route(slot) && ph >= 1 ? [...(goalM >= 21000 ? [goalM >= 42000 ? 'M' : 'SEMI'] : []), 'fart'] : [];
        const kinds = [...new Set([plan[slot], ...plan, ...extra].filter((k: any) => k && k !== 'strides').map((k: any) => kindOf(k, slot)))];
        const alt: any[] = [], seen = new Set([cur.t]);
        for (const k of kinds) for (let v = 0; v < (isTrack(slot) ? NV[k] || 1 : ({ hill: 2, fart: 3, I: 5, R: 4, T: 5, M: 2, SEMI: 2 } as any)[k] || 1) && alt.length < 6; v++) {
          const a = fit(k, slot, v); if (seen.has(a.t) || !a.spec.seq.some((g: any) => g.k === 'rep' || ['M', 'T'].includes(g.p))) continue; // repli « lignes droites » : pas une séance de qualité
          // trop d'intensité pour la semaine : une répétition de moins (comme la garde 80/20), sinon pas proposée
          out[i] = a; let sh = hardShare();
          for (let r = 0; r < 4 && sh > Math.max(0.2, base) + 0.005; r++) { const g = a.spec.seq.find((x: any) => x.k === 'rep'); if (!g || g.n <= 2) break; g.n--; a.t = a.t.replace(/\d+ ×/, g.n + ' ×'); a.km = KT.specKm(a.spec); a.sec = KT.specSec(a.spec); sh = hardShare(); }
          out[i] = cur;
          if (sh > Math.max(0.2, base) + 0.005 || seen.has(a.t)) continue;
          seen.add(a.t); alt.push(a);
        }
        if (alt.length) cur.alt = alt;
      });
    }
    // part de la sortie longue (cahier du coach, lot 2) : L ≤ part × (reste de la semaine + L) ; le volume en trop est perdu
    // cette semaine, mais la semaine suivante part du volume prévu (sinon le plan s'effondrait de semaine en semaine)
    let coupe = 0, Lavant = 0;
    if (longS.f === 'l' && ph < 3) {
      const autresKm = out.reduce((a: any, s: any, i: number) => a + (s.f === 'race' || i === dayIdx(longDay) ? 0 : s.km), 0) + dbl.reduce((a, [, x]) => a + x.km, 0);
      const Lmax = Math.max(Math.min(longS.km, 6), Math.floor(shareMax * autresKm / (1 - shareMax)));
      // et la semaine ne monte pas de plus de 10 % (ou 2 km) au-dessus de ce qui a vraiment été placé la semaine d'avant
      // (une séance de qualité plus longue une semaine laisse plus de place à la sortie longue : sans ça, la semaine oscillait)
      const totS = autresKm + longS.km, limS = prevReal && !light ? Math.floor(Math.max(prevReal * 1.1, prevReal + 2)) : Infinity;
      const Lmax2 = Math.min(Lmax, Math.max(Math.min(longS.km, 6), longS.km - Math.max(0, totS - limS)));
      if (longS.km > Lmax2 && Lmax2 < Lmax) { Lavant = longS.km; coupe = longS.km - Lmax2; L = Lmax2; longS = S.longue(L, longAm && longAm.n * longAm.km + (longAm.n - 1) + 5 <= L ? longAm : null); if (longTitre && longS.spec.seq.some((g: any) => g.k === 'rep')) longS.t = longTitre; out[dayIdx(longDay)] = longS; }
      else if (longS.km > Lmax) {
        Lavant = longS.km; coupe = longS.km - Lmax; if (coupe >= 2 && !light) partNote = true;
        L = Lmax; if (longAm && longAm.n * longAm.km + (longAm.n - 1) + 5 > L) { longAm = null; longTitre = ''; }
        longS = S.longue(L, longAm); if (longTitre) longS.t = longTitre; out[dayIdx(longDay)] = longS;
      }
    }
    // renfo : 2 séances les jours de qualité (1 en affûtage, 0 la semaine de course)
    const hardDays = out.map((s: any, i: any) => ['q', 'v'].includes(s.f) ? i : -1).filter((i: any) => i >= 0);
    (ph === 3 ? hardDays.slice(0, w === weeks ? 0 : 1) : hardDays.slice(0, 2)).forEach((i: any) => { out[i].renfo = true; });
    if (!hardDays.length && ph < 3 && !stop) { const e = out.findIndex((s: any) => s.f === 'e'); if (e > -1) out[e].renfo = true; }
    const volW = Math.round(out.reduce((a: any, s: any) => a + (s.f === 'race' ? 0 : s.km), 0) + dbl.reduce((a: number, [, s]: any) => a + s.km, 0));
    if (TR) adapterSemaineV2(out, { t: TR, ph, light, w, prog: ph === 2 ? clamp((w - baseW - devW) / Math.max(1, specW), 0, 1) : 0 });
    weeksOut.push({ w, ph, light, vol: volW, days: out, doubles: dbl });
    if (ph < 3 && !light) { prevActual = volW + coupe; prevReal = volW; }
    longs.push(Math.max(Lavant, ...out.filter((s: any) => s.f !== 'race').map((s: any) => s.km)));
  }
  /* —— courses à leur vraie date : la course principale (jour de la semaine choisi) et les autres courses (goal.others) ——
     Avant : pas de séance dure les 2 jours précédents (3 pour une course principale), footing court la veille.
     Après : un jour facile par 3 km de course, sans intensité ni sortie longue (Daniels, Daniels' Running Formula).
     Une course posée un jour de repos prend la place du plus petit footing de la semaine (nombre de séances inchangé). */
  const at = (g: number) => { const wk = weeksOut[Math.floor(g / 7)]; return g >= 0 && wk ? { wk, i: g % 7 } : null; };
  // footing de remplacement : jamais plus long que le temps disponible ce jour-là
  const easyAt = (s: any, f: number, o: any, i: number) => S.footing(Math.max(Math.min(3, Math.floor(durOf(DAYS[i]) / KT.paceMid('E'))), Math.min(Math.round(Math.min(s.km || 6, 10) * f), Math.floor(durOf(DAYS[i]) / KT.paceMid(o.rec ? 'REC' : 'E')))), o);
  const touches = new Set<number>(); // semaines modifiées par une course : comptées comme allégées par les contrôles
  // course principale : le plan s'arrête le jour de la course (plus rien après, cahier du coach, P0.2 ; avant : un footing de
  // récupération le lendemain d'un marathon couru le samedi). Autre course de 21 km et plus, ou prioritaire : repos le
  // lendemain, puis la règle de Daniels. Pas de footing du matin (biquotidien) autour d'une course.
  // une semaine qui perd un footing du matin autour d'une course est marquée (recup) : le contrôle du total de séances l'excepte
  const sansDouble = (c: any) => { if (c.wk.doubles && c.wk.doubles.some(([i]: any) => i === c.i)) { c.wk.doubles = c.wk.doubles.filter(([i]: any) => i !== c.i); c.wk.recup = true; } };
  const placeRace = (g0: number, race: any, A: boolean, principale = false) => {
    const c0 = at(g0); if (!c0) return false;
    for (let k = -3; k <= Math.ceil((race.km || 5) / 3); k++) { const c = at(g0 + k); if (c) touches.add(c.wk.w); }
    const was = c0.wk.days[c0.i]; c0.wk.days[c0.i] = race; sansDouble(c0);
    const km = race.km || 5;
    for (let k = 1; k <= (A ? 3 : 2); k++) { const c = at(g0 - k); if (!c) break; const s = c.wk.days[c.i]; if (k === 1) sansDouble(c); if (s.f === 'race' || s.f === 'r') continue;
      if (['q', 'v', 'l'].includes(s.f) || k === 1) c.wk.days[c.i] = easyAt(s, k === 1 ? 0.5 : 0.7, k === 1 ? { strides: 4, title: 'Footing court et lignes droites' } : { title: 'Footing facile' }, c.i); }
    if (principale) { for (let g = g0 + 1; at(g); g++) { const c = at(g) as any; c.wk.days[c.i] = S.repos(); sansDouble(c); } }
    else for (let k = 1; k <= Math.ceil(km / 3); k++) { const c = at(g0 + k); if (!c) break; const s = c.wk.days[c.i]; if (s.f === 'race') break; if (k === 1) sansDouble(c); if (s.f === 'r') continue;
      if (k === 1 && (km >= 21 || A)) { c.wk.days[c.i] = S.repos(); c.wk.recup = true; continue; }
      if (['q', 'v', 'l'].includes(s.f) || k === 1) c.wk.days[c.i] = easyAt(s, s.f === 'l' ? (km >= 21 ? 0.5 : 0.7) : 0.7, { rec: true, title: 'Footing de récupération' }, c.i); }
    if (was.f === 'r') { const runs = c0.wk.days.map((s: any, i: number) => ({ s, i })).filter(({ s, i }: any) => i !== c0.i && s.f === 'e'); if (c0.wk.days.filter((s: any) => s.f !== 'r').length > n && runs.length) { const m = runs.sort((a: any, b: any) => a.s.km - b.s.km)[0]; c0.wk.days[m.i] = S.repos(); } }
    return true;
  };
  const revol = () => weeksOut.forEach((wk: any) => { wk.vol = Math.round(wk.days.reduce((a: number, s: any) => a + (s.f === 'race' ? 0 : s.km), 0) + (wk.doubles || []).reduce((a: number, [, s]: any) => a + s.km, 0)); });
  if (course && !input.noRace && Number.isInteger(G.raceDay) && G.raceDay >= 0 && G.raceDay <= 6 && G.raceDay !== dayIdx(longDay) && weeksOut.length) {
    const last = weeksOut[weeksOut.length - 1], li = dayIdx(longDay), main = last.days[li];
    if (main && main.f === 'race') { last.days[li] = S.repos(); placeRace((weeksOut.length - 1) * 7 + G.raceDay, main, true, true); }
  }
  const autres = (Array.isArray(G.others) && !stop ? G.others : []).filter((o: any) => o && o.m > 0 && o.w >= 1 && o.d >= 0 && o.d <= 6 && o.w <= weeksOut.length && !(course && !input.noRace && o.w === weeksOut.length))
    .sort((a: any, b: any) => (a.w * 7 + a.d) - (b.w * 7 + b.d));
  const posees: any[] = [];
  autres.forEach((o: any) => {
    const race = S.race(o.m, o.name || lbl(o.m), o.target || predict(vd, o.m, kmNow)); race.prio = o.prio === 'A' ? 'A' : 'B'; race.inter = true;
    if (placeRace((o.w - 1) * 7 + o.d, race, race.prio === 'A')) { posees.push(o); const wk = weeksOut[o.w - 1]; wk.race = true; wk.light = true; const nx = weeksOut[o.w]; if (nx && o.m >= 21000) nx.light = true; }
  });
  if (posees.length) weeksOut.forEach((wk: any) => { if (touches.has(wk.w) && wk.ph < 3) wk.light = true; });
  if (posees.length) notes.push({ k: 'courses', t: `${posees.length} autre${posees.length > 1 ? 's' : ''} course${posees.length > 1 ? 's' : ''} dans ton plan : séances allégées les jours d’avant, récupération facile après (un jour par 3 km de course).` });
  // la sortie longue garde sa part de la semaine (cahier du coach, lot 2 ; avant : 69 à 78 % de la semaine avec 2 ou 3
  // sorties) : L ≤ part × (reste de la semaine + L). Revu une fois le plan posé (courses comprises) : le volume en trop est
  // perdu, et le plan le dit. Pas dans la boucle des semaines : la semaine suivante partirait du volume réduit, et le plan
  // s'effondrait de semaine en semaine.
  const raccourcir = (wk: any, li: number, Lmax: number) => {
    const s0 = wk.days[li], rep = s0.spec.seq.some((g: any) => g.k === 'rep'), first = s0.spec.seq[0], reste = s0.km - first.km;
    if (rep && Lmax - reste >= 3) { first.km = Math.round(Lmax - reste); s0.km = KT.specKm(s0.spec); s0.sec = KT.specSec(s0.spec); }
    else wk.days[li] = S.longue(Lmax);
  };
  weeksOut.forEach((wk: any) => lisser(wk));
  function lisser(wk: any) {
    if (wk.ph >= 3 || wk.days.some((x: any) => x.f === 'race')) return;
    const li = wk.days.findIndex((x: any) => x.f === 'l'); if (li < 0) return;
    const sh = partLongueMax(goalM, n), s0 = wk.days[li];
    const autresKm = wk.days.reduce((a: number, x: any, i: number) => a + (i === li ? 0 : x.km), 0) + (wk.doubles || []).reduce((a: number, [, x]: any) => a + x.km, 0);
    const Lmax = Math.max(Math.min(s0.km, 6), Math.floor(sh * autresKm / (1 - sh)));
    if (s0.km <= Lmax) return;
    if (s0.km - Lmax >= 2 && wk.ph < 3 && !wk.light) partNote = true;
    raccourcir(wk, li, Lmax);
  }
  // la plus longue sortie ne dépasse pas +10 % de celles des 4 semaines d'avant (Frandsen 2025), et le volume pas plus de
  // +10 % (ou +2 km) au-dessus de la dernière semaine pleine (règle de terrain) : revus une fois le plan posé (courses, part de
  // la sortie longue). Chaque passe ne fait que raccourcir ; trois tours suffisent à ce que l'une ne défasse pas l'autre.
  const capLongues = () => {
    const lg: number[] = [Pf.long30 || Math.round(kmNow * 0.3) || 0];
    weeksOut.forEach((wk: any) => {
      const ref = Math.max(...lg.slice(-4)), cap = Math.max(ref * 1.1, Math.min(ref + 1, 10)); // même règle que dans la semaine (capL1)
      wk.days.forEach((s: any, i: number) => { if (s.f === 'l' && cap && s.km > cap + 0.5) { const t = s.t; wk.days[i] = S.longue(Math.floor(cap)); if (/allure/.test(t)) wk.days[i].t = 'Sortie longue'; else if (!TR) wk.days[i].t = t; if (TR) adapterSemaineV2(wk.days, { t: TR, ph: wk.ph, light: wk.light, prog: wk.ph === 2 ? clamp((wk.w - baseW - devW) / Math.max(1, specW), 0, 1) : 0 }); } });
      lg.push(Math.max(0, ...wk.days.filter((s: any) => s.f !== 'race').map((s: any) => s.km)));
    });
  };
  const capHausse = () => {
    revol(); let pf = 0;
    weeksOut.forEach((wk: any) => {
      if (wk.ph >= 3 || wk.light || wk.race || wk.days.some((x: any) => x.f === 'race')) return;
      const lim = pf ? Math.floor(Math.max(pf * 1.1, pf + 2)) : Infinity;
      let over = wk.vol - lim;
      if (over > 0) {
        const li = wk.days.findIndex((x: any) => x.f === 'l');
        if (li >= 0) { const s0 = wk.days[li], dL = Math.min(s0.km - 3, Math.ceil(over * partLongueMax(goalM, n))); if (dL > 0) { raccourcir(wk, li, s0.km - dL); over -= dL; } }
        const es = wk.days.map((x: any, i: number) => ({ x, i })).filter(({ x }: any) => x.f === 'e').sort((a: any, b: any) => b.x.km - a.x.km);
        // footing raccourci sur place (lignes droites, piste et titre gardés)
        for (const { x } of es) { if (over <= 0) break; const g = x.spec && x.spec.seq.find((y: any) => y.k === 'run' || y.k === 'wu'); if (!g) continue; const k = Math.max(3, Math.round(x.km - over)); const d = Math.min(x.km - k, g.km - 1); if (d > 0) { g.km -= d; x.km = KT.specKm(x.spec); x.sec = KT.specSec(x.spec); over -= d; } }
        revol();
      }
      pf = wk.vol;
    });
  };
  for (let k = 0; k < 3; k++) { capLongues(); capHausse(); }
  revol();
  // faisabilité : la plus longue sortie atteinte avant l'affûtage doit couvrir une part de la distance (règle de terrain)
  // marathon : 26 km, ou ce qui tient en 3 h à allure facile pour les coureurs lents (Hudson, Fitzgerald : pas de sortie de plus de 3 h)
  const need = Math.min({ 5000: 4, 10000: 7, 21097.5: 14, 42195: 26 }[goalM] || Math.min(26, goalM / 1000 * 0.6), Math.floor(timeLOf() * P.E[0] / KT.paceMid('E')) - 1);
  const reached = Math.max(0, ...weeksOut.filter((w: any) => w.ph < 3).flatMap((w: any) => w.days.filter((s: any) => s.f !== 'race').map((s: any) => s.km)));
  // débutant : le 5 km se prépare en minutes, pas en km (cahier du coach, lot 2) : au moins 6 semaines pleines pour
  // dérouler la course-marche jusqu'à 30 min sans marcher (avant : P01 jugée infaisable sur les km)
  const feasible = !course || (beginner ? rwWeeks.length >= 6 && (goalM <= 5000 || reached >= need * 0.95) : reached >= need * 0.95);
  if (partNote && !stop) notes.push({ k: 'longue', t: `Avec ${n} sortie${n > 1 ? 's' : ''} par semaine, ta sortie longue reste sous ${Math.round(partLongueMax(goalM, n) * 100)} % de la semaine : ajoute une sortie pour courir plus et allonger la sortie longue.` });
  if (!beginner && !injured && !pregnant && !stop && weeksOut[0] && weeksOut[0].vol < kmNow * 0.8 && !notes.some((x: any) => x.k === 'temps')) notes.push({ k: 'temps', t: `Avec tes disponibilités (${n} séances, ${Math.round(durMax / 60)} min au plus en semaine), Tempo ne peut placer que ${weeksOut[0].vol} km la première semaine, moins que tes ${Math.round(kmNow)} km actuels. Allonge une séance ou ajoute un jour pour garder ton volume.` });
  if (aVoulu && !stop && !pregnant && voulu < 9000) {
    const atteint = Math.max(...weeksOut.map((w: any) => w.vol)), montee = Math.max(...VOL);
    const pourquoi = voulu > limVoulu + 0.5 ? 'c’est ce que permet le temps que tu as donné'
      : montee < voulu - 1.5 ? 'pas assez de semaines pour monter plus haut à +7 % par semaine au plus'
      : atteint < voulu - 3 ? `avec ${n} sorties par semaine, les footings restent courts (récupération après une séance dure, veille de la sortie longue) : ajoute une sortie pour monter plus haut` : '';
    notes.push({ k: 'volume', t: pourquoi ? `Tu vises ${Math.round(voulu)} km par semaine au pic ; le plan monte jusqu’à ${Math.round(atteint)} km : ${pourquoi}.` : `Volume au pic : ${Math.round(atteint)} km par semaine, ${G.peakSrc === 'tempo' ? 'la proposition de Tempo que tu as choisie' : 'le volume que tu as choisi'}.` });
  }
  // volume que demanderait l'objectif, comparé à ce que le plan atteint vraiment (hausse de 7 % par semaine au plus, longueurs
  // de séance raisonnables pour le nombre de sorties, créneaux)
  if (!aVoulu && vdGoal > vd && !stop && !pregnant && !beginner) {
    const atteint = Math.max(0, ...weeksOut.filter((w: any) => w.ph < 3).map((w: any) => w.vol));
    if (peakBut > timeCap * 1.02 && timeCap < atteint * 1.05 + 1) notes.push({ k: 'volume', t: `Ton objectif demanderait environ ${Math.round(peakBut)} km par semaine au pic. Tes créneaux le plafonnent vers ${Math.round(timeCap)} km : ajoute du temps ou une séance pour t’en approcher.` });
    else if (atteint < peakBut * 0.93) notes.push({ k: 'volume', t: `Ton objectif demanderait environ ${Math.round(peakBut)} km par semaine au pic. Le plan monte à ${atteint} km : la hausse est limitée à ${Math.round(ramp * 100)} % par semaine, et avec ${n} sortie${n > 1 ? 's' : ''} chaque séance garde une longueur raisonnable. ${n >= 7 ? 'Un footing du matin (biquotidien) t’en rapprocherait' : 'Ajoute une sortie pour t’en approcher'}.` });
  }
  // allures de qualité (M, T, I, R) : celles du niveau actuel en semaine 1, puis elles glissent chaque semaine vers celles du
  // chrono visé, atteintes au début du bloc spécifique et gardées jusqu'à la course (choix de Julien, décembre 2026). Les allures
  // faciles restent celles du niveau actuel (calées sur le cardio) : l'endurance ne se force pas.
  const vdotSemaine = (w: number): number => { if (vdGoal <= vd) return vd; const s0 = baseW + devW + 1; const f = s0 <= 1 ? 1 : clamp((w - 1) / (s0 - 1), 0, 1); return vd + (vdGoal - vd) * f; };
  // allures du test : même progression, à partir des allures mesurées (écart au niveau de Daniels gardé)
  const Pd = pacesOf(vd);
  weeksOut.forEach((wk: any) => { const vw = vdotSemaine(wk.w); const Q = pacesOf(vw); wk.vdot = Math.round(vw * 10) / 10; wk.paces = avecDerivees({ ...P, M: Q.M * (P.M / Pd.M), T: Q.T * (P.T / Pd.T), I: Q.I * (P.I / Pd.I), R: Q.R * (P.R / Pd.R) }, vw); });
  // santé niveau 4 (symptôme) : aucune séance tant que l'accord du médecin n'est pas indiqué
  if (sansSeance) weeksOut.forEach((wk: any) => { wk.days = wk.days.map(() => S.repos()); wk.doubles = []; wk.vol = 0; });
  return { feasible, need, reached, sante: SA, noRace: courseVoulue && stop ? true : undefined, seances: nS, seancesVoulues: n0, doubles, reprise, trail: TR, nomCourse, vdotVitesse: Math.round(vdS * 10) / 10, profile: Pf, src, warn, notes, vdot: vd, vdotBut: Math.round(vdGoal * 10) / 10, paces: P, hr, pred, target, goalM, weeks: weeksOut, phases: PH, peak: Math.round(peak), timeCap: Math.round(timeCap), kmNow, n, qDays, longDay, beginner, stop, kit: KT };
}

// si l'objectif est hors de portée dans le temps donné, le plan prépare la distance la plus longue atteignable
// et le dit clairement ; la personne peut garder son objectif en sachant le risque, ou décaler la date.
export function buildPlan(input: any): any {
  const first = core(input); if (first.feasible) return first;
  const chain = ['mara', 'semi', '10k', '5k'], G = input.goal || {};
  // la cause dite telle qu'elle est : le volume au pic choisi (et le volume qui garderait l'objectif), sinon le temps
  const voulu = Number(G.peak), aVoulu = Number.isFinite(voulu) && voulu > 0 && voulu < 9000 && !first.beginner;
  const F = aVoulu ? evaluerFaisabilite(input) : null;
  for (const d of chain.slice(chain.indexOf(G.dist) + 1)) {
    const alt = core({ ...input, goal: { ...G, dist: d, target: null } });
    if (alt.feasible) {
      const cause = F && F.faisable && F.picMin ? `Avec ${Math.round(voulu)} km par semaine au pic, ta plus longue sortie n’atteindrait que ${first.reached} km (il en faut au moins ${Math.round(first.need)}) : un ${first.nomCourse} n’est pas préparable.`
        : `Un ${first.nomCourse} dans ${G.weeks} semaines n’est pas raisonnable avec ton volume actuel et tes disponibilités : ta plus longue sortie n’atteindrait que ${first.reached} km (il en faut au moins ${Math.round(first.need)}).`;
      const remede = F && F.faisable && F.picMin ? `Pour garder le ${first.nomCourse}, choisis au moins ${F.picMin} km au pic.` : `Pour viser le ${first.nomCourse}, choisis une course plus lointaine.`;
      alt.notes.unshift({ k: 'faisable', t: `${cause} Tempo prépare un ${lbl(alt.goalM)} à la même date. ${remede}` }); alt.goalAsked = first.goalM; return alt;
    }
  }
  const base = core({ ...input, noRace: true }); base.noRace = true;
  base.notes.unshift({ k: 'faisable', t: `Objectif trop ambitieux pour le temps disponible, même sur une distance plus courte : Tempo propose un plan de mise en route, sans course à la fin. Choisis une course plus lointaine.` });
  return base;
}

/**
 * Faisabilité de l'objectif selon le volume au pic (cahier du coach, P0.5) : une seule règle pour la proposition de volume,
 * l'écran « Ton volume au pic » et le plan. Le plus petit pic qui garde l'objectif faisable avec les séances, les jours et les
 * durées données (`picMin`), cherché entre le volume actuel et le pic sûr (`picMax` : +7 %/sem, temps disponible). Le pic
 * n'est jamais poussé au-delà de cette limite sûre : sans pic sûr suffisant, `faisable` est faux.
 */
export function evaluerFaisabilite(input: any): { faisable: boolean; picMin: number | null; picMax: number; objectif: string; need: number; reached: number } {
  const G = input.goal || {};
  const avec = (pk: any) => core({ ...input, goal: { ...G, peak: pk } });
  const max = avec(9999), picMax = Math.max(0, ...max.weeks.map((w: any) => w.vol));
  const res = { faisable: !!max.feasible, picMin: null as number | null, picMax, objectif: lbl(max.goalM), need: Math.round(max.need), reached: max.reached };
  if (!max.feasible || max.beginner || G.type !== 'course' || max.stop) return res;
  let lo = Math.max(8, Math.floor(Math.min(max.kmNow, picMax) * 0.6)), hi = Math.max(lo, Math.ceil(picMax));
  if (avec(lo).feasible) return res; // l'objectif tient quel que soit le pic choisi
  if (!avec(hi).feasible) { res.picMin = hi; return res; }
  while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (avec(m).feasible) hi = m; else lo = m; }
  res.picMin = hi;
  return res;
}

/* ═════════ Contrôles (utilisés par les tests et affichés comme « garde-fous ») ═════════ */
/**
 * Volume au pic proposé par Tempo, à côté de celui que le coureur souhaite (c'est lui qui choisit, goal.peak) :
 * 12 derniers mois de séances (montre et Strava réunies), niveau du chrono visé (VDOT, sinon le niveau actuel) et distance
 * visée, et ce que le plan peut atteindre sans risque (pic illimité : temps disponible, +7 %/sem, semaine allégée sur quatre).
 */
export function proposeVolume(input: any): any {
  const sans = { ...input, goal: { ...(input.goal || {}), peak: undefined } };
  const base = buildPlan(sans);
  if (!base || base.beginner || !base.weeks || !base.weeks.length) return null;
  const max = buildPlan({ ...input, goal: { ...(input.goal || {}), peak: 9999 } });
  const secu = Math.max(...max.weeks.map((w: any) => w.vol));
  const v6 = [input.watch && input.watch.volAn, input.strava && input.strava.volAn].filter(Boolean).sort((a: any, b: any) => b.sem - a.sem || b.haut - a.haut)[0] || null;
  const p = volumePropose({ kmNow: base.kmNow, moyAn: v6 && v6.moy, hautAn: v6 && v6.haut, vdot: base.vdotBut || base.vdot, dist: base.goalM, secu });
  // jamais une proposition qui ferait échouer l'objectif (cahier du coach, P0.5 ; avant : 1,25 × l'historique, et le
  // marathon de P39 devenait un semi avec le volume proposé par Tempo)
  // objectif hors de portée : le plan prépare une distance plus courte (buildPlan) ; le volume proposé la garde faisable
  const KEY: Record<string, string> = { 5000: '5k', 10000: '10k', 21097.5: 'semi', 42195: 'mara' };
  const F0 = evaluerFaisabilite(sans);
  const F = !F0.faisable && base.goalAsked && KEY[base.goalM] ? evaluerFaisabilite({ ...sans, goal: { ...sans.goal, dist: KEY[base.goalM], target: null } }) : F0;
  if (F.faisable && F.picMin && F.picMin <= p.secu) { p.conseil = Math.max(p.conseil, F.picMin); p.bas = Math.min(Math.max(p.bas, F.picMin), p.conseil); p.haut = Math.max(p.haut, p.conseil); }
  return { ...p, picMin: F.picMin, faisable: F.faisable, objectif: F.objectif, moyAn: v6 ? v6.moy : null, hautAn: v6 ? v6.haut : null, semAn: v6 ? v6.sem : 0, kmNow: Math.round(base.kmNow), vdot: Math.round(base.vdot * 10) / 10, tempo: Math.max(...base.weeks.map((w: any) => w.vol)) };
}

export function check(plan: any, input: any): { rule: string; w: number; msg: string }[] {
  const out: { rule: string; w: number; msg: string }[] = [], G = input.goal || {}, W = plan.weeks;
  const add = (rule: any, w: any, msg: any) => out.push({ rule, w, msg });
  const hard = (s: any) => ['q', 'v', 'race'].includes(s.f) || (s.f === 'l' && s.spec && s.spec.seq.some((g: any) => g.k === 'rep'));
  let prevFull: number | null = null, longs = [plan.profile.long30 || Math.round(plan.kmNow * 0.3) || 0];
  W.forEach((wk: any) => {
    const runs = wk.days.filter((s: any) => s.f !== 'r' && !s.inter); // une course choisie par la personne est imposée
    if (runs.length > plan.n) add('séances', wk.w, `${runs.length} séances pour ${plan.n} disponibles`);
    const dayN = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];
    wk.days.forEach((s: any, i: any) => { if (s.f !== 'r' && s.f !== 'race' && G.days && G.days.length && !G.days.includes(dayN[i])) add('jours', wk.w, `séance un jour non disponible (${dayN[i]})`); });
    // course-marche et premiers footings sans marcher (en minutes, km arrondis) : la progression se juge en durée
    const walk = wk.days.some((s: any) => (s.spec && s.spec.seq.some((g: any) => g.k === 'walk')) || /sans marcher/.test(s.t || ''));
    // débutant : séances en minutes, km arrondis au kilomètre : la hausse se juge sur la durée (en minutes, même règle)
    const mesure = plan.beginner ? Math.round(wk.days.reduce((a: number, s: any) => a + (s.f === 'race' ? 0 : s.sec || 0), 0) / 60) : wk.vol, u = plan.beginner ? 'min' : 'km';
    if (!walk && wk.ph < 3 && !wk.light && prevFull && mesure > Math.max(prevFull * 1.12 + 1, prevFull + (plan.beginner ? 25 : 3))) add('hausse', wk.w, `volume ${mesure} ${u} après ${prevFull} (+${Math.round((mesure / prevFull - 1) * 100)} %)`);
    if (wk.ph < 3 && !wk.light) prevFull = mesure;
    const L = Math.max(0, ...wk.days.filter((s: any) => s.f !== 'race').map((s: any) => s.km));
    const ref = Math.max(...longs.slice(-4));
    if (ref && L > ref * 1.1 + 1) add('longue', wk.w, `plus longue sortie ${L} km > ${Math.round(ref * 1.1)} km`);
    longs.push(L);
    // cahier du coach, lot 2 : la sortie longue garde sa part de la semaine (hors semaines de course et d'affûtage)
    const Ll = Math.max(0, ...wk.days.filter((s: any) => s.f === 'l').map((s: any) => s.km));
    if (wk.ph < 3 && !wk.race && !wk.days.some((s: any) => s.f === 'race') && Ll > 6 && Ll > wk.vol * partLongueMax(plan.goalM, plan.n) + 1.5) add('part-longue', wk.w, `sortie longue ${Ll} km pour ${wk.vol} km dans la semaine (${Math.round(Ll / Math.max(1, wk.vol) * 100)} %)`);
    if (!plan.trail && L > 35.5) add('longue-35', wk.w, `sortie longue de ${L} km (35 km au plus)`);
    wk.days.forEach((s: any) => { if (s.f !== 'race' && s.sec > (plan.trail ? 4.25 : 3.25) * 3600) add('durée', wk.w, `séance de ${Math.round(s.sec / 60)} min`); });
    wk.days.forEach((s: any, i: any) => { if (i < 5 && s.f !== 'l' && s.f !== 'race' && s.f !== 'r' && G.dur && s.sec > (+G.dur * 60) * 1.15 + 300) add('durée-semaine', wk.w, `${s.t} : ${Math.round(s.sec / 60)} min pour ${G.dur} min disponibles`); });
    for (let i = 0; i < 7; i++) { const a = wk.days[i], b = wk.days[(i + 1) % 7]; if (i < 6 && hard(a) && hard(b)) add('dur-dur', wk.w, `${a.t} puis ${b.t}`); }
    const tot = wk.days.reduce((a: any, s: any) => a + (s.f === 'race' ? 0 : s.sec), 0) + (wk.doubles || []).reduce((a: number, [, s]: any) => a + s.sec, 0);
    const hardSec = wk.days.reduce((a: any, s: any) => a + (s.spec && s.f !== 'race' ? s.spec.seq.filter((g: any) => g.k === 'rep' && g.p !== 'fart').reduce((b: any, g: any) => b + g.n * (g.t || g.d / 1000 * plan.kit.paceMid(g.p)), 0) : 0), 0);
    if (tot && !wk.days.some((s: any) => s.f === 'race') && hardSec / tot > 0.25) add('80/20', wk.w, `${Math.round(hardSec / tot * 100)} % du temps en intensité`);
    if ((plan.stop || G.healthStop) && hardSec > 0) add('santé', wk.w, 'intensité malgré une réponse santé à vérifier');
    // cahier du coach : séances annoncées = séances placées (footings du matin compris), hors semaines de course
    const nDbl = (wk.doubles || []).length;
    if (plan.seances && !wk.days.some((s: any) => s.f === 'race') && !wk.recup && !(plan.sante && plan.sante.niveau === 4) && runs.length + nDbl !== plan.seances) add('séances-total', wk.w, `${runs.length + nDbl} séances placées pour ${plan.seances} annoncées`);
    wk.doubles && wk.doubles.forEach(([i]: any) => { if (wk.days[i].f === 'r') add('matin', wk.w, `footing du matin un jour de repos (${dayN[i]})`); });
    if (plan.sante && plan.sante.bloque && wk.days.some((s: any) => s.f === 'race')) add('santé', wk.w, 'course au programme malgré un avis médical attendu');
    if (plan.sante && plan.sante.niveau === 4 && (runs.length || nDbl)) add('santé', wk.w, 'séance malgré un symptôme signalé');
    if (plan.beginner && wk.w <= 4 && wk.days.some((s: any) => ['q', 'v'].includes(s.f))) add('débutant', wk.w, 'intensité dès les premières semaines');
  });
  const first = W[0]; if (first && !plan.beginner && !plan.stop && !(input.declared && input.declared.sante && (input.declared.sante.blessure === 'oui' || input.declared.sante.grossesse === 'oui')) && first.vol < plan.kmNow * 0.75 && !plan.notes.some((x: any) => x.k === 'temps')) add('baisse', 1, `1re semaine ${first.vol} km pour ${Math.round(plan.kmNow)} km courus actuellement`);
  // lendemain de course : rien après un marathon ni après la course principale, jamais de séance dure (cahier du coach, P0.2)
  const tous = W.flatMap((wk: any) => wk.days.map((s: any, i: number) => ({ s, w: wk.w, dbl: (wk.doubles || []).some(([j]: any) => j === i) })));
  tous.forEach((x: any, g: number) => {
    if (x.s.f !== 'race') return; const nx = tous[g + 1];
    if (!x.s.inter && tous.slice(g + 1).some((y: any) => y.s.f !== 'r' || y.dbl)) add('après-course', x.w, 'séance après la course principale');
    if (!nx) return;
    if ((x.s.km || 0) >= 42 && (nx.s.f !== 'r' || nx.dbl)) add('après-course', nx.w, `${nx.s.t} le lendemain d’un marathon`);
    else if (hard(nx.s)) add('après-course', nx.w, `${nx.s.t} le lendemain d’une course`);
  });
  const P = plan.paces; if (!(P.E[1] > P.E[0] && P.E[0] > P.M && P.M > P.T && P.T > P.I && P.I > P.R)) add('allures', 0, 'allures dans le désordre');
  // footings à 65–75 % de la vitesse au seuil (choix de Julien) : jamais plus vite que 75 % (marge d'une seconde)
  if (!(plan.src && plan.src.allures) && P.E[0] < P.T / 0.75 - 1) add('allures', 0, `footing à ${Math.round(P.T / P.E[0] * 100)} % de la vitesse au seuil (75 % au plus)`);
  // trail (cahier du coach, lot 2) : des côtes et du D+ dans la sortie longue dès le développement
  if (plan.trail && G.type === 'course' && !plan.noRace && W.some((wk: any) => wk.ph >= 1 && wk.ph <= 2)) {
    const travail = W.filter((wk: any) => wk.ph >= 1 && wk.ph <= 2);
    if (!travail.some((wk: any) => wk.days.some((s: any) => s.spec && s.spec.seq.some((g: any) => g.p === 'hill')))) add('trail-côtes', 0, 'aucune séance de côtes');
    if (!travail.some((wk: any) => wk.days.some((s: any) => s.f === 'l' && s.dplus > 0))) add('trail-D+', 0, 'aucune sortie longue avec du dénivelé');
  }
  if (plan.weeks.length > 1 && G.type === 'course' && !plan.noRace) { const last = W[W.length - 1]; if (!last.days.some((s: any) => s.f === 'race')) add('course', W.length, 'pas de jour de course'); }
  return out;
}