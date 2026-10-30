// La photo de profil du compte, gardée sur l'appareil pour le bonhomme de la page d'accueil (le serveur reste la référence).
import { store } from '../core/util';

export const getPhoto = (): string | null => { const v = store.get('coach-photo'); return typeof v === 'string' && v ? v : null; };
export function setPhoto(p: string | null | undefined) {
  const v = p || null; if (getPhoto() === v) return;
  store.set('coach-photo', v); window.dispatchEvent(new CustomEvent('profil:change'));
}
