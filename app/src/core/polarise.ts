// Répartition polarisée de l'entraînement : temps passé sous le premier seuil ventilatoire (SV1), entre SV1 et SV2, et
// au-dessus de SV2 (modèle à 3 zones de Seiler 2010). Module pur, testé dans app/test/polarise.test.ts.
//
// Seuils, du plus sûr au moins sûr :
//  - FC et allures à SV1 et SV2 saisies avec un test d'effort (Progrès › Allures, clé tempo-test) ;
//  - sinon, au cardio : 82 % et 87 % de la FC max, repères moyens du modèle à 3 zones (Seiler 2010) : une estimation ;
//  - sinon, à l'allure : SV2 = allure seuil de Daniels (T), SV1 = allure marathon ralentie de 5 % (règle de terrain de
//    Tempo : chez le coureur entraîné, le premier seuil tombe un peu sous l'allure marathon).
// Mesure, sortie par sortie : le cardio seulement s'il vient d'une ceinture (choix de judo, 20 déc. 2026) et que la
// sortie a son histogramme de FC (fichier de la montre) ; sinon l'allure des tours, ou à défaut des kilomètres.
// Au kilomètre, une répétition courte se mélange à sa récupération : la part au-dessus de SV2 est alors sous-estimée,
// ce qui est dit à l'écran.
// Repère : environ 75 à 80 % du temps sous SV1 chez les athlètes d'endurance (Seiler 2010) ; l'entraînement polarisé
// (beaucoup de facile, un peu de très dur, peu entre les deux) a donné les meilleurs progrès dans Stöggl et Sperlich 2014.

export interface Seuils { hr: [number, number] | null; pace: [number, number] | null; sourceHr: 'test' | 'estime' | null; sourcePace: 'test' | 'estime' | null }
export interface Repartition { s1: number; s2: number; s3: number; methode: 'cardio' | 'allure' }
export interface RunP { hist?: ArrayLike<number> | Record<string, number> | null; capteur?: 'ceinture' | 'poignet' | null; hrQ?: { ok: boolean } | null; laps?: { t: number; d: number }[] | null; splits?: number[] | null; km: number; mov: number; date?: number }

export const SRC = ['seiler2010', 'stoggl2014', 'daniels'];

/** Seuils SV1 et SV2 : test d'effort d'abord, sinon estimés (FC max, allures de Daniels). */
export function seuils(o: { test?: { vt1?: number | null; vt2?: number | null; paceVt1?: number | null; paceVt2?: number | null } | null; hrMax?: number | null; paces?: { M?: number; T: number } | null }): Seuils {
  const t = o.test || null;
  let hr: [number, number] | null = null, sourceHr: Seuils['sourceHr'] = null;
  if (t?.vt1 && t?.vt2 && t.vt2 > t.vt1) { hr = [t.vt1, t.vt2]; sourceHr = 'test'; }
  else if (o.hrMax && o.hrMax > 120) { hr = [Math.round(o.hrMax * 0.82), Math.round(o.hrMax * 0.87)]; sourceHr = 'estime'; }
  let pace: [number, number] | null = null, sourcePace: Seuils['sourcePace'] = null;
  if (t?.paceVt1 && t?.paceVt2 && t.paceVt1 > t.paceVt2) { pace = [t.paceVt1, t.paceVt2]; sourcePace = 'test'; }
  else if (o.paces?.T) { const M = o.paces.M ?? o.paces.T * 1.045; pace = [M * 1.05, o.paces.T]; sourcePace = 'estime'; }
  return { hr, pace, sourceHr, sourcePace };
}

const cardioFiable = (r: RunP) => r.capteur === 'ceinture' && (!r.hrQ || r.hrQ.ok);

/** Répartition d'une sortie, ou null si ni cardio fiable ni allures par tour ou par km. */
export function repartition(r: RunP, s: Seuils): Repartition | null {
  if (s.hr && r.hist && cardioFiable(r)) {
    const h = r.hist as any; let a = 0, b = 0, c = 0;
    for (let bpm = 35; bpm < 231; bpm++) { const x = +(h[bpm] || 0); if (!x) continue; if (bpm < s.hr[0]) a += x; else if (bpm < s.hr[1]) b += x; else c += x; }
    if (a + b + c >= 300) return { s1: a, s2: b, s3: c, methode: 'cardio' };
  }
  if (!s.pace) return null;
  const segs = (r.laps && r.laps.filter((l) => l.t > 5 && l.d > 10).length >= 2 ? r.laps.filter((l) => l.t > 5 && l.d > 10) : (r.splits || []).filter((x) => x > 120 && x < 900).map((t) => ({ t, d: 1000 })));
  if (!segs.length) {
    if (!(r.km > 0 && r.mov > 0)) return null;
    segs.push({ t: r.mov, d: r.km * 1000 });
  }
  let a = 0, b = 0, c = 0;
  for (const g of segs) { const p = g.t / (g.d / 1000); if (p > s.pace[0]) a += g.t; else if (p > s.pace[1]) b += g.t; else c += g.t; }
  // temps de la sortie hors segments (dernier kilomètre entamé) : à l'allure moyenne de la sortie
  const vu = a + b + c, reste = r.mov - vu;
  if (reste > 30 && r.km > 0) { const p = r.mov / r.km; if (p > s.pace[0]) a += reste; else if (p > s.pace[1]) b += reste; else c += reste; }
  return a + b + c > 0 ? { s1: a, s2: b, s3: c, methode: 'allure' } : null;
}

/** Somme de plusieurs répartitions, en parts (0–1) et en secondes. */
export function total(xs: (Repartition | null)[]): { s1: number; s2: number; s3: number; p1: number; p2: number; p3: number; n: number; cardio: number } | null {
  let s1 = 0, s2 = 0, s3 = 0, n = 0, cardio = 0;
  for (const x of xs) { if (!x) continue; s1 += x.s1; s2 += x.s2; s3 += x.s3; n++; if (x.methode === 'cardio') cardio++; }
  const t = s1 + s2 + s3; if (!t) return null;
  return { s1, s2, s3, p1: s1 / t, p2: s2 / t, p3: s3 / t, n, cardio };
}

/** Une phrase sur la répartition (repères de Seiler 2010 ; seuils de lecture = règles de terrain). */
export function lecture(t: { p1: number; p2: number; p3: number }): { ok: boolean; txt: string } {
  if (t.p1 >= 0.75 && t.p2 <= 0.15) return { ok: true, txt: 'Répartition polarisée : beaucoup de facile, le travail dur bien ciblé.' };
  if (t.p2 > 0.2) return { ok: false, txt: 'Trop de temps entre les deux seuils : ralentis les footings pour garder de l’énergie pour les séances dures.' };
  if (t.p1 < 0.7) return { ok: false, txt: 'Moins de 70 % du temps sous le premier seuil : ajoute du volume facile ou ralentis les footings.' };
  return { ok: true, txt: 'Répartition proche des repères : environ 80 % du temps sous le premier seuil.' };
}
