// Carte « Tes dernières séances » de la page Aujourd'hui : les 7 dernières séances (course, vélo, natation, randonnée),
// chacune avec la critique du coach (ce qui va, ce qui a dérivé, le point à améliorer) et ce que ça change au plan.
// Calculs dans core/debrief.ts ; bandeau reprise / douleur / altitude juste au-dessus (ui/lieu.ts).
import { cite } from '../core/sources';
import { DAY, HOOKS, dFmt, esc, nf1 } from '../core/util';
import { debrief, debriefAutre, type Debrief } from '../core/debrief';
import type { Paces, PlanDay } from '../core/adapt';
import { bandeauHtml } from './lieu';

type Run = { date: number; km: number; mov: number; hrAvg?: number | null; mms?: Record<string, number> | null; rpe?: number | null };
type Autre = { date: number; sport: 'bike' | 'swim' | 'hike'; km: number; mov: number; hrAvg?: number | null };
type Part = { sport: string; title: string; km: number; min: number; det: string };
type Day = PlanDay & { parts?: Part[]; min?: number; sport?: string };
type A = { today: number; runs: Run[]; other?: Autre[]; paces: Paces; hrMax?: number | null; plan?: { W: { t: number; days: Day[] }[]; dynamic?: boolean; multi?: boolean } | null };

const key = (t: number) => new Date(t).toISOString().slice(0, 10);
function prevuLe(A: A, t: number): Day | null | undefined {
  const P = A.plan; if (!P) return undefined; const k = key(t);
  for (const w of P.W) for (let i = 0; i < w.days.length; i++) if (key(w.t + i * DAY) === k) return w.days[i];
  return undefined; // date hors du plan
}
const ICO: Record<string, string> = { run: '🏃', bike: '🚴', swim: '🏊', hike: '🥾' };
const VERDICT: Record<Debrief['ton'], string> = { ok: 'Réussie', attention: 'À améliorer', neutre: 'Hors plan' };

function critique(A: A, x: { sport: string; date: number; km: number; mov: number; r: Run | Autre }): Debrief {
  const d = prevuLe(A, x.date); const dyn = !!A.plan?.dynamic;
  if (x.sport === 'run') {
    let p: Day | null = d === undefined ? null : d;
    if (p && A.plan?.multi) { const part = (p.parts || []).find((y) => y.sport === 'run'); p = part ? { ...p, det: part.det, km: part.km || x.km } : null; }
    return debrief(x.r as Run, p, { paces: A.paces, hrMax: A.hrMax, dynamic: dyn });
  }
  const part = d?.parts?.find((y) => y.sport === x.sport);
  const prevu = part ? { title: part.title, min: part.min } : d && d.sport === x.sport && d.min ? { title: d.title, min: d.min } : null;
  return debriefAutre(x.r as Autre, prevu, A.hrMax);
}
export function seancesHtml(A: A): string {
  const all = [...A.runs.map((r) => ({ sport: 'run', date: r.date, km: r.km, mov: r.mov, r })), ...(A.other || []).map((o) => ({ sport: o.sport, date: o.date, km: o.km, mov: o.mov, r: o }))]
    .filter((x) => x.date <= A.today + DAY).sort((a, b) => b.date - a.date).slice(0, 7);
  if (!all.length) return '';
  const recente = all[0].date >= A.today - 3 * DAY;
  const items = all.map((x, i) => {
    const b = critique(A, x); const dist = x.sport === 'swim' ? `${Math.round(x.km * 1000)} m` : `${nf1.format(x.km)} km`;
    const min = Math.round(x.mov / 60);
    return `<li><details class="dbf" data-ton="${b.ton}"${i === 0 && recente ? ' open' : ''}><summary><span class="dbf-ico" aria-hidden="true">${ICO[x.sport]}</span><span class="dbf-s"><b>${esc(b.titre)}</b><span class="small muted"><span>${esc(dFmt(x.date))}</span> · <span>${dist}</span> · <span>${`${min} min`}</span></span></span><span class="chip ${b.ton === 'ok' ? 'ok' : b.ton === 'attention' ? 'warn' : 'info'}">${VERDICT[b.ton]}</span></summary>
      ${b.bien.map((t) => `<p><span class="dbf-ok" aria-hidden="true">✓</span> <span>${esc(t)}</span></p>`).join('')}${b.derive.map((t) => `<p><span class="dbf-w" aria-hidden="true">!</span> <span>${esc(t)}</span></p>`).join('')}
      <p class="dbf-c"><b>Le coach :</b> <span>${esc(b.conseil)}</span></p><p class="small dbf-e"><b>Pour la suite :</b> <span>${esc(b.effet)}</span></p></details></li>`;
  }).join('');
  return `<div class="card dbf-card"><div class="dbf-h"><b>Tes dernières séances</b> <span class="small muted">Critique du coach après chaque séance</span></div><ul class="dbf-list">${items}</ul>
    <p class="small muted"><span>Mêmes seuils que le plan dynamique : allure facile, cardio sous 82 % de la FC max en endurance, répétitions à 2,5 % près de la cible, surplus de 2 km et 15 % (règles de terrain).</span> ${cite('seiler2010', 'gabbett2016')}</p></div>`;
}
function placer() {
  const A = (window as unknown as { __A?: A }).__A; const host = document.getElementById('ac-debrief'); if (!A || !host) return;
  // garder ouvertes les séances que la personne a dépliées
  const ouvertes = new Set([...host.querySelectorAll('details[open] summary b')].map((b) => b.textContent));
  try { host.innerHTML = bandeauHtml((A.plan as never) || null, A.today) + seancesHtml(A); } catch (e) { console.error(e); host.innerHTML = ''; }
  if (ouvertes.size) host.querySelectorAll('details').forEach((d) => { const t = d.querySelector('summary b')?.textContent; if (t && ouvertes.has(t)) d.open = true; });
}
document.addEventListener('accueil:ready', placer);
(HOOKS.plan as Array<() => void>).push(() => requestAnimationFrame(placer));
