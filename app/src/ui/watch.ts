// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { cite } from '../core/sources';
import { DAY, dFmt, esc, nf0, nf1, nf2, pc } from '../core/util';
import { chip } from './render';

/* =====================================================================
   DONNÉES DE LA MONTRE : VFC nocturne et FC de repos (Garmin, COROS)
   Méthode : moyenne glissante sur 7 jours du logarithme de la VFC, comparée à une
   « zone normale » = moyenne ± 0,5 écart-type des 28 à 60 jours précédents (Vesterinen 2016, Plews 2013).
   ===================================================================== */
export function hrvAnalysis(A){const W=(A.wellness||[]).filter(d=>d&&d.date);if(!W.length)return null;
  const byDate=new Map(W.map(d=>[d.date,d]));const days=[];for(let t=A.today-59*DAY;t<=A.today;t+=DAY){const k=new Date(t).toISOString().slice(0,10);days.push({t,k,...(byDate.get(k)||{})})}
  const hv=days.filter(d=>d.hrv>0);const rh=days.filter(d=>d.restingHr>0);
  const out={days,nHrv:hv.length,nRhr:rh.length};
  if(hv.length>=14){
    const ln=d=>Math.log(d.hrv);const last7=hv.filter(d=>d.t>A.today-7*DAY);const base=hv.filter(d=>d.t<=A.today-7*DAY);
    const roll=days.map((d,i)=>{const w=days.slice(Math.max(0,i-6),i+1).filter(x=>x.hrv>0);return w.length>=3?Math.exp(d3.mean(w,ln)):null});
    if(last7.length>=3&&base.length>=10){const m=d3.mean(base,ln),sd=d3.deviation(base,ln)||0;const cur=d3.mean(last7,ln);
      out.hrv={now:Math.exp(cur),last:hv[hv.length-1].hrv,lastDate:hv[hv.length-1].t,lo:Math.exp(m-0.5*sd),hi:Math.exp(m+0.5*sd),base:Math.exp(m),
        state:cur<m-0.5*sd?'low':cur>m+0.5*sd?'high':'ok',roll}}}
  if(rh.length>=10){const last7=rh.filter(d=>d.t>A.today-7*DAY);const base=rh.filter(d=>d.t<=A.today-7*DAY);
    if(last7.length>=3&&base.length>=7)out.rhr={now:d3.mean(last7,d=>d.restingHr),base:d3.mean(base,d=>d.restingHr),last:rh[rh.length-1].restingHr}}
  const sl=days.filter(d=>d.sleepH>0&&d.t>A.today-7*DAY);if(sl.length>=3)out.sleep={h:d3.mean(sl,d=>d.sleepH),score:d3.mean(sl.filter(d=>d.sleepScore>0),d=>d.sleepScore)};
  return out}
export function hrvChart(H){const W=640,Hh=180,m={l:36,r:10,t:12,b:24};const days=H.days;const vals=days.filter(d=>d.hrv>0).map(d=>d.hrv).concat(H.hrv?[H.hrv.lo,H.hrv.hi]:[]);
  const y=d3.scaleLinear([d3.min(vals)*0.9,d3.max(vals)*1.08],[Hh-m.b,m.t]);const x=d3.scaleLinear([0,days.length-1],[m.l,W-m.r]);
  const band=H.hrv?`<rect x="${m.l}" width="${W-m.l-m.r}" y="${y(H.hrv.hi).toFixed(1)}" height="${(y(H.hrv.lo)-y(H.hrv.hi)).toFixed(1)}" fill="color-mix(in srgb,var(--grass) 16%,transparent)"/>`:'';
  const line=H.hrv?`<path class="ln" pathLength="1" d="${d3.line().defined(v=>v!=null).x((v,i)=>x(i)).y(v=>y(v))(H.hrv.roll)}" fill="none" stroke="var(--tartan)" stroke-width="2.5"/>`:'';
  const dots=days.map((d,i)=>d.hrv>0?`<circle cx="${x(i).toFixed(1)}" cy="${y(d.hrv).toFixed(1)}" r="2.6" fill="var(--ink-2)" opacity=".55"/>`:'').join('');
  const ticks=y.ticks(4).map(v=>`<text x="${m.l-6}" y="${y(v)+4}" text-anchor="end" class="wf-l2">${nf0.format(v)}</text><line x1="${m.l}" x2="${W-m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/>`).join('');
  const L=days.length-1;const xl=[0,Math.round(L/2),L].map((i,k)=>`<text x="${x(i)}" y="${Hh-6}" text-anchor="${['start','middle','end'][k]}" class="wf-l2">${dFmt(days[i].t).replace(/ \d{4}$/,'')}</text>`).join('');
  return`<svg class="pct" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="VFC nocturne sur 60 jours">${ticks}${band}${dots}${line}${xl}</svg>`}
export function watchCard(A){const H=hrvAnalysis(A);if(!H||(!H.hrv&&!H.rhr))return'';
  const st=H.hrv?H.hrv.state:null;const cls=st==='low'?'warn':'ok';
  const msg=st==='low'?'Ta VFC des 7 derniers jours est sous ta zone normale : ton corps récupère moins bien. Remplace la séance dure du jour par un footing facile, et vérifie sommeil, stress ou début de maladie.'
    :st==='high'?'Ta VFC est au-dessus de ta zone normale : bonne récupération. Tu peux faire la séance prévue.'
    :st==='ok'?'Ta VFC est dans ta zone normale : tu peux suivre le plan.':'';
  return`<div class="card s12 watch"><div class="wt-top"><div><span class="eyebrow">Mesuré par ta montre</span><h3>Ta récupération, nuit après nuit</h3></div>${st?chip(cls,st==='low'?'récupération incomplète':st==='high'?'très bonne récupération':'récupération normale'):''}</div>
   ${msg?`<p>${msg}</p>`:''}
   <div class="wt-nums">${H.hrv?`<div><small>VFC · moyenne 7 jours</small><b>${nf0.format(H.hrv.now)}<em> ms</em></b><span class="small muted">zone normale ${nf0.format(H.hrv.lo)}–${nf0.format(H.hrv.hi)} ms</span></div>`:''}
    ${H.rhr?`<div><small>FC de repos · 7 jours</small><b>${nf0.format(H.rhr.now)}<em> bpm</em></b><span class="small muted">${H.rhr.now-H.rhr.base>=0?'+':''}${nf1.format(H.rhr.now-H.rhr.base)} bpm par rapport à ton habitude</span></div>`:''}
    ${H.sleep?`<div><small>Sommeil · 7 jours</small><b>${nf1.format(H.sleep.h)}<em> h</em></b><span class="small muted">${H.sleep.score?`score ${nf0.format(H.sleep.score)}`:''}</span></div>`:''}</div>
   ${H.hrv?hrvChart(H):''}
   <p class="cap">Points : VFC de chaque nuit. Ligne : moyenne sur 7 jours. Bande verte : ta zone normale, calculée sur tes semaines précédentes. Placer les séances dures quand la VFC est dans la zone donne des progrès au moins équivalents à un plan fixe ${cite('vesterinen2016','plews2013')}. Un chiffre isolé compte peu : regarde la tendance ${cite('buchheit2014')}.</p></div>`}
export function assessmentCard(A){const a=A.assessment;if(!a||!a.text)return'';
  const lines=String(a.text).split(/\n/).map(s=>s.trim()).filter(Boolean).slice(0,14);
  return`<div class="card s12"><h3>Ce que dit ta montre COROS</h3><p class="cap">Évaluation calculée par COROS (VO2max, seuil, prédictions), à comparer avec la méthode du carnet ci-dessus. Les deux partent de données différentes : écarts normaux.</p>
   <ul class="tips" translate="no">${lines.map(l=>`<li>${esc(l)}</li>`).join('')}</ul><p class="small muted">Mis à jour le ${dFmt(a.at||A.today)}.</p></div>`}

export function profAxes(A){
  const cl=x=>x==null||!isFinite(x)?null:Math.max(0,Math.min(1,x));const LB=A.lab||{};
  const easy12=A.z12w?A.z12w[0]+A.z12w[1]:null;
  const wks=new Set(A.runs.filter(r=>r.date>A.today-84*DAY).map(r=>Math.floor((r.date-A.today)/(7*DAY))));
  return[
   {k:'Niveau',v:cl(A.lv&&A.lv.vPb?A.vdot/A.lv.vPb*1.0:1),d:A.lv&&A.lv.vPb?`${nf1.format(A.vdot)} sur ${nf1.format(A.lv.vPb)} (ton record 24 mois)`:'à ton record',f:v=>(v>=0.999?'au top':'−'+nf1.format((1-v)*100)+' %')},
   {k:'Volume',v:cl(A.wkAvgBest8?A.km4w/A.wkAvgBest8:null),d:`${nf0.format(A.km4w)} km/sem contre ${nf0.format(A.wkAvgBest8||0)} au meilleur bloc`,f:v=>pc(v)},
   {k:'Facile',v:cl(easy12!=null?easy12/0.8:null),d:`${pc(easy12)} du temps sous le 1er seuil (repère : 80 %)`,f:v=>pc(easy12)},
   {k:'Durabilité',v:cl(LB.decNow!=null?1-LB.decNow/0.10:null),d:LB.decNow!=null?`dérive de ${nf1.format(LB.decNow*100)} % en fin de sortie longue (0 % = parfait, 10 % = faible)`:'pas assez de sorties longues',f:v=>LB.decNow!=null?nf1.format(LB.decNow*100)+' %':'—'},
   {k:'Régularité',v:cl(wks.size/12),d:`${wks.size} semaines courues sur les 12 dernières`,f:()=>wks.size+'/12'},
   {k:'Fraîcheur',v:cl((A.tsb+30)/40),d:`fraîcheur ${(A.tsb>=0?'+':'')+nf0.format(A.tsb)} (−30 = très fatigué, +10 = très frais)`,f:()=>(A.tsb>=0?'+':'')+nf0.format(A.tsb)}]}
export function radarSvg(ax){const n=ax.length,R=110,c=150;const pt=(i,v)=>{const a=-Math.PI/2+i*2*Math.PI/n;return[c+Math.cos(a)*R*v,c+Math.sin(a)*R*v]};
  const ring=v=>ax.map((_,i)=>pt(i,v).join(',')).join(' ');
  const poly=ax.map((a,i)=>pt(i,a.v==null?0:Math.max(0.04,a.v)).map(x=>x.toFixed(1)).join(',')).join(' ');
  return`<svg class="radar" viewBox="-85 -5 470 315" role="img" aria-label="Profil de forme sur 6 axes">
   ${[0.25,0.5,0.75,1].map(v=>`<polygon points="${ring(v)}" fill="none" stroke="var(--line)" stroke-width="${v===1?1.5:1}"/>`).join('')}
   ${ax.map((_,i)=>{const[x,y]=pt(i,1);return`<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="var(--line)"/>`}).join('')}
   <polygon class="rpoly" points="${poly}" fill="color-mix(in srgb,var(--tartan) 30%,transparent)" stroke="var(--tartan)" stroke-width="2.5" stroke-linejoin="round"/>
   ${ax.map((a,i)=>{const[x,y]=pt(i,a.v==null?0:Math.max(0.04,a.v));const[lx,ly]=pt(i,1.2);return`<circle class="rdot" style="--i:${i}" cx="${x}" cy="${y}" r="5" fill="var(--tartan)" stroke="var(--paper)" stroke-width="2"/><text x="${lx}" y="${ly}" text-anchor="${Math.abs(lx-c)<10?'middle':lx>c?'start':'end'}" dominant-baseline="middle" class="rlbl">${a.k}<tspan x="${lx}" dy="15" class="rval">${a.v==null?'—':a.f(a.v)}</tspan></text>`}).join('')}</svg>`}
export function gaugeSvg(v,lo,hi,zones,lbl,fmt){const cl=Math.max(lo,Math.min(hi,v??lo));const ang=x=>Math.PI*(1-(x-lo)/(hi-lo));const P=(x,r)=>[100+Math.cos(ang(x))*r,100-Math.sin(ang(x))*r];
  const arc=(a,b,col)=>{const[x1,y1]=P(a,80),[x2,y2]=P(b,80);return`<path d="M${x1.toFixed(1)},${y1.toFixed(1)} A80,80 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)}" stroke="${col}" stroke-width="16" fill="none"/>`};
  const[nx,ny]=P(cl,66);
  return`<svg class="gauge" viewBox="0 0 200 142" role="img" aria-label="${lbl}">${zones.map(z=>arc(z[0],z[1],z[2])).join('')}
   <g class="needle" style="--a:${(-(1-(cl-lo)/(hi-lo))*180+90).toFixed(1)}deg"><line x1="100" y1="100" x2="100" y2="30" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/></g><circle cx="100" cy="100" r="8" fill="var(--ink)"/>
   <text x="100" y="138" text-anchor="middle" class="gval">${v==null?'—':fmt(v)}</text></svg>`}
export function glance(A){const axAll=profAxes(A);const ax=axAll.filter(a=>a.v!=null);const t=A.tsb,ac=A.acwr;
  return`<div class="g12 glance">
   <div class="card s6"><h3>Ton profil en un coup d’œil</h3><p class="cap">Plus la forme rouge est grande, mieux c’est. Chaque axe va de 0 (centre) à ton meilleur repère (bord). Ce sont des repères de lecture, pas un score validé.</p>${ax.length>=3?radarSvg(ax):''}
    <ul class="axl">${axAll.map(a=>`<li><b>${a.k}</b> ${a.d}</li>`).join('')}</ul></div>
   <div class="card s3"><h3>Fraîcheur</h3>${gaugeSvg(t,-40,25,[[-40,-30,'var(--bad)'],[-30,-10,'var(--amber)'],[-10,5,'var(--grass)'],[5,25,'var(--cobalt)']],'Fraîcheur',v=>(v>=0?'+':'')+nf0.format(v))}
    <p class="small">${t>15?'Très frais : bien pour une course, mais trop longtemps = perte de forme.':t>=5?'Frais : prêt à courir vite.':t>=-10?'Équilibré : forme et fatigue s’annulent.':t>=-30?'Fatigue productive : c’est là qu’on progresse, à condition de récupérer ensuite.':'Fatigue élevée : allège quelques jours.'}</p>
    <p class="cap">Rouge = très fatigué, orange = en charge, vert = équilibré, bleu = frais ${cite('banister1991')}.</p></div>
   <div class="card s3"><h3>Hausse de charge</h3>${gaugeSvg(ac,0.5,2,[[0.5,0.8,'var(--cobalt)'],[0.8,1.3,'var(--grass)'],[1.3,1.5,'var(--amber)'],[1.5,2,'var(--bad)']],'Ratio de charge',v=>nf2.format(v))}
    <p class="small">${ac==null?'Pas assez de données.':ac<0.8?'Tu cours moins que d’habitude cette semaine.':ac<=1.3?'Charge de la semaine proche de ton habitude : zone sûre.':ac<=1.5?'Semaine nettement plus chargée que d’habitude : surveille la fatigue.':'Gros pic de charge : c’est la situation la plus associée aux blessures.'}</p>
    <p class="cap">Semaine en cours ÷ moyenne des 4 dernières. Repère indicatif : la fiabilité de ce ratio est discutée ${cite('frandsen2025')}.</p></div></div>`}
