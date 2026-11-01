// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { cite } from '../core/sources';
import { $, DAY, LANG, LOCS, css, dFmt, esc, fP, fT, mFmt, nf0, nf1, nm, runHooks, store } from '../core/util';
import { axisStyle, frame, showTip } from './charts';
import { chip, insertClair, selectTab } from './render';
import { PACE_ST, SWAP, __set_PACE_ST, downloadText, futureForm, planIcs, swaps } from './extras';
import { fuelSvg } from './illustrations';
import { DIST_LBL, DOW, GOALS, PH, PHILO, editGoal, planMode, refreshPlan } from './objectifs';
import { CHARTS } from './explain';
import { strengthDayHtml } from './renfo';
import { IDENTITE, dursVoisins, echanger, estIdentite } from '../core/agenda';
import { fixerOrdre, ordreDe } from './agenda';
import { ouvrirCarte } from './carte';
import { glisser } from './glisser';
import { famille, conformite } from '../core/seances';
import { minutesParJour, minutesPour } from '../core/autres';
import { repriseCardHtml } from './lieu';

/* =====================================================================
   PLAN V2 : séances expliquées, semaine en tuiles, jour de course, conseils
   ===================================================================== */
export const SESS={
  E:{n:'Footing',pq:'Construit le moteur aérobie sans fatiguer : plus de capillaires, de mitochondries, une foulée plus économique. C’est 75 à 80 % de ton volume.',cm:'Allure de conversation, cœur sous ton premier seuil.',rs:'2 à 4 sur 10. Tu peux parler en phrases complètes.',cs:'Si le cœur monte (chaleur, côte, fatigue), ralentis : c’est le cœur qui commande, pas la montre.',src:['seiler2010','haugen2022']},
  rec:{n:'Footing de récupération',pq:'Relance la circulation et aide à récupérer sans ajouter de fatigue.',cm:'Plus lent qu’un footing normal, terrain plat.',rs:'1 à 2 sur 10. Ça doit paraître presque trop facile.',cs:'Mieux vaut trop lent que trop vite. Si tu es vraiment cassé, remplace par du repos.',src:['seiler2010']},
  L:{n:'Sortie longue',pq:'La séance reine de l’endurance : elle apprend au corps à durer, à utiliser les graisses et retarde le « mur ». Elle développe aussi la durabilité.',cm:'Allure facile du début à la fin, terrain varié possible.',rs:'3 à 4 sur 10, une fatigue de jambes normale en fin de sortie.',cs:'Au-delà de 90 min, prends 30 à 60 g de glucides par heure : c’est aussi l’entraînement de ton ventre pour la course.',src:['haugen2022','maunder2021','jeukendrup2014']},
  Lq:{n:'Sortie longue spécifique',pq:'Apprend à tenir l’allure de course quand la fatigue est là, exactement comme en fin de course.',cm:'Début facile, fin à l’allure indiquée.',rs:'Facile puis 6 à 7 sur 10 sur la partie rapide.',cs:'Teste ici ta nutrition et tes chaussures de course.',src:['pfitzinger2019','daniels','jeukendrup2014']},
  MLR:{n:'Sortie moyenne-longue',pq:'Le pilier des plans axés sur les kilomètres : beaucoup d’endurance en milieu de semaine sans la fatigue d’une sortie longue.',cm:'Endurance active, dans le haut de ta zone facile.',rs:'3 à 4 sur 10.',cs:'Garde le cœur sous ton premier seuil : ce n’est pas une séance rapide.',src:['pfitzinger2019']},
  T:{n:'Seuil',pq:'Repousse ton seuil : l’allure que tu peux tenir environ une heure. C’est la séance qui fait le plus progresser du 10 km au marathon.',cm:'Fractions de 6 à 15 minutes, récupération courte en trottinant.',rs:'7 sur 10, « confortablement dur ». Tu peux dire quelques mots.',cs:'La dernière fraction doit être aussi rapide que la première. Si elle ralentit, tu es parti trop vite.',src:['daniels','haugen2022','jones2017']},
  I:{n:'VO2max',pq:'Élève ton plafond, la quantité maximale d’oxygène que ton corps utilise.',cm:'Fractions de 3 à 5 minutes à l’allure 3 000 à 5 000 m, récupération en trottinant.',rs:'9 sur 10 sur les fractions. Parler devient impossible.',cs:'Arrête la séance si l’allure chute de plus de 3 % : la qualité prime sur la quantité.',src:['daniels','seiler2010']},
  R:{n:'Vitesse',pq:'Améliore l’économie et la coordination : courir vite devient plus facile.',cm:'Répétitions courtes et rapides, récupération complète.',rs:'Rapide mais relâché, jamais « à bloc ».',cs:'Pense relâchement des épaules et pied sous le bassin.',src:['daniels','blagrove2018']},
  cotes:{n:'Footing + côtes',pq:'De la force spécifique et de l’économie sans choc sur les articulations.',cm:'Footing facile, puis 8 sprints courts en côte raide, retour en marchant.',rs:'Très intense mais très court.',cs:'Monte les genoux, pousse fort sur l’avant du pied, redescends en marchant pour récupérer complètement.',src:['blagrove2018']},
  M:{n:'Allure marathon',pq:'Apprend au corps et à la tête l’allure exacte de ta course, et entraîne la nutrition.',cm:'Bloc continu (ou en deux parties) à l’allure visée.',rs:'5 à 6 sur 10, contrôlé.',cs:'Prends un gel comme en course : l’estomac s’entraîne aussi.',src:['pfitzinger2019','daniels','jeukendrup2014']},
  HM:{n:'Allure semi',pq:'Grave l’allure du semi dans les jambes.',cm:'Blocs de 2 à 5 km à l’allure semi, récupération courte.',rs:'7 sur 10.',cs:'Reste régulier : chaque kilomètre à la même allure.',src:['daniels']},
  K10:{n:'Allure 10 km',pq:'Travail spécifique de la course : tenir l’allure 10 km quand ça brûle.',cm:'Répétitions de 2 km à l’allure visée.',rs:'8 sur 10.',cs:'Vise la régularité plutôt que la vitesse maximale.',src:['daniels']},
  K5:{n:'Allure 5 km',pq:'Travail spécifique du 5 km : allure de course et tolérance à l’acidité.',cm:'Répétitions de 1 km à l’allure visée.',rs:'8 à 9 sur 10.',cs:'Récupère vraiment entre les fractions.',src:['daniels']},
  opener:{n:'Rappel d’allure',pq:'Réveille les jambes avant la course sans fatiguer.',cm:'Footing court avec quelques accélérations à l’allure de course.',rs:'Facile, avec des accélérations fluides.',cs:'Tu dois finir en te disant « j’en avais encore sous le pied ».',src:['bosquet2007']},
  race:{n:'Course',pq:'Le jour J : tout le plan sert ce moment.',cm:'Voir la section « Jour de course ».',rs:'Le plus dur possible, mais régulier.',cs:'Pars prudemment : les premières minutes trop rapides se paient à la fin.',src:['abbiss2008']},
  swimE:{n:'Natation facile',pq:'Construit l’endurance et la technique dans l’eau sans fatigue : en natation, la technique compte autant que le moteur.',cm:'Nage régulière, éducatifs, une partie au pull-buoy.',rs:'3 à 4 sur 10.',cs:'Allonge la coulée et respire des deux côtés.',src:['seiler2010','wakayoshi1992']},
  swimQ:{n:'Natation intense',pq:'Élève l’allure seuil (CSS) : l’allure que tu peux tenir longtemps dans l’eau.',cm:'Répétitions de 100 à 400 m à l’allure seuil, récupération courte.',rs:'7 sur 10, régulier d’une répétition à l’autre.',cs:'Garde le même temps sur chaque répétition plutôt que de partir vite.',src:['wakayoshi1992']},
  swimL:{n:'Natation longue',pq:'Habitue à nager longtemps, comme en course.',cm:'Nage continue, en eau libre si possible.',rs:'4 sur 10.',cs:'Entraîne-toi à regarder devant toi sans casser ta nage.',src:['seiler2010']},
  bikeE:{n:'Vélo endurance',pq:'Le gros du volume : moteur aérobie et habitude de la selle, sans fatigue pour les autres séances.',cm:'Zone 2, cadence souple (85 à 95 tours/min).',rs:'3 à 4 sur 10.',cs:'Mange et bois au-delà d’une heure.',src:['seiler2010','coggan']},
  bikeQ:{n:'Vélo intense',pq:'Élève ta puissance seuil (FTP) ou ta VO2max : la séance qui fait le plus progresser à vélo.',cm:'Blocs en sweet spot, au seuil ou à la VO2max, selon la semaine.',rs:'7 à 9 sur 10 sur les blocs.',cs:'Fais-la sur home-trainer si la route ne permet pas de tenir l’effort.',src:['coggan']},
  bikeL:{n:'Sortie longue à vélo',pq:'Apprend à durer sur le vélo et à s’alimenter, comme le jour de la course.',cm:'Endurance continue, terrain varié.',rs:'3 à 4 sur 10.',cs:'40 à 60 g de glucides par heure : teste ton ravitaillement de course.',src:['jeukendrup2014']},
  runE:{n:'Footing',pq:'Endurance en course à pied.',cm:'Allure facile.',rs:'2 à 4 sur 10.',cs:'—',src:['seiler2010']},
  multiE:{n:'Double séance facile',pq:'Deux sports le même jour, en endurance : du volume sans trop de fatigue.',cm:'Les deux séances sont décrites dans le détail.',rs:'3 à 4 sur 10.',cs:'Mange entre les deux séances.',src:['seiler2010']},
  multiQ:{n:'Double séance avec qualité',pq:'Une séance intense et une séance facile dans la journée.',cm:'Commence par la séance la plus importante pour toi ce jour-là.',rs:'7 à 8 sur 10 sur la partie intense.',cs:'Récupère bien entre les deux.',src:['seiler2010']},
  multiL:{n:'Double séance longue',pq:'Une longue séance et une séance facile dans la journée.',cm:'Les deux séances sont décrites dans le détail.',rs:'3 à 5 sur 10.',cs:'Alimente-toi pendant la longue séance.',src:['jeukendrup2014']},
  brick:{n:'Enchaînement vélo + course',pq:'Courir juste après le vélo s’apprend : les jambes sont lourdes et la foulée change pendant les premières minutes.',cm:'Sortie vélo, transition rapide, puis course à l’allure visée.',rs:'Vélo 3 à 5 sur 10, course 6 à 7 sur 10.',cs:'Prépare tes affaires de course avant de partir à vélo, comme pour une vraie transition.',src:['millet2009']},
  X:{n:'Repos',pq:'Les progrès se font pendant la récupération, pas pendant l’effort.',cm:'Pas de course. Marche, mobilité ou vélo très léger possibles.',rs:'—',cs:'Dors bien : c’est le premier levier de récupération.',src:['fullagar2015']}
};
export const ICON={
  E:'<path d="M3 15c3-5 5-5 8 0s5 5 8 0" />',rec:'<path d="M3 15c3-3 5-3 8 0s5 3 8 0" opacity=".7"/>',
  L:'<path d="M8 21l3-18M16 21l-3-18M12 7v2M12 13v2M12 19v1"/>',Lq:'<path d="M8 21l3-18M16 21l-3-18M12 7v2M12 13v2M12 19v1"/><circle cx="19" cy="5" r="2"/>',MLR:'<path d="M8 21l3-18M16 21l-3-18M12 9v2M12 15v2"/>',
  T:'<path d="M3 19h5v-5h5v-5h5V4"/>',I:'<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',R:'<path d="M4 6l6 6-6 6M12 6l6 6-6 6"/>',cotes:'<path d="M2 20l7-12 4 6 3-4 6 10z"/>',
  M:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',HM:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',K10:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',K5:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  opener:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',race:'<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',X:'<path d="M20 14A8 8 0 0110 4a8 8 0 1010 10z"/>'
};
export const PHX={
  'développement':'On construit la base : du volume en endurance, un peu de seuil, de la vitesse en côte. C’est la fondation de tout le reste.',
  'spécifique':'On prépare précisément la course : les séances clés se rapprochent de l’allure et de la durée de l’objectif.',
  'affûtage':'On réduit le volume pour arriver frais, mais on garde de l’intensité pour rester vif.',
  'course':'La semaine de course : peu de volume, un rappel d’allure, du repos avant le jour J.',
  'récup':'Après l’effort, on laisse le corps réparer : footings très faciles uniquement.',
  'entretien':'On maintient la forme sans objectif proche.'
};
/** Textes des phases propres au plan multisport (triathlon, vélo, natation). */
const PHXM={
  'développement':'On construit la base : beaucoup d’endurance, de la technique en natation, du seuil et de la force à vélo. C’est la fondation de tout le reste.',
  'spécifique':'On prépare précisément l’épreuve : séances à l’allure de course et, en triathlon, enchaînements vélo + course.',
  'récup':'Après l’effort, on laisse le corps réparer : séances très faciles uniquement.'
};
/** Détail d'une séance ; pour une double séance (natation + vélo…), une ligne par sport, chaque morceau traduisible à part. */
export function detHtml(d){const P=d.parts||[];if(P.length<2)return d.det?`<p class="det">${d.det}</p>`:'';
  return `<ul class="det ms-parts">${P.map(x=>`<li><b>${x.title}</b> <span>(${nf0.format(x.min)} min)</span> <span>${x.det}</span></li>`).join('')}</ul>`}
export function sessType(d){const t=d.title||'';
  if(d.sport&&d.sport!=='run'&&d.k!=='R'&&d.k!=='X'){const s=d.sport==='brick'?'brick':d.sport;return s==='brick'?'brick':s+(d.k==='Q'?'Q':d.k==='L'?'L':'E')}
  if(/^Course · /.test(t)&&d.k!=='R'){if(/seuil/.test(t))return'T';if(/VO2max/.test(t))return'I';if(/sortie longue/.test(t))return'L';if(/allure de course/.test(t))return'K10';return'E'}
  if(d.k==='R')return'race';if(d.k==='X'||/^Repos$/.test(t))return'X';if(/récupération/i.test(t))return'rec';if(/côtes/i.test(t))return'cotes';
  if(/^Seuil/.test(t))return'T';if(/VO2max/.test(t))return'I';if(/^Vitesse/.test(t))return'R';if(/semi/i.test(t))return'HM';
  if(/moyenne-longue/i.test(t))return'MLR';if(d.k==='L')return/allure marathon|progressive/i.test(t)?'Lq':'L';
  if(/Allure marathon/i.test(t))return'M';if(/10 km/.test(t))return'K10';if(/5 km/.test(t))return'K5';if(/Rappel/.test(t))return'opener';return'E'}
export const numFr=x=>parseFloat(String(x).replace(',','.'));
export function sessProfile(d,type,w){const pc=w.pc;const eMid=(pc.E[0]+pc.E[1])/2/60;const km=d.km||0;const det=d.det||'';let m;
  const easy=(k,z=2)=>({d:k*eMid,z});
  switch(type){
    case'E':return[easy(km,2)];case'rec':return[easy(km,1)];case'MLR':return[easy(km,2.4)];
    case'L':return[easy(km,2)];case'Lq':{m=det.match(/([\d,]+) derniers/);const q=m?numFr(m[1]):km*0.25;return[easy(km-q,2),{d:q*pc.M/60,z:3}]}
    case'T':{m=det.match(/(\d+) × (\d+) min/);const n=m?+m[1]:4,r=m?+m[2]:8;const s=[{d:12,z:1}];for(let i=0;i<n;i++){s.push({d:r,z:4});if(i<n-1)s.push({d:1,z:1})}s.push({d:10,z:1});return s}
    case'I':{m=det.match(/(\d+) × (\d+) m/);const n=m?+m[1]:5,dm=m?+m[2]:1000;const s=[{d:15,z:1}];for(let i=0;i<n;i++){s.push({d:dm/1000*pc.I/60,z:5});if(i<n-1)s.push({d:2.5,z:1})}s.push({d:10,z:1});return s}
    case'R':{m=det.match(/(\d+) × 400/);const n=m?+m[1]:8;const s=[{d:15,z:1}];for(let i=0;i<n;i++){s.push({d:0.4*pc.R/60,z:5});if(i<n-1)s.push({d:2.2,z:1})}s.push({d:10,z:1});return s}
    case'cotes':{const s=[easy(Math.max(3,km-1),2)];for(let i=0;i<8;i++){s.push({d:0.33,z:5});s.push({d:1.2,z:1})}return s}
    case'HM':{m=det.match(/(\d+) × ([\d,]+) km/);const n=m?+m[1]:3,b=m?numFr(m[2]):3;const s=[{d:12,z:1}];for(let i=0;i<n;i++){s.push({d:b*pc.HM/60,z:3.6});if(i<n-1)s.push({d:2,z:1})}s.push({d:10,z:1});return s}
    case'M':{m=det.match(/, ([\d,]+) km à/);const q=m?numFr(m[1]):10;return[{d:12,z:1.5},{d:q*pc.M/60,z:3},{d:12,z:1.5}]}
    case'K10':case'K5':{m=det.match(/(\d+) × (\d) km/);const n=m?+m[1]:4,b=m?+m[2]:(type==='K10'?2:1);const s=[{d:15,z:1}];for(let i=0;i<n;i++){s.push({d:b*(type==='K10'?pc.K10:pc.K5)/60,z:type==='K10'?4.5:5});if(i<n-1)s.push({d:2,z:1})}s.push({d:10,z:1});return s}
    case'opener':{const s=[{d:25,z:2}];for(let i=0;i<4;i++){s.push({d:1,z:4});s.push({d:1,z:1})}return s}
    case'race':return[{d:10,z:1},{d:(w.goal.goalT||3600)/60,z:w.goal.dist>=42195?3.4:w.goal.dist>=21097?3.9:4.6}];
    default:return(d.parts||[]).map(p=>({d:p.min,z:p.hard?4:p.z==='Z1'?1:2}))}}
export function profileSvg(segs,h=40){if(!segs.length)return'<svg class="prof" viewBox="0 0 100 40" preserveAspectRatio="none"><line x1="0" y1="39" x2="100" y2="39" stroke="var(--line-2)" stroke-dasharray="2 3"/></svg>';
  const tot=d3.sum(segs,s=>s.d);let x=0;const out=segs.map((s,i)=>{const w=s.d/tot*100;const hh=Math.max(4,s.z/5*(h-2));const zc=Math.min(5,Math.max(1,Math.round(s.z)));const r=`<rect class="grow" style="--i:${i}" x="${x.toFixed(2)}" y="${(h-hh).toFixed(1)}" width="${Math.max(0.6,w-0.4).toFixed(2)}" height="${hh.toFixed(1)}" rx="0.8" fill="var(--z${zc})"/>`;x+=w;return r}).join('');
  return`<svg class="prof" viewBox="0 0 100 ${h}" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`}
export const ico=(t,cls='')=>`<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[t]||ICON.E}</svg>`;
export let PLAN_W=0,PLAN_D=null;
export const doneSet=()=>new Set(store.get('coach-done')||[]);
export const dayKey=(w,k)=>new Date(w.t+k*DAY).toISOString().slice(0,10);
export function trackSvg(frac){
  const W=320,H=180,r=58,cx1=100,cx2=220,cy=90;const lanes=[0,10,20];
  const path=o=>`M${cx1},${cy-r-o} L${cx2},${cy-r-o} A${r+o},${r+o} 0 0 1 ${cx2},${cy+r+o} L${cx1},${cy+r+o} A${r+o},${r+o} 0 0 1 ${cx1},${cy-r-o} Z`;
  return`<svg class="trk" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${path(10)}" fill="none" stroke="var(--tartan)" stroke-width="30" opacity=".95"/>${lanes.map(o=>`<path d="${path(o)}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.2"/>`).join('')}
  <path d="${path(10)}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" class="trk-done" pathLength="100" stroke-dasharray="${(frac*100).toFixed(1)} 100"/>
  <line x1="${cx1+40}" y1="${cy-r-25}" x2="${cx1+40}" y2="${cy-r+5}" stroke="#fff" stroke-width="3"/>
  <circle class="runner" r="8" fill="var(--ink)" stroke="#fff" stroke-width="3"><animateMotion dur="1.4s" fill="freeze" keyPoints="0;${frac.toFixed(3)}" keyTimes="0;1" calcMode="spline" keySplines=".2 .8 .2 1" path="M${cx1+40},${cy-r-10} L${cx2},${cy-r-10} A${r+10},${r+10} 0 0 1 ${cx2},${cy+r+10} L${cx1},${cy+r+10} A${r+10},${r+10} 0 0 1 ${cx1},${cy-r-10} L${cx1+40},${cy-r-10}"/></circle></svg>`}
export function raceDay(A,g){
  const D=g.dist,T=g.goalT,pace=T/(D/1000),w=A.p.weight;const hrs=T/3600;
  const marks=[];for(let k=5;k<D/1000;k+=5)marks.push(k);marks.push(D/1000);const half=D/2000;const cum=k=>PACE_ST==='neg'?(k<=half?k*pace*1.01:half*pace*1.01+(k-half)*pace*0.99):k*pace;const segP=k=>PACE_ST==='neg'?(k<=half?pace*1.01:pace*0.99):pace;
  const gels=[];if(hrs>1.25){const step=hrs>2.5?20:30;for(let m=30;m<T/60-12;m+=step)gels.push(m)}
  const carb=hrs>2.5?'60 à 90 g/h (mélange glucose + fructose)':hrs>1.25?'30 à 60 g/h':'pas indispensable : un rinçage de bouche avec une boisson sucrée suffit';
  const warm=D<=10000?'15 min de footing, gammes, puis 3 à 4 accélérations de 80 m à allure course. Termine 10 min avant le départ.':D<=21097.5?'10 min de footing très facile et 2 accélérations. Économise-toi.':'5 à 10 min de trottinement ou de marche active, pas plus : tout le reste se fait pendant les premiers kilomètres.';
  return`<div class="g12">
   <div class="card s6"><h3>Ton tableau de marche</h3><div class="seg" role="group" aria-label="Stratégie"><button type="button" data-pst="reg" aria-pressed="${PACE_ST==='reg'}">Régulière</button><button type="button" data-pst="neg" aria-pressed="${PACE_ST==='neg'}">Finir plus vite</button></div><p class="cap">${PACE_ST==='neg'?`1re moitié à ${fP(pace*1.01)}/km, 2e moitié à ${fP(pace*0.99)}/km : même temps final, départ plus prudent.`:`Allure régulière à ${fP(pace)}/km.`} Sur les efforts longs, une allure régulière ou légèrement accélérée en fin de course est la stratégie la plus efficace ${cite('abbiss2008')}. Idée reprise du PacePro de Garmin.</p>
    <div class="tw"><table><thead><tr><th>Point</th><th class="n">Allure</th><th class="n">Temps de passage</th><th class="n">Fourchette</th></tr></thead><tbody>${marks.map(k=>`<tr><td>${k===D/1000?'Arrivée':k+' km'}</td><td class="n">${fP(segP(k))}</td><td class="n"><b>${fT(cum(k))}</b></td><td class="n muted">${fT(cum(k)-2*k)} – ${fT(cum(k)+2*k)}</td></tr>`).join('')}</tbody></table></div></div>
   <div class="card s6"><h3>Carburant et caféine</h3>
    ${hrs>1.25?fuelSvg(T,gels):''}<div class="fuel">${gels.length?gels.map(m=>`<span class="gel"><b>${m}′</b><small>gel</small></span>`).join(''):'<span class="small muted">Pas de gel nécessaire sur cette durée.</span>'}</div>
    <ul class="tips"><li><b>Pendant</b> : ${carb} ${cite('jeukendrup2014')}.</li>
    <li><b>Caféine</b> : ${nf0.format(3*w)} à ${nf0.format(6*w)} mg environ 60 min avant le départ, seulement si testé à l’entraînement ${cite('guest2021')}.</li>
    ${hrs>1.5?`<li><b>Les 36 à 48 h avant</b> : charge glucidique de ${nf0.format(10*w)} à ${nf0.format(12*w)} g de glucides par jour (10 à 12 g/kg) ${cite('thomas2016')}.</li>`:''}
    <li><b>Échauffement</b> : ${warm}</li></ul></div>
   <div class="card s12"><h3>La dernière semaine</h3><div class="check">
    ${['Volume réduit, intensité gardée : ne rattrape aucune séance manquée '+cite('bosquet2007'),'Deux bonnes nuits avant la veille : la nuit d’avant compte moins '+cite('fullagar2015'),'Rien de nouveau le jour J : chaussures, gels, petit-déjeuner déjà testés','Petit-déjeuner riche en glucides 3 h avant le départ '+cite('thomas2016'),'Prépare tes affaires et ton tableau de marche la veille','Météo chaude : vise 2 à 3 % plus lent que prévu '+cite('ely2007','racinais2015')].map((t,i)=>`<label class="ck"><input type="checkbox" data-ck="${i}"><span>${t}</span></label>`).join('')}</div></div></div>`;
}
export function renderPlan(A){renderPlan0(A);runHooks('plan',A)}
export function renderPlan0(A){
  const P=A.plan;
  if(!P){$('#plan').innerHTML=`<div class="tabhead"><span class="eyebrow">Couloir 8</span><h2>Plan d’entraînement</h2></div><div class="card"><p>Ajoute au moins une course à venir dans l’onglet 7 · Objectifs : le plan se construit à partir de ta date et de ta distance.</p><button class="btn" type="button" id="goObj">Ajouter une échéance</button></div>`;$('#goObj').addEventListener('click',()=>selectTab('objectifs'));return}
  if(PLAN_W>=P.W.length)PLAN_W=0;
  const g=P.mains[0];const daysLeft=Math.ceil((g.t-A.today)/DAY);const done=doneSet();
  const allS=P.W.flatMap((w,i)=>w.days.map((d,k)=>({d,key:dayKey(w,k)}))).filter(x=>x.d.k!=='X'&&(x.d.km>0||x.d.min>0));const doneN=allS.filter(x=>done.has(x.key)).length;
  const e=g;
  const wNow=Math.max(0,P.W.findIndex(w=>A.today<w.t+7*DAY));const kmTot=d3.sum(P.W,w=>w.total);
  const kmFait=d3.sum((A.runs||[]).filter(r=>r.date>=P.W[0].t&&r.date<=A.today+DAY),r=>r.km||0);
  const tt=[g.tAmb,g.tPru].filter(Number.isFinite);const hm=t=>{const m=Math.round(t/60);return m>=60?`${Math.floor(m/60)}:${String(m%60).padStart(2,'0')}`:`${m} min`};const est=tt.length===2&&Math.round(Math.min(...tt)/60)!==Math.round(Math.max(...tt)/60)?`${hm(Math.min(...tt))}–${hm(Math.max(...tt))}`:hm(g.tReal||g.goalT);
  const typesUsed=[...new Set(P.W.flatMap(w=>w.days.map(sessType)))].filter(t=>t!=='X');
  $('#plan').innerHTML=`
  <div class="tabhead"><span class="eyebrow">Couloir 8</span><h2>Plan d’entraînement</h2>
  <p class="lede">${P.multi?`${P.W.length} semaines, de ${nf1.format(P.W[0].hours)} à ${nf1.format(d3.max(P.W,w=>w.hours))} h d’entraînement par semaine (natation, vélo, course), 80 % en endurance facile.`:`${P.W.length} semaines, ${P.nRuns} sorties par semaine, de ${nf0.format(P.W[0].total)} à ${nf0.format(d3.max(P.W,w=>w.total))} km.`} Touche une séance pour savoir pourquoi, comment et à quel ressenti la faire.</p></div>
  <div class="planhero phead">
    <div class="ph-row"><div class="ph-id"><span class="eyebrow">Objectif principal</span><div class="ph-name"><span translate="no">${nm(g.name||'')||DIST_LBL[g.dist]}</span></div>
      <div class="small"><span>${dFmt(g.t)}</span> · <span>dans ${daysLeft} jours</span> · <span>objectif ${fT(g.goalT)}</span>${P.multi?'':` · <span>${fP(g.goalT/(g.dist/1000))}/km</span>`}</div></div>
      <span class="bib" aria-hidden="true">${P.multi?esc(String(g.dist).split('-')[1].toUpperCase()):nf1.format(Math.round(g.dist/100)/10).replace(/[,.]0$/,'')}</span></div>
    <div class="ph-segs" role="img" aria-label="Semaines du plan">${P.W.map((w,k)=>`<i class="${k<wNow?'d':k===wNow?'c':''}${w.deload?' dl':''}"></i>`).join('')}</div>
    <div class="ph-kv"><div><small>Semaines</small><b class="mono">${Math.min(wNow+1,P.W.length)} / ${P.W.length}</b></div>${P.multi?`<div><small>Heures prévues</small><b class="mono">${nf0.format(d3.sum(P.W,w=>w.hours))} h</b></div>`:`<div><small>Km faits</small><b class="mono">${nf0.format(kmFait)} / ${nf0.format(kmTot)}</b></div>`}<div><small>Estimé</small><b class="mono">${est}</b></div></div>
    <div class="ph-foot">${e.target?chip(e.status==='hors de portée'?'bad':e.status==='ambitieux'?'warn':'ok',e.status==='hors de portée'?'temps visé hors de portée : plan sur '+fT(e.tReal):'temps visé '+e.status):chip('info','temps conseillé, réaliste')}
      ${e.pb?`<span class="small muted">Ton record : ${fT(e.pb.t)} (${dFmt(e.pb.date)})</span>`:''}<span class="small muted"><b>${doneN}</b> séance${doneN>1?'s':''} faite${doneN>1?'s':''} sur ${allS.length}</span><button type="button" class="btn ghost sm" id="editMain">Modifier l’objectif</button></div>
  </div>
  <div class="card" id="wkCard"><div class="wk-head"><h3>Semaine par semaine</h3><div class="wk-chips" role="tablist">${P.W.map((w,i)=>`<button type="button" class="wk-chip${i===PLAN_W?' on':''}" data-wk="${i}" style="--c:var(${PH[w.phase].c})">S${i+1}</button>`).join('')}</div></div>
    <div id="wkView"></div></div>
  <div class="pmode low"><div class="seg" role="group" aria-label="Mode du plan"><button type="button" data-pmode="static" aria-pressed="${!P.dynamic}">Plan statique</button><button type="button" data-pmode="dynamic" aria-pressed="${!!P.dynamic}">Plan dynamique</button></div>
    <p class="small muted">${P.dynamic?'Le plan s’ajuste chaque jour à tes séances, ta récupération et ta fatigue. Chaque changement est marqué ↻ et expliqué.':'Le plan reste tel qu’il a été construit. En mode dynamique, il s’ajusterait à tes séances, ta récupération et ta fatigue.'}</p></div>
  ${repriseCardHtml(P,A.today)}
  <div class="low">${bilanCardHtml(P)}${weatherLogHtml(P)}${P.dynamic?adjLogHtml(P.log||[]):''}</div>
  <div class="tools"><button type="button" class="btn ghost" id="icsBtn">Ajouter le plan à mon agenda (.ics)</button><span class="small muted" id="icsMsg">Toutes les séances à venir, dans l’agenda de ton téléphone. Fonctionne depuis l’appli installée ou le fichier autonome.</span></div>
  <div class="low">
  <div class="ribbon" role="img" aria-label="Phases du plan">${P.W.map((w,i)=>`<i class="grow-x" style="--i:${i};background:var(${PH[w.phase].c})${w.deload?';opacity:.6':''}" title="S${i+1} · ${w.phase}"></i>`).join('')}</div>
  <div class="phx">${[...new Set(P.W.map(w=>w.phase))].map(ph=>`<div><span class="sw" style="background:var(${PH[ph].c})"></span><b>${ph[0].toUpperCase()+ph.slice(1)}</b><p class="small">${PHX[ph]}</p></div>`).join('')}</div>
  <div class="g12">
    <div class="card s8"><h3>Volume par semaine</h3><p class="cap">Chaque barre est une semaine, colorée selon sa phase. Les creux sont les semaines allégées et l’affûtage.</p><div class="chart" id="chPlanVol"></div></div>
    <div class="card s4"><h3>Sortie longue</h3><p class="cap">Elle grandit par petites marches : jamais plus de 10 % au-dessus de la plus longue du mois ${cite('frandsen2025')}.</p><div class="chart" id="chPlanLong"></div></div>
    ${(()=>{const F=futureForm(A);if(!F)return'';A.ff=F;const best=A.lab&&A.lab.tsbBest;return`<div class="card s12"><h3>Ta forme jusqu’au jour J</h3><p class="cap">Si tu suis le plan, voici comment évoluent ta forme de fond (bleu) et ta fraîcheur (rouge). Même calcul que l’onglet Stats ${cite('banister1991')}, avec une charge estimée par kilomètre d’après tes 12 dernières semaines. Idée reprise de TrainingPeaks et intervals.icu ${cite('tool-intervals')}.</p>
      ${F.raceTsb!=null?`<p><b>Fraîcheur prévue le jour J : ${(F.raceTsb>=0?'+':'')+nf0.format(F.raceTsb)}</b>${best?` · tes meilleures courses sont arrivées autour de ${(best[1]>=0?'+':'')+nf0.format(best[1])}${F.raceTsb>best[2]+10?' : le plan t’amène plus frais que d’habitude, l’affûtage est plus marqué que ceux que tu as faits jusqu’ici':F.raceTsb<best[0]-10?' : le plan t’amène moins frais que d’habitude':''}.`:'. Une fraîcheur entre +5 et +25 correspond en général à un bon affûtage.'}</p>`:''}<div class="chart" id="chPlanForm"></div></div>`})()}
  </div>
  <div class="tabhead"><span class="eyebrow">Mode d’emploi</span><h2>Les séances expliquées</h2><p class="lede">Chaque profil montre la séance dans le temps : la hauteur et la couleur indiquent l’intensité, de Z1 (bleu clair) à Z5 (rouge).</p></div>
  <div class="lib">${typesUsed.map(t=>{const s=SESS[t];const ex=P.W.flatMap(w=>w.days.map(d=>({d,w}))).find(x=>sessType(x.d)===t);return`<article class="libc"><div class="libh">${ico(t)}<h3>${s.n}</h3></div>${ex?profileSvg(sessProfile(ex.d,t,ex.w)):''}<p><b>Pourquoi.</b> ${s.pq}</p><p><b>Comment.</b> ${s.cm}</p><p><b>Ressenti.</b> ${s.rs}</p><p class="tipc"><b>Conseil.</b> ${s.cs}</p><span class="small muted">Sources ${cite(...s.src)}</span></article>`}).join('')}</div>
  <div class="tabhead"><span class="eyebrow">Jour J · ${dFmt(g.t)}</span><h2>Jour de course</h2></div>
  ${raceDay(A,g)}
  <div class="tabhead"><span class="eyebrow">Au quotidien</span><h2>Conseils du coach</h2></div>
  <div class="lib">
    <article class="libc"><div class="libh">${ico('X')}<h3>Sommeil</h3></div><p>Le manque de sommeil dégrade l’endurance et rend l’effort plus pénible ${cite('fullagar2015')}. Pendant les semaines chargées, protège tes nuits avant tout.</p></article>
    <article class="libc"><div class="libh">${ico('L')}<h3>Protéines et énergie</h3></div><p>Vise ${nf0.format(1.2*A.p.weight)} à ${nf0.format(2*A.p.weight)} g de protéines par jour (1,2 à 2 g/kg), répartis sur les repas, et mange assez les jours de grosse séance ${cite('thomas2016','mountjoy2023')}.</p></article>
    <article class="libc"><div class="libh">${ico('cotes')}<h3>Renforcement</h3></div><p>Deux séances de 30 à 40 min par semaine : squat, fentes, mollets, gainage, quelques sauts. L’économie de course progresse sans un kilomètre de plus ${cite('blagrove2018')}.</p></article>
    <article class="libc"><div class="libh">${ico('T')}<h3>Éviter la blessure</h3></div><p>Ne dépasse jamais de plus de 10 % ta plus longue sortie des 30 derniers jours ${cite('frandsen2025')}. Alterne deux paires de chaussures ${cite('malisoux2015')}.</p></article>
    <article class="libc"><div class="libh">${ico('rec')}<h3>Adapter le plan</h3></div><p>Fatigue qui dure, cœur de repos plus haut que d’habitude, sommeil perturbé : remplace la séance dure par un footing. Mesurer la VFC le matin aide à décider ${cite('vesterinen2016','buchheit2014')}.</p></article>
    <article class="libc"><div class="libh">${ico('I')}<h3>Chaleur</h3></div><p>Par forte chaleur, cours au cœur plutôt qu’à l’allure, et hydrate-toi davantage. Avant une course chaude, 10 à 14 jours d’acclimatation ${cite('racinais2015')}.</p></article>
  </div>
  <div class="card"><h3>Les règles qui construisent ce plan</h3><ul style="margin:0;padding-left:1.1rem;display:flex;flex-direction:column;gap:4px">
    ${PHILO==='volume'?`<li><b>Philosophie « kilomètres d’abord »</b> : volume plus élevé, une seule séance dure par semaine, une sortie moyenne-longue en milieu de semaine, footings du matin au-delà de 100 km ${cite('pfitzinger2019','casado2022','vickers2016')}.</li>`:''}
    <li>Environ 80 % du temps sous le premier seuil ${cite('seiler2010','haugen2022','casado2022')}.</li>
    <li>Volume de qualité plafonné (seuil ≤ 10 %, VO2max ≤ 8 %, vitesse ≤ 5 %, allure marathon ≤ 20 %) et allures tirées de ta forme actuelle ${cite('daniels')}.</li>
    <li>Sortie longue ≤ 25–30 % du volume et jamais plus de 10 % au-dessus de la plus longue des 30 jours précédents ${cite('daniels','frandsen2025')}.</li>
    <li>Affûtage : volume −30 % puis −50 %, intensité gardée ${cite('bosquet2007','mujika2003')}.</li>
    <li>Règles de terrain, sans étude dédiée : semaine allégée toutes les 4 semaines, hausse du volume ≤ 7 % par semaine, 1 à 2 semaines de récupération après un objectif.</li></ul></div>
  </div>
  <p class="note low">Ce plan est un cadre construit à partir de méthodes publiées et de tes données, pas une prescription médicale. Douleur qui persiste, maladie ou fatigue anormale : on allège, et on consulte si besoin.</p>`;
  renderWeek(A);
  {const gi=GOALS.findIndex(x=>x.date===g.date&&+x.dist===+g.dist);const em=$('#editMain');if(em){if(gi<0)em.hidden=true;else em.addEventListener('click',()=>editGoal(A,gi))}}
  document.querySelectorAll('#plan [data-pmode]').forEach(b=>b.addEventListener('click',()=>{if(planMode()===b.dataset.pmode)return;store.set('coach-plan-mode',b.dataset.pmode);refreshPlan(A)}));
  $('#icsBtn').addEventListener('click',()=>{const ok=downloadText('plan-carnet-de-coach.ics',planIcs(A),'text/calendar');$('#icsMsg').textContent=ok?'Fichier créé : ouvre-le pour ajouter les séances à ton agenda. Si rien ne se passe ici, utilise l’appli installée ou le fichier autonome.':'Le téléchargement est bloqué ici : utilise l’appli installée ou le fichier autonome.'});
  document.querySelectorAll('#plan [data-pst]').forEach(b=>b.addEventListener('click',()=>{__set_PACE_ST(b.dataset.pst);const y=window.scrollY;renderPlan(A);insertClair('plan',A);CHARTS.plan(A);requestAnimationFrame(()=>window.scrollTo(0,y))}));
  document.querySelectorAll('#plan [data-wk]').forEach(b=>b.addEventListener('click',()=>{PLAN_W=+b.dataset.wk;PLAN_D=null;document.querySelectorAll('#plan .wk-chip').forEach(c=>c.classList.toggle('on',c===b));renderWeek(A)}));
  const cks=new Set(store.get('coach-ck')||[]);document.querySelectorAll('#plan [data-ck]').forEach(c=>{c.checked=cks.has(c.dataset.ck);c.addEventListener('change',()=>{c.checked?cks.add(c.dataset.ck):cks.delete(c.dataset.ck);store.set('coach-ck',[...cks])})});
}
const jourNom=k=>new Date(Date.UTC(2024,0,1+k)).toLocaleDateString(LOCS[LANG],{weekday:'long',timeZone:'UTC'});
/** Face visible de la carte avant qu'elle ne se retourne : le jour, la séance et son profil, en grand. */
function faceAvant(s,w){return`<div class="cf-front"><div class="tl-top"><span class="dow">${DOW[s.k]} ${new Date(w.t+s.k*DAY).getUTCDate()}</span>${ico(s.t)}</div><div class="cf-ft">${s.t==='X'?'Repos':SESS[s.t].n}</div><div class="cf-fk">${s.d.km?nf1.format(s.d.km+(s.d.dbl||0)):'—'}<small>${s.d.km?' km':''}</small></div>${profileSvg(sessProfile(s.d,s.t,w),64)}</div>`}
/** Dos de la carte : le détail de la séance, et de quoi changer de jour. */
function dosCarte(s,w,ord){const mobile=s.d0.k!=='R';return`<div class="libh">${ico(s.t)}<h3>${DOW[s.k]} · ${esc(s.d.title)}</h3></div>
     ${s.d.adj?adjBoxHtml(s.d.adj):''}${detHtml(s.d)}${s.d.piste?'<p class="small muted"><span>Sur la piste, un tour fait 400 m (couloir 1). Le temps au tour te sert de repère : vise la régularité plutôt qu’un premier tour trop rapide.</span></p>':''}${(s.d.notes||[]).length?`<p class="det">${s.d.notes.map(n=>`<span>${esc(n)}</span>`).join(' ')}</p>`:''}${s.d.dbl?`<p><b>+ footing du matin</b> ${nf1.format(s.d.dbl)} km très facile.</p>`:''}${s.d.strength?strengthDayHtml(w,s.src):''}
     ${profileSvg(sessProfile(s.d,s.t,w),56)}
     <div class="dgrid"><div><b>Pourquoi</b><p>${SESS[s.t].pq}</p></div><div><b>Comment</b><p>${SESS[s.t].cm}</p></div><div><b>Ressenti</b><p>${SESS[s.t].rs}</p></div><div><b>Conseil</b><p>${SESS[s.t].cs}</p></div></div>
     <span class="small muted">Sources ${cite(...SESS[s.t].src)}</span>
     ${mobile?`<div class="mvbar"><span class="small"><b>Changer de jour</b></span><div class="mvdays">${DOW.map((n,k)=>`<button type="button" class="mv" data-mv="${k}" ${k===s.k||w.days[ord[k]].k==='R'?'disabled':''}>${n}</button>`).join('')}</div></div>`:''}
     ${s.d0.k!=='R'&&s.d0.k!=='X'?`<div class="swapbar">${s.d.swap?`<span class="small"><b>Séance adaptée.</b></span><button type="button" class="btn ghost sm" data-swap="">Rétablir la séance prévue</button>`:`<span class="small"><b>Pas en forme aujourd’hui ?</b></span>${Object.entries(SWAP).map(([k,o])=>`<button type="button" class="btn ghost sm" data-swap="${k}">${o.l}</button>`).join('')}`}</div>`:''}`}
/** Échange deux jours de la semaine ; les cartes glissent vers leur nouvelle place. */
function deplacer(A,w,de,vers){const avant=new Map([...document.querySelectorAll('#wkView .tile')].map(t=>[t.dataset.src,t.getBoundingClientRect()]));
  fixerOrdre(w,echanger(ordreDe(w),de,vers));renderWeek(A);
  document.querySelectorAll('#wkView .tile').forEach(t=>{const a=avant.get(t.dataset.src);if(!a||!t.animate)return;const b=t.getBoundingClientRect();const dx=a.left-b.left,dy=a.top-b.top;if(dx||dy)t.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:380,easing:'cubic-bezier(.2,.8,.2,1)'})});
  runHooks('plan',A)}
/** Un bouton du dos de la carte : changer de jour, adapter la séance, voir le renforcement. */
async function agir(A,w,s,el,c){
  if(el.hasAttribute('data-mv')){const vers=+el.dataset.mv;await c.fermer();deplacer(A,w,s.k,vers);return}
  if(el.hasAttribute('data-swap')){const m=swaps();if(el.dataset.swap)m[s.key]=el.dataset.swap;else delete m[s.key];store.set('coach-swap',m);await c.fermer();renderWeek(A);runHooks('plan',A);return}
  if(el.hasAttribute('data-gorenfo')){await c.fermer();selectTab('renfo');window.scrollTo({top:0,behavior:'smooth'})}}
export function renderWeek(A){
  const P=A.plan,w=P.W[PLAN_W],i=PLAN_W;const done=doneSet();const ph=PH[w.phase];
  const sw=swaps();const ord=ordreDe(w);const sess=ord.map((src,k)=>{const d0=w.days[src];const key=dayKey(w,src);const d=sw[key]&&SWAP[sw[key]]?SWAP[sw[key]].f(d0):d0;return{d,d0,k,src,t:sessType(d),key}});const real=sess.filter(s=>s.t!=='X'&&(s.d.km>0||s.d.min>0));const dn=real.filter(s=>done.has(s.key)).length;
  const qkm=d3.sum(sess.filter(s=>!['E','rec','L','MLR','X'].includes(s.t)),s=>s.d.km),ekm=w.total-qkm;
  // multisport : temps facile / intense par sport ; sortie longue à vélo et course longue le week-end se suivent volontairement
  const qmin=P.multi?d3.sum(sess,s=>d3.sum(s.d.parts||[],x=>x.hard?x.min:0)):0,emin=P.multi?d3.sum(sess,s=>s.d.min||0)-qmin:0;
  const durs=P.multi?[]:dursVoisins(sess.map(s=>s.d.k),IDENTITE);
  const kmJ=new Map();for(const r of A.runs||[]){const k=new Date(r.date).toISOString().slice(0,10);kmJ.set(k,(kmJ.get(k)||0)+(r.km||0))}
  const auj=new Date(A.today).toISOString().slice(0,10);
  const jourDe=s=>dayKey(w,s.k);
  // plan multisport : minutes faites par sport ce jour-là (vélo et natation lus sur la montre)
  const minJ=P.multi||P.mix?minutesParJour(A.other||[],A.runs||[]):new Map();
  for(const s of sess){s.f=famille(s.t);s.c=s.t==='X'?'a-venir':s.d.sport&&s.d.sport!=='run'?conformite({prevuKm:s.d.min||0,faitKm:minutesPour(s.d.sport,minJ.get(jourDe(s))),coche:done.has(s.key),passe:jourDe(s)<auj}):conformite({prevuKm:s.d.km||0,faitKm:kmJ.get(jourDe(s))??null,coche:done.has(s.key),passe:jourDe(s)<auj})}
  const ST={conforme:'✓ Faite comme prévu','a-cote':'≈ À côté du plan',manquee:'✗ Manquée'};
  $('#wkView').innerHTML=`
   <div class="wk-top"><div><span class="eyebrow">Semaine ${i+1} · ${dFmt(w.t).replace(/ \d{4}$/,'')} → ${dFmt(w.t+6*DAY)}</span>
     <div class="wk-title"><span class="chip info" style="color:var(${ph.c})">${w.phase}${w.deload?' · allégée':''}</span>${w.minor?chip('warn','course '+(w.minor.prio||'B')):''}<b class="mono">${w.hours!=null?`${nf1.format(w.hours)} h`:`${nf0.format(w.total)} km`}</b></div>
     <p class="small">${(P.multi&&PHXM[w.phase])||PHX[w.phase]}${w.deload?' Semaine allégée : on absorbe le travail des semaines précédentes.':''}</p>
     <div class="split"><i style="flex:${(P.multi?emin:ekm).toFixed(1)};background:var(--z2)"></i><i style="flex:${Math.max(0.01,P.multi?qmin:qkm).toFixed(1)};background:var(--z4)"></i></div>
     <div class="small muted">${P.multi?`<span>${nf0.format(emin)} min faciles</span> · <span>${nf0.format(qmin)} min intenses</span>`:`${nf0.format(ekm)} km faciles · ${nf0.format(qkm)} km de qualité`}</div></div>
     <div class="ring" style="--p:${real.length?dn/real.length*100:0}"><b>${dn}/${real.length}</b><small>faites</small></div></div>
   <div class="wstrip">${sess.map(s=>`<button type="button" class="ws-d${jourDe(s)===auj?' now':''}" data-ws="${s.k}"><span>${DOW[s.k]}</span><b class="mono">${new Date(w.t+s.k*DAY).getUTCDate()}</b><i class="f-${s.f}"></i></button>`).join('')}</div>
   <div class="tiles">${sess.map(s=>`<div class="tile t-${s.t} f-${s.f} cf-${s.c}${done.has(s.key)?' done':''}${s.d.swap?' swapped':''}${s.d.adj?' adj':''}" data-slot="${s.k}" data-src="${s.src}" role="button" tabindex="0" style="--i:${s.k}">
      ${s.d0.k!=='R'?`<button type="button" class="tl-grip" aria-label="Déplacer cette séance" title="Déplacer cette séance" tabindex="-1"><i></i><i></i><i></i><i></i><i></i><i></i></button>`:''}
      <div class="tl-top"><span class="dow">${DOW[s.k]} ${new Date(w.t+s.k*DAY).getUTCDate()}</span>${s.d.strength?'<span class="tl-rf" title="Renforcement">▮▮</span>':''}${s.d.adj?'<span class="tl-adj" title="Ajustée par le plan dynamique">↻</span>':''}${ico(s.t)}</div>
      <div class="tl-t">${s.t==='X'?'Repos':SESS[s.t].n}</div>${s.d.piste?'<span class="tl-piste">piste</span>':''}${ST[s.c]?`<span class="tl-st"><span>${ST[s.c]}</span></span>`:''}
      <div class="tl-km">${s.d.sport&&s.d.sport!=='run'&&s.d.min?nf0.format(s.d.min):s.d.km?nf1.format(s.d.km+(s.d.dbl||0)):'—'}<small>${s.d.sport&&s.d.sport!=='run'&&s.d.min?' min':s.d.km?' km':''}</small></div>
      ${profileSvg(sessProfile(s.d,s.t,w))}
      <div class="tl-z">${s.d.z||''}</div>
      ${s.t!=='X'&&s.d.km?`<label class="tl-done" onclick="event.stopPropagation()"><input type="checkbox" data-done="${s.key}" ${done.has(s.key)?'checked':''}><span>Fait</span></label>`:''}</div>`).join('')}</div>
   ${durs.length?`<p class="small wk-warn"><span>Deux séances dures se suivent :</span> <b translate="no">${durs.map(([x,y])=>jourNom(x)+' · '+jourNom(y)).join(', ')}</b>. <span>Un jour facile entre les deux aide à récupérer.</span></p>`:''}
   ${!estIdentite(ord)?`<div class="ordre-bar"><button type="button" class="btn ghost sm" data-ordre-reset>Remettre l’ordre prévu</button></div>`:''}
   <p class="small muted wk-hint"><span>Touche une séance pour la retourner. Glisse la poignée pour changer de jour.</span></p>`;
  const tuiles=document.querySelector('#wkView .tiles');
  glisser(tuiles,{cartes:'.tile',peut:(de,vers)=>de!==vers&&sess[de].d0.k!=='R'&&sess[vers].d0.k!=='R',onDepose:(de,vers)=>deplacer(A,w,de,vers)});
  document.querySelectorAll('#wkView .tile').forEach(t=>{const go=()=>{const x=sess[+t.dataset.slot];const c=ouvrirCarte({de:t,avant:faceAvant(x,w),dos:dosCarte(x,w,ord),classe:'t-'+x.t,onAction:el=>agir(A,w,x,el,c)})};t.addEventListener('click',go);t.addEventListener('keydown',e=>{if(e.target!==t)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}})});
  document.querySelectorAll('#wkView [data-ws]').forEach(b=>b.addEventListener('click',()=>{const t=document.querySelector(`#wkView .tile[data-slot="${b.dataset.ws}"]`);if(!t)return;t.scrollIntoView({behavior:'smooth',block:'center'});t.classList.remove('flash');void t.offsetWidth;t.classList.add('flash')}));
  const rz=document.querySelector('#wkView [data-ordre-reset]');if(rz)rz.addEventListener('click',()=>{fixerOrdre(w,[...IDENTITE]);renderWeek(A);runHooks('plan',A)});
  document.querySelectorAll('#wkView [data-done]').forEach(c=>c.addEventListener('change',()=>{const s=doneSet();c.checked?s.add(c.dataset.done):s.delete(c.dataset.done);store.set('coach-done',[...s]);renderWeek(A);}));
}


export function timeline(el,A){
  const P=A.plan;if(!P){el.innerHTML='';return}
  const h=300;const {svg,tip,W}=frame(el,h);const m={t:58,r:34,b:26,l:46}; // marge droite : le dernier mois de l'axe (« janv. 2027 ») ne doit pas être coupé
  const t0=P.W[0].t,t1=P.W[P.W.length-1].t+7*DAY;const xs=d3.scaleUtc([t0,t1],[m.l,W-m.r]);
  const bandY=m.t,bandH=26;const ys=d3.scaleLinear([0,d3.max(P.W,w=>w.total)*1.1],[h-m.b,bandY+bandH+14]).nice();
  const pat=svg.append('defs').append('pattern').attr('id','hatch').attr('patternUnits','userSpaceOnUse').attr('width',6).attr('height',6).attr('patternTransform','rotate(45)');pat.append('rect').attr('width',2).attr('height',6).attr('fill',css('--ink')).attr('opacity',.35);
  svg.append('g').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(4).tickFormat(v=>`${nf0.format(v)} km`).tickSize(-(W-m.l-m.r))).call(axisStyle).call(g=>g.select('.domain').remove());
  svg.append('g').attr('transform',`translate(0,${h-m.b})`).call(d3.axisBottom(xs).ticks(Math.max(3,Math.floor(W/110))).tickFormat(d=>mFmt(d)).tickSizeOuter(0)).call(axisStyle);
  P.W.forEach(w=>{const x0=xs(w.t),x1=xs(w.t+7*DAY);const c=css(PH[w.phase].c);
    svg.append('rect').attr('x',x0).attr('y',bandY).attr('width',Math.max(1,x1-x0-1)).attr('height',bandH).attr('fill',c);
    if(w.deload)svg.append('rect').attr('x',x0).attr('y',bandY).attr('width',Math.max(1,x1-x0-1)).attr('height',bandH).attr('fill','url(#hatch)');
    const bw=Math.max(2,(x1-x0)*0.7);svg.append('rect').attr('x',x0+(x1-x0-bw)/2).attr('y',ys(w.total)).attr('width',bw).attr('height',ys(0)-ys(w.total)).attr('rx',2).attr('fill',c).attr('opacity',.85);
    svg.append('rect').attr('x',x0).attr('y',bandY).attr('width',x1-x0).attr('height',h-m.b-bandY).attr('fill','transparent')
      .on('pointerenter',()=>showTip(tip,el,x1,bandY+bandH+10,`<div class="t">Semaine du ${esc(dFmt(w.t))}</div><div>${esc(w.phase)}${w.deload?' · allégée':''}</div><div>${w.hours!=null?`${nf1.format(w.hours)} h`:`${nf0.format(w.total)} km`}</div>`)).on('pointerleave',()=>tip.style('display','none'))});
  const tx=xs(A.today);svg.append('line').attr('x1',tx).attr('x2',tx).attr('y1',bandY-6).attr('y2',h-m.b).attr('stroke',css('--ink')).attr('stroke-width',1.5);
  svg.append('text').attr('x',tx+4).attr('y',bandY-8).text('aujourd’hui');
  let lastX=-1e9,row=0;
  P.G.forEach(g=>{const x=xs(g.t);row=x-lastX<90?(row+1)%2:0;lastX=x;const y=14+row*18;
    svg.append('line').attr('x1',x).attr('x2',x).attr('y1',y+4).attr('y2',h-m.b).attr('stroke',css(g.prio==='A'?'--tartan':'--ink-2')).attr('stroke-width',g.prio==='A'?2:1).attr('stroke-dasharray',g.prio==='A'?null:'3 3');
    // un objectif près du bord droit : le drapeau regarde à gauche et le nom s'écrit avant la ligne, pour ne pas être coupé
    const lbl=`${DIST_LBL[g.dist]} · ${g.prio}`;const gauche=x+11+lbl.length*8.4>W-4;
    svg.append('path').attr('d',gauche?`M${x},${y-6}l-9,4l9,4z`:`M${x},${y-6}l9,4l-9,4z`).attr('fill',css(g.prio==='A'?'--tartan':'--ink-2'));
    svg.append('text').attr('x',gauche?x-11:x+11).attr('y',y+3).attr('text-anchor',gauche?'end':'start').style('font-family','var(--f-display)').style('font-weight',700).style('font-size','13px').style('fill','var(--ink)').text(lbl)});
}
export function countUp(el,v){const reduce=window.__quiet||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);if(reduce){el.textContent=nf1.format(v);return}const t0=performance.now(),from=Math.max(0,v-12);const step=now=>{const k=Math.min(1,(now-t0)/1100);const e=1-Math.pow(1-k,3);el.textContent=nf1.format(from+(v-from)*e);if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
export function heroLine(A){const t=A.tsb;const g=A.plan&&A.plan.mains[0];return`Équivalent calculé de ton niveau : <b>${fT(A.eq[21097.5])}</b> au semi. ${t>=5?'Tu es frais, prêt à courir vite.':t>=-10?'Forme et fatigue en équilibre.':'En pleine charge d’entraînement.'}${g?` Objectif : <b>${DIST_LBL[g.dist]}</b> dans ${Math.ceil((g.t-A.today)/(7*DAY))} semaines.`:''}`}
export function drawTrack(){const svg=$('#trackSvg');if(!svg)return;const box=svg.parentNode;const W=box.clientWidth,H=box.clientHeight;if(!W||!H)return;svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const lanes=7,lw=Math.max(30,Math.min(56,H/8.5)),cy=-H*0.35,cx=W*0.80,base=H-14;let h='';
  for(let k=0;k<=lanes;k++){const y=base-k*lw,r=y-cy;if(r<10)continue;h+=`<path d="M-10,${y.toFixed(1)} L${cx.toFixed(1)},${y.toFixed(1)} A${r.toFixed(1)},${r.toFixed(1)} 0 0 0 ${(cx+r).toFixed(1)},${cy.toFixed(1)}"/>`}
  const sx=cx-6;h+=`<path class="start" d="M${sx},${base} L${sx},${base-lanes*lw}"/>`;
  svg.innerHTML=h;svg.querySelectorAll('path').forEach(p=>{try{p.style.setProperty('--len',Math.ceil(p.getTotalLength()))}catch(e){}})}
(function(){const sc=$('#scene'),hero=$('#hero');if(!sc||!hero)return;const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;if(reduce){sc.querySelectorAll('animateMotion').forEach(a=>a.remove());return}const st=sc.querySelector('.stage');
  hero.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const r=hero.getBoundingClientRect();const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;sc.classList.add('live');st.style.setProperty('--rz',(-22+x*22).toFixed(1)+'deg');st.style.setProperty('--rx',(57-y*12).toFixed(1)+'deg')});
  hero.addEventListener('pointerleave',()=>{sc.classList.remove('live');st.style.removeProperty('--rz');st.style.removeProperty('--rx')})})();

/* ---- plan dynamique : ce qui a changé et pourquoi */
const ADJ_LBL={'manquée':'séance manquée','trop facile':'trop facile','trop dure':'trop dure','récupération':'récupération','fatigue':'fatigue','régularité':'régularité','bilan':'ton bilan','météo':'météo','reprise':'reprise','douleur':'douleur','altitude':'altitude','voyage':'décalage horaire','surplus':'surplus','cycle':'cycle'};
// chaque morceau dans son élément : la traduction se fait morceau par morceau
const partsHtml=ps=>(ps||[]).map(p=>typeof p==='string'?`<span>${esc(p)}</span>`:`<b>${esc(p.b)}</b>`).join(' ');
export function adjBoxHtml(adj){return`<div class="adjbox"><b>↻ ${adj.every(a=>a.rule==='bilan')?'Adaptée à ton bilan':adj.every(a=>a.rule==='météo')?'Adaptée à la météo':adj.every(a=>a.rule==='reprise'||a.rule==='douleur')?'Adaptée à ta reprise':adj.every(a=>a.rule==='altitude'||a.rule==='voyage')?'Adaptée à ton voyage':'Ajustée par le plan dynamique'}</b>${adj.map(a=>`<p><span class="chip info">${ADJ_LBL[a.rule]||a.rule}</span> ${partsHtml(a.parts)} ${cite(...a.src)}</p>${a.from&&a.from.title?`<p class="small muted"><span>Prévu au départ :</span> <b>${esc(a.from.title)}</b>${a.from.km?`<span>, ${nf1.format(a.from.km)} km.</span>`:''}</p>`:''}`).join('')}</div>`}
export function adjLogHtml(log){
  if(!log.length)return`<div class="card adjlog"><h3>Plan dynamique</h3><p class="cap">Rien à changer pour l’instant : ta récupération, ta fatigue et tes dernières séances sont dans la norme. Le plan reste celui prévu.</p></div>`;
  return`<div class="card adjlog"><h3>Ce que le plan dynamique a changé</h3><ul>${log.map(l=>`<li><span class="mono small">${dFmt(Date.parse(l.date))}</span><span class="chip ${l.rule==='trop facile'?'ok':l.rule==='manquée'?'info':'warn'}">${ADJ_LBL[l.rule]||l.rule}</span><span>${partsHtml(l.parts)} ${cite(...l.src)}</span></li>`).join('')}</ul><p class="small muted">Tu peux revenir au plan statique à tout moment : rien n’est perdu.</p></div>`}

/** Ce que ton bilan change dans le plan, et les signaux de santé à ne pas ignorer. */
export function bilanCardHtml(P){const L=P.bilanLog||[],F=P.flags||[];if(!L.length&&!F.length)return'';
  const lvl={medical:'bad',warn:'warn',info:'info'},lbl={medical:'santé',warn:'attention',info:'conseil'};
  return`<div class="card adjlog bilanlog"><h3>Adapté à ton bilan</h3><ul>${F.map(f=>`<li><span class="chip ${lvl[f.level]}">${lbl[f.level]}</span><span>${partsHtml(f.parts)} ${cite(...f.src)}</span></li>`).join('')}${L.map(l=>`<li><span class="chip info">ton bilan</span><span>${partsHtml(l.parts)} ${cite(...l.src)}</span></li>`).join('')}</ul><p class="small muted"><span>Tu peux modifier tes réponses à tout moment dans ton bilan.</span> <button type="button" class="linklike" data-gobilan>Ouvrir mon bilan</button></p></div>`}

/** Séances de la semaine adaptées aux prévisions (chaleur, vent). */
export function weatherLogHtml(P){const L=P.wxLog||[];if(!L.length)return'';
  return`<div class="card adjlog bilanlog wxlog"><h3>Adapté à la météo</h3><ul>${L.map(l=>`<li><span class="mono small">${dFmt(Date.parse(l.date))}</span><span class="chip warn">météo</span><span>${partsHtml(l.parts)} ${cite(...l.src)}</span></li>`).join('')}</ul></div>`}
