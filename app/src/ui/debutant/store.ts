// Données du mode débutant, gardées sur le téléphone : l'objectif et le plan (coach-prog), les sorties saisies (coach-sorties), le mode (coach-mode).
import { store } from '../../core/util';
import { normaliserProg, planDebutant, type Plan, type Prog } from '../../core/beginner';
import type { Sortie } from '../../core/suivi';

export const changed = () => window.dispatchEvent(new CustomEvent('debutant:change'));
export const getProg = (): Prog | null => normaliserProg(store.get('coach-prog'));
export const setProg = (p: Prog | null) => { store.set('coach-prog', p); changed(); };
export const getMode = (): string | null => store.get('coach-mode');
export const setMode = (m: 'debutant' | 'montre' | null) => store.set('coach-mode', m);
export const modeDebutant = () => getMode() === 'debutant' && !!getProg();
export const planCourant = (): Plan | null => { const p = getProg(); return p ? planDebutant(p) : null; };

const ok = (s: unknown): s is Sortie => !!s && typeof s === 'object' && typeof (s as Sortie).id === 'string' && typeof (s as Sortie).date === 'string' && Number.isFinite((s as Sortie).min) && (s as Sortie).min > 0;
export function getSorties(): Sortie[] {
  const l = store.get('coach-sorties'); return Array.isArray(l) ? l.filter(ok).sort((a, b) => a.date.localeCompare(b.date)) : [];
}
export function addSortie(s: Omit<Sortie, 'id'>) {
  const l = getSorties(); l.push({ ...s, id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }); store.set('coach-sorties', l); changed();
}
export function delSortie(id: string) { store.set('coach-sorties', getSorties().filter((s) => s.id !== id)); changed(); }
/** Refaire une semaine du plan de base (proposition acceptée par la personne). */
export function refaire(base: number) { const p = getProg(); if (p && !p.repetes.includes(base)) setProg({ ...p, repetes: [...p.repetes, base].sort((a, b) => a - b) }); }
export const aujourdhui = () => new Date().toISOString().slice(0, 10);
