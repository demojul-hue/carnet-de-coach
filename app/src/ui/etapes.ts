// @ts-nocheck
// Séance du plan découpée en étapes (échauffement, fractions, récupérations, retour au calme), avec les allures cibles.
// Sert à trois choses : l'envoi sur la montre COROS, les fichiers FIT, et la séance guidée à la voix au téléphone
// (ui/live/Course.svelte). Code repris de pwa/sync.ts (à typer).
import { sessType } from './plan';

export const paceOf=s=>{const m=String(s||'').match(/(\d+):(\d{2})\/km/);return m?+m[1]*60+ +m[2]:null};
export const nb=x=>parseFloat(String(x).replace(',','.'));
export function sessionSteps(d,w){if(d.steps&&d.steps.length)return d.steps; // plan Nolio : la séance structurée telle quelle
  const t=sessType(d);const det=d.det||'';const pc=w.pc;const E=[Math.round(pc.E[0]),Math.round(pc.E[1])];
  const band=p=>p?{paceLow:Math.round(p)-3,paceHigh:Math.round(p)+3}:{};
  const wu=nb((det.match(/^([\d.,]+) km d’éch/)||[])[1]||0);const half=wu?Math.round(wu*500):0;
  const warm=half?[{kind:'warmup',label:'Échauffement',distanceM:half,paceLow:E[0],paceHigh:E[1]}]:[];const cool=half?[{kind:'cooldown',label:'Retour au calme',distanceM:half,paceLow:E[0],paceHigh:E[1]}]:[];
  const rep=(n,a,r)=>({kind:'repeat',label:a.label,reps:n,steps:[a,r]});
  let m;
  switch(t){
    case'T':m=det.match(/(\d+) × (\d+) min à ([\d:]+\/km)/);if(m)return[...warm,rep(+m[1],{kind:'active',label:'Seuil',durationS:+m[2]*60,...band(paceOf(m[3]))},{kind:'recovery',label:'Récupération',durationS:60}),...cool];break;
    case'I':m=det.match(/(\d+) × (\d+) m à ([\d:]+\/km)/);if(m)return[...warm,rep(+m[1],{kind:'active',label:'VO2max',distanceM:+m[2],...band(paceOf(m[3]))},{kind:'recovery',label:'Récupération',durationS:150}),...cool];break;
    case'R':m=det.match(/(\d+) × (\d+) s à ([\d:]+\/km)/);if(m)return[...warm,rep(+m[1],{kind:'active',label:'Vitesse',durationS:+m[2],...band(paceOf(m[3]))},{kind:'recovery',label:'Récupération',durationS:/marche/.test(det)?90:120}),...cool]; // sans piste : au temps
      m=det.match(/(\d+) × 400 m à ([\d:]+\/km)/);if(m)return[...warm,rep(+m[1],{kind:'active',label:'Vitesse',distanceM:400,...band(paceOf(m[2]))},{kind:'recovery',label:'Récupération',distanceM:400}),...cool];break;
    case'HM':case'K10':case'K5':m=det.match(/(\d+) × ([\d.,]+) km à ([\d:]+\/km)/);if(m)return[...warm,rep(+m[1],{kind:'active',label:d.title,distanceM:Math.round(nb(m[2])*1000),...band(paceOf(m[3]))},{kind:'recovery',label:'Récupération',durationS:t==='K10'?90:120}),...cool];break;
    case'M':m=det.match(/([\d.,]+) km à ([\d:]+\/km)/);if(m){const e=Math.max(1,(d.km-nb(m[1]))/2);return[{kind:'warmup',label:'Facile',distanceM:Math.round(e*1000),paceLow:E[0],paceHigh:E[1]},{kind:'active',label:'Allure marathon',distanceM:Math.round(nb(m[1])*1000),...band(paceOf(m[2]))},{kind:'cooldown',label:'Facile',distanceM:Math.round(e*1000),paceLow:E[0],paceHigh:E[1]}]}break;
    case'Lq':m=det.match(/([\d.,]+) derniers à ([\d:]+\/km)/);if(m){const q=nb(m[1]);return[{kind:'active',label:'Facile',distanceM:Math.round((d.km-q)*1000),paceLow:E[0],paceHigh:E[1]},{kind:'active',label:'Allure marathon',distanceM:Math.round(q*1000),...band(paceOf(m[2]))}]}break;
    case'cotes':{m=det.match(/(\d+) × (\d+) s/);const n=m?+m[1]:8,sec=m?+m[2]:20;return[{kind:'warmup',label:'Footing',distanceM:Math.round(Math.max(3,d.km-1)*1000),paceLow:E[0],paceHigh:E[1]},rep(n,{kind:'active',label:'Côte',durationS:sec},{kind:'recovery',label:'Retour en marchant',durationS:90})]}
    case'opener':return[{kind:'warmup',label:'Footing',durationS:1500,paceLow:E[0],paceHigh:E[1]},rep(4,{kind:'active',label:'Allure course',durationS:60},{kind:'recovery',label:'Trot',durationS:60})];
  }
  return[{kind:'active',label:d.title,distanceM:Math.round((d.km||0)*1000),paceLow:t==='MLR'?Math.round(pc.E[0]*0.98):E[0],paceHigh:t==='MLR'?Math.round(pc.E[0]*1.06):E[1]}]}
