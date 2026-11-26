// Onglet « Renfo » et séances de renforcement dans le plan.
import { mount, unmount } from 'svelte';
import RenfoTab from './renfo/RenfoTab.svelte';
import { $, DAY, HOOKS, esc, store } from '../core/util';
import { buildSession, sessionKeyFor, type Equip, type Session } from '../core/strength';
import { bilanEffects } from './bilan';

export interface Prefs { eq: Equip; level: 1 | 2 }
export const strengthPrefs = (): Prefs => ({ eq: (store.get('coach-strength-eq') ?? 1) as Equip, level: (store.get('coach-strength-level') ?? 1) as 1 | 2 });
export function setStrengthPrefs(p: Partial<Prefs>) { if (p.eq != null) store.set('coach-strength-eq', p.eq); if (p.level != null) store.set('coach-strength-level', p.level); }

/** Renfo intégré au plan (une carte du jour) : choisi dans Plan, activé par défaut. */
export const renfoDansPlan = (): boolean => store.get('coach-renfo-plan') !== false;
export function setRenfoDansPlan(on: boolean) { store.set('coach-renfo-plan', on); }
/** Plan sans course : renfo après les deux premières séances de la semaine (séances de base, niveau choisi dans Renfo). */
export function renfoDebutant(nth: number, prefs = strengthPrefs()): Session | null {
  if (!renfoDansPlan() || nth > 1) return null;
  return buildSession(nth === 0 ? 'base-A' : 'base-B', prefs.eq, prefs.level, bilanEffects().focus);
}
/** Séance de renforcement prévue un jour donné du plan (k = 0 lundi … 6 dimanche), ou null. */
export function strengthForDay(w: any, k: number, prefs = strengthPrefs()): Session | null {
  if (!renfoDansPlan()) return null;
  if (!w || !w.days || !w.days[k] || !w.days[k].strength) return null;
  const nth = w.days.slice(0, k).filter((d: any) => d.strength).length;
  const race = w.goal && w.goal.t ? Math.round((w.goal.t - (w.t + k * DAY)) / DAY) : null;
  const key = sessionKeyFor(w.phase, nth, race);
  return key ? buildSession(key, prefs.eq, prefs.level, bilanEffects().focus) : null;
}
/** Encadré du jour dans l'onglet Plan. */
export function strengthDayHtml(w: any, k: number) {
  const s = strengthForDay(w, k); if (!s) return '';
  return `<div class="renfo-day"><p><b><span>+ Renforcement :</span> <span>${esc(s.title)}</span></b> <span class="small muted">· ${s.minutes} min, après la course</span></p>
    <p class="small">${s.items.map((i) => `<span>${esc(i.ex.name)}</span> <span class="mono">${esc(i.dose)}</span>`).join(' · ')}</p>
    <button type="button" class="btn ghost sm" data-gorenfo>Voir les exercices</button></div>`;
}

let inst: ReturnType<typeof mount> | null = null;
export function renderRenfo(A: any) {
  const el = $('#renfo'); if (!el) return;
  if (inst) { unmount(inst); inst = null; }
  el.innerHTML = '';
  inst = mount(RenfoTab, { target: el, props: { A } });
}
(HOOKS.render as Array<(A: any) => void>).push((A) => renderRenfo(A));
