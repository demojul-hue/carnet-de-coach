// @ts-nocheck — lecture de .zip et .gz, sans interface (servie à l'appli V2 et à l'ancienne).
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
  async function read(name,asText=false){
    const en=entries.get(name);if(!en)return null;
    const lh=new DataView(await file.slice(en.off,en.off+30).arrayBuffer());
    const start=en.off+30+lh.getUint16(26,true)+lh.getUint16(28,true);const blob=file.slice(start,start+en.csize);
    let out;if(en.method===0)out=new Uint8Array(await blob.arrayBuffer());else if(en.method===8)out=await inflateRaw(blob);else throw new Error('Compression .zip non prise en charge');
    return asText?td.decode(out):out;
  }
  return{names:[...entries.keys()],has:n=>entries.has(n),read};
}
