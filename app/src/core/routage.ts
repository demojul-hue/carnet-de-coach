// Itinéraires et boucles sans réseau, calculés sur le téléphone à partir des voies de la carte hors ligne (couche « roads »
// des cartes Protomaps, données OpenStreetMap). Module pur, testé dans app/test/routage.test.ts (données réelles : Sart-Tilman).
//
// 1. Graphe : chaque sommet des voies devient un nœud (coordonnées identiques = même nœud : deux voies qui se croisent dans
//    OpenStreetMap partagent un sommet). Les tuiles simplifient un peu les tracés : une impasse à moins de 4 m d'une autre voie
//    est raccordée à elle (jonction en T perdue, voie coupée au bord d'une tuile). Les ponts et tunnels ne sont jamais raccordés
//    à ce qu'ils enjambent.
// 2. Coût = longueur × facteur selon le sport et le type de voie (autoroute interdite, grande route évitée à pied, escaliers
//    interdits à vélo…). Règles de terrain de Tempo, pas une norme. Sens unique respecté à vélo seulement.
// 3. A* (heuristique : distance à vol d'oiseau × plus petit facteur), départ et arrivée accrochés à la voie la plus proche
//    (300 m au plus).
// 4. Boucle : triangle départ → A → B → départ, les voies déjà prises coûtent 4 fois plus (pas d'aller-retour sur le même
//    chemin) ; rayon ajusté jusqu'à ±12 % de la distance voulue. Pas d'altitude hors ligne (pas de modèle de terrain).

export type Sport = 'run' | 'bike' | 'hike';
export type LonLat = [number, number];
export interface Voie { pts: LonLat[]; kind: string; detail?: string; pont?: boolean; tunnel?: boolean; sensUnique?: boolean; nom?: string }
interface Arc { vers: number; long: number; cout: number; id: number }
export interface Graphe { lon: Float64Array; lat: Float64Array; arcs: Arc[][]; nArcs: number; sport: Sport; facteurMin: number }
export interface Trajet { pts: LonLat[]; km: number }

const R = 6371008.8;
const rad = Math.PI / 180;
export function dist(a: LonLat, b: LonLat) {
  const dLat = (b[1] - a[1]) * rad, dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Facteur de coût (null = interdit). kind / kind_detail : schéma des cartes Protomaps v4. */
export function facteur(v: Voie, sport: Sport): number | null {
  const k = v.kind, d = v.detail || '';
  if (k === 'highway' || k === 'ferry' || k === 'aerialway' || k === 'rail') return null;
  if (/^(motorway|trunk)/.test(d)) return null;
  if (k === 'major_road') return sport === 'bike' ? 1.4 : 2.2;
  if (k === 'minor_road') return d === 'service' ? 1.3 : sport === 'bike' ? 1 : 1.1;
  if (k === 'path') {
    if (d === 'steps') return sport === 'bike' ? null : 1.6;
    if (sport === 'bike') return d === 'cycleway' ? 0.85 : d === 'track' ? 1.3 : d === 'footway' || d === 'pedestrian' ? 2.5 : d === 'bridleway' ? 3 : 1.8;
    return d === 'cycleway' ? 1.05 : 0.9; // à pied, les chemins sont préférés
  }
  if (k === 'other') return d === 'living_street' || d === 'pedestrian' ? 1 : 1.5;
  return 1.6;
}

const cle = (p: LonLat) => `${p[0].toFixed(7)},${p[1].toFixed(7)}`;

export function graphe(voies: Voie[], sport: Sport): Graphe {
  const idx = new Map<string, number>(); const lon: number[] = [], lat: number[] = [], arcs: Arc[][] = [];
  const pontDe: boolean[] = []; let nArcs = 0, fMin = Infinity;
  const noeud = (p: LonLat, pont: boolean) => { const k = cle(p); let i = idx.get(k); if (i == null) { i = lon.length; idx.set(k, i); lon.push(p[0]); lat.push(p[1]); arcs.push([]); pontDe.push(pont); } else if (!pont) pontDe[i] = false; return i; };
  const ajoute = (a: number, b: number, long: number, cout: number, sens: boolean) => { const id = nArcs++; arcs[a].push({ vers: b, long, cout, id }); if (!sens) arcs[b].push({ vers: a, long, cout, id }); };
  // segments retenus pour le raccordement des impasses
  const segs: { a: number; b: number; pont: boolean; f: number; voie: number }[] = [];
  voies.forEach((v, vi) => {
    const f = facteur(v, sport); if (f == null || v.pts.length < 2) return; fMin = Math.min(fMin, f);
    const pont = !!(v.pont || v.tunnel); const sens = sport === 'bike' && !!v.sensUnique;
    let prev = noeud(v.pts[0], pont);
    for (let i = 1; i < v.pts.length; i++) {
      const cur = noeud(v.pts[i], pont); if (cur === prev) continue;
      const L = dist([lon[prev], lat[prev]], [lon[cur], lat[cur]]); ajoute(prev, cur, L, L * f, sens); segs.push({ a: prev, b: cur, pont, f, voie: vi }); prev = cur;
    }
  });
  // raccordement des impasses (4 m au plus) au segment le plus proche d'une autre voie
  const CELL = 0.0002; const grille = new Map<string, number[]>();
  const cellule = (x: number, y: number) => `${Math.floor(x / CELL)}:${Math.floor(y / CELL)}`;
  segs.forEach((s, i) => {
    const x0 = Math.min(lon[s.a], lon[s.b]), x1 = Math.max(lon[s.a], lon[s.b]), y0 = Math.min(lat[s.a], lat[s.b]), y1 = Math.max(lat[s.a], lat[s.b]);
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) { const k = `${cx}:${cy}`; let l = grille.get(k); if (!l) grille.set(k, (l = [])); l.push(i); }
  });
  const degre = arcs.map((a) => new Set(a.map((x) => x.vers)).size);
  const voieDe = new Map<number, Set<number>>(); segs.forEach((s) => { for (const n of [s.a, s.b]) { let e = voieDe.get(n); if (!e) voieDe.set(n, (e = new Set())); e.add(s.voie); } });
  for (let n = 0; n < lon.length; n++) {
    if (degre[n] !== 1 || pontDe[n]) continue;
    const p: LonLat = [lon[n], lat[n]]; let best: { d: number; s: number; t: number } | null = null; const vu = new Set<number>();
    const [cx, cy] = cellule(p[0], p[1]).split(':').map(Number);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const si of grille.get(`${cx + dx}:${cy + dy}`) || []) {
      if (vu.has(si)) continue; vu.add(si); const s = segs[si]; if (s.pont || s.a === n || s.b === n || voieDe.get(n)?.has(s.voie)) continue;
      const { d, t } = projete(p, [lon[s.a], lat[s.a]], [lon[s.b], lat[s.b]]); if (d < 4 && (!best || d < best.d)) best = { d, s: si, t };
    }
    if (!best) continue;
    const s = segs[best.s]; const cible = best.t < 0.02 ? s.a : best.t > 0.98 ? s.b : null;
    if (cible != null) { ajoute(n, cible, best.d, best.d * s.f, false); continue; }
    // nouveau nœud sur le segment : il est relié aux deux bouts (le segment d'origine reste, ses arcs sont équivalents)
    const q: LonLat = [lon[s.a] + (lon[s.b] - lon[s.a]) * best.t, lat[s.a] + (lat[s.b] - lat[s.a]) * best.t];
    const m = noeud(q, false); const la = dist(q, [lon[s.a], lat[s.a]]), lb = dist(q, [lon[s.b], lat[s.b]]);
    ajoute(s.a, m, la, la * s.f, false); ajoute(m, s.b, lb, lb * s.f, false); ajoute(n, m, best.d, best.d * s.f, false);
  }
  return { lon: Float64Array.from(lon), lat: Float64Array.from(lat), arcs, nArcs, sport, facteurMin: isFinite(fMin) ? fMin : 1 };
}

/** Projection d'un point sur un segment (en mètres, approximation plane locale). t ∈ [0, 1]. */
function projete(p: LonLat, a: LonLat, b: LonLat) {
  const kx = Math.cos(p[1] * rad) * R * rad, ky = R * rad;
  const ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * ky, bx = (b[0] - p[0]) * kx, by = (b[1] - p[1]) * ky;
  const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy;
  const t = L2 ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / L2)) : 0;
  const x = ax + vx * t, y = ay + vy * t; return { d: Math.hypot(x, y), t };
}

/** Point de la voie le plus proche (300 m au plus) : nœud existant ou position sur un arc. */
function accroche(g: Graphe, p: LonLat, max = 300) {
  let best: { d: number; a: number; b: number; t: number; arc: Arc } | null = null;
  const dLat = max / (R * rad), dLon = dLat / Math.cos(p[1] * rad);
  for (let a = 0; a < g.lon.length; a++) {
    if (Math.abs(g.lat[a] - p[1]) > dLat * 3 || Math.abs(g.lon[a] - p[0]) > dLon * 3) continue;
    for (const arc of g.arcs[a]) {
      const r = projete(p, [g.lon[a], g.lat[a]], [g.lon[arc.vers], g.lat[arc.vers]]);
      if (r.d <= max && (!best || r.d < best.d)) best = { d: r.d, a, b: arc.vers, t: r.t, arc };
    }
  }
  return best;
}

class Tas { k: number[] = []; v: number[] = [];
  push(n: number, p: number) { const k = this.k, v = this.v; let i = k.length; k.push(p); v.push(n); while (i > 0) { const j = (i - 1) >> 1; if (k[j] <= p) break; k[i] = k[j]; v[i] = v[j]; i = j; } k[i] = p; v[i] = n; }
  pop() { const k = this.k, v = this.v; const top = v[0]; const lk = k.pop()!, lv = v.pop()!; if (k.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= k.length) break; if (c + 1 < k.length && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = lk; v[i] = lv; } return top; }
  get size() { return this.k.length; } }

/** Plus court chemin (coût) entre deux nœuds ; `penalite` : arcs à éviter (id → multiplicateur). */
function aEtoile(g: Graphe, src: number, dst: number, penalite?: Map<number, number>, limite = 2e6) {
  const n = g.lon.length; const cout = new Float64Array(n).fill(Infinity); const prev = new Int32Array(n).fill(-1); const prevArc = new Int32Array(n).fill(-1); const fini = new Uint8Array(n);
  const cible: LonLat = [g.lon[dst], g.lat[dst]]; const h = (i: number) => dist([g.lon[i], g.lat[i]], cible) * g.facteurMin;
  const tas = new Tas(); cout[src] = 0; tas.push(src, h(src)); let vus = 0;
  while (tas.size) {
    const u = tas.pop(); if (fini[u]) continue; fini[u] = 1; if (u === dst) break; if (++vus > limite) return null;
    for (const a of g.arcs[u]) {
      const c = cout[u] + a.cout * (penalite?.get(a.id) ?? 1);
      if (c < cout[a.vers]) { cout[a.vers] = c; prev[a.vers] = u; prevArc[a.vers] = a.id; tas.push(a.vers, c + h(a.vers)); }
    }
  }
  if (!isFinite(cout[dst])) return null;
  const chemin: number[] = [], ids: number[] = []; for (let u = dst; u !== -1; u = prev[u]) { chemin.push(u); if (prevArc[u] >= 0) ids.push(prevArc[u]); }
  return { chemin: chemin.reverse(), ids };
}

/** Ajoute temporairement un nœud au point accroché (copie légère des listes concernées). */
function avecPoint(g: Graphe, p: LonLat): { g: Graphe; n: number } | null {
  const a = accroche(g, p); if (!a) return null;
  if (a.t < 0.02) return { g, n: a.a }; if (a.t > 0.98) return { g, n: a.b };
  const q: LonLat = [g.lon[a.a] + (g.lon[a.b] - g.lon[a.a]) * a.t, g.lat[a.a] + (g.lat[a.b] - g.lat[a.a]) * a.t];
  const n = g.lon.length; const lon = new Float64Array(n + 1); lon.set(g.lon); lon[n] = q[0]; const lat = new Float64Array(n + 1); lat.set(g.lat); lat[n] = q[1];
  const arcs = g.arcs.slice(); arcs.push([]); const f = a.arc.cout / Math.max(a.arc.long, 1e-9);
  const la = dist(q, [g.lon[a.a], g.lat[a.a]]), lb = dist(q, [g.lon[a.b], g.lat[a.b]]);
  const retour = g.arcs[a.b].some((x) => x.id === a.arc.id && x.vers === a.a); // arc à double sens
  arcs[a.a] = [...arcs[a.a], { vers: n, long: la, cout: la * f, id: a.arc.id }]; arcs[n] = [{ vers: a.b, long: lb, cout: lb * f, id: a.arc.id }];
  if (retour) { arcs[n].push({ vers: a.a, long: la, cout: la * f, id: a.arc.id }); arcs[a.b] = [...arcs[a.b], { vers: n, long: lb, cout: lb * f, id: a.arc.id }]; }
  return { g: { ...g, lon, lat, arcs }, n };
}

function trajetDe(g: Graphe, chemin: number[]): Trajet {
  const pts: LonLat[] = chemin.map((i) => [g.lon[i], g.lat[i]]); let m = 0; for (let i = 1; i < pts.length; i++) m += dist(pts[i - 1], pts[i]);
  return { pts, km: m / 1000 };
}

export function itineraire(g0: Graphe, de: LonLat, a: LonLat): Trajet | null {
  const s = avecPoint(g0, de); if (!s) return null; const t = avecPoint(s.g, a); if (!t) return null;
  const r = aEtoile(t.g, s.n, t.n); if (!r) return null;
  return trajetDe(t.g, r.chemin);
}

/** Point à `m` mètres de `p` dans la direction `cap` (degrés, 0 = nord). */
export function decale(p: LonLat, m: number, cap: number): LonLat {
  const d = m / R, c = cap * rad, la = p[1] * rad, lo = p[0] * rad;
  const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(c));
  const lo2 = lo + Math.atan2(Math.sin(c) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
  return [lo2 / rad, la2 / rad];
}

/** Boucle d'environ `km` depuis `de`, partant vers `cap` (degrés). */
export function boucle(g0: Graphe, de: LonLat, km: number, cap = 0): Trajet | null {
  const s = avecPoint(g0, de); if (!s) return null;
  let rayon = (km * 1000) / (2 * Math.PI) * 1.05; let meilleur: Trajet | null = null;
  for (let essai = 0; essai < 4; essai++) {
    // triangle équilatéral inscrit dans un cercle passant par le départ, centre dans la direction `cap`
    const centre = decale(de, rayon, cap); const A = decale(centre, rayon, cap + 180 + 120), B = decale(centre, rayon, cap + 180 - 120);
    let g = s.g; const pa = avecPoint(g, A); if (!pa) { rayon *= 0.8; continue; } g = pa.g; const pb = avecPoint(g, B); if (!pb) { rayon *= 0.8; continue; } g = pb.g;
    const pen = new Map<number, number>(); const chemin: number[] = []; let ok = true;
    for (const [u, v] of [[s.n, pa.n], [pa.n, pb.n], [pb.n, s.n]]) {
      const r = aEtoile(g, u, v, pen); if (!r) { ok = false; break; }
      r.ids.forEach((id) => pen.set(id, 4)); chemin.push(...(chemin.length ? r.chemin.slice(1) : r.chemin));
    }
    if (!ok) { rayon *= 0.85; continue; }
    const t = trajetDe(g, chemin); if (!meilleur || Math.abs(t.km - km) < Math.abs(meilleur.km - km)) meilleur = t;
    if (Math.abs(t.km - km) / km <= 0.12) break;
    rayon *= Math.max(0.5, Math.min(1.6, km / t.km));
  }
  return meilleur;
}

/** Part de nœuds dans la plus grande composante connexe (contrôle de qualité du graphe). */
export function connexite(g: Graphe) {
  const n = g.lon.length; const comp = new Int32Array(n).fill(-1); let best = 0, c = 0;
  for (let i = 0; i < n; i++) { if (comp[i] >= 0) continue; let taille = 0; const pile = [i]; comp[i] = c;
    while (pile.length) { const u = pile.pop()!; taille++; for (const a of g.arcs[u]) if (comp[a.vers] < 0) { comp[a.vers] = c; pile.push(a.vers); } }
    best = Math.max(best, taille); c++; }
  return n ? best / n : 0;
}
