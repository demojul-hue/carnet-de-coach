// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { $, HOOKS, nf1, store } from '../core/util';
import { num } from '../core/csv';
import { importZip } from '../core/zip';
import { analyse } from '../core/analyse';
import { render } from './render';

/* =====================================================================
   IMPORT
   ===================================================================== */
export let ZIPFILE=null, DATA=null;
export const drop=$('#drop'),zipIn=$('#zipInput');
['dragenter','dragover'].forEach(e=>drop.addEventListener(e,ev=>{ev.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(e=>drop.addEventListener(e,ev=>{ev.preventDefault();drop.classList.remove('over')}));
drop.addEventListener('drop',ev=>{const f=ev.dataTransfer.files[0];if(f)setZip(f)});
zipIn.addEventListener('change',()=>{if(zipIn.files[0])setZip(zipIn.files[0])});
export function setZip(f){ZIPFILE=f;$('#dropTxt').textContent=`${f.name} · ${nf1.format(f.size/1048576)} Mo`;validate()}
export const PF=['pName','pSex','pAge','pHeight','pWeight','pRest','pMax','pMonths'];
export const saved=store.get('coach-profile');if(saved)PF.forEach(k=>{if(saved[k]!=null&&$('#'+k))$('#'+k).value=saved[k]});
PF.forEach(k=>$('#'+k).addEventListener('input',()=>{validate();store.set('coach-profile',Object.fromEntries(PF.map(x=>[x,$('#'+x).value])))}));
export function profile(){const sex=$('#pSex').value,F=sex==='F',vide=x=>!num($(x).value);const estime=['#pAge','#pHeight','#pWeight','#pRest'].filter(vide).map(x=>x.slice(2).toLowerCase());
  return{estime,name:$('#pName').value.trim()||'Coureur',sex,age:num($('#pAge').value)||35,height:num($('#pHeight').value)||(F?165:177),weight:num($('#pWeight').value)||(F?60:72),hrRest:num($('#pRest').value)||60,hrMax:num($('#pMax').value),months:+$('#pMonths').value,decl:store.get('coach-niveau-declare')||null}}
// taille, poids et FC de repos manquants (la montre ne les donne pas toujours) : valeurs moyennes, marquées comme estimées,
// plutôt que de bloquer la personne sur l'accueil ; elle peut les corriger dans Moi.
export function profileOk(p){return p.age>=14&&p.age<=90&&p.height>=130&&p.weight>=35&&p.hrRest>=30&&p.hrRest<=100}
export function validate(){const p=profile();$('#runBtn').disabled=!(profileOk(p)&&(ZIPFILE||DATA));$('#runBtn').textContent=DATA&&!ZIPFILE?'Recalculer':'Lancer l’analyse'}
validate();
$('#runBtn').addEventListener('click',async()=>{
  const p=profile();if(!profileOk(p))return;
  $('#errTxt').hidden=true;$('#runBtn').disabled=true;
  try{
    if(ZIPFILE){const prev=DATA;DATA=await importZip(ZIPFILE,p.months);ZIPFILE=null;for(const f of HOOKS.zip)await f(prev)}
    render(analyse(DATA,p));
  }catch(e){console.error(e);const unread=e&&(e.name==='NotReadableError'||e.name==='NotFoundError'||/could not be read|permission/i.test(e.message||''));
    if(unread){ZIPFILE=null;$('#dropTxt').textContent='Choisis à nouveau le fichier .zip';}
    $('#errTxt').textContent=unread?'Le navigateur n’a pas pu lire le fichier. Il a sans doute été déplacé, renommé ou n’était pas entièrement sur l’ordinateur (téléchargement en cours, OneDrive, dossier réseau). Copie le .zip sur le Bureau, puis sélectionne-le à nouveau.':(e.message||String(e));$('#errTxt').hidden=false}
  validate();
});

export function __set_DATA(v) { DATA = v; return v; }
