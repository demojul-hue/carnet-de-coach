// Qualité d'une séance, jugée sur ce qui a été réellement couru (pas sur le respect du plan : la séance prévue aide
// seulement à reconnaître le type quand les données ne suffisent pas). Module pur, testé dans app/test/qualite.test.ts.
//
// 1. La sortie est découpée (core/blocs.ts) : échauffement, blocs de travail, récupérations, retour au calme. L'allure,
//    la régularité et le faiblissement se jugent sur les blocs, jamais sur la moyenne de toute la sortie.
// 2. Type d'après l'allure des blocs (zone la plus proche parmi R, I, T, M de Daniels) : vitesse ou VO2max = fractionné,
//    seuil ou allure marathon/semi = tempo / seuil ; sortie de 75 min et plus avec des blocs à l'allure marathon = sortie
//    longue avec allure spécifique. Sans blocs : course (performance au niveau de ton VDOT sur l'essentiel de la sortie),
//    sortie longue (75 min et plus) ou footing ; les anciens indices (meilleurs efforts, zones, nom) restent en secours.
// 3. Cardio selon sa fiabilité : avec une ceinture (core/fit.ts › capteurCardio, sans défaut d'après core/cardiofiable.ts)
//    les zones comptent dans le verdict ; au poignet ou de source inconnue, elles sont données à titre indicatif.
// 4. Dénivelé : allure moyenne ramenée au plat (0,34 s par mètre de D+, Daniels, comme pour le niveau) ; sur un parcours
//    vallonné (12 m/km et plus), les écarts d'allure ne sont pas reprochés.
// 5. Verdict hiérarchisé : d'abord l'objectif de la séance (intensité, allure des blocs, volume de travail), puis les
//    points secondaires (régularité, récupérations, fin de séance).
// 6. Comparaison avec la séance du même type la plus récente des 8 dernières semaines (même zone d'allure, blocs de durée
//    proche) : écart d'allure des blocs, et de cardio avec une ceinture.
// Repères :
//  - Endurance : au moins 80 % du temps en zones 1–2 ; trop de « zone grise » (zone 3) fatigue sans le bénéfice du
//    travail facile ni celui du travail dur (Seiler 2010, Stöggl 2014).
//  - Sortie longue : découplage cardio/allure sous 5 % = endurance solide (Friel ; durabilité, Maunder 2021) ; au-delà de
//    90 min, 30 à 60 g de glucides par heure (Jeukendrup 2014) ; allure régulière ou finish plus rapide (Abbiss 2008).
//  - Fractionné : 10 min et plus près de la VO2max = bon stimulus (Billat 1996) ; récupérations au plus égales à l'effort à
//    l'allure I, 2 à 3 fois l'effort à l'allure R (Daniels) ; récupération cardiaque (Buchheit 2014).
//  - Seuil : 20 min et plus cumulées à l'allure T, allure régulière (Daniels).
//  - Course : écart entre 2e et 1re moitié ; un départ trop rapide coûte (Abbiss 2008).
// Les seuils en pourcentage (3 % d'écart à l'allure, 2 s/km de progrès…) sont des règles de terrain, dites comme telles.

export type Type = 'footing' | 'longue' | 'fractionne' | 'seuil' | 'course';
export type Verdict = 'productive' | 'correcte' | 'peu productive';
import type { Reps } from './reps.ts';
import { decouper, zoneAllure, type Decoupage, type Seg, type ZoneAllure } from './blocs.ts';
export interface RunQ { date?: number; reps?: Reps | null; laps?: Seg[] | null; /** meilleur effort de la sortie (distance en m) : une course occupe presque toute la sortie */ perf?: { d: number; whole?: boolean } | null; name?: string; sport?: string; km: number; mov: number; hrAvg?: number | null; z?: number[] | null; splits?: number[] | null; dec?: number | null; steady?: boolean | null; cadFade?: number | null; hrr?: number[] | null; mms?: Record<string, number> | null; elev?: number | null; asc?: number | null; vd?: number | null; ef?: number | null; rpe?: number | null; wx?: { heat?: number; t?: number } | null; capteur?: 'ceinture' | 'poignet' | null; hrQ?: { ok: boolean } | null }
export interface CtxQ { paces: { E: [number, number]; M?: number; T: number; I: number; R: number }; /** séance prévue ce jour-là : aide seulement à reconnaître le type */ prevu?: { k: string; title: string; det?: string } | null; vdot?: number | null; hrMax?: number | null; zoneBpm?: number[] | null; efNow?: number | null; /** sorties passées, pour comparer aux séances du même type */ hist?: RunQ[] | null }
/** Résumé des blocs pour l'écran Analyses. */
export interface BlocsQ { source: Decoupage['source']; zone: ZoneAllure; n: number; travail: number; allure: number; cible: number | null; reps: { t: number; d: number; p: number; hr: number | null }[]; recs: number[]; echauf: number; retour: number }
export interface Comparaison { date: number; allure: number; ecart: number; hr: number | null; hrAvant: number | null }
export interface Qualite { type: Type; nom: string; verdict: Verdict; /** ce qui a été couru, en une phrase (séances à blocs) */ resume?: string; plus: string[]; moins: string[]; info: string[]; conseil: string; src: string[]; limite?: string; blocs?: BlocsQ | null; comparaison?: Comparaison | null; plat?: number | null; cardio: 'fiable' | 'indicatif' | 'absent' }

const fP = (s: number) => { const m = Math.floor(s / 60); const r = Math.round(s - m * 60); return r === 60 ? `${m + 1}:00` : `${m}:${String(r).padStart(2, '0')}`; };
const pc = (x: number) => `${Math.round(x * 100)} %`;
const mn = (s: number) => `${Math.round(s / 60)} min`;
const kmT = (m: number) => `${String(Math.round(m / 100) / 10).replace('.', ',')} km`;
const med = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const cvDe = (xs: number[]) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) / m; };
const dur = (s: number) => (s < 60 ? `${Math.round(s)} s` : fP(s));
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const jourDe = (t: number) => { const d = new Date(t); return `${d.getDate()} ${MOIS[d.getMonth()]}`; };
/** temps de course ramené au plat : 0,34 s par mètre de D+ (Daniels ; même repère que core/niveausources.ts) */
const D_PLUS_S = (13.5 - 8) / 16.09;
export const NOM: Record<Type, string> = { footing: 'Footing', longue: 'Sortie longue', fractionne: 'Fractionné', seuil: 'Tempo / seuil', course: 'Course ou effort maximal' };
const NOM_ZONE: Record<ZoneAllure, string> = { R: 'vitesse', I: 'VO2max', T: 'seuil', M: 'marathon', E: 'facile' };
const allureZone = (z: ZoneAllure, c: CtxQ) => (z === 'R' ? c.paces.R : z === 'I' ? c.paces.I : z === 'T' ? c.paces.T : z === 'M' ? c.paces.M ?? c.paces.T * 1.045 : null);
const dplus = (r: RunQ) => (r.km > 0 ? (r.asc || r.elev || 0) / r.km : 0);
const cardioDe = (r: RunQ): Qualite['cardio'] => (!r.hrAvg && !(r.z && r.z.some((x) => x > 0)) ? 'absent' : r.capteur === 'ceinture' && (!r.hrQ || r.hrQ.ok) ? 'fiable' : 'indicatif');

/** Type de séance d'après les données ; d = découpage déjà calculé (évite de le refaire). */
export function typeDe(r: RunQ, c: CtxQ, d?: Decoupage | null): Type {
  const dc = d === undefined ? decouper(r, c.paces) : d;
  const v = r.km > 0 && r.mov > 0 ? (r.km * 1000) / r.mov : 0; const pace = v ? 1000 / v : 0;
  const z = r.z && r.z.reduce((a, b) => a + b, 0) > 0 ? r.z : null; const tot = z ? z.reduce((a, b) => a + b, 0) : 0;
  const haut = z ? (z[3] + z[4]) / tot : 0, mil = z ? (z[2] + z[3]) / tot : 0;
  const v3 = r.mms?.['180'] ?? r.mms?.['300'];
  // course : effort au niveau du coureur sur l'essentiel de la sortie (pas un bloc au seuil au milieu d'un footing),
  // sauf une séance de répétitions (3 blocs et plus séparés par des récupérations)
  const part = r.perf ? r.perf.d / Math.max(1, r.km * 1000) : 1;
  const course = !!(c.vdot && r.vd && r.vd >= c.vdot - 1.5 && r.mov >= 600 && part >= 0.6);
  // quelques kilomètres plus rapides dans un footing (fin progressive) : pas une séance de qualité
  const accel = !!dc && dc.zone === 'M' && dc.travail < Math.max(600, r.mov * 0.2) && r.mov < 75 * 60;
  if (dc && dc.zone !== 'E' && !accel && (dc.blocs.length >= 3 || !course)) {
    if (r.mov >= 75 * 60 && (dc.zone === 'M' || dc.zone === 'T') && dc.travail < r.mov * 0.6) return 'longue';
    return dc.zone === 'R' || dc.zone === 'I' ? 'fractionne' : 'seuil';
  }
  if (course) return 'course';
  const indice = `${c.prevu?.k === 'Q' ? `${c.prevu.title} ${c.prevu.det || ''}` : ''} ${r.name || ''} ${r.sport || ''}`;
  if (/seuil|tempo|allure (marathon|semi)/i.test(indice) && !/piste|VO2|vitesse|fraction/i.test(indice)) return 'seuil';
  if (/piste|track|VO2|vitesse|fraction|interval|VMA|fartlek|côte|allure (800|1500|3000)|\d+ ?× ?\d/i.test(indice)) return 'fractionne';
  const v1 = r.mms?.['60']; if (v1 && v3 && v && v1 > v * 1.3 && v3 > v * 1.12 && 1000 / v1 < c.paces.T) return 'fractionne';
  // bloc continu de 10 à 20 min à l'allure du seuil dans une sortie plus longue
  // (allure seuil estimée à quelques % près : 5 % de marge sur 20 min, 7 % sur 10 min)
  const v20 = r.mms?.['1200'], v10 = r.mms?.['600'];
  if (v && r.mov >= 1500 && ((v20 && 1000 / v20 <= c.paces.T * 1.05 && v20 > v * 1.08) || (v10 && 1000 / v10 <= c.paces.T * 1.07 && v10 > v * 1.12))) return 'seuil';
  if (v3 && v && v3 > v * 1.15 && (haut > 0.08 || !z) && 1000 / v3 < c.paces.T) return 'fractionne';
  // allure soutenue d'une traite (au plat), 20 min et plus à l'allure marathon ou au seuil : tempo continu
  const platP = r.km > 0 ? Math.max(r.mov * 0.9, r.mov - D_PLUS_S * (r.asc || r.elev || 0)) / r.km : 0;
  if (!dc && platP && r.mov >= 1200 && dplus(r) < 12 && ['M', 'T'].includes(zoneAllure(platP, c.paces))) return 'seuil';
  if (pace && ((pace <= c.paces.T * 1.06 && r.mov >= 900) || (mil > 0.5 && pace <= c.paces.T * 1.12 && cardioDe(r) === 'fiable'))) return 'seuil';
  // au moins 15 min cumulées en zones 4–5 et un tiers de la séance (cardio d'une ceinture) : travail au seuil
  if (z && cardioDe(r) === 'fiable' && z[3] + z[4] >= 900 && haut >= 0.3) return 'seuil';
  if (r.mov >= 75 * 60) return 'longue';
  return 'footing';
}

/** Séance du même type la plus récente des 8 dernières semaines : même zone d'allure, blocs de durée proche. */
function comparer(r: RunQ, dc: Decoupage, type: Type, c: CtxQ): Comparaison | null {
  if (!r.date || !c.hist?.length) return null;
  const tm = med(dc.blocs.map((b) => b.t));
  let best: { r: RunQ; d: Decoupage } | null = null;
  for (const x of c.hist) {
    if (!x.date || x.date >= r.date - 6 * 3600e3 || x.date < r.date - 56 * 864e5 || x === r) continue;
    const d = decouper(x, c.paces); if (!d || d.zone !== dc.zone) continue;
    const t2 = med(d.blocs.map((b) => b.t)); if (t2 < tm * 0.6 || t2 > tm * 1.6) continue;
    if (dplus(x) >= 12 !== dplus(r) >= 12) continue;
    if (typeDe(x, c, d) !== type) continue;
    if (!best || x.date > (best.r.date as number)) best = { r: x, d };
  }
  if (!best) return null;
  const hrM = (d: Decoupage) => { const h = d.blocs.filter((b) => b.hr); return h.length ? Math.round(h.reduce((a, b) => a + (b.hr as number) * b.t, 0) / h.reduce((a, b) => a + b.t, 0)) : null; };
  const fiables = cardioDe(r) === 'fiable' && cardioDe(best.r) === 'fiable';
  return { date: best.r.date as number, allure: best.d.allure, ecart: dc.allure - best.d.allure, hr: fiables ? hrM(dc) : null, hrAvant: fiables ? hrM(best.d) : null };
}

export function qualite(r: RunQ, c: CtxQ): Qualite {
  const dc0 = decouper(r, c.paces);
  const type = typeDe(r, c, dc0);
  const dc = dc0 && dc0.zone !== 'E' && type !== 'course' && type !== 'footing' ? dc0 : null;
  // points principaux (l'objectif de la séance) et secondaires ; info = sans effet sur le verdict
  const okP: string[] = [], koP: string[] = [], okS: string[] = [], koS: string[] = [], info: string[] = []; const src: string[] = [];
  const cardio = cardioDe(r); const fiable = cardio === 'fiable';
  const vallonne = dplus(r) >= 12;
  const platS = r.asc || r.elev ? Math.max(r.mov * 0.9, r.mov - D_PLUS_S * (r.asc || r.elev || 0)) : r.mov;
  const pace = r.km > 0 ? platS / r.km : 0;
  const auPlat = platS < r.mov - 5 ? ' (ramenée au plat)' : '';
  const z = r.z && r.z.reduce((a, b) => a + b, 0) > 0 ? r.z : null; const tot = z ? z.reduce((a, b) => a + b, 0) : 0;
  const share = (i: number[]) => (z ? i.reduce((s, k) => s + z[k], 0) / tot : 0);
  let conseil = ''; let limite: string | undefined; let desc = '';
  if (!z && !r.splits?.length && !r.laps?.length && !r.reps) limite = 'Détail limité : sans le fichier de la montre (tours, temps au kilomètre, cardio seconde par seconde), le coach juge sur les moyennes.';
  else if (cardio === 'indicatif') limite = 'Cardio mesuré au poignet (ou capteur inconnu) : donné à titre indicatif, il ne compte pas dans le verdict. Avec une ceinture cardio, il compte.';
  if (vallonne) info.push(`Parcours vallonné (${Math.round(dplus(r))} m de D+ par km) : allures jugées avec indulgence.`);
  const chaud = (r.wx?.heat ?? 0) > 0.02;
  // dans une sortie longue, le travail spécifique se juge contre l'allure marathon
  const cible = dc ? (type === 'longue' ? allureZone('M', c) : allureZone(dc.zone, c)) : null;
  const bq: BlocsQ | null = dc ? { source: dc.source, zone: dc.zone, n: dc.blocs.length, travail: dc.travail, allure: dc.allure, cible, reps: dc.blocs.map((b) => ({ t: b.t, d: b.d, p: 1000 / b.v, hr: b.hr })), recs: dc.recs, echauf: dc.echauf.t, retour: dc.retour.t } : null;

  // intensité facile : allure d'abord (ramenée au plat), cardio de ceinture ensuite, cardio du poignet à titre indicatif
  const facile = (p: number | null, ctx: string) => {
    if (p && p < c.paces.E[0] * 0.97 && !vallonne) koP.push(`Allure ${ctx}${fP(p)}/km${auPlat}, plus vive que ta zone facile (${fP(c.paces.E[0])}–${fP(c.paces.E[1])}/km).`);
    else if (p && p <= c.paces.E[1] * 1.12) okP.push(`Allure ${ctx}${fP(p)}/km${auPlat}, dans ta zone facile.`);
    else if (p) okP.push(`Allure ${ctx}${fP(p)}/km${auPlat}, sous ta zone facile : parfait pour récupérer.`);
    if (z) {
      const f = share([0, 1]), gris = share([2]);
      if (fiable) {
        if (f >= 0.8) okP.push(`${pc(f)} du temps en zones 1–2 : vrai travail d’endurance (capillaires, mitochondries, économie de course).`);
        else if (gris >= 0.25) { koP.push(`${pc(gris)} du temps en zone 3 : « zone grise », trop dur pour récupérer, pas assez pour progresser au seuil.`); src.push('stoggl2014'); }
        else koS.push(`Seulement ${pc(f)} du temps en zones 1–2 pour une séance facile.`);
      } else info.push(`Cardio au poignet : ${pc(f)} du temps en zones 1–2 (à titre indicatif).`);
    } else if (c.hrMax && r.hrAvg && fiable) {
      const q = r.hrAvg / c.hrMax; if (q <= 0.82) okS.push(`Cardio moyen à ${pc(q)} de ta FC max : intensité d’endurance.`); else koS.push(`Cardio moyen à ${pc(q)} de ta FC max : haut pour de l’endurance.`);
    }
  };

  if (type === 'footing' || type === 'longue') {
    src.push('seiler2010');
    const spec = type === 'longue' && dc;
    const acc = type === 'footing' && dc0 && dc0.zone !== 'E' ? dc0 : null;
    if (acc) info.push(`${kmT(acc.blocs.reduce((s, b) => s + b.d, 0))} plus rapides à ${fP(acc.allure)}/km${acc.retour.t < 300 ? ' en fin de sortie' : ''} : footing progressif.`);
    facile(spec ? dc.facile : acc ? acc.facile : pace, spec || acc ? 'de la partie facile ' : '');
    if (type === 'longue') {
      src.push('friel', 'maunder2021');
      okP.push(`${mn(r.mov)} de course : vraie sortie longue.`);
      if (spec && cible) {
        src.push('daniels');
        const fin = dc.retour.t < 600 ? ' en fin de sortie' : '';
        const e = dc.allure / cible - 1;
        const txt = `${kmT(dc.blocs.reduce((s, b) => s + b.d, 0))} à ${fP(dc.allure)}/km${fin}`;
        if (Math.round(Math.abs(e) * 100) <= 3 || vallonne) okP.push(`${txt}, à ton allure marathon (${fP(cible)}/km) : bon travail spécifique.`);
        else if (e < 0) koS.push(`${txt} : ${pc(-e)} plus vite que ton allure marathon (${fP(cible)}/km), coûteux dans une sortie longue.`);
        else koS.push(`${txt} : ${pc(e)} plus lent que ton allure marathon (${fP(cible)}/km).`);
      }
      if (r.dec != null && !spec) {
        if (fiable) { if (r.dec <= 0.05) okS.push(`Découplage cardio/allure de ${pc(r.dec)} : ton endurance tient sur la durée.`); else koS.push(`Découplage cardio/allure de ${pc(r.dec)} : le cœur monte en fin de sortie, l’endurance de fond reste à construire.`); }
        else info.push(`Découplage cardio/allure de ${pc(r.dec)} (cardio au poignet, à titre indicatif).`);
      }
      const sp = (r.splits || []).filter((x) => x > 150 && x < 600);
      if (!spec && !vallonne && sp.length >= 8) { const h = Math.floor(sp.length / 2); const a = sp.slice(0, h).reduce((s, x) => s + x, 0) / h, b = sp.slice(-h).reduce((s, x) => s + x, 0) / h; const d = b / a - 1;
        if (d <= 0.01) okS.push(d < -0.01 ? 'Deuxième moitié plus rapide : sortie bien gérée.' : 'Allure régulière du début à la fin.'); else if (d > 0.04) koS.push(`Deuxième moitié ${pc(d)} plus lente : départ trop rapide ou manque d’énergie.`); }
      if (r.cadFade != null && r.cadFade < -0.03) koS.push(`Cadence en baisse de ${pc(-r.cadFade)} en fin de sortie : signe de fatigue musculaire.`);
      if (r.mov >= 90 * 60) src.push('jeukendrup2014');
      const dec = fiable ? r.dec ?? 0 : 0;
      conseil = koP.length ? 'Ralentis la partie facile : la sortie longue sert l’endurance, elle doit rester facile.'
        : koS.some((m) => /plus vite que ton allure/.test(m)) ? `Tiens les blocs à ${fP(cible as number)}/km : plus vite, la sortie longue coûte des jours de récupération.`
        : dec > 0.05 ? `Pars plus lentement et ${r.mov >= 90 * 60 ? 'prends 30 à 60 g de glucides par heure dès la 45e minute' : 'bois régulièrement'} : le découplage baissera à mesure que l’endurance progresse.`
        : r.mov >= 90 * 60 ? 'Très bonne sortie longue. Entraîne aussi ton ventre : 30 à 60 g de glucides par heure, comme le jour de la course.' : 'Bonne sortie longue : allonge-la de 10 à 15 min dans les prochaines semaines si tu récupères bien.';
    } else conseil = koP.length ? `La prochaine fois, reste vers ${fP(c.paces.E[0])}–${fP(c.paces.E[1])}/km même si ça te paraît lent : c’est ce qui rend le footing utile et laisse de l’énergie pour les séances dures.` : 'Footing utile : c’est le volume facile qui construit l’endurance. Rien à changer.';
  } else if ((type === 'fractionne' || type === 'seuil') && dc && cible) {
    src.push('daniels');
    if (type === 'fractionne') src.push('billat1996');
    const B = dc.blocs; const n = B.length; const p = B.map((b) => 1000 / b.v); const tm = med(B.map((b) => b.t)); const dm = med(B.map((b) => b.d));
    const zn = NOM_ZONE[dc.zone];
    const longueur = dc.source !== 'reps' || (r.reps?.source === 'tours' && dm >= 100) ? (dm >= 1000 ? kmT(dm) : `${Math.round(dm / 50) * 50} m`) : dur(tm);
    desc = n === 1 ? `${longueur} en ${dur(tm)}, à ${fP(dc.allure)}/km.` : `${n} × ${longueur} en ${dur(tm)} de moyenne, à ${fP(dc.allure)}/km.`;
    const e = dc.allure / cible - 1;
    if (Math.round(Math.abs(e) * 100) <= 3) okP.push(`Allure des ${n === 1 ? 'kilomètres rapides' : 'blocs'} dans ta zone ${zn} (${fP(cible)}/km).`);
    else if (e < 0) koP.push(`${pc(-e)} plus vite que ton allure ${zn} (${fP(cible)}/km) : plus de fatigue pour le même bénéfice.`);
    else if (!vallonne) koP.push(`${pc(e)} plus lent que ton allure ${zn} (${fP(cible)}/km).`);
    // régularité : d'un bloc à l'autre, sinon dans le bloc (tours ou kilomètres)
    const parts = n >= 2 ? p : B[0].sp;
    if (parts.length >= 2 && !vallonne) { const cv = cvDe(parts); if (cv <= 0.02) okS.push(`${n >= 2 ? 'Blocs' : 'Kilomètres'} très réguliers (écart de ${pc(cv)}).`); else if (cv > 0.04) koS.push(`${n >= 2 ? 'Blocs irréguliers' : 'Allure irrégulière dans le bloc'} (écart de ${pc(cv)}).`); }
    if (n >= 3 && !vallonne) { const k = Math.max(1, Math.floor(n / 3)); const deb = p.slice(0, k).reduce((a, b) => a + b, 0) / k, fin = p.slice(-k).reduce((a, b) => a + b, 0) / k; const f = fin / deb - 1;
      if (f > 0.03) koS.push(`Derniers blocs ${pc(f)} plus lents que les premiers : tu as faibli.`); else if (f < -0.02) okS.push('Derniers blocs plus rapides : effort bien géré.'); }
    const dist = B.reduce((a, b) => a + b.d, 0);
    if (dc.zone === 'R') { if (dist >= 1500 && dist <= 5000) okP.push(`${kmT(dist)} de vitesse au total : bon volume.`); else if (dist < 1500) koP.push(`${Math.round(dist)} m de vitesse au total : séance courte.`); }
    else if (dc.zone === 'I') { if (dc.travail >= 600) okP.push(`${mn(dc.travail)} de travail à l’allure VO2max : bon stimulus.`); else koP.push(`${mn(dc.travail)} de travail au total : stimulus court pour la VO2max (10 min et plus).`); }
    else if (dc.zone === 'T') { if (dc.travail >= 1200) okP.push(`${mn(dc.travail)} cumulées au seuil : bon volume.`); else koP.push(`${mn(dc.travail)} cumulées au seuil : un peu court (20 min et plus).`); }
    else okP.push(`${mn(dc.travail)} à l’allure marathon ou semi : travail spécifique, moins dur que le seuil.`);
    const rm = dc.recs.length ? med(dc.recs) : null;
    if (rm != null && type === 'fractionne') {
      if (dc.zone === 'R' && rm < tm * 1.5) koS.push(`Récupérations de ${dur(rm)} pour ${dur(tm)} d’effort : courtes pour de la vitesse, chaque répétition perd en qualité.`);
      else if (dc.zone === 'I' && rm > tm * 1.5 && rm > 120) koS.push(`Récupérations de ${dur(rm)} pour ${dur(tm)} d’effort : longues pour du VO2max, le cœur redescend trop entre deux répétitions.`);
      else okS.push(`Récupérations de ${dur(rm)} : bien dosées.`);
    }
    const hrr = (r.hrr || []).filter((x) => x > 0);
    if (hrr.length && fiable) { src.push('buchheit2014'); const h = Math.round(hrr.reduce((s, x) => s + x, 0) / hrr.length); if (h >= 25) okS.push(`Le cœur redescend de ${h} bpm en 1 min après les efforts : bonne récupération.`); }
    if (dc.echauf.t > 0 && dc.echauf.t < 480 && dc.source !== 'reps') koS.push(`Échauffement de ${mn(dc.echauf.t)} : court avant du travail ${dc.zone === 'M' ? 'soutenu' : 'dur'} (15 min conseillées).`);
    if (tm <= 120 && type === 'fractionne') limite = 'Sur des répétitions de moins de 2 min, le cœur n’a pas le temps de monter : le coach juge à l’allure, pas aux zones cardiaques.';
    const d = [...koP, ...koS].join(' ');
    conseil = /plus vite que ton allure/.test(d) ? `Cours les ${type === 'seuil' ? 'blocs' : 'répétitions'} vers ${fP(cible)}/km : plus vite n’apporte pas plus et fatigue davantage.`
      : /faibli/.test(d) ? 'Pars 1 à 2 s/km plus lentement sur les premiers blocs pour finir aussi vite qu’au début.'
      : /irrégul/.test(d) ? 'Cale chaque bloc sur la même allure dès les 200 premiers mètres plutôt que de corriger ensuite.'
      : /courtes pour de la vitesse/.test(d) ? 'Prends 2 à 3 fois la durée de l’effort en récupération : la vitesse se travaille reposé.'
      : /longues pour du VO2max/.test(d) ? 'Raccourcis les récupérations (à peu près la durée de l’effort, en trottinant) pour garder le cœur haut.'
      : /plus lent que ton allure/.test(d) ? 'Repose-toi davantage la veille, ou raccourcis les blocs pour tenir l’allure visée.'
      : /stimulus court|séance courte|un peu court/.test(d) ? (type === 'seuil' ? 'Vise 20 à 30 min cumulées au seuil, en 2 à 4 blocs.' : dc.zone === 'R' ? 'Ajoute 2 à 4 répétitions la prochaine fois.' : 'Ajoute une ou deux répétitions, ou allonge-les vers 3 à 5 min.')
      : /Échauffement/.test(d) ? 'Échauffe-toi 15 min en footing, avec quelques accélérations, avant le premier bloc.'
      : type === 'seuil' ? 'Bonne séance au seuil : c’est l’une des plus rentables du 10 km au marathon.' : 'Séance de qualité réussie : garde 48 h faciles avant le prochain effort dur.';
  } else if (type === 'fractionne') {
    src.push('billat1996', 'daniels');
    limite = 'Répétitions non retrouvées dans le fichier de la montre : sans elles, le coach juge sur les meilleurs efforts. Utilise les tours (lap) de ta montre à chaque répétition.';
    const tHaut = z ? z[3] + z[4] : 0;
    if (z && fiable) { if (tHaut >= 600) okP.push(`${mn(tHaut)} en zones 4–5 : bon stimulus pour la VO2max.`); else if (tHaut >= 300) okP.push(`${mn(tHaut)} en zones 4–5 : stimulus correct.`); else koP.push(`Seulement ${mn(tHaut)} en zones 4–5 : stimulus faible pour la VO2max.`); }
    else if (z) info.push(`Cardio au poignet : ${mn(tHaut)} en zones 4–5 (à titre indicatif).`);
    const v3 = r.mms?.['180'], v5 = r.mms?.['300'];
    if (v3) { const p3 = 1000 / v3; if (p3 < c.paces.R * 0.97) koP.push(`Meilleure allure sur 3 min à ${fP(p3)}/km : plus vite que ton allure de vitesse (${fP(c.paces.R)}/km), tu travailles plus la vitesse que le VO2max.`); else if (p3 <= c.paces.I * 1.03) okP.push(`Meilleure allure sur 3 min à ${fP(p3)}/km : dans ta zone VO2max (${fP(c.paces.I)}/km).`); else koP.push(`Meilleure allure sur 3 min à ${fP(p3)}/km : un peu lente pour du VO2max (${fP(c.paces.I)}/km).`); }
    if (v3 && v5) { const chute = 1 - v5 / v3; if (chute > 0.06) koS.push(`Allure qui chute de ${pc(chute)} entre 3 et 5 min : répétitions inégales.`); }
    const hrr = (r.hrr || []).filter((x) => x > 0); if (hrr.length && fiable) { src.push('buchheit2014'); const m = Math.round(hrr.reduce((s, x) => s + x, 0) / hrr.length); if (m >= 25) okS.push(`Le cœur redescend de ${m} bpm en 1 min après les efforts : bonne récupération.`); else koS.push(`Le cœur ne redescend que de ${m} bpm en 1 min : récupère mieux entre les répétitions, ou tu es fatigué.`); }
    const d = [...koP, ...koS].join(' ');
    conseil = /vitesse que le VO2max/.test(d) ? `Ralentis les répétitions vers ${fP(c.paces.I)}/km : plus vite n’apporte pas plus de VO2max et fatigue davantage.`
      : /inégales|lente pour du VO2max/.test(d) ? 'Pars un peu moins vite sur la première répétition : des répétitions égales donnent plus de temps près de la VO2max.'
      : /stimulus faible/.test(d) ? 'Allonge les répétitions (3 à 5 min) ou ajoutes-en une : il faut environ 10 min près de la VO2max pour un bon stimulus.'
      : 'Séance de qualité réussie : garde 48 h faciles avant le prochain effort dur.';
  } else if (type === 'seuil') {
    src.push('daniels');
    if (z && fiable) { const tS = z[2] + z[3]; if (tS >= 1200) okP.push(`${mn(tS)} en zones 3–4 : bon volume au seuil.`); else koP.push(`${mn(tS)} en zones 3–4 : un peu court pour une séance au seuil (20 min et plus).`); if (share([4]) > 0.1) koS.push(`${pc(share([4]))} du temps en zone 5 : au-dessus du seuil, la séance devient trop dure.`); }
    const sp = (r.splits || []).filter((x) => x > 150 && x < 500);
    if (sp.length >= 4 && !vallonne) { const cv = cvDe(sp); if (cv < 0.03) okS.push('Kilomètres très réguliers : seuil bien tenu.'); else if (cv > 0.06) koS.push(`Allure irrégulière (écart de ${pc(cv)} d’un kilomètre à l’autre).`); }
    const zp = pace ? zoneAllure(pace, c.paces) : null; const M = c.paces.M ?? c.paces.T * 1.045;
    if (pace && pace < c.paces.T * 0.97) koP.push(`Allure moyenne ${fP(pace)}/km${auPlat}, plus vite que ton seuil (${fP(c.paces.T)}/km).`);
    else if (pace && pace <= c.paces.T * 1.03) okP.push(`Allure moyenne ${fP(pace)}/km${auPlat}, à ton seuil (${fP(c.paces.T)}/km).`);
    else if (pace && pace <= M * 1.03) okP.push(`${mn(r.mov)} d’une traite à ${fP(pace)}/km${auPlat}, à ton allure marathon (${fP(M)}/km) : tempo continu, travail spécifique.`);
    else if (zp === 'M' && !vallonne) koP.push(`${mn(r.mov)} d’une traite à ${fP(pace)}/km${auPlat} : ${pc(pace / M - 1)} plus lent que ton allure marathon (${fP(M)}/km), plus vite que ta zone facile. Ni récupération ni travail spécifique (« zone grise »).`);
    const d = [...koP, ...koS].join(' ');
    conseil = /zone 5|plus vite que ton seuil/.test(d) ? `Tiens ${fP(c.paces.T)}/km : le seuil doit rester « confortablement dur », environ 7 sur 10.`
      : /zone grise/.test(d) ? `Choisis : un vrai footing (${fP(c.paces.E[0])}–${fP(c.paces.E[1])}/km), ou un tempo à ton allure marathon (${fP(M)}/km) ou au seuil (${fP(c.paces.T)}/km).`
      : /irrégulière/.test(d) ? 'Cale-toi sur l’allure dès le premier kilomètre plutôt que de corriger ensuite.' : /court/.test(d) ? 'Vise 20 à 30 min cumulées au seuil, en 2 à 4 blocs.' : 'Bonne séance au seuil : c’est l’une des plus rentables du 10 km au marathon.';
  } else {
    src.push('abbiss2008');
    const sp = (r.splits || []).filter((x) => x > 120 && x < 600);
    if (sp.length >= 4 && !vallonne) { const h = Math.floor(sp.length / 2); const a = sp.slice(0, h).reduce((s, x) => s + x, 0) / h, b = sp.slice(-h).reduce((s, x) => s + x, 0) / h; const d = b / a - 1;
      if (d <= 0) okP.push('Deuxième moitié aussi rapide ou plus : course très bien gérée.'); else if (d <= 0.02) okP.push(`Deuxième moitié ${pc(d)} plus lente : gestion correcte.`); else koP.push(`Deuxième moitié ${pc(d)} plus lente : départ trop rapide.`); }
    if (r.vd && c.vdot) { if (r.vd >= c.vdot) okP.push(`Performance au niveau de ton meilleur (VDOT ${String(Math.round(r.vd * 10) / 10).replace('.', ',')}).`); }
    conseil = koP.length ? 'Pars 2 à 3 s/km plus lentement que ton allure cible sur le premier quart, puis accélère : c’est la gestion la plus efficace.' : 'Très bien gérée. Récupère : 1 jour facile par tranche de 3 à 5 km de course avant de reprendre le travail dur.';
  }
  if (chaud) info.push('Chaleur ce jour-là : ralentir était la bonne décision.');
  if (fiable && c.efNow && r.ef && (type === 'footing' || type === 'longue')) { const d = r.ef / c.efNow - 1; if (d >= 0.04) info.push(`Efficacité (vitesse pour un battement de cœur) ${pc(d)} au-dessus de ta moyenne récente : bonne forme.`); }
  if ((r.rpe ?? 0) >= 9 && type !== 'course') koS.push(`Ressentie très dure (${r.rpe}/10) pour ce type de séance.`);
  // progrès sur la séance comparable la plus récente
  const cmp = dc ? comparer(r, dc, type, c) : null;
  if (cmp && Math.abs(cmp.ecart) >= 2) {
    const s = Math.round(Math.abs(cmp.ecart)); const hr = cmp.hr && cmp.hrAvant ? ` pour un cardio de ${cmp.hr} bpm (contre ${cmp.hrAvant})` : '';
    info.push(`${cmp.ecart < 0 ? `${s} s/km plus rapide` : `${s} s/km plus lent`} que la séance comparable du ${jourDe(cmp.date)} (${fP(cmp.allure)}/km)${hr}.`);
  } else if (cmp) info.push(`Même allure que la séance comparable du ${jourDe(cmp.date)} (${fP(cmp.allure)}/km).`);
  // verdict : l'objectif de la séance d'abord, les points secondaires ensuite
  const verdict: Verdict = koP.length === 0 ? (koS.length <= 1 ? 'productive' : 'correcte') : koP.length === 1 && okP.length ? 'correcte' : 'peu productive';
  const plus = [...(desc ? [desc] : []), ...okP, ...okS], moins = [...koP, ...koS];
  return { type, nom: NOM[type], verdict, resume: desc || undefined, plus: plus.slice(0, 5), moins: moins.slice(0, 4), info, conseil, src: [...new Set(src)], limite, blocs: bq, comparaison: cmp, plat: platS < r.mov - 5 ? pace : null, cardio };
}

/** Vélo, natation, randonnée : intensité d'endurance d'après le cardio, allure de nage par rapport à la CSS. */
export function qualiteAutre(o: { sport: 'bike' | 'swim' | 'hike'; km: number; mov: number; hrAvg?: number | null }, c: { hrMax?: number | null; css?: number | null }): Qualite {
  const nom = { bike: 'Vélo', swim: 'Natation', hike: 'Randonnée' }[o.sport]; const plus: string[] = [], moins: string[] = []; let conseil = '';
  const min = Math.round(o.mov / 60);
  if (o.sport === 'swim') {
    const p100 = o.km > 0 ? o.mov / (o.km * 10) : 0;
    if (c.css && p100) { const r = p100 / c.css; if (r <= 1.05) plus.push(`Allure moyenne ${fP(p100)}/100 m, proche de ta CSS (${fP(c.css)}) : séance soutenue.`); else if (r <= 1.2) plus.push(`Allure moyenne ${fP(p100)}/100 m : endurance de nage.`); else moins.push(`Allure moyenne ${fP(p100)}/100 m, loin de ta CSS : beaucoup de pauses ou de technique ?`); }
    else if (p100) plus.push(`${Math.round(o.km * 1000)} m à ${fP(p100)}/100 m en moyenne.`);
    conseil = c.css ? 'Ajoute une série de 4 à 8 × 100 m à ta CSS avec 15 à 20 s de récupération : c’est le cœur du progrès en natation.' : 'Fais le test CSS (Mon sport) pour que le coach juge l’intensité de tes séances de natation.';
  } else {
    if (c.hrMax && o.hrAvg) { const p = o.hrAvg / c.hrMax; if (p <= 0.8) plus.push(`Cardio moyen à ${pc(p)} de ta FC max : bonne intensité d’endurance.`); else if (p <= 0.88) moins.push(`Cardio moyen à ${pc(p)} de ta FC max : ni facile ni dur, « zone grise ».`); else plus.push(`Cardio moyen à ${pc(p)} de ta FC max : séance intense.`); }
    if (min >= 90) plus.push(`${min} min : bon volume d’endurance qui ménage les jambes du coureur.`);
    conseil = moins.length ? 'Choisis : soit vraiment facile (tu peux parler), soit des blocs durs bien définis.' : o.sport === 'hike' ? 'La randonnée compte comme endurance douce : parfait les jours de récupération.' : 'Bonne séance : le vélo construit l’endurance sans l’impact de la course.';
  }
  const verdict: Verdict = moins.length ? 'correcte' : plus.length ? 'productive' : 'correcte';
  return { type: 'footing', nom, verdict, plus, moins, info: [], cardio: o.hrAvg ? 'indicatif' : 'absent', conseil, src: ['seiler2010'], limite: !o.hrAvg && o.sport !== 'swim' ? 'Sans cardio, le coach juge sur la durée seulement.' : undefined };
}

/**
 * Pourquoi la séance est jugée ainsi : les raisons principales, chacune gardée telle quelle (une phrase = une traduction).
 * Productive : ce qui a marché ; peu productive : ce qui a manqué ; correcte : l'un et l'autre.
 */
export function pourquoi(q: Pick<Qualite, 'verdict' | 'plus' | 'moins'>): { ok: string[]; ko: string[] } {
  if (q.verdict === 'productive') return { ok: q.plus.slice(0, 1), ko: [] };
  if (q.verdict === 'peu productive') return { ok: [], ko: q.moins.slice(0, 2) };
  return { ok: q.plus.slice(0, 1), ko: q.moins.slice(0, 1) };
}
