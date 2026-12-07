// Test d'effort saisi à la main (clé tempo-test) : FC max, FC de repos, seuils ventilatoires SV1/SV2 (FC et allure), VMA.
// Ces valeurs mesurées passent avant les estimations (FC max des sorties, Karvonen, Daniels).
// Zones : le modèle à 3 zones de Seiler (2010) est borné par SV1 et SV2 ; le découpage en 5 zones autour de ces seuils
// (Z2 = 10 % sous SV1, Z5 à mi-chemin entre SV2 et la FC max) est une règle de terrain de Tempo, modifiable à la main.

export interface TestEffort {
  date: number | null;      // ms
  hrMax: number | null;     // bpm
  hrRest: number | null;    // bpm
  vt1: number | null;       // FC au premier seuil (SV1), bpm
  vt2: number | null;       // FC au second seuil (SV2), bpm
  paceVt1: number | null;   // allure à SV1, s/km
  paceVt2: number | null;   // allure à SV2, s/km
  vma: number | null;       // km/h
  zones: number[] | null;   // bornes basses de Z2, Z3, Z4, Z5 (bpm), corrigées à la main
}

export const CLE = 'tempo-test';
export const SRC = ['seiler2010'];

const num = (v: unknown, lo: number, hi: number): number | null => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
};

/** « 4:35 » ou « 4'35 » ou 275 → secondes par km (entre 2:00 et 12:00), sinon null. */
export function lireAllure(v: unknown): number | null {
  if (typeof v === 'number') return num(v, 120, 720);
  if (typeof v !== 'string') return null;
  const m = /^\s*(\d{1,2})\s*[:'’h]\s*(\d{1,2})\s*$/.exec(v);
  if (m) { const s = +m[1] * 60 + +m[2]; return +m[2] < 60 ? num(s, 120, 720) : null; }
  return num(v, 120, 720);
}

export function allureTxt(s: number | null): string {
  if (s == null) return '';
  const r = Math.round(s);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
}

/** Nettoie un objet lu (stockage ou formulaire) : chaque valeur hors bornes devient null. */
export function nettoyer(x: any): TestEffort {
  const o = x && typeof x === 'object' ? x : {};
  const z = Array.isArray(o.zones) && o.zones.length === 4 ? o.zones.map((v: unknown) => num(v, 60, 230)) : null;
  return {
    date: num(o.date, 0, 9e15),
    hrMax: num(o.hrMax, 120, 230) != null ? Math.round(o.hrMax) : null,
    hrRest: num(o.hrRest, 25, 110) != null ? Math.round(o.hrRest) : null,
    vt1: num(o.vt1, 80, 220) != null ? Math.round(o.vt1) : null,
    vt2: num(o.vt2, 90, 225) != null ? Math.round(o.vt2) : null,
    paceVt1: lireAllure(o.paceVt1),
    paceVt2: lireAllure(o.paceVt2),
    vma: num(o.vma, 8, 30),
    zones: z && z.every((v: number | null) => v != null) ? (z as number[]).map(Math.round) : null,
  };
}

export function vide(t: TestEffort | null): boolean {
  return !t || [t.hrMax, t.hrRest, t.vt1, t.vt2, t.paceVt1, t.paceVt2, t.vma].every((v) => v == null);
}

/** Ce qui ne colle pas entre les valeurs saisies (phrases courtes, à afficher telles quelles). */
export function controle(t: TestEffort): string[] {
  const m: string[] = [];
  if (t.hrRest != null && t.hrMax != null && t.hrRest >= t.hrMax - 60) m.push('FC de repos trop proche de la FC max.');
  if (t.vt1 != null && t.vt2 != null && t.vt1 >= t.vt2) m.push('SV1 doit être plus bas que SV2.');
  if (t.vt2 != null && t.hrMax != null && t.vt2 >= t.hrMax) m.push('SV2 doit être plus bas que la FC max.');
  if (t.vt1 != null && t.hrRest != null && t.vt1 <= t.hrRest + 20) m.push('SV1 trop proche de la FC de repos.');
  if (t.paceVt1 != null && t.paceVt2 != null && t.paceVt1 <= t.paceVt2) m.push('L’allure à SV1 doit être plus lente qu’à SV2.');
  if (t.paceVt2 != null && t.vma != null && 3600 / t.vma >= t.paceVt2) m.push('La VMA doit être plus rapide que l’allure à SV2.');
  if (t.zones) {
    const z = t.zones, hi = t.hrMax ?? 230;
    if (!(z[0] < z[1] && z[1] < z[2] && z[2] < z[3] && z[3] < hi)) m.push('Les zones doivent monter de Z1 à Z5, sous la FC max.');
  }
  return m;
}

/** Bornes basses de Z2 à Z5 déduites des seuils (null sans SV1 et SV2). */
export function zonesDeduites(t: TestEffort): number[] | null {
  if (t.vt1 == null || t.vt2 == null || t.vt1 >= t.vt2) return null;
  const z2 = Math.round(t.vt1 * 0.9);
  const z5 = t.hrMax != null && t.hrMax > t.vt2 + 4 ? Math.round(t.vt2 + Math.max(3, (t.hrMax - t.vt2) / 2)) : t.vt2 + 8;
  return [z2, t.vt1, t.vt2, z5];
}

/** Zones affichées : celles corrigées à la main si elles sont cohérentes, sinon celles déduites des seuils. */
export function zones(t: TestEffort): { bornes: number[]; main: boolean } | null {
  if (t.zones && t.zones.every((v, i, a) => i === 0 || v > a[i - 1])) return { bornes: t.zones, main: true };
  const d = zonesDeduites(t);
  return d ? { bornes: d, main: false } : null;
}

/** Plages d'allure par zone (s/km, de la plus lente à la plus rapide), quand SV1, SV2 et la VMA sont connus. */
export function zonesAllure(t: TestEffort): Array<[number, number]> | null {
  if (t.paceVt1 == null || t.paceVt2 == null || t.vma == null) return null;
  const pV = 3600 / t.vma, p1 = t.paceVt1, p2 = t.paceVt2;
  return [[p1 * 1.2, p1 * 1.1], [p1 * 1.1, p1], [p1, p2], [p2, (p2 + pV) / 2], [(p2 + pV) / 2, pV]];
}

/** Ce que reçoit le moteur du plan (input.test). */
export function pourMoteur(t: TestEffort | null): TestEffort | null {
  return t && !vide(t) && !controle(t).length ? t : null;
}

/** Lecture depuis le stockage ; reprend une fois l'ancienne clé tempo-fcmax si elle existe. */
export function lire(get: (k: string) => string | null): TestEffort | null {
  let raw: any = null;
  try { raw = JSON.parse(get(CLE) || 'null'); } catch { raw = null; }
  if (!raw) {
    const fm = num(get('tempo-fcmax'), 120, 230);
    if (fm != null) raw = { hrMax: fm };
  }
  const t = raw ? nettoyer(raw) : null;
  return t && !vide(t) ? t : null;
}
