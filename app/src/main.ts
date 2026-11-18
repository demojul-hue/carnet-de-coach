// Point d'entrée de l'appli (aperçu et fichier autonome) : les modules sont chargés dans l'ordre d'origine.
import './core/sources';
import './core/util';
import './core/csv';
import './core/fit';
import './ui/setup';
import './core/zip';
import './core/analyse';
import './core/labo';
import './ui/charts';
import './ui/render';
import './ui/extras';
import './ui/illustrations';
import './ui/watch';
import './ui/tabs';
import './ui/objectifs';
import './ui/plan';
import './ui/i18n';
import './ui/theme';
import './ui/explain';
import './ui/renfo';
import './ui/demarrer.svelte';
import './ui/forme.svelte';
import './ui/live/live';
import './ui/bilan-sheet.svelte';
import './ui/weather';
import './ui/nav';
import './ui/a11y';
import './ui/today';
import './ui/accueil.svelte';
import './ui/debrief';
import './ui/cycle.svelte';
import './ui/classement';
import './ui/barres3d';
import './ui/debutant.svelte';
import './ui/premier.svelte';
import './ui/nutrition';
import './ui/sport';
import { HOOKS, store } from './core/util';
import { bilanDone } from './ui/bilan';
import { openBilan, bilanOpen } from './ui/bilan-sheet.svelte';
// sans serveur (fichier autonome, aperçu) : le bilan est proposé une fois, gardé sur l'appareil.
// L'appli installée a son propre accueil (compte puis bilan) : pwa/onboarding.svelte.ts.
(HOOKS.render as Array<() => void>).push(() => {
  const w = window as unknown as { __ONBOARD?: boolean; __BILAN_ASKED?: boolean };
  if (w.__ONBOARD || w.__BILAN_ASKED || bilanDone() || bilanOpen() || store.get('coach-bilan-later')) return;
  w.__BILAN_ASKED = true;
  setTimeout(() => openBilan({ intro: 'Pour adapter ton plan, ton coach a besoin de te connaître : santé, blessures, emploi du temps, sommeil. Compte 5 minutes ; tes réponses restent sur cet appareil.', then: () => { if (!bilanDone()) store.set('coach-bilan-later', Date.now()); } }), 800);
});
