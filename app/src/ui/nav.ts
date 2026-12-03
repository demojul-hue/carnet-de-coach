// Navigation de l'appli, pensée pour le téléphone (comme Strava ou les applis de sport) :
//  · barre d'onglets en bas (style Piste, 2026-11) : Aujourd'hui, Plan, Muscu, Nutrition, Progrès, Moi ;
//    la séance du jour se lance depuis sa carte (Aujourd'hui), le renfo est dans Plan, Groupes dans Moi ;
//  · Progrès montre trois pages (Forme, Stats, Projections), les autres sont derrière « Plus » ;
//  · dans une rubrique, ses pages en onglets défilants en haut (la barre #lanes, filtrée) ;
//  · barre du haut compacte (titre de la rubrique, synchronisation) à la place du grand en-tête une fois l'analyse prête.
// Les pages restent celles de toujours (#forme, #plan…) et selectTab(id) reste le seul moyen d'en changer.
import { cachees, onProfil, profil, setProfil } from './sport';
import { PROFILS } from '../core/profil.ts';
import { FONDS } from '../core/fond';
import { setFond } from './theme';
import { $, HOOKS, store } from '../core/util';
import { render, selectTab } from './render';

// discret : pages sans pastille dans la rubrique ; elles restent ouvertes par un lien (Démarrer › Renfo,
// « Comment ça marche », une source citée…)
interface Sec { id: string; label: string; tabs: string[]; icon: string; cache?: boolean; prems?: string[]; discret?: string[] }
const I = (d: string) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const SECS: Sec[] = [
  { id: 'jour', label: 'Aujourd’hui', tabs: ['forme'], icon: I('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>') },
  { id: 'plan', label: 'Plan', tabs: ['plan', 'objectifs', 'renfo'], icon: I('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>') },
  { id: 'muscu', label: 'Muscu', tabs: ['muscu'], icon: I('<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>') },
  { id: 'nutrition', label: 'Nutrition', tabs: ['nutrition'], icon: I('<path d="M12 7c-1.5-2-4.5-2.5-6.5-.5S4 12 5.5 15.5 9.5 21 12 20c2.5 1 5-1 6.5-4.5S20.5 8.5 18.5 6.5 13.5 5 12 7z"/><path d="M12 7c0-2 1-3.5 3-4"/>') },
  { id: 'progres', label: 'Progrès', tabs: ['details', 'stats', 'projections', 'evolution', 'progresser', 'sport', 'labo', 'reference'], prems: ['details', 'stats', 'projections'], icon: I('<path d="M4 20V11M10 20V5M16 20v-7M21.5 20h-19"/>') },
  { id: 'moi', label: 'Moi', tabs: ['moi', 'equipe', 'methode', 'sources'], discret: ['methode', 'sources'], icon: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6.5 8-6.5s7.2 2.5 8 6.5"/>') },
];
export const secOf = (tab: string) => SECS.find((s) => s.tabs.includes(tab)) || SECS[0];
const last: Record<string, string> = store.get('coach-nav-last') || {};

/** Onglets réellement présents (l'onglet Groupes n'existe que dans l'appli installée). */
// sans montre (mode débutant), les pages qui demandent des données de montre ne sont pas proposées
const DATA_TABS = new Set(['details', 'progresser', 'projections', 'stats', 'labo', 'reference', 'renfo']);
// profil principal : les pages propres à la course (VDOT, VMA, projections…) sont cachées aux rouleurs et aux nageurs
const present = (s: Sec) => { const no = cachees(); return s.tabs.filter((t) => document.getElementById(t) && !no.has(t) && !(document.body.dataset.mode === 'debutant' && (DATA_TABS.has(t) || t === 'sport'))); };

function buildTabbar() {
  const bar = $('#tabbar') as HTMLElement | null; if (!bar || bar.childElementCount) return;
  const btn = (s: Sec) => `<button type="button" data-sec="${s.id}" aria-label="${s.label}"><span class="ti">${s.icon}</span><span class="tl">${s.label}</span></button>`;
  const vis = SECS.filter((s) => !s.cache && present(s).length);
  bar.innerHTML = vis.map(btn).join('');
  bar.style.setProperty('--n', String(vis.length));
  bar.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-sec]') as HTMLElement | null; if (!b) return;
    const s = SECS.find((x) => x.id === b.dataset.sec)!; const cur = document.body.dataset.sec;
    const tabs = present(s);
    // deuxième appui sur la rubrique active : retour à sa première page, en haut
    const target = cur === s.id ? tabs[0] : (last[s.id] && tabs.includes(last[s.id]) ? last[s.id] : tabs[0]);
    selectTab(target); window.scrollTo({ top: 0, behavior: cur === s.id ? 'smooth' : 'auto' });
  });
  bar.hidden = false;
}
/** Met à jour rubrique active, titre, onglets visibles. */
export function syncNav(tab: string) {
  const s = secOf(tab); document.body.dataset.sec = s.id; last[s.id] = tab; store.set('coach-nav-last', last);
  document.querySelectorAll('#tabbar [data-sec]').forEach((b) => b.setAttribute('aria-current', String((b as HTMLElement).dataset.sec === s.id)));
  const vis = present(s).filter((t) => !s.discret?.includes(t) || t === tab);
  // Progrès : trois pages en tête, les autres derrière « Plus » (sauf s'il n'y a aucune des trois, en mode débutant)
  const prems = (s.prems || []).filter((t) => vis.includes(t)); const plus = prems.length ? vis.filter((t) => !prems.includes(t)) : [];
  document.querySelectorAll('#lanes button[aria-controls]').forEach((b) => { const id = b.getAttribute('aria-controls') || ''; const i = s.tabs.indexOf(id); (b as HTMLElement).hidden = i < 0 || !vis.includes(id); (b as HTMLElement).style.order = String(i); b.classList.toggle('lane-plus', plus.includes(id)); });
  const lanes = $('#lanes') as HTMLElement | null;
  if (lanes) {
    lanes.classList.toggle('single', vis.length < 2); lanes.classList.remove('plus-ouvert');
    let pb = lanes.querySelector('.lanes-plus') as HTMLButtonElement | null;
    if (!pb) { lanes.insertAdjacentHTML('beforeend', '<button type="button" class="lanes-plus" id="lanesPlus" aria-expanded="false"><span>Plus</span> <span aria-hidden="true">▾</span></button>'); pb = lanes.querySelector('.lanes-plus'); pb!.addEventListener('click', () => { const o = lanes.classList.toggle('plus-ouvert'); pb!.setAttribute('aria-expanded', String(o)); }); }
    pb!.hidden = !plus.length; pb!.style.order = '99'; pb!.setAttribute('aria-expanded', 'false');
  }
  const t = $('#appTitle'); if (t) t.textContent = s.label;
}
/** Passe en mode appli : barre du haut et barre d'onglets, grand en-tête masqué. */
function appMode() {
  if (document.body.classList.contains('app-ready')) return;
  document.body.classList.add('app-ready');
  const ab = $('#appbar') as HTMLElement | null; if (ab) ab.hidden = false;
  buildTabbar();
  // synchronisation depuis la barre du haut (appli installée)
  const sb = $('#syncBtn') as HTMLButtonElement | null, as = $('#appSync') as HTMLButtonElement | null;
  if (sb && as) {
    as.hidden = false; as.addEventListener('click', () => sb.click());
    const upd = () => { as.disabled = sb.disabled; as.classList.toggle('spin', sb.disabled); const st = $('#syncState'), ap = $('#appState'); if (st && ap && ap.innerHTML !== st.innerHTML) ap.innerHTML = st.innerHTML; }; // morceaux déjà traduits, un par élément
    new MutationObserver(upd).observe(sb, { attributes: true }); const st = $('#syncState'); if (st) new MutationObserver(upd).observe(st, { childList: true, subtree: true, characterData: true }); upd();
  }
}
/** Page « Moi » : profil, bilan, données et réglages ; le panneau de profil et de sources y est déplacé. */
function buildMoi() {
  const moi = $('#moi') as HTMLElement | null; if (!moi) return;
  if (!moi.querySelector('.moi-list')) {
    const install = $('#installBtn') as HTMLElement | null;
    moi.innerHTML = `<div class="tabhead"><span class="eyebrow">Moi</span><h2>Profil et réglages</h2></div>
      <ul class="moi-list">
        <li class="moi-profil"><div><b>Mon sport principal</b><span class="small muted">Adapte les statistiques : VDOT et allures pour la course, FTP pour le vélo, CSS pour la natation</span></div><div class="moi-seg" role="group" aria-label="Mon sport principal">${PROFILS.map(([p, l]) => `<button type="button" data-profil="${p}" aria-pressed="${profil() === p}">${l}</button>`).join('')}</div></li>
        <li><button type="button" data-gobilan><b>Mon bilan d’athlète</b><span class="small muted">Santé, blessures, emploi du temps, sommeil : ce qui adapte ton plan</span></button></li>
        <li class="moi-acct" hidden><button type="button" data-gotab="equipe"><b>Mon compte</b><span class="small muted">Photo, nom d’utilisateur, passkeys, amis</span></button></li>
        <li><button type="button" data-gotab="methode"><b>Comment ça marche</b><span class="small muted">La méthode, et l’étude derrière chaque calcul</span></button></li>
        <li class="moi-fond"><div><b>Fond de l’appli</b></div><div class="fond-pick" role="group" aria-label="Fond de l’appli">${FONDS.map((f) => `<button type="button" class="fond-sw" data-fond="${f.id}" aria-pressed="${document.documentElement.dataset.fond === f.id}"><i style="background:${f.c}"></i><span>${f.nom}</span></button>`).join('')}</div></li>
        <li class="moi-prefs"><div><b>Langue</b></div></li>
        ${install ? '<li class="moi-install" hidden><button type="button" data-install><b>Installer l’appli</b><span class="small muted">Sur l’écran d’accueil, comme une vraie appli</span></button></li>' : ''}
      </ul>
      <h3 class="moi-h">Ma montre, mon profil, mes fichiers</h3>
      <div class="moi-setup"></div>`;
    const prefs = document.querySelector('.hero .prefs'); if (prefs) moi.querySelector('.moi-prefs')!.appendChild(prefs);
    if (document.getElementById('equipe')) (moi.querySelector('.moi-acct') as HTMLElement).hidden = false;
    moi.addEventListener('click', (e) => {
      const g = (e.target as HTMLElement).closest('[data-gotab]') as HTMLElement | null; if (g) { selectTab(g.dataset.gotab!); window.scrollTo({ top: 0 }); }
      if ((e.target as HTMLElement).closest('[data-install]') && install) install.click();
      const fb = (e.target as HTMLElement).closest('.fond-sw') as HTMLElement | null;
      if (fb) { setFond(fb.dataset.fond); moi.querySelectorAll('.fond-sw').forEach((b) => b.setAttribute('aria-pressed', String(b === fb))); }
      const pb = (e.target as HTMLElement).closest('[data-profil]') as HTMLElement | null;
      if (pb) { setProfil(pb.dataset.profil as never); moi.querySelectorAll('[data-profil]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.profil === pb.dataset.profil))); }
    });
    if (install) new MutationObserver(() => { const li = moi.querySelector('.moi-install') as HTMLElement | null; if (li) li.hidden = install.hidden; }).observe(install, { attributes: true });
  }
  // sans montre : un moyen d'en connecter une, sans rien perdre
  const deb = document.body.dataset.mode === 'debutant', has = moi.querySelector('.moi-montre');
  if (deb && !has) moi.querySelector('.moi-prefs')?.insertAdjacentHTML('beforebegin', '<li class="moi-montre"><button type="button" data-go-montre><b>Passer en mode montre</b><span class="small muted">Connecte ta montre ou importe Strava : ton objectif et tes sorties notées sont conservés</span></button></li>');
  if (!deb && has) has.remove();
  const setup = $('#setup') as HTMLElement | null; const slot = moi.querySelector('.moi-setup');
  if (setup && slot && setup.parentElement !== slot) slot.appendChild(setup);
  if (setup) setup.hidden = false;
  const li = moi.querySelector('.moi-install') as HTMLElement | null; const install = $('#installBtn') as HTMLElement | null; if (li && install) li.hidden = install.hidden;
}

/** Entre en mode appli sans passer par un calcul (mode débutant) : barres, page Moi, rubrique courante. */
export function enterAppli() {
  appMode(); buildMoi();
  const cur = document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls') || 'forme';
  syncNav(cur);
}

(HOOKS.render as Array<(A: unknown, h?: string) => void>).push((_A, h) => {
  appMode(); buildMoi();
  const cur = document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls') || h || 'forme';
  syncNav(cur);
});
(HOOKS.tab as Array<(id: string) => void>).push((id) => { syncNav(id); if (id === 'moi') buildMoi(); });
// « Modifier le profil » (ancien bouton, utilisé aussi par l'appli installée) : ouvre la page Moi
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('#editBtn'); if (!b || !document.body.classList.contains('app-ready')) return;
  e.stopImmediatePropagation(); selectTab('moi'); window.scrollTo({ top: 0 });
}, true);
// Safari (iPhone) ignore parfois « user-scalable=no » : on bloque aussi le geste de zoom et le double-toucher
document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
let lastTouch = 0;
// (jamais sur un bouton, une case ou un lien : un toucher rapide après un défilement ou un autre bouton serait perdu)
document.addEventListener('touchend', (e) => { const t = Date.now(); if (t - lastTouch < 300 && !(e.target as HTMLElement).closest('input,textarea,select,button,label,a,summary,[role="button"],[role="tab"]')) e.preventDefault(); lastTouch = t; }, { passive: false });

// changement de profil : onglets de Progrès recalculés
onProfil(() => {
  const cur = document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls') || 'forme';
  const A = (window as unknown as { __A?: unknown }).__A; const y = window.scrollY;
  if (A) { const w = window as unknown as { __quiet?: boolean }; w.__quiet = true; try { render(A); selectTab(cur); } finally { w.__quiet = false; } requestAnimationFrame(() => window.scrollTo(0, y)); } else syncNav(cur);
});

// parcours e2e : ouvrir une page discrète (sans pastille) comme le ferait un lien
(window as unknown as { __ouvrir?: (id: string) => void }).__ouvrir = (id: string) => { selectTab(id); window.scrollTo({ top: 0 }); };
