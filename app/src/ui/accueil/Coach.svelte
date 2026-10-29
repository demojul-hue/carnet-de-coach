<script lang="ts">
  // Le coach parle : une bulle courte tirée de tes vrais chiffres, un orbe 3D qui s'anime, « Autre conseil » et « Écouter ».
  import { LANG } from '../../core/util';
  import type { Parole } from '../../core/coach';

  let { items }: { items: Parole[] } = $props();
  let i = $state(0);
  let parle = $state(false);
  let bulle: HTMLElement | undefined = $state();
  const cur = $derived(items[i % items.length]);
  const voix = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const LANGS: Record<string, string> = { fr: 'fr-FR', en: 'en-GB', pt: 'pt-PT' };

  function suivant() { i = (i + 1) % items.length; }
  function ecouter() {
    const texte = bulle?.querySelector('.ac-bt')?.textContent?.trim(); if (!texte) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(texte); u.lang = LANGS[LANG] || 'fr-FR';
      u.onend = u.onerror = () => { parle = false; };
      parle = true; speechSynthesis.speak(u);
    } catch { parle = false; }
  }
</script>

<section class="ac-coach" class:parle aria-label="Ton coach">
  <div class="ac-orb" aria-hidden="true"><i class="r1"></i><i class="r2"></i><i class="core"></i></div>
  <div class="ac-bulle" data-ton={cur.ton} bind:this={bulle}>
    <span class="ac-bn">Ton coach</span>
    {#key cur.id + cur.texte}<p class="ac-bt" aria-live="polite"><span>{cur.texte}</span></p>{/key}
    <div class="ac-ba">
      {#if items.length > 1}<button type="button" class="ac-link" onclick={suivant}>Autre conseil</button>{/if}
      {#if voix}<button type="button" class="ac-link" onclick={ecouter}>Écouter</button>{/if}
    </div>
  </div>
</section>
