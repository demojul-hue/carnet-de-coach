// Onglet « Groupes » de l'appli installable : compte, amis, groupes et défis (écrans Svelte dans ./social).
import { mount } from 'svelte';
import GroupsTab from './social/GroupsTab.svelte';
import AccountLogin from './social/AccountLogin.svelte';
import { HOOKS, store } from '../core/util';
import { selectTab } from '../ui/render';

// lien d'invitation « ?team=code » : gardé jusqu'à ce que le coureur ait un compte et rejoigne le groupe
{
  const q = new URLSearchParams(location.search).get('team');
  if (q && /^[A-Za-z0-9_-]{8,24}$/.test(q)) { store.set('coach-team-invite', q); try { history.replaceState(null, '', location.pathname + location.hash); } catch { /* sans historique */ } }
}

const props = $state({ nonce: 0 });
let mounted = false;
/** Ouvre (ou recharge) l'onglet : chaque ouverture relit le compte, les amis et le classement. */
export function openGroups() {
  const el = document.getElementById('equipe'); if (!el) return;
  if (!mounted) { el.innerHTML = ''; mount(GroupsTab, { target: el, props }); mounted = true; } else props.nonce++;
}
(HOOKS.tab as Array<(id: string) => void>).push((id) => { if (id === 'equipe') openGroups(); });
let invShown = false;
(HOOKS.render as Array<(A: unknown, h?: string) => void>).push((_A, h) => {
  if (h === 'equipe' || (store.get('coach-team-invite') && !invShown)) { invShown = true; selectTab('equipe'); }
});

// téléphone neuf : se connecter à son compte (passkey ou code de secours) depuis l'écran d'accueil
{
  const acts = document.getElementById('connectActions');
  if (acts) { const box = document.createElement('div'); box.id = 'acctLogin'; acts.after(box); mount(AccountLogin, { target: box, props: { panel: true } }); }
}
