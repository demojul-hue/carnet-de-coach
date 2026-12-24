// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
/* =====================================================================
   FIT (décodeur minimal : messages « record »)
   ===================================================================== */
import { repsDeTours, repsDuFlux } from './reps.ts';
import { qualiteCardio } from './cardiofiable.ts';
/** Capteur cardio de la sortie : « ceinture » (capteur externe ANT+/Bluetooth, ou intervalles RR), « poignet » (capteur de la
 * montre), sinon null (fichier muet). Le type 120 est le cardio dans le profil FIT. */
export function capteurCardio(st){if(!st)return null;const hr=(st.DI||[]).filter(d=>d.type===120);if(hr.some(d=>d.src!=null&&d.src<=3)||(st.rr||0)>=60)return 'ceinture';if(hr.some(d=>d.src===5))return 'poignet';return null}
export function decodeFit(buf){
  const dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
  if(buf.length<14)return null;
  const hs=buf[0];if(String.fromCharCode(buf[8],buf[9],buf[10],buf[11])!=='.FIT')return null;
  const end=Math.min(buf.length,hs+dv.getUint32(4,true));
  const defs={};let lastTs=0,p=hs;const T=[],D=[],H=[],S=[],C=[],L=[],AL=[],DI=[],SE=[];let pos=null,rr=0;
  function readData(def,p0,cts){
    if(p0+def.size>end)return end;
    let q=p0;
    // tours (laps) : durée, distance, cardio moyen, début — pour retrouver les répétitions du fractionné
    if(def.gm===19){const lap={t:null,d:null,hr:null,st:null};for(const f of def.fields){const n=f[0],s=f[1];
        if(n===8&&s===4){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF)lap.t=v/1000}
        else if(n===7&&s===4&&lap.t==null){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF)lap.t=v/1000}
        else if(n===9&&s===4){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF)lap.d=v/100}
        else if(n===15&&s===1){const v=buf[q];if(v!==0xFF&&v>0)lap.hr=v}
        else if(n===2&&s===4){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF)lap.st=v}
        else if(n===253&&s===4){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF)lastTs=v}
        q+=s}
      if(lap.t!=null&&lap.d!=null)L.push(lap);return p0+def.size}
    // bilan de la séance (session) : sport, début et totaux, pour un fichier importé seul (core/fichiers.ts)
    if(def.gm===18){const se={};for(const f of def.fields){const n=f[0],s=f[1];
        if(s===1){const v=buf[q];if(v!==0xFF){if(n===5)se.sport=v;else if(n===6)se.sub=v;else if(n===16&&v>0)se.hr=v;else if(n===17&&v>0)se.hrMax=v}}
        else if(s===2&&n===22){const v=dv.getUint16(q,def.le);if(v!==0xFFFF)se.asc=v}
        else if(s===4){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF){if(n===2)se.debut=v;else if(n===7)se.ecoule=v/1000;else if(n===8)se.t=v/1000;else if(n===9)se.d=v/100;else if(n===253)lastTs=v}}
        q+=s}
      SE.push(se);return p0+def.size}
    // capteurs branchés (device_info) : type de capteur (120 = cardio) et liaison (0-3 = ANT/ANT+/Bluetooth, 5 = intégré à la
    // montre) ; intervalles RR (hrv) : enregistrés presque seulement avec une ceinture cardio
    if(def.gm===23){const di={type:null,src:null};for(const f of def.fields){const n=f[0],s=f[1];if(n===1&&s===1&&buf[q]!==0xFF)di.type=buf[q];else if(n===25&&s===1&&buf[q]!==0xFF)di.src=buf[q];else if(n===253&&s===4){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF)lastTs=v}q+=f[1]}if(di.type!=null)DI.push(di);return p0+def.size}
    if(def.gm===78){for(const f of def.fields){if(f[0]===0)rr+=Math.floor(f[1]/2);q+=f[1]}return p0+def.size}
    if(def.gm!==20){for(const f of def.fields){if(f[0]===253&&f[1]===4){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF)lastTs=v}q+=f[1]}return p0+def.size}
    let ts=cts,dist=null,hr=null,spd=null,esp=null,cad=null,alt=null;
    for(const f of def.fields){const n=f[0],s=f[1];
      if(n===253&&s===4){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF){ts=v;lastTs=v}}
      // position du départ (semicercles → degrés), pour la météo de la sortie
      else if(n===0&&s===4&&!pos){const la=dv.getInt32(q,def.le);if(la!==0x7FFFFFFF&&la!==0)pos=[la*180/2147483648,null]}
      else if(n===1&&s===4&&pos&&pos[1]==null){const lo=dv.getInt32(q,def.le);if(lo!==0x7FFFFFFF)pos[1]=lo*180/2147483648}
      else if(n===5&&s===4){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF)dist=v/100}
      else if(n===3&&s>=1){const v=buf[q];if(v!==0xFF&&v>0)hr=v}
      else if(n===6&&s===2){const v=dv.getUint16(q,def.le);if(v!==0xFFFF)spd=v/1000}
      else if(n===73&&s===4){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF)esp=v/1000}
      // altitude (2) ou altitude étendue (78) : échelle 5, décalage 500 m
      else if(n===2&&s===2&&alt==null){const v=dv.getUint16(q,def.le);if(v!==0xFFFF)alt=v/5-500}
      else if(n===78&&s===4){const v=dv.getUint32(q,def.le);if(v!==0xFFFFFFFF)alt=v/5-500}
      else if(n===4&&s>=1){const v=buf[q];if(v!==0xFF&&v>0)cad=v}
      q+=s}
    if(ts!=null){T.push(ts);D.push(dist);H.push(hr);S.push(esp??spd);C.push(cad);AL.push(alt)}
    return p0+def.size;
  }
  try{
    while(p<end){const h=buf[p++];
      if(h&0x80){const def=defs[(h>>5)&3];if(!def)break;const off=h&0x1f;let ts=(lastTs&~0x1f)+off;if(off<(lastTs&0x1f))ts+=0x20;lastTs=ts;p=readData(def,p,ts)}
      else if(h&0x40){const lt=h&0x0f,dev=h&0x20;p++;const le=buf[p++]===0;const gm=le?dv.getUint16(p,true):dv.getUint16(p,false);p+=2;const nf=buf[p++];const fields=[];let size=0;
        for(let i=0;i<nf;i++){fields.push([buf[p],buf[p+1]]);size+=buf[p+1];p+=3}
        if(dev){const nd=buf[p++];for(let i=0;i<nd;i++){size+=buf[p+1];p+=3}}
        defs[lt]={gm,le,fields,size}}
      else{const def=defs[h&0x0f];if(!def)break;p=readData(def,p,null)}
    }
  }catch(e){}
  // horodatage aberrant (montre ou appli qui saute de plusieurs jours, ou revient en arrière) : on garde le plus long morceau continu
  if(T.length>30){
    let s0=0,e0=T.length,a2=0,lg=0;for(let i=1;i<=T.length;i++){if(i===T.length||T[i]<T[i-1]||T[i]-T[i-1]>3600){if(i-a2>lg){lg=i-a2;s0=a2;e0=i}a2=i}}
    if(s0>0||e0<T.length)for(const X of [T,D,H,S,C,AL]){X.splice(e0);X.splice(0,s0)}}
  if(T.length<=30){
    // fichiers FIT enchaînés (réglages puis activité) : on essaie le fichier suivant
    const nx=end+2;if(nx+14<buf.length&&String.fromCharCode(buf[nx+8],buf[nx+9],buf[nx+10],buf[nx+11])==='.FIT')return decodeFit(buf.subarray(nx));
    return null}
  return {T,D,H,S,C,L,AL,DI,SE,rr,pos:pos&&pos[1]!=null?[+pos[0].toFixed(4),+pos[1].toFixed(4)]:null};
}
export const BEST_D=[1000,1500,3000,5000,10000,21097.5,42195];
export const MMS_T=[60,180,300,600,1200,1800,3600,5400,7200];
export function streamStats(st,hrG){
  const n=st.T.length,t=new Float64Array(n),d=new Float64Array(n);const t0=st.T[0];
  let lastD=0;
  for(let i=0;i<n;i++){t[i]=st.T[i]-t0;let di=st.D[i];
    if(di==null){const dt=i?Math.min(t[i]-t[i-1],10):0;di=lastD+(st.S[i]||0)*dt}
    if(di<lastD)di=lastD;if(i){const dt=Math.max(1,t[i]-t[i-1]);if((di-lastD)/dt>8){const sp=st.S[i];di=lastD+(sp&&sp<8?sp*dt:0)}}d[i]=di;lastD=di}
  const hist=new Float32Array(231);
  for(let i=1;i<n;i++){const dt=t[i]-t[i-1];if(dt<=0||dt>10)continue;const h=st.H[i];if(h==null||h<35||h>230)continue;if(d[i]-d[i-1]<0.3*dt)continue;hist[h]+=dt}
  const best={};
  for(const L of BEST_D){if(d[n-1]<L)continue;let j=0,b=Infinity;
    for(let i=0;i<n;i++){if(j<i)j=i;while(j<n&&d[j]-d[i]<L)j++;if(j>=n)break;const seg=d[j]-d[j-1];const over=d[j]-d[i]-L;const tj=seg>0?t[j]-(over/seg)*(t[j]-t[j-1]):t[j];const tt=tj-t[i];if(tt>0&&tt<b)b=tt}
    if(isFinite(b)&&L/b<7.2)best[L]=b}
  const idxAt=T=>{let lo=0,hi=n-1;while(lo<hi){const m=(lo+hi)>>1;if(t[m]<T)lo=m+1;else hi=m}return lo};
  const dur=t[n-1];
  // vitesse moyenne maximale par durée
  const mms={};
  for(const T of MMS_T){if(dur<T*0.98)continue;let j=0,b=0;for(let i=0;i<n;i++){if(j<i)j=i;while(j+1<n&&t[j+1]-t[i]<=T)j++;if(t[j]-t[i]>=T*0.95){const dd=d[j]-d[i];if(dd>b)b=dd}}if(b>0&&b/T<7.2)mms[T]=b/T}
  // temps au kilomètre
  const splits=[];let nk=1000,lt=0;for(let i=1;i<n;i++){while(d[i]>=nk){const seg=d[i]-d[i-1];const ti=seg>0?t[i-1]+(nk-d[i-1])/seg*(t[i]-t[i-1]):t[i];splits.push(ti-lt);lt=ti;nk+=1000}}
  // découplage FC/allure (sorties ≥ 75 min, hors 10 premières minutes)
  let dec=null,steady=false;
  if(dur>=4500){const s0=600,mid=s0+(dur-s0)/2;const a={d:0,t:0,h:0},b={d:0,t:0,h:0};
    for(let i=1;i<n;i++){if(t[i]<s0)continue;const dt=t[i]-t[i-1];if(dt<=0||dt>10)continue;const h=st.H[i];if(!h)continue;const o=t[i]<mid?a:b;o.d+=d[i]-d[i-1];o.t+=dt;o.h+=h*dt}
    // découplage seulement si les deux moitiés sont courues (plus de 1,5 m/s) ; au-delà de ±30 %, c'est un artefact (arrêts, capteur)
    if(a.t>900&&b.t>900&&a.d/a.t>1.5&&b.d/b.t>1.5){const e1=(a.d/a.t)/(a.h/a.t),e2=(b.d/b.t)/(b.h/b.t);dec=(e1-e2)/e1;if(!isFinite(dec)||Math.abs(dec)>0.3)dec=null}
    const bl=[];for(let T=s0;T+300<=dur;T+=300){const i=idxAt(T),j=idxAt(T+300);if(t[j]>t[i])bl.push((d[j]-d[i])/(t[j]-t[i]))}
    if(bl.length>=6){const m=bl.reduce((x,y)=>x+y,0)/bl.length;const sd=Math.sqrt(bl.reduce((x,y)=>x+(y-m)**2,0)/bl.length);steady=sd/m<0.10}}
  // cadence par vitesse
  const cadT=new Float32Array(18),cadW=new Float32Array(18);let cF=null;
  if(st.C.some(c=>c)){const e=[0,0],l=[0,0];
    for(let i=1;i<n;i++){const dt=t[i]-t[i-1];if(dt<=0||dt>10)continue;const c=st.C[i];if(!c||c<60||c>130)continue;const v=st.S[i]!=null?st.S[i]:(d[i]-d[i-1])/dt;if(v<2.5||v>=7)continue;const k=Math.floor((v-2.5)/0.25);cadT[k]+=c*2*dt;cadW[k]+=dt;
      if(dur>=4500&&v>2.5){if(t[i]>600&&t[i]<600+(dur-600)/3){e[0]+=c*2*dt;e[1]+=dt}else if(t[i]>dur-(dur-600)/3){l[0]+=c*2*dt;l[1]+=dt}}}
    if(e[1]>600&&l[1]>600)cF=(l[0]/l[1])/(e[0]/e[1])-1}
  // récupération cardiaque 60 s après un effort intense
  const hrr=[];
  if(hrG){const thr=0.88*hrG;let i=1;while(i<n){const h=st.H[i];if(h&&h>=thr){const ib=idxAt(t[i]-60),i60=idxAt(t[i]+60);
      if(i60<n-1&&t[i60]-t[i]>=55&&t[i]-t[ib]>=50){const vb=(d[i]-d[ib])/(t[i]-t[ib]),va=(d[i60]-d[i])/(t[i60]-t[i]);
        if(vb>3.2&&va<0.6*vb){let pk=i;const ie=idxAt(t[i]+12);for(let k=i;k<=ie;k++)if((st.H[k]||0)>(st.H[pk]||0))pk=k;const ip=idxAt(t[pk]+60);if(st.H[ip]&&t[ip]-t[pk]>=55&&t[ip]-t[pk]<=70)hrr.push(st.H[pk]-st.H[ip]);i=idxAt(t[i]+150);continue}}}
      i++}}
  // répétitions du fractionné : d'après les tours, sinon d'après la vitesse (core/reps.ts)
  // dénivelé positif (altitude lissée, marche de 3 m) : sur un parcours vallonné, les écarts de vitesse viennent des côtes et des
  // descentes, pas de répétitions : la vitesse seule ne suffit plus, seuls les tours (laps) comptent
  let asc=0;{let ref=null;for(const a of st.AL||[]){if(a==null)continue;if(ref==null){ref=a;continue}if(a-ref>=3){asc+=a-ref;ref=a}else if(ref-a>=3)ref=a}}
  const kmT=d[n-1]/1000;const vallonne=kmT>0&&asc/kmT>15;
  let rp=null;try{rp=repsDeTours(st.L||[])||(vallonne?null:repsDuFlux(t,d,st.H))}catch(e){rp=null}
  // tours enregistrés par la montre (temps, distance, cardio moyen), gardés pour le détail de la séance
  const laps=(st.L||[]).filter(l=>l.t>0).slice(0,300).map(l=>({t:Math.round(l.t*10)/10,d:Math.round(l.d),...(l.hr?{hr:l.hr}:{})}));
  // fiabilité du cardio et blocs réguliers pour le niveau (core/cardiofiable.ts) ; fitV 2 = fichier lu avec ces contrôles
  let q=null;try{q=qualiteCardio({t,d,H:st.H,C:st.C,AL:st.AL},hrG||null)}catch(e){q=null}
  const capteur=capteurCardio(st);
  return {hist,best,mms,splits,dec,steady,cadT,cadW,cadFade:cF,hrr,reps:rp,repsV:1,laps,lapsV:1,asc:Math.round(asc),...(st.pos?{pos:st.pos}:{}),
    hrQ:q?{ok:q.ok,r:q.raisons}:null,blocs:q&&q.ok?q.blocs:[],capteur,fitV:2};
}
