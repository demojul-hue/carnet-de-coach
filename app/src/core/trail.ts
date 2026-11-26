// Trail : une course définie par sa distance et son dénivelé positif (D+).
// Distance équivalente (« km-effort » de l'ITRA) = km + D+ / 100 : elle fixe la durée du plan, le volume et le temps estimé.
// Puis chaque semaine du plan est adaptée au terrain : côtes, sortie longue avec du dénivelé, descentes, effort au ressenti
// (le coût de la course grimpe avec la pente : Minetti 2002 ; montée et descente : Vernillo 2017).

export interface Trail { km: number; dplus: number }
export interface Jour { k: string; title: string; det: string; km: number; z: string; [x: string]: unknown }

/** Formats proposés dans les objectifs, de la sortie courte à l'ultra (catégories ITRA par km-effort). */
export const FORMATS: Array<{ id: string; nom: string; km: number; dplus: number }> = [
  { id: 'trail-xs', nom: 'Trail découverte', km: 12, dplus: 400 },
  { id: 'trail-s', nom: 'Trail court', km: 25, dplus: 1000 },
  { id: 'trail-m', nom: 'Trail', km: 42, dplus: 2000 },
  { id: 'trail-l', nom: 'Trail long', km: 70, dplus: 3500 },
  { id: 'trail-xl', nom: 'Ultra-trail', km: 110, dplus: 6000 },
];

export const kmEffort = (t: Trail): number => t.km + t.dplus / 100;
/** Distance du plan en mètres (km-effort × 1000). */
export const distanceEffort = (t: Trail): number => Math.round(kmEffort(t) * 1000);

export function trailValide(x: unknown): Trail | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>; const km = +String(o.km ?? '').replace(',', '.'), dplus = Math.round(+String(o.dplus ?? '').replace(/\s/g, ''));
  if (!Number.isFinite(km) || km < 5 || km > 400) return null;
  if (!Number.isFinite(dplus) || dplus < 0 || dplus > 40000) return null;
  return { km: Math.round(km * 10) / 10, dplus };
}

/** Catégorie ITRA approchée selon le km-effort. */
export function categorie(t: Trail): string {
  const e = kmEffort(t);
  return e < 25 ? 'XS' : e < 45 ? 'S' : e < 75 ? 'M' : e < 115 ? 'L' : e < 155 ? 'XL' : 'XXL';
}

export function libelleTrail(t: Trail, loc = 'fr-FR'): string {
  const n = (v: number) => v.toLocaleString(loc, { maximumFractionDigits: 1 });
  return `Trail ${n(t.km)} km · ${n(t.dplus)} m D+`;
}

/** Dénivelé par km de la course (m/km). */
export const pente = (t: Trail): number => (t.km > 0 ? t.dplus / t.km : 0);

/** Sortie longue la plus longue raisonnable pour ce trail, en minutes (au-delà, on fractionne sur deux jours). */
export const longueMax = (t: Trail): number => { const e = kmEffort(t); return e >= 75 ? 240 : e >= 45 ? 200 : 150; };

/**
 * Adapte une semaine construite pour la distance équivalente au terrain du trail.
 * `prog` = avancée dans le bloc spécifique (0 → 1). Les jours sont modifiés en place ; renvoie la semaine.
 */
export function adapterSemaine(days: Jour[], o: { t: Trail; phase: string; deload: boolean; prog: number; i: number }): Jour[] {
  const { t, phase, deload } = o;
  const dpk = pente(t), long = kmEffort(t) >= 45;
  const travail = phase === 'développement' || phase === 'entretien' || phase === 'spécifique';
  days.forEach((d, j) => {
    if (!d) return;
    if (d.k === 'R' && /^Course/.test(d.title)) { d.title = 'Course · ' + libelleTrail(t); d.det = String(d.det).replace(/ \([\d:]+\/km\)/, '') + ' · effort au ressenti, marche active dans les montées raides'; d.km = t.km; return; }
    if (!travail) return;
    // sortie longue : du dénivelé, de plus en plus proche de celui de la course
    if (d.k === 'L' && j === 6) {
      const f = phase === 'spécifique' ? 0.6 + 0.4 * Math.min(1, o.prog) : 0.4;
      const dp = Math.round((d.km * dpk * f * (deload ? 0.7 : 1)) / 50) * 50;
      d.title = 'Sortie longue en terrain vallonné';
      d.det = `${fmt(d.km)} km sur sentier, environ ${dp} m D+, au ressenti (aisance respiratoire), marche active dans les montées raides, descentes souples`;
      d.z = 'Z1–Z2'; d.dplus = dp;
      return;
    }
    // séance de qualité du mardi : côtes (courtes en développement, longues en spécifique)
    if (d.k === 'Q' && j === 1 && !deload) {
      const n = phase === 'spécifique' ? Math.round(4 + 3 * Math.min(1, o.prog)) : 8;
      d.title = phase === 'spécifique' ? 'Côtes longues' : 'Côtes courtes';
      d.det = phase === 'spécifique'
        ? `${fmt(Math.max(2, d.km * 0.25))} km d’échauffement, puis ${n} × 4 min en montée à effort seuil (8/10), retour en descente souple, ${fmt(Math.max(2, d.km * 0.2))} km de retour au calme`
        : `${fmt(Math.max(2, d.km * 0.3))} km d’échauffement, puis ${n} × 45 s en côte raide, vite mais relâché, retour en marchant ; ${fmt(Math.max(2, d.km * 0.2))} km de retour au calme`;
      d.z = phase === 'spécifique' ? 'Z4' : 'Z5'; d.cotes = true;
      return;
    }
    // trail long, bloc spécifique : la veille de la sortie longue devient une sortie sur sentier (enchaînement sur deux jours)
    if (long && phase === 'spécifique' && j === 5 && !deload && d.k === 'E' && o.prog >= 0.3) {
      const dp = Math.round((d.km * dpk * 0.6) / 50) * 50;
      d.title = 'Footing sur sentier';
      d.det = `${fmt(d.km)} km facile sur sentier, environ ${dp} m D+, la veille de la sortie longue : on apprend à courir fatigué`;
      d.z = 'Z1–Z2'; d.dplus = dp;
    }
  });
  // descente : une fois toutes les deux semaines en spécifique, quelques descentes contrôlées à la fin d'un footing
  if (phase === 'spécifique' && !deload && o.i % 2 === 0) {
    const f = days.findIndex((d, j) => d && d.k === 'E' && j !== 5 && j !== 6);
    if (f >= 0) days[f].det = `${days[f].det} + 4 descentes de 1 min, pas courts et rapides, relâché`;
  }
  return days;
}
const fmt = (v: number) => (Math.round(v * 10) / 10).toLocaleString('fr-FR');
