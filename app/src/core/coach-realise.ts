// Moteur adaptatif, module C : « Workout Analyzer ».
// Associe chaque séance prévue à ce qui a réellement été couru, et sépare des cas que l'ancien suivi confondait :
// faite, écourtée, allongée, faite autrement, déplacée, manquée (sûre), pas encore synchronisée, inconnue (sans montre),
// pas faite (dite par la personne), faite (cochée), données insuffisantes.
// Une journée vide n'est « manquée » que si la montre a été synchronisée après elle ; sinon elle est « à synchroniser »
// (montre) ou « inconnue » (sans montre) et ne pèse dans aucune décision.
// Seuils de conformité : 70 % et 130 % du prévu (core/seances.ts, règle de terrain déjà utilisée par l'appli).
import { DAY, type Donnees, type Sortie } from './coach-donnees.ts';
import { BAS, HAUT } from './seances.ts';

/** Jour du plan, au format du moteur (core/engine.ts) et de l'écran Plan (app/web/plan.js). */
export interface JourPlan { f: string; t?: string; km: number; sec?: number; k?: string; spec?: any; manual?: boolean; skipped?: boolean; skipLog?: number; adapted?: string; cancel?: boolean; [x: string]: unknown }
export interface SemainePlan { w: number; ph?: number; light?: boolean; vol?: number; days: JourPlan[]; paces?: any; [x: string]: unknown }
export interface PlanEP { debut?: number; cree?: number | string; weeks: SemainePlan[]; phases?: { n: string; a: number; b: number }[]; goalM?: number; trail?: any; beginner?: boolean; reprise?: any; vdot?: number; n?: number; [x: string]: unknown }

export type Statut = 'faite' | 'ecourtee' | 'allongee' | 'autrement' | 'deplacee' | 'manquee' | 'a-synchroniser' | 'inconnue'
  | 'pas-faite' | 'cochee' | 'insuffisante' | 'repos' | 'a-venir' | 'avant-plan';
export type Famille = 'repos' | 'facile' | 'qualite' | 'longue' | 'course';
export interface Realise {
  w: number; i: number; t0: number; famille: Famille; prevuKm: number; prevuMin: number | null;
  statut: Statut; faitKm: number; faitMin: number | null; sorties: string[]; confiance: 'haute' | 'moyenne' | 'basse';
  /** séance clé (qualité, sortie longue, course) */
  cle: boolean; note?: string;
  /** déjà adaptée à la main (« Pas faite » de l'écran Plan) : le moteur n'y revient pas */
  dejaAdaptee?: boolean;
}

export const famille = (d: JourPlan): Famille => d.f === 'r' || d.cancel ? 'repos' : d.f === 'race' ? 'course' : d.f === 'l' ? 'longue' : d.f === 'q' || d.f === 'v' ? 'qualite' : 'facile';
export const estDure = (d: JourPlan) => !d.cancel && (d.f === 'q' || d.f === 'v' || d.f === 'race' || d.f === 'l');

/** Début (minuit local) du jour i de la semaine w (1 = première) d'un plan qui commence le lundi `debut`. */
export function jourDuPlan(debut: number, w: number, i: number): number {
  const d = new Date(debut); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (w - 1) * 7 + i).getTime();
}
export const minuit = (t: number) => new Date(new Date(t).toDateString()).getTime();

/** Type de séance déduit des données (core/qualite.ts, injecté par l'appli) : sert à voir une séance « faite autrement ». */
export type TypeDeduit = (s: Sortie) => 'facile' | 'longue' | 'qualite' | 'course' | null;

/**
 * Séances réalisées, semaine par semaine, jusqu'à hier (aujourd'hui compris s'il y a déjà une sortie).
 * Ordre : séances du jour même, puis séances déplacées (sortie non associée à ±2 jours dans la même semaine,
 * vers la séance clé d'abord), puis les jours restés vides.
 */
export function realise(EP: PlanEP, D: Donnees, now: number, typeDeduit?: TypeDeduit): Realise[] {
  if (!EP || !Array.isArray(EP.weeks) || !EP.debut) return [];
  const today = minuit(now), cree = EP.cree ? minuit(typeof EP.cree === 'number' ? EP.cree : Date.parse(EP.cree)) : 0;
  const out: Realise[] = [];
  const utiles = D.sorties.filter((s) => s.qualite !== 'suspecte');
  for (const wk of EP.weeks) {
    const w0 = jourDuPlan(EP.debut, wk.w, 0); if (w0 > today) break;
    const pris = new Set<string>();
    const jours: Realise[] = wk.days.map((d, i) => {
      const t0 = jourDuPlan(EP.debut!, wk.w, i), fam = famille(d);
      return { w: wk.w, i, t0, famille: fam, prevuKm: fam === 'repos' ? 0 : +d.km || 0, prevuMin: d.sec ? d.sec / 60 : null, statut: 'a-venir', faitKm: 0, faitMin: null, sorties: [], confiance: 'haute', cle: fam === 'qualite' || fam === 'longue' || fam === 'course', dejaAdaptee: !!d.skipLog };
    });
    const ajoute = (r: Realise, s: Sortie) => { r.sorties.push(s.id); r.faitKm += s.km; r.faitMin = (r.faitMin || 0) + (s.min || 0); pris.add(s.id); };
    const duJour = (t0: number) => utiles.filter((s) => s.date >= t0 && s.date < t0 + DAY && !pris.has(s.id));
    // 1. séances du jour même (pas les jours de repos : une sortie ce jour-là est peut-être une séance déplacée)
    for (const r of jours) { if (r.t0 > today || r.famille === 'repos') continue; duJour(r.t0).forEach((s) => ajoute(r, s)); }
    // 1 bis. deux séances échangées (sortie longue samedi au lieu de dimanche…) : on échange si les deux deviennent conformes
    const ecart = (r: Realise, km: number) => (r.prevuKm > 0 ? Math.abs(km / r.prevuKm - 1) : km > 0 ? 1 : 0);
    const ok = (r: Realise, km: number) => r.prevuKm > 0 && km / r.prevuKm >= BAS && km / r.prevuKm <= HAUT;
    for (const a of jours) for (const b of jours) {
      if (b.i <= a.i || b.i - a.i > 2 || a.famille === 'repos' || b.famille === 'repos' || !a.sorties.length || !b.sorties.length) continue;
      if (ok(a, a.faitKm) && ok(b, b.faitKm)) continue;
      if (ok(a, b.faitKm) && ok(b, a.faitKm) && ecart(a, b.faitKm) + ecart(b, a.faitKm) < ecart(a, a.faitKm) + ecart(b, b.faitKm)) {
        [a.sorties, b.sorties] = [b.sorties, a.sorties]; [a.faitKm, b.faitKm] = [b.faitKm, a.faitKm]; [a.faitMin, b.faitMin] = [b.faitMin, a.faitMin];
        a.statut = b.statut = 'deplacee'; a.note = b.note = 'jours échangés';
      }
    }
    // 2. séances déplacées : jour prévu vide, sortie restée libre (jour de repos) à ±2 jours dans la même semaine,
    //    la séance clé d'abord, la sortie la plus proche de la distance prévue
    const ordre = [...jours].filter((r) => r.famille !== 'repos' && !r.sorties.length && r.t0 < today).sort((a, b) => Number(b.cle) - Number(a.cle) || b.prevuKm - a.prevuKm);
    for (const r of ordre) {
      const cands = utiles.filter((s) => !pris.has(s.id) && s.date >= w0 && s.date < w0 + 7 * DAY && s.date < today + DAY && Math.abs(minuit(s.date) - r.t0) <= 2 * DAY);
      const s = cands.sort((a, b) => Math.abs(a.km - r.prevuKm) - Math.abs(b.km - r.prevuKm))[0];
      if (s && s.km >= r.prevuKm * 0.5) { ajoute(r, s); r.statut = 'deplacee'; r.note = `faite le ${new Date(s.date).toLocaleDateString('fr-BE', { weekday: 'long' })}`; }
    }
    // sorties restées libres un jour de repos : comptées (charge réelle), signalées
    for (const r of jours) if (r.famille === 'repos' && r.t0 <= today) duJour(r.t0).forEach((s) => ajoute(r, s));
    // 3. statut de chaque jour
    for (const r of jours) {
      const d = wk.days[r.i];
      if (r.t0 < cree && !r.sorties.length) { r.statut = 'avant-plan'; continue; }
      if (r.famille === 'repos') { r.statut = r.sorties.length ? 'allongee' : 'repos'; if (r.sorties.length) r.note = 'sortie un jour de repos'; continue; }
      if (r.t0 > today || (r.t0 === today && !r.sorties.length)) { r.statut = 'a-venir'; continue; }
      if (d.skipped) { r.statut = 'pas-faite'; r.confiance = 'haute'; continue; }
      if (d.manual && !r.sorties.length) { r.statut = 'cochee'; r.faitKm = r.prevuKm; r.confiance = 'moyenne'; continue; }
      if (r.statut === 'deplacee') { r.confiance = 'moyenne'; continue; }
      if (!r.sorties.length) {
        const sur = D.couverture.sureJusqua != null && r.t0 + DAY <= D.couverture.sureJusqua;
        r.statut = sur ? 'manquee' : D.couverture.montre ? 'a-synchroniser' : 'inconnue';
        r.confiance = sur ? 'haute' : 'basse';
        continue;
      }
      const sorties = r.sorties.map((id) => utiles.find((s) => s.id === id)!).filter(Boolean);
      if (sorties.every((s) => s.qualite === 'insuffisante')) { r.statut = 'insuffisante'; r.confiance = 'basse'; continue; }
      if (sorties.some((s) => s.provenance === 'strava' || s.qualite === 'partielle')) r.confiance = 'moyenne';
      const ratio = r.prevuKm > 0 ? r.faitKm / r.prevuKm : 1;
      r.statut = ratio < BAS ? 'ecourtee' : ratio > HAUT ? 'allongee' : 'faite';
      // faite autrement : une séance de qualité courue tout en facile (ou l'inverse), d'après le type déduit des données
      if (typeDeduit && r.famille === 'qualite') {
        const types = sorties.map(typeDeduit).filter(Boolean);
        if (types.length && types.every((x) => x === 'facile')) { r.statut = 'autrement'; r.note = 'courue en facile'; }
      } else if (typeDeduit && r.famille === 'facile') {
        const types = sorties.map(typeDeduit);
        if (types.some((x) => x === 'qualite' || x === 'course')) { r.statut = 'autrement'; r.note = 'courue plus vite que prévu'; }
      }
    }
    out.push(...jours);
  }
  return out;
}

/** Statuts qui disent que la séance n'a pas eu lieu, de façon sûre. */
export const nonFaite = (r: Realise) => r.statut === 'manquee' || r.statut === 'pas-faite';
/** Statuts qui ne permettent pas de conclure (aucune décision ne s'appuie dessus). */
export const incertaine = (r: Realise) => r.statut === 'a-synchroniser' || r.statut === 'inconnue' || r.statut === 'insuffisante';
