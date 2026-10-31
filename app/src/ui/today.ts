// Page d'accueil « Aujourd'hui » : la séance du jour (et celle de demain), tes repères du moment.
import { DAY, esc, nf1 } from '../core/util';
import { selectTab } from './render';
import { joursRanges } from './agenda';
import { sessType, detHtml } from './plan';
import { famille } from '../core/seances';

type Day = { k: string; title: string; det: string; km: number; z: string; strength?: boolean; notes?: string[]; adj?: unknown[] };
type A = { today: number; vdot: number; p: { name: string }; plan?: { W: { t: number; days: Day[] }[] } | null; pmc?: { ctl: number; tsb: number }[] };
const DOW = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
function dayAt(A: A, t: number): { d: Day; k: number; w: number } | null {
  const P = A.plan; if (!P) return null; const wi = P.W.findIndex((w) => t >= w.t && t < w.t + 7 * DAY); if (wi < 0) return null;
  const k = Math.round((t - P.W[wi].t) / DAY); const d = joursRanges(P.W[wi])[k]; return d ? { d, k, w: wi } : null;
}
function sessHtml(x: { d: Day; k: number } | null, when: string, big: boolean) {
  if (!x) return '';
  const d = x.d; const rest = d.k === 'X';
  return `<div class="td-s ${big ? 'big' : ''} k-${d.k} f-${famille(sessType(d))}"><span class="td-when">${when}</span>
    <b class="td-title">${esc(rest ? (d.title === 'Indisponible' ? 'Indisponible' : 'Repos') : d.title)}</b>
    ${!rest && d.km ? `<span class="td-km">${nf1.format(d.km)} km${d.z ? ` · ${esc(d.z)}` : ''}${d.strength ? ' · + renforcement' : ''}</span>` : ''}
    ${big && !rest && d.det ? ((d as { parts?: unknown[] }).parts?.length || 0) > 1 ? detHtml(d).replace('class="det ms-parts"', 'class="small td-det ms-parts"') : `<p class="small td-det">${d.det}</p>` : ''}
    ${big && rest ? '<p class="small muted">Récupérer fait partie de l’entraînement : c’est pendant le repos que le corps s’adapte.</p>' : ''}</div>`;
}
/** La séance du jour au plan (titre, repos ou non, km), ou null sans plan ou hors plan. */
export function seanceDuJour(A: A): { titre: string; repos: boolean; min: null; km: number } | null {
  const x = dayAt(A, Math.floor(A.today / DAY) * DAY); if (!x) return null;
  return { titre: x.d.title, repos: x.d.k === 'X', min: null, km: x.d.km };
}
/** La séance du jour (grande) et celle de demain (petite) ; sans plan, une invitation à ajouter un objectif. */
export function seanceHtml(A: A) {
  const t0 = Math.floor(A.today / DAY) * DAY; const dow = (new Date(t0).getUTCDay() + 6) % 7;
  const now = dayAt(A, t0), next = dayAt(A, t0 + DAY);
  return A.plan ? `${sessHtml(now, DOW[dow], true)}${sessHtml(next, 'Demain', false)}
      <div class="actions"><button type="button" class="btn sm" data-td-plan>Voir le plan de la semaine</button></div>`
    : `<p>Ajoute ta prochaine course : le plan se construit à partir de sa date et de sa distance.</p><div class="actions"><button type="button" class="btn sm" data-td-goal>Ajouter un objectif</button></div>`;
}
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-td-plan]')) { selectTab('plan'); window.scrollTo({ top: 0 }); }
  if (t.closest('[data-td-goal]')) { selectTab('objectifs'); window.scrollTo({ top: 0 }); }
});
