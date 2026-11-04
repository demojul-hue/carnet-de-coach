// Zones hors ligne : copie, depuis la carte du monde (une archive PMTiles de 120 Go, lue par plages d'octets), des seuls
// morceaux utiles à une zone (rectangle choisi ou autour de la position), comme le fait `pmtiles extract`. Module pur,
// testé dans app/test/zones.test.ts avec l'échantillon de Sart-Tilman dans le rôle de la carte du monde.
//  1. tuiles de la zone pour chaque niveau de zoom (0 → zoom maximal) ;
//  2. parcours des répertoires de l'archive (racine, puis feuilles utiles seulement) ;
//  3. plages d'octets des tuiles, triées et fusionnées (trous de 64 Kio au plus, blocs de 8 Mio au plus) : quelques dizaines
//     de requêtes au lieu de milliers ;
//  4. sur le téléphone, une « source » locale sert à la bibliothèque PMTiles exactement les octets copiés : la carte et le
//     routage lisent la zone comme s'ils lisaient la carte du monde.
import { zxyToTileId, type Entry, type Header, type Source, type RangeResponse } from 'pmtiles';

export type Bbox = [number, number, number, number]; // minLon, minLat, maxLon, maxLat
export interface Plage { off: number; len: number }

const R = 6371008.8;
export function tuile(lon: number, lat: number, z: number): [number, number] {
  const n = 2 ** z; const l = Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180;
  return [Math.min(n - 1, Math.max(0, Math.floor(((lon + 180) / 360) * n))), Math.min(n - 1, Math.max(0, Math.floor((0.5 - Math.log(Math.tan(Math.PI / 4 + l / 2)) / (2 * Math.PI)) * n)))];
}
/** Rectangle autour d'un point, `km` de chaque côté. */
export function autour(lon: number, lat: number, km: number): Bbox {
  const dLat = (km * 1000) / R * 180 / Math.PI, dLon = dLat / Math.cos(lat * Math.PI / 180);
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
}
export function nbTuiles(b: Bbox, zMax: number, zMin = 0) {
  let n = 0; for (let z = zMin; z <= zMax; z++) { const [x0, y0] = tuile(b[0], b[3], z), [x1, y1] = tuile(b[2], b[1], z); n += (x1 - x0 + 1) * (y1 - y0 + 1); } return n;
}
/** Identifiants de tuiles (Hilbert) de la zone, triés. */
export function idsDe(b: Bbox, zMax: number, zMin = 0): number[] {
  const ids: number[] = [];
  for (let z = zMin; z <= zMax; z++) { const [x0, y0] = tuile(b[0], b[3], z), [x1, y1] = tuile(b[2], b[1], z); for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) ids.push(zxyToTileId(z, x, y)); }
  return ids.sort((a, b) => a - b);
}

/** Entrée qui couvre `id` (la plus grande tileId ≤ id), comme findTile mais sans vérifier la longueur de série. */
function entreeDe(e: Entry[], id: number): Entry | null {
  let lo = 0, hi = e.length - 1, best = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (e[m].tileId <= id) { best = m; lo = m + 1; } else hi = m - 1; }
  return best < 0 ? null : e[best];
}

/** Plages nécessaires : répertoires visités (déjà lus par `lireRep`) et données des tuiles de la zone. */
export async function plagesZone(header: Header, lireRep: (off: number, len: number) => Promise<Entry[]>, ids: number[]): Promise<{ reps: Plage[]; tuiles: Plage[]; n: number }> {
  const reps: Plage[] = [{ off: header.rootDirectoryOffset, len: header.rootDirectoryLength }]; const tuiles: Plage[] = []; let n = 0;
  async function visite(entrees: Entry[], liste: number[], profondeur: number) {
    if (profondeur > 4) return; const feuilles = new Map<Entry, number[]>();
    for (const id of liste) {
      const e = entreeDe(entrees, id); if (!e) continue;
      if (e.runLength > 0) { if (id < e.tileId + e.runLength) { tuiles.push({ off: header.tileDataOffset + e.offset, len: e.length }); n++; } }
      else { let l = feuilles.get(e); if (!l) feuilles.set(e, (l = [])); l.push(id); }
    }
    for (const [e, l] of feuilles) { const off = header.leafDirectoryOffset + e.offset; reps.push({ off, len: e.length }); await visite(await lireRep(off, e.length), l, profondeur + 1); }
  }
  await visite(await lireRep(header.rootDirectoryOffset, header.rootDirectoryLength), ids, 0);
  return { reps, tuiles, n };
}

/** Fusionne des plages (trous ≤ `trou`, blocs ≤ `max`). */
export function fusionne(p: Plage[], trou = 65536, max = 8 * 1024 * 1024): Plage[] {
  const s = p.filter((x) => x.len > 0).sort((a, b) => a.off - b.off); const out: Plage[] = [];
  for (const x of s) {
    const d = out[out.length - 1];
    if (d && x.off <= d.off + d.len + trou && Math.max(d.off + d.len, x.off + x.len) - d.off <= max) d.len = Math.max(d.len, x.off + x.len - d.off);
    else out.push({ off: x.off, len: x.len });
  }
  return out;
}

export interface Bloc { off: number; len: number; lire: (a: number, b: number) => Promise<ArrayBuffer> }
/** Source PMTiles locale : sert des octets à partir de blocs copiés ; hors des blocs, erreur « hors zone ». */
export class SourceLocale implements Source {
  private blocs: Bloc[]; private cle: string; private etag?: string;
  constructor(cle: string, blocs: Bloc[], etag?: string) { this.cle = cle; this.etag = etag; this.blocs = blocs.slice().sort((a, b) => a.off - b.off); }
  getKey() { return this.cle; }
  async getBytes(offset: number, length: number): Promise<RangeResponse> {
    const b = this.blocs; let lo = 0, hi = b.length - 1, k = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (b[m].off <= offset) { k = m; lo = m + 1; } else hi = m - 1; }
    // l'en-tête est lu par blocs de 16 Kio même si l'archive est plus petite : on rend ce qu'on a
    if (k < 0 || offset >= b[k].off + b[k].len) throw new Error('hors zone');
    const fin = Math.min(offset + length, b[k].off + b[k].len); if (fin < offset + length && offset !== 0) throw new Error('hors zone');
    return { data: await b[k].lire(offset - b[k].off, fin - b[k].off), etag: this.etag };
  }
}
