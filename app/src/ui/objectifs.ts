// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { cite } from '../core/sources';
import { $, DAY, dFmt, distIn, esc, fP, fT, nf1, nm, store, timeFor, vdotOf, velAtVO2 } from '../core/util';
import { num } from '../core/csv';
import { DATA, profile } from './setup';
import { STD, analyse, lvAt } from '../core/analyse';
import { chip, insertClair, render, selectTab } from './render';
import { doneSet, heroLine, renderPlan } from './plan';
import { hrvAnalysis } from './watch';
import { adaptPlan, readinessFrom } from '../core/adapt';
import { adaptMulti } from '../core/adaptMulti';
import { appliquerReprise } from '../core/reprise';
import { appliquerLieu } from '../core/altitude';
import { etat as repriseEtat, lieu as lieuActuel } from './lieu';
import { effetsAvecCycle } from './cycle.svelte';
import { parseHMS, fmtHMS, lireCible } from '../core/temps';
import { partLongue, plafondVolume, plafondAvecCible, volumeCible, niveauVise, sortiesPour, profilQualite, echauffement, kmFootingMin } from '../core/planrules';
import { sansPiste } from '../core/piste';
import { vo2 as pisteVo2, pyramide as pistePyr, vitesse as pisteVit, seuil as pisteSeuil, allure5 as pisteA5, allure10 as pisteA10, allure800 as pisteA800, allure1500 as pisteA1500, allure3000 as pisteA3000, sprint as pisteSprint } from '../core/piste';
import { applyAnamnesis } from '../core/anamnese';
import { bilanEffects } from './bilan';
import { CHARTS } from './explain';
import { EVENTS, isMulti } from '../core/multisport.ts';
import { distanceLibre, libelleDistance, paramsProches } from '../core/distances';
import { planNolio } from '../core/nolioplan';
import { FORMATS as TRAILS, adapterSemaine, distanceEffort, libelleTrail, longueMax, trailValide } from '../core/trail';
import { buildMultiPlan, msEstimate, msPrefs, MS_KEY, applyMix, mainSport } from './multiplan';

/* =====================================================================
   OBJECTIFS & PLAN
   ===================================================================== */
const DIST_LBL0={800:'800 m',1500:'1500 m',3000:'3000 m',5000:'5 km',10000:'10 km',21097.5:'Semi-marathon',42195:'Marathon'};
// affûtage (semaines, course incluse), bloc spécifique, semaines de récupération, facteur de volume au pic
// demi-fond sur piste : bloc spécifique de 6 semaines, volume au pic proche du volume actuel (l'intensité prime)
// pic de volume : il part de la capacité du coureur (volume actuel, meilleure moyenne de 8 semaines sur 2 ans), pas de la distance ;
// 5 km et 10 km aussi : le volume en endurance porte la performance jusqu'au 5 000 m chez les meilleurs (Haugen 2022, Casado 2022)
const RP0={800:{taper:1,spec:6,rec:1,peak:1.0},1500:{taper:1,spec:6,rec:1,peak:1.05},3000:{taper:1,spec:6,rec:1,peak:1.05},5000:{taper:1,spec:5,rec:1,peak:1.2},10000:{taper:2,spec:6,rec:1,peak:1.2},21097.5:{taper:2,spec:6,rec:1,peak:1.2},42195:{taper:3,spec:8,rec:2,peak:1.3}};
// affûtage (Bosquet 2007, méta-analyse : 8 à 14 jours, volume réduit de 41 à 60 %, intensité et fréquence gardées ;
// marathon : 3 semaines dégressives, Pfitzinger 2019) : semaine −2 à 80 %, semaine −1 à 60 %, semaine de course à 45 %
// distance libre (15 km, 20 km…) : libellé « 15 km » et paramètres de la distance connue la plus proche (core/distances.ts)
export const DIST_LBL=new Proxy(DIST_LBL0,{get:(t,k)=>k in t?t[k]:(typeof k==='string'&&+k>0?libelleDistance(+k):undefined)});
export const RP=new Proxy(RP0,{get:(t,k)=>k in t?t[k]:(typeof k==='string'&&+k>0?paramsProches(+k,t):undefined)});
// triathlon, vélo, natation : mêmes phases, temps de préparation propres à chaque épreuve (core/multisport.ts)
for(const [k,e] of Object.entries(EVENTS)){DIST_LBL[k]=e.lbl;RP[k]={taper:e.taper,spec:e.spec,rec:e.rec,peak:1}}
/** Libellé d'un objectif : « Trail 42 km · 2000 m D+ » pour un trail, sinon celui de la distance. */
export const lblGoal=g=>g&&g.trail?libelleTrail(g.trail):DIST_LBL[g&&g.dist];
export let GOALS=(store.get('coach-goals')||[]).filter(g=>g&&g.date&&RP[g.dist]);
export let RUNS_PREF=store.get('coach-runs')||'auto';
/** Accès à une piste d'athlétisme (Plan › interrupteur) ; sinon, les séances de piste passent sur route. */
export const accesPiste=()=>store.get('coach-piste')!==false;
export let PHILO=store.get('coach-philo')||'equilibre';
// Temps saisi au clavier du téléphone : « 1:12:00 », « 1.12.00 », « 1,12,00 », « 1 12 00 », « 1h12 » ou les chiffres seuls (« 11200 », « 3830 »).
// Le pavé numérique d'Android n'a pas de deux-points : tous ces séparateurs valent « : ».
export { parseHMS, fmtHMS } from '../core/temps';
export const wkStartU=t=>{const d=new Date(t);const dow=(d.getUTCDay()+6)%7;return Math.floor(t/DAY)*DAY-dow*DAY};
export const DOW=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
export const PH={
  'développement':{c:'--z2',d:'Développement : volume en endurance, seuil court, vitesse en côte.'},
  'spécifique':{c:'--z4',d:'Spécifique : séances à l’allure et aux filières de la course visée.'},
  'affûtage':{c:'--z3',d:'Affûtage : volume réduit, intensité gardée.'},
  'course':{c:'--tartan',d:'Semaine de course.'},
  'récup':{c:'--z1',d:'Récupération : footings uniquement.'},
  'entretien':{c:'--line-2',d:'Entretien.'},
  'nolio':{c:'--z2',d:'Plan Nolio.'}
};
export function goalEval(A,g){
  const t=Date.parse(g.date+'T00:00:00Z');const months=Math.max(0,(t-A.today)/(30.44*DAY));
  if(isMulti(g.dist)){const e=msEstimate(A,g.dist).total;const target=parseHMS(g.target);const status=target?(target>=e*1.05?'sûr':target>=e?'réaliste':target>=e*0.95?'ambitieux':'hors de portée'):null;
    return{t,months,tPru:e*1.05,tReal:e,tAmb:e*0.95,target,status,pb:null,goalT:target&&target>=e*0.95?target:e,multi:true}}const sc=A.scen;
  const L=lvAt(A,months);
  // au-delà du semi : temps corrigés par le volume (Vickers 2016) ; l'ambitieux suppose le volume du plan suivi (+30 %)
  const tPru=A.tR(L.Prudent,g.dist),tReal=A.tR(L['Réaliste'],g.dist),tAmb=A.tR(L.Ambitieux,g.dist,true);
  const pb=A.lv&&A.lv.pbs[g.dist];
  const target=lireCible(g.target,+g.dist);let status=null;
  if(target)status=target>=tPru?'sûr':target>=tReal?'réaliste':target>=tAmb?'ambitieux':'hors de portée';
  return{t,months,tPru,tReal,tAmb,target,status,pb,goalT:target&&target>=tAmb?target:tReal};
}
/** Mode du plan choisi par le coureur : statique (par défaut) ou dynamique. */
export const planMode=()=>store.get('coach-plan-mode')==='dynamic'?'dynamic':'static';
/** Plan affiché : le plan statique, ajusté par le moteur dynamique si ce mode est choisi (core/adapt.ts). */
/** Nolio connecté avec des séances prévues : son calendrier est le plan, à l'identique (core/nolioplan.ts). */
export function planNolioActif(A){const c=store.get('coach-nolio-plan');if(!c||!Array.isArray(c.rows))return null;
  const pc=A.paces?{E:A.paces.E,M:A.paces.M,T:A.paces.T,I:A.paces.I,R:A.paces.R}:{E:[330,360],M:300,T:280,I:255,R:240};
  const P=planNolio(c.rows,{today:A.today,easyPace:(pc.E[0]+pc.E[1])/2});if(!P)return null;P.W.forEach(w=>{w.pc=pc});return{...P,mains:[],at:c.at}}
export function buildPlan(A){{const N=planNolioActif(A);if(N)return N}let P=buildStaticPlan(A);if(!P)return P;
  // sports mélangés (vélo, natation, course) choisis à la création de l'objectif
  try{P=applyMix(A,P)}catch(e){console.error(e)}
  // bilan de l'athlète (jours disponibles, blessures, santé…) : appliqué dans les deux modes
  const E=effetsAvecCycle(A.today);try{const r=applyAnamnesis(P,E,A.today);P={...r.plan,bilanLog:r.log,flags:E.flags}}catch(e){console.error(e)}
  // ce que le bilan retire au volume (temps maximum par jour, jours disponibles, progression limitée)
  try{if(P.volume){const pic=Math.round(d3.max(P.W,w=>w.days.reduce((a,d)=>a+(d&&d.km||0)+(d&&d.dbl||0),0))||0);P.volume={...P.volume,picFinal:pic,maxWeek:E.maxWeek,maxWeekend:E.maxWeekend,jours:E.days?E.days.length:null,ramp:E.ramp,rampWhy:E.rampWhy}}}catch(e){console.error(e)}
  // prévisions météo des 7 prochains jours : allures des séances dures ajustées (chaleur, vent)
  // reprise (pause de 14 jours ou plus, douleur signalée) puis lieu (altitude, décalage horaire) : appliqués dans les deux modes
  try{const e=repriseEtat(A);const r=appliquerReprise(P,e,A.today);P={...r.plan,reprise:e,repriseLog:r.log}}catch(e){console.error(e)}
  try{const L=lieuActuel();const r=appliquerLieu(P,L,A.today);P={...r.plan,lieu:L,lieuLog:r.log}}catch(e){console.error(e)}
  if(planMode()!=='dynamic')return P;
  // plan multisport : en minutes, sur toutes les activités de la montre
  if(P.multi){try{const acts=[...A.runs.map(x=>({date:x.date,sport:'run',min:x.mov/60})),...(A.other||[]).map(o=>({date:o.date,sport:o.sport,min:o.mov/60}))];
    const r=adaptMulti(P,{today:A.today,acts,readiness:readinessFrom(A.pmc,hrvAnalysis(A)),done:doneSet(),cautious:E.cautious});return{...r.plan,dynamic:true,log:r.log}}catch(e){console.error(e);return P}}
  try{const r=adaptPlan(P,{today:A.today,runs:A.runs.map(x=>({date:x.date,km:x.km,mov:x.mov,hrAvg:x.hrAvg,mms:x.mms||null,rpe:x.rpe||null})),readiness:readinessFrom(A.pmc,hrvAnalysis(A)),done:doneSet(),cautious:E.cautious});
    return{...r.plan,dynamic:true,log:r.log}}catch(e){console.error(e);return P}}
export function buildStaticPlan(A){
  const G=GOALS.map(g=>({...g,...goalEval(A,g)})).filter(g=>g.t>A.today&&g.t<A.today+400*DAY).sort((a,b)=>a.t-b.t);
  if(!G.length)return null;
  const w0=wkStartU(A.today);const wi=t=>Math.floor((wkStartU(t)-w0)/(7*DAY));
  const last=G[G.length-1];const nW=Math.min(58,wi(last.t)+1+RP[last.dist].rec);
  const W=[];for(let i=0;i<nW;i++)W.push({i,t:w0+i*7*DAY,phase:null,races:[],goal:null});
  G.forEach(g=>{const w=W[wi(g.t)];if(w)w.races.push(g)});
  const As=G.filter(g=>g.prio==='A');
  // une épreuve multisport en objectif principal : plan multisport (triathlon, vélo, natation)
  const msMain=(As.length?As:G).find(g=>isMulti(g.dist));if(msMain)return buildMultiPlan(A,G,msMain);
  const Gr=G.filter(g=>!isMulti(g.dist));if(!Gr.length)return null;
  const mains=As.filter(g=>!isMulti(g.dist)).length?As.filter(g=>!isMulti(g.dist)):[Gr.reduce((a,b)=>b.dist>a.dist||(b.dist===a.dist&&b.t<a.t)?b:a)];
  mains.slice().sort((a,b)=>b.t-a.t).forEach(g=>{const p=RP[g.dist];const i=wi(g.t);
    W[i].phase='course';W[i].goal=g;
    for(let k=0;k<p.rec;k++){const w=W[i+1+k];if(w&&!w.phase){w.phase='récup';w.after=g;w.recK=k}}
    for(let k=1;k<p.taper;k++){const w=W[i-k];if(w&&!w.phase){w.phase='affûtage';w.goal=g;w.taperK=k}}
    for(let k=p.taper;k<p.taper+p.spec;k++){const w=W[i-k];if(w&&!w.phase){w.phase='spécifique';w.goal=g;w.specK=p.taper+p.spec-1-k;w.specN=p.spec}}});
  W.forEach(w=>{if(!w.goal)w.goal=mains.find(g=>g.t>=w.t)||mains[mains.length-1];if(!w.phase)w.phase=w.t<w.goal.t?'développement':'entretien';
    w.races.forEach(r=>{if(!mains.includes(r))w.minor=r})});
  let run=0;W.forEach(w=>{if(['développement','spécifique','entretien'].includes(w.phase)&&!w.minor){run++;if(run%4===0)w.deload=true}else run=0});
  // volume
  const n12=d3.median(A.weeks.slice(-12),w=>w.n)||3;
  // volume visé : niveau du coureur ou, s'il est plus haut, niveau qu'exige le temps visé (core/planrules.ts)
  const vdotBut=g=>{const D=+g.dist;if(g.trail||!Number.isFinite(D)||!g.goalT)return null;const v=vdotOf(D,g.goalT);return v>20&&v<90?v:null};
  const cibleMain=d3.max(mains,g=>volumeCible({dist:+g.dist,vdot:niveauVise(A.vdot,vdotBut(g))}))||0;
  // sorties : celles de l'historique, augmentées si le volume visé l'exige (environ 15 km par sortie)
  // jamais plus de sorties que de jours disponibles déclarés dans le bilan
  // (moins les séances de vélo ou de natation ajoutées chaque semaine en sports mélangés)
  const joursDispo=(()=>{let j=7;try{const E=bilanEffects();if(E.days&&E.days.length)j=E.days.length}catch(e){}const mx=(store.get('coach-ms')||{}).mix||{};return j-Math.min(2,Math.round(mx.bike||0))-Math.min(2,Math.round(mx.swim||0))})();
  const nRuns=Math.min(7,(RUNS_PREF==='auto'?Math.min(Math.max(joursDispo,3),Math.max(3,Math.min(7,Math.round(n12)),sortiesPour(cibleMain*(PHILO==='volume'?1.1:1)))):+RUNS_PREF)+(PHILO==='volume'&&RUNS_PREF==='auto'?1:0));const VOL=PHILO==='volume';
  const cap0=Math.max(12,A.km4w||0,(A.km12w||0)*0.9);const best=Math.max(cap0,A.wkAvgBest8||cap0);
  let vol=cap0;
  const semTravail=W.filter(x=>['développement','spécifique','entretien'].includes(x.phase)&&!x.deload).length;
  // un coureur à faible volume a plus de marge pour progresser : la croissance visée double sous 25 km/sem, revient à la normale à 50 km/sem
  const grow=(d)=>1+(RP[d].peak-1)*(1+Math.max(0,Math.min(1,(50-cap0)/25)));
  W.forEach(w=>{const p=RP[w.goal.dist];const peakEff=grow(w.goal.dist);const pk0=VOL?plafondVolume({cap0,best:best*1.05,peak:peakEff*1.1,semainesTravail:semTravail}):plafondVolume({cap0,best,peak:peakEff,semainesTravail:semTravail});
    // volume de référence de la distance visée (core/planrules.ts) : relève le pic des coureurs qui courent peu, atteint par paliers de +7 %/sem
    const pk=plafondAvecCible(pk0,volumeCible({dist:+w.goal.dist,vdot:niveauVise(A.vdot,vdotBut(w.goal))})*(VOL?1.1:1),cap0);
    // +7 %/sem (+8 % en philosophie volume) ; +10 % tant qu'on reste sous un volume déjà tenu 8 semaines dans les 2 dernières années
    if(['développement','spécifique','entretien'].includes(w.phase)){if(!w.deload&&w.i>0){const f=vol<best*0.95?1.1:VOL?1.08:1.07;vol=Math.min(Math.max(vol,Math.min(vol*f,pk)),Math.max(pk,vol))}if(w.phase==='entretien')vol=Math.min(vol,cap0);w.km=w.deload?vol*0.75:vol}
    else if(w.phase==='affûtage')w.km=vol*(w.taperK===1?0.6:0.8);
    else if(w.phase==='course')w.km=Math.max(vol*0.45,w.goal.dist/1000+6);
    else if(w.phase==='récup')w.km=vol*(w.recK===0?0.5:0.7);
    if(w.minor&&w.phase!=='course')w.km*=0.85;w.pk=pk});
  // historique des sorties longues pour la règle des 30 jours
  const longs=A.runs.filter(r=>r.date>A.today-31*DAY).map(r=>({t:r.date,km:r.km}));
  const longest30=t=>d3.max(longs.filter(x=>x.t<t&&x.t>=t-30*DAY),x=>x.km)||0;
  const rate=A.scen['Réaliste'];
  W.forEach(w=>{w.days=Array(7).fill(null);const months=Math.max(0,(w.t-A.today)/(30.44*DAY));const v=A.vdot+Math.max(0,rate)*months;w.vdot=v;
    const ef=velAtVO2(A.vdot)/velAtVO2(v);const pc={E:[A.paces.E[0]*ef,A.paces.E[1]*ef],T:3600/(distIn(v,3600)/1000),I:60000/velAtVO2(v),R:timeFor(v,1609.34)/1.60934,M:A.tR(v,42195)/42.195,HM:timeFor(v,21097.5)/21.0975,K10:timeFor(v,10000)/10,K5:timeFor(v,5000)/5};
    const goalPace=w.goal.goalT/(w.goal.dist/1000);w.pc=pc;
    const Wk=w.km;const wu=echauffement(Wk);const prof=profilQualite({Wk,nRuns,vdot:A.vdot});const eMid=(pc.E[0]+pc.E[1])/2;
    const easyTxt=`allure ${fP(pc.E[0])}–${fP(pc.E[1])}/km, FC < ${A.zoneBpm[1]}`;
    const prog=w.specN?(w.specK+1)/w.specN:0.5;const red=w.deload?0.6:w.phase==='affûtage'?0.6:1;
    const S={
      cotes:()=>{const km=Math.max(5,Math.min(13,Wk*0.14));return{k:'Q',title:'Footing + côtes',det:`${nf1.format(km)} km facile, puis 8 × 20 s en côte raide à fond contrôlé, retour en marchant`,km,z:'Z1–Z2 + Z5'}},
      Tp:(m)=>pisteSeuil({wu,pc:{T:pc.T,I:pc.I,R:pc.R},Wk,prog,red,goalPace,k:w.i},m),
      T:(m)=>{const rm=Math.round((m||6)+prog*4);const sp=1000/pc.T/60*60;const work=Math.max(3,Math.min(Wk*0.10,15))*red;const reps=Math.max(2,Math.round(work/(rm*60/pc.T)));const wk=reps*rm*60/pc.T;return{k:'Q',title:'Seuil',det:`${nf1.format(wu)} km d’échauffement et retour au calme, ${reps} × ${rm} min à ${fP(pc.T)}/km, récup. 1 min trot`,km:wu+wk+reps*0.2,z:'Z4'}},
      I:()=>prof==='debutant'?pisteVit({wu,pc:{T:pc.T,I:pc.I,R:pc.R},Wk,prog,red,goalPace,k:w.i}):w.phase==='spécifique'&&prog>=0.34&&w.specK%3===2&&!w.deload?pistePyr({wu,pc:{T:pc.T,I:pc.I,R:pc.R},Wk,prog,red,goalPace,k:w.i}):pisteVo2({wu,pc:{T:pc.T,I:pc.I,R:pc.R},Wk,prog,red,goalPace,k:w.i}),
      R:()=>pisteVit({wu,pc:{T:pc.T,I:pc.I,R:pc.R},Wk,prog,red,goalPace,k:w.i}),
      HM:()=>{const work=Math.min(Wk*0.18,(6+prog*8))*red;const b=work>9?3:2;const bk=work/b;return{k:'Q',title:'Allure semi',det:`${nf1.format(wu)} km d’éch./retour au calme, ${b} × ${nf1.format(bk)} km à ${fP(Math.min(goalPace,pc.T*1.03))}/km, récup. 2 min trot`,km:wu+work+b*0.4,z:'Z3–Z4'}},
      M:()=>{const work=Math.min(Wk*0.2,29,8+prog*12)*red;return{k:'Q',title:'Allure marathon',det:`${nf1.format(wu/2)} km facile, ${nf1.format(work)} km à ${fP(Math.max(goalPace,pc.T*1.04))}/km${work>12?' (en 2 blocs, 1 km facile entre)':''}, ${nf1.format(wu/2)} km facile`,km:wu+work,z:'Z3'}},
      K10:()=>pisteA10({wu,pc:{T:pc.T,I:pc.I,R:pc.R},Wk,prog,red,goalPace,k:w.i}),
      K5:()=>pisteA5({wu,pc:{T:pc.T,I:pc.I,R:pc.R},Wk,prog,red,goalPace,k:w.i}),
      A800:()=>pisteA800({wu,pc:{T:pc.T,I:pc.I,R:pc.R},Wk,prog,red,goalPace,k:w.i}),
      A1500:()=>pisteA1500({wu,pc:{T:pc.T,I:pc.I,R:pc.R},Wk,prog,red,goalPace,k:w.i}),
      A3000:()=>pisteA3000({wu,pc:{T:pc.T,I:pc.I,R:pc.R},Wk,prog,red,goalPace,k:w.i}),
      SP:()=>pisteSprint({wu,pc:{T:pc.T,I:pc.I,R:pc.R},Wk,prog,red,goalPace,k:w.i}),
      MLR:()=>{const km=Math.max(12,Math.min(26,Wk*0.17))*(w.deload?0.8:1);return{k:'L',title:'Sortie moyenne-longue',det:`${nf1.format(km)} km en endurance active, ${fP(pc.E[0]*0.98)}–${fP(pc.E[0]*1.06)}/km (haut de la zone facile)`,km,z:'Z2'}},
      opener:()=>({k:'Q',title:'Rappel d’allure',det:`25 min facile + 4 × 1 min à allure course (${fP(goalPace)}/km), récup. 1 min`,km:1500/eMid+240/goalPace,z:'Z2 + allure'})
    };
    const D=w.goal.dist;
    // séances de qualité selon la phase
    let q1=null,q2=null;
    if(w.phase==='développement'||w.phase==='entretien'){const cotesW=w.i%2&&!w.deload;q1=cotesW?S.cotes():S.R();q2=w.deload?null:(cotesW?S.Tp(5):S.T(5))}
    else if(w.phase==='spécifique'){
      // demi-fond : l'allure de course (au-dessus de la VO2max) + de la vitesse pure ou de la VO2max, peu de seuil
      if(D===800){q1=S.A800();q2=w.deload?null:(w.specK%2?S.SP():S.R())}
      else if(D===1500){q1=S.A1500();q2=w.deload?null:(w.specK%2?S.I():S.SP())}
      else if(D===3000){q1=S.A3000();q2=w.deload?null:(w.specK%2?S.Tp(4):S.I())}
      else if(D===5000){q1=S.I();q2=w.deload?null:(w.specK%2?S.K5():S.T(5))}
      else if(D===10000){q1=S.I();q2=w.deload?null:(w.specK>=w.specN-3?S.K10():S.T(6))}
      else if(D===21097.5){q1=w.specK%2?S.Tp(8):S.I();q2=w.deload?null:S.HM()}
      else{q1=w.specK%2?S.Tp(6):S.I();q2=w.deload?null:S.M()}}
    if(VOL&&(w.phase==='développement'||w.phase==='entretien'))q2=S.MLR();
    if(VOL&&w.phase==='spécifique'){if(D>=21097.5)q2=w.specK%2?S.MLR():(D===42195?S.M():S.HM());else if(w.specK<w.specN-3)q2=S.MLR()}
    else if(w.phase==='affûtage'){q1=D<=3000?S.SP():D<=10000?S.I():S.Tp(6);q2=D===42195?S.M():D===21097.5?S.HM():D===10000?S.K10():D===800?S.A800():D===1500?S.A1500():D===3000?S.A3000():S.K5()}
    // jours
    const isRaceWeek=w.phase==='course';const minor=w.minor;
    if(w.phase==='récup'){const n=Math.max(2,nRuns-2);const km=w.km/n;[1,3,5,6].slice(0,n).forEach(d=>w.days[d]={k:'E',title:'Footing de récupération',det:`${nf1.format(km)} km très facile, ${easyTxt}`,km,z:'Z1'})}
    else if(isRaceWeek){const rd=(new Date(w.goal.t).getUTCDay()+6)%7;
      w.days[rd]={k:'R',title:`Course · ${lblGoal(w.goal)}`,det:`${nm(w.goal.name||lblGoal(w.goal))} · objectif ${fT(w.goal.goalT)} (${fP(goalPace)}/km)${D<=3000?' · 3 km d’échauffement, gammes et 4 accélérations, sur piste':D<=10000?' · 3 km d’échauffement avec 3 accélérations':''}`,km:D/1000+(D<=10000?3:1),z:'Course'};
      if(rd>=3)w.days[rd-3]=S.opener();
      if(rd>=1)w.days[rd-1]={k:'E',title:'Repos ou 20 min très facile',det:'Avec 3–4 lignes droites',km:3,z:'Z1'};
      const used=d3.sum(w.days.filter(Boolean),x=>x.km);const free=[0,1,2,3,4,5,6].filter(d=>!w.days[d]&&d<rd-1&&d!==rd-2);const n=Math.min(free.length,Math.max(0,nRuns-3));const ek=Math.max(4,(w.km-used)/Math.max(1,n));
      free.slice(free.length-n).forEach(d=>w.days[d]={k:'E',title:'Footing',det:`${nf1.format(ek)} km, ${easyTxt}`,km:ek,z:'Z1–Z2'});
      [rd+1,rd+2].forEach(d=>{if(d<7)w.days[d]=d===rd+1?{k:'X',title:'Repos',det:'',km:0,z:''}:{k:'E',title:'Footing de récupération',det:`${nf1.format(Math.min(8,w.km*0.12))} km très facile`,km:Math.min(8,w.km*0.12),z:'Z1'}})}
    else{
      // sortie longue (Daniels : ≤ 25–30 % du volume et ≤ 150 min ; Frandsen 2025 : ≤ +10 % vs plus longue des 30 j)
      const share=partLongue(nRuns,w.phase,D);
      const tmax=(w.goal.trail?longueMax(w.goal.trail):w.phase==='spécifique'&&D===42195?180:150)*60/eMid;
      const l30=longest30(w.t+6*DAY);let L=Math.min(w.goal.trail?Wk*Math.max(share,0.33):Wk*share,tmax,w.goal.trail?Math.max(22,Math.min(45,w.goal.trail.km*0.7)):D===42195?35:D===21097.5?26:22);if(['développement','spécifique','entretien'].includes(w.phase))L=Math.max(L,Math.min((A.long8w||0)*0.9,Wk*0.4));if(l30>0)L=Math.min(L,l30*1.10);L=Math.max(L,Math.min(Wk*0.2,l30||Wk*0.2));
      // demi-fond : la sortie longue reste une sortie d'endurance d'une heure à 1 h 15, pas plus
      if(D<=3000)L=Math.min(L,75*60/eMid);
      if(w.deload)L*=0.8;
      let ltxt=`${nf1.format(L)} km en endurance, ${easyTxt}`;let ltitle='Sortie longue';let lz='Z2';
      if(w.phase==='spécifique'&&D===42195&&w.specK>=2&&w.specK%2===0&&!w.deload){const mk=Math.min(14,4+w.specK*1.5);ltitle='Sortie longue avec allure marathon';ltxt=`${nf1.format(L)} km dont les ${nf1.format(mk)} derniers à ${fP(Math.max(goalPace,pc.T*1.04))}/km`;lz='Z2 → Z3'}
      if(w.phase==='spécifique'&&D===21097.5&&w.specK>=w.specN-3&&!w.deload){ltitle='Sortie longue progressive';ltxt=`${nf1.format(L)} km, les 20 dernières minutes à ${fP(pc.M)}/km`;lz='Z2 → Z3'}
      longs.push({t:w.t+6*DAY,km:L});
      if(minor){const rd=(new Date(minor.t).getUTCDay()+6)%7;w.days[rd]={k:'R',title:`Course ${minor.prio||'B'} · ${lblGoal(minor)}`,det:`${nm(minor.name||'')} · ${minor.prio==='C'?'à faire comme une séance':'objectif '+fT(goalEval(A,minor).goalT)}`,km:minor.dist/1000+3,z:'Course'};if(rd!==6)w.days[6]={k:'L',title:ltitle,det:ltxt,km:L*0.8,z:lz};if(rd!==1&&q1&&rd>2)w.days[1]=q1;}
      else{w.days[6]={k:'L',title:ltitle,det:ltxt,km:L,z:lz};if(q1)w.days[1]=q1;const q2d=q2&&q2.title==='Sortie moyenne-longue'?2:3;if(q2&&nRuns>=4)w.days[q2d]=q2;else if(q2&&nRuns===3&&!q1)w.days[q2d]=q2}
      if(w.days[6]&&w.days[6].title==='Sortie longue'&&w.phase!=='spécifique'&&!w.deload&&w.i%3===2&&D>=21097.5&&nRuns<=4)w.days[6].det+=' (dernières 15 min un peu plus vite si les sensations sont bonnes)';
      // au-delà de 100 km/sem en 7 sorties : deux footings doublés (fondeurs : Haugen 2022)
      const dblK=(VOL||nRuns>=7)&&Wk>=100&&!w.deload?Math.min(10,Wk*0.06):0;
      const order=[5,2,0,4,3];const used=d3.sum(w.days.filter(Boolean),x=>x.km)+2*dblK;const need=Math.max(0,nRuns-w.days.filter(Boolean).length);
      const free=order.filter(d=>!w.days[d]).slice(0,need);let ek=(Wk-used)/Math.max(1,free.length);
      // le nombre de sorties choisi est gardé : un footing ne descend pas sous 3 km mais n'est jamais supprimé
      if(free.length)ek=kmFootingMin(ek);
      free.forEach(d=>w.days[d]={k:'E',title:'Footing',det:`${nf1.format(ek)} km, ${easyTxt}${d===2||d===4?' + 6 lignes droites de 20 s':''}`,km:ek,z:'Z1–Z2'});
      if(dblK){let n=0;[1,4,0,5].forEach(d=>{if(n<2&&w.days[d]&&['Q','E'].includes(w.days[d].k)){w.days[d].dbl=dblK;n++}})}
    }
    for(let d=0;d<7;d++)if(!w.days[d])w.days[d]={k:'X',title:'Repos',det:'',km:0,z:''};
    // trail : côtes, sortie longue avec du dénivelé, descentes, effort au ressenti (core/trail.ts)
    if(w.goal&&w.goal.trail)adapterSemaine(w.days,{t:w.goal.trail,phase:w.phase,deload:!!w.deload,prog,i:w.i});
    // pas d'accès à une piste : mêmes séances sur route (répétitions longues au GPS, courtes au temps)
    if(!accesPiste())w.days=w.days.map(d=>d&&d.piste?{...d,...sansPiste(d),piste:undefined}:d);
    // renforcement : 2 × / semaine les jours de qualité (Blagrove 2018), sauf affûtage/course/récup
    if(['développement','spécifique','entretien'].includes(w.phase)){[1,3].forEach(d=>{if(w.days[d].k==='Q'||w.days[d].k==='E')w.days[d].strength=true})}
    // affûtage : une séance d'entretien de la force, au moins 4 jours avant la course (Rønnestad & Mujika 2014)
    else if(w.phase==='affûtage'&&(w.days[1].k==='Q'||w.days[1].k==='E'))w.days[1].strength=true;
    w.total=d3.sum(w.days,x=>x.km+(x.dbl||0));
  });
  // d'où vient le volume (affiché sur la page Plan) : actuel, visé, plafond de prudence, pic prévu
  const volume={actuel:Math.round(cap0),vise:Math.round(cibleMain*(VOL?1.1:1)),prudence:Math.round(cap0*1.7+10),pic:Math.round(d3.max(W,w=>w.km)||0),semaines:W.length,nRuns,joursDispo};
  return{W,G,mains,nRuns,cap0,best,volume};
}

export let EDIT_G=null;
export function editGoal(A,i){const g=GOALS[i];if(!g)return;EDIT_G=i;refreshPlan(A,false);$('#gDate').value=g.date;if(g.trail){$('#gDist').value='trail';$('#gTkm').value=String(g.trail.km).replace('.',',');$('#gTdp').value=String(g.trail.dplus)}else{const conn=[...$('#gDist').options].some(o=>o.value===String(g.dist));$('#gDist').value=conn?String(g.dist):'autre';if(!conn)$('#gKm').value=String(+g.dist/1000).replace('.',',')}$('#gDist').dispatchEvent(new Event('change'));$('#gName').value=g.name||'';$('#gTarget').value=g.target||'';$('#gPrio').value=g.prio||'A';selectTab('objectifs');const f=$('#goalForm');f.classList.add('editing');f.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>$('#gDate').focus({preventScroll:true}),400)}
export function renderObjectifs(A){
  const P=A.plan;const today=new Date(A.today).toISOString().slice(0,10);
  const ev=GOALS.map((g,i)=>({g,i,e:goalEval(A,g)})).sort((a,b)=>a.e.t-b.e.t);
  const stChip=s=>!s?'':chip(s==='sûr'||s==='réaliste'?'ok':s==='ambitieux'?'warn':'bad',s);
  $('#objectifs').innerHTML=`
  <div class="tabhead"><span class="eyebrow">Ta préparation</span><h2>Objectifs</h2>
  <p class="lede">Ta ligne du temps, de aujourd’hui au jour J.</p></div>
  ${P&&P.nolio?`<div class="card obj-nolio"><b><span>Plan Nolio actif</span></b><p class="small"><span>Ton plan suit ton calendrier Nolio. Tes objectifs Tempo reprennent la main si tu déconnectes Nolio.</span></p></div>`:''}
  <div class="obj-bar"><button type="button" class="btn" id="goalOpen">Ajouter un objectif</button></div>
  <div class="db-grp two obj-choice" id="goalChoice" hidden>
    <button type="button" class="db-tile" id="goalCourse"><b>Une course</b><span class="small muted">Date, distance, temps visé</span></button>
    <button type="button" class="db-tile" id="goalProg"><b>Remise en forme</b><span class="small muted">Courir 30 min, reprendre</span></button>
  </div>
  ${ev.length?`<div class="obj-list">${ev.map(({g,i,e})=>{const j=Math.ceil((e.t-A.today)/DAY);return`<div class="card obj-item${e.t<=A.today?' passee':''}">
    <div class="oi-h"><span class="bib" aria-hidden="true">${g.trail?'TR':isMulti(g.dist)?esc(String(g.dist).split('-')[1].toUpperCase()):nf1.format(Math.round(g.dist/100)/10).replace(/[,.]0$/,'')}</span><div><b><span>${lblGoal(g)}</span>${g.name?' · <span translate="no">'+nm(g.name)+'</span>':''}</b>
      <div class="small"><span>${dFmt(e.t)}</span> · ${e.t<=A.today?'<span>passée</span>':`<span>dans ${j} jours</span>`} · <span>priorité ${g.prio}</span></div>
      <div class="small"><span>${e.target?'visé '+fT(e.target):'réaliste '+fT(e.tReal)}</span> ${e.target?stChip(e.status):''}</div></div></div>
    <div class="oi-act"><button type="button" class="btn ghost" data-edit="${i}">Modifier</button><button type="button" class="btn ghost oi-del" data-del="${i}">Supprimer</button></div></div>`}).join('')}</div>`:''}
  ${P&&!P.nolio?`<div class="card"><h3>Ligne du temps</h3><p class="cap">Phases de préparation, volume prévu par semaine et courses. Le bloc spécifique et l’affûtage partent de chaque objectif A et remontent le temps ${cite('daniels','haugen2022','bosquet2007')}.</p>
    <div class="legend">${Object.entries(PH).filter(([k])=>P.W.some(w=>w.phase===k)).map(([k,v])=>`<span style="--c:var(${v.c})">${k[0].toUpperCase()+k.slice(1)}</span>`).join('')}<span style="--c:var(--ink)">Semaine allégée (hachurée)</span></div>
    <div class="chart" id="chTimeline" style="min-height:300px"></div>
    <div class="g12">${P.mains.map(g=>{const p=RP[g.dist];return`<div class="card s4" style="background:var(--paper)"><span class="eyebrow">Objectif A</span><h3>${lblGoal(g)} · ${dFmt(g.t)}</h3><p class="small">${nm(g.name||'')} ${p.spec} semaines spécifiques, ${p.taper===1?'7 à 10 jours':'2 semaines'} d’affûtage, ${p.rec} semaine${p.rec>1?'s':''} de récupération. Allure visée : <b>${fP(g.goalT/(g.dist/1000))}/km</b> (${fT(g.goalT)}).</p></div>`}).join('')}</div></div>`
   :P&&P.nolio?'':`<div class="card obj-empty"><p><span>${ev.length?'Toutes tes échéances sont passées ou à plus de 13 mois.':'Aucun objectif pour le moment.'}</span></p><p class="small muted"><span>Ajoute une course : la ligne du temps et le plan se construisent à partir de sa date.</span></p></div>`}
  <form class="panel${EDIT_G!=null?' editing':''}" id="goalForm" novalidate${EDIT_G!=null?'':' hidden'}>
    <div class="fields">
      <div class="field"><label for="gDate">Date</label><input id="gDate" type="date" min="${today}" required></div>
      <div class="field"><label for="gDist">Distance</label><select id="gDist"><optgroup label="Course à pied"><option value="5000">5 km</option><option value="10000">10 km</option><option value="21097.5" selected>Semi-marathon</option><option value="42195">Marathon</option><option value="autre">Autre distance…</option></optgroup><optgroup label="Trail">${TRAILS.map(f=>`<option value="${f.id}">${f.nom} (${f.km} km · ${f.dplus} m D+)</option>`).join('')}<option value="trail">Trail sur mesure…</option></optgroup><optgroup label="Piste"><option value="800">800 m (piste)</option><option value="1500">1500 m (piste)</option><option value="3000">3000 m (piste)</option></optgroup>${[['tri','Triathlon'],['bike','Vélo'],['swim','Natation']].map(([k,l])=>`<optgroup label="${l}">${Object.entries(EVENTS).filter(([,e])=>e.kind===k).map(([v,e])=>`<option value="${v}">${e.lbl}</option>`).join('')}</optgroup>`).join('')}</select></div>
      <div class="field" id="gTrailF" hidden><label for="gTkm">Distance (km)</label><input id="gTkm" type="text" inputmode="decimal" placeholder="ex. 42" autocomplete="off"></div>
      <div class="field" id="gTrailD" hidden><label for="gTdp">Dénivelé positif (m D+)</label><input id="gTdp" type="text" inputmode="numeric" placeholder="ex. 2000" autocomplete="off"></div>
      <div class="field" id="gKmF" hidden><label for="gKm">Distance en km</label><input id="gKm" type="text" inputmode="decimal" placeholder="ex. 15" autocomplete="off"></div>
      <div class="field ms-only"><label for="gFtp">Puissance seuil à vélo (FTP, option)</label><input id="gFtp" type="number" inputmode="numeric" min="80" max="500" placeholder="ex. 230" value="${msPrefs().ftp||''}"><span class="hint">en watts ; sinon les séances sont en % de ta FTP et en ressenti</span></div>
      <div class="field ms-only"><label for="gCss">Allure seuil en natation (CSS, option)</label><input id="gCss" type="text" inputmode="decimal" placeholder="ex. 1:45" value="${msPrefs().css?fP(msPrefs().css):''}"><span class="hint">par 100 m : temps moyen tenu sur 400 m puis 200 m à fond</span></div>
${[['bike','gMixBike','Ajouter du vélo'],['swim','gMixSwim','Ajouter de la natation'],['run','gMixRun','Ajouter de la course à pied']].map(([sp,id,l])=>`<div class="field mix-f" data-sport="${sp}"><label for="${id}">${l}</label><select id="${id}">${[[0,'Non'],[1,'1 séance par semaine'],[2,'2 séances par semaine']].map(([v,t])=>`<option value="${v}" ${(msPrefs().mix||{})[sp]===v?'selected':''}>${t}</option>`).join('')}</select><span class="hint">à la place d’une séance facile, jamais des séances clés</span></div>`).join('')}
      <div class="field"><label for="gName">Nom (option)</label><input id="gName" type="text" placeholder="Semi de Lille"></div>
      <div class="field"><label for="gTarget">Temps visé (option)</label><input id="gTarget" type="text" inputmode="decimal" autocomplete="off" placeholder="1:12:00"><span class="hint">ex. 1:12:00, 1.12.00 ou 11200</span></div>
      <div class="field"><label for="gPrio">Priorité</label><select id="gPrio"><option value="A">A · objectif principal</option><option value="B">B · préparation</option><option value="C">C · course-séance</option></select></div>
      <div class="field"><label for="gPhilo">Philosophie</label><select id="gPhilo"><option value="equilibre" ${PHILO==='equilibre'?'selected':''}>Équilibrée</option><option value="volume" ${PHILO==='volume'?'selected':''}>Kilomètres d’abord</option></select><span class="hint">${PHILO==='volume'?'Gros volume, 1 séance dure':'2 séances de qualité'}</span></div>
      <div class="field"><label for="gRuns">Sorties / semaine</label><select id="gRuns">${['auto',3,4,5,6,7].map(v=>`<option value="${v}" ${String(RUNS_PREF)===String(v)?'selected':''}>${v==='auto'?'Auto ('+Math.max(3,Math.min(7,Math.round(d3.median(A.weeks.slice(-12),w=>w.n)||3)))+')':v}</option>`).join('')}</select><span class="hint">Pour tout le plan</span></div>
    </div>
    <div class="actions-row"><button class="btn" type="button" id="gAdd">${EDIT_G!=null?'Enregistrer les modifications':'Ajouter l’échéance'}</button>${EDIT_G!=null?'<button class="btn ghost" type="button" id="gCancel">Annuler</button><span class="small muted">Modification de l’objectif du '+dFmt(Date.parse(GOALS[EDIT_G].date+'T00:00:00Z'))+'</span>':''}</div>
    <p class="err" id="gErr" hidden></p>
  </form>
  ${levelBlock(A)}`;
  // distance choisie : une distance de la liste, ou une distance libre en km (« Autre distance… »)
  const estTrail=dv=>dv==='trail'||/^trail-/.test(dv);const trailLu=()=>trailValide({km:$('#gTkm').value,dplus:$('#gTdp').value});
  const distLue=()=>{const dv=$('#gDist').value;if(estTrail(dv)){const t=trailLu();return t?distanceEffort(t):null}if(dv==='autre')return distanceLibre($('#gKm').value);return isMulti(dv)?dv:+dv};
  const addGoal=e=>{if(e)e.preventDefault();const d=$('#gDate').value;const err=$('#gErr');
    if(distLue()==null){err.textContent=estTrail($('#gDist').value)?'Indique la distance (5 à 400 km) et le dénivelé positif du trail.':'Indique la distance en km, par exemple 15 ou 20.';err.hidden=false;return}
    if(!d||(EDIT_G==null&&Date.parse(d+'T00:00:00Z')<=A.today)){err.textContent='Choisis une date à venir.';err.hidden=false;return}
    const tg0=$('#gTarget').value.trim();const tgS=tg0?(isMulti($('#gDist').value)?parseHMS(tg0):lireCible(tg0,+distLue())):null;if(tg0&&!tgS){err.textContent='Temps visé impossible pour cette distance : écris par exemple 32:00 pour un 10 km, ou 1:12:00 pour un semi.';err.hidden=false;return}const tg=tgS?fmtHMS(tgS):'';
    {const f=+$('#gFtp').value;const c=parseHMS($('#gCss').value);const mix={bike:+$('#gMixBike').value||0,swim:+$('#gMixSwim').value||0,run:+$('#gMixRun').value||0};store.set(MS_KEY,{...msPrefs(),ftp:f>=80&&f<=500?f:null,css:c&&c>=50&&c<=240?c:null,mix})}
    const G1={date:d,dist:distLue(),name:$('#gName').value.trim().slice(0,60),target:tg,prio:$('#gPrio').value,...(estTrail($('#gDist').value)?{trail:trailLu()}:{})};if(EDIT_G!=null&&GOALS[EDIT_G])GOALS[EDIT_G]=G1;else GOALS.push(G1);EDIT_G=null;store.set('coach-goals',GOALS);refreshPlan(A,false)};
  $('#goalOpen').addEventListener('click',()=>{const c=$('#goalChoice'),f=$('#goalForm');if(!f.hidden){f.hidden=true;return}c.hidden=!c.hidden});
  $('#goalCourse').addEventListener('click',()=>{const f=$('#goalForm');$('#goalChoice').hidden=true;f.hidden=false;f.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>$('#gDate').focus({preventScroll:true}),350)});
  $('#goalProg').addEventListener('click',()=>{$('#goalChoice').hidden=true;document.dispatchEvent(new CustomEvent('debutant:ouvrir',{detail:{type:'forme'}}))});
  const gc=$('#gCancel');if(gc)gc.addEventListener('click',()=>{EDIT_G=null;refreshPlan(A,false)});
  document.querySelectorAll('#objectifs [data-edit]').forEach(b=>b.addEventListener('click',()=>editGoal(A,+b.dataset.edit)));
  {const sync=()=>{const dv=$('#gDist').value;$('#gKmF').hidden=dv!=='autre';const tr=estTrail(dv);$('#gTrailF').hidden=!tr;$('#gTrailD').hidden=!tr;const m=isMulti(dv);const main=mainSport(isMulti(dv)?dv:dv==='autre'?10000:+dv);const on=sp=>{const el=document.querySelector(`#goalForm .mix-f[data-sport="${sp}"]`);return el&&!el.hidden&&+el.querySelector('select').value>0};document.querySelectorAll('#goalForm .mix-f').forEach(x=>x.hidden=!main||x.dataset.sport===main);$('#gFtp').closest('.field').hidden=!(m&&main!=='swim')&&!on('bike');$('#gCss').closest('.field').hidden=!(m&&main!=='bike')&&!on('swim')};['#gMixBike','#gMixSwim'].forEach(q=>$(q).addEventListener('change',sync));$('#gDist').addEventListener('change',()=>{const f=TRAILS.find(x=>x.id===$('#gDist').value);if(f){$('#gTkm').value=String(f.km);$('#gTdp').value=String(f.dplus)}sync()});sync()}
  $('#gAdd').addEventListener('click',addGoal);$('#gTarget').addEventListener('blur',e=>{const v=lireCible(e.target.value,+(distLue()||0));if(v)e.target.value=fmtHMS(v)});$('#goalForm').addEventListener('submit',addGoal);$('#goalForm').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();addGoal()}});
  $('#gPhilo').addEventListener('change',e=>{PHILO=e.target.value;store.set('coach-philo',PHILO);refreshPlan(A)});
  $('#gRuns').addEventListener('change',e=>{RUNS_PREF=e.target.value;store.set('coach-runs',RUNS_PREF);refreshPlan(A)});
  // supprimer : un second appui confirme (pas de fenêtre du navigateur)
  document.querySelectorAll('#objectifs [data-del]').forEach(b=>b.addEventListener('click',()=>{if(!b.classList.contains('arme')){b.classList.add('arme');b.textContent='Confirmer';setTimeout(()=>{if(b.isConnected){b.classList.remove('arme');b.textContent='Supprimer'}},4000);return}GOALS.splice(+b.dataset.del,1);EDIT_G=null;store.set('coach-goals',GOALS);refreshPlan(A)}));
  const rerun=()=>{const y=window.scrollY;window.__quiet=true;try{render(analyse(DATA,profile()));selectTab('objectifs')}finally{window.__quiet=false}requestAnimationFrame(()=>window.scrollTo(0,y))};
  document.querySelectorAll('#objectifs [data-mdel]').forEach(b=>b.addEventListener('click',()=>{store.set('coach-results',(store.get('coach-results')||[]).filter(x=>x.id!==b.dataset.mdel));rerun()}));
  const addRes=e=>{if(e)e.preventDefault();const err=$('#rErr');const d=$('#rDate').value,t=parseHMS($('#rTime').value),dist=$('#rDist').value==='autre'?num($('#rKm').value)*1000:+$('#rDist').value;
    if(!d||Date.parse(d+'T00:00:00Z')>Date.now()){err.textContent='Choisis la date de la course (passée).';err.hidden=false;return}
    if(!dist||dist<1000){err.textContent='Indique la distance.';err.hidden=false;return}
    if(!t||vdotOf(dist,t)>85||vdotOf(dist,t)<20){err.textContent='Temps illisible ou incohérent : écris par exemple 2:52:10 ou 38:45.';err.hidden=false;return}
    const list=store.get('coach-results')||[];list.push({id:'m'+Date.now(),date:d,dist,time:t,name:$('#rName').value.trim().slice(0,60)});store.set('coach-results',list);rerun()};
  const mf=$('#resForm');if(mf){$('#rAdd').addEventListener('click',addRes);mf.addEventListener('submit',addRes);mf.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();addRes()}})}
  const rd=$('#rDist');if(rd)rd.addEventListener('change',()=>{$('#rKmWrap').hidden=rd.value!=='autre'});
}
export function raceList(A){
  const std=r=>STD.find(([L])=>Math.abs(r.km*1000-L)/L<0.03);
  const runs=A.runs.filter(r=>r.date>A.today-730*DAY&&r.perf&&(std(r)||(r.km>=4.8&&r.hrAvg&&r.hrAvg>=0.86*A.hrMax)||/course|race|marathon|semi|corrida|cross|trail|\b(5|10|15|20) ?km\b/i.test(r.name)));
  return runs.concat(A.manual||[]).sort((a,b)=>b.date-a.date).slice(0,30);
}
export function levelBlock(A){
  const lv=A.lv||{pbs:{}};const gap=lv.vPb!=null?Math.max(0,lv.vPb-A.vdot):0;const lbl=L=>(STD.find(x=>x[0]===+L)||[0,(L/1000)+' km'])[1];
  const lo=Math.min(A.vdot,lv.vPb||A.vdot)-4,hi=Math.max(A.vdot,lv.vPb||A.vdot)+2;const X=v=>((v-lo)/(hi-lo)*100).toFixed(1);
  const races=raceList(A);const today=new Date(A.today).toISOString().slice(0,10);
  return `<div class="g12 low">
  <div class="card s5"><h3>Ton niveau de référence</h3>
    <div class="lvrow"><div><span class="k">Forme actuelle</span><span class="big">${nf1.format(A.vdot)}</span><span class="small muted">Semi ≈ ${fT(A.eq[21097.5])}</span></div>
    <div><span class="k">Niveau record · 24 mois</span><span class="big">${lv.vPb?nf1.format(lv.vPb):'—'}</span><span class="small muted">${lv.pbBest?`${lbl(lv.pbBest.L)} en ${fT(lv.pbBest.t)}`:''}</span></div></div>
    <div class="gapbar" aria-hidden="true"><i class="track"></i>${lv.vPb?`<i class="seg" style="left:${X(Math.min(A.vdot,lv.vPb))}%;width:${(X(Math.max(A.vdot,lv.vPb))-X(Math.min(A.vdot,lv.vPb))).toFixed(1)}%"></i><b class="pin pb" style="left:${X(lv.vPb)}%"><em>Record</em></b>`:''}<b class="pin now" style="left:${X(A.vdot)}%"><em>Aujourd’hui</em></b></div>
    <p>${gap>0.3?`Tu es à <b>${nf1.format(gap)} point${gap>=2?'s':''}</b> de ton meilleur niveau des 24 derniers mois. Avec 12 à 16 semaines de préparation, ce niveau est considéré comme récupérable : c’est la base du scénario réaliste.`:'Tu es à ton meilleur niveau : les objectifs partent de ta forme actuelle et visent plus loin.'}</p>
    <div class="tw"><table><thead><tr><th>Distance</th><th class="n">Record</th><th>Date</th><th class="n">Forme du jour</th></tr></thead><tbody>
    ${STD.map(([L,lab])=>{const b=lv.pbs[L];return`<tr><td>${lab}</td><td class="n">${b?fT(b.t):'—'}</td><td>${b?dFmt(b.date)+(b.manual?' · officiel':''):''}</td><td class="n">${fT(A.eq[L])}</td></tr>`}).join('')}
    </tbody></table></div>
    <p class="cap">Records : sorties entières à la bonne distance, meilleurs segments jusqu’au semi, et tes chronos officiels.</p></div>
  <div class="card s7"><h3>Tes courses et chronos officiels</h3>
    <p class="cap">Les courses détectées dans ton historique. Ajoute tes chronos officiels : ils priment sur la mesure GPS.</p>
    <div class="tw" style="max-height:340px;overflow-y:auto"><table><thead><tr><th>Date</th><th>Course</th><th class="n">km</th><th class="n">Temps</th><th class="n">VDOT</th><th></th></tr></thead><tbody>
    ${races.map(r=>{return`<tr><td>${dFmt(r.date)}</td><td>${nm(r.name)}${r.manual?' <span class="chip info" style="font-size:11px">officiel</span>':''}</td><td class="n">${nf1.format(r.km)}</td><td class="n">${fT(r.mov)}</td><td class="n">${nf1.format(r.vd||r.perf.v)}</td><td>${r.manual?`<button type="button" class="btn ghost" style="padding:3px 10px;font-size:13px" data-mdel="${esc(r.id)}">Retirer</button>`:''}</td></tr>`}).join('')||'<tr><td colspan="6">Aucune course détectée.</td></tr>'}
    </tbody></table></div>
    <form id="resForm" class="fields" novalidate style="margin-top:6px">
      <div class="field"><label for="rDate">Date</label><input id="rDate" type="date" max="${today}"></div>
      <div class="field"><label for="rDist">Distance</label><select id="rDist"><option value="5000">5 km</option><option value="10000">10 km</option><option value="21097.5">Semi</option><option value="42195" selected>Marathon</option><option value="autre">Autre</option></select></div>
      <div class="field" id="rKmWrap" hidden><label for="rKm">Distance (km)</label><input id="rKm" type="number" step="0.1" inputmode="decimal"></div>
      <div class="field"><label for="rTime">Chrono officiel</label><input id="rTime" type="text" inputmode="numeric" placeholder="2:52:10"></div>
      <div class="field"><label for="rName">Course</label><input id="rName" type="text" placeholder="Marathon de Rotterdam"></div>
      <div class="field" style="justify-content:flex-end"><button class="btn" type="button" id="rAdd" style="padding:10px 18px;font-size:16px">Ajouter</button></div>
    </form><p class="err" id="rErr" hidden></p></div></div>`;
}
export function refreshPlan(A,keep=true){const F=['gDate','gDist','gName','gTarget','gPrio'];const saved=keep?F.map(id=>$('#'+id)?.value):null;const y=window.scrollY;const formOuvert=keep&&!!$('#goalForm')&&!$('#goalForm').hidden;A.plan=buildPlan(A);try{$('#heroPlain').innerHTML=heroLine(A)}catch(e){}renderObjectifs(A);if(formOuvert){const f=$('#goalForm');if(f)f.hidden=false}if(saved)F.forEach((id,i)=>{const el=$('#'+id);if(el&&saved[i]!=null)el.value=saved[i]});renderPlan(A);insertClair('objectifs',A);insertClair('plan',A);requestAnimationFrame(()=>window.scrollTo(0,y));const id=document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls');if(CHARTS[id])CHARTS[id](A)}

// recalcul du plan demandé ailleurs (douleur signalée, altitude mise à jour)
window.__refreshPlan=()=>{const A=window.__A;if(A)refreshPlan(A)};
