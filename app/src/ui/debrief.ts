// Carte « Débrief » de la page Aujourd'hui : la dernière sortie (3 derniers jours) comparée à la séance prévue ce jour-là.
// Calcul dans core/debrief.ts ; bandeau reprise / douleur / altitude juste au-dessus (ui/lieu.ts).
import { cite } from '../core/sources';
import { DAY, HOOKS, dFmt, esc, nf1 } from '../core/util';
import { debrief } from '../core/debrief';
import type { Paces, PlanDay } from '../core/adapt';
import { bandeauHtml } from './lieu';

type Run = { date: number; km: number; mov: number; hrAvg?: number | null; mms?: Record<string, number> | null; rpe?: number | null };
type Day = PlanDay & { parts?: { sport: string; km: number; min: number; det: string }[]; min?: number };
type A = { today: number; runs: Run[]; paces: Paces; hrMax?: number | null; plan?: { W: { t: number; days: Day[] }[]; dynamic?: boolean; multi?: boolean; reprise?: never; lieu?: never } | null };

const key = (t: number) => new Date(t).toISOString().slice(0, 10);
function prevuLe(A: A, t: number): Day | null | undefined {
  const P = A.plan; if (!P) return undefined; const k = key(t);
  for (const w of P.W) for (let i = 0; i < w.days.length; i++) if (key(w.t + i * DAY) === k) return w.days[i];
  return undefined; // date hors du plan
}
export function debriefHtml(A: A): string {
  const r = A.runs[A.runs.length - 1]; if (!r || r.date < A.today - 3 * DAY) return '';
  let d = prevuLe(A, r.date);
  if (d && A.plan?.multi) { const p = (d.parts || []).find((x) => x.sport === 'run'); d = p ? { ...d, det: p.det, km: p.km || r.km } : null; }
  const b = debrief(r, d === undefined ? null : d, { paces: A.paces, hrMax: A.hrMax, dynamic: !!A.plan?.dynamic });
  const ligne1 = [...b.bien.map((x) => `<span class="dbf-ok">✓</span> <span>${esc(x)}</span>`), ...b.derive.map((x) => `<span class="dbf-w">!</span> <span>${esc(x)}</span>`)].join(' ');
  return `<div class="card dbf" data-ton="${b.ton}"><div class="dbf-h"><b>Débrief</b> <span class="small muted"><span>${esc(dFmt(r.date))}</span> · <b>${esc(b.titre)}</b> · <span>${`${nf1.format(r.km)} km`}</span></span></div>
    <p class="dbf-l">${ligne1}</p><p class="small dbf-e"><b>Pour la suite :</b> <span>${esc(b.effet)}</span> ${cite('seiler2010')}</p></div>`;
}
function placer() {
  const A = (window as unknown as { __A?: A }).__A; const host = document.getElementById('ac-debrief'); if (!A || !host) return;
  try { host.innerHTML = bandeauHtml((A.plan as never) || null, A.today) + debriefHtml(A); } catch (e) { console.error(e); host.innerHTML = ''; }
}
document.addEventListener('accueil:ready', placer);
(HOOKS.plan as Array<() => void>).push(() => requestAnimationFrame(placer));
