// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { DAY, distIn, store, timeFor, vdotOf, velAtVO2 } from './util';
import { vdotCardio } from './vdotcardio.ts';
import { labo } from './labo';
import { tempsRealiste } from './predire';
import { choisirNiveau, penteMax, recordPlausible } from './niveau';
import { parseHMS } from './temps';
import { chargeAutre } from './autres.ts';
import { choisirFcMax, fcMaxFormule, fcMaxVue } from './fcmax.ts';
import { zonesAllure } from './zonesallure.ts';
import { perfSeance } from './vdotperf.ts';
import { pacesOf } from './engine.ts';
import { zonesFc } from './zonesfc.ts';
import { fusionRecords, MARGE } from './references.ts';

/* =====================================================================
   ANALYSE
   ===================================================================== */
export const runKey=r=>new Date(r.date).toISOString().slice(0,10)+'|'+(Math.round(r.km*10)/10);
export const STD=[[5000,'5 km'],[10000,'10 km'],[21097.5,'Semi'],[42195,'Marathon']];
/* Conditions de course : pénalité estimée sur le chrono (ordres de grandeur d'Ely 2007 et Racinais 2015 ; le niveau est choisi par le coureur). */
export const COND=[{l:'Normales',p:0},{l:'Un peu difficiles · +2 %',p:0.02},{l:'Difficiles · +4 %',p:0.04},{l:'Très difficiles · +7 %',p:0.07}];
export function condMap(){return{}}
export function analyse(D,p){
  const CM=condMap();const MANUAL=(store.get('coach-results')||[]).filter(x=>x&&x.date&&x.dist&&x.time);
  const runs=D.runs, now=Math.max(D.lastDate,Date.now()-0); const today=Math.floor(Date.now()/DAY)*DAY;
  const A={p,runs,today,lastDate:D.lastDate,streamed:D.streamed,cutoff:D.cutoff,wellness:D.wellness||null,assessment:D.assessment||null};
  // ---- FC max : même règle que le plan (core/fcmax.ts). p.hrMax = valeur saisie par la personne ; p.hrMaxMontre = réglage
  // de la montre. Une FC max vue trop basse (pas d'effort à fond) est remplacée par la formule d'âge.
  const F=choisirFcMax({saisie:p.hrMax,vue:fcMaxVue(runs,today),montre:p.hrMaxMontre,age:p.age,sexe:p.sex==='F'?'F':'M'});
  A.hrMaxObs=F.vue;A.hrMaxPred=F.formule;A.hrMaxEcartee=F.ecartee;
  A.hrMax=F.bpm??fcMaxFormule(35,p.sex==='F'?'F':'M');
  A.hrMaxSrc=F.src||'estimée';
  A.hrRest=p.hrRest;
  // ---- zones cardiaques
  const ZF=zonesFc(A.hrMax,A.hrRest); // core/zonesfc.ts : Karvonen avec la FC de repos, sinon % de FC max (même règle que le plan)
  A.zoneMethode=ZF.methode;
  A.zoneBpm=Array.isArray(p.zoneBpm)&&p.zoneBpm.length===4?p.zoneBpm.slice():ZF.bornes.slice(); // zones d'un test d'effort saisi (core/testeffort) en priorité
  A.zonesTest=Array.isArray(p.zoneBpm)&&p.zoneBpm.length===4;
  const zoneOf=bpm=>bpm<A.zoneBpm[0]?0:bpm<A.zoneBpm[1]?1:bpm<A.zoneBpm[2]?2:bpm<A.zoneBpm[3]?3:4;
  const k=p.sex==='F'?[0.86,1.67]:[0.64,1.92];
  const trimpW=bpm=>{const x=Math.max(0,Math.min(1,(bpm-A.hrRest)/(A.hrMax-A.hrRest)));return x*k[0]*Math.exp(k[1]*x)};
  for(const r of runs){
    r.z=null;r.trimp=null;
    if(r.hist){const z=[0,0,0,0,0];let tr=0,tot=0;for(let b=35;b<231;b++){const s=r.hist[b];if(!s)continue;z[zoneOf(b)]+=s;tr+=s/60*trimpW(b);tot+=s}
      if(tot>r.mov*0.4){r.z=z;r.trimp=tr*(r.mov/Math.max(tot,1))}}
    if(r.trimp==null&&r.hrAvg)r.trimp=r.mov/60*trimpW(r.hrAvg);
    // VDOT de la sortie
    r.cond=CM[runKey(r)]||0;
    // conditions : celles choisies à la main, sinon la météo de la sortie (chaleur, humidité, vent ; ui/weather.ts)
    const cf=1/(1+(r.cond?COND[r.cond].p:(r.wx&&r.wx.cost>0?Math.min(r.wx.cost,0.15):0)));r.movAdj=r.mov*cf;
    // même règle que le niveau du plan (core/vdotperf.ts) : la sortie entière seulement (choix de judo, 11 déc. 2026)
    const pf=perfSeance(r,cf);r.perf=pf?{d:pf.d,t:pf.t*cf,v:pf.vdot,whole:true}:null;r.vd=r.perf?r.perf.v:null;
    r.ef=(r.hrAvg&&r.km>=6)?(r.km*1000/(r.mov/60))/r.hrAvg:null;
  }
  // écarte les valeurs aberrantes (GPS, activité mal typée) : > 4 points au-dessus du 2e meilleur VDOT sur ±365 j
  runs.forEach(r=>{if(!r.vd)return;const win=runs.filter(x=>x!==r&&x.vd&&Math.abs(x.date-r.date)<365*DAY).map(x=>x.vd).sort((a,b)=>b-a);const ref=win[1]??win[0];const maxEff=r.perf&&r.perf.whole&&r.hrAvg&&r.hrAvg>=0.85*A.hrMax;if(ref!=null&&win.length>=8&&!maxEff&&r.vd>ref+4){r.vd=null;r.perf=null;r.outlier=true}});
  const tpm=runs.filter(r=>r.trimp!=null).map(r=>r.trimp/(r.mov/60)).sort((a,b)=>a-b);
  A.trimpPerMinMed=tpm.length?tpm[Math.floor(tpm.length/2)]:1.2;
  runs.forEach(r=>{r.trimpEst=r.trimp==null;if(r.trimp==null)r.trimp=r.mov/60*A.trimpPerMinMed});
  // ---- vélo et natation (montre) : comptent dans la charge, pas dans les chiffres de course
  A.other=(D.other||[]).filter(o=>o.date>=(runs.length?runs[0].date-DAY:0)&&o.date<=today+DAY);
  A.other.forEach(o=>{const c=chargeAutre(o,trimpW,A.trimpPerMinMed);o.trimp=c.trimp;o.trimpEst=c.est});
  // ---- charge quotidienne
  const first=Math.min(runs.length?runs[0].date:Infinity,...(D.other||[]).map(o=>o.date),today);const d0=Math.floor(first/DAY)*DAY;const nd=Math.round((today-d0)/DAY)+1;
  const load=new Float64Array(nd),kmD=new Float64Array(nd);
  runs.forEach(r=>{const i=Math.round((Math.floor(r.date/DAY)*DAY-d0)/DAY);if(i>=0&&i<nd){load[i]+=r.trimp;kmD[i]+=r.km}});
  A.other.forEach(o=>{const i=Math.round((Math.floor(o.date/DAY)*DAY-d0)/DAY);if(i>=0&&i<nd)load[i]+=o.trimp});
  const lc=1-Math.exp(-1/42),la=1-Math.exp(-1/7);let ctl=0,atl=0;const pmc=[];
  for(let i=0;i<nd;i++){ctl+=lc*(load[i]-ctl);atl+=la*(load[i]-atl);pmc.push({t:d0+i*DAY,ctl,atl,tsb:ctl-atl,load:load[i]})}
  A.pmc=pmc;A.daily={d0,load,kmD};
  const L=pmc[pmc.length-1];A.ctl=L.ctl;A.atl=L.atl;A.tsb=pmc.length>1?pmc[pmc.length-2].ctl-pmc[pmc.length-2].atl:0;
  const yr=pmc.filter(x=>x.t>today-365*DAY);const pk=yr.reduce((a,b)=>b.ctl>a.ctl?b:a,yr[0]);A.ctlPeak=pk.ctl;A.ctlPeakT=pk.t;
  const sum=(a,b,e)=>{let s=0;for(let i=Math.max(0,b);i<e;i++)s+=a[i];return s};
  const acute=sum(load,nd-7,nd),chronic=sum(load,nd-28,nd)/4;A.acwr=chronic>0?acute/chronic:null;
  const wk=Array.from(load.slice(Math.max(0,nd-7)));const mean=d3.mean(wk),sd=d3.deviation(wk);A.monotony=sd>0?mean/sd:null;A.strain=A.monotony?acute*A.monotony:null;
  // ---- volume
  const since=dd=>runs.filter(r=>r.date>=today-dd*DAY);
  A.km4w=d3.sum(since(28),r=>r.km)/4;A.km12w=d3.sum(since(84),r=>r.km)/12;A.km12m=d3.sum(since(365),r=>r.km);
  A.km12mPrev=d3.sum(runs.filter(r=>r.date<today-365*DAY&&r.date>=today-730*DAY),r=>r.km);
  A.long8w=d3.max(since(56),r=>r.km)||0;A.long25_12w=since(84).filter(r=>r.km>=25).length;
  // semaines
  const wkStart=t=>{const d=new Date(t);const dow=(d.getUTCDay()+6)%7;return Math.floor(t/DAY)*DAY-dow*DAY};
  const weeks=new Map();runs.forEach(r=>{const w=wkStart(r.date);const o=weeks.get(w)||{t:w,km:0,h:0,n:0,trimp:0};o.km+=r.km;o.h+=r.mov/3600;o.n++;o.trimp+=r.trimp;weeks.set(w,o)});
  const wlist=[];for(let w=wkStart(first);w<=wkStart(today);w+=7*DAY)wlist.push(weeks.get(w)||{t:w,km:0,h:0,n:0,trimp:0});
  // heures de vélo et de natation de la semaine (hx) : point de départ des plans multisport
  {const wm=new Map(wlist.map(w=>[w.t,w]));A.other.forEach(o=>{if(o.sport==='hike')return;const w=wm.get(wkStart(o.date));if(w)w.hx=(w.hx||0)+o.mov/3600})}
  A.weeks=wlist;A.wkMax12m=d3.max(wlist.filter(w=>w.t>today-365*DAY),w=>w.km)||0;
  A.wkAvgBest8=(()=>{const xs=wlist.filter(w=>w.t>today-730*DAY).map(w=>w.km);let b=0;for(let i=0;i+8<=xs.length;i++)b=Math.max(b,d3.mean(xs.slice(i,i+8)));return b})();
  // ---- intensité
  const zsum=list=>{const z=[0,0,0,0,0];list.forEach(r=>{if(r.z)r.z.forEach((v,i)=>z[i]+=v)});const t=d3.sum(z);return t>0?z.map(v=>v/t):null};
  A.z4w=zsum(since(28));A.z12w=zsum(since(84));A.z12wPrev=zsum(runs.filter(r=>r.date<today-365*DAY+84*DAY&&r.date>=today-365*DAY));A.z12m=zsum(since(365));
  // ---- VDOT actuel
  A.manual=MANUAL.map(m=>{const t=Date.parse(m.date+'T09:00:00Z');const secs=typeof m.time==='number'?m.time:parseHMS(m.time);const cond=0;const sa=secs&&secs/(1+COND[cond].p);return secs?{id:m.id,date:t,km:m.dist/1000,mov:secs,movAdj:sa,cond,vd:vdotOf(m.dist,sa),name:m.name||'Chrono officiel',manual:true,dist:m.dist,perf:{d:m.dist,t:sa,v:vdotOf(m.dist,sa),whole:true}}:null}).filter(x=>x&&x.vd>25&&x.vd<85);
  const lvPool=runs.filter(r=>r.vd).concat(A.manual);
  const recent=lvPool.filter(r=>r.date>=today-90*DAY);const recent180=lvPool.filter(r=>r.date>=today-180*DAY);
  // niveau : meilleure performance des 12 derniers mois, avec une décote prudente quand elle n'est plus récente (core/niveau.ts)
  const ctlAt=t=>{const i=Math.round((t-d0)/DAY);return pmc[Math.max(0,Math.min(pmc.length-1,i))].ctl};
  const niv=choisirNiveau(lvPool,today,ctlAt,A.ctl);
  A.vdotRun=niv?niv.perf:null;A.vdot=niv?niv.vdot:null;A.vdotWindow=niv?niv.fenetre:null;A.vdotDecote=niv?niv.decote:0;A.vdotMesure=niv?niv.perf.vd:null;
  const top=(recent.length?recent:recent180).slice().sort((a,b)=>b.vd-a.vd);
  A.vdotTop3=top.slice(0,3);
  // sans effort maximal récent (course, sortie à fond), les sorties d'entraînement sous-estiment le niveau, et un débutant peut
  // n'avoir aucune performance valable : estimation par le cardio (core/vdotcardio.ts), seulement si la FC max est connue.
  A.vdotSrc=A.vdot?'perf':null;
  {const fort=A.vdotRun&&A.vdotWindow===90&&((A.vdotRun.hrAvg&&A.vdotRun.hrAvg>=0.86*A.hrMax)||/\bcourse\b(?! ?(à|a) pied)|race|semi|marathon|\b(5|10) ?km\b|parkrun|chrono|10k|5k/i.test(A.vdotRun.name||''));
   const vc=vdotCardio(runs,A.hrRest,A.hrMax,today);
   // FC max estimée (formule d'âge) : estimation cardio décotée de 3 % par prudence
   if(vc&&!fort){const v=A.hrMaxSrc==='estimée'?vc.vdot*0.97:vc.vdot;if(!A.vdot||v>A.vdot){A.vdot=Math.round(v*10)/10;A.vdotSrc='cardio';A.vdotCardioN=vc.n;A.vdotWindow=null;A.vdotDecote=0}}}
  if(!A.vdot){const all=lvPool.slice().sort((a,b)=>b.date-a.date);A.vdot=all[0]?.vd||null;A.vdotWindow=null;A.vdotSrc=A.vdot?'perf':null}
  // niveau déclaré au premier lancement (un temps sur une distance), tant qu'aucune sortie ne le mesure
  if(!A.vdot&&p.decl&&p.decl.d>0&&p.decl.t>0){A.vdot=Math.round(vdotOf(p.decl.d,p.decl.t)*10)/10;A.vdotSrc='declare'}
  if(!A.vdot){A.vdot=35;A.vdotSrc='defaut'}
  // niveau du plan (core/engine, où les références de l'onboarding et le test d'effort sont pris en compte) : Forme, Projections
  // et Allures partent alors du même chiffre ; le niveau mesuré sur les seules séances reste disponible (vdotSeances).
  A.vdotSeances={vdot:A.vdot,src:A.vdotSrc};
  if(p.niveau&&p.niveau.vdot>15&&p.niveau.vdot<90){A.vdot=Math.round(p.niveau.vdot*10)/10;A.vdotSrc='plan';A.vdotPlan=p.niveau.src||'';A.vdotPlanAt=p.niveau.at||null}
  // ---- vitesse critique
  const effs=[];for(const L of [1500,3000,5000])for(const r of since(120))if(r.best&&r.best[L]){const t=r.best[L];if(t>=120&&t<=1200&&vdotOf(L,t)<=A.vdot+2.5)effs.push({L,t,r})}
  const bestBy={};effs.forEach(e=>{if(!bestBy[e.L]||e.t<bestBy[e.L].t)bestBy[e.L]=e});
  const pts=Object.values(bestBy);A.csPts=pts;
  if(pts.length>=2&&new Set(pts.map(x=>Math.round(x.t/60))).size>=2){const mx=d3.mean(pts,x=>x.t),my=d3.mean(pts,x=>x.L);const sxx=d3.sum(pts,x=>(x.t-mx)**2),sxy=d3.sum(pts,x=>(x.t-mx)*(x.L-my));const cs=sxy/sxx,dp=my-cs*mx;
    if(cs>2&&cs<7&&dp>20&&dp<800){A.cs=cs;A.dprime=dp;A.csLow=cs<distIn(A.vdot,3600)/3600*0.99}}
  // ---- efficacité (vitesse / FC) sur sorties faciles
  const easyHi=A.zoneBpm[1];
  const efRuns=runs.filter(r=>r.ef&&r.hrAvg<easyHi&&r.hrAvg>A.hrRest+30&&(r.elev/r.km)<15);
  const efM=d3.rollups(efRuns,v=>({ef:d3.median(v,r=>r.ef),n:v.length}),r=>{const d=new Date(r.date);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)}).filter(x=>x[1].n>=3).sort((a,b)=>a[0]-b[0]);
  A.efMonthly=efM.map(([t,o],i,arr)=>({t,ef:d3.median(arr.slice(Math.max(0,i-2),i+1),x=>x[1].ef)}));
  const efNow=d3.median(since(56).filter(r=>efRuns.includes(r)),r=>r.ef);const efYr=d3.median(runs.filter(r=>efRuns.includes(r)&&r.date<today-300*DAY&&r.date>=today-420*DAY),r=>r.ef);
  A.efNow=efNow;A.efYr=efYr;
  // ---- mensuel
  const mk=t=>{const d=new Date(t);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)};
  const months=d3.rollups(runs,v=>{const z=zsum(v);return{km:d3.sum(v,r=>r.km),h:d3.sum(v,r=>r.mov)/3600,n:v.length,vd:d3.max(v,r=>r.vd),long:d3.max(v,r=>r.km),z}},r=>mk(r.date)).sort((a,b)=>a[0]-b[0]);
  A.months=months.map(([t,o])=>({t,...o}));
  // enveloppe VDOT (max glissant 3 mois)
  // un seul chiffre (demande de judo, 9 déc. 2026) : depuis la création du plan, la courbe ne dépasse pas le niveau du plan, et
  // finit sur le niveau affiché. Une séance plus rapide relève le plan (core/vdotperf.ts) ; une séance qui reste au-dessus a été
  // écartée par ses garde-fous (activité aberrante, +8 points).
  A.env=A.months.map((m,i,arr)=>({t:m.t,v:d3.max(arr.filter(x=>x.t<=m.t&&x.t>m.t-92*DAY),x=>x.vd)})).filter(x=>x.v);
  if(A.vdotSrc==='plan'&&A.vdotPlanAt){const mk0=(t=>{const d=new Date(t);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)})(A.vdotPlanAt);A.env.forEach(e=>{if(e.t>=mk0&&e.v>A.vdot)e.v=A.vdot});
    const L=A.env[A.env.length-1],mNow=(t=>{const d=new Date(t);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)})(today);if(L&&L.t===mNow)L.v=A.vdot;else A.env.push({t:mNow,v:A.vdot})}
  // tendance 18 mois
  const envR=A.env.filter(x=>x.t>today-548*DAY);
  if(envR.length>=6){const xs=envR.map(e=>(e.t-today)/(30.44*DAY)),ys=envR.map(e=>e.v);const mx=d3.mean(xs),my=d3.mean(ys);const b=d3.sum(xs.map((x,i)=>(x-mx)*(ys[i]-my)))/d3.sum(xs.map(x=>(x-mx)**2));A.slope=b;A.trendA=my-b*mx}else A.slope=0;
  // ---- années
  A.years=d3.rollups(runs,v=>({km:d3.sum(v,r=>r.km),h:d3.sum(v,r=>r.mov)/3600,n:v.length,vd:d3.max(v,r=>r.vd),long:d3.max(v,r=>r.km)}),r=>new Date(r.date).getUTCFullYear()).sort((a,b)=>a[0]-b[0]).map(([y,o])=>({y,...o}));
  // ---- records
  const maxVd=d3.max(runs,r=>r.vd)||85;const recs=[];const EV=[[5000,'5 km'],[10000,'10 km'],[21097.5,'Semi'],[42195,'Marathon']];
  for(const [L,lab] of EV){const byY={};runs.forEach(r=>{let t=r.best&&r.best[L];if(!t&&Math.abs(r.km*1000-L)/L<0.03)t=r.mov*(L/(r.km*1000));if(!t||r.outlier)return;if(vdotOf(L,t)>maxVd+2)return;if(t/(L/1000)>390)return;const y=new Date(r.date).getUTCFullYear();if(!byY[y]||t<byY[y].t)byY[y]={t,r}});
    Object.entries(byY).forEach(([y,o])=>recs.push({ev:lab,L,y:+y,t:o.t,date:o.r.date,name:o.r.name}))}
  // références saisies à l'onboarding (core/references.ts) : elles priment sur les meilleurs segments trouvés dans les séances
  const DECL=p.refs||[],annee=new Date(today).getUTCFullYear();
  A.records=fusionRecords(recs,DECL,annee,Object.fromEntries(EV));A.refsDecl=DECL.length;
  A.pb=Object.fromEntries(EV.map(([L,lab])=>{const xs=A.records.filter(x=>x.L===L);return[L,xs.length?xs.reduce((a,b)=>b.t<a.t?b:a):null]}));
  // ---- marathon : écart d’endurance spécifique
  const mars=lvPool.filter(r=>r.date>today-730*DAY&&r.km>=41.5&&r.km<=44);
  const defs=[];mars.forEach(m=>{m.marVd=vdotOf(42195,(m.movAdj||m.mov)*(42195/(m.km*1000)));const ctx=lvPool.filter(r=>r!==m&&Math.abs(r.date-m.date)<120*DAY&&r.km<30).map(r=>r.vd).sort((a,b)=>b-a);const ref=ctx.length>=2?(ctx[0]+ctx[1])/2:ctx[0];if(ref)defs.push({m,ref,def:Math.max(0,Math.min(5,ref-m.marVd))})});
  if(defs.length){const b=defs.reduce((a,c)=>c.def<a.def?c:a);A.marDef=b.def;A.marRef=b.m;A.marRefVd=b.ref}
  // ---- niveau de référence : forme actuelle + records des 24 derniers mois
  // record plausible (retour utilisateur du 9 déc. 2026 : 10 km en 53 min, projection à 24 min) : un segment de la montre
  // (GPS qui saute, vélo enregistré en course) ne fait pas un record s'il vaut un VDOT de 85 ou plus, ou plus de 8 points
  // au-dessus du niveau retenu (même seuil que engine.ts D.niveauConnu ; règle de terrain de Tempo)
  const plausible=(L,ta)=>recordPlausible(vdotOf(L,ta),A.vdot);
  const pbs={};for(const [L,lab] of STD){let best=null;
    lvPool.forEach(r=>{if(r.date<today-730*DAY)return;let t=null;if(Math.abs(r.km*1000-L)/L<0.03)t=r.mov*(L/(r.km*1000));if(L<=21097.5&&r.best&&r.best[L]&&!r.manual&&(!t||r.best[L]<t))t=r.best[L];if(!t)return;if(t/(L/1000)>390)return;const ta=t/(1+COND[r.cond||0].p);if(!r.manual&&!plausible(L,ta))return;if(!best||ta<best.ta)best={t,ta,cond:r.cond||0,date:r.date,name:r.name,manual:!!r.manual}});
    if(best){best.vd=vdotOf(L,best.ta);pbs[L]=best}}
  for(const d of DECL){if(!STD.some(x=>x[0]===d.L))continue;const dt=Date.UTC(d.y,6,1);if(dt<today-730*DAY)continue;const m=pbs[d.L];if(m&&new Date(m.date).getUTCFullYear()>d.y&&m.ta<d.t)continue;
    pbs[d.L]={t:d.t,ta:d.t,cond:0,date:dt,name:'Ta référence (onboarding)',manual:true,decl:true,vd:vdotOf(d.L,d.t)}}
  if(DECL.length){const c=DECL.filter(d=>annee-d.y<=2);const cap=c.length?Math.max(...c.map(d=>vdotOf(d.L,d.t)))*MARGE:Infinity;for(const L in pbs)if(!pbs[L].decl&&pbs[L].vd>cap)delete pbs[L]}
  const pbList=Object.entries(pbs).map(([L,b])=>({L:+L,...b}));
  const vPbAll=pbList.length?d3.max(pbList,b=>b.vd):null;
  const pbMar=pbs[42195];
  A.lv={pbs,vCur:null,vPb:vPbAll,pbBest:pbList.length?pbList.reduce((a,b)=>b.vd>a.vd?b:a):null,pbMar};
  // ---- composition corporelle
  const bmi=p.weight/((p.height/100)**2);A.bmi=bmi;
  // pas de poids « idéal » ni de fourchette de masse grasse : l'IMC et un éventuel taux de masse grasse saisi restent des repères, jamais des objectifs
  A.bf=p.bf||null;
  // ---- allures et zones
  const v=A.vdot;
  // allures de Daniels du niveau retenu : la même fonction que le plan (core/engine.ts pacesOf)
  {const Q=pacesOf(v);A.paces={E:Q.E.slice(),M:Q.M,T:Q.T,I:Q.I,R:Q.R}}
  // relation FC–vitesse personnelle (sorties plates ≥ 6 km, 6 derniers mois) pour les allures faciles
  const hrRuns=runs.filter(r=>r.date>today-182*DAY&&r.km>=6&&r.hrAvg&&(r.elev/r.km)<12&&r.mov<r.km*480);
  A.hrReg=null;
  if(hrRuns.length>=15){const xs=hrRuns.map(r=>r.hrAvg),ys=hrRuns.map(r=>r.km*1000/r.mov);const mx=d3.mean(xs),my=d3.mean(ys);const sxy=d3.sum(xs.map((x,i)=>(x-mx)*(ys[i]-my))),sxx=d3.sum(xs.map(x=>(x-mx)**2)),syy=d3.sum(ys.map(y=>(y-my)**2));const b=sxy/sxx,rr=sxy/Math.sqrt(sxx*syy);if(b>0&&rr>0.45)A.hrReg={a:my-b*mx,b,r:rr,n:hrRuns.length}}
  const vv=velAtVO2(v)/60;const pHR=h=>A.hrReg?1000/(A.hrReg.a+A.hrReg.b*h):null;
  // footings tirés du chrono (E de Daniels) ; la relation FC–allure de la personne reste un repère (A.hrReg)
  A.paceSrc='daniels';A.paceFc=A.hrReg?[pHR(A.zoneBpm[1]),pHR(A.zoneBpm[0])]:null;
  A.zonePace=zonesAllure(A.paces); // core/zonesallure.ts : même échelle que le plan
  // le temps de marathon n'est tenable qu'avec une base d'endurance : règle de terrain de Tempo, 35 km/sem et une sortie longue d'au moins 20 km
  A.marOk=(A.km12w||0)>=35&&(A.long8w||0)>=20;
  // temps réalistes : Daniels jusqu'au semi ; au-delà, corrigé par le volume habituel (Vickers 2016) ou par ton propre marathon (core/predire.ts)
  A.tR=(vd,D,amb)=>tempsRealiste(vd,+D,{kmSemaine:Math.max(A.km12w||0,A.km4w||0)*(amb?1.3:1),marDef:A.marDef??null});
  A.eq={5000:timeFor(v,5000),10000:timeFor(v,10000),21097.5:timeFor(v,21097.5),42195:A.tR(v,42195)};
  // ---- projections
  const sl=Math.max(-0.15,Math.min(penteMax(A.vdot),A.slope||0));
  A.slopeUsed=sl;
  // scénario ambitieux : au plus la progression que Daniels juge tenable (1 point de VDOT toutes les 4 à 6 semaines pour qui débute,
  // moins pour un coureur confirmé) ; sans tendance mesurable, réaliste = moitié de la pente plafond (règle de terrain de Tempo).
  const pm=penteMax(A.vdot);
  const sc=sl>0.02?{Prudent:sl*0.3,Réaliste:sl*0.6,Ambitieux:Math.max(sl*1.25,2*pm)}:{Prudent:-0.03,Réaliste:0.4*pm,Ambitieux:2*pm};
  A.scen=sc;
  A.lv.vCur=v;A.lv.gap=A.lv.vPb!=null?Math.max(0,A.lv.vPb-v):0;
  A.proj=Object.keys(sc).map(name=>({name,rate:sc[name],h:[0,3,6,12].map(m=>{const V=lvAt(A,m)[name];return{m,v:V,t5:timeFor(V,5000),t10:timeFor(V,10000),semi:timeFor(V,21097.5),mar:A.tR(V,42195,name==='Ambitieux')}})}));
  A.lab=labo(A);
  return A;
}
/* Niveau visé à m mois : la forme actuelle progresse (tendance personnelle) ; un record récent (24 mois)
   est considéré comme récupérable avec ~16 semaines de préparation (règle de terrain, signalée dans la méthode). */
export function lvAt(A,m){const sc=A.scen,vc=A.vdot,vp=Math.max(A.lv&&A.lv.vPb||vc,vc);const f=Math.min(1,(m*4.35)/16);
  const pru=vc+sc.Prudent*m+(vp-vc)*f*0.5;
  const real=Math.max(vc+sc['Réaliste']*m,vc+(vp-vc)*f*0.75); // un niveau déjà atteint ne revient pas toujours en entier : 75 % de l'écart en 16 semaines
  const amb=vp>vc+0.3?Math.max(vc+sc.Ambitieux*m,vc+(vp-vc)*Math.min(1,f*1.25)+0.6*f+Math.max(0,sc.Ambitieux)*Math.max(0,m-4)):vc+Math.max(sc.Ambitieux,0.08)*m;
  const P=Math.min(pru,real);return{Prudent:P,'Réaliste':Math.max(real,P),Ambitieux:Math.max(amb,Math.max(real,P)+0.25*Math.min(1,m/3))}}
