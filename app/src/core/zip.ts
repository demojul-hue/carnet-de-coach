// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { $, DAY, sleep } from './util';
import { mapActivities, parseCSV } from './csv';
import { decodeFit, streamStats } from './fit';
import { profile } from '../ui/setup';

export function prog(f,txt){$('#progWrap').hidden=false;$('#progBar').style.width=Math.round(f*100)+'%';$('#progTxt').textContent=txt}
/* Lecteur de .zip par morceaux : ne charge jamais l’archive entière en mémoire (exports de plusieurs centaines de Mo, iPhone compris). */
export async function inflateRaw(blob){
  if(typeof DecompressionStream!=='undefined'){try{return new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}catch(e){}}
  if(window.pako)return pako.inflateRaw(new Uint8Array(await blob.arrayBuffer()));
  throw new Error('Ton navigateur ne sait pas décompresser ce .zip. Mets à jour iOS ou utilise Chrome.');
}
export async function gunzip(u8){
  if(window.pako)return pako.ungzip(u8);
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
export async function openZip(file){
  const size=file.size;const tailLen=Math.min(size,65557+22);
  const tail=new Uint8Array(await file.slice(size-tailLen).arrayBuffer());const dv=new DataView(tail.buffer);
  let e=-1;for(let i=tail.length-22;i>=0;i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break}}
  if(e<0)throw new Error('Ce fichier n’est pas un .zip lisible. Retélécharge l’export Strava.');
  let count=dv.getUint16(e+10,true),cdSize=dv.getUint32(e+12,true),cdOff=dv.getUint32(e+16,true);
  if(count===0xFFFF||cdSize===0xFFFFFFFF||cdOff===0xFFFFFFFF){const l=e-20;
    if(l>=0&&dv.getUint32(l,true)===0x07064b50){const z64=Number(dv.getBigUint64(l+8,true));const z=new DataView(await file.slice(z64,z64+56).arrayBuffer());
      if(z.getUint32(0,true)===0x06064b50){count=Number(z.getBigUint64(32,true));cdSize=Number(z.getBigUint64(40,true));cdOff=Number(z.getBigUint64(48,true))}}}
  const cd=new Uint8Array(await file.slice(cdOff,cdOff+cdSize).arrayBuffer());const cv=new DataView(cd.buffer);const td=new TextDecoder();
  const entries=new Map();let p=0;
  for(let n=0;n<count&&p+46<=cd.length;n++){
    if(cv.getUint32(p,true)!==0x02014b50)break;
    const method=cv.getUint16(p+10,true);let csize=cv.getUint32(p+20,true),usize=cv.getUint32(p+24,true);
    const nl=cv.getUint16(p+28,true),xl=cv.getUint16(p+30,true),cl=cv.getUint16(p+32,true);let off=cv.getUint32(p+42,true);
    const name=td.decode(cd.subarray(p+46,p+46+nl));
    if(csize===0xFFFFFFFF||usize===0xFFFFFFFF||off===0xFFFFFFFF){let q=p+46+nl;const end=q+xl;
      while(q+4<=end){const id=cv.getUint16(q,true),sz=cv.getUint16(q+2,true);if(id===1){let r=q+4;if(usize===0xFFFFFFFF){usize=Number(cv.getBigUint64(r,true));r+=8}if(csize===0xFFFFFFFF){csize=Number(cv.getBigUint64(r,true));r+=8}if(off===0xFFFFFFFF)off=Number(cv.getBigUint64(r,true))}q+=4+sz}}
    if(!name.endsWith('/'))entries.set(name,{method,csize,off});
    p+=46+nl+xl+cl;
  }
  async function read(name,asText){
    const en=entries.get(name);if(!en)return null;
    const lh=new DataView(await file.slice(en.off,en.off+30).arrayBuffer());
    const start=en.off+30+lh.getUint16(26,true)+lh.getUint16(28,true);const blob=file.slice(start,start+en.csize);
    let out;if(en.method===0)out=new Uint8Array(await blob.arrayBuffer());else if(en.method===8)out=await inflateRaw(blob);else throw new Error('Compression .zip non prise en charge');
    return asText?td.decode(out):out;
  }
  return{names:[...entries.keys()],has:n=>entries.has(n),read};
}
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
