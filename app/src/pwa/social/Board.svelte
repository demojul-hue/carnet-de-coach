<script lang="ts">
  // Défis d'un groupe : Most Improved Runner (12 mois, saison, podiums archivés) et défis du mois.
  import Avatar from './Avatar.svelte';
  import Podium, { type Place } from './Podium.svelte';
  import type { Board, Member, Prog } from './api';
  import { LANG, MONL, dFmt, nf1, store } from '../../core/util';

  let { B }: { B: Board } = $props();
  type Ch = 'mir' | 'km' | 'days' | 'longest';
  const CH: [Ch, string][] = [['mir', 'Most Improved'], ['km', 'Kilomètres'], ['days', 'Jours courus'], ['longest', 'Plus longue sortie']];
  let ch: Ch = $state((store.get('coach-group-ch') as Ch) || 'mir');
  let view = $state('rolling'); // rolling | season | a<année>
  let prev = $state(false);      // défis du mois : mois précédent
  function pick(c: Ch) { ch = c; store.set('coach-group-ch', c); }

  const byId = $derived(Object.fromEntries(B.members.map((m) => [m.id, m])) as Record<string, Member>);
  const views = $derived([['rolling', '12 derniers mois'], ...(B.members.some((m) => m.season) ? [['season', `Saison ${B.year}`]] : []),
    ...Object.keys(B.archives || {}).sort().reverse().map((y) => ['a' + y, `Podium ${y}`])] as [string, string][]);
  $effect(() => { if (!views.some((v) => v[0] === view)) view = 'rolling'; });
  const monthLbl = (key: string) => { const [y, m] = key.split('-').map(Number); return `${(MONL as any)[LANG][m - 1]} ${y}`; };
  const pct = (p: number) => (p > 0 ? '+' : '') + nf1.format(p) + ' %';
  const unit = (c: Ch, v: number) => c === 'days' ? (v > 1 ? `${v} jours` : `${v} jour`) : `${nf1.format(v)} km`;

  // lignes du classement selon le défi choisi
  const archive = $derived(view.startsWith('a') ? B.archives[view.slice(1)] : null);
  const key = $derived(view === 'season' ? 'season' : 'rolling') as 'season' | 'rolling';
  const progRows = $derived(B.order[key].map((id) => byId[id]).filter(Boolean));
  const ranked = $derived(progRows.filter((m) => m[key] && (m[key] as Prog).eligible));
  const mField = $derived(ch === 'mir' ? 'km' : ch) as 'km' | 'days' | 'longest';
  const monthRows = $derived(B.order[(prev ? mField + 'Prev' : mField) as keyof Board['order']].map((id) => byId[id]).filter(Boolean));
  const mVal = (m: Member) => { const x = prev ? m.prevMonth : m.month; return x ? x[mField] : 0; };
  const monthRanked = $derived(monthRows.filter((m) => mVal(m) > 0));
  const podium = $derived.by((): (Place | undefined)[] => {
    if (ch === 'mir' && archive) return archive.podium.slice(0, 3).map((p) => ({ name: p.name, photo: p.photo, val: pct(p.pct) }));
    if (ch === 'mir') return ranked.slice(0, 3).map((m) => ({ name: m.name, photo: m.photo, val: pct((m[key] as Prog).pct) }));
    return monthRanked.slice(0, 3).map((m) => ({ name: m.name, photo: m.photo, val: unit(ch, mVal(m)) }));
  });
  const oldest = $derived(B.members.map((m) => m.at).filter((x): x is number => !!x));
</script>

<div class="seg tch" role="group" aria-label="Défi">
  {#each CH as [c, l] (c)}<button type="button" data-ch={c} aria-pressed={ch === c} onclick={() => pick(c)}>{l}</button>{/each}
</div>

{#if ch === 'mir'}
  <div class="seg" role="group" aria-label="Période">
    {#each views as [k, l] (k)}<button type="button" data-tview={k} aria-pressed={view === k} onclick={() => (view = k)}>{l}</button>{/each}
  </div>
{:else}
  <div class="seg" role="group" aria-label="Mois">
    <button type="button" aria-pressed={!prev} onclick={() => (prev = false)}><span translate="no">{monthLbl(B.month)}</span></button>
    <button type="button" aria-pressed={prev} onclick={() => (prev = true)}><span translate="no">{monthLbl(B.prevMonth)}</span></button>
  </div>
{/if}

<Podium list={podium} />

{#if ch === 'mir' && archive}
  <p class="cap"><span>Saison {view.slice(1)} : niveau de janvier-mars comparé à celui d’octobre-décembre.</span> <span>Classement figé le {dFmt(archive.frozen)}.</span></p>
{:else if ch === 'mir'}
  <div class="tw"><table class="tboard"><thead><tr><th>#</th><th>Coureur</th><th>Niveau (VDOT)</th><th>Progression</th></tr></thead><tbody>
    {#each progRows as m (m.id)}{@const s = m[key]}{@const i = ranked.indexOf(m)}
      <tr class:me={m.me}><td>{i >= 0 ? i + 1 : '–'}</td>
        <td><span class="who"><Avatar {m} cls="ava-s" /><span translate="no">{m.name}</span>{#if m.me} <span class="chip info">toi</span>{/if}</span></td>
        {#if s && s.eligible}<td class="lvl">{nf1.format(s.start)} → {nf1.format(s.end)}</td><td><b class:ok-txt={s.pct >= 0}>{pct(s.pct)}</b></td>
        {:else if !m.at}<td colspan="2" class="small muted">Score pas encore calculé</td>
        {:else}<td colspan="2" class="small muted">Pas encore assez de sorties : {s ? s.nStart : 0} sur 2 au début, {s ? s.nEnd : 0} sur 2 à la fin</td>{/if}
      </tr>
    {/each}
  </tbody></table></div>
  <p class="cap"><span>{key === 'season' ? `Saison ${B.year} : niveau de janvier-mars comparé à celui des 3 derniers mois.` : 'Classement sur les 12 derniers mois.'}</span>
    {#if oldest.length}<span>Scores mis à jour automatiquement chaque jour.</span> <span>Plus ancien : {dFmt(Math.min(...oldest))}.</span>{/if}</p>
{:else}
  <div class="tw"><table class="tboard"><thead><tr><th>#</th><th>Coureur</th><th>{ch === 'km' ? 'Distance' : ch === 'days' ? 'Jours' : 'Plus longue'}</th></tr></thead><tbody>
    {#each monthRows as m (m.id)}{@const i = monthRanked.indexOf(m)}
      <tr class:me={m.me}><td>{i >= 0 ? i + 1 : '–'}</td>
        <td><span class="who"><Avatar {m} cls="ava-s" /><span translate="no">{m.name}</span>{#if m.me} <span class="chip info">toi</span>{/if}</span></td>
        <td>{#if !m.at}<span class="small muted">Score pas encore calculé</span>{:else}<b>{unit(ch, mVal(m))}</b>{/if}</td></tr>
    {/each}
  </tbody></table></div>
  <p class="cap"><span>{ch === 'km' ? 'Total des kilomètres courus dans le mois.' : ch === 'days' ? 'Nombre de jours avec au moins une sortie : la régularité paie.' : 'La sortie la plus longue du mois.'}</span> <span>Toutes les sorties de course comptent, trail et tapis compris.</span></p>
{/if}
