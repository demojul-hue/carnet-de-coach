// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { cite } from '../core/sources';
import { $, DAY, css, dFmt, fP, fT, nf0, nf1, nf2, nm, pctMax, store, timeFor, velAtVO2 } from '../core/util';
import { lvAt } from '../core/analyse';
import { timeChart } from './charts';
import { ordreDe } from './agenda';
import { DIST_LBL } from './objectifs';
import { dayKey } from './plan';

/* =====================================================================
   V3 : ce que le carnet emprunte aux applis du marché
   ===================================================================== */
/* ---- Statut d'entraînement (idée : Garmin / Firstbeat, Polar) – règles simples et affichées */
export function trainStatus(A){
  const n=A.pmc.length;if(n<35)return null;
  const c28=A.pmc[n-29].ctl;const dC=c28>0?A.ctl/c28-1:0;
  const vdIn=(a,b)=>d3.max(A.runs.filter(r=>r.vd&&r.date>A.today-a*DAY&&r.date<=A.today-b*DAY),r=>r.vd);
  const vNow=vdIn(42,0),vPrev=vdIn(120,42);const dv=vNow!=null&&vPrev!=null?vNow-vPrev:null;
  const km14=d3.sum(A.runs.filter(r=>r.date>A.today-14*DAY),r=>r.km);
  const why=[`Forme de fond ${dC>=0?'+':''}${nf0.format(dC*100)} % en 4 semaines`,`hausse de charge ${A.acwr!=null?nf2.format(A.acwr):'—'}`,`fraîcheur ${(A.tsb>=0?'+':'')+nf0.format(A.tsb)}`];
  if(dv!=null)why.push(`niveau des 6 dernières semaines ${dv>=0?'+':''}${nf1.format(dv)} pt`);
  let s;
  if(km14===0||dC<-0.25)s=['Désentraînement','bad','Ta charge a fortement baissé : la forme de fond s’érode. Reprends progressivement, surtout en facile.'];
  else if((A.acwr!=null&&A.acwr>1.5)||A.tsb<-30)s=['Surcharge','bad','La charge récente dépasse nettement ton habitude : risque de fatigue et de blessure. Allège quelques jours.'];
  else if(A.tsb>=5&&A.ctlPeak&&A.ctl>=0.85*A.ctlPeak)s=['Pic de forme','ok','Forme de fond élevée et fatigue évacuée : c’est le moment de courir vite. Cet état dure peu.'];
  else if(dC>0.05&&dv!=null&&dv<-1.5)s=['Improductif','warn','Tu t’entraînes plus, mais tes performances baissent : sommeil, stress, alimentation ou trop d’intensité à vérifier.'];
  else if(dC>0.05)s=['Productif','ok','Ta charge augmente et ton niveau suit : continue, en gardant une semaine allégée toutes les 3 à 4 semaines.'];
  else if(A.acwr!=null&&A.acwr<0.8)s=['Récupération','info','Semaine plus légère que d’habitude : ton corps assimile le travail. Remonte la charge quand tu te sens prêt.'];
  else if(dC<-0.10)s=['En baisse','warn','Ta forme de fond recule doucement. Normal pendant une coupure ou un affûtage, à surveiller sinon.'];
  else s=['Maintien','info','Ta charge entretient ta forme. Pour progresser : un peu plus de volume ou de variété.'];
  return{label:s[0],cls:s[1],txt:s[2],why,dC,dv}}
export function statusCard(A){const s=trainStatus(A);if(!s)return'';
  const all=['Désentraînement','En baisse','Récupération','Maintien','Productif','Pic de forme','Improductif','Surcharge'];
  return`<div class="card status st-${s.cls}"><div class="st-top"><div><span class="eyebrow">Statut d’entraînement</span><div class="st-lbl">${s.label}</div></div>
   <div class="st-scale" aria-hidden="true">${all.map(l=>`<i class="${l===s.label?'on':''}" title="${l}"></i>`).join('')}</div></div>
   <p>${s.txt}</p><p class="small muted">Pourquoi : ${s.why.join(' · ')}.</p>
   <p class="cap">Idée reprise des statuts Garmin et Polar ${cite('tool-garmin')}. Ici, le statut vient de règles simples et visibles (variation de ta forme de fond sur 4 semaines, hausse de charge, fraîcheur, évolution de ton niveau), pas d’un modèle validé.</p></div>`}

/* ---- VMA (habitude française, Campus Coach, plans FFA) */
export function vmaCard(A){const vma=velAtVO2(A.vdot)*60/1000;const pcts=[60,65,70,75,80,85,90,95,100,105];
  const use={60:'récupération',65:'footing',70:'footing',75:'endurance active',80:'allure marathon',85:'allure semi / seuil',90:'allure 10 km',95:'allure 5 km',100:'fractions VMA',105:'fractions courtes'};
  return`<div class="card s12 vma"><div class="vma-top"><div><span class="eyebrow">Ta VMA estimée</span><div class="vma-big">${nf1.format(vma)}<small> km/h</small></div><p class="small">Vitesse maximale aérobie : la vitesse à laquelle tu atteins ta VO2max, tenue environ 4 à 8 minutes ${cite('billat1996')}.</p></div>
   <div class="vma-bar">${pcts.map((p,i)=>`<div class="vb" style="--i:${i};--h:${(p-50)*1.6}%"><span class="vb-p">${p} %</span><b>${fP(3600/(vma*p/100))}</b><small>${use[p]}</small></div>`).join('')}</div></div>
   <p class="cap">Calculée à partir de ton VDOT (vitesse à VO2max de Daniels) ${cite('daniels')}, pas mesurée. Un test sur piste (demi-Cooper : 6 minutes à fond, distance ÷ 100 = VMA en km/h) donne une valeur plus fiable. Les allures sont en min/km.</p></div>`}

/* ---- Chaussures (Strava, Garmin) */
export function shoesCard(A){const m=new Map();A.runs.forEach(r=>{const g=(r.gear||'').trim();if(!g)return;const o=m.get(g)||{n:0,km:0,last:0,first:r.date};o.n++;o.km+=r.km;o.last=Math.max(o.last,r.date);m.set(g,o)});
  const list=[...m.entries()].sort((a,b)=>b[1].last-a[1].last);
  if(!list.length)return`<div class="card s12"><h3>Tes chaussures</h3><p class="small">Aucune chaussure renseignée dans ton export. Dans Strava ou sur ta montre, associe une paire à chaque sortie : le carnet comptera les kilomètres de chacune.</p></div>`;
  const active=list.filter(([,o])=>o.last>A.today-90*DAY).length;
  return`<div class="card s12"><h3>Tes chaussures</h3><p class="cap">Kilomètres par paire, d’après le matériel associé à chaque sortie. Les fabricants conseillent souvent de changer entre 500 et 800 km : c’est un repère d’usage, aucune étude ne fixe de seuil. Alterner plusieurs paires est associé à moins de blessures ${cite('malisoux2015')}.${active<2?' <b>Tu n’as qu’une paire active sur 3 mois.</b>':''}</p>
   <div class="shoes">${list.slice(0,10).map(([g,o])=>{const w=Math.min(100,o.km/800*100);const st=o.km>800?'bad':o.km>500?'warn':'ok';return`<div class="shoe"><div class="sh-n"><b>${nm(g)}</b><span class="small muted">${o.n} sorties · dernière le ${dFmt(o.last)}</span></div>
     <div class="sh-bar"><i class="grow-x" style="width:${w.toFixed(1)}%;background:var(--${st==='bad'?'bad':st==='warn'?'amber':'grass'})"></i><em style="left:62.5%">500</em><em style="left:100%">800</em></div><span class="mono">${nf0.format(o.km)} km</span></div>`}).join('')}</div></div>`}

/* ---- Prédictions expliquées */
export let EXPL_D=null,EXPL_M=6;
export function predParts(A,D,m){
  const vc=A.vdot;const vp=Math.max(A.lv&&A.lv.vPb||vc,vc);const md=D===42195?(A.marDef??0):0;
  const L=lvAt(A,m);const Vr=L['Réaliste'];const f=Math.min(1,(m*4.35)/16);
  const rec=Math.max(0,Math.min(Vr,vc+(vp-vc)*f*0.95)-vc);const trend=Vr-vc-rec;
  const t0=timeFor(vc,D),t1=timeFor(vc-md,D),t2=timeFor(vc+rec-md,D),t3=timeFor(Vr-md,D);
  return{vc,vp,md,rec,trend,t0,t1,t2,t3,tPru:timeFor(L.Prudent-md,D),tAmb:timeFor(L.Ambitieux-md,D)}}
export function waterfallSvg(steps){
  const W=640,H=230,m={l:10,r:10,t:26,b:46};const vals=steps.flatMap(s=>[s.from,s.to]);const lo=d3.min(vals),hi=d3.max(vals);const pad=(hi-lo)*0.25||30;
  const y=d3.scaleLinear([hi+pad*0.4,lo-pad],[H-m.b,m.t]);const bw=(W-m.l-m.r)/steps.length;
  return`<svg class="wf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Décomposition de la prédiction">${steps.map((s,i)=>{const x=m.l+i*bw+bw*0.14,w=bw*0.72;const total=s.total;
    const y1=total?y(s.to):y(Math.max(s.from,s.to)),y2=total?H-m.b:y(Math.min(s.from,s.to));const up=s.to>s.from;const col=total?'var(--ink)':up?'var(--bad)':'var(--grass)';
    const delta=s.to-s.from;const lbl=total?fT(s.to):(Math.abs(delta)<1?'0':(delta>0?'+':'−')+fT(Math.abs(delta)));
    return`<g class="wfb" style="--i:${i}"><rect x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(2,y2-y1).toFixed(1)}" rx="4" fill="${col}"/>
     ${i<steps.length-1?`<line x1="${(x+w).toFixed(1)}" x2="${(x+bw).toFixed(1)}" y1="${y(s.to).toFixed(1)}" y2="${y(s.to).toFixed(1)}" stroke="var(--ink-2)" stroke-dasharray="3 3"/>`:''}
     <text x="${(x+w/2).toFixed(1)}" y="${(y1-7).toFixed(1)}" text-anchor="middle" class="wf-v">${lbl}</text>
     <text x="${(x+w/2).toFixed(1)}" y="${H-m.b+18}" text-anchor="middle" class="wf-l">${s.l}</text><text x="${(x+w/2).toFixed(1)}" y="${H-m.b+34}" text-anchor="middle" class="wf-l2">${s.l2||''}</text></g>`}).join('')}</svg>`}
export function pctSvg(A){const pts=[];for(let t=4;t<=240;t+=2)pts.push([t,pctMax(t)]);const x=d3.scaleLog([4,240],[40,620]),y=d3.scaleLinear([0.78,1.05],[190,14]);
  const marks=[[5000,'5 km'],[10000,'10 km'],[21097.5,'Semi'],[42195,'Marathon']].map(([D,l])=>{const tm=A.eq[D]/60;return{tm,l,p:pctMax(Math.min(240,tm))}});
  return`<svg class="pct" viewBox="0 0 640 220" role="img" aria-label="Part de ta VO2max tenable selon la durée">
   ${[0.8,0.9,1].map(v=>`<line x1="40" x2="620" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="34" y="${y(v)+4}" text-anchor="end" class="wf-l2">${nf0.format(v*100)} %</text>`).join('')}
   <path class="ln" pathLength="1" d="${d3.line().x(d=>x(d[0])).y(d=>y(d[1]))(pts)}" fill="none" stroke="var(--tartan)" stroke-width="3"/>
   ${marks.map((k,i)=>`<g class="rdot" style="--i:${i}"><circle cx="${x(Math.min(240,k.tm))}" cy="${y(k.p)}" r="6" fill="var(--ink)" stroke="var(--paper)" stroke-width="2"/><text x="${x(Math.min(240,k.tm))}" y="${y(k.p)-12}" text-anchor="middle" class="wf-v">${k.l}</text><text x="${x(Math.min(240,k.tm))}" y="${y(k.p)+22}" text-anchor="middle" class="wf-l2">${nf0.format(k.p*100)} % · ${fT(k.tm*60)}</text></g>`).join('')}
   <text x="620" y="212" text-anchor="end" class="wf-l2">durée de l’effort →</text></svg>`}
export function predExplain(A){
  const goal=A.plan&&A.plan.mains[0];const D=EXPL_D||(goal?goal.dist:21097.5);
  const mGoal=goal?Math.max(0,(goal.t-A.today)/(30.44*DAY)):null;const m=EXPL_M==='goal'&&mGoal!=null?mGoal:(EXPL_M==='goal'?6:EXPL_M);
  const P=predParts(A,D,m);const vr=A.vdotRun;const pf=vr&&vr.perf;const lbl=DIST_LBL[D];
  const pfTxt=pf?`${pf.whole?'ta sortie entière de '+nf1.format(pf.d/1000)+' km':'ton meilleur '+(DIST_LBL[pf.d]||nf1.format(pf.d/1000)+' km')+' à l’intérieur d’une sortie'} en <b>${fT(pf.t)}</b>, le ${dFmt(vr.date)}${vr.name?` (« ${nm(vr.name)} »)`:''}`:'ta meilleure sortie récente';
  const horizon=EXPL_M==='goal'&&goal?`le ${dFmt(goal.t)}`:`dans ${m} mois`;
  const steps=[{l:'Ta note',l2:'VDOT '+nf1.format(P.vc),from:P.t0,to:P.t0,total:true}];
  if(D===42195)steps.push({l:'Correction',l2:'marathon',from:P.t0,to:P.t1});
  steps.push({l:'Retour vers',l2:'ton record',from:P.t1,to:P.t2},{l:'Tendance',l2:'de progression',from:P.t2,to:P.t3},{l:'Prédiction',l2:horizon,from:P.t3,to:P.t3,total:true});
  return`<section class="expl"><div class="tabhead"><span class="eyebrow">Mode d’emploi</span><h2>Comment on obtient tes temps</h2>
   <p class="lede">Pas de boîte noire : quatre étapes, avec tes propres chiffres. Choisis une distance et un horizon.</p></div>
   <div class="ex-ctl"><div class="seg" role="group" aria-label="Distance">${[[5000,'5 km'],[10000,'10 km'],[21097.5,'Semi'],[42195,'Marathon']].map(([d,l])=>`<button type="button" data-exd="${d}" aria-pressed="${d===D}">${l}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Horizon">${[[3,'3 mois'],[6,'6 mois'],[12,'12 mois']].map(([v,l])=>`<button type="button" data-exm="${v}" aria-pressed="${EXPL_M===v}">${l}</button>`).join('')}${goal?`<button type="button" data-exm="goal" aria-pressed="${EXPL_M==='goal'}">Jour J</button>`:''}</div></div>
   <div class="steps">
    <article class="stp"><span class="stp-n">1</span><h3>On part de ta meilleure perf récente</h3>
     <p>Le carnet cherche ta performance la plus forte des ${A.vdotWindow||90} derniers jours : ${pfTxt}${A.vdotRun&&A.vdotRun.manual?' (chrono officiel)':''}.${A.vdotDecote>0.001?` <span>Elle date de plus de 8 semaines : par prudence, le niveau est réduit de ${nf1.format(A.vdotDecote*100)} % (estimation du carnet, pas une valeur publiée).</span>`:''}</p>
     <p>Elle est traduite en une <b>note de niveau, le VDOT : ${nf1.format(P.vc)}</b>. Le calcul de Daniels et Gilbert regarde deux choses : l’oxygène que coûte ta vitesse, et la part de ton moteur que tu peux tenir pendant cette durée ${cite('daniels')}.</p>
     <p class="small muted">Une sortie lente ne fait jamais baisser la note : seules tes meilleures performances comptent. Une course récente plus rapide la fait monter.</p></article>
    <article class="stp"><span class="stp-n">2</span><h3>Même note, autres distances</h3>
     <p>Plus l’effort dure, plus le pourcentage de ta VO2max que tu peux tenir baisse. La courbe ci-dessous est celle de Daniels : c’est elle qui transforme ta note en temps sur chaque distance.</p>${pctSvg(A)}
     <p class="small muted">Jusqu’au semi, ce type de calcul est bien calibré chez les coureurs amateurs ${cite('vickers2016')}.</p></article>
    <article class="stp"><span class="stp-n">3</span><h3>Le cas du marathon</h3>
     ${A.marDef!=null?`<p>Ton marathon du ${dFmt(A.marRef.date)} (${fT(A.marRef.mov)}) vaut <b>${nf1.format(A.marDef)} point${A.marDef>=2?'s':''}</b> de moins que tes courses plus courtes de la même période. C’est ton écart d’endurance spécifique : on le retire pour prédire ton marathon, soit <b>${fT(timeFor(P.vc-A.marDef,42195)-timeFor(P.vc,42195))}</b> de plus.</p>`
      :`<p>Tu n’as pas de marathon dans les 2 dernières années : la prédiction suppose une <b>préparation marathon complète</b> (sorties longues de 30 km et plus, plusieurs mois de volume). Sans elle, le chiffre est trop optimiste : une étude sur plus de 2 000 coureurs amateurs montre que ces formules donnent un marathon trop rapide d’au moins 10 minutes pour la moitié d’entre eux ${cite('vickers2016')}. Vois-le comme un plafond.</p>`}
     <p class="small muted">Ta montre fait souvent la même erreur : elle part de ta VO2max et ne voit pas ton endurance spécifique ${cite('tool-garmin')}.</p></article>
    <article class="stp"><span class="stp-n">4</span><h3>Et dans le futur ?</h3>
     <p>${P.vp>P.vc+0.3?`Ton meilleur niveau des 24 derniers mois est de <b>${nf1.format(P.vp)}</b>. Un niveau déjà atteint se retrouve en général en 12 à 16 semaines de préparation : le scénario réaliste le récupère progressivement.`:'Tu es à ton meilleur niveau : il n’y a pas d’écart à rattraper.'} Ensuite, on prolonge ta propre tendance des 18 derniers mois (${(A.slopeUsed>=0?'+':'')+nf1.format((A.slopeUsed||0)*12)} point par an), en la limitant pour rester réaliste.</p>
     <p class="small muted">Le délai de 12 à 16 semaines est une règle de terrain, pas un résultat d’étude. Prudent : la moitié du chemin. Ambitieux : un peu au-delà de ton record.</p></article>
   </div>
   <div class="g12"><div class="card s7"><h3>${lbl} ${horizon} : le calcul en cascade</h3><p class="cap">Première barre : le temps qui correspond à ta note d’aujourd’hui (étapes 1 et 2). Ensuite chaque étape ajoute (rouge) ou retire (vert) du temps. Dernière barre : la prédiction réaliste.</p>${waterfallSvg(steps)}
     <div class="sc3"><div><small>Prudent</small><b>${fT(P.tPru)}</b></div><div class="on"><small>Réaliste</small><b>${fT(P.t3)}</b></div><div><small>Ambitieux</small><b>${fT(P.tAmb)}</b></div></div></div>
    <div class="card s5"><h3>Ta prédiction au fil du temps</h3><p class="cap">Ce que le carnet aurait prédit chaque mois, d’après ta meilleure performance des 3 mois précédents. ${D===42195?'Marathon avec ta correction actuelle. ':''}La ligne pointillée est ton record.</p><div class="chart" id="chPredHist"></div></div>
    <div class="card s12"><h3>Pourquoi ce n’est pas le même chiffre que ta montre ?</h3><div class="why3">
     <div><b>Ta montre</b><p>Elle estime ta VO2max à partir du cœur et de l’allure de chaque sortie, avec environ 5 % d’erreur, puis convertit en temps ${cite('tool-garmin')}. Une sortie par forte chaleur ou un capteur imprécis la font bouger.</p></div>
     <div><b>Le carnet</b><p>Il part de ce que tu as réellement couru, vite, sur au moins 5 km. Tant que tu ne cours pas plus vite, la prédiction ne monte pas : c’est voulu.</p></div>
     <div><b>Ce qui la fait bouger</b><p>Une course ou un bloc rapide de 5 km et plus ; le temps qui passe (après 90 jours, une perf sort de la fenêtre) ; un chrono officiel ajouté dans l’onglet Objectifs.</p></div></div></div></div></section>`}
export function bindExplain(A){
  document.querySelectorAll('#projections [data-exd]').forEach(b=>b.addEventListener('click',()=>{EXPL_D=+b.dataset.exd;rerenderExplain(A)}));
  document.querySelectorAll('#projections [data-exm]').forEach(b=>b.addEventListener('click',()=>{EXPL_M=b.dataset.exm==='goal'?'goal':+b.dataset.exm;rerenderExplain(A)}));
  drawPredHist(A)}
export function rerenderExplain(A){const el=document.querySelector('#projections .expl');if(!el)return;el.outerHTML=predExplain(A);bindExplain(A)}
export function drawPredHist(A){const el=$('#chPredHist');if(!el)return;const goal=A.plan&&A.plan.mains[0];const D=EXPL_D||(goal?goal.dist:21097.5);const md=D===42195?(A.marDef??0):0;
  const rows=A.env.filter(e=>e.t>A.today-730*DAY).map(e=>({t:e.t,p:timeFor(e.v-md,D)}));if(rows.length<2){el.innerHTML='<p class="small muted">Pas assez d’historique.</p>';return}
  const pb=A.lv&&A.lv.pbs[D];timeChart(el,{rows,series:[{k:'p',n:'Prédiction',c:css('--tartan'),w:2.5,dots:true}],yfmt:fT,invert:true,ref:pb?pb.t:null,refLabel:pb?`record ${fT(pb.t)}`:null,h:240})}

/* ---- Forme projetée jusqu'au jour J (idée : TrainingPeaks / intervals.icu) */
export function futureForm(A){const P=A.plan;if(!P)return null;
  const rec=A.runs.filter(r=>r.date>A.today-84*DAY&&r.trimp&&r.km>2&&!r.trimpEst);
  const easy=rec.filter(r=>r.z&&r.z[0]+r.z[1]>0.8);const fE=d3.median(easy.length>=5?easy:rec,r=>r.trimp/r.km)||A.trimpPerMinMed*5.5;const fQ=fE*1.45;
  let ctl=A.ctl,atl=A.atl;const lc=1-Math.exp(-1/42),la=1-Math.exp(-1/7);const rows=[{t:A.today,ctl,tsb:A.tsb}];let raceTsb=null;const g=P.mains[0];
  P.W.forEach(w=>w.days.forEach((d,k)=>{const t=w.t+k*DAY;if(t<=A.today)return;const tsb=ctl-atl;if(g&&Math.abs(t-g.t)<DAY/2)raceTsb=tsb;
    const L=((d.km||0)+(d.dbl||0))*(['Q','R'].includes(d.k)?fQ:fE);ctl+=lc*(L-ctl);atl+=la*(L-atl);rows.push({t,ctl,tsb:ctl-atl})}));
  return{rows,raceTsb,fE,fQ}}

/* ---- « Pas en forme aujourd'hui » (idée : Runna) */
export const SWAP={
  fatigue:{l:'Fatigué',f:d=>({k:'E',title:'Footing de récupération',det:`${nf1.format(Math.min(8,Math.max(3,d.km*0.6)))} km très facile, à la place de « ${d.title} ». Ne rattrape pas la séance : reprends le plan normalement ensuite.`,km:Math.min(8,Math.max(3,d.km*0.6)),z:'Z1',swap:'fatigue'})},
  douleur:{l:'Douleur ou malade',f:d=>({k:'X',title:'Repos',det:'Repos, ou activité sans douleur (vélo, natation). Si la douleur dure plus de quelques jours ou modifie ta foulée, consulte. Fièvre : pas de course.',km:0,z:'',swap:'douleur'})},
  temps:{l:'Peu de temps',f:d=>({...d,title:d.title+' · version courte',det:`Garde l’échauffement et environ la moitié de la partie principale (${nf1.format(d.km*0.6)} km au total). ${d.det||''}`,km:d.km*0.6,swap:'temps'})}
};
export const swaps=()=>store.get('coach-swap')||{};

/* ---- Export agenda (.ics) (idée : Runna, TrainingPeaks) */
export function planIcs(A){const P=A.plan;const sw=swaps();const strip=h=>String(h||'').replace(/<[^>]+>/g,'').replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,'\\n');const ds=t=>new Date(t).toISOString().slice(0,10).replace(/-/g,'');
  const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Carnet de coach//FR','CALSCALE:GREGORIAN'];
  P.W.forEach(w=>ordreDe(w).forEach((src,k)=>{const d0=w.days[src];const t=w.t+k*DAY;if(t<A.today-DAY)return;const key=dayKey(w,src);const d=sw[key]&&SWAP[sw[key]]?SWAP[sw[key]].f(d0):d0;if(d.k==='X'||!d.km)return;
    L.push('BEGIN:VEVENT',`UID:${key}-${k}@carnet-coach`,`DTSTAMP:${ds(Date.now())}T000000Z`,`DTSTART;VALUE=DATE:${ds(t)}`,`DTEND;VALUE=DATE:${ds(t+DAY)}`,`SUMMARY:${strip(d.title)} · ${nf1.format(d.km+(d.dbl||0))} km`,`DESCRIPTION:${strip(d.det)}`,'END:VEVENT')}));
  L.push('END:VCALENDAR');return L.join('\r\n')}
export function downloadText(name,txt,type){try{const b=new Blob([txt],{type});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(u);a.remove()},1500);return true}catch(e){return false}}

/* ---- Stratégie d'allure (idée : Garmin PacePro) */
export let PACE_ST='reg';

export function __set_PACE_ST(v) { PACE_ST = v; return v; }
