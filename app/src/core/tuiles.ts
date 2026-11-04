// Lecture des voies d'une carte hors ligne (PMTiles, schéma Protomaps v4, couche « roads ») pour le routage : tuiles du niveau
// de zoom le plus fin qui couvrent une zone, lignes découpées exactement au bord de chaque tuile (coordonnées entières du
// monde : un même sommet a la même valeur dans deux tuiles voisines). Module pur, testé avec app/test/routage.test.ts.
import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import type { LonLat, Voie } from './routage';

export interface Lecteur { getZxy(z: number, x: number, y: number): Promise<{ data: ArrayBuffer } | undefined>; getHeader(): Promise<{ maxZoom: number; minLon: number; minLat: number; maxLon: number; maxLat: number }> }

const tuileDe = (lon: number, lat: number, z: number) => { const n = 2 ** z; const x = ((lon + 180) / 360) * n; const s = Math.sin(lat * Math.PI / 180); const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n; return [x, y]; };
const lonLatDe = (wx: number, wy: number, N: number): LonLat => [(wx / N) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * wy) / N))) * 180) / Math.PI];

/** Découpe un polyligne (coordonnées entières) au carré [x0, x1] × [y0, y1] (Liang-Barsky segment par segment). */
function decoupe(pts: number[][], x0: number, y0: number, x1: number, y1: number): number[][][] {
  const out: number[][][] = []; let cur: number[][] = [];
  const fin = () => { if (cur.length > 1) out.push(cur); cur = []; };
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; const dx = bx - ax, dy = by - ay; let t0 = 0, t1 = 1; let dedans = true;
    for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
      if (p === 0) { if (q < 0) { dedans = false; break; } continue; }
      const r = q / p; if (p < 0) { if (r > t1) { dedans = false; break; } if (r > t0) t0 = r; } else { if (r < t0) { dedans = false; break; } if (r < t1) t1 = r; }
    }
    if (!dedans) { fin(); continue; }
    const A = t0 === 0 ? [ax, ay] : [ax + dx * t0, ay + dy * t0], B = t1 === 1 ? [bx, by] : [ax + dx * t1, ay + dy * t1];
    if (!cur.length || cur[cur.length - 1][0] !== A[0] || cur[cur.length - 1][1] !== A[1]) { fin(); cur.push(A); }
    cur.push(B); if (t1 < 1) fin();
  }
  fin(); return out;
}

/** Voies de la zone [minLon, minLat, maxLon, maxLat] ; au plus `maxTuiles` tuiles (sinon erreur : zone trop grande). */
export async function voiesDe(lecteur: Lecteur, zone: [number, number, number, number], maxTuiles = 400): Promise<Voie[]> {
  const h = await lecteur.getHeader(); const z = h.maxZoom;
  const [ax, ay] = tuileDe(zone[0], zone[3], z), [bx, by] = tuileDe(zone[2], zone[1], z);
  const X0 = Math.floor(ax), X1 = Math.floor(bx), Y0 = Math.floor(ay), Y1 = Math.floor(by);
  if ((X1 - X0 + 1) * (Y1 - Y0 + 1) > maxTuiles) throw new Error('zone trop grande');
  const voies: Voie[] = []; const taches: Promise<void>[] = [];
  for (let x = X0; x <= X1; x++) for (let y = Y0; y <= Y1; y++) taches.push((async () => {
    const r = await lecteur.getZxy(z, x, y).catch(() => undefined); if (!r) return; // hors de la zone copiée : rien
    const L = new VectorTile(new Pbf(new Uint8Array(r.data))).layers.roads; if (!L) return;
    const E = L.extent, N = 2 ** z * E;
    for (let i = 0; i < L.length; i++) {
      const f = L.feature(i); if (f.type !== 2) continue; const p = f.properties;
      for (const ligne of f.loadGeometry()) {
        const w = ligne.map((q) => [x * E + q.x, y * E + q.y]);
        for (const morceau of decoupe(w, x * E, y * E, (x + 1) * E, (y + 1) * E))
          voies.push({ pts: morceau.map(([wx, wy]) => lonLatDe(wx, wy, N)), kind: String(p.kind ?? ''), detail: p.kind_detail != null ? String(p.kind_detail) : undefined, pont: !!p.is_bridge, tunnel: !!p.is_tunnel, sensUnique: p.oneway === 'yes' || p.oneway === true, nom: p.name != null ? String(p.name) : undefined });
      }
    }
  })());
  await Promise.all(taches); return voies;
}
