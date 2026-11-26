// Mode débutant : pas de montre ni de Strava, un plan de course-marche, des sorties notées à la main (tout reste sur le téléphone).
// Le mode est une étape : « Passer en mode montre » (page Moi) le quitte sans rien perdre.
import { mount, unmount } from 'svelte';
import { store } from '../core/util';
const q = (sel: string) => document.querySelector(sel) as HTMLElement | null; // « $ » est réservé dans les modules .svelte.ts
import { modeDebutant, getProg, setMode, setProg } from './debutant/store';
import { HOOKS } from '../core/util';
import { enterAppli } from './nav';
import { selectTab, render } from './render';
import { GOALS } from './objectifs';
import JourDebutant from './debutant/JourDebutant.svelte';
import PlanVue from './debutant/PlanVue.svelte';
import Objectif from './debutant/Objectif.svelte';
import Sorties from './debutant/Sorties.svelte';
import Debuter from './debutant/Debuter.svelte';
import type { Prog } from '../core/beginner';

const insts: Record<string, ReturnType<typeof mount>> = {};
function put(id: string, C: Parameters<typeof mount>[0]) {
  const host = q('#' + id); if (!host) return;
  if (insts[id]) { try { unmount(insts[id]); } catch (e) { console.warn(e); } delete insts[id]; }
  host.innerHTML = '';
  insts[id] = mount(C, { target: host, props: {} });
}
export function renderDebutant() {
  if (!modeDebutant()) return;
  document.body.dataset.mode = 'debutant';
  q('#intro')!.hidden = true; q('#debut')?.setAttribute('hidden', '');
  q('#lanes')!.hidden = false; q('#report')!.hidden = false;
  const lab = q('#t-evolution'); if (lab && lab.lastChild) lab.lastChild.textContent = 'Mes sorties';
  put('forme', JourDebutant); put('plan', PlanVue); put('objectifs', Objectif); put('evolution', Sorties);
  enterAppli();
  const cur = document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls');
  const ok = ['forme', 'plan', 'objectifs', 'evolution', 'moi', 'methode', 'sources', 'equipe'];
  selectTab(cur && ok.includes(cur) ? cur : 'forme');
}
window.addEventListener('debutant:change', () => { if (modeDebutant()) { const y = window.scrollY; renderDebutant(); requestAnimationFrame(() => window.scrollTo(0, y)); } });

// première utilisation : choisir un objectif sans course
let sheet: ReturnType<typeof mount> | null = null;
/** Entre en mode débutant avec un plan déjà choisi (premier lancement sans montre). */
export function demarrerDebutant(p: Prog) { setProg(p); setMode('debutant'); renderDebutant(); }
function ouvrirDebut() {
  if (sheet) return;
  const host = document.createElement('div'); document.body.appendChild(host);
  const fin = () => { if (sheet) { unmount(sheet); sheet = null; } host.remove(); };
  sheet = mount(Debuter, { target: host, props: { prog: null, close: fin, save: (p: Prog) => { fin(); setProg(p); setMode('debutant'); renderDebutant(); } } });
}
document.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('#debutGo')) ouvrirDebut(); });
// depuis la page Objectifs (avec une montre) : un objectif de progression, sans changer de mode
document.addEventListener('debutant:ouvrir', (e) => {
  const type = ((e as CustomEvent).detail?.type ?? null) as 'course' | 'forme' | null;
  if (sheet) return;
  const host = document.createElement('div'); document.body.appendChild(host);
  const fin = () => { if (sheet) { unmount(sheet); sheet = null; } host.remove(); };
  sheet = mount(Debuter, { target: host, props: { prog: getProg(), type, remplace: GOALS.length > 0, close: fin, save: (p: Prog) => {
    fin();
    // le plan de course-marche remplace les courses au plan : elles sont mises de côté et reviennent si on retire cet objectif
    if (GOALS.length) { store.set(MIS, [...GOALS]); GOALS.length = 0; store.set('coach-goals', []); }
    setProg(p); redessiner('plan');
  } } });
});
const MIS = 'coach-goals-avant-prog';
document.addEventListener('debutant:redessine', () => { for (const k of ['plan', 'objectifsBare']) if (insts[k]) { try { unmount(insts[k]); } catch { /* déjà démonté */ } delete insts[k]; } redessiner('objectifs'); });
const redessiner = (id: string) => { const A = (window as unknown as { __A?: unknown }).__A; if (A) { render(A); selectTab(id); window.scrollTo({ top: 0 }); } };
// avec une montre mais sans course au plan : le plan débutant remplace l'invitation à ajouter une course
const sansCourse = (A: unknown) => {
  if (modeDebutant() || !getProg() || (A as { plan?: unknown } | null)?.plan) return;
  put('plan', PlanVue);
  const vide = document.querySelector('#objectifs .obj-empty') as HTMLElement | null;
  if (vide) { vide.innerHTML = ''; vide.classList.remove('obj-empty'); insts.objectifsBare && unmount(insts.objectifsBare); insts.objectifsBare = mount(Objectif, { target: vide, props: { bare: true } }); }
};
(HOOKS.render as Array<(A: unknown) => void>).push(sansCourse);
// objectif sans course retiré (avec une montre) : on reconstruit les pages Plan et Objectifs sans lui
document.addEventListener('debutant:retire', () => {
  for (const k of ['plan', 'objectifsBare']) if (insts[k]) { try { unmount(insts[k]); } catch { /* déjà démonté */ } delete insts[k]; }
  // les courses mises de côté reviennent
  const mis = store.get(MIS); if (Array.isArray(mis) && mis.length && !GOALS.length) { GOALS.push(...mis); store.set('coach-goals', mis); }
  store.set(MIS, null);
  redessiner('objectifs');
});
(HOOKS.plan as Array<(A: unknown) => void>).push(sansCourse);

// page Moi : quitter le mode débutant pour connecter une montre ou importer Strava
document.addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest('[data-go-montre]')) return;
  setMode('montre'); store.set('coach-mode', 'montre'); location.reload();
});

// démarrage : directement le mode débutant s'il est choisi, sinon l'invitation sous le profil
const boot = () => { if (modeDebutant()) renderDebutant(); else q('#debut')?.removeAttribute('hidden'); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
