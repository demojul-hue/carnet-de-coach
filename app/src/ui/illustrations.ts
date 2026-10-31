// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { coureur } from './sport';
import { cite } from '../core/sources';
import { fP, nf0, nf1, velAtVO2 } from '../core/util';

/* =====================================================================
   V4 : illustrations — le corps du coureur, l’escalier des zones, les réservoirs
   ===================================================================== */
export function miniGauge(frac,col,band){const f=Math.max(0,Math.min(1,frac??0));const P=t=>{const a=Math.PI*(1-t);return[50+Math.cos(a)*38,48-Math.sin(a)*38]};const arc=(a,b,c,w)=>{const[x1,y1]=P(a),[x2,y2]=P(b);return`<path d="M${x1.toFixed(1)},${y1.toFixed(1)} A38,38 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`};
  const[nx,ny]=P(f);return`<svg class="mg" viewBox="0 0 100 56" aria-hidden="true">${arc(0,1,'var(--line)',7)}${band?arc(band[0],band[1],'color-mix(in srgb,var(--grass) 35%,transparent)',7):''}${f>0.005?`<path class="mg-v" pathLength="1" d="M12,48 A38,38 0 0 1 ${nx.toFixed(1)},${ny.toFixed(1)}" stroke="${col}" stroke-width="7" fill="none" stroke-linecap="round"/>`:''}<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="5.5" fill="var(--panel)" stroke="${col}" stroke-width="3"/></svg>`}
// rouleurs et nageurs : pas de VDOT ni d'endurance des jambes en course
export function bodyData(A){return bodyData0(A).filter(d=>coureur()||!['lungs','legs'].includes(d.id))}
function bodyData0(A){const LB=A.lab||{};const cl=(v,a,b)=>v==null||!isFinite(v)?null:Math.max(0,Math.min(1,(v-a)/(b-a)));
  const vma=velAtVO2(A.vdot)*60/1000;const vp=A.lv&&A.lv.vPb||A.vdot;
  return[
   {id:'heart',side:'l',t:'Cœur',v:A.hrRest,u:'bpm au repos',g:1-cl(A.hrRest,38,80),col:'var(--bad)',plain:`Il bat ${A.hrRest} fois par minute au repos et monte jusqu’à ${A.hrMax}. L’écart entre les deux (${A.hrMax-A.hrRest} battements) est ta réserve : plus elle est grande, plus tu as de marge.`,src:['buchheit2014']},
   {id:'lungs',side:'l',t:'Moteur',v:nf1.format(A.vdot),u:'VDOT',g:A.vdot/vp,col:'var(--tartan)',plain:`Ta VO2max effective : la quantité d’oxygène que ton corps sait utiliser. Elle te donne une VMA d’environ ${nf1.format(vma)} km/h.${vp>A.vdot+0.3?` Ton record des 24 mois : ${nf1.format(vp)}.`:''}`,src:['daniels','billat1996']},
   {id:'brain',side:'l',t:'Fraîcheur',v:(A.tsb>=0?'+':'')+nf0.format(A.tsb),u:'',g:cl(A.tsb,-40,25),band:[(-10+40)/65,(15+40)/65],col:'var(--cobalt)',plain:A.tsb>=5?'Fatigue évacuée : ton corps est prêt à courir vite.':A.tsb>=-10?'Forme et fatigue s’équilibrent.':'Tu portes la fatigue des dernières semaines : c’est normal en période de charge.',src:['banister1991']},
   {id:'core',side:'r',t:'Corpulence',v:nf1.format(A.bmi),u:'IMC',g:cl(A.bmi,15,35),band:[(18.5-15)/20,(25-15)/20],col:'var(--amber)',plain:`Ton IMC est de ${nf1.format(A.bmi)}. C’est un repère de santé grossier : il ne distingue pas muscle et graisse, et ce n’est pas un objectif de performance. La zone verte (18,5 à 25) est celle que retient l’OMS. Sous 18,5, ou en cas de fatigue qui dure, parles-en à un médecin du sport : manquer d’énergie ralentit et expose aux blessures.`,src:['mountjoy2023']},
   {id:'legs',side:'r',t:'Endurance des jambes',v:LB.decNow!=null?nf1.format(LB.decNow*100):'—',u:LB.decNow!=null?'% de dérive':'',g:LB.decNow!=null?1-cl(LB.decNow,0,0.10):null,col:'var(--grass)',plain:LB.decNow!=null?`En fin de sortie longue, ton efficacité baisse de ${nf1.format(LB.decNow*100)} %. Sous 5 %, tes jambes tiennent bien la distance.`:'Il faut plus de sorties longues régulières pour la mesurer.',src:['maunder2021']},
   {id:'feet',side:'r',t:'Foulée',v:LB.cadEasy?nf0.format(LB.cadEasy):'—',u:LB.cadEasy?'pas/min en footing':'',g:cl(LB.cadEasy,150,190),col:'var(--z4)',plain:LB.cadEasy?`Ta cadence en footing. Il n’y a pas de cadence idéale universelle, mais l’augmenter de 5 à 10 % réduit les chocs sur genoux et hanches.`:'Ta montre n’a pas enregistré la cadence.',src:['heiderscheit2011']}]}
export function bodySvg(A){
  const bpm=Math.max(35,Math.min(100,A.hrRest||60));
  const torso='M104,112 Q150,96 196,112 Q214,118 214,140 Q204,212 192,282 Q197,306 198,334 L102,334 Q103,306 108,282 Q96,212 86,140 Q86,118 104,112 Z';
  const limbs=[['M96,128 Q84,172 80,214','26'],['M80,214 Q74,256 70,300','21'],['M204,128 Q216,172 220,214','26'],['M220,214 Q226,256 230,300','21'],['M128,334 Q124,400 122,462','40'],['M122,462 Q120,520 120,576','28'],['M172,334 Q176,400 178,462','40'],['M178,462 Q180,520 180,576','28']];
  const body=`<ellipse cx="150" cy="54" rx="30" ry="37"/><rect x="138" y="84" width="24" height="26" rx="8"/><path d="${torso}"/>${limbs.map(([d,w])=>`<path d="${d}" stroke="#000" stroke-width="${w}" stroke-linecap="round" fill="none"/>`).join('')}<ellipse cx="114" cy="592" rx="20" ry="9"/><ellipse cx="186" cy="592" rx="20" ry="9"/>`;
  let contours='';for(let y=12;y<606;y+=9)contours+=`<path d="M0,${y} Q150,${y+5} 300,${y}"/>`;
  return`<svg class="body" viewBox="0 0 300 610" role="img" aria-label="Silhouette d’un coureur avec ses indicateurs">
   <defs><linearGradient id="scanG" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--tartan)" stop-opacity="0"/><stop offset="1" stop-color="var(--tartan)" stop-opacity=".45"/></linearGradient>
    <mask id="bodyMask"><g fill="#fff" stroke="#fff">${body.replace(/stroke="#000"/g,'stroke="#fff"')}</g></mask>
    <linearGradient id="bodyGrad" x1="0" x2="1"><stop offset="0" stop-color="var(--tartan)" stop-opacity=".30"/><stop offset=".55" stop-color="var(--tartan)" stop-opacity=".10"/><stop offset="1" stop-color="var(--tartan)" stop-opacity=".26"/></linearGradient>
    <radialGradient id="hotG"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
   <g mask="url(#bodyMask)"><rect width="300" height="610" fill="url(#bodyGrad)"/><g class="contours" fill="none" stroke="var(--tartan)" stroke-opacity=".28" stroke-width=".8">${contours}</g>
    <rect class="scan" x="0" y="-60" width="300" height="60" fill="url(#scanG)"/></g>
   <g class="organ o-lungs"><path d="M146,128 C120,124 108,150 110,190 C112,214 132,218 144,206 Z" /><path d="M154,128 C180,124 192,150 190,190 C188,214 168,218 156,206 Z"/></g>
   <g class="organ o-heart" style="--beat:${(60/bpm).toFixed(3)}s"><path d="M160,160 c-6,-12 -24,-10 -24,4 c0,12 16,20 24,30 c8,-10 24,-18 24,-30 c0,-14 -18,-16 -24,-4 z"/></g>
   <g class="organ o-brain"><ellipse cx="150" cy="44" rx="20" ry="16"/></g>
   <g class="organ o-core"><ellipse cx="150" cy="272" rx="34" ry="22"/></g>
   <g class="organ o-legs"><ellipse cx="125" cy="398" rx="15" ry="46"/><ellipse cx="175" cy="398" rx="15" ry="46"/></g>
   <g class="organ o-feet"><ellipse cx="114" cy="590" rx="17" ry="7"/><ellipse cx="186" cy="590" rx="17" ry="7"/></g>
  </svg>`}
export const BODY_PTS={heart:[160,174],lungs:[128,170],brain:[150,44],core:[150,272],legs:[175,398],feet:[186,590]};
export function bodyBlock(A){const D=bodyData(A);const card=(d,i)=>`<article class="bcard" id="${({heart:'d-coeur',legs:'d-jambes',lungs:'d-niveau'})[d.id]||'b-'+d.id}" data-org="${d.id}" tabindex="0" style="--i:${i}"><div class="bc-top"><span class="bc-dot" style="background:${d.col}"></span><h3>${d.t}</h3></div>
   <div class="bc-mid"><div class="bc-v">${d.v}<small>${d.u}</small></div>${d.g!=null?miniGauge(d.g,d.col,d.band):''}</div><p class="small">${d.plain}</p><span class="small muted">${cite(...d.src)}</span></article>`;
  return`<section class="bodysec"><div class="tabhead"><span class="eyebrow">Vue d’ensemble</span><h2>Ton corps de coureur</h2><p class="lede">Six repères, chacun là où il se joue dans le corps. Survole une carte pour voir la zone concernée. Le cœur bat au rythme de ta fréquence de repos.</p></div>
   <div class="bodygrid"><div class="bcol">${D.filter(d=>d.side==='l').map(card).join('')}</div>
    <div class="bodystage"><div class="floor"></div><div class="bodyrot">${bodySvg(A)}<div class="hots">${D.map(d=>{const[x,y]=BODY_PTS[d.id];return`<i class="hot" data-org="${d.id}" style="left:${(x/300*100).toFixed(1)}%;top:${(y/610*100).toFixed(1)}%;--c:${d.col}"></i>`}).join('')}</div></div></div>
    <div class="bcol">${D.filter(d=>d.side==='r').map(card).join('')}</div></div></section>`}
export function bindBody(){const st=document.querySelector('.bodystage');if(!st)return;
  document.querySelectorAll('.bcard').forEach(c=>{const on=()=>st.dataset.on=c.dataset.org;const off=()=>{delete st.dataset.on};c.addEventListener('pointerenter',on);c.addEventListener('pointerleave',off);c.addEventListener('focus',on);c.addEventListener('blur',off)})}

/* ---- escalier des zones en 3D */
export function zoneStairs(A){const ZL=['Récupération','Endurance','Tempo','Seuil','VO2max'];const pz=A.zonePace||[];
  const boxes=ZL.map((n,i)=>{const h=30+i*30,x=i*92;return`<div class="box" style="--x:${x}px;--h:${h}px;--c:var(--z${i+1});--i:${i}"><i class="f-top"><b>Z${i+1}</b></i><i class="f-front"></i><i class="f-side"></i></div>`}).join('');
  return`<div class="card s12 stairs-card"><div class="stairs-wrap"><div class="iso" aria-hidden="true">${boxes}</div></div>
   <div class="stairs-leg">${ZL.map((n,i)=>{const lo=i===0?Math.round(0.60*A.hrMax):A.zoneBpm[i-1],hi=i===4?A.hrMax:A.zoneBpm[i]-1;const p=pz[i];return`<div><span class="zsw" style="background:var(--z${i+1})"></span><b>Z${i+1} · ${n}</b><span class="small">${lo}–${hi} bpm${p?` · ${fP(p[0])}–${fP(p[1])}/km`:''}</span></div>`}).join('')}</div>
   <p class="cap">Chaque marche est plus haute et plus courte à tenir que la précédente. L’essentiel de ton entraînement se fait sur les deux premières marches ${cite('seiler2010')}.</p></div>`}

/* ---- réservoirs : forme de fond et fatigue */
export function tanksBlock(A){const P0=A.pmc[A.pmc.length-2]||{ctl:A.ctl,atl:A.atl};const C=P0.ctl,F=P0.atl;const mx=Math.max(C,F,1)*1.25;const lv=v=>Math.max(0.04,Math.min(1,v/mx));
  const tank=(cls,lbl,v,sub,w)=>{const L=lv(v);const H=150,y=20+H*(1-L);return`<div class="tank ${cls}"><svg viewBox="0 0 ${w+20} 200" aria-hidden="true">
     <defs><clipPath id="cp-${cls}"><rect x="10" y="20" width="${w}" height="${H}" rx="14"/></clipPath></defs>
     <rect x="10" y="20" width="${w}" height="${H}" rx="14" fill="var(--panel-2)" stroke="var(--line-2)"/>
     <g clip-path="url(#cp-${cls})"><g class="liquid" style="--y:${y.toFixed(1)}px"><path class="wave" d="M-40,0 q20,-8 40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 V${H+40} H-40 Z" transform="translate(0,0)"/></g></g>
     <rect x="10" y="20" width="${w}" height="${H}" rx="14" fill="none" stroke="var(--line-2)" stroke-width="1.5"/></svg>
     <div class="tk-v">${nf0.format(v)}</div><div class="tk-l"><b>${lbl}</b><span class="small muted">${sub}</span></div></div>`};
  return`<div class="card s12 tanks"><h3>La forme, c’est deux réservoirs</h3><p class="cap">Chaque entraînement remplit les deux. La forme de fond se remplit et se vide lentement (environ 6 semaines), la fatigue vite (environ 1 semaine). Ta fraîcheur, c’est la différence entre les deux ${cite('banister1991')}.</p>
   <div class="tk-row">${tank('ctl','Forme de fond',C,'se remplit en 6 semaines',120)}<div class="tk-op">−</div>${tank('atl','Fatigue',F,'se vide en 1 semaine',80)}<div class="tk-op">=</div>
    <div class="tk-res ${A.tsb>=0?'pos':'neg'}"><div class="tk-big">${(A.tsb>=0?'+':'')+nf0.format(A.tsb)}</div><b>Fraîcheur</b><span class="small muted">${A.tsb>=5?'positive : tu es frais':A.tsb>=-10?'proche de zéro : équilibre':'négative : tu es en charge'}</span></div></div></div>`}

/* ---- jour J : le réservoir d’énergie */
export function fuelSvg(T,gels){const W=560,H=150,m=36;const x=t=>m+(t/T)*(W-2*m);const yv=l=>20+(1-Math.max(0.03,Math.min(1,l)))*(H-40);
  const a=[],b=[];for(let k=0;k<=60;k++){const t=T*k/60;const base=1-1.2*(t/T);const g=gels.filter(m=>m*60<=t).length*0.09;a.push([x(t),yv(base+g)]);b.push([x(t),yv(base)])}
  return`<svg class="fuelsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Schéma du réservoir d’énergie pendant la course">
   <rect x="${m}" y="20" width="${W-2*m}" height="${H-40}" rx="8" fill="var(--panel-2)"/>
   <path d="${d3.line()(b)}" stroke="var(--bad)" stroke-dasharray="5 5" stroke-width="2" fill="none"/>
   <path class="ln" pathLength="1" d="${d3.line()(a)}" stroke="var(--grass)" stroke-width="3" fill="none"/>
   ${gels.map(g=>`<g transform="translate(${x(g*60).toFixed(1)},${H-12})"><circle r="8" fill="var(--gold)"/></g>`).join('')}
   <text x="${m}" y="13" class="wf-l2">Départ</text><text x="${W-m}" y="13" text-anchor="end" class="wf-l2">Arrivée</text></svg>
   <p class="small muted">Schéma, pas une mesure : en vert avec les gels, en pointillé rouge sans. Les réserves de glucides s’épuisent sur les efforts longs, les apports pendant la course retardent le « mur » ${cite('jeukendrup2014')}.</p>`}
