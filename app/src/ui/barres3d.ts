// Colonnes 3D des kilomètres des dernières semaines, en tête de l'onglet Évolution. Les calculs sont dans core/barres.ts.
import { semainesRecentes } from '../core/barres';
import { HOOKS, dFmt, nf0, nf1 } from '../core/util';

type A = { weeks?: Array<{ t: number; km: number }> };

export function barres3dHtml(A: A): string {
  const r = semainesRecentes(A.weeks || [], 12);
  if (r.semaines.length < 4 || r.max <= 0) return '';
  const last = r.semaines.length - 1;
  const cols = r.semaines.map((c, i) => `<div class="b3d-c${c.legere ? ' leg' : ''}${i === last ? ' now' : ''}" style="--i:${i};--h:${Math.round(c.h * 110)}px" title="${dFmt(c.t)} · ${nf0.format(c.km)} km"><i class="t"></i><i class="f"></i><i class="s"></i></div>`).join('');
  return `<div class="card b3d-card"><h3>Tes dernières semaines</h3>
    <p class="cap"><span>Kilomètres par semaine : plus la colonne est haute, plus la semaine était chargée. Les colonnes claires sont des semaines allégées.</span></p>
    <div class="b3d" role="img" aria-label="Colonnes des kilomètres par semaine"><div class="b3d-sc" style="--n:${r.semaines.length}">${cols}</div></div>
    <p class="small muted"><span>Dernière semaine : ${nf0.format(r.semaines[last].km)} km · moyenne ${nf1.format(r.moyenne)} km</span></p></div>`;
}

(HOOKS.render as Array<(A: unknown) => void>).push((a) => {
  const host = document.getElementById('evolution'); const th = host?.querySelector('.tabhead'); if (!host || !th) return;
  host.querySelector('.b3d-card')?.remove();
  const html = barres3dHtml(a as A); if (html) th.insertAdjacentHTML('afterend', `<div class="g12">${html.replace('class="card b3d-card"', 'class="card s12 b3d-card"')}</div>`);
});
