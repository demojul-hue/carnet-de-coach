// Onglet Plan › Muscu : musculation en salle avec séance guidée à la voix (voir ui/muscu/). Ne dépend ni de la montre ni
// du serveur : présent dans les trois versions de l'appli, y compris en mode débutant.
import { mount } from 'svelte';
import MuscuTab from './muscu/MuscuTab.svelte';
import { HOOKS } from '../core/util';

let inst: ReturnType<typeof mount> | null = null;
(HOOKS.tab as Array<(id: string) => void>).push((id) => {
  if (id !== 'muscu' || inst) return;
  const el = document.getElementById('muscu'); if (!el) return;
  el.innerHTML = ''; inst = mount(MuscuTab, { target: el });
});
