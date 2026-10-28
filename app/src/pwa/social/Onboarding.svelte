<script lang="ts">
  // Première ouverture : création du compte, code de secours, puis bilan de l'athlète.
  // Aussi : déverrouiller son bilan sur un nouveau téléphone (code de secours).
  import { untrack } from 'svelte';
  import Recovery from './Recovery.svelte';
  import { createAccount, errText, loginPasskey, passkeysOk, renewRecovery } from './api';
  import { pullHealth } from '../health';

  let { mode, finish }: { mode: 'account' | 'unlock' | 'recovery'; finish: (next: 'bilan' | 'done') => void } = $props();
  let step = $state(untrack(() => mode)); let username = $state(''); let busy = $state(false); let msg = $state('');
  let code: string | null = $state(null); let unlock = $state('');
  const pk = passkeysOk();
  $effect(() => { if (mode === 'recovery' && !code) renewRecovery().then((c) => { code = c; }).catch((e) => { msg = errText(e); }); });

  async function create() {
    busy = true; msg = '';
    try { const r = await createAccount(username.trim()); code = r.recovery || null; step = 'recovery'; if (!code) finish('bilan'); }
    catch (e) { msg = errText(e); } finally { busy = false; }
  }
  async function login() {
    busy = true; msg = '';
    try { await loginPasskey(); const r = await pullHealth(); if (r === 'need-code') step = 'unlock'; else finish(r === 'ok' ? 'done' : 'bilan'); }
    catch (e) { msg = errText(e); } finally { busy = false; }
  }
  async function doUnlock() {
    busy = true; msg = '';
    const r = await pullHealth(unlock); busy = false;
    if (r === 'ok') finish('done'); else if (r === 'bad-code') msg = 'Ce code ne déverrouille pas ton bilan. Vérifie-le, ou recommence le bilan.'; else msg = 'Serveur injoignable : vérifie ta connexion internet.';
  }
  async function restart() {
    busy = true; msg = '';
    try { code = await renewRecovery(); step = 'recovery'; } catch (e) { msg = errText(e); } finally { busy = false; }
  }
</script>

<div class="onb" role="dialog" aria-modal="true" aria-labelledby="onb-title">
  <div class="onb-body">
    {#if step === 'account'}
      <span class="eyebrow">Bienvenue</span>
      <h2 id="onb-title">Crée ton compte</h2>
      <p>Un nom d’utilisateur pour que tes amis te trouvent, et une passkey pour te connecter : Face ID, empreinte ou code du téléphone. Pas de mot de passe, pas d’adresse e-mail.</p>
      <p class="small muted">Ensuite, quelques questions sur ta santé, ton emploi du temps et ton passé sportif : ton plan sera construit pour toi.</p>
      {#if pk}
        <div class="field"><label for="onbUser">Nom d’utilisateur</label>
          <input id="onbUser" type="text" maxlength="24" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ex. julien.d" bind:value={username}></div>
        <p class="small muted">3 à 24 caractères : lettres, chiffres, point, tiret ou soulignement.</p>
        <button type="button" class="btn big" id="onbCreate" disabled={busy || username.trim().length < 3} onclick={create}>Créer mon compte</button>
        <button type="button" class="linklike" disabled={busy} onclick={login}>J’ai déjà un compte</button>
      {:else}<p class="err">Ce navigateur ne gère pas les passkeys. Ouvre l’appli installée, ou un navigateur récent.</p>{/if}
      {#if msg}<p class="err">{msg}</p>{/if}
      <button type="button" class="linklike muted" onclick={() => finish('bilan')}>Plus tard : répondre seulement au bilan</button>
    {:else if step === 'recovery'}
      {#if code}<Recovery {code} done={() => finish('bilan')} />{:else if msg}<p class="err">{msg}</p>{:else}<p class="small muted">Création de ton code de secours…</p>{/if}
    {:else}
      <span class="eyebrow">Ton bilan</span>
      <h2 id="onb-title">Déverrouille ton bilan</h2>
      <p>Ton bilan de santé est chiffré : sur un nouveau téléphone, il faut ton code de secours pour le lire. Personne d’autre ne l’a.</p>
      <div class="field"><label for="onbCode">Code de secours</label><input id="onbCode" type="text" autocomplete="off" autocapitalize="characters" bind:value={unlock}></div>
      <button type="button" class="btn big" disabled={busy || unlock.trim().length < 8} onclick={doUnlock}>Déverrouiller</button>
      {#if msg}<p class="err">{msg}</p>{/if}
      <p class="small muted"><span>Code perdu ?</span> <button type="button" class="linklike" disabled={busy} onclick={restart}>Recommencer le bilan avec un nouveau code</button></p>
    {/if}
  </div>
</div>

<style>
  .onb { position: fixed; inset: 0; z-index: 999; background: var(--paper); overflow-y: auto; display: flex; padding: calc(24px + env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom)); }
  .onb-body { margin: auto; width: 100%; max-width: 460px; display: flex; flex-direction: column; gap: 14px; }
  .onb-body h2 { margin: 0; font-size: 30px; }
  .onb-body p { margin: 0; }
  .onb-body input { font: inherit; font-size: 17px; min-height: 48px; width: 100%; box-sizing: border-box; padding: 10px 14px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); }
  .big { align-self: stretch; min-height: 52px; font-size: 17px; }
  .linklike { align-self: center; min-height: 44px; }
</style>
