const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../dist/model.js');
const sample=()=>T.preset(0,'Север & Юг 🗺');
test('templates use two real kits and keep deployment zones open',()=>{
  for(const index of [0,1]){
    const m=T.cleanMap(T.preset(index,'Map'));
    assert.equal(m.pieces.length,12);
    assert.equal(T.cover(m).toFixed(1),'34.6');
    assert.ok(m.pieces.every(p=>!T.inZone(m,p)));
    for(const size of [16,32,64])assert.equal(m.pieces.filter(p=>p.w*p.h===size).length,4);
  }
});
test('touching is legal, overlap and off-board moves are rejected',()=>{
  const m=sample(), p={...m.pieces[0],w:2,x:9};
  assert.ok(T.fits(m,p));assert.ok(!T.fits(m,{...p,x:8.999}));
  assert.ok(!T.fits(m,{...p,y:-1}));
  assert.ok(T.fits(m,m.pieces[0],0));
  assert.equal(T.snap(.29,.1),.3);
});
test('custom pieces, Cyrillic and rectangular board survive link round trip',()=>{
  const m=T.cleanMap({...sample(),side:true,w:48,b:3.25,pieces:[{x:1,y:1,w:6.75,h:4,z:1.5,c:5,label:'Руины & < >'}]});
  assert.deepEqual(T.decode(T.encode(m)),m);
  assert.ok(T.inZone({...m,a:8},m.pieces[0]));
  assert.ok(!T.inZone(m,m.pieces[0]));
});
test('malformed and overlapping imports cannot replace the map',()=>{
  const m=sample();
  for(const changes of [{a:34},{step:0},{name:' '},{pieces:[m.pieces[0],m.pieces[0]]},
    {w:Infinity},{pieces:Array(301).fill({})},{pieces:[{...m.pieces[0],x:NaN}]}])
    assert.throws(()=>T.cleanMap({...m,...changes}));
  assert.throws(()=>T.decode('invalid'));
});
test('gap labels use direct visible edges, ruler also handles diagonals',()=>{
  const p={x:0,y:0,w:2,h:2};
  assert.equal(T.measure(p,{...p,x:5,y:6}).d,5);
  const pieces=[p,{...p,x:4},{...p,x:9}];
  assert.deepEqual(T.gaps({pieces}).map(x=>x.d),[2,3]);
});
test('generator keeps dimensions, minimum gaps and non-overlap with both orientations',()=>{
  let seed=13;
  const rng=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  for(let i=0;i<50;i++) {
    const m={...sample(),side:!!(i%2)};
    const pieces=T.generate(m,m.pieces,2,rng);
    assert.equal(pieces.length,12);
    T.cleanMap({...m,pieces});
    assert.ok(pieces.every(p=>!T.inZone(m,p)));
    for(const [j,p] of pieces.entries())for(const q of pieces.slice(j+1))assert.ok(T.measure(p,q).d>=2);
  }
});
test('bounded failure and no mutation when no more terrain fits',()=>{
  const m=sample(),before=T.copy(m);
  assert.equal(T.generate(m,[{...T.base[0],w:40,h:40}]),null);
  assert.equal(T.place(m,{...T.base[0],w:36,h:36}),null);
  assert.deepEqual(m,before);
  const p=T.place(m,T.base[3]);assert.ok(T.fits(m,p));
});
