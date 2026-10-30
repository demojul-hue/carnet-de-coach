<script lang="ts">
  // Onglet « Groupes » : compte (passkey), amis, groupes et défis. Les données de santé et les sorties ne quittent pas le téléphone :
  // le serveur calcule les scores depuis la montre, et les amis ne voient que nom, photo et résultats aux défis.
  import AccountLogin from './AccountLogin.svelte';
  import Avatar from './Avatar.svelte';
  import Recovery from './Recovery.svelte';
  import Friends from './Friends.svelte';
  import Groups from './Groups.svelte';
  import { ApiError, api, createAccount, errText, hasAccess, loginPasskey, passkeysOk, post, squarePhoto, type Board, type Friends as FriendsT, type Me } from './api';
  import { cite } from '../../core/sources';
  import { store } from '../../core/util';
  import { bilanDone } from '../../ui/bilan';
  import { openBilan } from '../../ui/bilan-sheet.svelte';
  import { setPhoto } from '../../ui/profil';
  import { corosConnect, refreshStatus, syncCfg, updateSyncUi } from '../sync';

  let { nonce }: { nonce: number } = $props();
  let access = $state(hasAccess());
  let me: Me | null = $state(null); let F: FriendsT | null = $state(null); let B: Board | null = $state(null);
  let cur: string | null = $state(store.get('coach-team-cur') || null);
  let linkInvite: { id: string; name: string; members: number } | null = $state(null);
  let loading = $state(false); let msg = $state(''); let note = $state(''); let busy = $state(false);
  let username = $state(''); let recovery: string | null = $state(null);
  let renaming = $state(false); let newName = $state('');
  let refreshedAt = 0; let owner = $state(false);
  const pk = passkeysOk();
  /** Téléphone relié par le code d'accès du propriétaire : on passe à une connexion sans code, qui donne droit à un compte. */
  function leaveOwner() {
    const c = syncCfg(); delete c.token; store.set('coach-sync', c); refreshStatus(); updateSyncUi();
    window.dispatchEvent(new Event('carnet-session')); corosConnect();
  }

  async function select(id: string | null) {
    cur = id; store.set('coach-team-cur', id);
    try { B = id ? await api<Board>('/teams/' + id) : null; } catch (e) { B = null; msg = errText(e); }
  }
  async function reload() {
    access = hasAccess(); if (!access) { me = null; return; }
    loading = true;
    try {
      owner = false;
      const m = await api<Me>('/me'); me = m; msg = ''; setPhoto(m.profile.photo);
      if (!m.account) { F = null; B = null; if (!username) username = (m.profile.name || '').toLowerCase().replace(/[^a-z0-9._-]+/g, '').slice(0, 24); return; }
      const ids = m.teams.map((t) => t.id); if (!cur || !ids.includes(cur)) cur = ids[0] || null;
      const inv = store.get('coach-team-invite'); linkInvite = null;
      if (inv) {
        try { const pv = await api<{ id: string; name: string; members: number; member: boolean }>('/teams/preview?code=' + encodeURIComponent(inv));
          if (pv.member) { store.set('coach-team-invite', null); cur = pv.id; } else linkInvite = pv; }
        catch { store.set('coach-team-invite', null); }
      }
      const [f] = await Promise.all([api<FriendsT>('/friends'), select(cur)]); F = f;
      // score de plus de 6 h (ou jamais calculé) : le serveur le recalcule à partir de la montre
      const sc = m.score; if (m.teams.length && (!sc || Date.now() - sc.at > 6 * 3600e3) && Date.now() - refreshedAt > 10 * 60e3) refreshScore(true);
    } catch (e) { owner = (e as ApiError).status === 409; msg = owner ? '' : errText(e); } finally { loading = false; }
  }
  async function refreshScore(auto = false) {
    refreshedAt = Date.now(); note = 'Calcul de ton score à partir de ta montre…';
    try { await post('/me/score/refresh'); note = ''; await reload(); } catch (e) { note = auto ? '' : errText(e); }
  }
  $effect(() => { void nonce; reload(); });
  $effect(() => { const f = () => { if (hasAccess() !== access) reload(); }; window.addEventListener('carnet-session', f); return () => window.removeEventListener('carnet-session', f); });

  async function doCreate() {
    busy = true; msg = '';
    try { const r = await createAccount(username.trim()); recovery = r.recovery || null; await reload(); } catch (e) { msg = errText(e); } finally { busy = false; }
  }
  async function doLogin() {
    busy = true; msg = '';
    try { await loginPasskey(); await reload(); } catch (e) { msg = errText(e); } finally { busy = false; }
  }
  async function addPasskey() {
    busy = true; msg = '';
    try { await createAccount(); note = 'Passkey ajoutée.'; await reload(); } catch (e) { msg = errText(e); } finally { busy = false; }
  }
  async function rename() {
    msg = '';
    try { await post('/account/rename', { username: newName.trim() }); renaming = false; await reload(); } catch (e) { msg = errText(e); }
  }
  async function photo(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    try { await post('/me/profile', { photo: await squarePhoto(f) }); await reload(); } catch (err) { msg = errText(err); }
  }
</script>

<div class="tabhead"><span class="eyebrow">Entre amis</span><h2>Groupes et défis</h2>
  <p class="lede">Ajoute tes partenaires d’entraînement, forme un groupe et lancez-vous des défis : Most Improved Runner, kilomètres du mois, régularité, plus longue sortie. Ton serveur calcule tout depuis ta montre : personne ne peut tricher, et tes amis ne voient que ton nom, ta photo et tes résultats aux défis.</p></div>

{#if recovery}<div class="g12"><Recovery code={recovery} done={() => { recovery = null; if (!bilanDone()) openBilan(); }} /></div>{/if}

{#if !access}
  <div class="g12"><AccountLogin done={reload} /></div>
{:else if owner}
  <div class="g12"><div class="card s12 taccount"><h3>Crée ton compte</h3>
    <p><span>Ce téléphone est relié à ton serveur par le code d’accès du propriétaire.</span> <span>Les comptes, les amis et les groupes demandent la connexion sans code.</span></p>
    <p class="cap"><span>Touche le bouton : tu autorises COROS une dernière fois, tes sorties reviennent toutes seules, puis tu crées ton compte ici.</span> <span>Pour Garmin, colle ensuite ta clé avec « Connecter Garmin ».</span></p>
    <div class="actions"><button type="button" class="btn" id="leaveOwner" onclick={leaveOwner}>Passer à un compte</button></div></div></div>
{:else if !me}
  {#if msg}<p class="err">{msg}</p>{:else if loading}<p class="small muted">Chargement…</p>{/if}
{:else if !me.account}
  <div class="g12">
    <div class="card s12 taccount tcreate"><h3>Crée ton compte</h3>
      <p class="cap"><span>Un nom d’utilisateur pour que tes amis te trouvent, et une passkey pour te connecter : Face ID, empreinte ou code du téléphone.</span> <span>Pas de mot de passe, pas d’adresse e-mail.</span></p>
      {#if pk}
        <div class="tforms"><div class="field"><label for="aUser">Nom d’utilisateur</label>
          <input id="aUser" type="text" maxlength="24" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ex. julien.d" bind:value={username}></div>
          <button type="button" class="btn" id="aCreate" disabled={busy || username.trim().length < 3} onclick={doCreate}>Créer mon compte</button></div>
        <p class="small muted">3 à 24 caractères : lettres, chiffres, point, tiret ou soulignement.</p>
        <p class="small"><span>Déjà un compte sur un autre téléphone ?</span> <button type="button" class="linklike" disabled={busy} onclick={doLogin}>Me connecter avec ma passkey</button></p>
      {:else}<p class="err">Ce navigateur ne gère pas les passkeys. Ouvre l’appli installée, ou un navigateur récent.</p>{/if}
      {#if msg}<p class="err">{msg}</p>{/if}
    </div>
  </div>
{:else}
  <div class="g12">
    <div class="card s12 tprofile"><h3>Ton profil</h3>
      <div class="tp-row">
        <label class="tp-photo" title="Changer la photo"><Avatar m={{ name: me.account.username, photo: me.profile.photo }} cls="ava-l" /><span class="tp-edit">Photo</span><input type="file" accept="image/*" id="tPhoto" hidden onchange={photo}></label>
        <div class="tp-name">
          {#if renaming}
            <div class="tforms"><div class="field"><label for="aRename">Nouveau nom d’utilisateur</label><input id="aRename" type="text" maxlength="24" autocapitalize="none" bind:value={newName}></div>
              <button type="button" class="btn sm" onclick={rename}>Enregistrer</button><button type="button" class="btn ghost sm" onclick={() => (renaming = false)}>Annuler</button></div>
          {:else}
            <b class="tp-user" translate="no">{me.account.username}</b>
            <p class="small muted">{me.account.passkeys > 1 ? `${me.account.passkeys} passkeys` : '1 passkey'}</p>
            <div class="actions"><button type="button" class="btn ghost sm" onclick={() => { renaming = true; newName = me ? me.account!.username : ''; }}>Changer de nom</button>
              <button type="button" class="btn ghost sm" disabled={busy} onclick={addPasskey}>Ajouter une passkey</button>
              <button type="button" class="btn ghost sm" data-gobilan>Mon bilan d’athlète</button>
              <button type="button" class="btn ghost sm" id="tLogout" onclick={() => document.getElementById('logoutBtn')?.click()}>Me déconnecter</button></div>
          {/if}
        </div>
      </div>
      {#if msg}<p class="err">{msg}</p>{/if}
      {#if note}<p class="small muted">{note}</p>{/if}
    </div>
    <Friends {F} {reload} />
    <Groups {me} {F} {B} {cur} {linkInvite} {reload} {select} refreshScore={() => refreshScore(false)} />
    <div class="card s12"><h3>Comment les défis sont calculés</h3>
      <ol class="tsteps">
        <li><b>Most Improved Runner.</b> Chaque sortie de 3 km ou plus (hors trail et tapis) donne un indice de niveau, le VDOT, selon les formules de Daniels et Gilbert{@html cite('daniels')}. Ton niveau sur 3 mois est la moyenne de tes 2 meilleures sorties ; la progression compare les 3 derniers mois aux 3 premiers de la période.</li>
        <li><b>Défis du mois.</b> Kilomètres courus, jours avec au moins une sortie, et plus longue sortie, du 1er au dernier jour du mois.</li>
      </ol>
      <p class="cap">Périodes du Most Improved : les 12 derniers mois (le classement bouge en continu), et la saison civile, janvier-mars contre octobre-décembre, dont le podium est figé et archivé en fin d’année. C’est une progression brute : les coureurs qui débutent progressent plus vite, c’est la règle du jeu.</p>
    </div>
  </div>
{/if}
