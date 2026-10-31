// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { $, css, dFmt, esc, fT, nf0, nf1, runHooks } from '../core/util';
import { renderDetails, renderReference, renderEvolution, renderLabo, renderProgresser, renderProjections, renderSources, renderStats } from './tabs';
import { buildPlan, renderObjectifs } from './objectifs';
import { renderMethode } from './methode';
import { countUp, heroLine, renderPlan } from './plan';
import { CHARTS, CLAIR } from './explain';

/* =====================================================================
   RENDU
   ===================================================================== */
export const ZN=[
 {n:'Z1 · Récupération',p:'Sous le premier seuil, lactate stable et bas.',use:'Footings de récupération, échauffement, retour au calme, lendemain de séance dure. Construit le volume sans fatigue.'},
 {n:'Z2 · Endurance fondamentale',p:'Jusqu’au premier seuil ventilatoire (VT1/LT1).',use:'Le cœur du volume : footings, sorties longues. Développe mitochondries, capillaires, utilisation des graisses et économie. Chez l’élite, ~75–80 % du temps se passe en Z1–Z2.'},
 {n:'Z3 · Tempo / allure marathon',p:'Entre VT1 et VT2 (domaine « lourd »).',use:'Allure marathon, blocs longs en fin de sortie longue. Utile en préparation marathon, mais à doser : c’est la zone grise si elle remplace les footings.'},
 {n:'Z4 · Seuil anaérobie',p:'Autour du second seuil (VT2/LT2, ≈ vitesse critique).',use:'Fractionné au seuil (ex. 5–6 × 6 min, 10 × 1 000 m, 25–30 min de tempo), allure 10 km à semi. Fait reculer le seuil, travail clé des Norvégiens en double séance.'},
 {n:'Z5 · VO2max / anaérobie',p:'Au-dessus de VT2, jusqu’à la VMA.',use:'Fractionné court à long (ex. 5 × 1 000 m, 6 × 800 m, 30/30) à allure 3–5 km. Développe la VO2max. 1 séance par semaine maximum hors préparation piste.'}
];
export function render(A){const h0=location.hash.slice(1);render0(A);runHooks('render',A,h0)}
export function render0(A){
  window.__A=A;
  $('#intro').hidden=true;$('#lanes').hidden=false;$('#report').hidden=false;$('#debut')?.setAttribute('hidden','');
  // des données de montre arrivent : on quitte le mode débutant (l'objectif et les sorties notées restent gardés)
  if(document.body.dataset.mode==='debutant'){delete document.body.dataset.mode;store.set('coach-mode','montre');const lab=$('#t-evolution');if(lab&&lab.lastChild)lab.lastChild.textContent='Évolution'}
  countUp($('#bibNum'),A.vdot);$('#bibNum').style.opacity='1';$('#setup').hidden=true;$('#editBtn').hidden=false;$('#bibName').textContent=A.p.name;
  $('#bibSub').textContent=`${A.p.sex==='F'?'Femme':'Homme'} · ${A.p.age} ans · ${A.p.height} cm · ${nf1.format(A.p.weight)} kg · ${A.runs.length?`${A.runs.length} sorties depuis ${new Date(A.runs[0].date).getUTCFullYear()}`:`${(A.other||[]).length} séances`}`;
  $('#bibSemi').textContent=fT(A.eq[21097.5]);$('#bibCtl').textContent=nf0.format(A.ctl);$('#bibTsb').textContent=(A.tsb>=0?'+':'')+nf0.format(A.tsb);
  $('#bibDate').textContent=`Dernière sortie : ${dFmt(A.lastDate)}`;
  A.plan=null;try{A.plan=buildPlan(A)}catch(e){console.error(e)}
  [['details',renderDetails],['reference',renderReference],['evolution',renderEvolution],['progresser',renderProgresser],['projections',renderProjections],['stats',renderStats],['labo',renderLabo],['objectifs',renderObjectifs],['plan',renderPlan]].forEach(([id,f])=>{try{f(A)}catch(e){console.error(e);$('#'+id).innerHTML=`<div class="card"><p class="err">Cette section n’a pas pu être calculée avec tes données (${esc(e.message)}).</p></div>`}});
  renderSources();renderMethode();
  ['forme','evolution','progresser','projections','stats','labo','objectifs','plan','details','reference','sources'].forEach(id=>insertClair(id,A));
  $('#heroPlain').innerHTML=heroLine(A);
  const h=location.hash.slice(1);selectTab(['forme','evolution','progresser','projections','stats','labo','objectifs','plan','renfo','details','reference','methode','sources'].includes(h)?h:'forme');
}
$('#editBtn').addEventListener('click',()=>{const s=$('#setup');s.hidden=!s.hidden;$('#editBtn').textContent=s.hidden?'Modifier le profil ou changer de fichier':'Masquer le profil'});
document.querySelectorAll('#lanes button').forEach(b=>b.addEventListener('click',()=>selectTab(b.getAttribute('aria-controls'))));
export let drawn={};
export function selectTab(id){selectTab0(id);runHooks('tab',id)}
export function selectTab0(id){
  document.querySelectorAll('#lanes button').forEach(b=>b.setAttribute('aria-selected',String(b.getAttribute('aria-controls')===id)));
  document.querySelectorAll('#report .tab').forEach(s=>s.hidden=s.id!==id);
  try{history.replaceState(null,'','#'+id)}catch(e){}
  const A=window.__A;if(A&&CHARTS[id]){try{CHARTS[id](A)}catch(e){console.error(e)}}
}
document.addEventListener('click',e=>{const a=e.target.closest('a[data-src]');if(!a)return;e.preventDefault();selectTab('sources');const li=document.getElementById('src-'+a.dataset.src);if(li){li.scrollIntoView({block:'center'});try{history.replaceState(null,'','#src-'+a.dataset.src)}catch(_){}
  document.querySelectorAll('.srcs li').forEach(x=>x.style.outline='');li.style.outline=`2px solid ${css('--tartan')}`;li.style.outlineOffset='4px'}});
export let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{const A=window.__A;if(!A)return;const id=document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls');if(CHARTS[id])CHARTS[id](A)},200)});

export function status(v,good,warn,dirHigh=true){if(v==null)return'info';return dirHigh?(v>=good?'ok':v>=warn?'warn':'bad'):(v<=good?'ok':v<=warn?'warn':'bad')}
export const thr=A=>(A.cs&&!A.csLow)?1000/A.cs:A.paces.T;
export const sgnf=v=>(v>=0?'+':'')+nf1.format(v);
export const chip=(cls,txt)=>`<span class="chip ${cls}">${esc(txt)}</span>`;
export function kpi({id,k,v,unit,d,state,stateTxt,exp,plain,span='s4'}){return`<div ${id?`id="${id}" `:''}class="card kpi ${span} st-${state||'none'}"><span class="k">${k}</span><span class="v">${v}${unit?`<small>${unit}</small>`:''}</span>${plain?`<p class="plain">${plain}</p>`:''}${state?chip(state,stateTxt):''}${d?`<span class="d">${d}</span>`:''}${exp?`<details class="how"><summary>Comment c’est calculé</summary><p class="exp">${exp}</p></details>`:''}</div>`}
export const clair=lines=>`<div class="clair"><span class="tag">En clair</span><ul>${lines.filter(Boolean).map(l=>`<li>${l}</li>`).join('')}</ul></div>`;
export function insertClair(id,A){const sec=$('#'+id);if(!sec)return;const th=sec.querySelector('.tabhead');if(!th)return;const ids=['forme','evolution','progresser','projections','stats','labo','objectifs','plan','sources','details','reference'];th.setAttribute('data-n',ids.indexOf(id)+1);
  sec.querySelectorAll(':scope > .clair').forEach(x=>x.remove());let L=null;try{L=CLAIR[id]&&CLAIR[id](A)}catch(e){console.error(e)}if(L&&L.length)(id==='plan'?sec.querySelector('#wkCard')||th:th).insertAdjacentHTML('afterend',clair(L))}
