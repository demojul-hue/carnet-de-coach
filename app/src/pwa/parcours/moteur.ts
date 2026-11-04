// Moteur de carte 3D (MapLibre GL, fichier vendor/maplibre-gl.js chargé à la première ouverture de l'onglet Parcours) :
// style de la carte Protomaps (clair ou sombre, noms en français), sentiers mis en valeur, ombrage et relief 3D.
// Les tuiles passent par deux protocoles maison : « tempo:// » (carte vectorielle, cartes téléchargées d'abord, réseau
// sinon) et « relief:// » (altitudes Terrarium, idem). Rien ne part vers des serveurs de tuiles tiers.
import { layers, namedFlavor } from '@protomaps/basemaps';
import type { StyleSpecification, LayerSpecification } from 'maplibre-gl';
import { tuileVectorielle, tuileRelief } from '../cartes';

type ML = typeof import('maplibre-gl');
export const ml = () => (window as unknown as { maplibregl?: ML }).maplibregl!;

let charge: Promise<ML> | null = null;
/** Charge le moteur (script et feuille de styles), une fois. */
export function chargerMoteur(): Promise<ML> {
  return (charge ??= new Promise((ok, ko) => {
    if ((window as unknown as { maplibregl?: ML }).maplibregl) { proto(); return ok(ml()); }
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/maplibre-gl.css'; document.head.appendChild(css);
    const s = document.createElement('script'); s.src = 'vendor/maplibre-gl.js';
    s.onload = () => { proto(); ok(ml()); }; s.onerror = () => { charge = null; ko(new Error('Moteur de carte introuvable : ouvre l’onglet une fois avec du réseau.')); };
    document.head.appendChild(s);
  }));
}
const zxy = (url: string) => { const m = /^\w+:\/\/(\d+)\/(\d+)\/(\d+)/.exec(url); if (!m) throw new Error('tuile'); return [+m[1], +m[2], +m[3]] as const; };
function proto() {
  const M = ml();
  // une copie à chaque fois : le moteur transfère le tampon à son « worker » (il devient inutilisable ici)
  M.addProtocol('tempo', async (p) => { const [z, x, y] = zxy(p.url); const d = await tuileVectorielle(z, x, y); return { data: d ? d.slice(0) : new ArrayBuffer(0) }; });
  M.addProtocol('relief', async (p) => { const [z, x, y] = zxy(p.url); const d = await tuileRelief(z, x, y); if (!d) throw new Error('relief absent'); return { data: d.slice(0) }; });
  // polices et icônes de la carte : copiés une fois dans le cache de l'appli (affichage hors ligne)
  setTimeout(() => { fetch('carto/index.json').then((r) => r.json()).then((l: string[]) => l.reduce((p, f) => p.then(() => fetch(encodeURI(f)).then(() => {}, () => {})), Promise.resolve())).catch(() => {}); }, 4000);
}

export function style(sombre: boolean): StyleSpecification {
  const abs = (u: string) => new URL(u, location.href).href;
  const base = layers('protomaps', namedFlavor(sombre ? 'dark' : 'light'), { lang: 'fr' }) as LayerSpecification[];
  const iRoutes = Math.max(0, base.findIndex((l) => /^roads/.test(l.id)));
  const ombre: LayerSpecification = { id: 'ombrage', type: 'hillshade', source: 'relief-ombre', paint: { 'hillshade-exaggeration': 0.45, 'hillshade-shadow-color': sombre ? '#000' : '#473B24', 'hillshade-highlight-color': sombre ? '#2a2a2a' : '#ffffff', 'hillshade-accent-color': sombre ? '#000' : '#5a4b2c' } };
  // sentiers et chemins mis en valeur (rando, trail) dès le zoom 12
  const sentiers: LayerSpecification = { id: 'sentiers', type: 'line', source: 'protomaps', 'source-layer': 'roads', minzoom: 12, filter: ['==', ['get', 'kind'], 'path'],
    paint: { 'line-color': sombre ? '#E7A15A' : '#B4462B', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.8, 16, 2.2], 'line-dasharray': [2, 1.2], 'line-opacity': 0.9 } };
  const iLabels = base.findIndex((l) => l.type === 'symbol');
  const out = [...base.slice(0, iRoutes), ombre, ...base.slice(iRoutes, iLabels < 0 ? base.length : iLabels), sentiers, ...(iLabels < 0 ? [] : base.slice(iLabels))];
  return {
    version: 8, glyphs: abs('carto/fonts/') + '{fontstack}/{range}.pbf', sprite: abs(`carto/sprites/${sombre ? 'dark' : 'light'}`),
    sources: {
      protomaps: { type: 'vector', tiles: ['tempo://{z}/{x}/{y}'], maxzoom: 15, attribution: '<a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a> © <a href="https://openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' },
      relief: { type: 'raster-dem', tiles: ['relief://{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 256, maxzoom: 12, attribution: 'Relief : Terrain Tiles' },
      'relief-ombre': { type: 'raster-dem', tiles: ['relief://{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 256, maxzoom: 12 },
    },
    layers: out,
  };
}
