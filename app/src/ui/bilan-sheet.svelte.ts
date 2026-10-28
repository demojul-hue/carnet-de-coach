// Ouvre le bilan de l'athlète en plein écran, depuis n'importe quel écran, et recalcule le plan quand il change.
import { mount, unmount } from 'svelte';
import BilanSheet from './bilan/BilanSheet.svelte';
import { onBilanChange } from './bilan';
import { refreshPlan } from './objectifs';

let inst: ReturnType<typeof mount> | null = null; let host: HTMLElement | null = null; let onClose: (() => void) | null = null;
export function openBilan(opts: { intro?: string; start?: number; then?: () => void } = {}) {
  closeBilan(); onClose = opts.then || null;
  host = document.createElement('div'); host.id = 'bilanHost'; document.body.appendChild(host);
  document.documentElement.style.overflow = 'hidden';
  inst = mount(BilanSheet, { target: host, props: { close: closeBilan, intro: opts.intro || '', start: opts.start || 0 } });
}
export function closeBilan() {
  const was = !!inst;
  if (inst) { unmount(inst); inst = null; } if (host) { host.remove(); host = null; }
  document.documentElement.style.overflow = '';
  if (!was) return;
  const A = (window as unknown as { __A?: unknown }).__A; if (A) try { refreshPlan(A, false); } catch (e) { console.warn(e); }
  const f = onClose; onClose = null; if (f) f();
}
export const bilanOpen = () => !!inst;
// liens « Ouvrir mon bilan » (plan, profil…)
document.addEventListener('click', (e) => { const t = (e.target as HTMLElement).closest('[data-gobilan]'); if (t) { e.preventDefault(); openBilan(); } });
// le plan suit les réponses (le recalcul se fait à la fermeture, pour ne pas redessiner sous la feuille)
onBilanChange(() => { if (!inst) { const A = (window as unknown as { __A?: unknown }).__A; if (A) try { refreshPlan(A, false); } catch (e) { console.warn(e); } } });

(window as unknown as { __openBilan?: typeof openBilan }).__openBilan = openBilan; // pour les tests et le débogage
