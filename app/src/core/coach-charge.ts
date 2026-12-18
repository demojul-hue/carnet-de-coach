// Moteur adaptatif, module D : « Training Load Manager ».
// Charge prévue et charge réalisée, semaine par semaine : volume (km et minutes), fréquence (sorties), séances clés,
// sortie longue, dénivelé, enchaînement de jours durs. Volume, intensité, fréquence et densité restent séparés.
// Pas de règle universelle des 10 % ni d'ACWR : les repères sont individuels (ce que la personne a réellement couru
// ces dernières semaines), et Frandsen 2025 pour la sortie la plus longue (une sortie qui dépasse de plus de 10 % la plus
// longue des 30 derniers jours augmente le risque de blessure).
// Une semaine dont une partie des jours est « à synchroniser » ou « inconnue » n'a pas de ratio : on ne conclut pas
// sur des données absentes.
import { DAY, type Donnees } from './coach-donnees.ts';
import { incertaine, nonFaite, type PlanEP, type Realise } from './coach-realise.ts';

export interface BilanSemaine {
  w: number;
  prevu: { km: number; min: number; sorties: number; cles: number; longue: number };
  fait: { km: number; min: number; sorties: number; cles: number; longue: number; dplus: number | null };
  /** part du volume prévu dont on connaît le sort (0–1) */
  couverture: number;
  /** km réalisés / km prévus, sur les jours connus ; null si la couverture est < 80 % */
  ratio: number | null;
  clesManquees: number; seancesManquees: number;
  /** deux jours durs réellement courus d'affilée (qualité, longue, course) */
  dursEnchaines: number;
  allegee: boolean; phase: string;
}

export function bilanSemaine(EP: PlanEP, R: Realise[], w: number, D?: Donnees): BilanSemaine | null {
  const wk = EP.weeks.find((x) => x.w === w); if (!wk) return null;
  const J = R.filter((r) => r.w === w); if (!J.length) return null;
  const actifs = J.filter((r) => r.famille !== 'repos' && r.statut !== 'avant-plan');
  const prevu = { km: sum(actifs.map((r) => r.prevuKm)), min: sum(actifs.map((r) => r.prevuMin || 0)), sorties: actifs.length, cles: actifs.filter((r) => r.cle).length, longue: Math.max(0, ...actifs.filter((r) => r.famille === 'longue').map((r) => r.prevuKm)) };
  const connus = actifs.filter((r) => !incertaine(r) && r.statut !== 'a-venir');
  const repos = J.filter((r) => r.famille === 'repos');
  const faitJ = [...connus, ...repos];
  const ids = new Set(faitJ.flatMap((r) => r.sorties));
  const dplus = D ? D.sorties.filter((s) => ids.has(s.id)).map((s) => s.dplus) : [];
  const fait = { km: sum(faitJ.map((r) => r.faitKm)), min: sum(faitJ.map((r) => r.faitMin || 0)), sorties: faitJ.filter((r) => r.faitKm > 0).length,
    cles: connus.filter((r) => r.cle && !nonFaite(r) && r.statut !== 'autrement').length, longue: Math.max(0, ...faitJ.map((r) => r.faitKm)),
    dplus: dplus.length && dplus.every((x) => x != null) ? sum(dplus as number[]) : null };
  const kmConnu = sum(connus.map((r) => r.prevuKm)), couverture = prevu.km > 0 ? kmConnu / prevu.km : 1;
  const faitConnu = sum(connus.map((r) => r.faitKm)) + sum(repos.map((r) => r.faitKm));
  let durs = 0;
  const dur = (r: Realise) => r.faitKm > 0 && (r.famille === 'qualite' || r.famille === 'longue' || r.famille === 'course') && !nonFaite(r) && r.statut !== 'autrement';
  for (let i = 1; i < J.length; i++) if (dur(J[i]) && dur(J[i - 1])) durs++;
  const ph = EP.phases?.find((p) => w >= p.a && w <= p.b)?.n || '';
  return { w, prevu, fait, couverture, ratio: couverture >= 0.8 && kmConnu > 0 ? faitConnu / kmConnu : null,
    clesManquees: actifs.filter((r) => r.cle && nonFaite(r) && !r.dejaAdaptee).length, seancesManquees: actifs.filter((r) => nonFaite(r) && !r.dejaAdaptee).length,
    dursEnchaines: durs, allegee: !!wk.light, phase: ph };
}

/** Plus longue sortie réellement courue sur les `jours` derniers jours (Frandsen 2025). */
export function plusLongue(D: Donnees, now: number, jours = 30): number {
  return Math.max(0, ...D.sorties.filter((s) => s.date >= now - jours * DAY && s.date < now && s.qualite !== 'suspecte').map((s) => s.km));
}

/** Volume réellement couru par semaine glissante (7 j) sur les n dernières semaines, la plus récente en dernier. */
export function volumesReels(D: Donnees, now: number, n = 6): number[] {
  const out: number[] = [];
  for (let k = n; k >= 1; k--) { const a = now - k * 7 * DAY, b = a + 7 * DAY; out.push(sum(D.sorties.filter((s) => s.date >= a && s.date < b && s.qualite !== 'suspecte').map((s) => s.km))); }
  return out;
}

/** Jours depuis la dernière sortie connue (null sans aucune sortie). */
export function joursSansCourir(D: Donnees, now: number): number | null {
  const last = D.sorties.filter((s) => s.date < now).pop(); return last ? Math.floor((now - last.date) / DAY) : null;
}

const sum = (a: number[]) => Math.round(a.reduce((s, v) => s + (v || 0), 0) * 10) / 10;
