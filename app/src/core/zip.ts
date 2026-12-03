// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { $, DAY, sleep } from './util';
import { mapActivities, parseCSV } from './csv';
import { decodeFit, streamStats } from './fit';
import { profile } from '../ui/setup';

export function prog(f,txt){$('#progWrap').hidden=false;$('#progBar').style.width=Math.round(f*100)+'%';$('#progTxt').textContent=txt}
export { inflateRaw, gunzip, openZip } from './zipread';
import { gunzip, openZip } from './zipread';
export async function importZip(file,months){
  prog(0.02,'Ouverture du .zip…');
  const zip=await openZip(file);
  const csvPath=zip.names.find(n=>/(^|\/)activities\.csv$/i.test(n));
  if(!csvPath)throw new Error('Aucun fichier activities.csv dans ce .zip. Il faut l’export complet du compte Strava, pas un export d’activité seule.');
  const root=csvPath.replace(/activities\.csv$/i,'');
  const runs=mapActivities(parseCSV(await zip.read(csvPath,true)));
  if(!runs.length)throw new Error('Aucune sortie de course à pied trouvée dans activities.csv.');
  const lastDate=runs[runs.length-1].date;const cutoff=months>=999?0:lastDate-months*30.44*DAY;
  const todo=runs.filter(r=>r.date>=cutoff&&/\.fit(\.gz)?$/i.test(r.file));
  const pr=profile();const hrG=pr.hrMax||(pr.sex==='F'?206-0.88*pr.age:208-0.7*pr.age);
  let done=0,ok=0;
  for(const r of todo){
    const zn=zip.has(root+r.file)?root+r.file:zip.has(r.file)?r.file:null;
    if(zn){try{let b=await zip.read(zn);if(/\.gz$/i.test(r.file))b=await gunzip(b);const st=decodeFit(b);if(st){Object.assign(r,streamStats(st,hrG));r.hasStream=true;ok++}}catch(e){}}
    done++;if(done%6===0||done===todo.length){prog(0.05+0.95*done/todo.length,`Lecture des fichiers .fit : ${done} / ${todo.length}`);await sleep()}
  }
  prog(1,`${runs.length} sorties lues, dont ${ok} analysées seconde par seconde.`);
  return {runs,lastDate,streamed:ok,cutoff};
}
