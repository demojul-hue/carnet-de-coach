// Accessibilité commune aux fenêtres (fiches, bilan, carte de séance, parcours) : la touche Tab reste dans la fenêtre ouverte
// (role="dialog" aria-modal="true"), du dernier élément on revient au premier et inversement. Échap est géré par chaque fenêtre.
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
const visible = (e: Element) => { const r = (e as HTMLElement).getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const dlg = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].filter(visible).pop() as HTMLElement | undefined; if (!dlg) return;
  const els = [...dlg.querySelectorAll(FOCUSABLE)].filter(visible) as HTMLElement[]; if (!els.length) { e.preventDefault(); dlg.focus(); return; }
  const first = els[0], last = els[els.length - 1], cur = document.activeElement as HTMLElement | null;
  if (!cur || !dlg.contains(cur)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  else if (e.shiftKey && (cur === first || cur === dlg)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
});
