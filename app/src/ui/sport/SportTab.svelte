<script lang="ts">
  // Page « Mon sport » (Progrès) : les repères du vélo et de la natation, comme le VDOT et les allures pour la course.
  // Volume des 4 dernières semaines, FTP et zones de puissance, CSS et allures au 100 m, temps estimés sur les épreuves.
  import { SPORTS, TITRE_SPORT, zonesPuissance, zonesNatation, wkg, allure100, estimFtp, estimCss, type Profil } from '../../core/profil.ts';
  import { EVENTS } from '../../core/multisport.ts';
  import { cite } from '../../core/sources';
  import { DAY, fP, fT, nf0, nf1, store } from '../../core/util';
  import { parseHMS } from '../../core/temps';
  import { msEstimate, msPrefs, MS_KEY } from '../multiplan';
  import { profil, onProfil, refreshProfil } from '../sport';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { A }: { A: any } = $props();
  let p: Profil = $state(profil());
  $effect(() => onProfil(() => { p = profil(); }));
  let ms = $state(msPrefs());
  const kg = $derived(+(A?.p?.weight) || 0);
  const O = $derived(((A?.other || []) as { date: number; sport: string; km: number; mov: number; hrAvg: number | null }[]));
  const recent = (sp: string, d = 28) => O.filter((o) => o.sport === sp && o.date > A.today - d * DAY);
  const tot = (l: { km: number; mov: number }[]) => ({ n: l.length, h: l.reduce((s, o) => s + o.mov, 0) / 3600, km: l.reduce((s, o) => s + o.km, 0) });
  const bike = $derived(tot(recent('bike'))); const swim = $derived(tot(recent('swim')));
  const vMoy = $derived(bike.h > 0 ? bike.km / bike.h : null);
  const pace = $derived(swim.km > 0 ? allure100(swim.h * 3600, swim.km) : null);
  const runs4 = $derived(((A?.runs || []) as { date: number; km: number; mov: number }[]).filter((r) => r.date > A.today - 28 * DAY));
  // 12 semaines : heures par sport
  const weeks = $derived.by(() => {
    const w0 = A.today - (((new Date(A.today).getUTCDay() + 6) % 7) * DAY) - 11 * 7 * DAY;
    return Array.from({ length: 12 }, (_, i) => {
      const a = w0 + i * 7 * DAY, b = a + 7 * DAY; const inW = (t: number) => t >= a && t < b;
      const h = (sp: string) => O.filter((o) => o.sport === sp && inW(o.date)).reduce((s, o) => s + o.mov, 0) / 3600;
      return { t: a, run: ((A?.runs || []) as { date: number; mov: number }[]).filter((r) => inW(r.date)).reduce((s, r) => s + r.mov, 0) / 3600, bike: h('bike'), swim: h('swim'), hike: h('hike') };
    });
  });
  const hMax = $derived(Math.max(1, ...weeks.map((w) => w.run + w.bike + w.swim + w.hike)));
  const sports = $derived(SPORTS[p]);
  const show = (s: 'run' | 'bike' | 'swim') => sports.includes(s);
  const events = $derived(Object.entries(EVENTS).filter(([, e]) => (p === 'triathlete' ? e.kind === 'tri' : p === 'cycliste' ? e.kind === 'bike' : p === 'nageur' ? e.kind === 'swim' : false)));
  const est = (k: string) => { try { return msEstimate(A, k).total; } catch { return null; } };

  let ftpIn = $state(ms.ftp ? String(ms.ftp) : ''); let cssIn = $state(ms.css ? fP(ms.css) : '');
  function save() {
    const f = +ftpIn; const c = parseHMS(cssIn);
    const next = { ...msPrefs(), ftp: f >= 80 && f <= 500 ? f : null, css: c && c >= 50 && c <= 240 ? c : null };
    store.set(MS_KEY, next); ms = next; refreshProfil();
  }
  // repères lus sur la montre, et tests guidés
  const eFtp = $derived(estimFtp(A?.other || [], A?.today || Date.now()));
  const eCss = $derived(estimCss(A?.other || [], A?.today || Date.now()));
  function garder(o: { ftp?: number; css?: number }) {
    const next = { ...msPrefs(), ...o }; store.set(MS_KEY, next); ms = next; if (o.ftp) ftpIn = String(o.ftp); if (o.css) cssIn = fP(o.css); refreshProfil();
    (window as unknown as { __refreshPlan?: () => void }).__refreshPlan?.();
  }
  let p20In = $state(''); let t400 = $state(''); let t200 = $state(''); let testErr = $state('');
  const ftpTest = $derived(+p20In >= 80 && +p20In <= 600 ? Math.round(+p20In * 0.95) : null);
  const cssTest = $derived.by(() => { const a = parseHMS(t400), b = parseHMS(t200); return a && b && a > b * 1.6 && a < b * 2.6 ? Math.round((a - b) / 2) : null; });
  const COL: Record<string, string> = { run: 'var(--ink)', bike: 'var(--tartan)', swim: 'var(--cobalt)', hike: 'var(--grass)' };
</script>

<div class="tabhead" id="sport-top"><span class="eyebrow">Mon sport</span><h2>{TITRE_SPORT[p]}</h2>
  <p class="lede"><span>Les repères de ton sport.</span> {#if p !== 'triathlete'}<span>Le VDOT, la VMA et les projections de course sont propres à la course à pied : ils sont cachés pour ton profil.</span>{:else}<span>Les repères de course (VDOT, allures, projections) restent dans les autres pages de Progrès.</span>{/if} <span>Profil modifiable dans Moi.</span></p></div>

<div class="card sp-weeks">
  <h3>12 dernières semaines</h3>
  <svg viewBox="0 0 320 120" role="img" aria-label="Heures d’entraînement par semaine et par sport">
    {#each weeks as w, i (w.t)}
      {@const x = 8 + i * 26}{@const parts = [['run', w.run], ['bike', w.bike], ['swim', w.swim], ['hike', w.hike]] as [string, number][]}
      {#each parts as [s, h], j (s)}{@const y0 = parts.slice(0, j).reduce((a, [, v]) => a + v, 0)}<rect x={x} width="18" y={104 - ((y0 + h) / hMax) * 96} height={(h / hMax) * 96} fill={COL[s]} rx="2" />{/each}
    {/each}
    <line x1="4" x2="316" y1="104.5" y2="104.5" stroke="var(--line)" />
    <text x="4" y="117" class="ax">{`${nf1.format(hMax)} h max`}</text>
  </svg>
  <p class="small muted sp-leg"><span><i style="background:var(--ink)"></i> Course</span> <span><i style="background:var(--tartan)"></i> Vélo</span> <span><i style="background:var(--cobalt)"></i> Natation</span> <span><i style="background:var(--grass)"></i> Randonnée</span></p>
</div>

{#if show('bike')}
  <div class="card">
    <h3>Vélo</h3>
    <div class="sp-kpis">
      <div><span class="small muted">4 semaines</span><b>{nf1.format(bike.h)} h</b><span class="small muted">{`${bike.n} sorties · ${nf0.format(bike.km)} km`}</span></div>
      <div><span class="small muted">Vitesse moyenne</span><b>{vMoy ? `${nf1.format(vMoy)} km/h` : '—'}</b></div>
      <div><span class="small muted">FTP</span><b>{ms.ftp ? `${ms.ftp} W` : '—'}</b><span class="small muted">{ms.ftp && kg ? `${nf1.format(wkg(ms.ftp, kg)!)} W/kg` : ''}</span></div>
    </div>
    {#if ms.ftp}
      <table class="sp-z"><caption class="small muted">Zones de puissance {@html cite('coggan')}</caption><tbody>
        {#each zonesPuissance(ms.ftp) as z, i (z.nom)}<tr><td><b>{`Z${i + 1}`}</b> <span>{z.nom}</span></td><td class="mono">{z.a == null ? `> ${z.de} W` : `${z.de}–${z.a} W`}</td></tr>{/each}
      </tbody></table>
    {:else}<p class="small muted"><span>Renseigne ta FTP (puissance tenue environ une heure, ou 95 % de ton meilleur effort de 20 minutes) pour voir tes zones de puissance.</span></p>{/if}
  </div>
{/if}

{#if show('swim')}
  <div class="card">
    <h3>Natation</h3>
    <div class="sp-kpis">
      <div><span class="small muted">4 semaines</span><b>{nf1.format(swim.h)} h</b><span class="small muted">{`${swim.n} séances · ${nf0.format(swim.km * 1000)} m`}</span></div>
      <div><span class="small muted">Allure moyenne</span><b>{pace ? `${fP(pace)}/100 m` : '—'}</b></div>
      <div><span class="small muted">CSS</span><b>{ms.css ? `${fP(ms.css)}/100 m` : '—'}</b></div>
    </div>
    {#if ms.css}
      <table class="sp-z"><caption class="small muted">Allures de natation autour de ta CSS (règle de terrain) {@html cite('wakayoshi1992')}</caption><tbody>
        {#each zonesNatation(ms.css) as z, i (z.nom)}<tr><td><b>{`Z${i + 1}`}</b> <span>{z.nom}</span></td><td class="mono">{z.lent == null ? `> ${fP(z.rapide)}` : `${fP(z.rapide)}–${fP(z.lent)}`}<span class="small muted">/100 m</span></td></tr>{/each}
      </tbody></table>
    {:else}<p class="small muted"><span>Renseigne ta CSS (allure seuil au 100 m) : nage 400 m puis 200 m à fond ; CSS = (temps du 400 − temps du 200) ÷ 2.</span></p>{/if}
  </div>
{/if}

{#if show('run') && p === 'triathlete'}
  <div class="card">
    <h3>Course à pied</h3>
    <div class="sp-kpis">
      <div><span class="small muted">4 semaines</span><b>{nf0.format(runs4.reduce((s, r) => s + r.km, 0))} km</b><span class="small muted">{`${runs4.length} sorties`}</span></div>
      <div><span class="small muted">VDOT</span><b>{nf1.format(A.vdot)}</b></div>
      <div><span class="small muted">Allure seuil</span><b>{`${fP(A.paces?.T)}/km`}</b></div>
    </div>
  </div>
{/if}

<div class="card">
  <h3>Mes repères</h3>
  <div class="sp-form">
    {#if show('bike')}<label><span class="small muted">FTP (W)</span><input id="spFtp" type="number" inputmode="numeric" min="80" max="500" bind:value={ftpIn} placeholder="ex. 230" /></label>{/if}
    {#if show('swim')}<label><span class="small muted">CSS (par 100 m)</span><input id="spCss" type="text" inputmode="decimal" bind:value={cssIn} placeholder="ex. 1:45" /></label>{/if}
    <button type="button" class="btn ghost" id="spSave" onclick={save}>Enregistrer</button>
  </div>
</div>

{#if show('bike') || show('swim')}
  <div class="card" id="spTests">
    <h3>Tests guidés</h3>
    {#if show('bike') && eFtp}<p class="small"><span>{eFtp.base === 'p20' ? `D’après ta montre : FTP d’environ ${eFtp.ftp} W (95 % de ta meilleure puissance sur 20 min des 3 derniers mois).` : `D’après ta montre : FTP d’au moins ${eFtp.ftp} W (95 % de ta meilleure puissance normalisée sur une sortie d’environ une heure ; estimation basse).`}</span> <button type="button" class="btn ghost sm" data-use-ftp onclick={() => garder({ ftp: eFtp.ftp })}>Utiliser</button></p>{/if}
    {#if show('swim') && eCss}<p class="small"><span>{`D’après ta montre : ta meilleure allure moyenne sur une séance est ${fP(eCss.css)}/100 m. Ta CSS est sans doute un peu plus rapide : fais le test pour la mesurer.`}</span></p>{/if}
    {#if show('bike')}
      <details class="sp-test"><summary><b>Test FTP sur 20 minutes</b> <span class="small muted">vélo, environ 1 h</span></summary>
        <ol class="small">
          <li><span>20 min d’échauffement facile, avec 3 accélérations d’1 min.</span></li>
          <li><span>5 min à fond, puis 10 min faciles (ça vide les réserves pour que le test mesure ton seuil).</span></li>
          <li><span>20 min le plus fort possible, mais régulier : pars un peu en dessous et finis fort.</span></li>
          <li><span>10 min de retour au calme.</span></li>
        </ol>
        <label><span class="small muted">Puissance moyenne des 20 min (W)</span><input id="spP20" type="number" inputmode="numeric" min="80" max="600" bind:value={p20In} placeholder="ex. 250"></label>
        {#if ftpTest}<p><span>{`FTP = 95 % de ${p20In} W = ${ftpTest} W.`}</span> {@html cite('coggan')}</p><button type="button" class="btn" id="spUseFtp" onclick={() => garder({ ftp: ftpTest! })}>Enregistrer ma FTP</button>{/if}
      </details>
    {/if}
    {#if show('swim')}
      <details class="sp-test"><summary><b>Test CSS 400 m + 200 m</b> <span class="small muted">natation, environ 45 min</span></summary>
        <ol class="small">
          <li><span>Échauffement de 400 à 600 m varié, dont quelques longueurs rapides.</span></li>
          <li><span>400 m le plus vite possible, en allure régulière. Note ton temps.</span></li>
          <li><span>5 à 10 min de récupération en nageant très doucement.</span></li>
          <li><span>200 m le plus vite possible. Note ton temps.</span></li>
        </ol>
        <div class="sp-form"><label><span class="small muted">Temps du 400 m</span><input id="spT400" type="text" inputmode="decimal" bind:value={t400} placeholder="ex. 7:10"></label>
          <label><span class="small muted">Temps du 200 m</span><input id="spT200" type="text" inputmode="decimal" bind:value={t200} placeholder="ex. 3:20"></label></div>
        {#if cssTest}<p><span>{`CSS = (400 m − 200 m) ÷ 2 = ${fP(cssTest)}/100 m.`}</span> {@html cite('wakayoshi1992')}</p><button type="button" class="btn" id="spUseCss" onclick={() => garder({ css: cssTest! })}>Enregistrer ma CSS</button>
        {:else if t400 && t200}<p class="small err"><span>Vérifie les temps : le 400 m doit prendre environ deux fois le temps du 200 m.</span></p>{/if}
      </details>
    {/if}
    {#if testErr}<p class="err"><span>{testErr}</span></p>{/if}
  </div>
{/if}

{#if events.length}
  <div class="card">
    <h3>Temps estimés</h3>
    <ul class="sp-est">{#each events as [k, e] (k)}<li><span>{e.lbl}</span><b class="mono">{fT(est(k))}</b></li>{/each}</ul>
    <p class="small muted"><span>Estimation à ± 5 % à partir de ta FTP, de ta CSS et de ton niveau en course : sans ces repères, des valeurs moyennes sont utilisées.</span></p>
  </div>
{/if}

<style>
  .card { margin-bottom: 12px; display: flex; flex-direction: column; gap: 10px; }
  h3 { margin: 0; }
  .sp-kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .sp-kpis > div { display: flex; flex-direction: column; padding: 10px 12px; border-radius: 12px; background: var(--panel-2); min-width: 0; }
  .sp-kpis b { font-family: var(--f-data); font-size: 18px; }
  .sp-weeks svg { width: 100%; height: auto; }
  .sp-weeks .ax { font: 9px var(--f-data); fill: var(--ink-2); }
  .sp-leg { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 0; }
  .sp-leg i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; vertical-align: middle; margin-right: 4px; }
  .sp-z { width: 100%; border-collapse: collapse; } .sp-z caption { text-align: left; padding-bottom: 6px; }
  .sp-z td { padding: 6px 0; border-bottom: 1px solid var(--line); } .sp-z td:last-child { text-align: right; white-space: nowrap; }
  .sp-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; align-items: end; }
  .sp-form label { display: flex; flex-direction: column; gap: 4px; }
  .sp-form input { font: inherit; font-size: 16px; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line-2); border-radius: 12px; background: var(--panel); color: var(--ink); width: 100%; box-sizing: border-box; }
  .sp-est { list-style: none; margin: 0; padding: 0; } .sp-est li { display: flex; justify-content: space-between; gap: 8px; padding: 7px 0; border-bottom: 1px solid var(--line); }
  p { margin: 0; }
  .sp-test { border-top: 1px solid var(--line); padding-top: 10px; } .sp-test summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .sp-test ol { padding-left: 20px; margin: 6px 0 10px; } .sp-test label { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; }
  .sp-test input { font: inherit; font-size: 16px; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line-2); border-radius: 12px; background: var(--panel); color: var(--ink); width: 100%; box-sizing: border-box; }
  @media (max-width: 420px) { .sp-kpis b { font-size: 16px; } .sp-kpis > div { padding: 8px; } }
</style>
