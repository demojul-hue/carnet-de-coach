// Fichiers GPX : lecture (traces, itinéraires, points ; fichiers de Wikiloc, Komoot, Garmin, Strava…) et écriture.
// Module pur, testé dans app/test/gpx.test.ts. Lecture par expressions régulières (pas de DOMParser hors navigateur),
// tolérante aux espaces de noms et à l'ordre des attributs.
import type { LonLat } from './routage';

export interface Gpx { nom: string; pts: [number, number, number | null][]; points: { nom: string; lon: number; lat: number }[] }

const attr = (s: string, n: string) => { const m = new RegExp(`\\b${n}\\s*=\\s*["']([^"']+)["']`).exec(s); return m ? parseFloat(m[1]) : NaN; };
const texte = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();

export function lireGpx(xml: string): Gpx | null {
  const s = xml.replace(/<(\/?)[\w-]+:/g, '<$1'); // espaces de noms (gpx:trkpt) retirés
  const nomM = /<(?:metadata|trk|rte)\b[^>]*>[\s\S]*?<name\b[^>]*>([\s\S]*?)<\/name>/.exec(s);
  const pts: Gpx['pts'] = [];
  const pt = /<(trkpt|rtept)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g; let m: RegExpExecArray | null;
  while ((m = pt.exec(s))) {
    const lat = attr(m[2], 'lat'), lon = attr(m[2], 'lon'); if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const e = m[3] ? /<ele\b[^>]*>([^<]+)<\/ele>/.exec(m[3]) : null; const ele = e ? parseFloat(e[1]) : NaN;
    pts.push([lon, lat, isFinite(ele) ? ele : null]);
  }
  const points: Gpx['points'] = []; const wp = /<wpt\b([^>]*?)(?:\/>|>([\s\S]*?)<\/wpt>)/g;
  while ((m = wp.exec(s))) { const lat = attr(m[1], 'lat'), lon = attr(m[1], 'lon'); if (!isFinite(lat) || !isFinite(lon)) continue; const n = m[2] ? /<name\b[^>]*>([\s\S]*?)<\/name>/.exec(m[2]) : null; points.push({ nom: n ? texte(n[1]) : '', lon, lat }); }
  if (pts.length < 2 && !points.length) return null;
  return { nom: nomM ? texte(nomM[1]).slice(0, 120) : 'Parcours importé', pts, points };
}

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!);
/** GPX d'une trace (lon, lat, altitude, heure en ms) ; `points` : repères nommés. */
export function ecrireGpx(nom: string, pts: { lon: number; lat: number; alt?: number | null; t?: number }[], points: { nom: string; lon: number; lat: number }[] = []): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Tempo" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${esc(nom)}</name><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/</license></copyright></metadata>\n`
    + points.map((w) => `<wpt lat="${w.lat.toFixed(6)}" lon="${w.lon.toFixed(6)}"><name>${esc(w.nom)}</name></wpt>\n`).join('')
    + `<trk><name>${esc(nom)}</name><trkseg>\n${pts.map((p) => `<trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}">${p.alt != null ? `<ele>${Math.round(p.alt)}</ele>` : ''}${p.t ? `<time>${new Date(p.t).toISOString()}</time>` : ''}</trkpt>`).join('\n')}\n</trkseg></trk>\n</gpx>\n`;
}
export const lonLats = (g: Gpx): LonLat[] => g.pts.map((p) => [p[0], p[1]]);
