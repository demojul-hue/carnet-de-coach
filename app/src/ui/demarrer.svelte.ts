// Bouton « Démarrer » de la barre d'onglets (ui/nav.ts) : ouvre la feuille ui/demarrer/Demarrer.svelte, posée sur la page.
import { mount, unmount } from 'svelte';
import Demarrer from './demarrer/Demarrer.svelte';
import { HOOKS } from '../core/util';

let inst: ReturnType<typeof mount> | null = null;
(HOOKS.demarrer as Array<() => void>).push(() => {
  if (inst) return;
  const hote = document.createElement('div'); document.body.appendChild(hote);
  const ferme = () => { if (inst) unmount(inst); inst = null; hote.remove(); document.querySelector<HTMLElement>('#tabbar .tb-go')?.focus(); };
  inst = mount(Demarrer, { target: hote, props: { ferme } });
});
