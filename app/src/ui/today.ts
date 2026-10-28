// Page d'accueil « Aujourd'hui » : la séance du jour (et celle de demain), tes repères du moment.
import { $, DAY, HOOKS, esc, nf0, nf1 } from '../core/util';
import { selectTab } from './render';

type Day = { k: string; title: string; det: string; km: number; z: string; strength?: boolean; notes?: string[]; adj?: unknown[] };
type A = { today: number; vdot: number; p: { name: string }; plan?: { W: { t: number; days: Day[] }[] } | null; pmc?: { ctl: number; tsb: number }[] };
const DOW = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
function dayAt(A: A, t: number): { d: Day; k: number; w: number } | null {
  const P = A.plan; if (!P) return null; const wi = P.W.findIndex((w) => t >= w.t && t < w.t + 7 * DAY); if (wi < 0) return null;
  const k = Math.round((t - P.W[wi].t) / DAY); const d = P.W[wi].days[k]; return d ? { d, k, w: wi } : null;
}
function sessHtml(x: { d: Day; k: number } | null, when: string, big: boolean) {
  if (!x) return '';
  const d = x.d; const rest = d.k === 'X';
  return `<div class="td-s ${big ? 'big' : ''} k-${d.k}"><span class="td-when">${when}</span>
    <b class="td-title">${esc(rest ? (d.title === 'Indisponible' ? 'Indisponible' : 'Repos') : d.title)}</b>
    ${!rest && d.km ? `<span class="td-km">${nf1.format(d.km)} km${d.z ? ` · ${esc(d.z)}` : ''}${d.strength ? ' · + renforcement' : ''}</span>` : ''}
    ${big && !rest && d.det ? `<p class="small td-det">${d.det}</p>` : ''}
    ${big && rest ? '<p class="small muted">Récupérer fait partie de l’entraînement : c’est pendant le repos que le corps s’adapte.</p>' : ''}</div>`;
}
export function todayHtml(A: A) {
  const t0 = Math.floor(A.today / DAY) * DAY; const dow = (new Date(t0).getUTCDay() + 6) % 7;
  const now = dayAt(A, t0), next = dayAt(A, t0 + DAY); const last = A.pmc && A.pmc[A.pmc.length - 1];
  const hour = new Date().getHours(); const hello = hour < 5 ? 'Bonne nuit' : hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';
  return `<div class="card s12 today">
    <p class="td-hello"><span>${hello}</span> <b translate="no">${esc(A.p.name || '')}</b></p>
    ${A.plan ? `${sessHtml(now, DOW[dow], true)}${sessHtml(next, 'Demain', false)}
      <div class="actions"><button type="button" class="btn sm" data-td-plan>Voir le plan de la semaine</button></div>`
      : `<p>Ajoute ta prochaine course : le plan se construit à partir de sa date et de sa distance.</p><div class="actions"><button type="button" class="btn sm" data-td-goal>Ajouter un objectif</button></div>`}
    <div class="td-stats">
      <div><span class="small muted">Niveau (VDOT)</span><b>${nf1.format(A.vdot)}</b></div>
      ${last ? `<div><span class="small muted">Forme de fond</span><b>${nf0.format(last.ctl)}</b></div><div><span class="small muted">Fraîcheur</span><b>${(last.tsb >= 0 ? '+' : '') + nf0.format(last.tsb)}</b></div>` : ''}
    </div>
  </div>`;
}
const put = (A: unknown) => {
  const host = $('#forme'); if (!host) return; host.querySelector('.today')?.remove();
  // en tête de la page d'accueil, avant le détail de la forme
  host.insertAdjacentHTML('afterbegin', todayHtml(A as A));
};
(HOOKS.render as Array<(A: unknown) => void>).push(put);
(HOOKS.plan as Array<(A: unknown) => void>).push(put); // plan recalculé (objectif, bilan, météo) : la séance du jour suit
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-td-plan]')) { selectTab('plan'); window.scrollTo({ top: 0 }); }
  if (t.closest('[data-td-goal]')) { selectTab('objectifs'); window.scrollTo({ top: 0 }); }
});
