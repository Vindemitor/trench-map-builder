'use strict';
function drawPlan(m,opts) {
  const {w,h,a,b,side}=m, {en,grid,labels,selected,invalid,lines,exporting,compact}=opts;
  const unit=Math.max(w,h)/36, edge=1.7*unit;
  const fmt=n=>String(n).replace('.',en?'.':',');
  const rectangle=(x,y,w,h,fill,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
  const path=(d,color,width,extra='')=>`<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" ${extra}/>`;
  const txt=(x,y,size,color,content,extra='')=>`<text x="${x}" y="${y}" fill="${color}" text-anchor="middle" font-size="${size}" dominant-baseline="central" ${extra}>${content}</text>`;
  const pattern=(id,size,stroke,weight)=>`<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><path d="M${size} 0H0V${size}" stroke="${stroke}" stroke-width="${weight}" fill="none"/></pattern>`;
  let s=`<defs>${pattern('fine',1,'#344540',.045*unit)}${pattern('major',6,'#33443f',.065*unit)}
    <pattern id="hatch" width="${unit*.38}" height="${unit*.38}" patternUnits="userSpaceOnUse" patternTransform="rotate(42)"><path d="M0 0V${unit*.38}" stroke="#233228" stroke-width="${unit*.12}" opacity=".43"/></pattern></defs>`;
  if(exporting) s+=rectangle(-edge,-edge,w+edge*2,h+edge*2,'#faf9f3');
  s+=rectangle(0,0,w,h,'#f4f2e9');
  const len=side?w:h, span=side?h:w;
  const zones=[[a,0,'#c2d7e5','#38698a','A'],[b,len-b,'#ecd1bd','#a25435','B']];
  for(const [depth,origin,color] of zones) if(depth)
    s+=side?rectangle(origin,0,depth,h,color):rectangle(0,origin,w,depth,color);
  if(grid) {
    if (unit<=4) s+=rectangle(0,0,w,h,'url(#fine)','opacity=".48"');
    s+=rectangle(0,0,w,h,'url(#major)','opacity=".55"');
  }
  for(const [depth,origin,,ink,letter] of zones) if(depth) {
    const axis=letter==='A'?depth:origin;
    s+=path(side?`M${axis} 0V${h}`:`M0 ${axis}H${w}`,ink,.085*unit,`stroke-dasharray="${unit*.38} ${unit*.26}"`);
    const cap=side?`translate(${origin+depth/2} ${span/2}) rotate(-90)`:`translate(${span/2} ${origin+depth/2})`;
    const font=Math.min(unit*(compact?1.08:.76),depth*.49,span/18);
    if(font>.34*unit) s+=`<g transform="${cap}">${txt(0,0,font,ink,(en?'ZONE ':'ЗОНА ')+letter+'  ·  '+fmt(depth)+'″',`font-weight="800" letter-spacing="${unit*.07}"`)}</g>`;
  }
  const ink=exporting?'#334139':'#b2bdb9';
  const interval=[1,2,3,4,6,8,10,12,18,24,30,36,48].find(n=>n>=unit*5);
  for(const axis of ['x','y']) {
    const length=axis==='x'?w:h;
    for(let k=0;k<length;k++) {
      const t=k%interval===0?.35:.16;
      s+=path(axis==='x'?`M${k} ${-unit*.12}v${-t*unit}`:`M${-unit*.12} ${k}h${-t*unit}`,ink,.046*unit);
    }
    const ticks=[0];
    for(let i=interval;i<length-unit*1.6;i+=interval) ticks.push(i);
    if(length>unit*1.6)ticks.push(length);
    for(const k of ticks) s+=txt(axis==='x'?k:-unit*1.075,axis==='x'?-unit*1.075:k,
      unit*(compact?.99:.76),ink,fmt(k),'font-weight="600"');
  }
  const block=(p,i)=>{
    let {x,y,w:pw,h:ph,c}=p;
    const [fill,border]=Art.palette[c], active=i===selected, stroke=active?(invalid?'#db3030':'#fc6929'):border;
    const d=Math.min(.27*unit,pw/6,ph/6);
    let g=`<g data-piece="${i}" transform="translate(${x} ${y})">`;
    g+=rectangle(0,0,pw,ph,fill);
    if(p.ladder) {
      const n=Math.min(80,Math.max(3,Math.ceil(Math.max(pw,ph)/(.58*unit))));
      for(let j=1;j<n;j++) g+=path(pw>ph?`M${j*pw/n} 0V${ph}`:`M0 ${j*ph/n}H${pw}`,border,.1*unit);
    } else {
      g+=rectangle(0,0,pw,ph,'url(#hatch)');
      g+=rectangle(d,d,pw-2*d,ph-2*d,fill,`stroke="${border}" stroke-width="${unit*.048}"`);
      if(grid && unit<=4) g+=rectangle(d,d,pw-2*d,ph-2*d,'url(#fine)','opacity=".23"');
      const caption=fmt(pw)+'×'+fmt(ph)+(compact?'':'″');
      const fs=Math.min((compact?1.18:.94)*unit,pw/(caption.length*.65+.6),ph*.44);
      if(labels && fs>=unit*.37) g+=txt(pw/2,ph/2,fs,'#25382d',caption,'font-weight="800"');
    }
    g+=rectangle(0,0,pw,ph,invalid&&active?'#ee474746':'none',`stroke="${stroke}" stroke-width="${(active?.19:.095)*unit}"`);
    if(active) for(const [cx,cy] of [[0,0],[pw,0],[pw,ph],[0,ph]])
      g+=rectangle(cx-.16*unit,cy-.16*unit,unit*.32,unit*.32,'white',`stroke="${stroke}" stroke-width="${.1*unit}"`);
    return g+'</g>';
  };
  m.pieces.forEach((p,i)=>{if(i!==selected)s+=block(p,i)});
  if(m.pieces[selected])s+=block(m.pieces[selected],selected);
  s+=rectangle(0,0,w,h,'none',`stroke="#34443c" stroke-width="${.09*unit}"`);
  for(const {x,y,u,v,d} of lines||[]) {
    const color=lines.length===1?'#243c36':d<2?'#ac4029':d>3?'#476689':'#24624b';
    const label=fmt(+d.toFixed(2))+'″', width=unit*(label.length*.48+.54);
    s+=path(`M${x} ${y}L${u} ${v}`,color,.14*unit);
    for(const [cx,cy] of [[x,y],[u,v]])s+=`<circle cx="${cx}" cy="${cy}" r="${unit*.16}" fill="${color}"/>`;
    s+=rectangle((x+u-width)/2,(y+v)/2-.59*unit,width,unit*1.18,color,`rx="${.23*unit}"`);
    s+=txt((x+u)/2,(y+v)/2,.77*unit,'white',label,'font-weight="700"');
  }
  return {html:`<g font-family="Manrope, Arial, sans-serif">${s}</g>`,
    viewBox:`${-edge} ${-edge} ${w+2*edge} ${h+2*edge}`,width:w+2*edge,height:h+2*edge};
}
