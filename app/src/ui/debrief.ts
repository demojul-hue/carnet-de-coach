// Carte « Tes dernières séances » de la page Aujourd'hui : les 7 dernières séances (course, vélo, natation, randonnée),
// chacune jugée sur sa qualité propre (type de travail, stimulus, gestion) avec un conseil d'entraînement, et non sur le
// respect du plan. Calculs dans core/qualite.ts ; bandeau reprise / douleur / altitude juste au-dessus (ui/lieu.ts).
import { cite } from '../core/sources';
import { DAY, HOOKS, dFmt, esc, nf1 } from '../core/util';
import { pourquoi, qualite, qualiteAutre, type Qualite, type RunQ } from '../core/qualite';
import { msPrefs } from './multiplan';
import { bandeauHtml } from './lieu';

type Autre = { date: number; sport: 'bike' | 'swim' | 'hike'; km: number; mov: number; hrAvg?: number | null };
type Day = { k: string; title: string; det?: string };
type A = { plan?: { W: { t: number; days: Day[] }[] } | null; today: number; runs: (RunQ & { date: number })[]; other?: Autre[]; paces: { E: [number, number]; T: number; I: number; R: number }; vdot?: number; hrMax?: number | null; zoneBpm?: number[]; efNow?: number | null; };

const key = (t: number) => new Date(t).toISOString().slice(0, 10);
// séance prévue ce jour-là : sert seulement à reconnaître le type (fractionné sur piste, seuil…), jamais à juger le respect du plan
function prevuLe(A: A, t: number): Day | null { const k = key(t); for (const w of A.plan?.W || []) for (let i = 0; i < w.days.length; i++) if (key(w.t + i * DAY) === k) return w.days[i]; return null; }
const ICO: Record<string, string> = { run: '🏃', bike: '🚴', swim: '🏊', hike: '🥾' };
const VERDICT: Record<Qualite['verdict'], [string, string]> = { productive: ['Productive', 'ok'], correcte: ['Correcte', 'info'], 'peu productive': ['Peu productive', 'warn'] };

export function seancesHtml(A: A): string {
  const all = [...A.runs.map((r) => ({ sport: 'run', date: r.date, km: r.km, mov: r.mov, r: r as RunQ | Autre })), ...(A.other || []).map((o) => ({ sport: o.sport as string, date: o.date, km: o.km, mov: o.mov, r: o as RunQ | Autre }))]
    .filter((x) => x.date <= A.today + DAY).sort((a, b) => b.date - a.date).slice(0, 7);
  if (!all.length) return '';
  const css = msPrefs().css ?? null; const recente = all[0].date >= A.today - 3 * DAY;
  const items = all.map((x, i) => {
    const q = x.sport === 'run' ? qualite(x.r as RunQ, { prevu: prevuLe(A, x.date), paces: A.paces, vdot: A.vdot, hrMax: A.hrMax, zoneBpm: A.zoneBpm, efNow: A.efNow }) : qualiteAutre(x.r as Autre, { hrMax: A.hrMax, css });
    const dist = x.sport === 'swim' ? `${Math.round(x.km * 1000)} m` : `${nf1.format(x.km)} km`; const [vl, vc] = VERDICT[q.verdict];
    return `<li><details class="dbf" data-ton="${q.verdict === 'productive' ? 'ok' : q.verdict === 'correcte' ? 'neutre' : 'attention'}"${i === 0 && recente ? ' open' : ''}><summary><span class="dbf-ico" aria-hidden="true">${ICO[x.sport]}</span><span class="dbf-s"><b>${esc(q.nom)}</b><span class="small muted"><span>${esc(dFmt(x.date))}</span> · <span>${dist}</span> · <span>${`${Math.round(x.mov / 60)} min`}</span></span><span class="dbf-why">${(() => { const w = pourquoi(q); return [...w.ok.map((t) => `<span class="dbf-r ok"><i aria-hidden="true">✓</i> <span>${esc(t)}</span></span>`), ...w.ko.map((t) => `<span class="dbf-r ko"><i aria-hidden="true">!</i> <span>${esc(t)}</span></span>`)].join('') || '<span>Pas assez de données pour juger.</span>'; })()}</span></span><span class="chip ${vc}">${vl}</span></summary>
      ${q.plus.map((t) => `<p><span class="dbf-ok" aria-hidden="true">✓</span> <span>${esc(t)}</span></p>`).join('')}${q.moins.map((t) => `<p><span class="dbf-w" aria-hidden="true">!</span> <span>${esc(t)}</span></p>`).join('')}
      <p class="dbf-c"><b>Le coach :</b> <span>${esc(q.conseil)}</span> ${cite(...q.src)}</p>${q.limite ? `<p class="small muted"><span>${esc(q.limite)}</span></p>` : ''}</details></li>`;
  }).join('');
  return `<div class="card dbf-card"><div class="dbf-h"><b>Tes dernières séances</b> <span class="small muted">Ce que chaque séance t’a apporté, et comment mieux la faire</span></div><ul class="dbf-list">${items}</ul>
    <p class="small muted"><span>Type de séance déduit de tes données (cardio, allures, durée). Repères : 80 % du temps en zones 1–2 en endurance, découplage sous 5 % en sortie longue, 10 min près de la VO2max en fractionné, 20 min au seuil (règles de terrain tirées des études citées).</span></p></div>`;
}
function placer() {
  const A = (window as unknown as { __A?: A }).__A; const host = document.getElementById('ac-debrief'); if (!A || !host) return;
  // garder ouvertes les séances que la personne a dépliées
  const ouvertes = new Set([...host.querySelectorAll('details[open] .dbf-s .small')].map((b) => b.textContent));
  try { host.innerHTML = bandeauHtml((A.plan as never) || null, A.today) + seancesHtml(A); } catch (e) { console.error(e); host.innerHTML = ''; }
  if (ouvertes.size) host.querySelectorAll('details').forEach((d) => { const t = d.querySelector('.dbf-s .small')?.textContent; if (t && ouvertes.has(t)) d.open = true; });
}
document.addEventListener('accueil:ready', placer);
(HOOKS.plan as Array<() => void>).push(() => requestAnimationFrame(placer));
