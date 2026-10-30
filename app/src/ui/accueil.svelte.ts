// Monte la page d'accueil dans #forme à chaque calcul (analyse, plan, langue) et prévient la météo qu'elle peut s'y placer.
import { mount, unmount } from 'svelte';
import Accueil from './accueil/Accueil.svelte';
import { HOOKS, store } from '../core/util';

let inst: ReturnType<typeof mount> | null = null;
let lastA: unknown = null;
let selId: string | null = null; // fiche ouverte : survit aux redessins
const vu: number | null = store.get('coach-vu'); // dernière sortie connue à la visite précédente
export function mountAccueil(A: unknown) {
  lastA = A;
  const host = document.getElementById('forme'); if (!host) return;
  if (inst) { try { unmount(inst); } catch (e) { console.warn(e); } inst = null; }
  host.innerHTML = '';
  inst = mount(Accueil, { target: host, props: { A, sel0: selId, vu, onsel: (id: string | null) => { selId = id; } } });
  const runs = (A as { runs?: Array<{ date: number }> }).runs;
  if (runs?.length) store.set('coach-vu', runs[runs.length - 1].date);
  document.dispatchEvent(new CustomEvent('accueil:ready'));
}
(HOOKS.render as Array<(A: unknown) => void>).push(mountAccueil);
(HOOKS.plan as Array<(A: unknown) => void>).push(mountAccueil); // plan recalculé (objectif, bilan, météo) : la séance du jour suit
// une sortie notée à la main (objectif de progression) : la séance du jour se met à jour
window.addEventListener('debutant:change', () => { if (lastA && document.body.dataset.mode !== 'debutant') mountAccueil(lastA); });
// la photo de profil change : le bonhomme prend le nouveau visage
window.addEventListener('profil:change', () => { if (lastA) mountAccueil(lastA); });
