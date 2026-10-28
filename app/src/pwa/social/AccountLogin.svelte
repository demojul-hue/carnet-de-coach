<script lang="ts">
  // Connexion à un compte existant : passkey, ou code de secours si le téléphone a été perdu.
  // Affiché dans l'onglet Groupes et sur l'écran d'accueil d'un téléphone neuf.
  import Recovery from './Recovery.svelte';
  import { errText, hasAccess, loginPasskey, passkeysOk, recoverAccount } from './api';

  let { panel = false, done = () => {} }: { panel?: boolean; done?: () => void } = $props();
  let access = $state(hasAccess()); let busy = $state(false); let msg = $state(''); let ok = $state('');  // nom du compte connecté
  let showRec = $state(false); let recCode = $state(''); let recovery: string | null = $state(null);
  const pk = passkeysOk();
  /** Affiché au niveau de la page : l'écran d'accueil (parent) peut être masqué pendant que le code est montré. */
  function portal(node: HTMLElement) { document.body.appendChild(node); return { destroy() { node.remove(); } }; }
  $effect(() => { const f = () => { access = hasAccess(); }; window.addEventListener('carnet-session', f); return () => window.removeEventListener('carnet-session', f); });

  async function login() {
    busy = true; msg = '';
    try { const u = await loginPasskey(); ok = u; done(); } catch (e) { msg = errText(e); } finally { busy = false; }
  }
  async function recover() {
    busy = true; msg = '';
    try { const r = await recoverAccount(recCode); recovery = r.recovery; recCode = ''; showRec = false; ok = r.username; } catch (e) { msg = errText(e); } finally { busy = false; }
  }
</script>

{#if recovery}
  <!-- plein écran : l'écran d'accueil disparaît dès que les sorties arrivent, le code ne doit pas partir avec lui -->
  <div class="rec-ov" role="dialog" aria-modal="true" use:portal><div><Recovery code={recovery} done={() => { recovery = null; done(); }} /></div></div>
{:else if !access}
  <div class={panel ? 'acct-panel' : 'card s12 taccount'}>
    {#if panel}<p class="small"><b>Déjà un compte ?</b></p>{:else}<h3>Ton compte</h3>{/if}
    {#if pk}
      {#if !panel}<p><span>Tu as déjà un compte ?</span> <span>Connecte-toi avec ta passkey : Face ID, empreinte ou code du téléphone, sans mot de passe.</span></p>{/if}
      <div class="actions"><button type="button" class={panel ? 'btn ghost' : 'btn'} id={panel ? 'pkLoginP' : 'pkLogin'} disabled={busy} onclick={login}>Me connecter avec ma passkey</button>
        <button type="button" class="btn ghost sm" onclick={() => (showRec = !showRec)} aria-expanded={showRec}>J’ai perdu mon téléphone</button></div>
    {:else}
      <div class="actions"><button type="button" class="btn ghost sm" onclick={() => (showRec = !showRec)} aria-expanded={showRec}>Retrouver mon compte avec mon code de secours</button></div>
    {/if}
    {#if showRec}
      <div class="tforms"><div class="field"><label for={panel ? 'recCodeP' : 'recCode'}>Code de secours</label><input id={panel ? 'recCodeP' : 'recCode'} type="text" autocomplete="off" autocapitalize="characters" bind:value={recCode}></div>
        <button type="button" class="btn ghost" disabled={busy || recCode.trim().length < 8} onclick={recover}>Retrouver mon compte</button></div>
    {/if}
    {#if !panel}<p class="cap"><span>Nouveau ?</span> <span>Connecte d’abord ta montre : tes défis sont calculés à partir de ses sorties.</span> <span>Tu crées ensuite ton compte ici, en quelques secondes.</span></p>
      <div class="actions"><button type="button" class="btn ghost" onclick={() => document.getElementById('editBtn')?.click()}>Connecter ma montre</button></div>{/if}
    {#if msg}<p class="err">{msg}</p>{/if}
  </div>
{:else if ok && panel}<p class="small ok-txt"><span>Connecté :</span> <b translate="no">{ok}</b></p>{/if}

<style>
  .rec-ov { position: fixed; inset: 0; z-index: 1001; background: var(--paper); overflow-y: auto; display: flex; padding: calc(24px + env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom)); }
  .rec-ov > div { margin: auto; width: 100%; max-width: 460px; }
</style>
