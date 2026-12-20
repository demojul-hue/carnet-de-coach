// Sources du niveau combiné (core/niveaucombine.ts), tirées des données reçues : sorties de la montre et de Strava (avec
// leurs fichiers seconde par seconde), chronos saisis, test d'effort, mesures calculées par la montre. Pour chaque type de
// source absent, une raison lisible : l'appli montre ce qui a été reçu ou non (demande de judo, 18 déc. 2026).
// Module pur, testé dans app/test/niveaucombine.test.ts. Seuils de fenêtre (42 jours, 365 jours) : règles de terrain de Tempo.
import { vdotOf, vdotAllure, LIB, ERREUR, type Source, type TypeSource } from './niveaucombine.ts';

const DAY = 864e5;
export const FENETRE = 42; // jours pour les mesures d'entraînement (meilleurs efforts, fractionné, cardio)
const COURSE_RE = /\bcourse\b(?! ?(à|a) pied)|race|semi|marathon|\b(5|10|15|20) ?km\b|parkrun|chrono|10k|5k|\bcross\b|trail\b.*\d/i;

export interface RunN {
  date: number; km: number; mov: number; name?: string; hrAvg?: number | null; elev?: number | null; asc?: number | null; race?: boolean; outlier?: boolean;
  mms?: Record<string, number> | null; best?: Record<string, number> | null; reps?: { reps: { d: number; t: number; v: number; hr?: number | null }[]; recs: number[] } | null;
  hrQ?: { ok: boolean; r: string[] } | null; blocs?: { v: number; hr: number }[] | null; capteur?: 'ceinture' | 'poignet' | null;
  hasStream?: boolean; fitV?: number; src?: string;
}
export interface Entree {
  now: number; runs: RunN[]; hrMax?: number | null; hrRest?: number | null;
  refs?: { m: number; s: number; t: number }[];
  test?: { date: number | null; paceVt2?: number | null; vma?: number | null } | null;
  montre?: { vo2max?: { v: number; date: number; marque: string } | null; seuil?: { allure: number; fc?: number | null; date: number; marque: string } | null } | null;
}
export interface Absente { type: TypeSource; label: string; raison: string }
export interface DiagCardio { sorties: number; propres: number; sansFichier: number; ecartees: Record<string, number>; ceinture: number; poignet: number }
export interface SourcesNiveau { sources: Source[]; absentes: Absente[]; cardio: DiagCardio }

const med = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mmss = (s: number) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const hms = (s: number) => { s = Math.round(s); const h = Math.floor(s / 3600); return h ? `${h}:${mmss(s % 3600).padStart(5, '0')}` : mmss(s); };
const km = (m: number) => m >= 42000 && m <= 42300 ? 'marathon' : m >= 21000 && m <= 21200 ? 'semi' : m < 1000 ? `${Math.round(m)} m` : `${String(Math.round(m / 100) / 10).replace('.', ',')} km`;
const jour = (t: number) => { const d = new Date(t); return `${d.getUTCDate()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; };
const vo2 = (v: number) => -4.6 + 0.182258 * v + 0.000104 * v * v;

export const estCourse = (r: RunN, hrMax?: number | null) => !!r.race || COURSE_RE.test(r.name || '')
  || (!!hrMax && !!r.hrAvg && r.hrAvg >= 0.86 * hrMax && (!r.hrQ || r.hrQ.ok));

/** Vitesse critique et D' par régression distance = CS × durée + D' sur les meilleures vitesses de 3 à 20 min. */
/** Coût net d'un mètre de D+ sur une boucle, en secondes (Daniels, voir sourcesNiveau). */
export const D_PLUS_S = (13.5 - 8) / 16.09;

export function vitesseCritique(runs: RunN[], now: number): { cs: number; dp: number; n: number; date: number } | null {
  const best: Record<number, { v: number; t: number }> = {};
  for (const r of runs) {
    if (r.outlier || !r.mms || r.date < now - FENETRE * DAY || r.date > now + DAY) continue;
    for (const T of [180, 300, 600, 1200]) { const v = +(r.mms as any)[T]; if (v > 0 && (!best[T] || v > best[T].v)) best[T] = { v, t: r.date }; }
  }
  const pts = Object.entries(best).map(([T, b]) => ({ T: +T, d: b.v * +T, t: b.t }));
  if (pts.length < 3) return null;
  const mx = pts.reduce((a, p) => a + p.T, 0) / pts.length, my = pts.reduce((a, p) => a + p.d, 0) / pts.length;
  const sxx = pts.reduce((a, p) => a + (p.T - mx) ** 2, 0), sxy = pts.reduce((a, p) => a + (p.T - mx) * (p.d - my), 0);
  const cs = sxy / sxx, dp = my - cs * mx;
  if (!(cs > 2.5 && cs < 7 && dp > 50 && dp < 600)) return null;
  return { cs, dp, n: pts.length, date: Math.max(...pts.map((p) => p.t)) };
}

/** Estimation de Swain sur les blocs réguliers d'une sortie : VO2max ≈ 3,5 + (VO2(allure) − 3,5) ÷ %FCR (médiane des blocs). */
export function swainSortie(blocs: { v: number; hr: number }[], hrMax: number, hrRest: number): number | null {
  const est = blocs.map((b) => { const f = (b.hr - hrRest) / (hrMax - hrRest); if (f < 0.55 || f > 0.92) return null; const x = 3.5 + (vo2(b.v * 60) - 3.5) / f; return x > 20 && x < 90 ? x : null; }).filter((x): x is number => x != null);
  return est.length >= 2 ? med(est) : null;
}

/** Cardio filtré à une date : médiane des estimations de Swain des sorties propres des 6 semaines d'avant (au moins 4). */
export function cardioA(runs: RunN[], t: number, hrMax?: number | null, hrRest?: number | null): number | null {
  if (!hrMax || !hrRest || hrMax - hrRest < 40) return null;
  const est = runs.filter((r) => r.date <= t && r.date >= t - FENETRE * DAY && r.capteur === 'ceinture' && r.hrQ && r.hrQ.ok && r.blocs && r.blocs.length)
    .map((r) => swainSortie(r.blocs!, hrMax, hrRest)).filter((x): x is number => x != null);
  if (est.length < 4) return null;
  const m = med(est), mad = Math.max(1, med(est.map((x) => Math.abs(x - m)))), g = est.filter((x) => Math.abs(x - m) <= 2.5 * mad);
  return g.length >= 4 ? med(g) : null;
}

export function sourcesNiveau(E: Entree): SourcesNiveau {
  const { now } = E, runs = (E.runs || []).filter((r) => r && r.date <= now + DAY && r.km > 0 && r.mov > 0);
  const sources: Source[] = [], absentes: Absente[] = [];
  const recentes = runs.filter((r) => r.date >= now - FENETRE * DAY);
  const absent = (type: TypeSource, raison: string) => absentes.push({ type, label: LIB[type], raison });

  // 1. courses : les 3 plus récentes de l'année, 3 km au moins, plates
  // une course devinée (nom ou cardio, pas marquée course) doit aussi être rapide pour toi : parmi tes 10 % de sorties les plus
  // rapides des 4 mois autour, et 3 points au-dessus de ta sortie médiane (au moins 5 sorties de 3 km et plus). Sinon c'est sans doute un footing nommé « Course » ou un
  // tempo, pas un effort maximal (audit du 19 déc. 2026, C8 ; règle de terrain).
  const vd = (r: RunN) => vdotOf(r.km * 1000, r.mov);
  // dénivelé positif : lu dans le fichier de la sortie (asc), sinon celui du service (elev). Avant le 19 déc. 2026, seul elev
  // était lu, et il vaut 0 pour les sorties COROS : le filtre des parcours vallonnés ne marchait pas (backtest sur données réelles).
  const dplus = (r: RunN) => (r.asc || r.elev || 0) / r.km;
  const dpConnu = (r: RunN) => r.asc != null || (r.elev || 0) > 0;
  // une séance de répétitions (au moins 3, avec récupérations) n'est jamais une course devinée : sa moyenne mélange efforts
  // et récupérations (séances de piste prises pour des courses de 8 km à 4:27/km, backtest sur données réelles)
  // temps ramené au plat : Daniels (Daniels' Running Formula) : 1 % de pente coûte 12 à 15 s par mile en montée et en rend
  // environ 8 en descente ; sur une boucle (autant de descente que de montée), 13,5 − 8 s pour 16,1 m de montée = 0,34 s
  // par mètre de D+. Une estimation pour des pentes douces : au-delà de 20 m/km, la course reste écartée.
  const platS = (r: RunN) => Math.max(r.mov * 0.9, r.mov - D_PLUS_S * (r.asc || r.elev || 0));
  const vdPlat = (r: RunN) => vdotOf(r.km * 1000, platS(r));
  const repetitions = (r: RunN) => !!(r.reps && r.reps.reps && r.reps.reps.length >= 3 && r.reps.recs && r.reps.recs.length);
  const rapide = (r: RunN) => { const v = runs.filter((x) => x !== r && !x.outlier && x.km >= 3 && Math.abs(x.date - r.date) <= 60 * DAY).map(vd).sort((a, b) => a - b);
    return v.length < 5 || vd(r) >= Math.max(v[Math.floor(v.length * 0.9)], v[v.length >> 1] + 3); };
  // qualité de la donnée avant tout calcul : une course dont le dénivelé n'a pas été reçu (COROS ne l'envoie pas toujours sans
  // le fichier .fit) ne compte pas, car on ne peut ni la ramener au plat ni savoir si elle était vallonnée ; elle est montrée
  // écartée (judo, 20 déc. 2026 : 23 km à 400 m de D+ non reçu, 6 points sous ses courses)
  const candidates = runs.filter((r) => !r.outlier && r.date >= now - 365 * DAY && r.km >= 3 && dplus(r) <= 20 && estCourse(r, E.hrMax) && (r.race || (!repetitions(r) && rapide(r))))
    .sort((a, b) => b.date - a.date);
  // une course seulement devinée au cardio (ni marquée course, ni nom de course) à 3 points ou plus sous ta meilleure course
  // de l'année est sans doute un cross, un trail ou une sortie rapide qui n'était pas une course : écartée (règle de Tempo ;
  // judo : 8,2 km en 31:06 en janvier, 9 points sous son semi)
  const devinee = (r: RunN) => !r.race && !COURSE_RE.test(r.name || '');
  const douteuse = (r: RunN, liste: RunN[]) => devinee(r) && vdPlat(r) <= Math.max(...liste.map(vdPlat)) - 3;
  const connues = candidates.filter(dpConnu);
  const courses = connues.filter((r) => !douteuse(r, connues)).slice(0, 3);
  const sansDp = candidates.filter((r) => !dpConnu(r)).slice(0, 3);
  const douteuses = connues.filter((r) => douteuse(r, connues)).slice(0, 3);
  // erreur de mesure selon la façon dont la course est reconnue : marquée course sur la montre ou Strava (2 %), nom de course
  // (2,5 %), seulement un cardio à fond (3,5 % : un tempo ou une sortie rapide peut passer pour une course ; règle de terrain)
  const pousser = (r: RunN, ecartee?: string) => { const parNom = COURSE_RE.test(r.name || '');
    const dp = Math.round(r.asc || r.elev || 0);
    sources.push({ type: 'course', label: LIB.course, date: r.date, brut: vdPlat(r), m: r.km * 1000, groupe: 'sortie:' + r.date,
      s: r.race ? 0.02 : parNom ? 0.025 : 0.035, ecartee,
      detail: `${r.name ? r.name + ' · ' : ''}${km(r.km * 1000)} en ${hms(r.mov)} le ${jour(r.date)}${r.race ? ' (marquée course)' : parNom ? '' : ' (reconnue au cardio)'}${dp >= 10 ? ` · D+ ${dp} m, ramené au plat (${hms(platS(r))})` : ''}` }); };
  courses.forEach((r) => pousser(r));
  sansDp.forEach((r) => pousser(r, 'dénivelé non reçu de la montre : impossible de savoir si elle était vallonnée'));
  douteuses.forEach((r) => pousser(r, 'reconnue au cardio seulement, et 3 points ou plus sous ta meilleure course de l’année : cross, trail ou sortie qui n’était pas une course ?'));
  if (!courses.length) absent('course', 'aucune course de 3 km ou plus dans les 12 derniers mois (nom de course, type « course », ou cardio à fond)');

  // 2. chronos saisis (onboarding), sauf s'ils doublent une course déjà retenue ci-dessus
  // (un chrono repris de la montre ou de Strava au premier lancement est déjà dans les sorties : même temps à 1 % près ;
  // si cette sortie n'est pas retenue, trop ancienne par exemple, le chrono saisi compte)
  const mesure = (p: { m: number; s: number; t: number }) => courses.some((r) => Math.abs(r.date - p.t) < 60 * DAY
    && ((r.best && +(r.best as any)[p.m] > 0 && Math.abs(+(r.best as any)[p.m] - p.s) <= p.s * 0.01) || (Math.abs(r.km * 1000 - p.m) < p.m * 0.03 && Math.abs(r.mov - p.s) <= p.s * 0.01)));
  const refs = (E.refs || []).filter((p) => p.m > 0 && p.s > 0 && now - p.t < 3 * 365 * DAY && !mesure(p));
  refs.forEach((p) => sources.push({ type: 'saisi', label: LIB.saisi, date: p.t, brut: vdotOf(p.m, p.s), m: p.m, detail: `${km(p.m)} en ${hms(p.s)} (${jour(p.t).slice(3)})` }));
  if (!refs.length) absent('saisi', 'aucun chrono saisi au premier lancement');

  // 3. test d'effort saisi (Progrès › Allures)
  const T = E.test;
  if (T && T.date && (T.vma || T.paceVt2)) {
    if (T.vma && T.vma > 8 && T.vma < 28) sources.push({ type: 'test', label: LIB.test, date: T.date, brut: vdotAllure(3600 / T.vma, 'I'), k: 'I', groupe: 'test:' + T.date, detail: `VMA ${String(T.vma).replace('.', ',')} km/h` });
    if (T.paceVt2 && T.paceVt2 > 120) sources.push({ type: 'test', label: LIB.test, date: T.date, brut: vdotAllure(T.paceVt2, 'T'), k: 'T', groupe: 'test:' + T.date, detail: `allure au 2e seuil ${mmss(T.paceVt2)}/km` });
  } else absent('test', 'aucun test d’effort saisi (Progrès › Allures)');

  // 4. vitesse critique (meilleurs efforts de 3 à 20 min des 6 dernières semaines)
  const CS = vitesseCritique(runs, now);
  if (CS) sources.push({ type: 'cs', label: LIB.cs, date: CS.date, brut: vdotOf(5000, (5000 - CS.dp) / CS.cs), groupe: 'sortie:' + CS.date,
    detail: `vitesse critique ${mmss(1000 / CS.cs)}/km, réserve ${Math.round(CS.dp)} m (${CS.n} durées, ${FENETRE / 7} dernières semaines)` });
  else absent('cs', recentes.some((r) => r.mms) ? `pas assez d’efforts soutenus de 3 à 20 min en ${FENETRE / 7} semaines, ou efforts incohérents` : `aucun fichier détaillé de sortie sur les ${FENETRE / 7} dernières semaines`);

  // 5. séances de fractionné : les 3 plus récentes des 6 dernières semaines, chacune une source (plus de plancher ni de
  // « meilleure séance », qui choisissait toujours la plus flatteuse). Erreur de 5 % pour 15 min rapides ou plus et des
  // répétitions régulières (écart de vitesse ≤ 3 %), sinon 6,5 % (règle de terrain, réglée par le backtest).
  const frs: Source[] = [];
  for (const r of [...recentes].sort((a, b) => b.date - a.date)) {
    if (frs.length >= 3) break;
    if (!r.reps || !r.reps.reps || r.reps.reps.length < 3 || dplus(r) > 12) continue;
    const R = r.reps.reps, dur = med(R.map((x) => x.t)), rec = r.reps.recs && r.reps.recs.length ? med(r.reps.recs) : Infinity;
    const k: 'I' | 'T' | null = dur >= 120 && dur <= 360 && R.length >= 4 && rec <= dur ? 'I' : dur > 360 && dur <= 1200 && R.length >= 2 && rec <= dur * 0.5 ? 'T' : null;
    if (!k) continue;
    const v = med(R.map((x) => x.v)); if (!(v > 2)) continue;
    // des répétitions plus lentes que ta sortie médiane ne sont pas du fractionné (tours automatiques d'un footing découpé,
    // 8 × 921 m à 5:37/km : backtest sur données réelles)
    const vm = runs.filter((x) => x !== r && x.km >= 3 && Math.abs(x.date - r.date) <= 60 * DAY).map((x) => x.km * 1000 / x.mov);
    if (vm.length >= 5 && v <= med(vm)) continue;
    // cardio des répétitions : Daniels place le seuil à 88–92 % de la FC max et la VMA à 98–100 %. Des répétitions sous 85 %
    // (seuil moins une marge de mesure) ne sont pas une séance de qualité courue à l'allure visée : tours automatiques d'un
    // footing avec arrêts aux carrefours (7 × 1,8 km à 5:06/km, « récup. » 0:26 : backtest sur données réelles)
    const hrs = R.map((x) => x.hr || 0).filter((h) => h > 0);
    if (E.hrMax && hrs.length >= R.length / 2 && med(hrs) < 0.85 * E.hrMax) continue;
    const vs = R.map((x) => x.v), mv = vs.reduce((a, b) => a + b, 0) / vs.length, cv = Math.sqrt(vs.reduce((a, b) => a + (b - mv) ** 2, 0) / vs.length) / mv;
    const rapide = R.reduce((a, x) => a + x.t, 0), bon = rapide >= 900 && cv <= 0.03;
    frs.push({ type: 'fractionne', label: LIB.fractionne, date: r.date, brut: vdotAllure(1000 / v, k), k, groupe: 'sortie:' + r.date, s: bon ? 0.05 : 0.065,
      detail: `${R.length} × ${km(med(R.map((x) => x.d)))} le ${jour(r.date)} à ${mmss(1000 / v)}/km, récup. ${isFinite(rec) ? mmss(rec) : '—'} (allure ${k === 'I' ? 'VMA' : 'seuil'} de Daniels${bon ? '' : ' ; séance courte ou irrégulière, elle compte moins'})` });
  }
  if (frs.length) sources.push(...frs); else absent('fractionne', `aucune séance de répétitions de 2 à 20 min avec récupérations courtes en ${FENETRE / 7} semaines`);

  // 6 et 7. mesures calculées par la montre
  const M = E.montre || {};
  if (M.seuil && M.seuil.allure > 120) sources.push({ type: 'seuilMontre', label: LIB.seuilMontre, date: M.seuil.date, brut: vdotAllure(M.seuil.allure, 'T'),
    detail: `${M.seuil.marque} · allure seuil ${mmss(M.seuil.allure)}/km${M.seuil.fc ? `, FC seuil ${Math.round(M.seuil.fc)}` : ''}` });
  else absent('seuilMontre', 'non fourni par ta montre (COROS seulement ; Garmin ne le donne pas dans son API personnelle)');
  if (M.vo2max && M.vo2max.v > 20) sources.push({ type: 'vo2Montre', label: LIB.vo2Montre, date: M.vo2max.date, brut: M.vo2max.v, detail: `${M.vo2max.marque} · VO2max ${String(Math.round(M.vo2max.v * 10) / 10).replace('.', ',')}` });
  else absent('vo2Montre', 'non reçue de la montre');

  // 8. cardio filtré : sorties propres des 6 dernières semaines, au moins 4, valeurs aberrantes écartées (2,5 × écart médian)
  const diag: DiagCardio = { sorties: recentes.length, propres: 0, sansFichier: 0, ecartees: {}, ceinture: 0, poignet: 0 };
  const est: { x: number; t: number }[] = [];
  for (const r of recentes) {
    if (r.capteur === 'ceinture') diag.ceinture++; else if (r.capteur === 'poignet') diag.poignet++;
    if (!r.hrQ) { diag.sansFichier++; continue; }
    if (!r.hrQ.ok) { r.hrQ.r.forEach((k) => { diag.ecartees[k] = (diag.ecartees[k] || 0) + 1; }); continue; }
    // seulement le cardio d'une ceinture (capteur externe ou intervalles RR dans le fichier) : choix de judo, 20 déc. 2026
    if (r.capteur !== 'ceinture') { diag.ecartees.ceinture = (diag.ecartees.ceinture || 0) + 1; continue; }
    if (!E.hrMax || !E.hrRest || E.hrMax - E.hrRest < 40) continue;
    const x = r.blocs && r.blocs.length ? swainSortie(r.blocs, E.hrMax, E.hrRest) : null;
    if (x == null) { diag.ecartees.blocs = (diag.ecartees.blocs || 0) + 1; continue; }
    est.push({ x, t: r.date });
  }
  let garde = est;
  if (est.length >= 4) { const m = med(est.map((e) => e.x)), mad = Math.max(1, med(est.map((e) => Math.abs(e.x - m)))); garde = est.filter((e) => Math.abs(e.x - m) <= 2.5 * mad); diag.ecartees.profil = est.length - garde.length; }
  diag.propres = garde.length;
  if (!diag.ecartees.profil) delete diag.ecartees.profil;
  if (!E.hrMax || !E.hrRest || E.hrMax - E.hrRest < 40) absent('cardio', 'FC max ou FC de repos inconnue');
  else if (garde.length >= 4) sources.push({ type: 'cardio', label: LIB.cardio, date: Math.max(...garde.map((e) => e.t)), brut: med(garde.map((e) => e.x)),
    detail: `${garde.length} sorties propres sur ${FENETRE / 7} semaines, blocs réguliers de 5 min (FC max ${E.hrMax}, repos ${E.hrRest})` });
  else if (!diag.ceinture) absent('cardio', `aucune sortie mesurée avec une ceinture cardio en ${FENETRE / 7} semaines (le cardio au poignet ne compte pas)`);
  else absent('cardio', `${garde.length} sortie${garde.length > 1 ? 's' : ''} à la ceinture cardio, propre${garde.length > 1 ? 's' : ''}, en ${FENETRE / 7} semaines : il en faut 4`);
  // 9. calage sur tes courses : la vitesse critique et le cardio mesurent ce que tu as couru à l'entraînement, souvent sous ce
  // que tu cours en course (données de judo : 6 à 14 points sous ses courses). Chaque course des 2 dernières années est
  // comparée à la valeur que la source donnait juste avant ; l'écart médian corrige la source, et l'écart-type des écarts
  // devient son erreur de mesure (au moins 2 courses). Sans courses passées : rien n'est corrigé.
  const passees = runs.filter((r) => !r.outlier && r.date < now - 2 * DAY && r.date >= now - 730 * DAY && r.km >= 3 && dplus(r) <= 20
    && dpConnu(r) && estCourse(r, E.hrMax) && (r.race || (!repetitions(r) && rapide(r))))
    .filter((r, _i, l) => !douteuse(r, l));
  const caler = (type: TypeSource, valeur: (t: number) => number | null) => {
    const src = sources.find((x) => x.type === type); if (!src || !passees.length) return;
    const d = passees.map((c) => { const v = valeur(c.date - 2 * DAY); return v ? vdPlat(c) - v : null; }).filter((x): x is number => x != null);
    if (d.length < 2) {
      // cardio jamais confronté à tes courses (il faut le détail seconde par seconde avant 2 courses) : il ne compte pas
      // tant que des courses donnent ton niveau (judo, 20 déc. 2026 : cardio brut à 11 points sous ses courses)
      if (type === 'cardio' && sources.some((x) => !x.ecartee && (x.type === 'course' || x.type === 'saisi'))) {
        sources.splice(sources.indexOf(src), 1);
        absent('cardio', 'pas encore calé sur tes courses : il ne compte qu’après 2 courses avec le cardio détaillé');
      }
      return;
    }
    const m = med(d), moy = d.reduce((a, b) => a + b, 0) / d.length, sd = Math.sqrt(d.reduce((a, b) => a + (b - moy) ** 2, 0) / (d.length - 1));
    src.brut += m; src.s = Math.max(ERREUR[type].s, sd / src.brut);
    src.detail += ` · calée sur ${d.length} courses : ${m >= 0 ? '+' : '−'}${String(Math.round(Math.abs(m) * 10) / 10).replace('.', ',')} point${Math.abs(m) >= 2 ? 's' : ''}`;
  };
  caler('cs', (t) => { const C = vitesseCritique(runs, t); return C ? vdotOf(5000, (5000 - C.dp) / C.cs) : null; });
  caler('cardio', (t) => cardioA(runs, t, E.hrMax, E.hrRest));
  return { sources, absentes, cardio: diag };
}
