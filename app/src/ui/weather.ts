// Météo des sorties et prévisions, depuis Open-Meteo (gratuit, sans clé), demandées par le téléphone.
// Position envoyée arrondie à 0,1° (environ 10 km) : celle du départ de la sortie quand la montre la donne,
// sinon la position habituelle (déduite des sorties, ou donnée par le téléphone si tu l'acceptes).
import { $, DAY, HOOKS, LANG, LOCS, esc, fP, nf1, store } from '../core/util';
import { cite } from '../core/sources';
import { acclimatation, costOf, wbgt, type DayWx, type Wx } from '../core/weather';
import { getAnswers } from './bilan';

const HOME = 'coach-wx-home', FC = 'coach-wx-fc';
const FORECAST = 'https://api.open-meteo.com/v1/forecast', ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';
const VARS = 'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation';
type Run = { date: number; mov: number; km: number; pos?: [number, number] | null; wx?: RunWx | null; [k: string]: unknown };
export interface RunWx { t: number; rh: number; ws: number; wd: number | null; pr: number | null; wbgt: number; heat: number; wind: number; cost: number }
const r1 = (x: number) => Math.round(x * 10) / 10;
const loc = (p: [number, number]) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10] as [number, number];

export function homePos(runs: Run[]): [number, number] | null {
  const h = store.get(HOME) as [number, number] | null; if (h) return h;
  const ps = runs.filter((r) => r.pos).slice(-60).map((r) => r.pos!) ; if (!ps.length) return null;
  const med = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  return loc([med(ps.map((p) => p[0])), med(ps.map((p) => p[1]))]);
}
export function askPosition(): Promise<boolean> {
  return new Promise((ok) => {
    if (!navigator.geolocation) return ok(false);
    navigator.geolocation.getCurrentPosition((p) => { store.set(HOME, loc([p.coords.latitude, p.coords.longitude])); ok(true); }, () => ok(false), { maximumAge: 7 * 86400e3, timeout: 15000 });
  });
}

interface Hourly { time: string[]; temperature_2m: number[]; relative_humidity_2m: number[]; wind_speed_10m: number[]; wind_direction_10m: number[]; precipitation: number[] }
async function hourly(url: string): Promise<Map<string, Wx>> {
  const r = await fetch(url); if (!r.ok) throw new Error('météo ' + r.status);
  const j = (await r.json()) as { hourly: Hourly }; const h = j.hourly; const m = new Map<string, Wx>();
  h.time.forEach((t, i) => { if (h.temperature_2m[i] != null) m.set(t.slice(0, 13), { t: h.temperature_2m[i], rh: h.relative_humidity_2m[i], ws: h.wind_speed_10m[i], wd: h.wind_direction_10m[i], pr: h.precipitation[i] }); });
  return m;
}
const hourKey = (t: number) => new Date(t).toISOString().slice(0, 13);

let running = false;
/** Ajoute la météo aux sorties qui n'en ont pas (2 dernières années) et met à jour les prévisions. Renvoie le nombre de sorties complétées. */
export async function ensureWeather(runs: Run[], vdot: number | null, today = Date.now()): Promise<number> {
  if (running || !navigator.onLine) return 0; running = true;
  try {
    const home = homePos(runs); let n = 0;
    const todo = runs.filter((r) => !r.wx && r.date > today - 730 * DAY && r.date < today - 3600e3 && (r.pos || home));
    const groups = new Map<string, Run[]>();
    for (const r of todo) { const p = loc((r.pos as [number, number]) || home!); const k = p.join(','); if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(r); }
    if (home && !groups.has(home.join(','))) groups.set(home.join(','), []);
    for (const [k, list] of [...groups.entries()].slice(0, 6)) {
      const [la, lo] = k.split(',').map(Number); const q = `latitude=${la}&longitude=${lo}&hourly=${VARS}&timezone=GMT&wind_speed_unit=kmh`;
      const recent = await hourly(`${FORECAST}?${q}&past_days=92&forecast_days=8`).catch(() => new Map<string, Wx>());
      const old = list.filter((r) => r.date < today - 88 * DAY);
      let arch = new Map<string, Wx>();
      if (old.length) { const a = new Date(Math.min(...old.map((r) => r.date))).toISOString().slice(0, 10), b = new Date(today - 5 * DAY).toISOString().slice(0, 10); arch = await hourly(`${ARCHIVE}?${q}&start_date=${a}&end_date=${b}`).catch(() => new Map()); }
      for (const r of list) {
        const mid = r.date + (r.mov * 1000) / 2; const w = recent.get(hourKey(mid)) || arch.get(hourKey(mid)); if (!w) continue;
        const c = costOf(w, (r.km * 1000) / r.mov, vdot);
        r.wx = { t: r1(w.t), rh: Math.round(w.rh), ws: r1(w.ws), wd: w.wd ?? null, pr: w.pr ?? null, wbgt: r1(c.wbgt), heat: +c.heat.toFixed(4), wind: +c.wind.toFixed(4), cost: +c.total.toFixed(4) }; n++;
      }
      if (home && k === home.join(',') && recent.size) store.set(FC, { at: Date.now(), loc: k, days: forecastDays(recent, today) });
    }
    return n;
  } finally { running = false; }
}
/** Heure habituelle de course (bilan) → prévision de chaque jour à cette heure, et l'heure la plus fraîche entre 6 et 21 h. */
function forecastDays(m: Map<string, Wx>, today: number): DayWx[] {
  const when = String(getAnswers()['life.when'] || ''); const hour = when === 'matin' ? 7 : when === 'midi' ? 12 : 18;
  const out: DayWx[] = [];
  for (let d = 0; d < 8; d++) {
    const t0 = Math.floor(today / DAY) * DAY + d * DAY; const date = new Date(t0).toISOString().slice(0, 10);
    const at = (h: number) => m.get(`${date}T${String(h).padStart(2, '0')}`);
    const w = at(hour - 1) || at(hour); if (!w) continue; // heure locale ≈ UTC + 1 en Belgique
    let cooler: DayWx['cooler'] = null;
    for (let h = 5; h <= 20; h++) { const x = at(h); if (x && (!cooler || wbgt(x.t, x.rh) < wbgt(cooler.w.t, cooler.w.rh))) cooler = { hour: h + 1, w: x }; }
    out.push({ date, hour, w, cooler });
  }
  return out;
}
export function forecast(): DayWx[] | null { const f = store.get(FC) as { at: number; days: DayWx[] } | null; return f && Date.now() - f.at < 18 * 3600e3 ? f.days : null; }

/* ------------------------------------------------------------------ carte « Météo » (onglet Forme) */
const LBL: Record<string, string> = { 'idéal': 'ok', 'frais': 'info', 'doux': 'info', 'chaud': 'warn', 'très chaud': 'bad', 'dangereux': 'bad', 'froid': 'info' };
export function weatherCardHtml(A: { runs: Run[]; today: number; vdot: number }) {
  const runs = A.runs.filter((r) => r.wx).slice(-6).reverse();
  const fc = forecast(); const acc = acclimatation(A.runs as never, A.today);
  const home = homePos(A.runs);
  const lc = (LOCS as Record<string, string>)[LANG] || 'fr-BE';
  const fcHtml = fc ? `<div class="wx-days">${fc.slice(0, 7).map((d) => { const c = costOf(d.w, 1000 / ((A as never as { paces: { E: number[] } }).paces?.E?.[0] || 330), A.vdot);
    return `<div class="wx-day"><b translate="no">${new Date(d.date + 'T12:00:00Z').toLocaleDateString(lc, { weekday: 'short' })}</b><span class="wx-t">${Math.round(d.w.t)}°</span><span class="small muted">${Math.round(d.w.ws)} km/h</span><span class="chip ${LBL[c.label]}">${c.total >= 0.005 ? '+' + nf1.format(c.total * 100) + ' %' : c.label}</span></div>`; }).join('')}</div>
    <p class="small muted"><span>Prévisions à ${fc[0]?.hour ?? 18} h, ton heure habituelle (bilan).</span> <span>Le pourcentage est le ralentissement à effort égal : le plan ajuste les allures des séances de ces jours-là.</span></p>` : '';
  const rows = runs.map((r) => { const w = r.wx!; const pace = r.mov / r.km; return `<tr><td translate="no">${new Date(r.date).toLocaleDateString(lc, { day: 'numeric', month: 'short' })}</td><td class="n">${nf1.format(w.t)} °C · ${w.rh} %</td><td class="n">${Math.round(w.ws)} km/h</td><td class="n">${fP(pace)}</td><td class="n"><b>${fP(pace / (1 + w.cost))}</b>${w.cost >= 0.005 ? ` <span class="small muted">(−${nf1.format(w.cost * 100)} %)</span>` : ''}</td></tr>`; }).join('');
  return `<div class="card s12 wxcard"><div class="wt-top"><div><span class="eyebrow">Chaleur, humidité, vent</span><h3>Météo et tes sorties</h3></div>${chipAcc(acc.state)}</div>
    <p class="cap">Courir à 15 km/h par 25 °C ne coûte pas le même effort qu’à 10 °C. Chaque sortie est corrigée de la chaleur, de l’humidité et du vent : ton niveau (VDOT) et tes allures de référence ne baissent pas à cause d’une journée chaude ${cite('mantzios2022', 'ely2007', 'pugh1971', 'davies1980', 'bomwbgt')}.</p>
    ${fcHtml}
    ${rows ? `<div class="tw"><table class="tboard wxt"><thead><tr><th>Sortie</th><th>Température</th><th>Vent</th><th>Allure</th><th>Par temps idéal</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="small muted">${home ? 'Météo des sorties en cours de chargement…' : 'Pour la météo de tes sorties, il faut une position approximative (à 10 km près).'}</p>`}
    <p class="small muted"><span>${acc.hot > 1 ? `Acclimatation à la chaleur : ${acc.hot} sorties par temps chaud ces 14 derniers jours.` : `Acclimatation à la chaleur : ${acc.hot} sortie par temps chaud ces 14 derniers jours.`}</span> <span>Il en faut 5 à 10, sur 1 à 2 semaines, pour s’adapter : on transpire plus tôt, le cœur monte moins ${cite('racinais2015')}.</span></p>
    ${home ? `<p class="small muted"><span>Position utilisée : à 10 km près, envoyée à Open-Meteo sans autre information.</span></p>` : `<button type="button" class="btn ghost sm" data-wxpos>Utiliser ma position (à 10 km près)</button>`}
  </div>`;
}
const chipAcc = (s: string) => `<span class="chip ${s === 'acclimaté' ? 'ok' : s === 'en cours' ? 'info' : 'warn'}">${esc(s === 'acclimaté' ? 'acclimaté à la chaleur' : s === 'en cours' ? 'acclimatation en cours' : 'pas acclimaté à la chaleur')}</span>`;

/* ------------------------------------------------------------------ branchement */
let lastSig = '';
(HOOKS.render as Array<(A: never) => void>).push((A: never) => {
  const a = A as { runs: Run[]; today: number; vdot: number };
  const host = $('#forme'); if (host && !host.querySelector('.wxcard')) { const g = host.querySelector('.watch')?.parentElement || host.querySelector('.g12'); (g || host).insertAdjacentHTML('beforeend', weatherCardHtml(a)); }
  // nouvelle sortie ou position connue depuis la dernière fois : on complète la météo
  const home = homePos(a.runs); const sig = `${a.runs.length}:${home ? home.join(',') : ''}`;
  if (sig === lastSig) return; lastSig = sig;
  setTimeout(async () => {
    const n = await ensureWeather(a.runs, a.vdot).catch((e) => { console.warn('météo', e); return 0; });
    if (n) window.dispatchEvent(new CustomEvent('carnet-weather', { detail: n }));
    else { const c = $('#forme .wxcard'); if (c) c.outerHTML = weatherCardHtml(a); }
  }, 1500);
});
document.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest('[data-wxpos]') as HTMLButtonElement | null; if (!b) return;
  b.disabled = true; const ok = await askPosition(); if (!ok) { b.disabled = false; b.textContent = 'Position refusée : autorise-la dans les réglages du téléphone'; return; }
  lastSig = ''; const A = (window as unknown as { __A?: { runs: Run[]; vdot: number } }).__A;
  if (A) { const n = await ensureWeather(A.runs, A.vdot); if (n) window.dispatchEvent(new CustomEvent('carnet-weather', { detail: n })); }
});
export { wbgt };

// nouvelles données météo : l'analyse est refaite (niveau corrigé), en gardant l'onglet et la position de lecture
import { render, selectTab } from './render';
import { analyse } from '../core/analyse';
import { DATA, profile, profileOk } from './setup';
window.addEventListener('carnet-weather', () => {
  const p = profile(); if (!DATA || !profileOk(p)) return;
  const id = document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls'); const y = window.scrollY;
  const w = window as unknown as { __quiet?: boolean }; w.__quiet = true;
  try { render(analyse(DATA, p)); if (id) selectTab(id); } finally { w.__quiet = false; }
  requestAnimationFrame(() => window.scrollTo(0, y));
});
