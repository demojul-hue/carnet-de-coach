// Onglet « Parcours » (Plan) : itinéraires OpenStreetMap et export GPX, seulement dans l'appli installée (il faut le serveur).
import { mount } from 'svelte';
import ParcoursTab from './parcours/ParcoursTab.svelte';
import { HOOKS } from '../core/util';

let inst: ReturnType<typeof mount> | null = null;
function ouvrir() {
  const el = document.getElementById('parcours'); if (!el || inst) return;
  el.innerHTML = ''; inst = mount(ParcoursTab, { target: el });
}
(HOOKS.tab as Array<(id: string) => void>).push((id) => { if (id === 'parcours') ouvrir(); });
