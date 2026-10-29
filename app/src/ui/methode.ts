// Page « Comment ça marche » : schéma de haut en bas (SVG) et une fiche par bloc. Le contenu est dans core/methode.ts.
import { BLOCS, PRINCIPES } from '../core/methode';
import { cite } from '../core/sources';
import { $ } from '../core/util';

const W = 320, H = 54, GAP = 26;
const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function schema(): string {
  const total = BLOCS.length * H + (BLOCS.length - 1) * GAP;
  const nodes = BLOCS.map((b, i) => {
    const y = i * (H + GAP);
    const arrow = i < BLOCS.length - 1
      ? `<path class="mt-arrow" d="M${W / 2} ${y + H + 3}v${GAP - 12}m-5 -5l5 5l5 -5"/>` : '';
    return `<g class="mt-node" data-bloc="${b.id}" role="button" tabindex="0" aria-label="${x(b.titre)}">
      <rect x="2" y="${y}" width="${W - 4}" height="${H}" rx="14"/>
      <text x="${W / 2}" y="${y + 23}" text-anchor="middle" class="mt-t">${x(b.titre)}</text>
      <text x="${W / 2}" y="${y + 41}" text-anchor="middle" class="mt-s">${x(b.sous)}</text>${arrow}</g>`;
  }).join('');
  return `<svg class="mt-svg" viewBox="0 0 ${W} ${total}" role="group" aria-label="Schéma du calcul, de tes sorties à ton plan du jour">${nodes}</svg>`;
}

function fiche(i: number): string {
  const b = BLOCS[i];
  return `<details class="mt-fiche" id="mt-${b.id}"><summary><span class="mt-n">${i + 1}</span><span>${x(b.titre)}</span></summary>
    <p><b>Ce que fait le carnet.</b> <span>${x(b.quoi)}</span></p>
    <p><b>Pourquoi.</b> <span>${x(b.pourquoi)}</span></p>
    ${b.limite ? `<p class="small muted"><b>Limite.</b> <span>${x(b.limite)}</span></p>` : ''}
    ${b.src.length ? `<p class="small muted">Sources ${cite(...b.src)}</p>` : ''}</details>`;
}

export function renderMethode(): void {
  const el = $('#methode') as HTMLElement | null; if (!el) return;
  el.innerHTML = `<div class="tabhead"><span class="eyebrow">Moi</span><h2>Comment ça marche</h2>
    <p class="lede">Du début à la fin : comment tes sorties deviennent ton plan. Touche un bloc pour voir ce qu’il fait, pourquoi, et d’où vient la méthode.</p></div>
    <div class="card mt-card">${schema()}</div>
    <div class="card"><h3>Le détail de chaque étape</h3>${BLOCS.map((_, i) => fiche(i)).join('')}</div>
    <div class="card"><h3>Les principes</h3><ul class="mt-princ">${PRINCIPES.map((p) =>
      `<li><b>${x(p.titre)}.</b> <span>${x(p.texte)}</span> ${cite(...p.src)}</li>`).join('')}</ul></div>`;
  const open = (id: string) => {
    const d = document.getElementById('mt-' + id) as HTMLDetailsElement | null; if (!d) return;
    d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  el.querySelectorAll<SVGGElement>('.mt-node').forEach((g) => {
    g.addEventListener('click', () => open(g.dataset.bloc!));
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(g.dataset.bloc!); } });
  });
}
