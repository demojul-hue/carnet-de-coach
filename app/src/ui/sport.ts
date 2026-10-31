// Profil principal (coureur, triathlète, rouleur, nageur) et page « Mon sport » de Progrès.
import { mount, unmount } from 'svelte';
import SportTab from './sport/SportTab.svelte';
import { HOOKS, store } from '../core/util';
import { profilDe, pagesCachees, type Profil } from '../core/profil.ts';
import { EVENTS } from '../core/multisport.ts';
import { getAnswers } from './bilan';

const KEY = 'coach-profil';
/** Profil choisi (Moi), sinon réponse du bilan, sinon sport de l'objectif principal. */
export function profil(): Profil {
  const goals = (store.get('coach-goals') as { dist: unknown; prio?: string }[] | null) || [];
  const main = goals.find((g) => g.prio === 'A' && typeof g.dist === 'string' && g.dist in EVENTS) || goals.find((g) => typeof g.dist === 'string' && g.dist in EVENTS);
  return profilDe(store.get(KEY), getAnswers()['goal.sport'], main ? EVENTS[main.dist as string] : null);
}
const listeners: Array<() => void> = [];
export const onProfil = (f: () => void) => { listeners.push(f); return () => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); }; };
/** Redessine les pages qui dépendent du profil ou des repères (FTP, CSS). */
export function refreshProfil() { for (const f of listeners) f(); }
export function setProfil(p: Profil) { store.set(KEY, p); document.body.dataset.profil = p; for (const f of listeners) f(); }
/** Pages cachées pour le profil courant (barre de navigation). */
export const cachees = () => new Set(pagesCachees(profil()));
export const coureur = () => { const p = profil(); return p === 'coureur' || p === 'triathlete'; };

let inst: ReturnType<typeof mount> | null = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mountTab(A: any) {
  const el = document.getElementById('sport'); if (!el) return;
  if (inst) { unmount(inst); inst = null; }
  el.innerHTML = ''; inst = mount(SportTab, { target: el, props: { A } });
}
document.body.dataset.profil = profil();
(HOOKS.render as Array<(A: unknown) => void>).push((A) => { document.body.dataset.profil = profil(); mountTab(A); });
