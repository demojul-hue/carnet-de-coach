// Classement des pages : le principal (ce qui bouge et compte) est affiché ; le reste, marqué `.low` dans les gabarits,
// s'ouvre d'un bouton « Afficher plus de détails » en bas de chaque page. Le choix est gardé pour la session.
import { CHARTS } from './explain';

const open = new Set<string>();
const bar = (id: string) => document.querySelector(`#${id} > .more-bar`) as HTMLElement | null;

function ensure(id: string) {
  const tab = document.getElementById(id); if (!tab) return;
  const has = !!tab.querySelector('.low'); const cur = bar(id);
  if (!has) { cur?.remove(); return; }
  if (open.has(id)) tab.setAttribute('data-all', ''); else tab.removeAttribute('data-all');
  const label = open.has(id) ? 'Masquer les détails' : 'Afficher plus de détails';
  if (cur && tab.lastElementChild === cur) { const b = cur.firstElementChild as HTMLButtonElement; if (b.textContent !== label) b.textContent = label; b.setAttribute('aria-expanded', String(open.has(id))); return; }
  cur?.remove();
  const d = document.createElement('div'); d.className = 'more-bar';
  d.innerHTML = `<button type="button" class="btn ghost" data-more="${id}" aria-expanded="${open.has(id)}"><span>${label}</span></button>`;
  (d.firstElementChild as HTMLElement).textContent = label;
  tab.appendChild(d);
}

function toggle(id: string) {
  if (open.has(id)) open.delete(id); else open.add(id);
  ensure(id);
  // les graphiques cachés ont été dessinés sans largeur : on les redessine une fois visibles
  const A = (window as unknown as { __A?: unknown }).__A;
  if (open.has(id) && A && CHARTS[id as keyof typeof CHARTS]) requestAnimationFrame(() => { try { (CHARTS as Record<string, (a: unknown) => void>)[id](A); } catch (e) { console.warn(e); } });
}

document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('[data-more]') as HTMLElement | null; if (b) toggle(b.dataset.more!);
});

// chaque page est réécrite d'un bloc (calcul, plan, langue) : on remet le bouton à chaque fois
const queued = new Set<string>();
const watch = (tab: Element) => new MutationObserver(() => {
  if (queued.has(tab.id)) return; queued.add(tab.id);
  queueMicrotask(() => { queued.delete(tab.id); ensure(tab.id); });
}).observe(tab, { childList: true });
const start = () => { document.querySelectorAll('#report > .tab').forEach((t) => { if (t.id !== 'forme') { watch(t); ensure(t.id); } }); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
