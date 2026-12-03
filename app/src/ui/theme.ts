// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { $, store } from '../core/util';
import { drawTrack } from './plan';
import { CHARTS } from './explain';
import { FONDS, FOND_KEY, fondValide, themeDuFond } from '../core/fond';

/* ---- thème clair / sombre */
export function effTheme(){const t=document.documentElement.dataset.theme;if(t==='dark'||t==='light')return t;return window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}
export function applyTheme(t){if(t)document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme;const e=effTheme();document.documentElement.style.colorScheme=e;const b=$('#themeBtn');if(b){b.dataset.mode=e;$('#themeTxt').textContent=e==='dark'?'Clair':'Sombre';b.setAttribute('aria-label',e==='dark'?'Passer en mode clair':'Passer en mode sombre')}
  const A=window.__A;if(A){const id=document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls');if(CHARTS[id])try{CHARTS[id](A)}catch(err){}}}
// Tempo v2 : fond clair par défaut ; la personne choisit son fond dans Moi (core/fond.ts), « nuit » donne le thème sombre
export function applyFond(v){const f=fondValide(v);document.documentElement.dataset.fond=f;applyTheme(themeDuFond(f));
  const m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',FONDS.find(x=>x.id===f).c)}
export function setFond(v){const f=fondValide(v);store.set(FOND_KEY,f);applyFond(f)}
applyFond(store.get(FOND_KEY));
$('#themeBtn').addEventListener('click',()=>{const n=effTheme()==='dark'?'light':'dark';store.set('coach-theme',n);applyTheme(n)});

drawTrack();export let trz;window.addEventListener('resize',()=>{clearTimeout(trz);trz=setTimeout(drawTrack,150)});
