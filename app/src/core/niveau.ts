// Niveau actuel (VDOT) : la meilleure performance récente, sans oublier une bonne course un peu plus ancienne.
// Avant : seules les performances des 90 derniers jours comptaient, si bien qu'une course de 3 mois et demi disparaissait et que le
// niveau chutait de 15 % d'un coup. Maintenant, toute performance des 12 derniers mois entre en compte, avec une décote prudente :
// aucune tant que la charge d'entraînement est restée stable (la forme se maintient, voire progresse : on ne la pénalise pas faute de
// course récente), puis 0,6 % par semaine après la 8e semaine si la charge a nettement baissé (moins de 85 % de la charge d'alors),
// 15 % au maximum. Ce taux est une estimation de Tempo, pas une valeur publiée. Module pur, testé.

export interface Perf { date: number; vd: number }
export interface Niveau<T extends Perf = Perf> {
  vdot: number; perf: T;
  /** ancienneté de la performance retenue : 90, 180 ou 365 jours. */
  fenetre: 90 | 180 | 365;
  /** part retirée de la performance mesurée (0 à 0,15). */
  decote: number;
}
const DAY = 86400000;
const ok = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

export function choisirNiveau<T extends Perf>(perfs: T[], today: number, ctlAt: (t: number) => number, ctlNow: number): Niveau<T> | null {
  let best: Niveau<T> | null = null; let meilleurEff = -1;
  for (const p of perfs) {
    if (!ok(p.date) || !ok(p.vd) || p.vd <= 0 || p.date > today + DAY) continue;
    const age = (today - p.date) / DAY; if (age > 365) continue;
    const sem = age / 7;
    const avant = ctlAt(p.date); const ratio = ok(avant) && avant > 0 && ok(ctlNow) ? ctlNow / avant : 1;
    const taux = ratio >= 0.85 ? 0 : 0.006;
    const decote = Math.min(0.15, Math.max(0, sem - 8) * taux);
    const eff = p.vd * (1 - decote);
    if (eff > meilleurEff + 1e-9 || (Math.abs(eff - meilleurEff) <= 1e-9 && best && p.date > best.perf.date)) {
      meilleurEff = eff; best = { vdot: eff, perf: p, fenetre: age <= 90 ? 90 : age <= 180 ? 180 : 365, decote };
    }
  }
  return best;
}

/** Plafond de la progression mensuelle d'un projet de VDOT : 0,3 point par mois jusqu'à VDOT 40, 0,1 à partir de 60 (les gains se tassent avec le niveau). Estimation de Tempo. */
export function penteMax(vdot: number): number {
  if (!ok(vdot) || vdot <= 40) return 0.3;
  if (vdot >= 60) return 0.1;
  return 0.3 - (vdot - 40) * 0.01;
}

/** Record plausible d'un segment de la montre (retour utilisateur du 9 déc. 2026 : 10 km en 53 min, projection à 24 min) :
 *  VDOT sous 85, et pas plus de 8 points au-dessus du niveau retenu (même seuil que engine.ts D.niveauConnu). Un GPS qui
 *  saute ou un vélo enregistré en course donne ces segments. Règle de terrain de Tempo. */
export function recordPlausible(vdSegment: number, niveau: number): boolean {
  if (!ok(vdSegment) || vdSegment >= 85) return false;
  return !(ok(niveau) && niveau > 15 && vdSegment > niveau + 8);
}
