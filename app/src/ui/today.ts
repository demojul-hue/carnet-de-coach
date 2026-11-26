// Page d'accueil « Aujourd'hui » : la séance du jour (et celle de demain), tes repères du moment.
import { DAY, esc, nf1 } from '../core/util';
import { selectTab } from './render';
import { renfoDansPlan } from './renfo';
import { joursRanges } from './agenda';
import { sessType, detHtml } from './plan';
import { famille, faitLeJour, type Sortie } from '../core/seances';
import { sessionSteps } from './etapes';
import { deroule, type Pas } from '../core/guide';
import type { Etape } from '../core/fitwkt';

type Day = { k: string; title: string; det: string; km: number; z: string; strength?: boolean; notes?: string[]; adj?: unknown[] };
type A = { today: number; vdot: number; p: { name: string }; plan?: { W: { t: number; days: Day[] }[] } | null; pmc?: { ctl: number; tsb: number }[]; runs?: Sortie[]; other?: Sortie[] };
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
    ${!rest && d.km ? `<span class="td-km">${nf1.format(d.km)} km${d.z ? ` · ${esc(d.z)}` : ''}${d.strength && renfoDansPlan() ? ' · + renforcement' : ''}</span>` : ''}
    ${big && !rest && d.det ? ((d as { parts?: unknown[] }).parts?.length || 0) > 1 ? detHtml(d).replace('class="det ms-parts"', 'class="small td-det ms-parts"') : `<p class="small td-det">${d.det}</p>` : ''}
    ${big && rest ? '<p class="small muted">Récupérer fait partie de l’entraînement : c’est pendant le repos que le corps s’adapte.</p>' : ''}</div>`;
}
/** La séance du jour au plan (titre, repos ou non, km), ou null sans plan ou hors plan. */
export function seanceDuJour(A: A): { titre: string; repos: boolean; min: null; km: number; faite: boolean } | null {
  const x = dayAt(A, Math.floor(A.today / DAY) * DAY); if (!x) return null;
  return { titre: x.d.title, repos: x.d.k === 'X', min: null, km: x.d.km, faite: !!faitLeJour(A.runs, A.other, Math.floor(A.today / DAY) * DAY) };
}
/** Séance du jour déjà faite : on ne la propose plus ; on dit ce qui a été fait et comment ça se compare au plan. */
function faiteHtml(x: { d: Day; k: number } | null, f: { km: number; min: number; course: boolean }, when: string) {
  const prevu = x && x.d.k !== 'X' ? x.d : null;
  const r = prevu && prevu.km ? f.km / prevu.km : null; const conforme = r != null && r >= 0.8 && r <= 1.2;
  const msg = !prevu ? 'Tu as bougé un jour de repos prévu : garde demain bien facile.'
    : conforme ? 'Séance du jour faite. Place à la récupération : la suite du plan tient compte de ce que tu as fait.'
    : 'Tu as fait une autre séance que celle prévue : elle compte, et la suite du plan en tient compte. Pas besoin de rattraper celle-ci.';
  return `<div class="td-s big td-faite${prevu ? ` f-${famille(sessType(prevu))}` : ''}"><span class="td-when">${when}</span>
    <b class="td-title">${prevu ? esc(prevu.title) : 'Sortie faite'}</b> <span class="chip ${conforme ? 'ok' : 'info'}">${conforme ? 'Faite' : prevu ? 'Faite autrement' : 'Faite'}</span>
    <span class="td-km"><span>${f.course ? 'Courue aujourd’hui :' : 'Faite aujourd’hui :'}</span> ${[f.km ? `${nf1.format(f.km)} km` : '', f.min ? `${f.min} min` : ''].filter(Boolean).join(' · ')}${prevu?.km ? ` <span class="muted">(prévu ${nf1.format(prevu.km)} km)</span>` : ''}</span>
    <p class="small td-det">${msg}</p></div>`;
}
/** La séance du jour (grande) et celle de demain (petite) ; sans plan, une invitation à ajouter un objectif. */
export function seanceHtml(A: A) {
  const t0 = Math.floor(A.today / DAY) * DAY; const dow = (new Date(t0).getUTCDay() + 6) % 7;
  const now = dayAt(A, t0), next = dayAt(A, t0 + DAY);
  const f = faitLeJour(A.runs, A.other, t0);
  return A.plan ? `${f ? faiteHtml(now, f, DOW[dow]) : sessHtml(now, DOW[dow], true)}${sessHtml(next, 'Demain', false)}
      <div class="actions"><button type="button" class="btn sm" data-td-plan>Voir le plan de la semaine</button></div>`
    : `<p>Ajoute ta prochaine course : le plan se construit à partir de sa date et de sa distance.</p><div class="actions"><button type="button" class="btn sm" data-td-goal>Ajouter un objectif</button></div>`;
}
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-td-plan]')) { selectTab('plan'); window.scrollTo({ top: 0 }); }
  if (t.closest('[data-td-goal]')) { selectTab('objectifs'); window.scrollTo({ top: 0 }); }
});

/** Étapes de la séance du jour, pour la course guidée à la voix (Démarrer › « Guidée au téléphone »), ou null. */
export function etapesDuJour(A: A): { titre: string; pas: Pas[] } | null {
  const x = dayAt(A, Math.floor(A.today / DAY) * DAY); if (!x || x.d.k === 'X' || !x.d.km) return null;
  try { const pas = deroule(sessionSteps(x.d, A.plan!.W[x.w]) as unknown as Etape[]); return pas.length ? { titre: x.d.title, pas } : null; } catch { return null; }
}
