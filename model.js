/* Distances are in inches. The origin is the upper left corner of the field. */
'use strict';
const Trench = (() => {
  const EPS = 1e-7, LIMIT = 300;
  const round = n => Math.round(n * 1000) / 1000;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const copy = value => JSON.parse(JSON.stringify(value));
  const number = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
  const snap = (n, step) => round(Math.round(n / step) * step);
  const base = [
    {w:8,h:8,z:3,c:0,qty:2}, {w:4,h:8,z:3,c:1,qty:2},
    {w:4,h:4,z:3,c:2,qty:2}, {w:4,h:2,z:0,c:3,qty:4,ladder:true}
  ];
  const layouts = [
    [[1,6],[27,6],[1,22],[27,22], [11,6,1],[17,26,1],[11,13],[21,15], [3,16],[29,16],[21,8],[11,24]],
    [[1,22],[11,22],[21,22],[27,12], [1,6,1],[12,6,1],[23,6,1],[8,14,1], [1,14],[19,14],[31,22],[31,28]]
  ];
  function preset(index, name) {
    const pieces = layouts[index].map(([x,y,r],i) => {
      const {w,h,z,c} = base[Math.floor(i/4)];
      return {x,y,w:r?h:w,h:r?w:h,z,c};
    });
    return {v:1,name,w:36,h:36,a:6,b:6,side:false,step:0.5,pieces};
  }
  function overlap(p,q) {
    return p.x < q.x+q.w-EPS && q.x < p.x+p.w-EPS &&
           p.y < q.y+q.h-EPS && q.y < p.y+p.h-EPS;
  }
  function inside(m,p) {
    return p.x>=0 && p.y>=0 && p.x+p.w<=m.w+EPS && p.y+p.h<=m.h+EPS;
  }
  function fits(m,p,skip=-1) {
    return inside(m,p) && !m.pieces.some((q,i) => i!==skip && overlap(p,q));
  }
  function inZone(m,p) {
    const start=m.side?p.x:p.y, size=m.side?p.w:p.h;
    return start+size<=m.a+EPS || start>=(m.side?m.w:m.h)-m.b-EPS;
  }
  function cleanType(p) {
    if (!p || !number(p.w,0.1,240) || !number(p.h,0.1,240) ||
        !number(p.z,0,240) || !Number.isInteger(p.c) || !number(p.c,0,5))
      throw Error('piece');
    return {w:round(p.w),h:round(p.h),z:round(p.z),c:p.c,
      ...(p.ladder===true && {ladder:true}),
      ...(typeof p.label==='string' && p.label.trim() && {label:p.label.trim().slice(0,48)})};
  }
  function cleanMap(m) {
    if (!m || m.v!==1 || typeof m.name!=='string' || !m.name.trim() ||
        !number(m.w,1,240) || !number(m.h,1,240) ||
        !number(m.a,0,240) || !number(m.b,0,240) || typeof m.side!=='boolean' ||
        ![0.1,0.25,0.5,1,2].includes(m.step) || !Array.isArray(m.pieces) ||
        m.pieces.length>LIMIT) throw Error('map');
    const out={v:1,name:m.name.trim().slice(0,60),w:round(m.w),h:round(m.h),
      a:round(m.a),b:round(m.b),side:m.side,step:m.step,pieces:[]};
    if (out.a+out.b > (out.side?out.w:out.h)+EPS) throw Error('zones');
    for (const p of m.pieces) {
      const type=cleanType(p);
      if (!number(p.x,0,240) || !number(p.y,0,240)) throw Error('position');
      const next={...type,x:round(p.x),y:round(p.y)};
      if (!fits(out,next)) throw Error('collision');
      out.pieces.push(next);
    }
    return out;
  }
  // Midpoints of shared projections give a stable shortest edge-to-edge segment.
  function measure(p,q) {
    function ends(a,b,c,d) {
      if (b<c) return [b,c];
      if (d<a) return [a,d];
      const mid=(Math.max(a,c)+Math.min(b,d))/2;
      return [mid,mid];
    }
    const [x,u]=ends(p.x,p.x+p.w,q.x,q.x+q.w);
    const [y,v]=ends(p.y,p.y+p.h,q.y,q.y+q.h);
    return {x,y,u,v,d:round(Math.hypot(x-u,y-v))};
  }
  function gaps(m) {
    const blocks=m.pieces.filter(p=>!p.ladder), result=[];
    blocks.forEach((p,i)=>{
      for (const q of blocks.slice(i+1)) {
        const seg=measure(p,q);
        const horizontal=seg.y===seg.v && Math.max(p.y,q.y)<Math.min(p.y+p.h,q.y+q.h)-EPS;
        const vertical=seg.x===seg.u && Math.max(p.x,q.x)<Math.min(p.x+p.w,q.x+q.w)-EPS;
        if (!horizontal && !vertical) continue;
        const corridor={x:Math.min(seg.x,seg.u)-EPS*2,y:Math.min(seg.y,seg.v)-EPS*2,
          w:Math.abs(seg.x-seg.u)+4*EPS,h:Math.abs(seg.y-seg.v)+4*EPS};
        if (!blocks.some(r=>r!==p && r!==q && overlap(corridor,r))) result.push(seg);
      }
    });
    return result;
  }
  function cover(m) {
    return m.pieces.reduce((s,p)=>s+(p.ladder?0:p.w*p.h),0)*100/(m.w*m.h);
  }
  // Candidate corners include all obstacles. No per-pixel scan for fine snap steps.
  function place(m,type) {
    if (m.pieces.length>=LIMIT) return null;
    const t=cleanType(type);
    for (const shape of [t,{...t,w:t.h,h:t.w}]) {
      if (shape.w>m.w || shape.h>m.h) continue;
      function axis(size,len,key,dim) {
        const vals=new Set([0,round(size-len),snap((size-len)/2,m.step)]);
        for(const p of m.pieces) {
          vals.add(round(p[key]+p[dim]));
          vals.add(round(p[key]-len));
          vals.add(round(p[key]+p[dim]+2));
          vals.add(round(p[key]-len-2));
        }
        return [...vals].filter(x=>x>=0 && x+len<=size+EPS)
          .sort((x,y)=>Math.abs(2*x+len-size)-Math.abs(2*y+len-size));
      }
      const xs=axis(m.w,shape.w,'x','w'), ys=axis(m.h,shape.h,'y','h');
      let backup=null;
      for (const y of ys) {
        const row=m.pieces.filter(p=>p.y<y+shape.h-EPS && p.y+p.h>y+EPS);
        for(const x of xs) {
          if (row.some(p=>p.x<x+shape.w-EPS && p.x+p.w>x+EPS)) continue;
          const candidate={...shape,x,y};
          if (!inZone(m,candidate)) return candidate;
          backup ||= candidate;
        }
      }
      if(backup) return backup;
    }
    return null;
  }
  // Pack larger pieces first and reward shared edges at the requested spacing.
  function generate(m,types,gap=2,random=Math.random) {
    if(!types.length || types.length>LIMIT || !number(gap,0,240)) return null;
    const list=types.map(cleanType).sort((a,b)=>b.w*b.h-a.w*a.h);
    if(list.reduce((s,p)=>s+p.w*p.h,0)>m.w*m.h+EPS) return null;
    const attempts=Math.max(2,Math.min(32,Math.floor(700/list.length)));
    for(let attempt=0;attempt<attempts;attempt++) {
      const placed=[];
      for(const original of list) {
        let best=null, score=-Infinity;
        const count=list.length>70?65:180;
        for(let i=0;i<count;i++) {
          const flip=random()<0.5;
          const w=flip?original.h:original.w, h=flip?original.w:original.h;
          if(w>m.w || h>m.h) continue;
          let x=snap(random()*(m.w-w),m.step), y=snap(random()*(m.h-h),m.step);
          if(placed.length && i%3) {
            const ref=placed[Math.floor(random()*placed.length)];
            if(i%2) x=round(random()<0.5?ref.x-w-gap:ref.x+ref.w+gap);
            else y=round(random()<0.5?ref.y-h-gap:ref.y+ref.h+gap);
          }
          const p={...original,w,h,x,y};
          if(!inside(m,p) || (!p.ladder && inZone(m,p))) continue;
          let near=0, ok=true;
          for(const q of placed) {
            const dx=Math.max(p.x-q.x-q.w,q.x-p.x-p.w);
            const dy=Math.max(p.y-q.y-q.h,q.y-p.y-p.h);
            const distance=Math.max(dx,dy);
            if(distance<(p.ladder||q.ladder?0:gap)-EPS){ok=false;break}
            if(distance<=gap+1 && Math.min(dx,dy)<-0.5) near++;
          }
          if(!ok) continue;
          const center=Math.abs((x+w/2)/m.w-.5)+Math.abs((y+h/2)/m.h-.5);
          const value=near*1.2-center+random()*1.6-(inZone(m,p)?2:0);
          if(value>score){best=p;score=value}
        }
        if(!best) break;
        placed.push(best);
      }
      if(placed.length===list.length) return placed;
    }
    return null;
  }
  // Store only data in URL fragments. No executable markup or remote map fetch.
  function encode(m) {
    const rows=m.pieces.map(p=>[p.x,p.y,p.w,p.h,p.z,p.c,+!!p.ladder,p.label||'']);
    const data=JSON.stringify([1,m.name,m.w,m.h,m.a,m.b,+m.side,m.step,rows]);
    return btoa(Array.from(new TextEncoder().encode(data),v=>String.fromCharCode(v)).join(''))
      .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  }
  function decode(text) {
    if(text.length>200000) throw Error('size');
    const data=Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),s=>s.charCodeAt(0));
    const [v,name,w,h,a,b,side,step,rows]=JSON.parse(new TextDecoder().decode(data));
    return cleanMap({v,name,w,h,a,b,side:!!side,step,
      pieces:rows.map(([x,y,w,h,z,c,l,label])=>({x,y,w,h,z,c,ladder:!!l,label}))});
  }
  return {base,preset,round,clamp,copy,snap,fits,inZone,cleanType,cleanMap,measure,gaps,
    cover,place,generate,encode,decode,LIMIT};
})();
if (typeof module !== 'undefined') module.exports=Trench;
