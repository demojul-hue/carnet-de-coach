// Onglet « Parcours » (Plan) : carte des itinéraires OpenStreetMap, boucles sur mesure et export GPX, seulement dans
// l'appli installée (il faut le serveur). La carte (Leaflet) et sa feuille de styles ne sont chargées qu'ici.
import { mount } from 'svelte';
import ParcoursTab from './parcours/ParcoursTab.svelte';
import leafletCss from 'leaflet/dist/leaflet.css?raw';
import { HOOKS } from '../core/util';

let inst: ReturnType<typeof mount> | null = null;
function ouvrir() {
  const el = document.getElementById('parcours'); if (!el || inst) return;
  if (!document.getElementById('leaflet-css')) { const s = document.createElement('style'); s.id = 'leaflet-css'; s.textContent = leafletCss; document.head.appendChild(s); }
  el.innerHTML = ''; inst = mount(ParcoursTab, { target: el });
}
(HOOKS.tab as Array<(id: string) => void>).push((id) => { if (id === 'parcours') ouvrir(); });
