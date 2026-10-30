// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
/* =====================================================================
   CSV
   ===================================================================== */
export function parseCSV(text){
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true; else if(c===','){row.push(f);f=''} else if(c==='\n'){row.push(f);rows.push(row);row=[];f=''} else if(c!=='\r')f+=c;}
  if(f!==''||row.length){row.push(f);rows.push(row)}
  return rows;
}
export const MONTHS={janv:0,jan:0,janvier:0,january:0,févr:1,fevr:1,février:1,feb:1,february:1,mars:2,mar:2,mrt:2,march:2,maart:2,avr:3,avril:3,apr:3,april:3,mai:4,may:4,mei:4,juin:5,jun:5,june:5,juni:5,juil:6,juillet:6,jul:6,july:6,juli:6,août:7,aout:7,aug:7,august:7,augustus:7,sept:8,sep:8,september:8,oct:9,okt:9,october:9,oktober:9,octobre:9,nov:10,november:10,novembre:10,déc:11,dec:11,december:11,décembre:11};
export function parseDate(s){
  s=String(s).trim();let m=s.match(/^(\d{1,2})\.?\s+([^\s\d,]+)\.?\s+(\d{4}),?\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)?/i);
  if(m){const mo=MONTHS[m[2].toLowerCase().replace('.','')];if(mo!=null){let h=+m[4];if(m[7]){if(/pm/i.test(m[7])&&h<12)h+=12;if(/am/i.test(m[7])&&h===12)h=0}return Date.UTC(+m[3],mo,+m[1],h,+m[5],+m[6])}}
  m=s.match(/^([A-Za-zéû]+)\.?\s+(\d{1,2}),?\s+(\d{4}),?\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)?/i);
  if(m){const mo=MONTHS[m[1].toLowerCase()];if(mo!=null){let h=+m[4];if(m[7]){if(/pm/i.test(m[7])&&h<12)h+=12;if(/am/i.test(m[7])&&h===12)h=0}return Date.UTC(+m[3],mo,+m[2],h,+m[5],+m[6])}}
  const t=Date.parse(s);return isNaN(t)?null:t;
}
export const num=v=>{if(v==null||v==='')return null;const x=parseFloat(String(v).replace(',','.'));return isFinite(x)?x:null};
export const RUN_RE=/^(course à pied|course sur sentier|course virtuelle|run|trail run|virtual run|hardlopen|traillopen|virtueel hardlopen)$/i;
export function mapActivities(rows){
  const H=rows[0].map(h=>h.trim());
  const idx=(names,last)=>{let r=-1;H.forEach((h,i)=>{if(names.includes(h)&&(last||r<0))r=i});return r};
  const C={id:idx(['ID de l\'activité','Activity ID','Activiteit-ID']),date:idx(['Date de l\'activité','Activity Date','Datum van activiteit']),name:idx(['Nom de l\'activité','Activity Name','Naam activiteit']),
    type:idx(['Type d\'activité','Activity Type','Type activiteit']),elapsed:idx(['Temps écoulé','Elapsed Time','Verstreken tijd'],true),dist:idx(['Distance','Afstand'],true),
    moving:idx(['Durée de déplacement','Moving Time','Beweegtijd']),hrMax:idx(['Fréquence cardiaque max.','Max Heart Rate','Max. hartslag']),hrAvg:idx(['Fréquence cardiaque moyenne','Average Heart Rate','Gemiddelde hartslag']),
    elev:idx(['Dénivelé positif','Elevation Gain','Hoogteverschil']),gear:H.findIndex(h=>/^(matériel utilisé pour l.activité|activity gear|gebruikte uitrusting|uitrusting activiteit)$/i.test(h)),file:idx(['Nom du fichier','Filename','Bestandsnaam'])};
  if(C.date<0||C.type<0||C.dist<0) throw new Error('Le fichier activities.csv n’a pas les colonnes attendues (date, type, distance). Vérifie qu’il s’agit bien d’un export complet Strava.');
  const out=[];
  for(let i=1;i<rows.length;i++){const r=rows[i];if(r.length<5)continue;
    const type=(r[C.type]||'').trim();if(!RUN_RE.test(type))continue;
    const date=parseDate(r[C.date]);if(date==null)continue;
    let dist=num(r[C.dist]);const mov=num(r[C.moving])??num(r[C.elapsed]);
    if(dist==null||mov==null||mov<=0)continue;
    if(dist<200&&mov>600)dist*=1000; // valeur en km
    if(dist<500)continue;
    let movS=mov; if(movS>dist/1000*600)movS=dist/1000*600; // montre oubliée : plafonné à 10:00/km
    out.push({id:r[C.id],date,name:(r[C.name]||'').split('\n')[0].slice(0,80),km:dist/1000,mov:movS,elapsed:num(r[C.elapsed]),hrAvg:num(r[C.hrAvg]),hrMax:num(r[C.hrMax]),elev:num(r[C.elev])||0,gear:C.gear>=0?(r[C.gear]||'').trim().slice(0,60):'',file:(r[C.file]||'').trim()});
  }
  out.sort((a,b)=>a.date-b.date);
  return dedoublonner(out);
}
/** La même sortie importée deux fois (Strava et montre, par exemple) : départs à moins de 10 min, distances à moins de 2 %. On garde celle qui a un fichier .fit. */
export function dedoublonner(runs){
  const out=[];
  for(const r of runs){
    const p=out[out.length-1];
    if(p&&Math.abs(r.date-p.date)<=10*60000&&Math.abs(r.km-p.km)<=0.02*Math.max(r.km,p.km)){if(!p.file&&r.file)out[out.length-1]=r;continue}
    out.push(r);
  }
  return out;
}
