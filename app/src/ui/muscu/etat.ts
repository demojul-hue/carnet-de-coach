// Données de la musculation, gardées sur l'appareil (et dans le fichier de sauvegarde : clés « coach-… »).
import { store } from '../../core/util';
import { genere, semaineMeso, type Reponses, type SeanceFaite, type Programme } from '../../core/muscu.ts';
import type { Mode } from '../live/voix';
import type { SerieFaite } from '../../core/muscu.ts';

export interface Ex { id: string; cle: string; w: number; cal: boolean; reps: number; ech: { w: number; reps: number }[]; faites: SerieFaite[]; saute?: boolean }
export interface EtatSeance { idx: number; sem: number; t0: number; i: number; k: number; phase: 'intro' | 'serie' | 'saisie' | 'repos' | 'fin'; finRepos: number; dureeRepos: number; ex: Ex[]; recs: { id: string; e1: number }[]; maj: number; extra?: { id: string; cle: string; series: SerieFaite[] }[] }

export interface Muscu { rep: Reponses; debut: number }
export interface Reglages { voix: Mode; compter: boolean }
const K = { prog: 'coach-muscu', log: 'coach-muscu-log', choix: 'coach-muscu-choix', regl: 'coach-muscu-voix', cours: 'coach-muscu-encours' };

export const lireMuscu = (): Muscu | null => { const m = store.get(K.prog) as Muscu | null; return m && m.rep && Array.isArray(m.rep.jours) ? m : null; };
export const ecrireMuscu = (m: Muscu | null) => store.set(K.prog, m);
export const lireLog = (): SeanceFaite[] => { const l = store.get(K.log); return Array.isArray(l) ? l : []; };
export const ajouterLog = (s: SeanceFaite) => { const l = lireLog(); l.push(s); store.set(K.log, l.slice(-400)); };
export const lireChoix = (): Record<string, string> => store.get(K.choix) || {};
export const ecrireChoix = (c: Record<string, string>) => store.set(K.choix, c);
export const lireReglages = (): Reglages => ({ voix: 'complet', compter: false, ...(store.get(K.regl) || {}) });
export const ecrireReglages = (r: Reglages) => store.set(K.regl, r);
export const lireEnCours = <T>(): T | null => store.get(K.cours);
export const ecrireEnCours = (v: unknown) => { try { if (v == null) localStorage.removeItem(K.cours); else store.set(K.cours, v); } catch { /* stockage plein */ } };

/** Programme de la semaine en cours du mésocycle. */
export function programme(m: Muscu, now = Date.now()): Programme { return genere(m.rep, semaineMeso(m.debut, now), lireChoix()); }
