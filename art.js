'use strict';
const Art=(()=>{
  const paths={
    layers:'M2 7 12 2l10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
    terrain:'M3 6.5 12 2l9 4.5v11L12 22l-9-4.5zM3 6.5l9 4.6 9-4.6M12 11v11M7.5 4.3l9 4.5',
    sliders:'M3 6h4m4 0h10M3 18h10m4 0h4M7 3v6h4V3zM13 15v6h4v-6z',
    edit:'M4 16 16.5 3.5a2.83 2.83 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
    folder:'M3 18V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v2M3 19l2.7-8H22l-2.5 8.5a1 1 0 0 1-1 .5H4a1 1 0 0 1-1-1z',
    undo:'M9 5 4 10l5 5M4 10h11a6 6 0 0 1 0 12h-3',
    redo:'M15 5l5 5-5 5M20 10H9a6 6 0 0 0 0 12h3',
    share:'M8 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM22 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM8 10.5l8-4M8 13.5l8 4',
    settings:'m9 4 1-2h4l1 2 2 .9 2.4-.3 2 3.5-1.5 1.8v4.2l1.5 1.8-2 3.5-2.4-.3-2 .9-1 2h-4l-1-2-2-.9-2.4.3-2-3.5 1.5-1.8V9.9L2.6 8.1l2-3.5L7 4.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
    plus:'M12 5v14M5 12h14',minus:'M5 12h14',close:'M5 5l14 14M19 5 5 19',down:'m6 9 6 6 6-6',
    trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    dice:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 8h.2m7.8 0h.2m-4.3 4h.2M8 16h.2m7.8 0h.2',
    pointer:'m4 3 6.2 18 2.7-7 7.4-3z',
    hand:'M7 12V6a1.6 1.6 0 0 1 3.2 0v4-6.5a1.6 1.6 0 0 1 3.2 0V10 5a1.6 1.6 0 0 1 3.2 0v6-3a1.6 1.6 0 0 1 3.2 0v7a7 7 0 0 1-7 7h-.6c-3 0-4.6-1.4-6.3-4l-3.2-5a1.9 1.9 0 0 1 3-2.2L7 12z',
    ruler:'m2 16 14-14 6 6L8 22zM6 12l3 3m0-6 2 2m1-5 3 3',
    grid:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
    fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    rotate:'M3 12a9 9 0 1 0 3-6l-3 3M3 3v6h6',
    copy:'M9 9h12v12H9zM5 15H3V3h12v2',save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M8 21v-7h8v7',
    file:'M5 2h10l5 5v15H5zM14 2v6h6M9 13h7M9 17h5',
    check:'m4 12 5 5L20 6',link:'M10 13a5 5 0 0 0 7 .2l3-3a5 5 0 0 0-7-7L11 5M14 11a5 5 0 0 0-7-.2l-3 3a5 5 0 0 0 7 7l2-2',
    field:'M2 5h20v14H2zM6 5v4m4-4v2m4-2v4m4-4v2',
    map:'m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
    more:'M5 12h.1M12 12h.1M19 12h.1',
    scan:'M4 4v16m16-16v16M4 12h16m-13-3-3 3 3 3m10-6 3 3-3 3',
    info:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0ZM12 11v6m0-10v.2'
  };
  const icon=(name,size=20)=>`<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${['dice','more'].includes(name)?2:1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  const palette=[
    ['#91a88d','#506953','#698468'],['#b1bf96','#687c4f','#899b6c'],
    ['#d2cd99','#887f4c','#aba469'],['#d7ac79','#805c3d','#b27c4b'],
    ['#8db8c2','#456d77','#618e98'],['#c6aecb','#765f7c','#a086a6']
  ];
  function swatch(p) {
    const [top,edge,side]=palette[p.c];
    const long=Math.max(p.w,p.h),short=Math.min(p.w,p.h);
    const a=25*Math.min(1,long/7+.18), b=Math.max(6,a*short/long), z=Math.min(17,Math.max(4,p.z*4));
    const x=32-(a+b)/2,y=(48-(a+b)*.48-z)/2+a*.48;
    const points=[[x,y],[x+a,y-a*.48],[x+a+b,y+(b-a)*.48],[x+b,y+b*.48]];
    const shape=(idx,fill)=>`<polygon points="${idx.map(n=>[points[n%4][0],points[n%4][1]+(n>3?z:0)].join(',')).join(' ')}" fill="${fill}"/>`;
    if (p.ladder) return `<svg width="64" height="48" viewBox="0 0 64 48"><g transform="matrix(1 -.5 .88 .5 7 28)" fill="${top}" stroke="${edge}" stroke-width="1.5">${[0,8,16,24,32].map(x=>`<rect x="${x}" width="3" height="18"/>`).join('')}<rect y="-3" width="36" height="4"/><rect y="17" width="36" height="4"/></g></svg>`;
    return `<svg width="64" height="48" viewBox="0 0 64 48"><g stroke="${edge}" stroke-width="1.25" stroke-linejoin="round">${shape([0,3,7,4],side)}${shape([3,2,6,7],edge)}${shape([0,1,2,3],top)}</g></svg>`;
  }
  return {icon,palette,swatch};
})();
