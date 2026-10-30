// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { $, DAY, LANG, MONL, css, dFmt, esc, fP, fT, mFmt, nf0, nf1, nf2, nm, pc, timeFor } from '../core/util';
import { MMS_T } from '../core/fit';
import { barChart, calendar, donut, histChart, timeChart } from './charts';
import { sgnf } from './render';
import { drawPredHist } from './extras';
import { SCEN, xyChart } from './tabs';
import { DIST_LBL, PH, PHILO } from './objectifs';
import { timeline } from './plan';

export const CLAIR={
 forme:A=>{const t=A.tsb;const volR=A.km4w/(A.wkAvgBest8||1);return[
  `Ton niveau du moment équivaut, par le calcul, à <b>${fT(A.eq[10000])}</b> au 10 km, <b>${fT(A.eq[21097.5])}</b> au semi et <b>${fT(A.eq[42195])}</b> au marathon : ce ne sont pas des chronos.`,
  t>=5?'Tu es frais : c’est le bon moment pour courir vite.':t>=-10?'Ta fatigue et ta forme sont en équilibre.':'Tu es en pleine charge : la fatigue est normale, la forme viendra avec la récupération.',
  `Tu cours <b>${nf0.format(A.km4w)} km par semaine</b>, ${volR>=0.85?'proche de':'en dessous de'} ton meilleur niveau de volume.`,
  `Footing vraiment facile : cœur sous <b>${A.zoneBpm[1]} bpm</b>, soit environ <b>${fP(A.paces.E[0])} à ${fP(A.paces.E[1])}/km</b>.`]},
 evolution:A=>{const v0=A.env[0]&&A.env[0].v;const sm=(A.records||[]).filter(r=>r.L===21097.5).sort((a,b)=>a.y-b.y);const s0=sm[0],s1=sm[sm.length-1];return[
  // d'abord ce qui est mesuré dans tes sorties ; les temps déduits de ton indice de niveau sont nommés comme tels
  sm.length>1?`Ton meilleur semi mesuré est passé de <b>${fT(s0.t)}</b> (${s0.y}) à <b>${fT(s1.t)}</b> (${s1.y}).`:sm.length?`Ton meilleur semi mesuré : <b>${fT(s0.t)}</b> (${s0.y}).`:'Aucun semi n’apparaît dans tes données : les temps de semi affichés ailleurs sont calculés à partir de tes meilleures sorties, pas mesurés.',
  v0?`Ton indice de niveau (VDOT) est passé de <b>${nf1.format(v0)}</b> à <b>${nf1.format(A.vdot)}</b> : il est calculé à partir de tes meilleures sorties, ce n’est pas un chrono.`:null,
  `Tu as couru <b>${nf0.format(d3.sum(A.years,y=>y.km))} km</b> au total, dont ${nf0.format(A.km12m)} km ces 12 derniers mois.`,
  A.slope>0.02?`Si la tendance des 18 derniers mois se poursuit, l’équivalent calculé au semi baisserait d’environ <b>${fT(timeFor(A.vdot,21097.5)-timeFor(A.vdot+A.slope*12,21097.5))}</b> par an : une projection, pas une promesse.`:'Ton niveau est stable depuis un an et demi : les leviers de l’onglet 3 servent à relancer la progression.',
  `Poids de course proposé : <b>${nf1.format(A.wIdeal[0])} à ${nf1.format(A.wIdeal[1])} kg</b>${A.bfSrc==='estimée'?' (estimation à confirmer avec une vraie mesure de masse grasse)':''}.`]},
 progresser:A=>(A._levers||[]).slice(0,3).map((l,i)=>`<b>${i+1}. ${l.t}.</b> ${l.a[0]}`),
 projections:A=>{const p=A.proj.find(x=>x.name===SCEN).h[3];return[`Dans 12 mois (scénario ${SCEN.toLowerCase()}) : <b>${fT(p.t10)}</b> au 10 km, <b>${fT(p.semi)}</b> au semi, <b>${fT(p.mar)}</b> au marathon.`,'Prudent : tu ne changes rien. Réaliste : tu appliques les priorités de l’onglet 3. Ambitieux : tu appliques tout, sans pépin.','Ces temps supposent un parcours plat, peu de vent et une température fraîche.']},
 stats:A=>{const y=A.runs.filter(r=>r.date>A.today-365*DAY);const bw=d3.max(A.weeks.filter(w=>w.t>A.today-365*DAY),w=>w.km)||0;return[`Sur 12 mois : <b>${nf0.format(d3.sum(y,r=>r.km))} km</b> en ${y.length} sorties, soit ${nf0.format(d3.sum(y,r=>r.mov)/3600)} heures de course.`,`Ta plus grosse semaine : <b>${nf0.format(bw)} km</b>.`,A.z12w?`Ces 12 dernières semaines : ${pc(A.z12w[0]+A.z12w[1])} de ton temps en facile, ${pc(A.z12w[2])} en modéré, ${pc(A.z12w[3]+A.z12w[4])} en dur.`:null]},
 labo:A=>{const L=A.lab;return[`Ta prochaine sortie ne devrait pas dépasser <b>${nf1.format(L.nextMax)} km</b> : c’est la règle anti-blessure la mieux démontrée à ce jour.`,L.decNow!=null?(L.decNow<=0.05?'Tu tiens très bien la fin de tes sorties longues : ton endurance est solide.':'Tu faiblis en fin de sortie longue : l’endurance est ton chantier.'):null,L.tsbBest?`Tu cours le mieux quand tu arrives reposé (fraîcheur autour de <b>${(L.tsbBest[1]>=0?'+':'')+nf0.format(L.tsbBest[1])}</b>) : soigne ton affûtage.`:null,L.heat!=null&&L.heat<-0.03?`La chaleur te coûte environ ${nf1.format(Math.abs(L.heat*100))} % : vise plus prudent pour une course d’été.`:null]},
 objectifs:A=>{const P=A.plan;if(!P)return['Ajoute ta prochaine course ci-dessous : la date, la distance et, si tu veux, le temps visé.'];const g=P.mains[0];const wk=Math.ceil((g.t-A.today)/(7*DAY));return[`Objectif principal : <b>${DIST_LBL[g.dist]}</b> le ${dFmt(g.t)}, dans <b>${wk} semaines</b>.`,g.target?`Temps visé ${fT(g.target)} : ${g.status==='hors de portée'?`trop ambitieux d’ici là. Vise plutôt entre <b>${fT(g.tAmb)}</b> et <b>${fT(g.tReal)}</b>.`:g.status==='ambitieux'?'ambitieux, mais possible si tout se passe bien.':'atteignable.'}`:`Temps conseillé : <b>${fT(g.tReal)}</b>, dans une fourchette de ${fT(g.tAmb)} à ${fT(g.tPru)}.`,'La ligne du temps montre les étapes : développement, spécifique, affûtage, course, récupération.']},
 plan:A=>{const P=A.plan;if(!P)return null;const w=P.W[0];const q=w.days.filter(d=>['Q','L','R'].includes(d.k));return[`Cette semaine : <b>${nf0.format(w.total)} km</b> en ${w.days.filter(d=>d.km>0).length} sorties.`,q.length?`Les séances clés : ${q.map(d=>`<span class="lc">${d.title}</span>`).join(', ')}.`:null,`Tout le reste se court <b>facile</b>, cœur sous ${A.zoneBpm[1]} bpm. C’est ce qui permet d’encaisser les séances clés.`,PHILO==='volume'?'Philosophie « kilomètres d’abord » : beaucoup de facile, une sortie moyenne-longue en semaine, une seule séance dure.':'Philosophie équilibrée : deux séances de qualité par semaine, le reste en facile.']},
 sources:()=>['Chaque [numéro rouge] dans le carnet renvoie à une étude ou un ouvrage de cette liste.','Le lexique explique chaque terme technique en une phrase.']
};
// la page Détails reprend le « en clair » de l'ancienne page Forme
CLAIR.details=CLAIR.forme;
export const CHARTS={
  objectifs(A){const el=$('#chTimeline');if(el)timeline(el,A)},
  plan(A){const P=A.plan;if(!P)return;
    barChart($('#chPlanVol'),{rows:P.W.map(w=>({t:w.t,km:w.total,ph:w.phase,dl:w.deload})),k:'km',yfmt:v=>`${nf0.format(v)} km`,h:230,color:r=>css(PH[r.ph].c),xtick:t=>dFmt(t).replace(/ \d{4}$/,'')});
    barChart($('#chPlanLong'),{rows:P.W.map(w=>({t:w.t,km:d3.max(w.days.filter(d=>d.k==='L'||d.k==='R'),d=>d.km)||0,ph:w.phase})),k:'km',yfmt:v=>`${nf0.format(v)} km`,h:230,color:r=>r.ph==='course'?css('--tartan'):css('--z2'),xtick:t=>dFmt(t).replace(/ \d{4}$/,'')});
    const el=$('#chPlanForm');if(el&&A.ff)timeChart(el,{rows:A.ff.rows,series:[{k:'ctl',n:'Forme de fond',c:css('--cobalt'),w:2.5},{k:'tsb',n:'Fraîcheur',c:css('--tartan'),w:2}],yfmt:v=>nf0.format(v),tfmt:dFmt,ref:0,h:240})},
  forme(){},progresser(){},sources(){},
  labo(A){
    const LB=A.lab;const today=A.today;
    const sp=A.runs.filter(r=>r.date>today-365*DAY&&r.spike!=null).map(r=>({x:r.date,y:Math.min(r.spike,1.5),raw:r.spike,km:r.km,c:r.spike>0.3?css('--bad'):r.spike>0.1?css('--amber'):css('--line-2')}));
    xyChart($('#chSpike'),{series:[{pts:sp,c:css('--ink-2'),line:false,dots:true,r:3}],xfmt:t=>mFmt(t),yfmt:v=>`${v>=0?'+':''}${nf0.format(v*100)} %`,refsY:[{v:0.1,label:'+10 %'},{v:0.3,label:'+30 %'}],tip:p=>`<div class="t">${esc(dFmt(p.x))}</div><div>${nf1.format(p.km)} km · ${p.raw>=0?'+':''}${nf0.format(p.raw*100)} %</div>`,h:240});
    xyChart($('#chDec'),{series:[{pts:LB.dec.map(x=>({x:x.t,y:Math.max(-0.2,Math.min(0.4,x.dec)),hollow:!x.steady,km:x.km,name:x.name,c:x.dec>0.05?css('--amber'):css('--grass')})),c:css('--grass'),line:false,dots:true,r:4.5}],xfmt:t=>mFmt(t),yfmt:v=>`${nf0.format(v*100)} %`,refsY:[{v:0.05,label:'5 %'},{v:0}],tip:p=>`<div class="t">${esc(dFmt(p.x))}</div><div>${nm(p.name)}</div><div>${nf1.format(p.km)} km · ${nf1.format(p.y*100)} %${p.hollow?' · allure variable':''}</div>`,h:250});
    const ser=(o,c,w,dash)=>({pts:MMS_T.filter(T=>o[T]).map(T=>({x:T,y:1000/o[T]})),c,w,dash,dots:true,r:3});
    xyChart($('#chMms'),{series:[ser(LB.mmsAll,css('--line-2'),1.5,'4 4'),ser(LB.mmsPrev,css('--ink-2'),1.5),ser(LB.mmsNow,css('--tartan'),2.5)],xlog:true,xfmt:T=>T<3600?`${T/60}′`:`${String(T/3600).replace('.',',')} h`,yfmt:v=>fP(v),invertY:true,tip:(p,s)=>`<div class="t">${p.x<3600?p.x/60+' min':String(p.x/3600).replace('.',',')+' h'}</div><div>${fP(p.y)}/km</div>`,h:270});
    xyChart($('#chRace'),{series:[{pts:LB.races.map(x=>({x:x.tsb,y:x.res,t:x.t,km:x.r.km,c:x.res>=-0.2?css('--tartan'):css('--ink-2')})),c:css('--tartan'),line:false,dots:true,r:5}],xfmt:v=>`${v>=0?'+':''}${nf0.format(v)}`,yfmt:v=>sgnf(v),refsY:[{v:0}],tip:p=>`<div class="t">${esc(dFmt(p.t))}</div><div>${nf1.format(p.km)} km · fraîcheur ${p.x>=0?'+':''}${nf0.format(p.x)}</div>`,h:260});
    if(LB.efMonth.filter(x=>x.ef).length>=3)barChart($('#chHeat'),{rows:LB.efMonth.filter(x=>x.ef).map(x=>({t:Date.UTC(2001,x.m,1),ef:x.ef})),k:'ef',yfmt:v=>nf2.format(v),tfmt:t=>MONL[LANG][new Date(t).getUTCMonth()],_x:t=>new Date(t).toLocaleDateString('fr-BE',{month:'long',timeZone:'UTC'}),color:r=>{const m=new Date(r.t).getUTCMonth();return[5,6,7].includes(m)?css('--tartan'):[11,0,1].includes(m)?css('--cobalt'):css('--line-2')},ymax:d3.max(LB.efMonth,x=>x.ef)*1.03,ymin:d3.min(LB.efMonth.filter(x=>x.ef),x=>x.ef)*0.9,xtick:t=>new Date(t).toLocaleDateString('fr-BE',{month:'short',timeZone:'UTC'}),h:230});
    if(LB.hrr.length>1)timeChart($('#chHrr'),{rows:LB.hrr,series:[{k:'hrr',n:'FC perdue',c:css('--cobalt'),w:2.2,dots:true}],yfmt:v=>`${nf0.format(v)} bpm`,h:230});else $('#chHrr').innerHTML='<p class="small muted">Pas assez de fractionnés détectés.</p>';
    const mk=(arr,key,c,w)=>({pts:arr.filter(x=>x[key]).map(x=>({x:1000/x.v,y:x[key]})),c,w,dots:true,r:2.5});
    xyChart($('#chCad'),{series:[mk(LB.mechPrev,'c',css('--ink-2'),1.5),mk(LB.mech,'c',css('--tartan'),2.5)],xfmt:fP,yfmt:v=>nf0.format(v),h:240,tip:p=>`${fP(p.x)}/km · ${nf0.format(p.y)} pas/min`});
    xyChart($('#chStep'),{series:[mk(LB.mechPrev,'sl',css('--ink-2'),1.5),mk(LB.mech,'sl',css('--cobalt'),2.5)],xfmt:fP,yfmt:v=>`${nf1.format(v)} m`,h:240,tip:p=>`${fP(p.x)}/km · ${nf1.format(p.y*100)} cm`});
  },
  evolution(A){
    const rows=A.months.filter(m=>m.vd).map(m=>({t:m.t,pt:m.vd,env:(A.env.find(e=>e.t===m.t)||{}).v}));
    const last=A.today;const tr=[];if(A.trendA!=null){for(let m=-18;m<=12;m+=1){const t=last+m*30.44*DAY;tr.push({t,trend:A.trendA+A.slope*m})}}
    const all=rows.concat(tr).sort((a,b)=>a.t-b.t);
    timeChart($('#chEnv'),{rows:all,series:[{k:'env',n:'Enveloppe',c:css('--tartan'),w:2.5,area:true},{k:'pt',n:'Mois',c:css('--line-2'),w:0,dots:true},{k:'trend',n:'Tendance',c:css('--ink-2'),w:1.5,dash:'5 4'}],yfmt:v=>nf1.format(v),h:300});
  },
  projections(A){
    drawPredHist(A);
    const cols=[css('--ink-2'),css('--tartan'),css('--cobalt')];
    const mk=key=>{const rows=[0,3,6,12].map((m,i)=>{const o={t:A.today+m*30.44*DAY};A.proj.forEach(p=>o[p.name]=p.h[i][key]);return o});return rows};
    const pb=A.pb[21097.5];
    timeChart($('#chProjSemi'),{rows:mk('semi'),series:A.proj.map((p,i)=>({k:p.name,n:p.name,c:cols[i],w:p.name===SCEN?3:1.5,dots:true})),yfmt:fT,tfmt:dFmt,invert:true,ref:pb?pb.t:null,refLabel:pb?`record ${fT(pb.t)}`:null,h:240});
    const pm=A.pb[42195];
    timeChart($('#chProjMar'),{rows:mk('mar'),series:A.proj.map((p,i)=>({k:p.name,n:p.name,c:cols[i],w:p.name===SCEN?3:1.5,dots:true})),yfmt:fT,tfmt:dFmt,invert:true,ref:pm?pm.t:null,refLabel:pm?`record ${fT(pm.t)}`:null,h:240});
  },
  stats(A){
    const pm=A.pmc.filter(x=>x.t>A.today-730*DAY).filter((x,i,a)=>i%3===0||i===a.length-1);
    timeChart($('#chPmc'),{rows:pm,series:[{k:'ctl',n:'Forme de fond',c:css('--cobalt'),w:2.5,area:true},{k:'atl',n:'Fatigue',c:css('--tartan'),w:1.2},{k:'tsb',n:'Fraîcheur',c:css('--grass'),w:1.5}],yfmt:v=>nf0.format(v),tfmt:dFmt,h:300,ref:0,bands:[{from:5,to:15,c:css('--grass')}]});
    if(A.z12w)donut($('#chDonut'),A.z12w);
    const wk=A.weeks.filter(w=>w.t>A.today-730*DAY);const avg=A.km12m/52.14;
    barChart($('#chWeeks'),{rows:wk,k:'km',yfmt:v=>`${nf0.format(v)} km`,tfmt:t=>'Semaine du '+dFmt(t),color:r=>r.km>=avg?css('--tartan'):css('--line-2'),ref:avg,refLabel:`${nf0.format(avg)} km`,h:240});
    const zr=A.months.filter(m=>m.z&&m.t>A.today-730*DAY).map(m=>({t:m.t,z1:m.z[0],z2:m.z[1],z3:m.z[2],z4:m.z[3],z5:m.z[4]}));
    if(zr.length)barChart($('#chZones'),{rows:zr,stack:['z1','z2','z3','z4','z5'],labels:['Z1','Z2','Z3','Z4','Z5'],colors:['--z1','--z2','--z3','--z4','--z5'].map(css),yfmt:pc,ref:0.8,refLabel:'80 %',h:240});
    barChart($('#chMonths'),{rows:A.months.filter(m=>m.t>A.today-1100*DAY),k:'km',yfmt:v=>`${nf0.format(v)} km`,color:css('--cobalt'),h:230});
    if(A.efMonthly.length>1)timeChart($('#chEf'),{rows:A.efMonthly,series:[{k:'ef',n:'Efficacité',c:css('--grass'),w:2.2}],yfmt:v=>nf1.format(v),h:230});
    calendar($('#chCal'),A);histChart($('#chHist'),A);
  }
};
