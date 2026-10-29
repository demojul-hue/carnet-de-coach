// Monte la page d'accueil dans #forme à chaque calcul (analyse, plan, langue) et prévient la météo qu'elle peut s'y placer.
import { mount, unmount } from 'svelte';
import Accueil from './accueil/Accueil.svelte';
import { HOOKS } from '../core/util';

let inst: ReturnType<typeof mount> | null = null;
export function mountAccueil(A: unknown) {
  const host = document.getElementById('forme'); if (!host) return;
  if (inst) { try { unmount(inst); } catch (e) { console.warn(e); } inst = null; }
  host.innerHTML = '';
  inst = mount(Accueil, { target: host, props: { A } });
  document.dispatchEvent(new CustomEvent('accueil:ready'));
}
(HOOKS.render as Array<(A: unknown) => void>).push(mountAccueil);
(HOOKS.plan as Array<(A: unknown) => void>).push(mountAccueil); // plan recalculé (objectif, bilan, météo) : la séance du jour suit
