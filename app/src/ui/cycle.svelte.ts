// Suivi du cycle menstruel : données gardées sur le téléphone seulement (localStorage, jamais envoyées au serveur),
// carte sur la page Aujourd'hui, interrupteur dans Moi, et effets sur le plan (jours difficiles prévus, symptômes forts).
import { mount, unmount } from 'svelte';
import { HOOKS, store } from '../core/util';
import { effectsOf, type Effects } from '../core/anamnese';
import { analyseCycle, joursDifficiles, symptomesForts, type CycleLog } from '../core/cycle';
import { getAnswers, getChecks, sex } from './bilan';
import CycleCarte from './cycle/CycleCarte.svelte';
import CycleFiche from './cycle/CycleFiche.svelte';

export const K_CYCLE = 'coach-cycle';
type Store = CycleLog & { actif?: boolean };
export function getCycle(): Store {
  const s = (store.get(K_CYCLE) as Store | null) || ({} as Store);
  const a = getAnswers();
  return { debuts: Array.isArray(s.debuts) ? s.debuts : a['cy.last'] ? [String(a['cy.last'])] : [], symptomes: Array.isArray(s.symptomes) ? s.symptomes : [],
    duree: s.duree, contraception: s.contraception ?? a['cy.type'] === 'hormonal', actif: s.actif };
}
export function setCycle(c: Store) { store.set(K_CYCLE, c); window.dispatchEvent(new CustomEvent('cycle:change')); (window as unknown as { __refreshPlan?: () => void }).__refreshPlan?.(); }
/** Actif si la personne l'a choisi ; par défaut pour les femmes qui ont des règles (d'après le profil et le bilan). */
export function cycleActif(): boolean {
  const s = store.get(K_CYCLE) as Store | null; if (s && typeof s.actif === 'boolean') return s.actif;
  return sex() === 'F' && getAnswers()['cy.type'] !== 'aucun';
}
export const lenBilan = () => { const v = +(getAnswers()['cy.len'] as number); return Number.isFinite(v) && v > 0 ? v : null; };
export const etatCycle = (today: number) => analyseCycle(getCycle(), today, lenBilan());

/** Effets du bilan, complétés par le suivi du cycle : jours difficiles prévus d'après les cycles notés, symptômes forts du jour,
 *  et plus de 90 jours sans règles compté comme dans le bilan (signal de manque d'énergie : le plan n'augmente plus). */
export function effetsAvecCycle(today: number): Effects {
  const a = { ...getAnswers() };
  if (!cycleActif()) return effectsOf(a, { sex: sex() }, today, getChecks());
  const log = getCycle(); const e = analyseCycle(log, today, lenBilan());
  if (e.alertes.some((x) => x.id === 'absence')) a['cy.amen'] = true;
  const E = effectsOf(a, { sex: sex() }, today, getChecks());
  const prefs = Array.isArray(a['cy.hard']) ? (a['cy.hard'] as string[]) : [];
  const prevus = e.dernier ? joursDifficiles(e, prefs, today) : [];
  E.cycleHard = [...new Set([...(prevus.length ? prevus : E.cycleHard), ...symptomesForts(log, today)])].sort();
  return E;
}

/* ---------------- carte de la page Aujourd'hui */
let inst: ReturnType<typeof mount> | null = null;
let fiche: ReturnType<typeof mount> | null = null;
function placer() {
  const host = document.getElementById('ac-cycle'); if (!host) return;
  if (inst) { try { unmount(inst); } catch { /* déjà démonté */ } inst = null; }
  host.innerHTML = ''; if (!cycleActif() || fiche) return; // une seule carte à la fois (la fiche de Moi a la sienne)
  const A = (window as unknown as { __A?: { today: number } }).__A;
  inst = mount(CycleCarte, { target: host, props: { today: A?.today ?? Date.now() } });
}
document.addEventListener('accueil:ready', placer);
window.addEventListener('cycle:change', placer);

/* ---------------- interrupteur dans Moi */
function moi() {
  const list = document.querySelector('#moi .moi-list'); if (!list) return;
  let li = list.querySelector('.moi-cycle') as HTMLElement | null;
  if (!li) {
    list.querySelector('.moi-prefs')?.insertAdjacentHTML('beforebegin', '<li class="moi-cycle"><button type="button" data-cycle-toggle><b>Suivi du cycle menstruel</b><span class="small muted">Phase du jour, règles prévues, symptômes : sur la page Aujourd’hui. Reste sur ton téléphone.</span><span class="chip" data-cycle-etat></span></button></li>');
    li = list.querySelector('.moi-cycle');
  }
  const on = cycleActif();
  li!.querySelector('[data-cycle-etat]')!.textContent = on ? 'Activé' : 'Désactivé';
}
// le bouton de Moi ouvre la fiche (interrupteur et carte complète)
function fermer() { if (fiche) { try { unmount(fiche); } catch { /* déjà fermée */ } fiche = null; } moi(); placer(); }
document.addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest('[data-cycle-toggle]') || fiche) return;
  const A = (window as unknown as { __A?: { today: number } }).__A; const host = document.createElement('div'); document.body.appendChild(host);
  const h = document.getElementById('ac-cycle'); if (inst) { try { unmount(inst); } catch { /* déjà démonté */ } inst = null; } if (h) h.innerHTML = '';
  fiche = mount(CycleFiche, { target: host, props: { today: A?.today ?? Date.now(), close: () => { fermer(); host.remove(); } } });
});
window.addEventListener('cycle:change', () => moi());
(HOOKS.tab as Array<(id: string) => void>).push((id) => { if (id === 'moi') moi(); });
(HOOKS.render as Array<() => void>).push(() => moi());
