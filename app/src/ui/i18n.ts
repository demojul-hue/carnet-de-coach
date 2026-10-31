// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { LANG, LOCS, MON, MONL, __set_LANG, setLocale, store } from '../core/util';
import { DATA, profile } from './setup';
import { analyse } from '../core/analyse';
import { render, selectTab } from './render';

/* =====================================================================
   LANGUES : le texte est écrit en français ; chaque nœud de texte affiché est traduit à la volée.
   Les nombres et les dates sont masqués ({0}, {1}…) puis réinsérés tels quels.
   ===================================================================== */
export const I18N=(()=>{try{return JSON.parse(document.getElementById('i18n-data').textContent)}catch(e){return{}}})();
export const MON_ALL=[...new Set([...MON.fr,...MON.en,...MON.pt,...MONL.fr,...MONL.en,...MONL.pt])].sort((a,b)=>b.length-a.length).map(m=>m.replace(/\./g,'\\.'));
export const MASK_RE=new RegExp(`(?<![\\p{L}\\d])(?:\\d{1,2} (?:${MON_ALL.join('|')})(?: \\d{2,4})?|(?:${MON_ALL.join('|')}) \\d{4})(?![\\p{L}])|[+−-]?\\d+(?:[\\u202f\\u00a0]\\d{3})*(?:[.,:]\\d+)*`,'gu');
export function i18nMask(s){const vals=[];const k=s.replace(MASK_RE,m=>{vals.push(m);return'{'+(vals.length-1)+'}'}).replace(/(\{\d+\})[\u202f\u00a0 ]?%/g,'$1 %');return{k,vals}}
export function trStr(src){if(LANG==='fr')return src;const D=I18N[LANG];if(!D)return src;const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(src);const core=m[2].replace(/\s+/g,' ');if(!core||!/\p{L}/u.test(core))return src;
  const{k,vals}=i18nMask(core);const t=D[k];if(t==null)return src;return m[1]+t.replace(/\{(\d+)\}/g,(_,i)=>vals[+i]??'')+m[3]}
export const ORIG=new WeakMap(),LAST=new WeakMap();
export const skipEl=el=>!el||el.closest('script,style,textarea,[translate="no"]');
export function trNode(n){const p=n.parentElement;if(skipEl(p))return;let src=ORIG.get(n);if(src==null||LAST.get(n)!==n.data){src=n.data;ORIG.set(n,src)}const out=trStr(src);if(out!==n.data)n.data=out;LAST.set(n,out)}
export const TR_ATTRS=['placeholder','aria-label','title','label'];
export function trAttrs(el){for(const a of TR_ATTRS){if(!el.hasAttribute(a))continue;const key='data-i18n-'+a;let src=el.getAttribute(key);if(src==null||el.getAttribute(a)!==el.__i18nLast?.[a]){src=el.getAttribute(a);el.setAttribute(key,src)}const out=trStr(src);el.setAttribute(a,out);(el.__i18nLast||(el.__i18nLast={}))[a]=out}}
export function trTree(root){if(!root)return;if(root.nodeType===3){trNode(root);return}if(root.nodeType!==1||skipEl(root))return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))trNode(n);
  if(root.matches&&root.matches('[placeholder],[aria-label],[title],optgroup[label]'))trAttrs(root);root.querySelectorAll('[placeholder],[aria-label],[title],optgroup[label]').forEach(trAttrs)}
export let I18N_OBS=null;
export function i18nStart(){if(I18N_OBS)return;I18N_OBS=new MutationObserver(ms=>{if(LANG==='fr'&&!I18N_WAS)return;for(const m of ms){if(m.type==='characterData')trNode(m.target);else m.addedNodes.forEach(trTree)}});I18N_OBS.observe(document.body,{childList:true,subtree:true,characterData:true})}
export let I18N_WAS=LANG!=='fr';
export const TITLE0=document.title;
export function applyLang(){I18N_WAS=true;document.title=trStr(TITLE0);trTree(document.body);document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===LANG)))}
export function setLang(l){if(!LOCS[l]||l===LANG)return;__set_LANG(l);store.set('coach-lang',l);setLocale();const y=window.scrollY;
  if(window.__A&&typeof DATA!=='undefined'&&DATA){const id=document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls')||'forme';window.__quiet=true;try{render(analyse(DATA,profile()));selectTab(id)}finally{window.__quiet=false}}
  applyLang();requestAnimationFrame(()=>window.scrollTo(0,y))}
document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>setLang(b.dataset.lang)));
window.__i18nScan=()=>{const out=new Set();const add=t=>{const c=(t||'').replace(/\s+/g,' ').trim();if(c&&/\p{L}/u.test(c))out.add(i18nMask(c).k)};const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){if(!skipEl(n.parentElement))add(ORIG.get(n)??n.data)}document.querySelectorAll('[placeholder],[aria-label],[title],optgroup[label]').forEach(el=>{if(skipEl(el))return;for(const a of TR_ATTRS)if(el.hasAttribute(a))add(el.getAttribute('data-i18n-'+a)??el.getAttribute(a))});add(document.title);return[...out]};
i18nStart();applyLang();
