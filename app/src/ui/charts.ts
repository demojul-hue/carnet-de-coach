// @ts-nocheck — module issu du découpage automatique ; les types seront ajoutés progressivement.
import { DAY, LANG, MON, css, dFmt, esc, fP, mFmt, nf1, pc } from '../core/util';

/* =====================================================================
   GRAPHIQUES
   ===================================================================== */
export function frame(el,h){el.innerHTML='';const W=Math.max(280,el.clientWidth||600);const svg=d3.select(el).append('svg').attr('width','100%').attr('height',h).attr('viewBox',`0 0 ${W} ${h}`);const tip=d3.select(el).append('div').attr('class','tip');return{svg,tip,W,h}}
export function showTip(tip,el,x,y,html){tip.style('display','block').html(html);const tw=tip.node().offsetWidth,W=el.clientWidth;let lx=x+14;if(lx+tw>W)lx=x-tw-14;tip.style('left',Math.max(0,lx)+'px').style('top',Math.max(0,y-12)+'px')}
export function measure(svg,txt){const t=svg.append('text').attr('font-family','IBM Plex Mono,monospace').attr('font-size',11).text(txt);const w=t.node().getComputedTextLength();t.remove();return w}
export function axisStyle(g){g.attr('font-size',null).attr('font-family',null);g.select('.domain').attr('stroke',css('--line-2'));g.selectAll('line').attr('stroke',css('--line'));}
export function timeChart(el,{rows,x='t',series,yfmt=d=>d,tfmt=mFmt,h=260,ref,refLabel,invert,ydom,bands}){
  // pas de données (historique trop court) : message au lieu d'un graphique aux coordonnées NaN
  if(!rows||!rows.some(r=>series.some(s=>r[s.k]!=null&&isFinite(r[s.k])))){if(el)el.innerHTML='<p class="small muted"><span>Pas encore assez de données pour ce graphique.</span></p>';return}
  const {svg,tip,W}=frame(el,h);const m={t:14,r:14,b:26,l:40};
  const xs=d3.scaleUtc(d3.extent(rows,r=>r[x]),[0,1]);
  let vals=rows.flatMap(r=>series.map(s=>r[s.k])).filter(v=>v!=null&&isFinite(v));if(ref!=null)vals.push(ref);
  let dom=ydom||d3.extent(vals);const pad=(dom[1]-dom[0])*0.08||1;if(!ydom)dom=[dom[0]-pad,dom[1]+pad];
  const ys=d3.scaleLinear(invert?[dom[1],dom[0]]:dom,[h-m.b,m.t]).nice();
  m.l=Math.ceil(d3.max(ys.ticks(5),t=>measure(svg,yfmt(t))))+10;xs.range([m.l,W-m.r]);
  if(bands)bands.forEach(b=>svg.append('rect').attr('x',m.l).attr('width',W-m.l-m.r).attr('y',ys(Math.max(b.from,b.to))).attr('height',Math.abs(ys(b.from)-ys(b.to))).attr('fill',b.c).attr('opacity',.12));
  svg.append('g').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(5).tickFormat(yfmt).tickSize(-(W-m.l-m.r))).call(axisStyle).call(g=>g.select('.domain').remove());
  svg.append('g').attr('transform',`translate(0,${h-m.b})`).call(d3.axisBottom(xs).ticks(Math.max(3,Math.floor(W/120))).tickFormat(d=>mFmt(d)).tickSizeOuter(0)).call(axisStyle);
  if(ref!=null){svg.append('line').attr('x1',m.l).attr('x2',W-m.r).attr('y1',ys(ref)).attr('y2',ys(ref)).attr('stroke',css('--ink-2')).attr('stroke-dasharray','4 4');if(refLabel)svg.append('text').attr('x',W-m.r).attr('y',ys(ref)-5).attr('text-anchor','end').text(refLabel)}
  series.forEach(s=>{const d=rows.filter(r=>r[s.k]!=null&&isFinite(r[s.k]));if(!d.length)return;
    if(s.area){const id='g'+Math.random().toString(36).slice(2);const gr=svg.append('defs').append('linearGradient').attr('id',id).attr('x1',0).attr('x2',0).attr('y1',0).attr('y2',1);[[0,.28],[.5,.08],[1,0]].forEach(([o,a])=>gr.append('stop').attr('offset',o).attr('stop-color',s.c).attr('stop-opacity',a));svg.append('path').datum(d).attr('fill',`url(#${id})`).attr('d',d3.area().x(r=>xs(r[x])).y0(h-m.b).y1(r=>ys(r[s.k])))}
    svg.append('path').datum(d).attr('fill','none').attr('stroke',s.c).attr('stroke-width',s.w||2).attr('stroke-dasharray',s.dash||null).attr('stroke-linejoin','round').attr('stroke-linecap','round').attr('d',d3.line().x(r=>xs(r[x])).y(r=>ys(r[s.k]))).attr('pathLength',s.dash?null:1).attr('class',s.dash?null:'ln');
    if(s.dots)svg.selectAll(null).data(d).join('circle').attr('cx',r=>xs(r[x])).attr('cy',r=>ys(r[s.k])).attr('r',3).attr('fill',s.c);
    const l=d[d.length-1];svg.append('circle').attr('cx',xs(l[x])).attr('cy',ys(l[s.k])).attr('r',3.5).attr('fill',s.c);});
  const rule=svg.append('line').attr('y1',m.t).attr('y2',h-m.b).attr('stroke',css('--ink-2')).attr('stroke-width',1).style('display','none');
  const bis=d3.bisector(r=>r[x]).center;
  svg.append('rect').attr('x',m.l).attr('y',m.t).attr('width',W-m.l-m.r).attr('height',h-m.t-m.b).attr('fill','transparent')
   .on('pointermove',ev=>{const [px,py]=d3.pointer(ev);const r=rows[bis(rows,xs.invert(px))];if(!r)return;const cx=xs(r[x]);rule.attr('x1',cx).attr('x2',cx).style('display',null);
     showTip(tip,el,cx,py,`<div class="t">${esc(tfmt(r[x]))}</div>`+series.filter(s=>r[s.k]!=null).map(s=>`<div>${series.length>1?`<span class="sw" style="background:${s.c}"></span>${esc(s.n)} `:''}${esc(yfmt(r[s.k]))}</div>`).join(''))})
   .on('pointerleave',()=>{tip.style('display','none');rule.style('display','none')});
}
export function barChart(el,{rows,x='t',k,stack,colors,labels,yfmt=d=>d,tfmt=mFmt,h=240,ref,refLabel,color,ymax,ymin=0,xtick=mFmt}){
  const {svg,tip,W}=frame(el,h);const m={t:14,r:10,b:26,l:40};
  const max=ymax||(stack?1:Math.max(d3.max(rows,r=>r[k])||1,ref||0));
  const ys=d3.scaleLinear([ymin,max],[h-m.b,m.t]).nice();
  m.l=Math.ceil(d3.max(ys.ticks(5),t=>measure(svg,yfmt(t))))+10;
  const xb=d3.scaleBand(rows.map(r=>r[x]),[m.l,W-m.r]).paddingInner(rows.length>60?0.15:0.25);
  const bw=Math.min(28,xb.bandwidth()),off=(xb.bandwidth()-bw)/2;
  svg.append('g').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(5).tickFormat(yfmt).tickSize(-(W-m.l-m.r))).call(axisStyle).call(g=>g.select('.domain').remove());
  const xt=d3.scaleUtc(d3.extent(rows,r=>r[x]),[m.l+xb.bandwidth()/2,W-m.r-xb.bandwidth()/2]);
  svg.append('g').attr('transform',`translate(0,${h-m.b})`).call(d3.axisBottom(xt).ticks(Math.max(3,Math.floor(W/120))).tickFormat(d=>xtick(d)).tickSizeOuter(0)).call(axisStyle);
  rows.forEach(r=>{if(stack){let acc=0;stack.forEach((s,i)=>{const v=r[s]||0;svg.append('rect').attr('x',xb(r[x])+off).attr('width',bw).attr('y',ys(acc+v)).attr('height',Math.max(0,ys(acc)-ys(acc+v))).attr('fill',colors[i]);acc+=v})}
    else svg.append('rect').attr('x',xb(r[x])+off).attr('width',bw).attr('y',ys(r[k]||0)).attr('height',Math.max(0,ys(ys.domain()[0])-ys(r[k]||0))).attr('rx',Math.min(3,bw/2)).attr('fill',typeof color==='function'?color(r):color).attr('class','bar').style('--i',rows.indexOf(r))});
  if(ref!=null){svg.append('line').attr('x1',m.l).attr('x2',W-m.r).attr('y1',ys(ref)).attr('y2',ys(ref)).attr('stroke',css('--ink')).attr('stroke-dasharray','4 4');if(refLabel)svg.append('text').attr('x',W-m.r).attr('y',ys(ref)-5).attr('text-anchor','end').text(refLabel)}
  const hl=svg.append('rect').attr('fill','none').attr('stroke',css('--ink')).style('display','none');
  svg.append('rect').attr('x',m.l).attr('y',m.t).attr('width',W-m.l-m.r).attr('height',h-m.t-m.b).attr('fill','transparent')
   .on('pointermove',ev=>{const [px,py]=d3.pointer(ev);const i=Math.max(0,Math.min(rows.length-1,Math.floor((px-m.l)/xb.step())));const r=rows[i];if(!r)return;hl.attr('x',xb(r[x])+off-1).attr('width',bw+2).attr('y',m.t).attr('height',h-m.t-m.b).style('display',null);
     const body=stack?stack.map((s,j)=>`<div><span class="sw" style="background:${colors[j]}"></span>${esc(labels[j])} ${esc(yfmt(r[s]||0))}</div>`).join(''):`<div>${esc(yfmt(r[k]||0))}</div>`;showTip(tip,el,xb(r[x])+bw,py,`<div class="t">${esc(tfmt(r[x]))}</div>${body}`)})
   .on('pointerleave',()=>{tip.style('display','none');hl.style('display','none')});
}
export function calendar(el,A){
  // les 53 semaines doivent tenir dans la carte, même sur un petit écran : cases et espaces rétrécissent avec la largeur
  const weeks=53,avail=(el.clientWidth||700)-20,gap=avail/weeks>=11?3:avail/weeks>=7?2:1,cell=Math.max(3,Math.min(22,Math.floor(avail/weeks)-gap));const h=7*(cell+gap)+22;
  const {svg,tip,W}=frame(el,h);
  const end=A.today;const start=end-(weeks*7-1)*DAY;const dow=t=>(new Date(t).getUTCDay()+6)%7;
  const s0=start-dow(start)*DAY;const {d0,kmD}=A.daily;
  const max=d3.quantile(Array.from(kmD).filter(v=>v>0),0.95)||20;
  const col=d3.scaleLinear([0,max],[css('--line'),css('--tartan')]).clamp(true);
  ({fr:['L','','M','','V','','D'],en:['M','','W','','F','','S'],pt:['S','','Q','','S','','D']}[LANG]).forEach((l,i)=>l&&svg.append('text').attr('x',0).attr('y',18+i*(cell+gap)+cell-2).attr('translate','no').text(l));
  for(let t=s0,i=0;t<=end;t+=DAY,i++){const w=Math.floor(i/7),d=i%7;const idx=Math.round((t-d0)/DAY);const km=idx>=0&&idx<kmD.length?kmD[idx]:0;
    const r=svg.append('rect').attr('x',16+w*(cell+gap)).attr('y',16+d*(cell+gap)).attr('width',cell).attr('height',cell).attr('rx',2).attr('fill',km>0?col(km):css('--line')).attr('opacity',km>0?1:.45);
    if(d===0&&new Date(t).getUTCDate()<=7)svg.append('text').attr('x',16+w*(cell+gap)).attr('y',10).text(MON[LANG][new Date(t).getUTCMonth()]);
    r.on('pointerenter',()=>showTip(tip,el,16+w*(cell+gap)+cell,16+d*(cell+gap),`<div class="t">${esc(dFmt(t))}</div><div>${km>0?nf1.format(km)+' km':'repos'}</div>`)).on('pointerleave',()=>tip.style('display','none'))}
}
export function histChart(el,A){
  const rs=A.runs.filter(r=>r.date>A.today-365*DAY&&r.km>=3);const paces=rs.map(r=>r.mov/r.km).filter(p=>p>150&&p<480);if(paces.length<3){el.innerHTML='<p class="small muted">Pas assez de sorties sur 12 mois.</p>';return}
  const bins=d3.bin().domain([d3.min(paces)-5,d3.max(paces)+5]).thresholds(d3.range(Math.floor(d3.min(paces)/10)*10,d3.max(paces)+10,10))(paces);
  const {svg,tip,W,h}=frame(el,230);const m={t:14,r:10,b:26,l:34};
  const xs=d3.scaleLinear([bins[0].x0,bins[bins.length-1].x1],[m.l,W-m.r]);const ys=d3.scaleLinear([0,d3.max(bins,b=>b.length)],[h-m.b,m.t]).nice();
  svg.append('g').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(4).tickSize(-(W-m.l-m.r))).call(axisStyle).call(g=>g.select('.domain').remove());
  svg.append('g').attr('transform',`translate(0,${h-m.b})`).call(d3.axisBottom(xs).ticks(6).tickFormat(fP)).call(axisStyle);
  const zp=A.zonePace;const zc=['--z1','--z2','--z3','--z4','--z5'].map(css);
  const zoneOfPace=p=>{for(let i=4;i>=0;i--)if(p<=zp[i][1])return i;return 0};
  svg.selectAll(null).data(bins).join('rect').attr('x',b=>xs(b.x0)+1).attr('width',b=>Math.max(1,xs(b.x1)-xs(b.x0)-2)).attr('y',b=>ys(b.length)).attr('height',b=>ys(0)-ys(b.length)).attr('rx',2).attr('fill',b=>zc[zoneOfPace((b.x0+b.x1)/2)])
   .on('pointerenter',(ev,b)=>showTip(tip,el,xs(b.x1),ys(b.length),`<div class="t">${fP(b.x0)}–${fP(b.x1)} /km</div><div>${b.length} sorties</div>`)).on('pointerleave',()=>tip.style('display','none'));
}
export function donut(el,z){
  const h=200;const {svg,tip,W}=frame(el,h);const r=Math.min(h/2-6,90);const g=svg.append('g').attr('transform',`translate(${W/2},${h/2})`);
  const zc=['--z1','--z2','--z3','--z4','--z5'].map(css);const pie=d3.pie().sort(null)(z);
  g.selectAll(null).data(pie).join('path').attr('d',d3.arc().innerRadius(r*0.62).outerRadius(r).padAngle(0.012)).attr('fill',(d,i)=>zc[i])
   .on('pointerenter',(ev,d)=>{const [x,y]=d3.pointer(ev,el);showTip(tip,el,x,y,`<div class="t">Zone ${d.index+1}</div><div>${pc(d.data)}</div>`)}).on('pointerleave',()=>tip.style('display','none'));
  g.append('text').attr('text-anchor','middle').attr('dy','0.15em').style('font-family','var(--f-display)').style('font-weight',700).style('font-size','34px').style('fill','var(--ink)').text(pc(z[0]+z[1]));
  g.append('text').attr('text-anchor','middle').attr('dy','2.2em').text('sous VT1');
}
