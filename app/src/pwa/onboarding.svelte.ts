// Première ouverture de l'appli installée : compte → code de secours → bilan de l'athlète.
// Puis, à chaque ouverture : bilan synchronisé (chiffré) avec le compte, et repris s'il n'est pas terminé.
import { mount, unmount } from 'svelte';
import Onboarding from './social/Onboarding.svelte';
import { HOOKS } from '../core/util';
import { api, type Me } from './social/api';
import { setPhoto } from '../ui/profil';
import { hasAccess } from './sync';
import { pullHealth, pushHealth } from './health';
import { bilanDone, getAnswers } from '../ui/bilan';
import { openBilan, bilanOpen } from '../ui/bilan-sheet.svelte';

(window as unknown as { __ONBOARD?: boolean }).__ONBOARD = true;
const INTRO = 'Pour construire ton plan, ton coach a besoin de te connaître : santé, blessures, emploi du temps, sommeil, alimentation. Compte 5 minutes. Tu peux passer une question si tu préfères ne pas répondre.';
let shown = false; let inst: ReturnType<typeof mount> | null = null; let host: HTMLElement | null = null;

function close() { if (inst) { unmount(inst); inst = null; } if (host) { host.remove(); host = null; } document.documentElement.style.overflow = ''; }
function show(mode: 'account' | 'unlock' | 'recovery') {
  close(); host = document.createElement('div'); document.body.appendChild(host); document.documentElement.style.overflow = 'hidden';
  inst = mount(Onboarding, { target: host, props: { mode, finish: (next: 'bilan' | 'done') => { close(); if (next === 'bilan' && !bilanDone()) askBilan(); } } });
}
function askBilan() { if (!bilanOpen()) openBilan({ intro: INTRO, then: () => { sync().catch(() => {}); } }); }

/** Envoie le bilan ; un compte d'avant (code créé par le serveur) reçoit d'abord un nouveau code, montré une fois. */
async function sync() { const r = await pushHealth(); if (r === 'need-code') show('recovery'); }

export async function onboard() {
  if (shown) return; shown = true;
  if (!hasAccess()) { if (!bilanDone()) askBilan(); return; }
  let me: Me; try { me = await api<Me>('/me'); } catch (e) { if ((e as { status?: number }).status === 409) { if (!bilanDone()) askBilan(); } return; }
  setPhoto(me.profile?.photo);
  if (!me.account) { show('account'); return; }
  const r = await pullHealth();
  if (r === 'need-code') { show('unlock'); return; }
  if (r === 'none' && Object.keys(getAnswers()).length) await sync();
  if (!bilanDone()) askBilan();
}
// après le premier affichage de l'analyse (la montre a parlé, le profil est rempli)
(HOOKS.render as Array<() => void>).push(() => { setTimeout(() => { onboard().catch((e) => console.warn(e)); }, 600); });
