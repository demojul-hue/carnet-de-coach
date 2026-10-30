// Glisser une carte de la semaine sur un autre jour : on attrape la poignée (.tl-grip), la carte suit le doigt ou la souris,
// et la carte survolée s'éclaire. Les cartes sont reconnues à leur attribut data-slot (le jour d'arrivée).
export interface GlisserOpts { cartes: string; peut: (de: number, vers: number) => boolean; onDepose: (de: number, vers: number) => void }

export function glisser(cont: HTMLElement, o: GlisserOpts) {
  cont.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('.tl-grip')) e.stopPropagation(); }, true);
  cont.addEventListener('pointerdown', (e) => {
    const g = (e.target as HTMLElement).closest('.tl-grip') as HTMLElement | null; if (!g) return;
    const carte = g.closest(o.cartes) as HTMLElement | null; if (!carte) return;
    e.preventDefault(); e.stopPropagation();
    const de = +carte.dataset.slot!; const x0 = e.clientX, y0 = e.clientY; let cible: HTMLElement | null = null; let sy = 0, raf = 0;
    try { g.setPointerCapture(e.pointerId); } catch { /* souris déjà relâchée */ }
    carte.classList.add('glisse');
    const defiler = () => { if (sy) { window.scrollBy(0, sy); raf = requestAnimationFrame(defiler); } };
    const move = (m: PointerEvent) => {
      carte.style.transform = `translate(${m.clientX - x0}px, ${m.clientY - y0}px) scale(1.05)`;
      const sous = document.elementsFromPoint(m.clientX, m.clientY).find((el) => el !== carte && !carte.contains(el) && (el as HTMLElement).matches?.(o.cartes)) as HTMLElement | undefined;
      const v = sous ? +sous.dataset.slot! : -1;
      const nouvelle = sous && o.peut(de, v) ? sous : null;
      if (nouvelle !== cible) { cible?.classList.remove('cible'); nouvelle?.classList.add('cible'); cible = nouvelle; }
      const h = window.innerHeight; const ns = m.clientY < 90 ? -14 : m.clientY > h - 110 ? 14 : 0;
      if (ns !== sy) { sy = ns; cancelAnimationFrame(raf); if (sy) raf = requestAnimationFrame(defiler); }
    };
    const fin = (m: PointerEvent) => {
      g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', fin); g.removeEventListener('pointercancel', fin);
      sy = 0; cancelAnimationFrame(raf);
      carte.classList.remove('glisse'); cible?.classList.remove('cible');
      const vers = cible ? +cible.dataset.slot! : -1; carte.style.transform = '';
      if (m.type === 'pointerup' && vers >= 0) o.onDepose(de, vers);
    };
    g.addEventListener('pointermove', move); g.addEventListener('pointerup', fin); g.addEventListener('pointercancel', fin);
  });
}
