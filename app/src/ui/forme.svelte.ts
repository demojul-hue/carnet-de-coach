// Progrès › Forme (onglet « details ») : la carte « Forme sur 12 semaines » (ui/forme/FormeCarte.svelte) posée en tête,
// juste sous le titre, à chaque rendu (la page est reconstruite en HTML par ui/tabs.ts).
import { mount, unmount } from 'svelte';
import FormeCarte from './forme/FormeCarte.svelte';
import { HOOKS } from '../core/util';
import { coureur } from './sport';

let inst: ReturnType<typeof mount> | null = null;
(HOOKS.render as Array<(A: unknown) => void>).push((A) => {
  if (inst) { try { unmount(inst); } catch { /* page déjà reconstruite */ } inst = null; }
  const th = document.querySelector('#details .tabhead'); if (!th || !A) return;
  const hote = document.createElement('div'); hote.className = 'g12 fo-hote'; th.insertAdjacentElement('afterend', hote);
  inst = mount(FormeCarte, { target: hote, props: { A: A as never, coureur: coureur() } });
});
