// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { $, DAY, HOOKS, LANG, LOCS, dFmt, esc, nf1, store } from '../core/util';
import { RUN_RE } from '../core/csv';
import { decodeFit, streamStats } from '../core/fit';
import { DATA, __set_DATA, profile, profileOk, validate } from '../ui/setup';
import { gunzip, openZip } from '../core/zip';
import { analyse } from '../core/analyse';
import { render, selectTab } from '../ui/render';
import { SWAP, swaps } from '../ui/extras';
import { dayKey, sessType } from '../ui/plan';
import { trStr } from '../ui/i18n';
import { toAutre, mergeAutres } from '../core/autres';
import { workoutFit, zipStore, nomFichier } from '../core/fitwkt';
import { sessionSteps } from '../ui/etapes';

/* =====================================================================
   APPLI : stockage local et synchronisation montre
   ===================================================================== */
export const IDB={db:null,
  open(){return new Promise((res,rej)=>{if(this.db)return res(this.db);const r=indexedDB.open('carnet-coach',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{this.db=r.result;res(this.db)};r.onerror=()=>rej(r.error)})},
  async get(k){const db=await this.open();return new Promise((res,rej)=>{const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})},
  async set(k,v){const db=await this.open();return new Promise((res,rej)=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}};
/** Fin de session voulue (déconnexion, compte supprimé, jeton refusé) : la copie de secours part aussi. */
export function oublierSession(){const c=syncCfg();delete c.token;store.set('coach-sync',c);IDB.set('sync',null).catch(()=>{})}
export async function saveData(){try{await IDB.set('data',DATA);const c=syncCfg();if(c.token)await IDB.set('sync',{url:c.url,token:c.token})}catch(e){console.warn('Sauvegarde locale impossible',e)}}
export const sameRun=(a,b)=>Math.abs(a.date-b.date)<10*60000&&Math.abs(a.km-b.km)<0.5;
export function mergeRuns(base,extra){const out=base.slice();extra.forEach(r=>{if(!out.some(x=>sameRun(x,r)))out.push(r)});out.sort((a,b)=>a.date-b.date);return out}
export const ICU_TYPE={Run:'Run',TrailRun:'Trail Run',VirtualRun:'Virtual Run',Treadmill:'Run'};
export function syncCfg(){return store.get('coach-sync')||{}}
/** Région du compte COROS : choisie dans la page, sinon devinée au fuseau horaire (Europe → eu). */
export function corosRegion(){const r=store.get('coach-coros-region');if(typeof r==='string')return r;let tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
  return /^(Europe|Africa)\//.test(tz)?'eu':/^Asia\/(Shanghai|Chongqing|Harbin|Urumqi)/.test(tz)?'cn':/^(America|Pacific|Australia|Asia)\//.test(tz)?'us':''}
// Serveur de synchro : celui qui sert l'appli (détecté par /hello) ou une adresse saisie dans les options avancées.
export let SERVED='';
export function srvBase(){const c=syncCfg();return(c.url||SERVED||'').trim().replace(/\/+$/,'')}
export function authH(extra){const c=syncCfg();return Object.assign(c.token?{Authorization:'Bearer '+c.token.trim()}:{},extra||{})}
export function hasAccess(){return!!(srvBase()&&syncCfg().token)}
export async function detectServer(){if(location.protocol!=='https:'&&!/^(localhost|127\.0\.0\.1)$/.test(location.hostname))return;
  try{const r=await fetch(new URL('hello',location.href),{cache:'no-store'});if(!r.ok)return;const j=await r.json();if(j.app!=='carnet-sync')return;
    SERVED=new URL('./',location.href).href.replace(/\/+$/,'');window.__SERVED=j;
    // l'appli est servie par un serveur de synchro : la connexion de la montre devient la première étape
    // premier lancement : seul le bouton de connexion est montré ; profil et export Strava restent accessibles par un lien
    if(!window.__A){const panel=$('#watchPanel');const setup=$('#setup');if(panel&&setup&&setup.firstElementChild!==panel){setup.prepend(panel);$('#watchEyebrow').textContent='Le plus simple · ta montre'}
      if(setup&&!hasAccess()&&!DATA){setup.classList.add('watch-first');$('#stravaAlt').hidden=false;
        const bs=$('#bibSub');if(bs)setParts(bs,'Connecte ta montre pour commencer : c’est juste en dessous.');
        const iosSafari=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true);
        setParts($('#syncTxt'),iosSafari?['Sur iPhone, installe d’abord l’appli : Partager › Sur l’écran d’accueil.','Ouvre-la depuis l’icône, puis connecte ta montre : Safari et l’appli installée ne partagent pas leurs données.']
          :'Une seule fois : connecte ta montre. Ensuite, l’appli se met à jour toute seule à chaque ouverture.')}}
    updateSyncUi();refreshStatus();claimPending()}catch(e){}}
export let SYNC_MSG_AT=0;
// Chaque phrase dans son propre élément : la traduction se fait phrase par phrase.
export function setParts(el,msg){const parts=(Array.isArray(msg)?msg:[msg]).filter(Boolean);el.replaceChildren(...parts.flatMap((t,i)=>{const sp=document.createElement('span');sp.textContent=t;return i?[document.createTextNode(' '),sp]:[sp]}))}
export function showSync(msg,kind){SYNC_MSG_AT=Date.now();const el=$('#syncTxt');if(el){setParts(el,msg);el.className='small '+(kind==='err'?'err':kind==='ok'?'ok-txt':'muted')}const s=$('#syncState');if(s)setParts(s,msg)}
export function lastSyncLbl(){const c=syncCfg();return c.last?`Dernière synchro : ${new Date(c.last).toLocaleString(LOCS[LANG]||'fr-BE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}`:'Jamais synchronisé'}
export async function syncWatch(onReady){
  const cfg=syncCfg();if(!hasAccess())throw new Error('Connecte d’abord ta montre (bouton « Connecter ma COROS » ou « Connecter Garmin »).');
  const base=srvBase();const H=authH();
  // profil vide (premier lancement) : on le remplit depuis la montre avant d'analyser les sorties
  if(!profileOk(profile())){try{const r=await fetch(`${base}/profile`,{headers:H,cache:'no-store'});if(r.ok)applyWatchProfile(await r.json())}catch(e){}}
  const p=profile();const hrG=p.hrMax||(p.sex==='F'?206-0.88*p.age:208-0.7*p.age);
  // une source connectée depuis la dernière synchro (ex. COROS) : on récupère tout son historique
  let connected=[];try{const st=await fetch(`${base}/status`,{headers:H,cache:'no-store'});if(st.ok){const j=await st.json();connected=Object.entries(j).filter(([k,v])=>v&&(v.connected||(k!=='coros'&&v.configured))).map(([k])=>k)}}catch(e){}
  const newSource=connected.some(k=>!(cfg.seen||[]).includes(k));
  const full=Date.now()-Math.min(p.months>=999?3650:(p.months||24)*30.44,730)*DAY;
  let since=DATA&&(DATA.runs.length||(DATA.other||[]).length)&&!newSource?DATA.lastDate-3*DAY:full;
  // vélo et natation : lus depuis cette version ; une seule fois, on reprend la dernière année pour les récupérer
  if(!cfg.autres)since=Math.min(since,Math.max(full,Date.now()-365*DAY));
  const iso=t=>new Date(t).toISOString().slice(0,10);
  showSync('Connexion à ton serveur…');
  let res;try{res=await fetch(`${base}/activities?oldest=${iso(since)}&newest=${iso(Date.now()+DAY)}`,{headers:H,cache:'no-store'})}catch(e){throw new Error('Serveur injoignable : vérifie l’adresse et ta connexion internet.')}
  if(res.status===401)throw new Error('Ton téléphone n’est plus connecté au serveur : appuie à nouveau sur « Connecter ma COROS » ou « Connecter Garmin ».');
  if(res.status===403)throw new Error('Ton serveur refuse l’adresse de cette appli : vérifie ALLOWED_ORIGIN dans Cloudflare.');
  if(res.status===409||res.status===502){const t=await res.text().catch(()=>'');throw new Error(t||'Aucune montre connectée : connecte COROS ou ajoute ta clé Garmin.')}
  if(!res.ok)throw new Error(`Ton serveur répond avec l’erreur ${res.status}.`);
  const list=await res.json();
  const srcErr=(list&&list.errors)||[];
  const all=Array.isArray(list)?list:(list.activities||[]);
  const acts=all.filter(a=>RUN_RE.test(ICU_TYPE[a.type]||String(a.type||'')));
  const autres=all.map(toAutre).filter(Boolean);
  const known=DATA?DATA.runs:[];const fresh=[];let streamed=0,skipped=0,pending=0;
  const getFit=async(r,srcId)=>{try{const f=await fetch(`${base}/activity/${encodeURIComponent(srcId)}/fit`,{headers:H,cache:'no-store'});if(f.status===429){r.fitPending=true;return 'quota'}
      if(f.ok){let b=new Uint8Array(await f.arrayBuffer());if(b[0]===0x1f&&b[1]===0x8b)b=await gunzip(b);if(b[0]===0x50&&b[1]===0x4b){const z=await openZip(new Blob([b]));const fn=z.names.find(n=>/\.fit$/i.test(n));if(fn)b=await z.read(fn)}
        const st=decodeFit(b);if(st){Object.assign(r,streamStats(st,hrG));r.hasStream=true;r.fitPending=false;streamed++;return 'ok'}}r.fitPending=f.status>=500;return 'none'}catch(e){r.fitPending=true;return 'err'}};
  const quotaHit=new Set();
  for(let i=0;i<acts.length;i++){const a=acts[i];
    const date=Date.parse(a.start_date||(a.start_date_local?a.start_date_local+'Z':''));const dist=+(a.distance??a.icu_distance)||0;const mov=+(a.moving_time??a.elapsed_time)||0;
    if(!date||dist<500||!mov)continue;
    const r={id:'w-'+a.id,srcId:a.id,source:a.source||'intervals',date,name:String(a.name||'Course à pied').slice(0,80),km:dist/1000,mov:Math.min(mov,dist/1000*600),elapsed:+a.elapsed_time||null,
      hrAvg:+(a.average_heartrate??a.icu_average_hr)||null,hrMax:+(a.max_heartrate??a.icu_hr_max)||null,elev:+(a.total_elevation_gain??a.icu_elevation_gain)||0,rpe:+a.rpe||null,file:'',src:'montre',...(Array.isArray(a.start_latlng)&&a.start_latlng.length===2?{pos:[+(+a.start_latlng[0]).toFixed(4),+(+a.start_latlng[1]).toFixed(4)]}:{})};
    if(known.some(x=>sameRun(x,r))||fresh.some(x=>sameRun(x,r))){skipped++;continue}
    if(a.fit===false)r.noFit=true;else r.fitPending=true;
    fresh.push(r);
  }
  if(!DATA)__set_DATA({runs:[],lastDate:0,streamed:0,cutoff:since});
  const nAutres=(DATA.other||[]).length;DATA.other=mergeAutres(DATA.other||[],autres);const freshAutres=DATA.other.length-nAutres;
  DATA.runs=mergeRuns(DATA.runs,fresh);DATA.lastDate=Math.max(DATA.runs.length?DATA.runs[DATA.runs.length-1].date:0,...DATA.other.map(o=>o.date),0);
  // rouleur ou nageur : des sorties de vélo ou de natation suffisent
  // montre connectée mais aucune sortie (montre neuve, compte vide) : on ne bloque pas sur l'accueil, on propose de démarrer un plan
  if(!DATA.runs.length&&!DATA.other.length){if(srcErr.length)throw new Error(srcErr.map(e=>e.message).join(' · '));
    cfg.last=Date.now();store.set('coach-sync',cfg);await saveData();const e=new Error('Ta montre est connectée, mais aucune sortie n’y est encore enregistrée. Commence un plan : tes sorties s’ajouteront toutes seules.');e.sansSortie=true;throw e}
  // 1. analyse affichée tout de suite avec les résumés des séances (santé et profil d'abord : ils servent au calcul)
  await syncExtras(base,H,connected);await syncNolioPlan(base,H);await saveData();
  if(onReady)await onReady();
  // 2. fichiers détaillés ensuite, les plus récents d'abord (quota COROS : 50 par jour)
  // séances des 3 dernières semaines lues avant la détection des répétitions : fichier relu une fois (quota COROS : quelques fichiers)
  DATA.runs.filter(x=>x.hasStream&&!x.repsV&&x.srcId&&x.date>Date.now()-21*86400e3).forEach(x=>{x.fitPending=true});
  const todo=DATA.runs.filter(x=>x.fitPending&&x.srcId).slice(-150).reverse();let k=0;
  for(const r of todo){if(quotaHit.has(r.source))continue;k++;showSync(`Détail des séances : ${k} / ${todo.length}`);
    if(await getFit(r,r.srcId)==='quota')quotaHit.add(r.source);if(k%10===0)await saveData()}
  DATA.streamed=(DATA.streamed||0)+streamed;pending=DATA.runs.filter(x=>x.fitPending).length;
  cfg.last=Date.now();cfg.autres=1;if(connected.length)cfg.seen=connected;store.set('coach-sync',cfg);await saveData();
  showSync([fresh.length>1?`${fresh.length} nouvelles sorties ajoutées.`:fresh.length?'1 nouvelle sortie ajoutée.':freshAutres?'':'Déjà à jour.',freshAutres>1?`${freshAutres} séances d’autres sports ajoutées (vélo, natation, randonnée).`:freshAutres?'1 séance d’un autre sport ajoutée (vélo, natation ou randonnée).':'',
    pending>1?`${pending} fichiers détaillés en attente (quota de la montre), récupérés aux prochaines synchros.`:pending?'1 fichier détaillé en attente (quota de la montre), récupéré à la prochaine synchro.':'',
    srcErr.length?'Attention :':'',...srcErr.map(e=>e.message),lastSyncLbl()],srcErr.length?'err':'ok');
  refreshStatus();
  return fresh.length;
}
/* ---- santé (VFC, FC de repos, sommeil), profil et évaluation de la montre */
export async function syncExtras(base,H,connected){
  const iso=t=>new Date(t).toISOString().slice(0,10);
  try{const r=await fetch(`${base}/wellness?oldest=${iso(Date.now()-60*DAY)}&newest=${iso(Date.now())}`,{headers:H,cache:'no-store'});
    if(r.ok){const j=await r.json();const map=new Map((DATA.wellness||[]).map(d=>[d.date,d]));(j.days||[]).forEach(d=>map.set(d.date,{...map.get(d.date),...d}));
      DATA.wellness=[...map.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-400)}}catch(e){console.warn('VFC',e)}
  try{const r=await fetch(`${base}/profile`,{headers:H,cache:'no-store'});if(r.ok)applyWatchProfile(await r.json())}catch(e){console.warn('profil',e)}
  if(connected.includes('coros')){try{const r=await fetch(`${base}/assessment`,{headers:H,cache:'no-store'});if(r.ok){const j=await r.json();DATA.assessment={text:j.text||'',at:Date.now()}}}catch(e){}}
}
/** Remplit les champs vides du profil avec les données de la montre (sans écraser une saisie). */
export function applyWatchProfile(pr){
  const src=Object.assign({},pr.coros||{},pr.garmin||{});const auto=new Set(store.get('coach-auto')||[]);
  const set=(id,v)=>{const el=$('#'+id);if(!el||v==null||v==='')return;if(el.value&&!auto.has(id))return;el.value=v;auto.add(id);el.dispatchEvent(new Event('input',{bubbles:true}))};
  if(src.birthDate){const b=Date.parse(src.birthDate);if(b)set('pAge',Math.floor((Date.now()-b)/(365.25*DAY)))}
  set('pHeight',src.heightCm);set('pWeight',src.weightKg);if(src.sex)set('pSex',src.sex);set('pMax',src.hrMax);
  const rh=(DATA&&DATA.wellness||[]).filter(d=>d.restingHr>0).slice(-7).map(d=>d.restingHr).sort((a,b)=>a-b);
  set('pRest',rh.length>=3?rh[Math.floor(rh.length/2)]:src.hrRest);
  store.set('coach-auto',[...auto]);
}
export let SYNCING=false,SYNC_AGAIN=null;
export async function runSync(silent){
  // une demande pendant une synchro (ex. Garmin ajoutée pendant le téléchargement COROS) est rejouée juste après
  if(SYNCING){SYNC_AGAIN=SYNC_AGAIN===false||!silent?false:true;return}SYNCING=true;const btns=[$('#syncBtn'),$('#syncSave')].filter(Boolean);btns.forEach(b=>b.disabled=true);
  // nouveau rendu en gardant l'onglet et la position de lecture
  const show=()=>{const p=profile();if(!profileOk(p))return false;const had=!!window.__A;const id=had&&document.querySelector('#lanes button[aria-selected="true"]')?.getAttribute('aria-controls');const y=window.scrollY;
    window.__quiet=had;try{render(analyse(DATA,p));if(id)selectTab(id)}finally{window.__quiet=false}if(had)requestAnimationFrame(()=>window.scrollTo(0,y));return true};
  try{let shown=false;const n=await syncWatch(async()=>{if(!window.__A||DATA.runs.length||(DATA.other||[]).length)shown=show()});const p=profile();
    if(profileOk(p)){if(n||!shown||DATA.streamed)show()}
    else{$('#setup').hidden=false;$('#setup').classList.remove('watch-first');$('#stravaAlt').hidden=true;showSync(['Tes sorties sont arrivées.','Complète les champs vides de ton profil (étape 1), puis appuie sur « Lancer l’analyse ».']);const f=$('#profileForm');if(f)f.scrollIntoView({behavior:'smooth',block:'start'})}
    validate()}
  catch(e){console.error(e);showSync(e.message||String(e),e.sansSortie?'ok':'err');if(e.sansSortie){const b=document.getElementById('debutGo');if(b&&!window.__A&&!store.get('coach-prog')){b.scrollIntoView({block:'center'});b.click()}return}if(!silent){if(document.body.classList.contains('app-ready'))selectTab('moi');$('#setup').hidden=false;$('#setup').classList.remove('watch-first');const a=$('#advBox');if(a)a.open=true}}
  finally{SYNCING=false;btns.forEach(b=>b.disabled=false);updateSyncUi();if(SYNC_AGAIN!==null){const s2=SYNC_AGAIN;SYNC_AGAIN=null;setTimeout(()=>runSync(s2),0)}}
}
export function updateSyncUi(){const has=hasAccess();const sb=$('#syncBtn');if(sb)sb.hidden=!has||!window.__A;const st=$('#syncState');if(st&&!SYNCING&&Date.now()-SYNC_MSG_AT>8000)setParts(st,has?lastSyncLbl():'')}
export async function refreshStatus(){const el=$('#srcStatus');const base=srvBase();if(!el||!base)return;
  const acts=$('#connectActions');if(acts)acts.hidden=false;$('#logoutBtn').hidden=!syncCfg().token;
  if(!syncCfg().token){el.innerHTML='';$('#corosBtn').textContent='Connecter ma COROS';$('#garminBtn').hidden=false;$('#nolioBtn').hidden=false;$('#nolioOff').hidden=true;return}
  try{const r=await fetch(base+'/status',{headers:authH(),cache:'no-store'});
    if(r.status===401){oublierSession();refreshStatus();updateSyncUi();return}
    if(!r.ok)return;const s=await r.json();
    el.innerHTML=`<span class="chip ${s.garmin&&s.garmin.refusee?'bad':s.garmin&&s.garmin.configured?'ok':'info'}">Garmin · ${s.garmin&&s.garmin.refusee?'clé expirée':s.garmin&&s.garmin.configured?'clé installée':'non configuré'}</span> <span class="chip ${s.coros&&s.coros.connected?'ok':s.coros&&s.coros.configured?'warn':'info'}">COROS · ${s.coros&&s.coros.connected?'connecté':s.coros&&s.coros.configured?'à connecter':'non configuré'}</span>${s.nolio&&s.nolio.connected?' <span class="chip ok"><span translate="no">Nolio</span> · <span>connecté</span></span>':''}${s.coros&&s.coros.connected&&s.coros.fitLeft!=null?` <span class="chip info">${s.coros.fitLeft} fichiers détaillés disponibles aujourd’hui</span>`:''}`;window.__SYNC_STATUS=s;try{if(window.__A)addPushUi(window.__A)}catch(e){}
    $('#corosBtn').hidden=!(s.coros&&s.coros.configured);$('#corosBtn').textContent=s.coros&&s.coros.connected?'Reconnecter COROS':'Connecter ma COROS';
    const gRef=!!(s.garmin&&s.garmin.refusee);$('#garminBtn').hidden=!(s.garmin&&s.garmin.canConnect)||(!!(s.garmin&&s.garmin.configured)&&!gRef);$('#garminBtn').textContent=gRef?'Nouvelle clé Garmin':'Connecter Garmin';
    if(gRef)showSync('Ta clé Garmin a expiré : crée une nouvelle clé (durée « 1 an ») et colle-la ici.','err');
    const nc=!!(s.nolio&&s.nolio.connected);$('#nolioBtn').hidden=nc||!(s.nolio&&s.nolio.configured);$('#nolioOff').hidden=!nc;
    // plan Nolio : relu à chaque vérification (ouverture, retour dans l'appli) ; retiré si Nolio n'est plus connecté
    const avant=JSON.stringify(store.get('coach-nolio-plan')?.rows||null);if(nc)await syncNolioPlan(base,authH());else store.set('coach-nolio-plan',null);
    if(JSON.stringify(store.get('coach-nolio-plan')?.rows||null)!==avant&&window.__A&&DATA){const p=profile();if(profileOk(p))render(analyse(DATA,p))}}catch(e){}}
/* ---- connexion sans code : lien secret créé par l'appli, récupéré au retour de la page COROS */
export async function corosConnect(){const base=srvBase();if(!base){showSync('Ouvre l’appli depuis l’adresse de ton serveur, ou renseigne-la dans les options avancées.','err');$('#advBox').open=true;return}
  const c=syncCfg();
  // mode propriétaire (code d'accès) : ancienne connexion, rattachée aux secrets du serveur
  if(c.token&&window.__SYNC_STATUS&&window.__SYNC_STATUS.account==='owner'){window.open(base+'/coros/login?token='+encodeURIComponent(c.token)+'&region='+encodeURIComponent(corosRegion()),'_blank','noopener');showSync('Autorise l’accès dans la page COROS, puis reviens ici et appuie sur Synchroniser.');return}
  try{const r=await fetch(base+'/session/link',{method:'POST',headers:authH()});if(!r.ok)throw new Error(await r.text()||`erreur ${r.status}`);
    const {link}=await r.json();store.set('coach-sync',{...syncCfg(),pending:{link,at:Date.now()}});
    showSync('Autorise l’accès dans la page COROS, puis reviens ici : la synchronisation démarre toute seule.');
    location.href=base+'/coros/login?link='+encodeURIComponent(link)+'&region='+encodeURIComponent(corosRegion())}
  catch(e){showSync(e.message||String(e),'err')}}
export let CLAIMING=false,CLAIM_T=0;
export async function claimPending(){const c=syncCfg();const p=c.pending;if(!p||CLAIMING)return;const base=srvBase();if(!base)return;
  if(Date.now()-p.at>15*60e3){delete c.pending;store.set('coach-sync',c);return}
  CLAIMING=true;
  try{const r=await fetch(base+'/session/claim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({link:p.link})});const j=r.ok?await r.json():{status:'error'};
    const cur=syncCfg();
    if(j.status==='ok'){delete cur.pending;cur.token=j.token;if(!cur.url&&!SERVED)cur.url=base;store.set('coach-sync',cur);showSync('COROS connectée.','ok');refreshStatus();updateSyncUi();runSync(false)}
    else if(j.status==='expired'){delete cur.pending;store.set('coach-sync',cur)}
    else{clearTimeout(CLAIM_T);CLAIM_T=setTimeout(()=>{if(!document.hidden)claimPending()},3000)}}
  catch(e){}finally{CLAIMING=false}}
export async function garminConnect(){const base=srvBase();const key=$('#gKey').value.trim();if(!base)return;
  if(key.length<16){showSync('Colle la clé Garmin en entier.','err');return}
  const btn=$('#garminSave');btn.disabled=true;showSync('Vérification de la clé auprès de Garmin…');
  try{const r=await fetch(base+'/garmin/connect',{method:'POST',headers:authH({'Content-Type':'application/json'}),body:JSON.stringify({key})});
    if(!r.ok)throw new Error(await r.text()||`erreur ${r.status}`);const j=await r.json();
    const c=syncCfg();if(j.token){c.token=j.token;if(!c.url&&!SERVED)c.url=base}store.set('coach-sync',c);
    $('#gKey').value='';$('#garminBox').hidden=true;showSync('Garmin connectée.','ok');refreshStatus();updateSyncUi();runSync(false)}
  catch(e){showSync(e.message||String(e),'err')}finally{btn.disabled=false}}
/** Nolio connecté : son calendrier (7 jours passés → 16 semaines) devient le plan (ui/objectifs.ts › planNolioActif). */
export async function syncNolioPlan(base,H){const iso=t=>new Date(t).toISOString().slice(0,10);try{const r=await fetch(`${base}/nolio/plan?oldest=${iso(Date.now()-7*DAY)}&newest=${iso(Date.now()+112*DAY)}`,{headers:H,cache:'no-store'});
  if(r.status===409||r.status===404){store.set('coach-nolio-plan',null);return}if(!r.ok)return;const j=await r.json();if(j&&Array.isArray(j.rows))store.set('coach-nolio-plan',{at:j.at||Date.now(),rows:j.rows})}catch(e){}}
export async function nolioConnect(){const base=srvBase();const key=$('#nKey').value.trim();if(!base)return;
  if(!/^nolio_sk_/.test(key)){showSync('Colle la clé Nolio en entier (elle commence par nolio_sk_).','err');return}
  const btn=$('#nolioSave');btn.disabled=true;showSync('Vérification de la clé auprès de Nolio…');
  try{const r=await fetch(base+'/nolio/connect',{method:'POST',headers:authH({'Content-Type':'application/json'}),body:JSON.stringify({key})});
    if(!r.ok)throw new Error(await r.text()||`erreur ${r.status}`);const j=await r.json();
    const c=syncCfg();if(j.token){c.token=j.token;if(!c.url&&!SERVED)c.url=base}store.set('coach-sync',c);
    $('#nKey').value='';$('#nolioBox').hidden=true;showSync('Nolio connecté.','ok');refreshStatus();updateSyncUi();runSync(false)}
  catch(e){showSync(e.message||String(e),'err')}finally{btn.disabled=false}}
(function initSyncUi(){
  {const sel=$('#corosRegion');sel.value=corosRegion();sel.addEventListener('change',()=>store.set('coach-coros-region',sel.value))}
  $('#nolioBtn').addEventListener('click',()=>{const b=$('#nolioBox');b.hidden=!b.hidden;if(!b.hidden)$('#nKey').focus()});
  $('#nolioSave').addEventListener('click',nolioConnect);
  $('#nKey').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();nolioConnect()}});
  $('#nolioOff').addEventListener('click',async()=>{try{await fetch(srvBase()+'/nolio/disconnect',{method:'POST',headers:authH()})}catch(e){}store.set('coach-nolio-plan',null);showSync('Nolio déconnecté.');refreshStatus();try{if(window.__A)render(window.__A)}catch(e){}});
  $('#corosBtn').addEventListener('click',corosConnect);
  $('#stravaAlt').addEventListener('click',()=>{$('#setup').classList.remove('watch-first');$('#stravaAlt').hidden=true;const f=$('#profileForm');if(f)f.scrollIntoView({behavior:'smooth',block:'start'})});
  $('#garminBtn').addEventListener('click',()=>{const b=$('#garminBox');b.hidden=!b.hidden;if(!b.hidden)$('#gKey').focus()});
  $('#garminSave').addEventListener('click',garminConnect);
  $('#gKey').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();garminConnect()}});
  $('#logoutBtn').addEventListener('click',async()=>{try{await fetch(srvBase()+'/logout',{method:'POST',headers:authH()})}catch(e){}oublierSession();showSync('Ce téléphone est déconnecté du serveur.');refreshStatus();updateSyncUi();window.dispatchEvent(new Event('carnet-session'))});
  const back=()=>{if(!document.hidden){claimPending();refreshStatus()}};
  document.addEventListener('visibilitychange',back);window.addEventListener('focus',back);window.addEventListener('pageshow',back);
  const c=syncCfg();if($('#sUrl'))$('#sUrl').value=c.url||'';if($('#sToken'))$('#sToken').value=c.token&&c.token.length<30?c.token:'';
  if(c.url||c.token)refreshStatus();claimPending();detectServer();
  $('#syncSave').addEventListener('click',()=>{const url=$('#sUrl').value.trim(),token=$('#sToken').value.trim();
    if(url&&!/^(https:\/\/\S+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?\S*)$/i.test(url)){showSync('L’adresse doit commencer par https://','err');return}
    if(token&&token.length<12){showSync('Le code d’accès doit faire au moins 12 caractères.','err');return}
    const cur=syncCfg();const next={...cur,url};if(token)next.token=token;store.set('coach-sync',next);refreshStatus();if(hasAccess())runSync(false)});
  $('#syncBtn').addEventListener('click',()=>runSync(false));
  window.addEventListener('online',()=>{const c=syncCfg();if(hasAccess()&&window.__A&&Date.now()-(c.last||0)>3600e3)runSync(true)});
})();
// installation
export let deferredPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;const b=$('#installBtn');if(b)b.hidden=false});
$('#installBtn').addEventListener('click',async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice.catch(()=>{});deferredPrompt=null;$('#installBtn').hidden=true});
export const isStandalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
if(/iphone|ipad|ipod/i.test(navigator.userAgent)&&!isStandalone){const h=$('#iosHint');if(h)h.hidden=false}
// Mises à jour de l'appli : le service worker installe la nouvelle version en arrière-plan ;
// on recharge alors la page une fois (sauf pendant une synchro), sans rien perdre : les données sont dans le téléphone.
if('serviceWorker' in navigator&&location.protocol!=='file:'){const hadCtrl=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!hadCtrl||reloaded)return;reloaded=true;const go=()=>{if(SYNCING)return setTimeout(go,2000);location.reload()};go()});
  navigator.serviceWorker.register('sw.js').then(reg=>{const chk=()=>reg.update().catch(()=>{});document.addEventListener('visibilitychange',()=>{if(!document.hidden)chk()});setInterval(chk,3600e3)}).catch(e=>console.warn('Service worker',e))}
// au lancement : reprendre les données enregistrées
(async()=>{try{
  // session de synchro perdue (stockage du navigateur vidé, mais pas sa base locale) : on la reprend, sinon il faudrait reconnecter la montre et remettre la clé Garmin
  if(!syncCfg().token){const b=await IDB.get('sync').catch(()=>null);if(b&&b.token){store.set('coach-sync',{...syncCfg(),...b});refreshStatus()}}
  const d=await IDB.get('data');if(d&&d.runs&&(d.runs.length||(d.other||[]).length)){__set_DATA(d);validate();const p=profile();if(profileOk(p)){render(analyse(DATA,p));updateSyncUi();const c=syncCfg();if(navigator.onLine&&Date.now()-(c.last||0)>3600e3){if(!hasAccess())await detectServer();if(hasAccess())runSync(true)}
}}}catch(e){console.warn(e)}updateSyncUi()})();

/* ---- diagnostic de la connexion */
(function(){const box=$('#syncDiag');const btn=$('#diagBtn');if(!btn)return;
  btn.addEventListener('click',async()=>{if(!srvBase()){showSync('Renseigne l’adresse du serveur.','err');return}
    btn.disabled=true;box.hidden=false;box.innerHTML='<li>Test en cours…</li>';
    try{const r=await fetch(srvBase()+'/diag',{headers:authH(),cache:'no-store'});
      if(r.status===401)throw new Error('Ce téléphone n’est pas connecté au serveur : connecte ta montre, ou vérifie le code d’accès.');
      if(r.status===403)throw new Error('Ton serveur refuse l’adresse de cette appli : vérifie ALLOWED_ORIGIN dans Cloudflare.');
      if(!r.ok)throw new Error(`Ton serveur répond avec l’erreur ${r.status}.`);
      const j=await r.json();const L={nolio_activities:'Nolio · séances',garmin_token:'Garmin · clé',garmin_activities:'Garmin · sorties',coros_tools:'COROS · outils',coros_activities:'COROS · sorties',coros_raw:'COROS · réponse brute',coros_profile:'COROS · profil',coros_health:'COROS · santé',sources:'Sources'};
      const det=x=>{const d=x.detail;if(d&&typeof d==='object'){if('found' in d)return`${d.found} trouvée(s) · ${d.kept} reconnue(s)`;return Object.keys(d).filter(k=>d[k]!=null&&k!=='source').join(', ')}return String(d||'')};
      j.app={version:document.querySelector('meta[name="carnet-version"]')?.content||'',ua:navigator.userAgent,standalone:!!(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone),runs:DATA&&DATA.runs?DATA.runs.length:0,profileOk:profileOk(profile()),lastMsg:($('#syncTxt')||{}).textContent||''};
      box.innerHTML=`<li><b>Serveur</b><span class="chip ok">version ${esc(j.version||'?')}</span>${j.kv?'':'<span class="chip warn">sans espace KV : COROS indisponible</span>'}</li>`+j.checks.map(x=>`<li><b>${esc(L[x.name]||x.name)}</b>${x.ok?`<span class="chip ok">OK</span> <span class="small muted">${x.name==='coros_tools'?esc(String(x.detail||'').split(' : ')[0])+' <span translate="no">'+esc(String(x.detail||'').split(' : ')[1]||'')+'</span>':x.detail&&typeof x.detail==='object'&&!('found' in x.detail)?'<span translate="no">'+esc(det(x))+'</span>':esc(det(x))} · ${x.ms} ms</span>`:`<span class="chip bad">échec</span> <span class="small">${esc(x.error||'')}</span>`}</li>`).join('')
        +`<li><button type="button" class="btn sm" id="diagCopy">Copier le diagnostic</button> <span class="small muted">puis colle-le dans ta conversation avec Claude</span></li>`;
      $('#diagCopy').addEventListener('click',async e=>{const t=JSON.stringify(j,null,1);try{await navigator.clipboard.writeText(t);e.target.textContent='Diagnostic copié'}catch(err){const ta=document.createElement('textarea');ta.value=t;ta.style.cssText='width:100%;height:160px;font-size:11px';ta.readOnly=true;e.target.replaceWith(ta);ta.select()}})}
    catch(e){box.innerHTML=`<li><span class="chip bad">échec</span> ${esc(e.message||String(e))}</li>`}
    finally{btn.disabled=false}})})();

/* ---- envoi des séances du plan vers le calendrier COROS (expérimental) */
export function upcomingSessions(A,nDays){const out=[];if(!A.plan)return out;const sw=swaps();const t0=A.today-DAY/2,t1=A.today+nDays*DAY;
  A.plan.W.forEach(w=>w.days.forEach((d0,k)=>{const t=w.t+k*DAY;if(t<t0||t>t1)return;const key=dayKey(w,k);const d=sw[key]&&SWAP[sw[key]]?SWAP[sw[key]].f(d0):d0;
    if(d.k==='X'||d.k==='R'||!d.km)return;out.push({date:key,name:trStr(d.title)+' · '+nf1.format(d.km)+' km',description:trStr(String(d.det||'').replace(/<[^>]+>/g,'')),steps:sessionSteps(d,w)})}));
  return out}
export async function pushCoros(A,box,dry,cible='coros'){const n=+(box.querySelector('[name="pushDays"]:checked')||{}).value||7;const sessions=upcomingSessions(A,n);
  const out=box.querySelector(`[data-push-sec="${cible}"] .push-out`);if(!sessions.length){out.innerHTML='<p class="small">Aucune séance à envoyer sur cette période.</p>';return}
  out.innerHTML='<p class="small muted">Envoi en cours…</p>';
  try{const r=await fetch(srvBase()+(cible==='nolio'?'/nolio/workouts':'/coros/workouts'),{method:'POST',headers:authH({'Content-Type':'application/json'}),body:JSON.stringify({sessions,dryRun:dry})});
    if(!r.ok)throw new Error(await r.text().catch(()=>'')||`erreur ${r.status}`);
    const j=await r.json();const okN=j.results.filter(x=>x.ok).length;const bad=j.results.filter(x=>!x.ok);
    out.innerHTML=`<div class="tw"><table><thead><tr><th>Date</th><th>Séance</th><th>État</th></tr></thead><tbody>${j.results.map((x,i)=>`<tr><td>${dFmt(Date.parse(x.date+'T00:00:00Z'))}</td><td>${esc((sessions[i]||{}).name||'')}</td><td>${x.ok?(x.dryRun?'<span class="chip info">prête</span>':(x.deja?'<span class="chip info">déjà envoyée</span>':'<span class="chip ok">envoyée</span>')):`<span class="chip bad">refusée</span> <span class="small">${esc(x.error||(x.issues||[]).slice(0,2).join(' · '))}</span>`}</td></tr>`).join('')}</tbody></table></div>`
      +(dry&&okN&&!bad.length?`<button type="button" class="btn" data-push-go>${cible==='nolio'?`Envoyer ${okN} séance${okN>1?'s':''} sur Nolio`:`Envoyer ${okN} séance${okN>1?'s':''} sur ma montre`}</button>`:'')
      +(!dry&&okN?(cible==='nolio'?`<p class="small">Séances ajoutées à ton calendrier Nolio.</p>`:`<p class="small">Séances ajoutées à ton calendrier COROS. Elles arrivent sur la montre à la prochaine synchronisation de l’appli COROS.</p>`):'')
      +(j.schema?`<p class="small">COROS demande un format de séance que Tempo ne sait pas encore remplir. Copie le diagnostic et envoie-le pour qu’on adapte Tempo.</p><button type="button" class="btn ghost sm" data-push-copy>Copier le diagnostic</button>`:'');
    const go=out.querySelector('[data-push-go]');if(go)go.addEventListener('click',()=>pushCoros(A,box,false,cible));
    const cp=out.querySelector('[data-push-copy]');if(cp)cp.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(JSON.stringify({schema:j.schema,sample:j.results[0]},null,1));cp.textContent='Diagnostic copié'}catch(e){cp.textContent='Copie impossible'}})}
  catch(e){out.innerHTML=`<p class="err">${esc(e.message||String(e))}</p>`}}
/* ---- séances en fichiers FIT (Garmin par USB, et toute montre qui lit le format FIT) */
export function fitSessions(A,nDays){const out=[];if(!A.plan)return out;const sw=swaps();const t0=A.today-DAY/2,t1=A.today+nDays*DAY;
  A.plan.W.forEach(w=>w.days.forEach((d0,k)=>{const t=w.t+k*DAY;if(t<t0||t>t1)return;const key=dayKey(w,k);const d=sw[key]&&SWAP[sw[key]]?SWAP[sw[key]].f(d0):d0;
    if(d.k==='X'||d.k==='R')return;
    if(d.parts&&d.parts.length){d.parts.forEach(p=>{if(!p.min)return;const sp=p.sport==='bike'?'bike':p.sport==='swim'?'swim':'run';out.push({date:key,name:trStr(p.title),sport:sp,steps:[{kind:'active',label:trStr(p.title).slice(0,30),durationS:p.min*60}]})});return}
    if(!d.km)return;out.push({date:key,name:trStr(d.title),sport:'run',steps:sessionSteps(d,w)})}));
  return out}
async function exportFit(A,box){const n=+(box.querySelector('[name="pushDays"]:checked')||{}).value||7;const l=fitSessions(A,n);const out=box.querySelector('.fit-out');
  if(!l.length){out.innerHTML='<p class="small">Aucune séance à exporter sur cette période.</p>';return}
  const files=l.map((x,i)=>({name:nomFichier(x.date,x.name+(l.filter(y=>y.date===x.date).length>1?'-'+(i+1):'')),data:workoutFit(x.name+' '+x.date.slice(5),x.sport,x.steps,Date.now())}));
  const zip=new File([zipStore(files)],`seances-tempo-${l[0].date}.zip`,{type:'application/zip'});
  try{if(navigator.canShare&&navigator.canShare({files:[zip]})){await navigator.share({files:[zip],title:'Séances Tempo'})}else{const a=document.createElement('a');a.href=URL.createObjectURL(zip);a.download=zip.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
    out.innerHTML=`<p class="small"><span>${`${files.length} séance${files.length>1?'s':''} dans le fichier ${zip.name}.`}</span></p>`}
  catch(e){if(e.name!=='AbortError')out.innerHTML=`<p class="err">${esc(e.message||String(e))}</p>`}}
export function addPushUi(A){const tools=document.querySelector('#plan .tools');if(!tools||!A.plan||document.querySelector('#pushBtn'))return;const st=window.__SYNC_STATUS;const coros=!!(st&&st.coros&&st.coros.connected),nolio=!!(st&&st.nolio&&st.nolio.connected);
  tools.insertAdjacentHTML('beforeend','<button type="button" class="btn ghost" id="pushBtn">Envoyer sur ma montre</button>');
  tools.insertAdjacentHTML('afterend',`<div class="pushbox" id="pushBox" hidden><b>Envoyer les prochaines séances sur ta montre</b>
    <div class="seg" role="group" aria-label="Période"><label style="padding:6px 12px"><input type="radio" name="pushDays" value="7" checked> 7 jours</label><label style="padding:6px 12px"><input type="radio" name="pushDays" value="14"> 14 jours</label></div>
    ${nolio&&!A.plan.nolio?`<div class="push-sec" data-push-sec="nolio"><b translate="no">Nolio</b><p class="small muted"><span>Vérifiées d’abord par Nolio sans rien créer, puis envoyées dans ton calendrier.</span></p>
    <div><button type="button" class="btn" data-nolio-preview>Vérifier les séances</button></div><div class="push-out"></div></div>`:''}
    ${coros?`<div class="push-sec" data-push-sec="coros"><b>COROS : envoi direct</b><p class="small muted">Expérimental. Les séances sont d’abord vérifiées sans rien créer ; tu confirmes ensuite. Les séances envoyées se suppriment dans l’appli COROS. COROS accepte les dates jusqu’à 90 jours.</p>
    <div><button type="button" class="btn" data-push-preview>Vérifier les séances</button></div><div class="push-out"></div></div>`:''}
    <div class="push-sec"><b>Fichiers de séance (.fit)</b><p class="small muted"><span>Séances structurées (échauffement, répétitions, allures cibles), une par fichier, réunies dans un .zip.</span> <span>Garmin : branche la montre à l’ordinateur, décompresse le .zip et copie les fichiers dans le dossier GARMIN/NewFiles de la montre ; les séances apparaissent dans Entraînement › Entraînements.</span> <span>L’accès Garmin de Tempo est en lecture seule : l’envoi direct n’est pas possible.</span>${coros?'':' <span>COROS : connecte ta montre dans Moi pour l’envoi direct.</span>'}</p>
    <div><button type="button" class="btn${coros?' ghost':''}" data-fit-go>Télécharger les séances (.zip)</button></div><div class="fit-out"></div></div></div>`);
  const box=$('#pushBox');$('#pushBtn').addEventListener('click',()=>{box.hidden=!box.hidden});
  const pv=box.querySelector('[data-push-preview]');if(pv)pv.addEventListener('click',()=>pushCoros(A,box,true));
  const nv=box.querySelector('[data-nolio-preview]');if(nv)nv.addEventListener('click',()=>pushCoros(A,box,true,'nolio'));
  box.querySelector('[data-fit-go]').addEventListener('click',()=>exportFit(A,box))}
HOOKS.plan.push(A=>addPushUi(A));
HOOKS.render.push(()=>updateSyncUi());
// nouvel export Strava : on garde les sorties déjà venues de la montre, la santé et le bilan
HOOKS.zip.push(async prev=>{if(prev&&prev.runs){DATA.runs=mergeRuns(DATA.runs,prev.runs.filter(r=>r.src==='montre'));DATA.lastDate=DATA.runs[DATA.runs.length-1].date;DATA.other=mergeAutres(DATA.other||[],prev.other||[]);DATA.wellness=prev.wellness;DATA.assessment=prev.assessment}await saveData()});
// météo ajoutée aux sorties : on garde les données à jour sur le téléphone

// Hors connexion : bandeau discret (l'appli marche avec les données du téléphone), synchro relancée au retour du réseau
{const ban=document.createElement('div');ban.id='horsLigne';ban.setAttribute('role','status');ban.hidden=true;ban.innerHTML='<span>Hors connexion</span> · <span>tes données restent sur le téléphone, la synchro reprendra au retour du réseau.</span>';
 const maj=()=>{if(!document.body)return;if(!ban.isConnected)document.body.appendChild(ban);ban.hidden=navigator.onLine;document.body.classList.toggle('hors-ligne',!navigator.onLine)};
 addEventListener('offline',maj);addEventListener('online',()=>{maj();const c=syncCfg();if(hasAccess()&&!SYNCING&&Date.now()-(c.last||0)>15*60e3&&window.__A)runSync(true)});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',maj);else maj();}
