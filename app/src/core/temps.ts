// Lire et écrire un temps de course (« 1:12:00 », « 38:30 », « 1h12 », « 11200 »), et comprendre un temps visé d'après sa distance.

/** Les morceaux d'un temps saisi (nombres), ou null s'il est illisible. */
function morceaux(s: unknown): { p: number[]; hasH: boolean } | null {
  if (!s) return null;
  const hasH = /\d\s*h/i.test(String(s));
  let t = String(s).trim().toLowerCase().replace(/\s*(min|mn)\s*/g, ':').replace(/[hm'’″"]/g, ':').replace(/s$/, '').replace(/[.,;\s-]+/g, ':').replace(/:+/g, ':').replace(/^:|:$/g, '');
  if (/^\d{3,6}$/.test(t)) { const d = t.padStart(t.length > 4 ? 6 : 4, '0'); t = d.length === 6 ? `${d.slice(0, 2)}:${d.slice(2, 4)}:${d.slice(4)}` : `${d.slice(0, 2)}:${d.slice(2)}`; }
  const p = t.split(':').map(Number);
  if (!p.length || p.some((x) => isNaN(x) || x < 0)) return null;
  return { p, hasH };
}

export const parseHMS = (s: unknown): number | null => {
  const m = morceaux(s); if (!m) return null;
  const { p, hasH } = m;
  if (p.length === 3) return p[1] < 60 && p[2] < 60 ? p[0] * 3600 + p[1] * 60 + p[2] : null;
  if (p.length === 2) return p[1] < 60 ? (hasH ? p[0] * 3600 + p[1] * 60 : p[0] * 60 + p[1]) : null;
  return null;
};

/** Écriture normale d'un temps : 1:12:00 ou 38:30. */
export const fmtHMS = (sec: number): string => {
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), x = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
};

/**
 * Un temps visé, compris d'après sa distance : l'allure doit rester humainement possible (de 2:30 à 10:20 par km).
 * « 32:00:00 » sur 10 km n'est pas 32 heures mais 32 minutes ; « 1:30 » sur un semi est 1 h 30. Si aucune lecture n'est
 * vraisemblable, null : mieux vaut refuser que deviner.
 */
export function lireCible(texte: unknown, distM: number): number | null {
  const t = parseHMS(texte); if (t == null) return null;
  if (!Number.isFinite(distM) || distM <= 0) return t;
  // allure plausible (s/km) : de 1:40/km (800 m d'élite) à 10:20/km
  const ok = (s: number) => { const a = s / (distM / 1000); return a >= (distM <= 3000 ? 100 : 150) && a <= 620; };
  if (ok(t)) return t;
  const m = morceaux(texte); if (!m) return null;
  const { p, hasH } = m;
  const alt = p.length === 3 && p[1] < 60 && p[2] < 100 ? p[0] * 60 + p[1] : p.length === 2 && !hasH && p[1] < 60 ? p[0] * 3600 + p[1] * 60 : null;
  return alt != null && ok(alt) ? alt : null;
}
