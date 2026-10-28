<script lang="ts">
  // Amis : recherche par nom d'utilisateur, demandes à accepter, liste. Les amis ne voient que ton nom, ta photo et tes résultats aux défis.
  import Avatar from './Avatar.svelte';
  import { api, errText, post, twoTap, type Card, type Friends } from './api';

  let { F, reload }: { F: Friends | null; reload: () => Promise<void> } = $props();
  let q = $state(''); let hits: Card[] = $state([]); let searching = $state(false); let msg = $state('');
  let t = 0; const confirm = twoTap(); let confirmId = $state('');

  function search() {
    clearTimeout(t); const s = q.trim();
    if (s.length < 2) { hits = []; return; }
    t = window.setTimeout(async () => {
      searching = true;
      try { hits = await api<Card[]>('/users/search?q=' + encodeURIComponent(s)); msg = ''; } catch (e) { msg = errText(e); } finally { searching = false; }
    }, 300);
  }
  async function act(action: string, c: Card) {
    if (action === 'remove' && !confirm(c.id)) { confirmId = c.id; return; }
    confirmId = '';
    try {
      const r = await post<{ status: Card['status'] }>('/friends/' + action, { id: c.id });
      hits = hits.map((h) => (h.id === c.id ? { ...h, status: r.status } : h)); msg = ''; await reload();
    } catch (e) { msg = errText(e); }
  }
</script>

<div class="card s12 tfriends">
  <h3>Tes amis</h3>
  <div class="field"><label for="fSearch">Ajouter un ami</label>
    <input id="fSearch" type="search" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="nom d’utilisateur" bind:value={q} oninput={search}></div>
  {#if hits.length}
    <ul class="flist">
      {#each hits as c (c.id)}
        <li><Avatar m={c} cls="ava-s" /><b translate="no">{c.name}</b>
          {#if c.status === 'ami'}<span class="chip ok">ami</span>
          {:else if c.status === 'demandé'}<span class="chip info">demande envoyée</span><button type="button" class="btn ghost sm" onclick={() => act('cancel', c)}>Annuler</button>
          {:else if c.status === 'te demande'}<button type="button" class="btn sm" onclick={() => act('accept', c)}>Accepter</button>
          {:else}<button type="button" class="btn sm" data-add={c.name} onclick={() => act('request', c)}>Ajouter</button>{/if}
        </li>
      {/each}
    </ul>
  {:else if q.trim().length >= 2 && !searching}<p class="small muted">Aucun coureur à ce nom.</p>{/if}

  {#if F && F.incoming.length}
    <h4>Demandes reçues</h4>
    <ul class="flist fin">
      {#each F.incoming as c (c.id)}
        <li><Avatar m={c} cls="ava-s" /><b translate="no">{c.name}</b><span class="small muted">veut être ton ami</span>
          <button type="button" class="btn sm" data-accept={c.name} onclick={() => act('accept', c)}>Accepter</button>
          <button type="button" class="btn ghost sm" onclick={() => act('decline', c)}>Refuser</button></li>
      {/each}
    </ul>
  {/if}

  {#if F && F.friends.length}
    <ul class="flist">
      {#each F.friends as c (c.id)}
        <li><Avatar m={c} cls="ava-s" /><b translate="no">{c.name}</b>
          <button type="button" class="btn ghost sm" onclick={() => act('remove', c)}>{confirmId === c.id ? 'Appuie encore pour retirer' : 'Retirer'}</button></li>
      {/each}
    </ul>
  {:else if F}<p class="cap">Cherche tes partenaires d’entraînement par leur nom d’utilisateur. Une fois amis, vous pouvez créer un groupe et vous lancer des défis.</p>{/if}

  {#if F && F.outgoing.length}
    <p class="small muted"><span>En attente :</span> {#each F.outgoing as c, i (c.id)}{i ? ', ' : ''}<span translate="no">{c.name}</span>{/each}</p>
  {/if}
  {#if msg}<p class="err">{msg}</p>{/if}
</div>
