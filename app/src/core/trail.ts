// Trail : une course définie par sa distance et son dénivelé positif (D+).
// Distance équivalente (« km-effort » de l'ITRA) = km + D+ / 100 : elle fixe la durée du plan, le volume et le temps estimé.
// Puis chaque semaine du plan est adaptée au terrain : côtes, sortie longue avec du dénivelé, descentes, effort au ressenti
// (le coût de la course grimpe avec la pente : Minetti 2002 ; montée et descente : Vernillo 2017).

export interface Trail { km: number; dplus: number }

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
// revue coach des 500 plans (25 déc. 2026) : 3 h 40 au plus pour un 100 km de 11 h ; repères de terrain (Koop 2016) : 5 à 6 h
// pour un ultra de 100 km, 4 h vers 55–70 km → 6 h dès 120 km-effort, 5 h dès 75, 4 h dès 45, 3 h en dessous (minutes)
export const longueMax = (t: Trail): number => { const e = kmEffort(t); return e >= 120 ? 360 : e >= 75 ? 300 : e >= 45 ? 240 : 180; };


/* ═════════ Moteur V2 (core/engine.ts) ═════════
 * Le moteur V2 construit le plan sur le km-effort, avec des séances de côtes et de descentes (engine.ts, kinds « hillL »,
 * « desc »). Cette fonction donne ensuite le terrain à la semaine : la sortie longue sur sentier avec du D+ (de plus en plus
 * proche de la pente de la course en spécifique : 40 % en base et en développement, 60 à 100 % en spécifique, −30 % une
 * semaine légère), et la course avec son vrai nom. Règle de terrain ; coût de la pente d'après Minetti 2002. */
export interface JourV2 { t: string; f: string; km: number; sec: number; spec: { seq: unknown[]; zone?: string; hr?: string; [x: string]: unknown } | null; dplus?: number; [x: string]: unknown }
/** Kilomètres réels d'une sortie comptée en km-effort, à la pente de la course. */
export const kmReel = (kmEff: number, t: Trail): number => kmEff / (1 + pente(t) / 100);
const duree = (sec: number) => { const m = Math.round(sec / 60 / 5) * 5; return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}` : `${m} min`; };
export function adapterSemaineV2(days: JourV2[], o: { t: Trail; ph: number; light: boolean; prog: number; w?: number }): JourV2[] {
  const { t, ph, light } = o, dpk = pente(t);
  // descentes : une semaine sur deux en spécifique ; sans séance de descentes (une seule séance de qualité), quelques
  // descentes contrôlées à la fin d'un footing
  if (ph === 2 && !light && (o.w || 0) % 2 === 0 && !days.some((d) => d && /^Descentes/.test(d.t))) {
    const f = days.find((d) => d && d.f === 'e' && d.spec && !/récupération|matin/i.test(d.t));
    if (f && !/descentes/.test(f.t)) f.t = `${f.t} · 4 descentes de 1 min à la fin, pas courts, relâché`;
  }
  days.forEach((d) => {
    if (!d) return;
    if (d.f === 'race') { d.t = libelleTrail(t); d.km = t.km; d.dplus = t.dplus; if (d.spec) d.spec.hr = 'effort au ressenti, marche active dans les montées raides'; return; }
    if (d.f !== 'l' || ph >= 3 || !d.spec) return;
    // D+ : la plus grosse sortie apportait 29 % du D+ de la course (revue coach) → pente de la course × 0,6 en base,
    // jusqu'à × 1,5 en fin de spécifique (terrain plus raide que la course, pour accumuler le dénivelé ; règle de terrain)
    const f = ph === 2 ? 0.9 + 0.6 * Math.min(1, o.prog) : 0.6;
    const dp = Math.round((kmReel(d.km, t) * dpk * f * (light ? 0.7 : 1)) / 50) * 50;
    if (dp < 50) return;
    d.dplus = dp; d.spec.dplus = dp; d.spec.terrain = 'sentier';
    d.t = `Sortie longue en terrain vallonné · ${duree(d.sec)} · ${dp} m D+`;
    d.spec.hr = 'au ressenti (aisance respiratoire), marche active dans les montées raides, descentes souples';
  });
  // ultra (50 km et plus) : en spécifique, le footing de la veille ou du lendemain de la longue passe en terrain vallonné,
  // pour enchaîner deux jours de dénivelé (« back-to-back », Koop 2016 ; règle de terrain)
  const li = days.findIndex((d) => d && d.f === 'l' && d.dplus);
  if (t.km >= 50 && ph === 2 && !light && li >= 0) {
    const j = [li - 1, li + 1].map((k) => (k + 7) % 7).find((k) => days[k] && days[k].f === 'e' && days[k].spec && !/matin/i.test(days[k].t));
    if (j != null) {
      const d = days[j], dp = Math.round((kmReel(d.km, t) * dpk * 0.8) / 50) * 50;
      if (dp >= 50) { d.dplus = dp; d.spec!.dplus = dp; d.spec!.terrain = 'sentier'; d.t = `Enchaînement · footing en terrain vallonné · ${duree(d.sec)} · ${dp} m D+`; }
    }
  }
  return days;
}
