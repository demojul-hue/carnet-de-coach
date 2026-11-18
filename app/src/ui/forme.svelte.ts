// Progrès, style « Piste » : on repart de l'essentiel. Forme (« details ») : la forme sur 12 semaines, les temps estimés
// et le volume (ui/forme/FormeCarte.svelte) ; Allures (« reference ») : allures et zones (ui/forme/Allures.svelte).
// Le contenu détaillé d'origine (construit en HTML par ui/tabs.ts) suit les cartes ; « Masquer le détail » le replie.
import { mount, unmount } from 'svelte';
import FormeCarte from './forme/FormeCarte.svelte';
import Allures from './forme/Allures.svelte';
import { HOOKS } from '../core/util';
import { coureur } from './sport';

const insts: Record<string, ReturnType<typeof mount> | null> = {};
// détail déplié, gardé d'un rendu à l'autre ; déplié par défaut (Julien garde toutes les statistiques sous les cartes)
const ouverts = new Set<string>(['details', 'reference']);
/** Montre ou cache le détail d'origine d'une page ; renvoie le nouvel état. */
export function basculer(tab: string): boolean {
  if (ouverts.has(tab)) ouverts.delete(tab); else ouverts.add(tab);
  document.getElementById(tab)?.classList.toggle('pi-simple', !ouverts.has(tab));
  return ouverts.has(tab);
}
function pose(tab: string, comp: typeof FormeCarte | typeof Allures, props: Record<string, unknown>) {
  if (insts[tab]) { try { unmount(insts[tab]!); } catch { /* page déjà reconstruite */ } insts[tab] = null; }
  const sec = document.getElementById(tab); const th = sec?.querySelector('.tabhead'); if (!sec || !th) return;
  sec.classList.toggle('pi-simple', !ouverts.has(tab));
  const hote = document.createElement('div'); hote.className = 'fo-hote'; th.insertAdjacentElement('afterend', hote);
  insts[tab] = mount(comp as never, { target: hote, props: { ...props, detail: ouverts.has(tab), basculer: () => basculer(tab) } });
}
(HOOKS.render as Array<(A: unknown) => void>).push((A) => {
  if (!A) return;
  pose('details', FormeCarte, { A, coureur: coureur() });
  pose('reference', Allures, { A });
});
