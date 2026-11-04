// État partagé de l'onglet Parcours : rubrique ouverte, position (GPS et boussole), parcours affiché, points de
// l'itinéraire, suivi et enregistrement en cours, bibliothèque « Mes parcours » (IndexedDB, base des cartes).
// Écran gardé allumé pendant le suivi et l'enregistrement (une appli web ne reçoit plus la position écran verrouillé).
import { op } from '../cartes';
import type { LonLat } from '../../core/routage';
import { nouvelEnreg, ajoute, type Enreg, Parcours, Suivi, type EtatSuivi } from '../../core/trace';

export type Rubrique = 'explorer' | 'itin' | 'suivre' | 'cartes' | 'mes';
export type Sport = 'run' | 'bike' | 'hike';
export interface Trace { id: string; nom: string; pts: LonLat[]; prof?: { d: number[]; h: number[] } | null; km: number; dplus: number | null; dmoins: number | null; sport: Sport; source: 'itineraire' | 'boucle' | 'enregistrement' | 'import' | 'balise'; date: number; local?: boolean; temps?: number; points?: { nom: string; lon: number; lat: number }[] }

export const P = $state({
  rubrique: 'explorer' as Rubrique, feuille: 'mi' as 'bas' | 'mi' | 'haut',
  sport: 'run' as Sport,
  ici: null as null | { lon: number; lat: number; acc: number; alt: number | null; t: number }, cap: null as number | null, suiviPos: false,
  affiche: null as Trace | null,  // parcours affiché sur la carte (fiche)
  points: [] as LonLat[], modeItin: 'points' as 'points' | 'boucle',         // points de l'itinéraire en cours de tracé
  trace: null as Trace | null,    // itinéraire calculé à partir des points
  attente: false, erreur: '',
  suivi: null as null | { t: Trace; etat: EtatSuivi | null }, enreg: null as Enreg | null, enregNom: '',
  zonePrev: null as null | [number, number, number, number], // rectangle de la zone à télécharger (aperçu)
  biblio: [] as Trace[],
  cartesV: 0, // change quand une carte est installée ou supprimée (calques à refaire)
});

(window as unknown as { __parcours?: typeof P }).__parcours = P; // pour le parcours e2e

/* ---------------- bibliothèque */
export async function chargerBiblio() { P.biblio = ((await op<Trace[]>('parcours', 'readonly', (s) => s.getAll()).catch(() => [])) || []).filter((t) => Array.isArray(t?.pts)).sort((a, b) => b.date - a.date); }
export async function garder(t: Trace) { const c = JSON.parse(JSON.stringify(t)) as Trace; await op('parcours', 'readwrite', (s) => s.put(c, c.id)); await chargerBiblio(); }
export async function oublier(id: string) { await op('parcours', 'readwrite', (s) => s.delete(id)); await chargerBiblio(); }
export const nouvelId = () => `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;

/* ---------------- position et boussole */
let watch: number | null = null; const ecouteurs = new Set<(p: NonNullable<typeof P.ici>) => void>();
export function suivrePosition(on: boolean, f?: (p: NonNullable<typeof P.ici>) => void) {
  if (f) { if (on) ecouteurs.add(f); else ecouteurs.delete(f); }
  if (on && watch == null && navigator.geolocation) {
    watch = navigator.geolocation.watchPosition((g) => {
      const p = { lon: g.coords.longitude, lat: g.coords.latitude, acc: g.coords.accuracy, alt: g.coords.altitude, t: g.timestamp || Date.now() };
      P.ici = p; if (g.coords.heading != null && !isNaN(g.coords.heading) && (g.coords.speed ?? 0) > 0.8) P.cap = g.coords.heading;
      ecouteurs.forEach((x) => x(p));
    }, (e) => { if (e.code === 1) P.erreur = 'Position refusée : autorise la localisation pour Tempo dans les réglages du téléphone.'; }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 });
    P.suiviPos = true;
  }
  if (!on && !ecouteurs.size && watch != null && !P.suivi && !P.enreg) { navigator.geolocation.clearWatch(watch); watch = null; P.suiviPos = false; }
}
/** Une position, une fois (bouton « Ma position »). */
export function maPosition(): Promise<NonNullable<typeof P.ici>> {
  return new Promise((ok, ko) => {
    if (!navigator.geolocation) return ko(new Error('Ton téléphone ne donne pas sa position.'));
    navigator.geolocation.getCurrentPosition((g) => { const p = { lon: g.coords.longitude, lat: g.coords.latitude, acc: g.coords.accuracy, alt: g.coords.altitude, t: g.timestamp || Date.now() }; P.ici = p; ok(p); },
      (e) => ko(new Error(e.code === 1 ? 'Position refusée : autorise la localisation pour Tempo dans les réglages du téléphone.' : 'Position introuvable : sors à découvert ou réessaie.')), { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
  });
}
let boussole = false;
export async function activerBoussole() {
  if (boussole) return; const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  try { if (D?.requestPermission && (await D.requestPermission()) !== 'granted') return; } catch { return; }
  const f = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => { const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (h != null && !isNaN(h)) P.cap = (h + 360) % 360; };
  addEventListener('deviceorientationabsolute', f as EventListener, true); addEventListener('deviceorientation', f as EventListener, true); boussole = true;
}

/* ---------------- écran allumé */
let verrou: { release: () => Promise<void> } | null = null;
async function eveil(on: boolean) {
  const wl = (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock;
  if (on && wl && !verrou) { try { verrou = await wl.request('screen'); } catch { /* refusé (batterie faible) : l'écran peut s'éteindre */ } }
  if (!on && verrou) { await verrou.release().catch(() => {}); verrou = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && (P.suivi || P.enreg)) { verrou = null; eveil(true); } });

/* ---------------- alerte hors parcours : vibration et bip */
export function alerte() {
  try { navigator.vibrate?.([300, 120, 300, 120, 300]); } catch { /* pas de vibreur */ }
  try { const A = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; const c = new A(); const o = c.createOscillator(); const g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.25, c.currentTime); o.start(); o.stop(c.currentTime + 0.5); setTimeout(() => c.close(), 800); } catch { /* son indisponible */ }
}

/* ---------------- suivi d'un parcours */
let suivi: Suivi | null = null;
const surPosSuivi = (p: NonNullable<typeof P.ici>) => { if (!suivi || !P.suivi) return; const e = suivi.position([p.lon, p.lat], p.acc); if (!e) return; P.suivi.etat = e; if (e.alerte) alerte(); };
export function demarrerSuivi(t: Trace) { suivi = new Suivi(new Parcours(t.pts)); P.suivi = { t, etat: null }; P.affiche = t; eveil(true); suivrePosition(true, surPosSuivi); }
export function arreterSuivi() { P.suivi = null; suivi = null; suivrePosition(false, surPosSuivi); if (!P.enreg) eveil(false); }

/* ---------------- enregistrement (sauvé au fil de l'eau : rien n'est perdu si l'appli se ferme) */
const CLE_ENREG = 'enreg-en-cours';
let nSauve = 0;
const surPosEnreg = (p: NonNullable<typeof P.ici>) => { if (!P.enreg) return; if (ajoute(P.enreg, { lon: p.lon, lat: p.lat, alt: p.alt, t: p.t, acc: p.acc }) && ++nSauve % 10 === 0) sauverEnreg(); };
const sauverEnreg = () => op('parcours', 'readwrite', (s) => s.put(JSON.parse(JSON.stringify({ e: P.enreg, nom: P.enregNom })), CLE_ENREG)).catch(() => {});
export function demarrerEnreg(nom: string) { P.enreg = nouvelEnreg(Date.now()); P.enregNom = nom; eveil(true); suivrePosition(true, surPosEnreg); sauverEnreg(); }
export function pauseEnreg(on: boolean) { if (P.enreg) { P.enreg.pause = on; sauverEnreg(); } }
export async function arreterEnreg() { const e = P.enreg; P.enreg = null; suivrePosition(false, surPosEnreg); if (!P.suivi) eveil(false); await op('parcours', 'readwrite', (s) => s.delete(CLE_ENREG)).catch(() => {}); return e; }
/** Enregistrement interrompu (appli fermée) : on le reprend. */
export async function reprendreEnreg() {
  const r = await op<{ e: Enreg; nom: string } | undefined>('parcours', 'readonly', (s) => s.get(CLE_ENREG)).catch(() => undefined);
  if (r && r.e && !P.enreg) { P.enreg = r.e; P.enregNom = r.nom; eveil(true); suivrePosition(true, surPosEnreg); return true; }
  return false;
}
