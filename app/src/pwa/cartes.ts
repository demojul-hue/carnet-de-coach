// Cartes hors ligne (onglet Parcours). Deux sortes de cartes sur le téléphone, lues de la même façon :
// - les **zones** : n'importe où dans le monde, autour de ma position ou la zone affichée. Le téléphone lit le répertoire
//   de la carte du monde de Protomaps par le relais du serveur (worker/src/cartes.js), calcule les morceaux utiles
//   (core/zones.ts), puis les copie (blocs de 8 Mio au plus), avec le relief (Terrain Tiles) de la zone. Reprise après
//   coupure, mise à jour, suppression.
// - les **régions** téléchargées avant (fichiers PMTiles entiers, novembre 2026) : toujours lues, plus proposées.
// Tout est dans la base IndexedDB « tempo-cartes », à part des sauvegardes. Rien de ce qu'on regarde n'est envoyé :
// le serveur ne voit que des plages d'octets de la carte du monde et des numéros de tuiles de relief.
import { PMTiles, FileSource, type Source, type Header } from 'pmtiles';
import { voiesDe } from '../core/tuiles';
import { graphe, type Graphe, type Sport } from '../core/routage';
import { idsDe, plagesZone, fusionne, SourceLocale, tuile, nbTuiles, type Bbox, type Plage } from '../core/zones';
import { decodeTerrarium, Z_RELIEF, type Grille } from '../core/relief';
import { srvBase } from './sync';

export interface Carte { id: string; nom: string; bbox: Bbox; maxzoom: number; taille: number; complete: boolean; type: 'zone' | 'region'; date: number; build?: string; avance?: number }
interface ZoneMeta { id: string; nom: string; bbox: Bbox; maxzoom: number; build: string; date: number; blocs: (Plage & { ok?: boolean })[]; relief: [number, number, number][]; reliefOk: number; taille: number; complete: boolean }
interface RegionMeta { id: string; nom: string; bbox: Bbox; maxzoom: number; taille: number; donnees: string; complete: boolean; parts: number[] }

const BASE = 'tempo-cartes'; let dbp: Promise<IDBDatabase> | null = null;
function db() {
  return (dbp ??= new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 3);
    r.onupgradeneeded = () => { const d = r.result; for (const s of ['parts', 'meta', 'zones', 'blocs', 'relief', 'parcours']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); };
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); r.onblocked = () => ko(new Error('Ferme les autres onglets de Tempo pour mettre à jour les cartes.'));
  }));
}
export async function op<T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const d = await db(); return new Promise((ok, ko) => { const t = d.transaction(store, mode); const r = f(t.objectStore(store)); t.oncomplete = () => ok(r ? (r as IDBRequest<T>).result : (undefined as T)); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error); });
}
const prefixe = (id: string) => IDBKeyRange.bound(`${id}/`, `${id}/￿`);
const base = () => srvBase() || '';

/* ------------------------------------------------------------------ liste */
export async function cartes(): Promise<Carte[]> {
  const z = await op<ZoneMeta[]>('zones', 'readonly', (s) => s.getAll()).catch(() => [] as ZoneMeta[]);
  const r = await op<RegionMeta[]>('meta', 'readonly', (s) => s.getAll()).catch(() => [] as RegionMeta[]);
  return [
    ...z.map((m) => ({ id: m.id, nom: m.nom, bbox: m.bbox, maxzoom: m.maxzoom, taille: m.taille, complete: m.complete, type: 'zone' as const, date: m.date, build: m.build, avance: (m.blocs.filter((b) => b.ok).length + m.reliefOk) / Math.max(1, m.blocs.length + m.relief.length) })),
    ...r.map((m) => ({ id: m.id, nom: m.nom, bbox: m.bbox, maxzoom: m.maxzoom ?? 14, taille: m.taille, complete: m.complete, type: 'region' as const, date: Date.parse(`${(m.donnees || '20261101').slice(0, 4)}-${(m.donnees || '20261101').slice(4, 6)}-${(m.donnees || '20261101').slice(6, 8)}`) })),
  ].sort((a, b) => b.date - a.date);
}

/* ------------------------------------------------------------------ préparation d'une zone (en ligne) */
function sourceReseau(build: string): Source {
  return { getKey: () => `planete-${build}`, getBytes: async (off, len, signal) => {
    const r = await fetch(`${base()}/cartes/planete/${build}`, { headers: { Range: `bytes=${off}-${off + len - 1}` }, signal, cache: 'no-store' });
    if (r.status === 410) throw new Error('La carte du monde vient d’être mise à jour : relance le téléchargement.');
    if (!r.ok) throw new Error(`Carte du monde indisponible (${r.status}).`);
    return { data: await r.arrayBuffer() };
  } };
}
export interface Preparation { bbox: Bbox; maxzoom: number; build: string; blocs: Plage[]; relief: [number, number, number][]; taille: number; tuiles: number }
const RELIEF_KO = 110 * 1024; // taille moyenne d'une tuile de relief (pour l'estimation)

/** Calcule ce qu'il faut copier pour une zone (quelques petites requêtes) : taille annoncée avant le téléchargement. */
export async function preparer(bbox: Bbox, maxzoom = 15, signal?: AbortSignal): Promise<Preparation> {
  if (nbTuiles(bbox, maxzoom) > 12000) throw new Error('Zone trop grande : réduis-la (60 km de côté au plus).');
  const s = await fetch(`${base()}/cartes/source`, { signal, cache: 'no-store' }); if (!s.ok) throw new Error('Serveur des cartes injoignable : il faut du réseau pour télécharger une zone.');
  const { build } = await s.json(); const pm = new PMTiles(sourceReseau(build)); const h: Header = await pm.getHeader();
  const z = Math.min(maxzoom, h.maxZoom);
  const p = await plagesZone(h, (o, l) => pm.cache.getDirectory(pm.source, o, l, h), idsDe(bbox, z));
  const blocs = fusionne([{ off: 0, len: 16384 }, { off: h.jsonMetadataOffset, len: h.jsonMetadataLength }, ...p.reps, ...p.tuiles]);
  const relief: [number, number, number][] = [];
  for (let zr = 8; zr <= Z_RELIEF; zr++) { const [x0, y0] = tuile(bbox[0], bbox[3], zr), [x1, y1] = tuile(bbox[2], bbox[1], zr); for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) relief.push([zr, x, y]); }
  return { bbox, maxzoom: z, build, blocs, relief, taille: blocs.reduce((t, b) => t + b.len, 0) + relief.length * RELIEF_KO, tuiles: p.n };
}

/* ------------------------------------------------------------------ téléchargement (reprise après coupure) */
export async function telechargerZone(prep: Preparation | null, nom: string, id: string | null, progres: (f: number) => void, signal?: AbortSignal): Promise<string> {
  try { await navigator.storage?.persist?.(); } catch { /* sans persistance, le navigateur peut libérer la place s'il en manque */ }
  let m: ZoneMeta | undefined = id ? await op<ZoneMeta | undefined>('zones', 'readonly', (s) => s.get(id)) : undefined;
  if (!m) {
    if (!prep) throw new Error('Zone inconnue.'); prep = JSON.parse(JSON.stringify(prep)) as Preparation;
    const est = await navigator.storage?.estimate?.().catch(() => null);
    if (est && est.quota && est.usage != null && est.quota - est.usage < prep.taille * 1.15) throw new Error('Pas assez de place sur le téléphone pour cette zone.');
    m = { id: id || `z${Date.now().toString(36)}`, nom, bbox: prep.bbox, maxzoom: prep.maxzoom, build: prep.build, date: Date.now(), blocs: prep.blocs, relief: prep.relief, reliefOk: 0, taille: prep.taille, complete: false };
    await op('zones', 'readwrite', (s) => s.put(m, m!.id));
  }
  const total = m.blocs.length + m.relief.length; const avance = () => progres((m!.blocs.filter((b) => b.ok).length + m!.reliefOk) / total);
  avance();
  const src = sourceReseau(m.build);
  for (const b of m.blocs) {
    if (b.ok) continue;
    let data: ArrayBuffer | null = null;
    for (let essai = 0; essai < 3 && !data; essai++) {
      try { data = (await src.getBytes(b.off, b.len, signal)).data; if (data.byteLength !== b.len && b.off !== 0) throw new Error('morceau incomplet'); }
      catch (e) { if (signal?.aborted || /mise à jour/.test((e as Error).message)) throw e; if (essai === 2) throw new Error('Téléchargement interrompu : touche « Reprendre », il repartira où il s’est arrêté.'); data = null; }
    }
    await op('blocs', 'readwrite', (s) => s.put(new Blob([data!]), `${m!.id}/${b.off}`)); b.ok = true;
    await op('zones', 'readwrite', (s) => s.put(m, m!.id)); avance();
  }
  // relief : facultatif (une tuile manquante ne bloque pas la carte)
  for (let i = m.reliefOk; i < m.relief.length; i++) {
    if (signal?.aborted) throw new DOMException('Arrêt', 'AbortError');
    const [z, x, y] = m.relief[i];
    try { const r = await fetch(`${base()}/cartes/relief/${z}/${x}/${y}.png`, { signal }); if (r.ok) { const bl = await r.blob(); await op('relief', 'readwrite', (s) => s.put(bl, `${m!.id}/${z}/${x}/${y}`)); } }
    catch (e) { if (signal?.aborted) throw e; }
    m.reliefOk = i + 1; if (i % 8 === 7 || i === m.relief.length - 1) await op('zones', 'readwrite', (s) => s.put(m, m!.id)); avance();
  }
  m.complete = true; m.taille = await tailleReelle(m); await op('zones', 'readwrite', (s) => s.put(m, m!.id));
  lecteurs.delete(m.id); graphes.clear(); completes = null; return m.id;
}
async function tailleReelle(m: ZoneMeta) { const bl = await op<Blob[]>('relief', 'readonly', (s) => s.getAll(prefixe(m.id))).catch(() => [] as Blob[]); return m.blocs.reduce((t, b) => t + b.len, 0) + bl.reduce((t, b) => t + b.size, 0); }

export async function renommer(id: string, nom: string) { const m = await op<ZoneMeta | undefined>('zones', 'readonly', (s) => s.get(id)); if (m) { m.nom = nom.slice(0, 60) || m.nom; await op('zones', 'readwrite', (s) => s.put(m, id)); } }

export async function supprimer(c: Pick<Carte, 'id' | 'type'>) {
  if (c.type === 'zone') { for (const s of ['blocs', 'relief']) await op(s, 'readwrite', (st) => st.delete(prefixe(c.id))); await op('zones', 'readwrite', (s) => s.delete(c.id)); }
  else { await op('parts', 'readwrite', (s) => s.delete(prefixe(c.id))); await op('meta', 'readwrite', (s) => s.delete(c.id)); }
  lecteurs.delete(c.id); graphes.clear(); reliefCache.clear(); completes = null; zonesRelief = null;
}

/* ------------------------------------------------------------------ lecture */
const lecteurs = new Map<string, Promise<PMTiles>>();
export function lecteur(c: Carte): Promise<PMTiles> {
  let p = lecteurs.get(c.id);
  if (!p) {
    p = (async () => {
      if (c.type === 'region') {
        const m = await op<RegionMeta>('meta', 'readonly', (s) => s.get(c.id)); const blobs: Blob[] = [];
        for (const n of [...m.parts].sort((a, b) => a - b)) blobs.push(await op<Blob>('parts', 'readonly', (s) => s.get(`${c.id}/${n}`)));
        return new PMTiles(new FileSource(new File(blobs, `${c.id}.pmtiles`)));
      }
      const m = await op<ZoneMeta>('zones', 'readonly', (s) => s.get(c.id)); const blobs = new Map<number, Promise<Blob>>();
      const blob = (off: number) => { let b = blobs.get(off); if (!b) blobs.set(off, (b = op<Blob>('blocs', 'readonly', (s) => s.get(`${c.id}/${off}`)))); return b; };
      return new PMTiles(new SourceLocale(c.id, m.blocs.filter((b) => b.ok).map((b) => ({ off: b.off, len: b.len, lire: async (a: number, z: number) => (await blob(b.off)).slice(a, z).arrayBuffer() }))));
    })();
    lecteurs.set(c.id, p);
  }
  return p;
}

const dedans = (b: Bbox, lon: number, lat: number) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3];
/** Carte complète qui contient tous ces points (lon, lat) ; la plus récente d'abord. */
export async function cartePour(...pts: [number, number][]) { return (await cartes()).find((m) => m.complete && pts.every(([lon, lat]) => dedans(m.bbox, lon, lat))) ?? null; }

const graphes = new Map<string, Graphe>();
/** Graphe des voies d'une zone de calcul (gardé pour les calculs suivants au même endroit). */
export async function grapheZone(c: Carte, zone: Bbox, sport: Sport) {
  const z: Bbox = [Math.max(zone[0], c.bbox[0]), Math.max(zone[1], c.bbox[1]), Math.min(zone[2], c.bbox[2]), Math.min(zone[3], c.bbox[3])];
  const k = `${c.id}|${sport}|${z.map((x) => x.toFixed(3)).join(',')}`; const g = graphes.get(k); if (g) return g;
  const voies = await voiesDe(await lecteur(c), z, 1600); const ng = graphe(voies, sport);
  if (graphes.size > 3) graphes.clear(); graphes.set(k, ng); return ng;
}

/* ------------------------------------------------------------------ relief : copie locale d'abord, réseau sinon */
const reliefCache = new Map<string, Promise<Grille | null>>();
async function decodePng(b: Blob): Promise<Grille | null> {
  try {
    const im = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' } as ImageBitmapOptions);
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
    const ctx = (c as HTMLCanvasElement).getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D; ctx.drawImage(im, 0, 0);
    return decodeTerrarium(ctx.getImageData(0, 0, 256, 256).data);
  } catch { return null; }
}
let zonesRelief: { id: string; bbox: Bbox }[] | null = null;
export function oublieRelief() { zonesRelief = null; reliefCache.clear(); }
export function lireRelief(z: number, x: number, y: number): Promise<Grille | null> {
  const k = `${z}/${x}/${y}`; let p = reliefCache.get(k);
  if (!p) {
    p = (async () => {
      zonesRelief ??= (await cartes()).filter((c) => c.type === 'zone').map((c) => ({ id: c.id, bbox: c.bbox }));
      for (const zr of zonesRelief) { const b = await op<Blob | undefined>('relief', 'readonly', (s) => s.get(`${zr.id}/${k}`)).catch(() => undefined); if (b) return decodePng(b); }
      if (!navigator.onLine) return null;
      try { const r = await fetch(`${base()}/cartes/relief/${k}.png`); return r.ok ? decodePng(await r.blob()) : null; } catch { return null; }
    })();
    if (reliefCache.size > 200) reliefCache.clear(); reliefCache.set(k, p);
  }
  return p;
}

/* ------------------------------------------------------------------ tuiles pour le moteur de carte (MapLibre) */
// Une tuile vectorielle vient d'une carte téléchargée qui la contient ; sinon, avec du réseau, de la carte du monde (lue par
// le relais du serveur, tuile par tuile) ; sinon, rien (zone blanche, la carte le signale).
let planete: Promise<PMTiles | null> | null = null;
function planeteEnLigne(): Promise<PMTiles | null> {
  if (!planete) planete = (async () => {
    try { const r = await fetch(`${base()}/cartes/source`, { cache: 'no-store' }); if (!r.ok) throw new Error(); const { build } = await r.json(); return new PMTiles(sourceReseau(build)); }
    catch { planete = null; return null; }
  })();
  return planete;
}
const bboxTuile = (z: number, x: number, y: number): Bbox => { const n = 2 ** z; const lat = (t: number) => Math.atan(Math.sinh(Math.PI * (1 - (2 * t) / n))) * 180 / Math.PI; return [(x / n) * 360 - 180, lat(y + 1), ((x + 1) / n) * 360 - 180, lat(y)]; };
const coupe = (a: Bbox, b: Bbox) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
let completes: Carte[] | null = null;
export function oublieCartes() { completes = null; }
export async function tuileVectorielle(z: number, x: number, y: number): Promise<ArrayBuffer | null> {
  completes ??= (await cartes().catch(() => [] as Carte[])).filter((c) => c.complete);
  const b = bboxTuile(z, x, y);
  for (const c of completes) if (z <= c.maxzoom && coupe(b, c.bbox)) { const r = await (await lecteur(c)).getZxy(z, x, y).catch(() => undefined); if (r) return r.data; }
  if (!navigator.onLine) return null;
  const p = await planeteEnLigne(); if (!p) return null;
  const r = await p.getZxy(z, x, y).catch(() => undefined); return r ? r.data : null;
}
/** Tuile d'altitude (PNG Terrarium) : copie locale d'abord, réseau sinon. */
export async function tuileRelief(z: number, x: number, y: number): Promise<ArrayBuffer | null> {
  zonesRelief ??= (await cartes()).filter((c) => c.type === 'zone').map((c) => ({ id: c.id, bbox: c.bbox }));
  for (const zr of zonesRelief) { const b = await op<Blob | undefined>('relief', 'readonly', (s) => s.get(`${zr.id}/${z}/${x}/${y}`)).catch(() => undefined); if (b) return b.arrayBuffer(); }
  if (!navigator.onLine) return null;
  try { const r = await fetch(`${base()}/cartes/relief/${z}/${x}/${y}.png`); return r.ok ? r.arrayBuffer() : null; } catch { return null; }
}
