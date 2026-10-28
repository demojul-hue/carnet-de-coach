<script lang="ts">
  // Code de secours, montré une seule fois (création du compte ou récupération).
  let { code, done }: { code: string; done: () => void } = $props();
  let copied = $state(false);
  async function copy() { try { await navigator.clipboard.writeText(code); copied = true; } catch { /* le code reste affiché */ } }
</script>
<div class="card s12 trecovery" role="alert"><h3>Ton code de secours</h3>
  <p class="rcode mono" translate="no">{code}</p>
  <p class="cap"><span>Note-le dans un endroit sûr : il ne sera plus affiché.</span> <span>Il te permet de retrouver ton compte si tu perds ton téléphone.</span></p>
  <div class="actions"><button type="button" class="btn ghost sm" onclick={copy}>{copied ? 'Code copié' : 'Copier le code'}</button>
    <button type="button" class="btn sm" id="recDone" onclick={done}>C’est noté</button></div></div>
