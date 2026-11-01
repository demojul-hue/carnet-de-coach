// Plan dynamique : ajuste les 14 prochains jours du plan selon ce qui s'est réellement passé.
//
// Module pur (aucune dépendance à l'interface), testé dans app/test/adapt.test.ts. Chaque ajustement garde
// sa raison, en langage simple, et ses sources : l'appli les affiche telles quelles.
//
// Règles, appliquées dans cet ordre :
//  1. Séance manquée : une séance de qualité ou une sortie longue non faite les 7 derniers jours est déplacée
//     au prochain jour libre de la semaine, en gardant 48 h entre deux efforts durs ; sinon elle est abandonnée
//     (on ne rattrape pas en empilant).
//  2. Séance trop facile / trop dure : la meilleure vitesse tenue sur la durée des répétitions est comparée à
//     l'allure cible ; la prochaine séance du même type est accélérée de 1 % ou allégée (1,5 % et une répétition).
//  3. Récupération : VFC sous la zone normale (Plews 2013, Vesterinen 2016) ou FC de repos haute → la prochaine
//     séance dure des 2 jours devient un footing, et elle est reportée de 2 jours si possible.
//  4. Fatigue : fraîcheur très négative ou hausse brutale de charge (Gabbett 2016, avec les réserves
//     d'Impellizzeri 2020) → −20 % de volume sur 3 jours.
//  5. Régularité : moins de 70 % du volume prévu sur 14 jours → −10 % sur 7 jours, pour reprendre sans à-coup.
//  6. Surplus : plus couru que prévu les 4 derniers jours (au moins 2 km et 15 % de plus sur une séance, une répétition de
//     plus sur une séance de qualité, ou une sortie un jour de repos) → le surplus est retiré des footings des 4 jours
//     suivants (jamais sous 70 % ni sous 3 km), puis de la sortie longue (15 % au plus), pour garder la charge de la
//     semaine (pas de pic de charge aiguë : Gabbett 2016, avec les réserves d'Impellizzeri 2020). Seuils : règle de terrain.

export type Kind = 'Q' | 'E' | 'L' | 'R' | 'X';
/** Morceau de message : texte fixe, ou nom de séance (affiché en gras, traduit à part). */
export type Part = string | { b: string };
export interface Adjust { rule: Rule; reason: string; parts: Part[]; src: string[]; from?: { title: string; km: number; det: string } }
/** notes : consignes ajoutées par le bilan ou la météo, affichées (et traduites) à part du détail de la séance. */
export interface PlanDay { k: Kind; title: string; det: string; km: number; z: string; strength?: boolean; /** séance sur piste (répétitions en tours de 400 m) */ piste?: boolean; dbl?: number; adj?: Adjust[]; notes?: string[] }
export interface Paces { E: [number, number]; T: number; I: number; R: number; M?: number; HM?: number; K10?: number; K5?: number }
export interface PlanWeek { t: number; phase: string; days: PlanDay[]; pc: Paces; total?: number; [k: string]: unknown }
export interface Plan { W: PlanWeek[]; [k: string]: unknown }
export interface RunLite { date: number; km: number; mov: number; hrAvg?: number | null; mms?: Record<string, number> | null; rpe?: number | null }
export interface Readiness { hrv?: 'low' | 'ok' | 'high' | null; rhrDelta?: number | null; tsb?: number | null; acwr?: number | null }
export type Rule = 'manquée' | 'trop facile' | 'trop dure' | 'récupération' | 'fatigue' | 'régularité' | 'surplus' | 'bilan' | 'météo' | 'reprise' | 'douleur' | 'altitude' | 'voyage' | 'cycle';
export interface LogEntry { date: string; rule: Rule; reason: string; parts: Part[]; src: string[] }
/** cautious : vie chargée (sommeil court, stress, travail de nuit…) d'après le bilan : seuils de fatigue plus prudents. */
export interface Ctx { today: number; runs: RunLite[]; readiness: Readiness; done?: Set<string>; cautious?: boolean }

const DAY = 86400e3;
const HARD = (d: PlanDay) => d.k === 'Q' || d.k === 'L' || d.k === 'R';
const key = (t: number) => new Date(t).toISOString().slice(0, 10);
const fP = (s: number) => { const m = Math.floor(s / 60); let r = Math.round(s - m * 60); return r === 60 ? `${m + 1}:00` : `${m}:${String(r).padStart(2, '0')}`; };
const r1 = (x: number) => Math.round(x * 10) / 10;
const kmTxt = (x: number) => String(r1(x)).replace('.', ',');

/** Toutes les allures « m:ss/km » d'un texte multipliées par f (f < 1 : plus vite). */
export function scalePaces(det: string, f: number) {
  // les allures « m:ss/km », et les temps de piste « m:ss au tour » ou « m:ss la répétition » qui en découlent
  return det.replace(/(\d{1,2}):(\d{2})\/km/g, (_, m, s) => fP((+m * 60 + +s) * f) + '/km')
    .replace(/(\d{1,2}):(\d{2}) (au tour|la répétition)/g, (_, m, s, w) => `${fP((+m * 60 + +s) * f)} ${w}`);
}
/** Une répétition de moins sur le premier « n × … » du texte (2 au minimum). */
export function dropRep(det: string) { return det.replace(/(\d+) ×/, (_, n) => `${Math.max(2, +n - 1)} ×`); }
/** Type de séance de qualité, pour retrouver « la prochaine du même type ». */
export function qualityType(d: PlanDay) {
  const t = d.title.toLowerCase();
  if (/allure (800|1500|3000) m|lactique/.test(t)) return t.includes('lactique') ? 'A800' : 'A' + (t.match(/allure (\d+)/) || ['', ''])[1];
  if (/vitesse pure/.test(t)) return 'SP';
  return /seuil/.test(t) ? 'T' : /vo2/.test(t) ? 'I' : /vitesse/.test(t) ? 'R' : /semi/.test(t) ? 'HM' : /marathon/.test(t) ? 'M' : /10 km/.test(t) ? 'K10' : /5 km/.test(t) ? 'K5' : /côte/.test(t) ? 'cotes' : 'Q';
}
/** Durée d'une répétition (s) et allure cible (s/km) lues dans le texte de la séance. */
export function repSpec(d: PlanDay): { sec: number; pace: number } | null {
  const pace = (s: string) => { const m = s.match(/(\d{1,2}):(\d{2})\/km/); return m ? +m[1] * 60 + +m[2] : null; };
  let m = d.det.match(/(\d+) × (\d+) min à ([\d:]+\/km)/); if (m) return { sec: +m[2] * 60, pace: pace(m[3])! };
  m = d.det.match(/(\d+) × (\d+) m à ([\d:]+\/km)/); if (m) { const p = pace(m[3])!; return { sec: (+m[2] / 1000) * p, pace: p }; }
  m = d.det.match(/(\d+) × ([\d.,]+) km à ([\d:]+\/km)/); if (m) { const p = pace(m[3])!; return { sec: parseFloat(m[2].replace(',', '.')) * p, pace: p }; }
  return null;
}

function flat(plan: Plan) {
  const out: { w: PlanWeek; i: number; t: number; key: string; d: PlanDay }[] = [];
  for (const w of plan.W) w.days.forEach((d, i) => out.push({ w, i, t: w.t + i * DAY, key: key(w.t + i * DAY), d }));
  return out;
}
function doneOn(ctx: Ctx, t: number, d: PlanDay) {
  if (ctx.done && ctx.done.has(key(t))) return true;
  const runs = ctx.runs.filter((r) => key(r.date) === key(t));
  return runs.reduce((s, r) => s + r.km, 0) >= Math.max(1, d.km * 0.5);
}
const mark = (d: PlanDay, a: Adjust) => { (d.adj ||= []).push(a); };

export function adaptPlan(plan0: Plan, ctx: Ctx): { plan: Plan; log: LogEntry[] } {
  const plan: Plan = structuredClone(plan0);
  const log: LogEntry[] = [];
  const all = flat(plan);
  const today = Math.floor(ctx.today / DAY) * DAY;
  const ahead = all.filter((x) => x.t >= today && x.t < today + 14 * DAY);
  const text = (parts: Part[]) => parts.map((p) => (typeof p === 'string' ? p : p.b)).join(' ');
  const note = (x: { key: string; d: PlanDay }, rule: Rule, parts: Part[], src: string[], from?: PlanDay) => {
    const reason = text(parts);
    mark(x.d, { rule, reason, parts, src, from: from && { title: from.title, km: from.km, det: from.det } });
    log.push({ date: x.key, rule, reason, parts, src });
  };
  const dd = (t: number) => new Date(t).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  /** Jour libre (footing ou repos) entre a et b, à 48 h d'un autre effort dur. */
  const freeDay = (from: number, to: number) => ahead.find((x) => x.t >= from && x.t <= to && (x.d.k === 'E' || x.d.k === 'X')
    && !all.some((y) => HARD(y.d) && Math.abs(y.t - x.t) < 2 * DAY && y !== x));
  const weekEnd = (t: number) => { const w = plan.W.find((w) => t >= w.t && t < w.t + 7 * DAY); return w ? w.t + 6 * DAY : t; };
  const easy = (km: number): PlanDay => ({ k: 'E', title: 'Footing', det: `${kmTxt(km)} km facile, en aisance respiratoire`, km, z: 'Z1–Z2' });

  // 1. séances manquées (la plus récente de chaque sorte)
  const past = all.filter((x) => x.t < today && x.t >= today - 7 * DAY && (x.d.k === 'Q' || x.d.k === 'L') && !doneOn(ctx, x.t, x.d));
  for (const kind of ['Q', 'L'] as Kind[]) {
    const miss = past.filter((x) => x.d.k === kind).pop(); if (!miss) continue;
    const slot = freeDay(today, weekEnd(today));
    const head: Part[] = ['La séance', { b: miss.d.title }];
    if (slot) {
      const from = slot.d; slot.d = slot.w.days[slot.i] = { ...miss.d, adj: undefined };
      note(slot, 'manquée', [...head, `du ${dd(miss.t)} n’a pas été faite : déplacée ici, avec 48 h de marge avant et après les autres séances dures.`], ['pfitzinger2019'], from);
    } else { const parts: Part[] = [...head, `du ${dd(miss.t)} n’a pas été faite : pas de place cette semaine sans enchaîner deux efforts durs, elle est abandonnée.`, 'On ne rattrape pas en empilant.'];
      log.push({ date: miss.key, rule: 'manquée', reason: text(parts), parts, src: ['pfitzinger2019'] }); }
  }

  // 2. dernière séance de qualité réalisée : trop facile ou trop dure ?
  const lastQ = all.filter((x) => x.t < today && x.t >= today - 10 * DAY && x.d.k === 'Q').reverse()
    .map((x) => ({ x, spec: repSpec(x.d), run: ctx.runs.filter((r) => key(r.date) === x.key && r.mms).sort((a, b) => b.km - a.km)[0] }))
    .find((y) => y.spec && y.run);
  if (lastQ && lastQ.spec && lastQ.run && lastQ.run.mms) {
    const T = Object.keys(lastQ.run.mms).map(Number).filter((s) => s <= lastQ.spec!.sec * 1.05).sort((a, b) => b - a)[0];
    const v = T ? lastQ.run.mms[String(T)] : null;
    if (v) {
      const ratio = (1000 / v) / lastQ.spec.pace; // < 1 : plus vite que la cible
      const type = qualityType(lastQ.x.d); const next = ahead.find((x) => x.d.k === 'Q' && qualityType(x.d) === type);
      const rpeHigh = (lastQ.run.rpe ?? 0) >= 9;
      if (next && ratio <= 0.975 && !rpeHigh) {
        const from = { ...next.d }; next.d.det = scalePaces(next.d.det, 0.99);
        note(next, 'trop facile', ['Ta dernière séance', { b: lastQ.x.d.title }, `: ${fP(1000 / v)}/km tenus contre ${fP(lastQ.spec.pace)}/km prévus.`, 'Allures de cette séance 1 % plus rapides.'], ['daniels', 'buchheit2014'], from);
      } else if (next && (ratio >= 1.03 || rpeHigh)) {
        const from = { ...next.d }; next.d.det = dropRep(scalePaces(next.d.det, 1.015));
        note(next, 'trop dure', rpeHigh ? ['Ta dernière séance', { b: lastQ.x.d.title }, `a été notée très dure (effort ${lastQ.run.rpe}/10).`, 'Une répétition de moins et des allures 1,5 % plus lentes.']
          : ['Ta dernière séance', { b: lastQ.x.d.title }, `: ${fP(1000 / v)}/km tenus contre ${fP(lastQ.spec.pace)}/km prévus.`, 'Une répétition de moins et des allures 1,5 % plus lentes, pour réussir la séance plutôt que la subir.'], ['foster1998', 'buchheit2014'], from);
      }
    }
  }

  // 3. récupération : VFC basse ou FC de repos haute
  const R = ctx.readiness;
  const tired = R.hrv === 'low' || (R.rhrDelta != null && R.rhrDelta >= 5);
  if (tired) {
    const hard = ahead.find((x) => x.t <= today + 2 * DAY && x.d.k === 'Q');
    if (hard) {
      const why = R.hrv === 'low' ? 'VFC sous ta zone normale depuis 7 jours' : `FC de repos ${Math.round(R.rhrDelta!)} bpm au-dessus de ton habitude`;
      const orig = hard.d; const later = freeDay(hard.t + 2 * DAY, weekEnd(hard.t) + 3 * DAY);
      hard.d = hard.w.days[hard.i] = easy(Math.min(orig.km, 10));
      note(hard, 'récupération', [`${why} : ton corps récupère moins bien.`, 'La séance', { b: orig.title }, later ? 'est remplacée par un footing et reportée de quelques jours.' : 'est remplacée par un footing.', 'Placer les séances dures quand la VFC est normale donne d’aussi bons progrès qu’un plan fixe.'], ['plews2013', 'vesterinen2016'], orig);
      if (later) { const from = later.d; later.d = later.w.days[later.i] = { ...orig, adj: undefined }; note(later, 'récupération', ['La séance', { b: orig.title }, 'est reportée ici, après 2 jours plus calmes.', `${why}.`], ['vesterinen2016'], from); }
    }
  }

  // 4. fatigue accumulée
  const tsbMin = ctx.cautious ? -20 : -25, acwrMax = ctx.cautious ? 1.3 : 1.5;
  if ((R.tsb != null && R.tsb < tsbMin) || (R.acwr != null && R.acwr > acwrMax)) {
    const why = R.tsb != null && R.tsb < tsbMin ? `fraîcheur à ${Math.round(R.tsb)} (fatigue nettement au-dessus de ta forme)` : `charge des 7 derniers jours ${String(r1(R.acwr!)).replace('.', ',')} fois ta moyenne des 4 semaines`;
    for (const x of ahead.filter((x) => x.t < today + 3 * DAY && x.d.km > 0 && x.d.k !== 'R')) {
      const from = { ...x.d }; x.d.km = r1(x.d.km * 0.8);
      x.d.det = x.d.det.replace(/^([\d.,]+) km/, () => `${kmTxt(x.d.km)} km`);
      note(x, 'fatigue', [`Fatigue élevée : ${why}.`, ...(ctx.cautious ? ['Seuil plus prudent : ta vie hors course est chargée en ce moment (ton bilan).'] : []), 'Volume réduit de 20 % sur 3 jours.'], ['banister1991', 'gabbett2016', 'impellizzeri2020'], from);
    }
  }

  // 5. régularité des 14 derniers jours
  const span = all.filter((x) => x.t < today && x.t >= today - 14 * DAY);
  const planned = span.reduce((s, x) => s + x.d.km, 0);
  const since = span.length ? Math.min(...span.map((x) => x.t)) : today; // seulement les jours couverts par le plan
  const doneKm = ctx.runs.filter((r) => r.date < today && r.date >= since).reduce((s, r) => s + r.km, 0);
  if (planned >= 20 && doneKm < planned * 0.7) {
    const pct = Math.round((doneKm / planned) * 100);
    for (const x of ahead.filter((x) => x.t < today + 7 * DAY && (x.d.k === 'E' || x.d.k === 'L'))) {
      const from = { ...x.d }; x.d.km = r1(x.d.km * 0.9);
      x.d.det = x.d.det.replace(/^([\d.,]+) km/, () => `${kmTxt(x.d.km)} km`);
      note(x, 'régularité', [`${pct} % du volume prévu fait sur 14 jours : on reprend avec 10 % de moins cette semaine, plutôt que de sauter d’un coup au volume prévu.`], ['gabbett2016'], from);
    }
  }
  // 6. surplus des derniers jours
  const extras = surplus(all.filter((x) => x.t < today && x.t >= today - 4 * DAY).map((x) => ({ t: x.t, key: x.key, d: x.d })), ctx.runs);
  const S = r1(extras.reduce((s, e) => s + e.extra, 0));
  if (S >= 2) {
    const quoi = extras.map((e) => e.texte).join(' ');
    let reste = S; const cible = ahead.filter((x) => x.t < today + 4 * DAY);
    for (const k of ['E', 'L'] as Kind[]) for (const x of cible.filter((y) => y.d.k === k)) {
      if (reste < 0.5) break;
      const min = k === 'E' ? Math.max(3, x.d.km * 0.7) : x.d.km * 0.85; const cut = r1(Math.min(reste, x.d.km - min)); if (cut < 0.5) continue;
      const from = { ...x.d }; x.d.km = r1(x.d.km - cut); reste = r1(reste - cut);
      x.d.det = x.d.det.replace(/^([\d.,]+) km/, () => `${kmTxt(x.d.km)} km`);
      note(x, 'surplus', [...extras.map((e) => e.texte), `${kmTxt(S)} km de plus que prévu : ${k === 'L' ? 'sortie longue' : 'footing'} raccourci de ${kmTxt(cut)} km pour garder la charge de la semaine.`], ['gabbett2016', 'impellizzeri2020'], from);
    }
    if (reste >= S - 0.4) log.push({ date: key(today), rule: 'surplus', reason: `${quoi} Pas de footing à raccourcir dans les 4 prochains jours : garde-les vraiment faciles.`, parts: [...extras.map((e) => e.texte), 'Pas de footing à raccourcir dans les 4 prochains jours : garde-les vraiment faciles.'], src: ['gabbett2016'] });
  }
  for (const w of plan.W) w.total = w.days.reduce((s, d) => s + d.km + (d.dbl || 0), 0);
  return { plan, log };
}

/** Séances des jours passés où l'on a couru nettement plus que prévu (km en plus et phrase d'explication). */
export function surplus(jours: { t: number; key: string; d: PlanDay }[], runs: RunLite[]): { key: string; extra: number; texte: string }[] {
  const out: { key: string; extra: number; texte: string }[] = [];
  const dd = (t: number) => new Date(t).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', timeZone: 'UTC' });
  for (const x of jours) {
    const fait = runs.filter((r) => key(r.date) === x.key).reduce((s, r) => s + r.km, 0); const prevu = x.d.km || 0; const extra = r1(fait - prevu);
    if (prevu <= 0) { if (fait >= 3) out.push({ key: x.key, extra: r1(fait), texte: `${dd(x.t)} : ${kmTxt(fait)} km courus un jour de repos.` }); continue; }
    if (x.d.k === 'Q' && extra >= 0.8 && fait > prevu * 1.08) out.push({ key: x.key, extra, texte: `${dd(x.t)} : ${kmTxt(fait)} km au lieu de ${kmTxt(prevu)} (une répétition ou un retour au calme en plus).` });
    else if (extra >= 2 && fait > prevu * 1.15) out.push({ key: x.key, extra, texte: `${dd(x.t)} : ${kmTxt(fait)} km au lieu de ${kmTxt(prevu)}.` });
  }
  return out;
}

/** Indicateurs de récupération utiles au plan, à partir de l'analyse. */
export function readinessFrom(pmc: { t: number; tsb: number; load: number }[] | undefined, hrv: { hrv?: { state: 'low' | 'ok' | 'high' }; rhr?: { now: number; base: number } } | null): Readiness {
  const out: Readiness = {};
  if (hrv && hrv.hrv) out.hrv = hrv.hrv.state;
  if (hrv && hrv.rhr) out.rhrDelta = hrv.rhr.now - hrv.rhr.base;
  if (pmc && pmc.length >= 28) {
    const last = pmc[pmc.length - 1]; out.tsb = last.tsb;
    const a = pmc.slice(-7).reduce((s, d) => s + d.load, 0), c = pmc.slice(-28).reduce((s, d) => s + d.load, 0) / 4;
    out.acwr = c > 0 ? a / c : null;
  }
  return out;
}
