// Page Moi : « Sauvegarder mes données » (fichier téléchargé) et « Restaurer une sauvegarde ». Règles et vérifications : core/sauvegarde.ts.
// Le fichier reste chez l'utilisateur : rien n'est envoyé au serveur.
import { HOOKS } from '../core/util';
import { exporter, lire, plan, type Sauvegarde } from '../core/sauvegarde';
import { IDB } from './sync';

const T = (s: string) => `<span>${s}</span>`;
const lsTout = () => { const o: Record<string, string> = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k) o[k] = localStorage.getItem(k) ?? ''; } return o; };

async function telecharger(btn: HTMLButtonElement) {
  btn.disabled = true;
  try {
    const s = exporter(lsTout(), await IDB.get('data').catch(() => null), Date.now());
    const url = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `tempo-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    etat(T('Sauvegarde téléchargée.') + ' ' + T('Garde-la en lieu sûr : elle contient ton bilan et ton carnet.'), 'ok');
  } catch (e) { console.warn(e); etat(T('Sauvegarde impossible.'), 'err'); }
  btn.disabled = false;
}

let attente: Sauvegarde | null = null;
function etat(html: string, kind: 'ok' | 'err' | '' = '') { const el = document.getElementById('svEtat'); if (el) { el.innerHTML = html; el.className = 'small ' + (kind === 'err' ? 'err' : kind === 'ok' ? 'ok-txt' : 'muted'); } }

async function choisi(f: File) {
  const r = lire(await f.text()); attente = null; const ok = document.getElementById('svOk') as HTMLButtonElement;
  if (!r.ok) { ok.hidden = true; etat(T(r.erreur), 'err'); return; }
  attente = r.s; ok.hidden = false;
  const d = r.resume.at ? new Date(r.resume.at).toLocaleDateString(document.documentElement.lang || 'fr', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  etat([d ? `${T('Sauvegarde du')} <span translate="no">${d}</span> :` : '', T(`${r.resume.sorties} sorties`), T(`${r.resume.objectifs} objectifs`), T('Elle remplacera les données de ce téléphone (tes accès au compte et à la montre sont gardés).')].filter(Boolean).join(' '));
}

async function restaurer() {
  if (!attente) return; const s = attente;
  try {
    const keys: string[] = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k) keys.push(k); }
    const p = plan(keys, s); p.effacer.forEach((k) => localStorage.removeItem(k)); p.ecrire.forEach(([k, v]) => localStorage.setItem(k, v));
    if (s.data) await IDB.set('data', s.data);
    etat(T('Données restaurées.'), 'ok'); setTimeout(() => location.reload(), 600);
  } catch (e) { console.warn(e); etat(T('Restauration impossible : espace de stockage plein ?'), 'err'); }
}

function monter() {
  const list = document.querySelector('#moi .moi-list'); if (!list || list.querySelector('.moi-sauve')) return;
  const li = document.createElement('li'); li.className = 'moi-sauve';
  li.innerHTML = `<div><b>${T('Mes données')}</b><span class="small muted">${T('Une copie de ton carnet, de tes objectifs et de ton bilan, dans un fichier que tu gardes. Pour changer de téléphone ou repartir après une fausse manœuvre.')}</span>
    <div class="row sv-btns"><button type="button" class="btn ghost" id="svDl">${T('Télécharger une sauvegarde')}</button><label class="btn ghost" for="svFile">${T('Restaurer une sauvegarde')}</label><input type="file" id="svFile" accept="application/json,.json" hidden></div>
    <p id="svEtat" class="small muted" aria-live="polite"></p><button type="button" class="btn" id="svOk" hidden>${T('Remplacer mes données')}</button>
    <label class="sv-err"><input type="checkbox" id="svErr"> <span>${T('Signaler les pannes de l’appli')}</span></label><span class="small muted">${T('Anonyme : seulement le message d’erreur, la version et l’onglet ouvert, jamais tes données.')}</span></div>`;
  const prefs = list.querySelector('.moi-prefs'); list.insertBefore(li, prefs);
  (li.querySelector('#svDl') as HTMLButtonElement).addEventListener('click', (e) => telecharger(e.currentTarget as HTMLButtonElement));
  (li.querySelector('#svFile') as HTMLInputElement).addEventListener('change', (e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) choisi(f); });
  (li.querySelector('#svOk') as HTMLButtonElement).addEventListener('click', restaurer);
  const err = li.querySelector('#svErr') as HTMLInputElement; try { err.checked = localStorage.getItem('coach-err-off') !== 'true'; } catch { /* stockage indisponible */ }
  err.addEventListener('change', () => { try { localStorage.setItem('coach-err-off', String(!err.checked)); } catch { /* stockage indisponible */ } });
}
(HOOKS.render as Array<() => void>).push(() => setTimeout(monter));
(HOOKS.tab as Array<(id: string) => void>).push((id) => { if (id === 'moi') setTimeout(monter); });
