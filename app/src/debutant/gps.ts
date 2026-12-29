// Mode débutant : distance de la séance, mesurée par le GPS du téléphone. Les positions ne sont jamais gardées ni envoyées : seuls
// les mètres le sont. Écran éteint, la plupart des téléphones coupent le GPS : l'écran reste allumé pendant la séance (voix.ts).
import { pasGps, type Point } from '../core/guide.ts';
let veille: number | null = null, der: Point | null = null;
export const gpsDispo = () => 'geolocation' in navigator;
/** Coupe la mesure entre deux points : après une pause, le trajet fait pendant la pause ne compte pas. */
export const couper = () => { der = null; };
export function suivre(ajoute: (m: number) => void, refus: () => void) {
  if (!gpsDispo() || veille != null) return; der = null;
  veille = navigator.geolocation.watchPosition((x) => {
    const p: Point = { lat: x.coords.latitude, lon: x.coords.longitude, t: x.timestamp, acc: x.coords.accuracy }, r = pasGps(der, p); if (r.garde) der = p; if (r.d) ajoute(r.d);
  }, (e) => { if (e.code === 1) { arreter(); refus(); } }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 });
}
export function arreter() { if (veille != null) navigator.geolocation.clearWatch(veille); veille = null; der = null; }
