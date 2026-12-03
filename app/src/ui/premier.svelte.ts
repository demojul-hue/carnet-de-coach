// Premier lancement : à la toute première ouverture (aucun profil, aucun plan), le coach pose six questions (ui/premier/),
// puis on range les réponses là où l'appli les lit déjà : profil (coach-profile + champs du formulaire), niveau déclaré
// (coach-niveau-declare, lu par core/analyse.ts tant qu'aucune sortie ne mesure le niveau), objectif (coach-goals).
// Ensuite : connexion COROS ou Garmin, ou mode débutant sans montre.
import { mount, unmount } from 'svelte';
import Premier from './premier/Premier.svelte';
import { store } from '../core/util';
import { repartirDeZero } from '../core/repartir';
import { GOALS } from './objectifs';
import { objectif } from '../core/premier';
import type { Fin } from '../core/premier';
import { JOURS, type Kind, type Niveau, type Prog } from '../core/beginner';
import { aujourdhui } from './debutant/store';
import { demarrerDebutant } from './debutant.svelte';

/** Sans montre : plan course-marche tiré des réponses (objectif, rythme), sans repasser par d'autres questions. */
export function progDepuis(r: Fin): Prog {
  const d = r.objectif?.d ?? null;
  const kind: Kind = d == null ? 'regul' : d === 5000 ? '5k' : d === 10000 ? '10k' : 'dist';
  const niveau: Niveau = r.niveau ? 4 : r.km <= 0 ? 0 : r.km < 10 ? 1 : r.km < 20 ? 2 : r.km < 35 ? 3 : 4;
  const par: 2 | 3 = r.sorties > 0 && r.sorties <= 2 ? 2 : 3;
  return { kind, ...(kind === 'dist' ? { km: Math.round(d! / 100) / 10 } : {}), niveau, parSemaine: par, debut: aujourdhui(), repetes: [], jours: [...JOURS[par]], ...(r.prenom ? { prenom: r.prenom } : {}) };
}

const FAIT = 'coach-premier-fait';
// Tempo v2 : onboarding refait par tout le monde, une fois (core/repartir.ts). Pas pendant les parcours e2e, sauf demande.
if (!(navigator.webdriver && !store.get('coach-premier-essai'))) repartirDeZero({ get: (k) => store.get(k), set: (k, v) => store.set(k, v), remove: (k) => { try { localStorage.removeItem(k); } catch { /* stockage indisponible */ } } });
function aFaire(): boolean {
  if (store.get(FAIT)) return false;
  // parcours e2e : seulement quand le test le demande
  if (navigator.webdriver && !store.get('coach-premier-essai')) return false;
  const p = store.get('coach-profile') as Record<string, string> | null;
  return !(p && p.pName) && !store.get('coach-prog') && !store.get('coach-goals')?.length;
}
function remplir(id: string, v: string) {
  const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null; if (!el) return;
  el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
}
function ranger(r: Fin) {
  const p = (store.get('coach-profile') || {}) as Record<string, string>;
  store.set('coach-profile', { ...p, pName: r.prenom, pAge: String(r.age), pSex: r.sexe });
  remplir('pName', r.prenom); remplir('pAge', String(r.age)); remplir('pSex', r.sexe);
  store.set('coach-onboard', { sorties: r.sorties, km: r.km });
  if (r.niveau) store.set('coach-niveau-declare', r.niveau); else store.set('coach-niveau-declare', null);
  // avec une montre : l'objectif va dans la page Objectifs ; sans montre, il devient le plan course-marche (voir ensuite)
  if (r.objectif && r.montre !== 'aucune') { GOALS.push(objectif(r.objectif.date, r.objectif.d)); store.set('coach-goals', GOALS); }
  store.set(FAIT, Date.now());
}
function ensuite(r: Fin) {
  const clic = (id: string) => { const b = document.getElementById(id) as HTMLButtonElement | null; if (b) { b.scrollIntoView({ block: 'center' }); b.click(); return true; } return false; };
  if (r.montre === 'coros' && clic('corosBtn')) return;
  if (r.montre === 'garmin' && clic('garminBtn')) return;
  if (r.montre === 'aucune') { demarrerDebutant(progDepuis(r)); return; }
  document.getElementById('setup')?.scrollIntoView({ block: 'start' });
}
export function ouvrirPremier() {
  const hote = document.createElement('div'); document.body.appendChild(hote);
  const inst = mount(Premier, { target: hote, props: { fin: (r: Fin) => { ranger(r); unmount(inst); hote.remove(); setTimeout(() => ensuite(r), 50); } } });
}
(window as unknown as { __premier?: () => void }).__premier = ouvrirPremier; // parcours e2e
if (aFaire()) setTimeout(ouvrirPremier, 0);
