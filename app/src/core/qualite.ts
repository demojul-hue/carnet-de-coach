// Qualité d'une séance, jugée sur la séance elle-même (pas sur le respect du plan) : quel travail elle a produit, si le
// stimulus était bon, et comment mieux la faire. Module pur, testé dans app/test/qualite.test.ts.
//
// Type de séance déduit des données : fractionné (vitesse sur 3 à 5 min nettement au-dessus de la moyenne et temps en
// zones hautes), tempo / seuil (allure proche du seuil, ou plus de la moitié du temps en zones 3–4 à moins de 12 % du
// seuil), sortie longue (75 min et plus), course ou effort maximal (performance au niveau de ton VDOT), sinon footing.
// Repères :
//  - Endurance : au moins 80 % du temps en zones 1–2 ; trop de « zone grise » (zone 3) fatigue sans le bénéfice du
//    travail facile ni celui du travail dur (Seiler 2010, Stöggl 2014).
//  - Sortie longue : découplage cardio/allure sous 5 % = endurance solide (Friel ; durabilité, Maunder 2021) ; au-delà de
//    90 min, 30 à 60 g de glucides par heure (Jeukendrup 2014) ; allure régulière ou finish plus rapide (Abbiss 2008).
//  - Fractionné : temps passé près de la VO2max (zones 4–5) ; 10 min et plus = bon stimulus (Billat 1996, Buchheit 2013
//    pour la récupération cardiaque) ; plus vite que l'allure R (vitesse) = plus de la vitesse que du VO2max (Daniels).
//  - Seuil : allure régulière, 20 min et plus en zones 3–4 (Daniels).
//  - Course : écart entre 2e et 1re moitié ; un départ trop rapide coûte (Abbiss 2008).
// Les seuils en pourcentage sont des règles de terrain, dites comme telles dans l'interface.

export type Type = 'footing' | 'longue' | 'fractionne' | 'seuil' | 'course';
export type Verdict = 'productive' | 'correcte' | 'peu productive';
export interface RunQ { km: number; mov: number; hrAvg?: number | null; z?: number[] | null; splits?: number[] | null; dec?: number | null; steady?: boolean | null; cadFade?: number | null; hrr?: number[] | null; mms?: Record<string, number> | null; elev?: number | null; vd?: number | null; ef?: number | null; rpe?: number | null; wx?: { heat?: number; t?: number } | null }
export interface CtxQ { paces: { E: [number, number]; T: number; I: number; R: number }; vdot?: number | null; hrMax?: number | null; zoneBpm?: number[] | null; efNow?: number | null }
export interface Qualite { type: Type; nom: string; verdict: Verdict; plus: string[]; moins: string[]; conseil: string; src: string[]; limite?: string }

const fP = (s: number) => { const m = Math.floor(s / 60); const r = Math.round(s - m * 60); return r === 60 ? `${m + 1}:00` : `${m}:${String(r).padStart(2, '0')}`; };
const pc = (x: number) => `${Math.round(x * 100)} %`;
const mn = (s: number) => `${Math.round(s / 60)} min`;
export const NOM: Record<Type, string> = { footing: 'Footing', longue: 'Sortie longue', fractionne: 'Fractionné', seuil: 'Tempo / seuil', course: 'Course ou effort maximal' };

/** Type de séance d'après les données. */
export function typeDe(r: RunQ, c: CtxQ): Type {
  const v = r.km > 0 && r.mov > 0 ? (r.km * 1000) / r.mov : 0; const pace = v ? 1000 / v : 0;
  const z = r.z && r.z.reduce((a, b) => a + b, 0) > 0 ? r.z : null; const tot = z ? z.reduce((a, b) => a + b, 0) : 0;
  const haut = z ? (z[3] + z[4]) / tot : 0, mil = z ? (z[2] + z[3]) / tot : 0;
  const v3 = r.mms?.['180'] ?? r.mms?.['300'];
  if (c.vdot && r.vd && r.vd >= c.vdot - 1.5 && r.mov >= 600) return 'course';
  if (v3 && v && v3 > v * 1.15 && (haut > 0.08 || !z) && 1000 / v3 < c.paces.T) return 'fractionne';
  if (pace && ((pace <= c.paces.T * 1.06 && r.mov >= 900) || (mil > 0.5 && pace <= c.paces.T * 1.12))) return 'seuil';
  if (r.mov >= 75 * 60) return 'longue';
  return 'footing';
}

export function qualite(r: RunQ, c: CtxQ): Qualite {
  const type = typeDe(r, c); const plus: string[] = [], moins: string[] = []; const src: string[] = [];
  const pace = r.km > 0 ? r.mov / r.km : 0;
  const z = r.z && r.z.reduce((a, b) => a + b, 0) > 0 ? r.z : null; const tot = z ? z.reduce((a, b) => a + b, 0) : 0;
  const share = (i: number[]) => (z ? i.reduce((s, k) => s + z[k], 0) / tot : 0);
  let conseil = ''; let limite: string | undefined;
  if (!z && !r.splits?.length) limite = 'Détail limité : sans le fichier de la montre (cardio seconde par seconde, temps au kilomètre), le coach juge sur les moyennes.';
  const chaud = (r.wx?.heat ?? 0) > 0.02;

  if (type === 'footing' || type === 'longue') {
    src.push('seiler2010');
    if (z) {
      const facile = share([0, 1]), gris = share([2]);
      if (facile >= 0.8) plus.push(`${pc(facile)} du temps en zones 1–2 : vrai travail d’endurance (capillaires, mitochondries, économie de course).`);
      else if (gris >= 0.25) { moins.push(`${pc(gris)} du temps en zone 3 : « zone grise », trop dur pour récupérer, pas assez pour progresser au seuil.`); src.push('stoggl2014'); }
      else moins.push(`Seulement ${pc(facile)} du temps en zones 1–2 pour une séance facile.`);
    } else if (c.hrMax && r.hrAvg) {
      const p = r.hrAvg / c.hrMax; if (p <= 0.82) plus.push(`Cardio moyen à ${pc(p)} de ta FC max : intensité d’endurance.`); else moins.push(`Cardio moyen à ${pc(p)} de ta FC max : haut pour de l’endurance.`);
    }
    if (pace && pace < c.paces.E[0] * 0.97) moins.push(`Allure moyenne ${fP(pace)}/km, plus vive que ta zone facile (${fP(c.paces.E[0])}–${fP(c.paces.E[1])}/km).`);
    else if (pace && pace <= c.paces.E[1] * 1.12 && !moins.length) plus.push(`Allure ${fP(pace)}/km, dans ta zone facile.`);
    if (type === 'longue') {
      src.push('friel', 'maunder2021');
      if (r.dec != null) { if (r.dec <= 0.05) plus.push(`Découplage cardio/allure de ${pc(r.dec)} : ton endurance tient sur la durée.`); else moins.push(`Découplage cardio/allure de ${pc(r.dec)} : le cœur monte en fin de sortie, l’endurance de fond reste à construire.`); }
      const sp = (r.splits || []).filter((x) => x > 150 && x < 600);
      if (sp.length >= 8) { const h = Math.floor(sp.length / 2); const a = sp.slice(0, h).reduce((s, x) => s + x, 0) / h, b = sp.slice(-h).reduce((s, x) => s + x, 0) / h; const d = b / a - 1;
        if (d <= 0.01) plus.push(d < -0.01 ? 'Deuxième moitié plus rapide : sortie bien gérée.' : 'Allure régulière du début à la fin.'); else if (d > 0.04) moins.push(`Deuxième moitié ${pc(d)} plus lente : départ trop rapide ou manque d’énergie.`); }
      if (r.cadFade != null && r.cadFade < -0.03) moins.push(`Cadence en baisse de ${pc(-r.cadFade)} en fin de sortie : signe de fatigue musculaire.`);
      if (r.mov >= 90 * 60) src.push('jeukendrup2014');
      conseil = (r.dec ?? 0) > 0.05 ? `Pars plus lentement et ${r.mov >= 90 * 60 ? 'prends 30 à 60 g de glucides par heure dès la 45e minute' : 'bois régulièrement'} : le découplage baissera à mesure que l’endurance progresse.`
        : moins.some((m) => /zone 3|zones 1–2|plus vive|Cardio/.test(m)) ? 'Ralentis la première moitié : la sortie longue sert l’endurance, elle doit rester facile.'
        : r.mov >= 90 * 60 ? 'Très bonne sortie longue. Entraîne aussi ton ventre : 30 à 60 g de glucides par heure, comme le jour de la course.' : 'Bonne sortie longue : allonge-la de 10 à 15 min dans les prochaines semaines si tu récupères bien.';
    } else conseil = moins.length ? `La prochaine fois, reste sous ${c.zoneBpm ? `${c.zoneBpm[1]} bpm` : 'la limite de ta zone 2'} même si l’allure te paraît lente : c’est ce qui rend le footing utile et laisse de l’énergie pour les séances dures.` : 'Footing utile : c’est le volume facile qui construit l’endurance. Rien à changer.';
  } else if (type === 'fractionne') {
    src.push('billat1996', 'daniels');
    const tHaut = z ? z[3] + z[4] : 0;
    if (z) { if (tHaut >= 600) plus.push(`${mn(tHaut)} en zones 4–5 : bon stimulus pour la VO2max.`); else if (tHaut >= 300) plus.push(`${mn(tHaut)} en zones 4–5 : stimulus correct.`); else moins.push(`Seulement ${mn(tHaut)} en zones 4–5 : stimulus faible pour la VO2max.`); }
    const v3 = r.mms?.['180'], v5 = r.mms?.['300'];
    if (v3) { const p3 = 1000 / v3; if (p3 < c.paces.R * 0.97) moins.push(`Meilleure allure sur 3 min à ${fP(p3)}/km : plus vite que ton allure de vitesse (${fP(c.paces.R)}/km), tu travailles plus la vitesse que le VO2max.`); else if (p3 <= c.paces.I * 1.03) plus.push(`Meilleure allure sur 3 min à ${fP(p3)}/km : dans ta zone VO2max (${fP(c.paces.I)}/km).`); else moins.push(`Meilleure allure sur 3 min à ${fP(p3)}/km : un peu lente pour du VO2max (${fP(c.paces.I)}/km).`); }
    if (v3 && v5) { const chute = 1 - v5 / v3; if (chute > 0.06) moins.push(`Allure qui chute de ${pc(chute)} entre 3 et 5 min : répétitions inégales.`); }
    const hrr = (r.hrr || []).filter((x) => x > 0); if (hrr.length) { src.push('buchheit2014'); const m = Math.round(hrr.reduce((s, x) => s + x, 0) / hrr.length); if (m >= 25) plus.push(`Le cœur redescend de ${m} bpm en 1 min après les efforts : bonne récupération.`); else moins.push(`Le cœur ne redescend que de ${m} bpm en 1 min : récupère mieux entre les répétitions, ou tu es fatigué.`); }
    conseil = moins.some((m) => /vitesse que le VO2max/.test(m)) ? `Ralentis les répétitions vers ${fP(c.paces.I)}/km : plus vite n’apporte pas plus de VO2max et fatigue davantage.`
      : moins.some((m) => /inégales|lente pour du VO2max/.test(m)) ? 'Pars un peu moins vite sur la première répétition : des répétitions égales donnent plus de temps près de la VO2max.'
      : moins.some((m) => /stimulus faible/.test(m)) ? 'Allonge les répétitions (3 à 5 min) ou ajoutes-en une : il faut environ 10 min près de la VO2max pour un bon stimulus.'
      : 'Séance de qualité réussie : garde 48 h faciles avant le prochain effort dur.';
  } else if (type === 'seuil') {
    src.push('daniels');
    const tSeuil = z ? z[2] + z[3] : 0;
    if (z) { if (tSeuil >= 1200) plus.push(`${mn(tSeuil)} en zones 3–4 : bon volume au seuil.`); else moins.push(`${mn(tSeuil)} en zones 3–4 : un peu court pour une séance au seuil (20 min et plus).`); if (share([4]) > 0.1) moins.push(`${pc(share([4]))} du temps en zone 5 : au-dessus du seuil, la séance devient trop dure.`); }
    const sp = (r.splits || []).filter((x) => x > 150 && x < 500);
    if (sp.length >= 4) { const m = sp.reduce((s, x) => s + x, 0) / sp.length; const cv = Math.sqrt(sp.reduce((s, x) => s + (x - m) ** 2, 0) / sp.length) / m; if (cv < 0.03) plus.push('Kilomètres très réguliers : seuil bien tenu.'); else if (cv > 0.06) moins.push(`Allure irrégulière (écart de ${pc(cv)} d’un kilomètre à l’autre).`); }
    if (pace && pace < c.paces.T * 0.97) moins.push(`Allure moyenne ${fP(pace)}/km, plus vite que ton seuil (${fP(c.paces.T)}/km).`);
    conseil = moins.some((m) => /zone 5|plus vite que ton seuil/.test(m)) ? `Tiens ${fP(c.paces.T)}/km : le seuil doit rester « confortablement dur », environ 7 sur 10.`
      : moins.some((m) => /irrégulière/.test(m)) ? 'Cale-toi sur l’allure dès le premier kilomètre plutôt que de corriger ensuite.' : moins.some((m) => /court/.test(m)) ? 'Vise 20 à 30 min cumulées au seuil, en 2 à 4 blocs.' : 'Bonne séance au seuil : c’est l’une des plus rentables pour le 10 km au marathon.';
  } else {
    src.push('abbiss2008');
    const sp = (r.splits || []).filter((x) => x > 120 && x < 600);
    if (sp.length >= 4) { const h = Math.floor(sp.length / 2); const a = sp.slice(0, h).reduce((s, x) => s + x, 0) / h, b = sp.slice(-h).reduce((s, x) => s + x, 0) / h; const d = b / a - 1;
      if (d <= 0) plus.push('Deuxième moitié aussi rapide ou plus : course très bien gérée.'); else if (d <= 0.02) plus.push(`Deuxième moitié ${pc(d)} plus lente : gestion correcte.`); else moins.push(`Deuxième moitié ${pc(d)} plus lente : départ trop rapide.`); }
    if (r.vd && c.vdot) { if (r.vd >= c.vdot) plus.push(`Performance au niveau de ton meilleur (VDOT ${String(Math.round(r.vd * 10) / 10).replace('.', ',')}).`); }
    conseil = moins.length ? 'Pars 2 à 3 s/km plus lentement que ton allure cible sur le premier quart, puis accélère : c’est la gestion la plus efficace.' : 'Très bien gérée. Récupère : 1 jour facile par tranche de 3 à 5 km de course avant de reprendre le travail dur.';
  }
  if (chaud) plus.push('Chaleur ce jour-là : ralentir était la bonne décision.');
  if (c.efNow && r.ef && type !== 'fractionne') { const d = r.ef / c.efNow - 1; if (d >= 0.04) plus.push(`Efficacité (vitesse pour un battement de cœur) ${pc(d)} au-dessus de ta moyenne récente : bonne forme.`); }
  if ((r.rpe ?? 0) >= 9 && type !== 'course') moins.push(`Ressentie très dure (${r.rpe}/10) pour ce type de séance.`);
  const verdict: Verdict = moins.length === 0 ? 'productive' : plus.length >= moins.length ? 'correcte' : 'peu productive';
  return { type, nom: NOM[type], verdict, plus: plus.slice(0, 3), moins: moins.slice(0, 3), conseil, src: [...new Set(src)], limite };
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
  return { type: 'footing', nom, verdict, plus, moins, conseil, src: ['seiler2010'], limite: !o.hrAvg && o.sport !== 'swim' ? 'Sans cardio, le coach juge sur la durée seulement.' : undefined };
}
