// Une carte qui se retourne : elle part de la case touchée, grandit et se retourne pour montrer le détail au dos.
// `avant` = la face visible au départ, `dos` = le détail. Les boutons du dos (data-swap, data-mv, data-gorenfo) sont
// transmis à `onAction`. Si le téléphone demande moins de mouvement, la carte apparaît côté détail, sans animation.
export interface CarteOpts { de: HTMLElement; avant: string; dos: string; classe?: string; onAction?: (el: HTMLElement) => void; onClose?: () => void }
export interface Carte { fermer: () => Promise<void> }

let courante: Carte | null = null;
const calme = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function ouvrirCarte(o: CarteOpts): Carte {
  void courante?.fermer();
  const layer = document.createElement('div'); layer.className = 'cf-layer';
  layer.innerHTML = `<div class="cf-fond"></div><div class="cf-carte ${o.classe ?? ''}" role="dialog" aria-modal="true" aria-label="Détail de la séance" tabindex="-1"><div class="cf-inner">
    <div class="cf-face cf-avant" aria-hidden="true">${o.avant}</div>
    <div class="cf-face cf-dos"><button type="button" class="cf-x" aria-label="Fermer">×</button><div class="cf-corps">${o.dos}</div></div></div></div>`;
  document.body.appendChild(layer);
  const carte = layer.querySelector('.cf-carte') as HTMLElement, inner = layer.querySelector('.cf-inner') as HTMLElement, fond = layer.querySelector('.cf-fond') as HTMLElement;
  let anims: Animation[] = [];
  if (!calme()) {
    const a = o.de.getBoundingClientRect(), b = carte.getBoundingClientRect();
    const s = b.width ? a.width / b.width : 1;
    const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
    anims = [
      carte.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }),
      inner.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }], { duration: 640, easing: 'cubic-bezier(.4,.1,.2,1)', fill: 'both' }),
      fond.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, fill: 'both' }),
    ];
  } else inner.style.transform = 'rotateY(180deg)';
  carte.focus({ preventScroll: true });

  let ferme = false;
  const self: Carte = {
    async fermer() {
      if (ferme) return; ferme = true;
      document.removeEventListener('keydown', cle);
      if (anims.length) { anims.forEach((x) => x.reverse()); try { await Promise.all(anims.map((x) => x.finished)); } catch { /* animation interrompue */ } }
      layer.remove(); if (courante === self) courante = null;
      o.de.isConnected && o.de.focus?.({ preventScroll: true }); o.onClose?.();
    },
  };
  const cle = (e: KeyboardEvent) => { if (e.key === 'Escape') void self.fermer(); };
  document.addEventListener('keydown', cle);
  layer.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('.cf-x') || t.classList.contains('cf-fond') || t === layer) { void self.fermer(); return; }
    const act = t.closest('[data-swap],[data-mv],[data-gorenfo]') as HTMLElement | null; if (act) o.onAction?.(act);
  });
  courante = self;
  return self;
}
