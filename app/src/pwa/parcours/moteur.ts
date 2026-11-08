// Moteur de carte (MapLibre GL, fichier vendor/maplibre-gl.js chargé à la première ouverture de l'onglet Parcours).
// Style « outdoor » clair inspiré des cartes de Strava : fond crème, forêts vertes, eau bleue, routes blanches, sentiers
// orange pointillés, ombrage du relief marqué et courbes de niveau (tous les 10 à 200 m selon le zoom, cotées tous les
// 50 à 1000 m), calculées sur le téléphone à partir des tuiles d'altitude (maplibre-contour). 3D en option.
// Les tuiles passent par deux protocoles maison : « tempo:// » (carte vectorielle, cartes téléchargées d'abord, réseau
// sinon) et « relief:// » (altitudes Terrarium, idem). Rien ne part vers des serveurs de tuiles tiers.
import { layers, namedFlavor } from '@protomaps/basemaps';
import type { StyleSpecification, LayerSpecification } from 'maplibre-gl';
import mlcontour from 'maplibre-contour';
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
let dem: InstanceType<typeof mlcontour.DemSource> | null = null;
function proto() {
  const M = ml();
  // une copie à chaque fois : le moteur transfère le tampon à son « worker » (il devient inutilisable ici)
  M.addProtocol('tempo', async (p) => { const [z, x, y] = zxy(p.url); const d = await tuileVectorielle(z, x, y); return { data: d ? d.slice(0) : new ArrayBuffer(0) }; });
  M.addProtocol('relief', async (p) => { const [z, x, y] = zxy(p.url); const d = await tuileRelief(z, x, y); if (!d) throw new Error('relief absent'); return { data: d.slice(0) }; });
  // courbes de niveau : tuiles vectorielles fabriquées à partir des mêmes tuiles d'altitude (cartes téléchargées d'abord)
  dem = new mlcontour.DemSource({ url: 'relief://{z}/{x}/{y}', encoding: 'terrarium', maxzoom: 12, worker: false, cacheSize: 60 });
  (dem.manager as unknown as { getTile: (u: string) => Promise<{ data: Blob }> }).getTile = async (u: string) => { const [z, x, y] = zxy(u); const d = await tuileRelief(z, x, y); if (!d) throw new Error('relief absent'); return { data: new Blob([d], { type: 'image/png' }) }; };
  dem.setupMaplibre(M as never);
  // polices et icônes de la carte : copiés une fois dans le cache de l'appli (affichage hors ligne)
  setTimeout(() => { fetch('carto/index.json').then((r) => r.json()).then((l: string[]) => l.reduce((p, f) => p.then(() => fetch(encodeURI(f)).then(() => {}, () => {})), Promise.resolve())).catch(() => {}); }, 4000);
}

/** Couleurs « outdoor » (proches des cartes de Strava) appliquées au style Protomaps clair. */
const OUTDOOR = {
  ...namedFlavor('light'),
  background: '#ECE9E1', earth: '#F2EFE7', glacier: '#FFFFFF', sand: '#EFE6CC', beach: '#F1E9CF', buildings: '#DED8CD',
  park_a: '#D9E8C9', park_b: '#BFDDA6', wood_a: '#CFE2BC', wood_b: '#B5D59A', scrub_a: '#DFE8CD', scrub_b: '#CADDB0', pedestrian: '#EEEAE0',
  hospital: '#EFE1DC', school: '#EEE6D8', industrial: '#E5E1DA', military: '#E6E1DA', zoo: '#D9E8C9', aerodrome: '#E4E2DC',
  water: '#A6CDE8', railway: '#9C9C9C', boundaries: '#A89DB8',
  minor_casing: '#D6D0C4', minor_service_casing: '#D6D0C4', link_casing: '#D6D0C4', major_casing_early: '#CFC6B6', major_casing_late: '#CFC6B6', highway_casing_early: '#D9B98A', highway_casing_late: '#D9B98A',
  other: '#FFFFFF', minor_service: '#FFFFFF', minor_a: '#FFFFFF', minor_b: '#FFFFFF', link: '#FFFFFF', major: '#FFFDF6', highway: '#FBE3B4',
  bridges_major: '#FFFDF6', bridges_highway: '#FBE3B4',
  landcover: { grassland: '#E3EDD2', barren: '#F1EADB', urban_area: '#E9E5DD', farmland: '#EBEEDC', glacier: '#FFFFFF', scrub: '#E2EBCF', forest: '#CFE2BC' },
};

export function style(): StyleSpecification {
  const abs = (u: string) => new URL(u, location.href).href;
  const base = layers('protomaps', OUTDOOR as never, { lang: 'fr' }) as LayerSpecification[];
  const iRoutes = Math.max(0, base.findIndex((l) => /^roads/.test(l.id)));
  // ombrage marqué, lumière du nord-ouest (comme les cartes de rando)
  const ombre: LayerSpecification = { id: 'ombrage', type: 'hillshade', source: 'relief-ombre', paint: { 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 6, 0.45, 12, 0.7, 16, 0.55], 'hillshade-shadow-color': '#5C5446', 'hillshade-highlight-color': '#FFFFFF', 'hillshade-accent-color': '#6B6152', 'hillshade-illumination-direction': 315 } };
  // courbes de niveau : fines, maîtresses plus épaisses et cotées
  const courbes: LayerSpecification[] = dem ? [
    { id: 'courbes', type: 'line', source: 'courbes', 'source-layer': 'contours', minzoom: 11, paint: { 'line-color': '#9A7650', 'line-opacity': ['match', ['get', 'level'], 1, 0.75, 0.42], 'line-width': ['match', ['get', 'level'], 1, 1.25, 0.7] } },
    { id: 'courbes-cotes', type: 'symbol', source: 'courbes', 'source-layer': 'contours', minzoom: 12, filter: ['>', ['get', 'level'], 0],
      layout: { 'symbol-placement': 'line', 'text-field': ['concat', ['number-format', ['get', 'ele'], {}], ' m'], 'text-font': ['Noto Sans Regular'], 'text-size': 10, 'text-max-angle': 25, 'symbol-spacing': 320 },
      paint: { 'text-color': '#8A6B45', 'text-halo-color': '#F2EFE7', 'text-halo-width': 1.4 } },
  ] : [];
  // sentiers et chemins : orange pointillé, bien visibles dès le zoom 12
  const sentiers: LayerSpecification = { id: 'sentiers', type: 'line', source: 'protomaps', 'source-layer': 'roads', minzoom: 12, filter: ['==', ['get', 'kind'], 'path'],
    paint: { 'line-color': '#D2691E', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.9, 16, 2.4], 'line-dasharray': [2.2, 1.3], 'line-opacity': 0.95 } };
  // sommets (OpenStreetMap) : triangle, nom et altitude, dès le zoom 10 ; le panorama « Sommets » les nomme dans le paysage
  const sommets: LayerSpecification = { id: 'sommets', type: 'symbol', source: 'protomaps', 'source-layer': 'pois', minzoom: 10, filter: ['in', ['get', 'kind'], ['literal', ['peak', 'volcano']]],
    layout: { 'icon-image': 'peak', 'icon-size': 0.9, 'text-field': ['case', ['has', 'elevation'], ['concat', ['coalesce', ['get', 'name:fr'], ['get', 'name']], '\n', ['to-string', ['round', ['to-number', ['get', 'elevation']]]], ' m'], ['coalesce', ['get', 'name:fr'], ['get', 'name']]],
      'text-font': ['Noto Sans Medium'], 'text-size': 11, 'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-max-width': 8, 'symbol-sort-key': ['-', 0, ['to-number', ['coalesce', ['get', 'elevation'], 0]]] },
    paint: { 'text-color': '#5B4630', 'text-halo-color': '#F2EFE7', 'text-halo-width': 1.4 } };
  const iLabels = base.findIndex((l) => l.type === 'symbol');
  const out = [...base.slice(0, iRoutes), ombre, ...courbes.slice(0, 1), ...base.slice(iRoutes, iLabels < 0 ? base.length : iLabels), sentiers, ...courbes.slice(1), ...(iLabels < 0 ? [] : base.slice(iLabels)), sommets];
  return {
    version: 8, glyphs: abs('carto/fonts/') + '{fontstack}/{range}.pbf', sprite: abs('carto/sprites/light'),
    sources: {
      protomaps: { type: 'vector', tiles: ['tempo://{z}/{x}/{y}'], maxzoom: 15, attribution: '<a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a> © <a href="https://openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' },
      relief: { type: 'raster-dem', tiles: ['relief://{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 256, maxzoom: 12, attribution: 'Relief : Terrain Tiles' },
      'relief-ombre': { type: 'raster-dem', tiles: ['relief://{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 256, maxzoom: 12 },
      ...(dem ? { courbes: { type: 'vector', tiles: [dem.contourProtocolUrl({ multiplier: 1, thresholds: { 11: [200, 1000], 12: [100, 500], 13: [50, 250], 14: [20, 100], 15: [10, 50] }, elevationKey: 'ele', levelKey: 'level', contourLayer: 'contours', overzoom: 1 })], maxzoom: 15 } } : {}),
    },
    layers: out,
  };
}
