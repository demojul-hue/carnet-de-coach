// Purification (style « Piste ») : à l'écran, rien que l'essentiel. Les explications longues (chapeaux de page,
// paragraphes « pourquoi », notes) sont masquées ; un seul interrupteur dans Moi, « Afficher les explications »,
// éteint par défaut, les ramène. Les alertes, les consignes de séance, les formulaires et ce que la personne a
// ouvert elle-même (fiche, feuille) ne sont jamais masqués. La méthode et ses sources ne changent pas.
import { store } from '../core/util';

const CLE = 'coach-explications';
const LONG = 45; // au-delà, une phrase est une explication : elle attend qu'on la demande
const CIBLES = 'p, .hint, .note, .lede, .expl, .why, small, .small, .muted, .sub, .desc';
const JAMAIS = [
  'dialog', '[role="dialog"]', '[role="alert"]', '.fiche', '.db-sheet', '.sheet', '.pl', '.dm', '.live',
  '.alert', '.warn', '.bad', '.danger', '.td-s', '.db-c', '.db-seance', 'form', 'label', 'button', 'a', 'table', 'li.moi-prefs',
  '.ac-ligne', '.fo-phrase', '.moi-setup', '.hero', '#setup', '.prefs', '.chip', '.coach', '.ac-bulle', '#sources', '#methode',
  '.dbf-card', '.rf-card', '.renfo-day', '.ms', '.mu-exos', '.nu-meal', '.cf-dos',
].join(',');

export const explications = (): boolean => store.get(CLE) === true;
function appliquer() { document.body.classList.toggle('expl', explications()); }
export function basculerExplications(on: boolean) { store.set(CLE, on); appliquer(); }

/** Marque les explications longues d'une zone (sans rien enlever du document). */
export function marquer(racine: ParentNode = document) {
  for (const el of racine.querySelectorAll<HTMLElement>(CIBLES)) {
    if (el.dataset.pur) continue;
    const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
    const long = t.length > LONG && !el.closest(JAMAIS) && !el.querySelector('input,select,textarea,button:not(.cite),canvas,svg,img');
    el.dataset.pur = long ? 'long' : 'court';
  }
}
let prevu = 0;
function plus_tard() { if (prevu) return; prevu = requestAnimationFrame(() => { prevu = 0; const r = document.getElementById('report'); if (r) marquer(r); }); }

if (typeof document !== 'undefined') {
  appliquer();
  const go = () => { const r = document.getElementById('report'); if (!r) return; marquer(r); new MutationObserver(plus_tard).observe(r, { childList: true, subtree: true, characterData: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  // Moi : l'interrupteur, à côté de la langue
  new MutationObserver(() => {
    const li = document.querySelector('#moi .moi-prefs'); if (!li || document.getElementById('explOn')) return;
    li.insertAdjacentHTML('afterend', '<li class="moi-expl"><label class="moi-switch" for="explOn"><b>Afficher les explications</b><input type="checkbox" id="explOn" role="switch"></label></li>');
    const c = document.getElementById('explOn') as HTMLInputElement; c.checked = explications();
    c.addEventListener('change', () => basculerExplications(c.checked));
  }).observe(document.body, { childList: true, subtree: true });
}
