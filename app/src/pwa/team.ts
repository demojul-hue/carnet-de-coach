// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { cite } from '../core/sources';
import { $, HOOKS, dFmt, esc, nf1, store } from '../core/util';
import { selectTab } from '../ui/render';
import { trStr } from '../ui/i18n';
import { authH, hasAccess, srvBase, syncCfg } from './sync';

/* =====================================================================
   ÉQUIPES ET CONCOURS « MOST IMPROVED RUNNER » (appli installable)
   Le score est calculé par le serveur à partir de la montre ; l'appli ne fait que l'afficher.
   ===================================================================== */
export const TEAM={me:null,board:null,cur:store.get('coach-team-cur')||null,view:'rolling',loading:false,msg:'',invite:null,refreshed:0};
{const q=new URLSearchParams(location.search).get('team');if(q&&/^[A-Za-z0-9_-]{8,24}$/.test(q)){store.set('coach-team-invite',q);try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}}}
export async function teamApi(path,opts={}){const base=srvBase();if(!base||!syncCfg().token)throw new Error('Connecte d’abord ta montre.');
  const r=await fetch(base+path,{...opts,headers:authH(opts.body?{'Content-Type':'application/json'}:{}),cache:'no-store'});
  if(!r.ok)throw new Error(await r.text().catch(()=>'')||`erreur ${r.status}`);return r.json()}
export const teamPost=(p,b)=>teamApi(p,{method:'POST',body:JSON.stringify(b||{})});
/** Photo recadrée en carré et réduite sur le téléphone avant l'envoi (≈ 10 Ko). */
export async function squarePhoto(file){const url=URL.createObjectURL(file);try{const img=await new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ko;i.src=url});
  const s=Math.min(img.naturalWidth,img.naturalHeight);const c=document.createElement('canvas');c.width=c.height=192;
  c.getContext('2d').drawImage(img,(img.naturalWidth-s)/2,(img.naturalHeight-s)/2,s,s,0,0,192,192);
  for(const q of[.82,.7,.55]){const d=c.toDataURL('image/jpeg',q);if(d.length<85000)return d}throw new Error('Photo trop lourde.')}finally{URL.revokeObjectURL(url)}}
export const initials=n=>String(n||'?').trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
export const avatar=(m,cls='')=>m&&m.photo?`<img class="ava ${cls}" src="${esc(m.photo)}" alt="">`:`<span class="ava ava-i ${cls}" translate="no">${esc(initials(m&&m.name))}</span>`;
export const pctTxt=p=>(p>0?'+':'')+nf1.format(p)+' %';

export async function teamLoad(){TEAM.loading=true;renderTeam();
  try{TEAM.me=await teamApi('/me');const ids=TEAM.me.teams.map(t=>t.id);if(!ids.includes(TEAM.cur))TEAM.cur=ids[0]||null;store.set('coach-team-cur',TEAM.cur);
    const inv=store.get('coach-team-invite');TEAM.invite=null;
    if(inv){try{const pv=await teamApi('/teams/preview?code='+encodeURIComponent(inv));if(pv.member){store.set('coach-team-invite',null);TEAM.cur=pv.id}else TEAM.invite=pv}catch(e){store.set('coach-team-invite',null)}}
    TEAM.board=TEAM.cur?await teamApi('/teams/'+TEAM.cur):null;TEAM.msg=''}
  catch(e){TEAM.msg=e.message||String(e)}finally{TEAM.loading=false;renderTeam()}
  // score de plus de 6 h (ou jamais calculé) : on demande au serveur de le recalculer depuis la montre
  const sc=TEAM.me&&TEAM.me.score;if(TEAM.me&&TEAM.me.teams.length&&(!sc||Date.now()-sc.at>6*3600e3)&&Date.now()-TEAM.refreshed>10*60e3){TEAM.refreshed=Date.now();teamRefreshScore()}}
export async function teamRefreshScore(){TEAM.msg='Calcul de ton score à partir de ta montre…';renderTeam();
  try{await teamPost('/me/score/refresh');TEAM.msg='';await teamLoad()}catch(e){TEAM.msg=e.message||String(e);renderTeam()}}
export async function teamAct(fn,okMsg){try{TEAM.msg='';await fn();if(okMsg)TEAM.msg=okMsg;await teamLoad()}catch(e){TEAM.msg=e.message||String(e);renderTeam()}}

export function podiumHtml(list){const slot=(m,place)=>`<div class="pod p${place}">${m?`${avatar(m,'pod-ava')}<b translate="no">${esc(m.name)}</b><span class="pod-pct">${pctTxt(m.pct)}</span>`:`<span class="ava ava-i pod-ava ava-empty">—</span><b class="muted">—</b><span class="pod-pct">&nbsp;</span>`}
    <div class="step"><i>${place}</i></div></div>`;
  return`<div class="podium" role="img" aria-label="Podium">${slot(list[1],2)}${slot(list[0],1)}${slot(list[2],3)}</div>`}
export function boardHtml(B){
  const byId=Object.fromEntries(B.members.map(m=>[m.id,m]));const seasonOk=B.members.some(m=>m.season);
  const views=[['rolling','12 derniers mois'],...(seasonOk?[['season',`Saison ${B.year}`]]:[]),...Object.keys(B.archives||{}).sort().reverse().map(y=>['a'+y,`Podium ${y}`])];
  if(!views.some(v=>v[0]===TEAM.view))TEAM.view='rolling';
  const seg=`<div class="seg" role="group" aria-label="Période">${views.map(([k,l])=>`<button type="button" data-tview="${k}" aria-pressed="${TEAM.view===k}">${esc(l)}</button>`).join('')}</div>`;
  if(TEAM.view.startsWith('a')){const A=B.archives[TEAM.view.slice(1)];
    return seg+podiumHtml(A.podium.slice(0,3))+`<p class="cap"><span>Saison ${esc(TEAM.view.slice(1))} : niveau de janvier-mars comparé à celui d’octobre-décembre.</span> <span>Classement figé le ${dFmt(A.frozen)}.</span></p>`}
  const key=TEAM.view==='season'?'season':'rolling';const rows=B.order[key].map(id=>byId[id]);const ranked=rows.filter(m=>m[key]&&m[key].eligible);
  const table=`<div class="tw"><table class="tboard"><thead><tr><th>#</th><th>Coureur</th><th>Niveau (VDOT)</th><th>Progression</th></tr></thead><tbody>${rows.map(m=>{const s=m[key];const i=ranked.indexOf(m);
      return`<tr class="${m.me?'me':''}"><td>${i>=0?i+1:'–'}</td><td><span class="who">${avatar(m,'ava-s')}<span translate="no">${esc(m.name)}</span>${m.me?' <span class="chip info">toi</span>':''}</span></td>`
      +(s&&s.eligible?`<td class="lvl">${nf1.format(s.start)} → ${nf1.format(s.end)}</td><td><b class="${s.pct>=0?'ok-txt':''}">${pctTxt(s.pct)}</b></td>`
        :`<td colspan="2" class="small muted">${!m.at?'Score pas encore calculé':`Pas encore assez de sorties : ${s?s.nStart:0} sur 2 au début, ${s?s.nEnd:0} sur 2 à la fin`}</td>`)+`</tr>`}).join('')}</tbody></table></div>`;
  const span=key==='season'?`Saison ${B.year} : niveau de janvier-mars comparé à celui des 3 derniers mois.`:'Classement sur les 12 derniers mois.';
  const at=B.members.map(m=>m.at).filter(Boolean);
  return seg+podiumHtml(ranked.slice(0,3).map(m=>({...m,pct:m[key].pct})))+table
    +`<p class="cap"><span>${span}</span> ${at.length?`<span>Scores mis à jour automatiquement chaque jour.</span> <span>Plus ancien : ${dFmt(Math.min(...at))}.</span>`:''}</p>`}

export function renderTeam(){const el=$('#equipe');if(!el)return;
  const head=`<div class="tabhead"><span class="eyebrow">Concours d’équipe</span><h2>Most Improved Runner</h2><p class="lede">Qui a le plus progressé cette année ? Ton serveur compare ton niveau en début et en fin de période, à partir des sorties de ta montre. Personne ne peut tricher, et personne ne voit tes sorties : seulement ton nom, ta photo et ta progression.</p></div>`;
  if(!hasAccess()){el.innerHTML=head+`<div class="card"><h3>Connecte ta montre pour participer</h3><p class="cap">Le classement est calculé à partir des données de ta montre COROS ou Garmin.</p><div><button type="button" class="btn" data-tgo="setup">Connecter ma montre</button></div></div>`;return}
  const me=TEAM.me;const msg=TEAM.msg?`<p class="${/…$/.test(TEAM.msg)?'small muted':'err'}">${esc(TEAM.msg)}</p>`:'';
  if(!me){el.innerHTML=head+msg+(TEAM.loading?'<p class="small muted">Chargement…</p>':'');return}
  const p=me.profile||{};const named=!!p.name;
  const profile=`<div class="card s12 tprofile"><h3>Ton profil de coureur</h3>
    <div class="tp-row"><label class="tp-photo" title="Changer la photo">${avatar({name:p.name||$('#pName').value,photo:p.photo},'ava-l')}<span class="tp-edit">Photo</span><input type="file" accept="image/*" id="tPhoto" hidden></label>
    <div class="field tp-name"><label for="tName">Nom d’utilisateur</label><input id="tName" type="text" maxlength="30" autocomplete="nickname" value="${esc(p.name||$('#pName').value||'')}" placeholder="ex. Julien D."></div>
    <button type="button" class="btn" id="tNameSave">${named?'Enregistrer':'Valider mon nom'}</button></div>
    ${named?'':'<p class="small muted">Choisis un nom (et une photo si tu veux) : ils s’affichent dans le classement de tes équipes.</p>'}</div>`;
  const inv=TEAM.invite?`<div class="card s12 tinvite"><h3>Invitation</h3><p><span>Tu es invité à rejoindre l’équipe</span> <b translate="no">${esc(TEAM.invite.name)}</b> <span>${TEAM.invite.members>1?`(${TEAM.invite.members} membres)`:'(1 membre)'}</span></p>
    <div class="actions"><button type="button" class="btn" data-tjoin="${esc(TEAM.invite.id)}" ${named?'':'disabled'}>Rejoindre l’équipe</button><button type="button" class="btn ghost" id="tInvNo">Ignorer</button></div>${named?'':'<p class="small muted">Choisis d’abord ton nom d’utilisateur ci-dessus.</p>'}</div>`:'';
  const T=me.teams;const cur=T.find(t=>t.id===TEAM.cur);
  const teams=`<div class="card s12"><h3>Tes équipes</h3>
    ${T.length?`<div class="seg tteams" role="group" aria-label="Équipes">${T.map(t=>`<button type="button" data-tteam="${esc(t.id)}" aria-pressed="${t.id===TEAM.cur}" translate="no">${esc(t.name)} · ${t.members}</button>`).join('')}</div>
      <div class="actions"><button type="button" class="btn" id="tInvite">Inviter des coureurs</button><button type="button" class="btn ghost sm" id="tLeave">Quitter cette équipe</button><span class="small muted">Code : <b class="mono" translate="no">${esc(cur?cur.id:'')}</b></span></div>`
      :'<p class="cap">Tu n’es dans aucune équipe pour l’instant : crée la tienne et invite tes amis, ou rejoins une équipe avec son code.</p>'}
    <div class="tforms"><div class="field"><label for="tNew">Créer une équipe</label><input id="tNew" type="text" maxlength="40" placeholder="ex. Les Liégeois"></div><button type="button" class="btn ghost" id="tCreate" ${named?'':'disabled'}>Créer</button>
      <div class="field"><label for="tCode">Rejoindre avec un code</label><input id="tCode" type="text" maxlength="24" placeholder="code reçu"></div><button type="button" class="btn ghost" id="tJoin" ${named?'':'disabled'}>Rejoindre</button></div></div>`;
  const board=TEAM.board?`<div class="card s12 tboardcard"><h3 translate="no">${esc(TEAM.board.name)}</h3>${boardHtml(TEAM.board)}
      <div class="actions"><button type="button" class="btn ghost sm" id="tRefresh">Recalculer mon score</button></div></div>`:'';
  const method=`<div class="card s12"><h3>Comment la progression est calculée</h3><ol class="tsteps">
      <li><b>Chaque sortie de 3 km ou plus</b> (hors trail et tapis) donne un indice de niveau, le VDOT : ce que ton chrono et ta distance disent de ta capacité aérobie, selon les formules de Daniels et Gilbert${cite('daniels')}.</li>
      <li><b>Ton niveau sur 3 mois</b> = la moyenne de tes 2 meilleures sorties de ces 3 mois. Deux sorties minimum, pour qu’une seule journée exceptionnelle ne fausse rien.</li>
      <li><b>Progression</b> = ton niveau des 3 derniers mois comparé à celui des 3 premiers mois de la période, en %.</li></ol>
    <p class="cap">Périodes : les 12 derniers mois (le classement bouge en continu), et la saison civile, janvier-mars contre octobre-décembre, dont le podium est figé et archivé en fin d’année. C’est une progression brute : les coureurs qui débutent progressent plus vite, c’est la règle du jeu. Tes coéquipiers voient seulement ton nom, ta photo, tes deux niveaux et ta progression.</p></div>`;
  el.innerHTML=head+msg+`<div class="g12">${profile}${inv}${teams}${board}${method}</div>`;
  // événements
  const on=(sel,ev,fn)=>{const x=el.querySelector(sel);if(x)x.addEventListener(ev,fn)};
  on('[data-tgo]','click',()=>{$('#editBtn').click()});
  on('#tPhoto','change',async e=>{const f=e.target.files[0];if(!f)return;teamAct(async()=>{await teamPost('/me/profile',{photo:await squarePhoto(f)})},'Photo enregistrée.')});
  const saveName=()=>teamAct(()=>teamPost('/me/profile',{name:$('#tName').value}),'Nom enregistré.');
  on('#tNameSave','click',saveName);on('#tName','keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveName()}});
  on('#tCreate','click',()=>teamAct(async()=>{const t=await teamPost('/teams',{name:$('#tNew').value});TEAM.cur=t.id;store.set('coach-team-cur',t.id)},'Équipe créée : invite tes amis.'));
  on('#tJoin','click',()=>teamAct(async()=>{const t=await teamPost('/teams/join',{code:$('#tCode').value});TEAM.cur=t.id;store.set('coach-team-cur',t.id)}));
  el.querySelectorAll('[data-tjoin]').forEach(b=>b.addEventListener('click',()=>teamAct(async()=>{const t=await teamPost('/teams/join',{code:b.dataset.tjoin});store.set('coach-team-invite',null);TEAM.cur=t.id;store.set('coach-team-cur',t.id)},'Bienvenue dans l’équipe !')));
  on('#tInvNo','click',()=>{store.set('coach-team-invite',null);TEAM.invite=null;renderTeam()});
  el.querySelectorAll('[data-tteam]').forEach(b=>b.addEventListener('click',async()=>{TEAM.cur=b.dataset.tteam;store.set('coach-team-cur',TEAM.cur);TEAM.view='rolling';await teamLoad()}));
  el.querySelectorAll('[data-tview]').forEach(b=>b.addEventListener('click',()=>{TEAM.view=b.dataset.tview;renderTeam()}));
  on('#tLeave','click',()=>{if(cur&&confirmLeave(cur.name))teamAct(()=>teamPost('/teams/leave',{id:cur.id}))});
  on('#tRefresh','click',()=>{TEAM.refreshed=Date.now();teamRefreshScore()});
  on('#tInvite','click',async e=>{if(!cur)return;const link=new URL('./?team='+encodeURIComponent(cur.id),location.href).href;
    const text=`« ${cur.name} » · `+trStr('Rejoins mon équipe sur le Carnet de coach : qui sera le Most Improved Runner ?');
    try{if(navigator.share){await navigator.share({title:'Carnet de coach',text,url:link});return}}catch(err){if(err&&err.name==='AbortError')return}
    try{await navigator.clipboard.writeText(text+' '+link);e.target.textContent='Lien copié'}catch(err){prompt('Lien d’invitation',link)}});
}
// confirmation sans boîte de dialogue bloquante : deuxième appui dans les 4 secondes
export let LEAVE_AT=0;export function confirmLeave(name){if(Date.now()-LEAVE_AT<4000){LEAVE_AT=0;return true}LEAVE_AT=Date.now();TEAM.msg=`Appuie encore une fois sur « Quitter cette équipe » pour confirmer.`;renderTeam();return false}
export function openTeam(){renderTeam();if(hasAccess())teamLoad()}
HOOKS.tab.push(id=>{if(id==='equipe')openTeam()});
HOOKS.render.push((A,h)=>{if(h==='equipe'||(store.get('coach-team-invite')&&!window.__TEAM_INV_SHOWN)){window.__TEAM_INV_SHOWN=true;selectTab('equipe')}});
