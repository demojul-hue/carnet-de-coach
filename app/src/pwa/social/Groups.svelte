<script lang="ts">
  // Groupes d'amis : invitations, création, et défis du groupe choisi.
  import BoardView from './Board.svelte';
  import { errText, post, twoTap, type Board, type Friends, type Me } from './api';
  import { store } from '../../core/util';
  import { trStr } from '../../ui/i18n';

  let { me, F, B, cur, linkInvite, reload, select, refreshScore }: {
    me: Me; F: Friends | null; B: Board | null; cur: string | null; linkInvite: { id: string; name: string; members: number } | null;
    reload: () => Promise<void>; select: (id: string | null) => Promise<void>; refreshScore: () => void;
  } = $props();
  let msg = $state(''); let ok = $state(''); let newName = $state(''); let code = $state('');
  let inviting = $state(false); let picked: string[] = $state([]); let copied = $state(false);
  const confirm = twoTap(); let leaving = $state(false);
  const curT = $derived(me.teams.find((t) => t.id === cur) || null);
  // amis qu'on peut encore inviter dans le groupe affiché
  const invitable = $derived(F && B ? F.friends.filter((f) => !B.members.some((m) => m.id === f.id) && !B.invited.some((i) => i.id === f.id)) : []);

  async function run(fn: () => Promise<unknown>, okMsg = '') {
    msg = ''; ok = '';
    try { await fn(); ok = okMsg; } catch (e) { msg = errText(e); }
  }
  const create = () => run(async () => { const t = await post<{ id: string }>('/teams', { name: newName }); newName = ''; await reload(); await select(t.id); }, 'Groupe créé : invite tes amis.');
  const join = (c: string) => run(async () => { const t = await post<{ id: string }>('/teams/join', { code: c.trim() }); store.set('coach-team-invite', null); code = ''; await reload(); await select(t.id); }, 'Bienvenue dans le groupe !');
  const answer = (id: string, yes: boolean) => run(async () => { await post(`/teams/${id}/${yes ? 'accept' : 'decline'}`); await reload(); if (yes) await select(id); }, yes ? 'Bienvenue dans le groupe !' : '');
  const sendInvites = () => run(async () => { const r = await post<{ invited: number }>(`/teams/${cur}/invite`, { ids: picked }); picked = []; inviting = false; await select(cur); return r; }, 'Invitation envoyée.');
  function leave() {
    if (!curT) return;
    if (!confirm(curT.id)) { leaving = true; setTimeout(() => (leaving = false), 4000); return; }
    leaving = false; run(async () => { await post('/teams/leave', { id: curT.id }); await reload(); await select(null); });
  }
  async function shareLink() {
    if (!curT) return;
    const link = new URL('./?team=' + encodeURIComponent(curT.id), location.href).href;
    const text = `« ${curT.name} » · ` + trStr('Rejoins mon groupe sur le Carnet de coach et lançons-nous des défis.');
    try { if (navigator.share) { await navigator.share({ title: 'Carnet de coach', text, url: link }); return; } } catch (err) { if ((err as Error).name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text + ' ' + link); copied = true; setTimeout(() => (copied = false), 3000); } catch { prompt('Lien d’invitation', link); }
  }
</script>

{#if linkInvite}
  <div class="card s12 tinvite"><h3>Invitation</h3>
    <p><span>Tu es invité à rejoindre le groupe</span> <b translate="no">{linkInvite.name}</b> <span>({linkInvite.members > 1 ? `${linkInvite.members} membres` : '1 membre'})</span></p>
    <div class="actions"><button type="button" class="btn" data-tjoin={linkInvite.id} onclick={() => join(linkInvite.id)}>Rejoindre le groupe</button>
      <button type="button" class="btn ghost" onclick={() => { store.set('coach-team-invite', null); reload(); }}>Ignorer</button></div></div>
{/if}
{#each me.invites as inv (inv.id)}
  <div class="card s12 tinvite"><h3>Invitation</h3>
    <p><b translate="no">{inv.from}</b> <span>t’invite dans le groupe</span> <b translate="no">{inv.name}</b> <span>({inv.members > 1 ? `${inv.members} membres` : '1 membre'})</span></p>
    <div class="actions"><button type="button" class="btn" data-ginv={inv.id} onclick={() => answer(inv.id, true)}>Rejoindre</button>
      <button type="button" class="btn ghost" onclick={() => answer(inv.id, false)}>Refuser</button></div></div>
{/each}

<div class="card s12 tgroups"><h3>Tes groupes</h3>
  {#if me.teams.length}
    <div class="seg tteams" role="group" aria-label="Groupes">
      {#each me.teams as t (t.id)}<button type="button" data-tteam={t.id} aria-pressed={t.id === cur} onclick={() => select(t.id)}><span translate="no">{t.name}</span> · {t.members}</button>{/each}
    </div>
    {#if curT}
      <div class="actions">
        <button type="button" class="btn" id="tInvite" onclick={() => (inviting = !inviting)} aria-expanded={inviting}>Inviter des amis</button>
        <button type="button" class="btn ghost sm" onclick={shareLink}>{copied ? 'Lien copié' : 'Partager un lien'}</button>
        <button type="button" class="btn ghost sm" id="tLeave" onclick={leave}>{leaving ? 'Appuie encore pour quitter' : 'Quitter ce groupe'}</button>
        <span class="small muted">Code : <b class="mono" translate="no">{curT.id}</b></span>
      </div>
      {#if inviting}
        <div class="tpick">
          {#if invitable.length}
            {#each invitable as f (f.id)}<label class="tpk"><input type="checkbox" value={f.id} bind:group={picked}> <span translate="no">{f.name}</span></label>{/each}
            <button type="button" class="btn sm" id="tSendInv" disabled={!picked.length} onclick={sendInvites}>Envoyer l’invitation</button>
          {:else}<p class="small muted">Tous tes amis sont déjà dans ce groupe ou invités. Ajoute d’abord des amis, ou partage le lien.</p>{/if}
          {#if B && B.invited.length}<p class="small muted"><span>Déjà invités :</span> {#each B.invited as i, k (i.id)}{k ? ', ' : ''}<span translate="no">{i.name}</span>{/each}</p>{/if}
        </div>
      {/if}
    {/if}
  {:else}
    <p class="cap">Tu n’es dans aucun groupe pour l’instant : crée le tien et invite tes amis, ou rejoins un groupe avec son code.</p>
  {/if}
  <div class="tforms">
    <div class="field"><label for="tNew">Créer un groupe</label><input id="tNew" type="text" maxlength="40" placeholder="ex. Les Liégeois" bind:value={newName}></div>
    <button type="button" class="btn ghost" id="tCreate" disabled={newName.trim().length < 2} onclick={create}>Créer</button>
    <div class="field"><label for="tCode">Rejoindre avec un code</label><input id="tCode" type="text" maxlength="24" placeholder="code reçu" bind:value={code}></div>
    <button type="button" class="btn ghost" id="tJoin" disabled={code.trim().length < 8} onclick={() => join(code)}>Rejoindre</button>
  </div>
  {#if msg}<p class="err">{msg}</p>{:else if ok}<p class="small ok-txt">{ok}</p>{/if}
</div>

{#if B}
  <div class="card s12 tboardcard"><h3 translate="no">{B.name}</h3>
    <BoardView {B} />
    <div class="actions"><button type="button" class="btn ghost sm" id="tRefresh" onclick={refreshScore}>Recalculer mon score</button></div>
  </div>
{/if}
