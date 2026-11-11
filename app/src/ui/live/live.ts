// Ouvre la course guidée (live/Course.svelte) par-dessus la page, depuis Démarrer ou la carte du débutant.
import { mount, unmount } from 'svelte';
import Course from './Course.svelte';
import type { Pas } from '../../core/guide';

let inst: ReturnType<typeof mount> | null = null;
export function lancerCourse(titre: string, pas: Pas[], o: { debutant?: boolean; fin?: (r: { min: number; km: number | null } | null) => void } = {}) {
  if (inst || !pas.length) return;
  const hote = document.createElement('div'); document.body.appendChild(hote);
  inst = mount(Course, { target: hote, props: { titre, pas, debutant: !!o.debutant, ferme: (r: { min: number; km: number | null } | null) => { if (inst) unmount(inst); inst = null; hote.remove(); o.fin?.(r); } } });
}
(window as unknown as { __lancerCourse?: typeof lancerCourse }).__lancerCourse = lancerCourse; // parcours e2e
