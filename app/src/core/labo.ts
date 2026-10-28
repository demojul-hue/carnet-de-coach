// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { DAY, vdotOf } from './util';
import { MMS_T } from './fit';

/* =====================================================================
   LABO : analyses avancées
   ===================================================================== */
export function labo(A){
  const {runs,today}=A;const LB={};const dayIdx=t=>Math.round((Math.floor(t/DAY)*DAY-A.daily.d0)/DAY);
  const pmcAt=t=>A.pmc[Math.max(0,Math.min(A.pmc.length-1,dayIdx(t)-1))];
  // 1. pics de séance (Frandsen 2025) : distance vs plus longue sortie des 30 jours précédents
  runs.forEach((r,i)=>{let mx=0;const day=Math.floor(r.date/DAY);for(let k=i-1;k>=0&&runs[k].date>r.date-31*DAY;k--){if(Math.floor(runs[k].date/DAY)<day)mx=Math.max(mx,runs[k].km)}r.spike=mx>0?r.km/mx-1:null});
  const y1=runs.filter(r=>r.date>today-365*DAY&&r.spike!=null);
  LB.spikeCats=[['≤ 10 %',r=>r.spike<=0.1,null],['+10 à +30 %',r=>r.spike>0.1&&r.spike<=0.3,1.64],['+30 à +100 %',r=>r.spike>0.3&&r.spike<=1,1.52],['> +100 %',r=>r.spike>1,2.28]].map(([l,f,h])=>({l,n:y1.filter(f).length,h}));
  LB.spikeN=y1.length;
  const last30=runs.filter(r=>r.date>today-30*DAY);LB.longest30=d3.max(last30,r=>r.km)||0;LB.nextMax=LB.longest30*1.10;
  LB.spikes=y1.filter(r=>r.spike>0.1&&r.km>=8).slice(-10).reverse();
  // coupures ≥ 10 jours
  LB.breaks=[];for(let i=1;i<runs.length;i++){const g=(runs[i].date-runs[i-1].date)/DAY;if(g>=10&&runs[i].date>today-3*365*DAY){const st=runs[i-1].date;const pre=runs.filter(r=>r.date<=st&&r.date>st-14*DAY);const sp=d3.max(pre,r=>r.spike??0)||0;LB.breaks.push({start:st,days:Math.round(g),spike:sp,acwr:null})}}
  // 2. durabilité : découplage sur sorties ≥ 75 min régulières
  LB.dec=runs.filter(r=>r.dec!=null&&r.date>today-548*DAY).map(r=>({t:r.date,dec:r.dec,steady:r.steady,km:r.km,name:r.name}));
  const ds=LB.dec.filter(x=>x.steady);LB.decNow=d3.median(ds.slice(-8),x=>x.dec);LB.decPrev=d3.median(ds.filter(x=>x.t<today-300*DAY&&x.t>today-430*DAY),x=>x.dec);
  // 3. courbe vitesse-durée
  const win=(a,b)=>{const o={};for(const T of MMS_T){const v=d3.max(runs.filter(r=>r.mms&&r.date>a&&r.date<=b&&!r.outlier),r=>r.mms[T]);if(v)o[T]=v}return o};
  LB.mmsNow=win(today-120*DAY,today);LB.mmsPrev=win(today-485*DAY,today-365*DAY);LB.mmsAll=win(0,today);
  // exposant de fatigue personnel (log t = a + b log d)
  const pts=[];for(const L of [3000,5000,10000,21097.5,42195]){let b=null;runs.forEach(r=>{if(r.outlier||r.date<today-548*DAY)return;let t=r.best&&r.best[L];if(t&&(!b||t<b.t))b={L,t}});if(b&&vdotOf(b.L,b.t)>A.vdot-6)pts.push(b)}
  LB.expPts=pts;
  if(pts.length>=3){const xs=pts.map(p=>Math.log(p.L)),ys=pts.map(p=>Math.log(p.t));const mx=d3.mean(xs),my=d3.mean(ys);LB.exp=d3.sum(xs.map((x,i)=>(x-mx)*(ys[i]-my)))/d3.sum(xs.map(x=>(x-mx)**2))}
  // 4. affûtage personnel : performances de pointe
  const cands=runs.filter(r=>r.vd&&r.km>=4.8&&!r.outlier&&r.date>A.cutoff);
  const races=[];
  cands.forEach(r=>{const near=cands.filter(x=>x!==r&&Math.abs(x.date-r.date)<90*DAY).map(x=>x.vd).sort((a,b)=>b-a);const ref=d3.mean(near.slice(0,3));if(ref==null)return;
    const hrOk=!r.hrAvg||r.hrAvg>=0.84*A.hrMax;if(r.vd>=ref-0.6&&hrOk){const p=pmcAt(r.date);const k14=d3.sum(runs.filter(x=>x.date<Math.floor(r.date/DAY)*DAY&&x.date>=r.date-14*DAY),x=>x.km);const k28=d3.sum(runs.filter(x=>x.date<r.date-14*DAY&&x.date>=r.date-42*DAY),x=>x.km)/2;
      races.push({r,t:r.date,vd:r.vd,res:r.vd-ref,tsb:p.tsb,ctl:p.ctl,taper:k28>0?k14/k28-1:null})}});
  // une seule perf par 10 jours (la meilleure)
  races.sort((a,b)=>b.vd-a.vd);const kept=[];races.forEach(x=>{if(!kept.some(k=>Math.abs(k.t-x.t)<10*DAY))kept.push(x)});kept.sort((a,b)=>a.t-b.t);
  LB.races=kept;
  if(kept.length>=6){const q=kept.slice().sort((a,b)=>b.res-a.res);const top=q.slice(0,Math.max(3,Math.ceil(q.length/3)));LB.tsbBest=[d3.min(top,x=>x.tsb),d3.median(top,x=>x.tsb),d3.max(top,x=>x.tsb)];LB.taperBest=d3.median(top.filter(x=>x.taper!=null),x=>x.taper);
    const bot=q.slice(-Math.max(3,Math.ceil(q.length/3)));LB.tsbWorst=d3.median(bot,x=>x.tsb);LB.taperWorst=d3.median(bot.filter(x=>x.taper!=null),x=>x.taper)}
  // 5. gestion d'allure en course
  LB.pacing=kept.filter(x=>x.r.splits&&x.r.splits.length>=5).slice(-8).reverse().map(x=>{const sp=x.r.splits.filter(v=>v>120&&v<600);const h=Math.floor(sp.length/2);const a=d3.mean(sp.slice(0,h)),b=d3.mean(sp.slice(sp.length-h));return{t:x.t,name:x.r.name,km:x.r.km,diff:b/a-1,cv:d3.deviation(sp)/d3.mean(sp),fast:d3.min(sp),slow:d3.max(sp)}});
  // 6. chaleur / saison : efficacité aérobie par mois de l'année
  const ef=runs.filter(r=>r.ef&&r.hrAvg<A.zoneBpm[1]&&(r.elev/r.km)<15&&r.date>today-3*365*DAY);
  LB.efMonth=d3.range(12).map(m=>{const v=ef.filter(r=>new Date(r.date).getUTCMonth()===m);return{m,ef:v.length>=4?d3.median(v,r=>r.ef):null,n:v.length}});
  const summer=d3.median(ef.filter(r=>[5,6,7].includes(new Date(r.date).getUTCMonth())),r=>r.ef),winter=d3.median(ef.filter(r=>[11,0,1].includes(new Date(r.date).getUTCMonth())),r=>r.ef);
  LB.heat=summer&&winter?summer/winter-1:null;
  // 7. récupération cardiaque
  const hm=d3.rollups(runs.filter(r=>r.hrr&&r.hrr.length&&r.date>today-730*DAY),v=>({v:d3.median(v.flatMap(r=>r.hrr)),n:d3.sum(v,r=>r.hrr.length)}),r=>{const d=new Date(r.date);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)}).filter(x=>x[1].n>=4).sort((a,b)=>a[0]-b[0]);
  LB.hrr=hm.map(([t,o])=>({t,hrr:o.v,n:o.n}));
  LB.hrrNow=d3.median(runs.filter(r=>r.hrr&&r.date>today-90*DAY).flatMap(r=>r.hrr));LB.hrrPrev=d3.median(runs.filter(r=>r.hrr&&r.date<today-275*DAY&&r.date>today-455*DAY).flatMap(r=>r.hrr));
  // 8. mécanique : cadence et longueur de pas selon la vitesse
  const agg=(a,b)=>{const T=new Float64Array(18),W=new Float64Array(18);runs.forEach(r=>{if(r.cadW&&r.date>a&&r.date<=b)for(let k=0;k<18;k++){T[k]+=r.cadT[k];W[k]+=r.cadW[k]}});return d3.range(18).map(k=>{const v=2.5+0.25*k+0.125;const c=W[k]>=900?T[k]/W[k]:null;return{v,c,sl:c?v*60/c:null,w:W[k]}})};
  LB.mech=agg(today-365*DAY,today);LB.mechPrev=agg(today-730*DAY,today-365*DAY);
  const at=v=>LB.mech.find(x=>Math.abs(x.v-v)<0.13&&x.c);const lo=at(Math.round((1000/A.paces.E[0]-2.625)/0.25)*0.25+2.625)||LB.mech.filter(x=>x.c)[0];const hiV=1000/(A.eq[10000]/10);const hi=LB.mech.filter(x=>x.c&&x.v<=hiV+0.13).pop();
  if(lo&&hi&&hi.v>lo.v){const lv=Math.log(hi.v/lo.v);LB.cadShare=Math.log(hi.c/lo.c)/lv;LB.mechLo=lo;LB.mechHi=hi}
  LB.cadFade=d3.median(runs.filter(r=>r.cadFade!=null&&r.date>today-365*DAY),r=>r.cadFade);
  LB.cadEasy=d3.median(runs.filter(r=>r.cadW&&r.date>today-90*DAY&&r.hrAvg&&r.hrAvg<A.zoneBpm[1]).map(r=>{let T=0,W=0;for(let k=0;k<18;k++){T+=r.cadT[k];W+=r.cadW[k]}return W?T/W:null}).filter(Boolean));
  return LB;
}
