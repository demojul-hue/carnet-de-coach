// Cartes hors ligne, comme une appli de cartes de voyage : on télécharge une région (fichier PMTiles en morceaux de 24 Mio,
// servis par le serveur de l'appli, voir scripts/cartes/build.mjs), elle reste sur le téléphone (IndexedDB, base à part
// « tempo-cartes », hors des sauvegardes) et sert à la fois à afficher la carte et à calculer itinéraires et boucles sans
// réseau (core/tuiles.ts, core/routage.ts). Chaque morceau est vérifié (SHA-256) ; un téléchargement interrompu reprend où
// il s'est arrêté.
import { PMTiles, FileSource } from 'pmtiles';
import { voiesDe } from '../core/tuiles';
import { graphe, type Graphe, type Sport } from '../core/routage';

export interface Part { n: number; taille: number; sha256: string }
export interface Region { id: string; nom: string; bbox: [number, number, number, number]; maxzoom: number; taille: number; sha256: string; parts: Part[] }
export interface Catalogue { donnees: string; source: string; regions: Region[] }
export interface Installee { id: string; nom: string; bbox: [number, number, number, number]; maxzoom: number; taille: number; donnees: string; sha256: string; complete: boolean; parts: number[] }

const BASE = 'tempo-cartes'; let dbp: Promise<IDBDatabase> | null = null;
function db() {
  return (dbp ??= new Promise((ok, ko) => { const r = indexedDB.open(BASE, 1); r.onupgradeneeded = () => { r.result.createObjectStore('parts'); r.result.createObjectStore('meta'); }; r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }));
}
async function op<T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const d = await db(); return new Promise((ok, ko) => { const t = d.transaction(store, mode); const r = f(t.objectStore(store)); t.oncomplete = () => ok(r ? (r as IDBRequest<T>).result : (undefined as T)); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error); });
}

/** Catalogue des régions (copie gardée pour l'affichage hors ligne). */
export async function catalogue(): Promise<Catalogue | null> {
  try { const r = await fetch('cartes/index.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(String(r.status)); const c = await r.json(); try { localStorage.setItem('coach-cartes-cat', JSON.stringify(c)); } catch { /* plein */ } return c; }
  catch { try { return JSON.parse(localStorage.getItem('coach-cartes-cat') || 'null'); } catch { return null; } }
}

export const installees = (): Promise<Installee[]> => op<Installee[]>('meta', 'readonly', (s) => s.getAll());

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Télécharge (ou termine) une région. `progres(octets reçus, total)`. */
export async function telecharger(r: Region, donnees: string, progres: (fait: number, total: number) => void, signal?: AbortSignal) {
  r = JSON.parse(JSON.stringify(r)); // copie simple (l'interface peut passer un objet réactif, que IndexedDB ne sait pas copier)
  try { await navigator.storage?.persist?.(); } catch { /* pas grave : le navigateur peut alors libérer la place s'il en manque */ }
  const est = await navigator.storage?.estimate?.().catch(() => null);
  if (est && est.quota && est.usage != null && est.quota - est.usage < r.taille * 1.1) throw new Error('Pas assez de place sur le téléphone pour cette carte.');
  let m = (await op<Installee | undefined>('meta', 'readonly', (s) => s.get(r.id)));
  if (!m || m.sha256 !== r.sha256) { if (m) await supprimer(r.id); m = { id: r.id, nom: r.nom, bbox: r.bbox, maxzoom: r.maxzoom, taille: r.taille, donnees, sha256: r.sha256, complete: false, parts: [] }; await op('meta', 'readwrite', (s) => s.put(m, r.id)); }
  let fait = r.parts.filter((p) => m!.parts.includes(p.n)).reduce((s, p) => s + p.taille, 0); progres(fait, r.taille);
  for (const p of r.parts) {
    if (m.parts.includes(p.n)) continue;
    let buf: ArrayBuffer | null = null;
    for (let essai = 0; essai < 3 && !buf; essai++) {
      try {
        const res = await fetch(`cartes/${r.id}/${p.n}.bin`, { signal, cache: 'no-store' }); if (!res.ok) throw new Error(`Erreur ${res.status}`);
        const b = await res.arrayBuffer(); if (hex(await crypto.subtle.digest('SHA-256', b)) !== p.sha256) throw new Error('morceau abîmé');
        buf = b;
      } catch (e) { if (signal?.aborted) throw e; if (essai === 2) throw new Error('Téléchargement interrompu : réessaie, il reprendra où il s’est arrêté.'); }
    }
    await op('parts', 'readwrite', (s) => s.put(new Blob([buf!]), `${r.id}/${p.n}`));
    m.parts.push(p.n); m.complete = m.parts.length === r.parts.length; await op('meta', 'readwrite', (s) => s.put(m, r.id));
    fait += p.taille; progres(fait, r.taille);
  }
  lecteurs.delete(r.id); return m;
}

export async function supprimer(id: string) {
  const m = await op<Installee | undefined>('meta', 'readonly', (s) => s.get(id));
  for (const n of m?.parts ?? []) await op('parts', 'readwrite', (s) => s.delete(`${id}/${n}`));
  await op('meta', 'readwrite', (s) => s.delete(id)); lecteurs.delete(id); graphes.clear();
}

const lecteurs = new Map<string, Promise<PMTiles>>();
/** Lecteur PMTiles d'une région installée (fichier recomposé à partir des morceaux, sans copie en mémoire). */
export function lecteur(m: Installee): Promise<PMTiles> {
  let p = lecteurs.get(m.id);
  if (!p) {
    p = (async () => {
      const blobs: Blob[] = []; for (const n of [...m.parts].sort((a, b) => a - b)) blobs.push(await op<Blob>('parts', 'readonly', (s) => s.get(`${m.id}/${n}`)));
      return new PMTiles(new FileSource(new File(blobs, `${m.id}.pmtiles`)));
    })(); lecteurs.set(m.id, p);
  }
  return p;
}

const dedans = (b: [number, number, number, number], lon: number, lat: number) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3];
/** Région installée et complète qui contient tous ces points (lon, lat). */
export async function regionPour(...pts: [number, number][]) {
  return (await installees()).find((m) => m.complete && pts.every(([lon, lat]) => dedans(m.bbox, lon, lat))) ?? null;
}

const graphes = new Map<string, Graphe>();
/** Graphe routier d'une zone (gardé pour les calculs suivants dans la même zone). */
export async function grapheZone(m: Installee, zone: [number, number, number, number], sport: Sport) {
  const z: [number, number, number, number] = [Math.max(zone[0], m.bbox[0]), Math.max(zone[1], m.bbox[1]), Math.min(zone[2], m.bbox[2]), Math.min(zone[3], m.bbox[3])];
  const k = `${m.id}|${sport}|${z.map((x) => x.toFixed(3)).join(',')}`; const g = graphes.get(k); if (g) return g;
  const voies = await voiesDe(await lecteur(m), z, 900); const ng = graphe(voies, sport);
  if (graphes.size > 3) graphes.clear(); graphes.set(k, ng); return ng;
}
