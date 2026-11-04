// Onglet « Parcours » (barre du bas) : carte 3D, itinéraires, suivi, enregistrement, cartes hors ligne, Mes parcours,
// seulement dans l'appli installée (il faut le serveur). Le moteur de carte n'est chargé qu'ici (voir parcours/moteur.ts).
import { mount } from 'svelte';
import ParcoursTab from './parcours/ParcoursTab.svelte';
import { HOOKS } from '../core/util';

let inst: ReturnType<typeof mount> | null = null;
function ouvrir() {
  const el = document.getElementById('parcours'); if (!el) return;
  if (!inst) { el.innerHTML = ''; inst = mount(ParcoursTab, { target: el }); }
  requestAnimationFrame(() => window.scrollTo({ top: 0 }));
}
(HOOKS.tab as Array<(id: string) => void>).push((id) => { if (id === 'parcours') ouvrir(); });
