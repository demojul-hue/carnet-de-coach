// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
/* =====================================================================
   OUTILS
   ===================================================================== */
export const $=s=>document.querySelector(s);
// Points d'accroche : les modules optionnels (synchro montre, équipes) s'y branchent au lieu de remplacer des fonctions.
export const HOOKS={render:[],tab:[],plan:[],zip:[],demarrer:[]};
export function runHooks(k,...a){for(const f of HOOKS[k]){try{f(...a)}catch(e){console.warn(e)}}}
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fT=s=>{if(s==null||!isFinite(s))return'—';s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h?`${h}:${String(m).padStart(2,'0')}:${String(x).padStart(2,'0')}`:`${m}:${String(x).padStart(2,'0')}`};
export const fP=spk=>{if(spk==null||!isFinite(spk))return'—';spk=Math.round(spk);return`${Math.floor(spk/60)}:${String(spk%60).padStart(2,'0')}`}; // s par km -> m:ss
export const LOCS={fr:'fr-BE',en:'en-GB',pt:'pt-PT'};
export let LANG=(()=>{let s=null;try{s=JSON.parse(localStorage.getItem('coach-lang'))}catch(e){}if(LOCS[s])return s;const n=((navigator.language||'fr')+'').slice(0,2).toLowerCase();return LOCS[n]?n:'fr'})();
export let nf1,nf0,nf2;export function setLocale(){const L=LOCS[LANG];nf1=new Intl.NumberFormat(L,{minimumFractionDigits:1,maximumFractionDigits:1});nf0=new Intl.NumberFormat(L,{maximumFractionDigits:0});nf2=new Intl.NumberFormat(L,{minimumFractionDigits:2,maximumFractionDigits:2});document.documentElement.lang=LANG}
setLocale();
export const MON={fr:['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'],en:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],pt:['jan.','fev.','mar.','abr.','mai.','jun.','jul.','ago.','set.','out.','nov.','dez.']};
export const MONL={fr:['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'],en:['January','February','March','April','May','June','July','August','September','October','November','December'],pt:['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro']};
export const pc=v=>v==null||!isFinite(v)?'—':`${Math.round(v*100)}${LANG==='fr'?' ':''}%`;
export const nm=s=>s?`<span translate="no">${esc(s)}</span>`:'';
export const DAY=86400000;
export const dFmt=t=>{const d=new Date(t);return`${d.getUTCDate()} ${MON[LANG][d.getUTCMonth()]} ${d.getUTCFullYear()}`};
export const mFmt=t=>{const d=new Date(t);return`${MON[LANG][d.getUTCMonth()]} ${d.getUTCFullYear()}`};
export const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const sleep=()=>new Promise(r=>setTimeout(r,0));
export const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

/* ---------- Daniels / Gilbert ---------- */
export const vo2At=v=>-4.60+0.182258*v+0.000104*v*v;               // v en m/min
export const pctMax=tm=>0.8+0.1894393*Math.exp(-0.012778*tm)+0.2989558*Math.exp(-0.1932605*tm);
export const vdotOf=(d,t)=>{const tm=t/60;return vo2At(d/tm)/pctMax(tm)};
export const velAtVO2=vo2=>(-0.182258+Math.sqrt(0.182258**2+4*0.000104*(vo2+4.60)))/(2*0.000104); // m/min
export const paceAtPct=(vdot,p)=>60000/velAtVO2(vdot*p);            // s/km
export function timeFor(vdot,d){let lo=d/400*60,hi=d/50*60;for(let i=0;i<70;i++){const mid=(lo+hi)/2;if(vdotOf(d,mid)>vdot)lo=mid;else hi=mid}return(lo+hi)/2}
export function distIn(vdot,secs){let lo=100,hi=60000;for(let i=0;i<70;i++){const mid=(lo+hi)/2;if(vdotOf(mid,secs)>vdot)hi=mid;else lo=mid}return(lo+hi)/2}

export function __set_LANG(v) { LANG = v; return v; }
