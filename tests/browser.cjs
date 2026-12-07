// Run against a local HTTP server with playwright-core and Chrome installed.
const { chromium }=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url=process.argv[2]||'http://127.0.0.1:47183/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const errors=[];
    const p=await browser.newPage({viewport:{width:1280,height:840}});
    p.setDefaultTimeout(4000);
    p.on('pageerror',err=>errors.push(err.message));
    const action=(name,root='')=>p.locator(root+' [data-action="'+name+'"]:visible').first().click();
    const fill=(name,v,root='dialog')=>p.locator(root+' [name='+name+']').fill(String(v));
    const submit=(root='dialog')=>p.locator(root+' form button:not([type=button])').click();
    const blocks=p.locator('[data-piece]');
    const draft=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('tmb.draft')));
    await p.goto(url);await p.evaluate(()=>document.fonts.ready);
    assert.equal(await blocks.count(),12);
    const first=p.locator('[data-piece="0"]');
    const position=()=>first.getAttribute('transform');
    const drag=async(x,y)=>{
      const box=await first.boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2;
      await p.mouse.move(cx,cy);await p.mouse.down();await p.mouse.move(cx+box.width*x/8,cy+box.height*y/8,{steps:8});await p.mouse.up();
    };
    await drag(0,2);assert.equal(await position(),'translate(1 8)');
    await drag(10,0);assert.equal(await position(),'translate(1 8)');
    await action('undo');assert.equal(await position(),'translate(1 6)');
    await action('redo');assert.equal(await position(),'translate(1 8)');
    await action('ruler');await first.click();await p.locator('[data-piece="4"]').click();
    assert.match(await p.locator('#notice').textContent(),/2″/);
    await action('scan');assert.match(await p.locator('#notice').textContent(),/2–3/);
    await action('pointer');await action('grid');assert.equal(await p.locator('#board [fill="url(#fine)"]').count(),0);
    console.log('Drag, collision, undo, redo, ruler, passage check and grid OK');
    await action('maps');await action('save');await fill('name','Образец');await submit();
    await action('maps');await action('new');await fill('name','Отдельная схема');await fill('w',48);
    await fill('h',32);await fill('a',5);await fill('b',3.5);await p.selectOption('dialog [name=side]','1');await submit();
    assert.equal(await blocks.count(),0);assert.equal((await draft()).side,true);
    await action('placekit');await submit();assert.equal(await blocks.count(),10);
    await action('undo');assert.equal(await blocks.count(),0);
    await action('custom');await fill('name','Башня');await fill('w',6.25);await fill('h',4);await fill('z',2);await submit();
    assert.equal(await blocks.count(),1);await action('rotate');assert.equal((await draft()).pieces[0].w,4);
    await action('duplicate');assert.equal(await blocks.count(),2);
    await action('delete');assert.equal(await blocks.count(),1);
    await action('kits');await action('kitfrom');await fill('name','Свой набор');
    await action('type:-1');await fill('name','Плита');await fill('qty',3);await submit();await submit();
    assert.equal(await p.locator('.item').count(),2);
    await action('generate');await p.selectOption('dialog [name=source]','1');await fill('count',2);await submit();
    assert.equal(await blocks.count(),8);
    console.log('New rectangular board, custom piece, rotation, kit library and generation OK');
    await action('share');const link=await p.locator('#shareURL').inputValue();
    const other=await browser.newPage();await other.goto(link);assert.equal(await other.locator('[data-piece]').count(),8);
    assert.equal(await other.locator('.mapname').textContent(),'Отдельная схема');await other.close();
    let json;
    for(const fmt of ['svg','json','png']){
      const event=p.waitForEvent('download');await action(fmt);const file=await event;
      const bytes=fs.readFileSync(await file.path());assert.ok(bytes.length>200);
      if(fmt==='svg')assert.match(bytes.toString(),/^<svg/);
      if(fmt==='png')assert.equal(bytes.toString('ascii',1,4),'PNG');
      if(fmt==='json'){json=bytes;assert.equal(JSON.parse(bytes).pieces.length,8)}
    }
    await action('close','dialog');await action('maps');await action('load:0');assert.equal(await blocks.count(),12);
    await p.locator('#openFile').setInputFiles({name:'test.json',mimeType:'application/json',buffer:json});
    await p.waitForFunction(()=>document.querySelectorAll('[data-piece]').length===8);
    await action('settings');await p.selectOption('dialog [name=language]','1');await p.check('dialog [name=dark]');await submit();
    assert.equal(await p.locator('html').getAttribute('lang'),'en');
    await p.reload();assert.equal(await blocks.count(),8);assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
    console.log('Links in separate browser context, SVG/PNG/JSON, import, local maps, language and theme OK');
    await p.evaluate(()=>navigator.serviceWorker.ready);await p.context().setOffline(true);
    await p.reload();assert.equal(await blocks.count(),8);await p.context().setOffline(false);
    console.log('Offline reload OK');
    const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    phone.on('pageerror',err=>errors.push(err.message));await phone.goto(url);
    const cdp=await phone.context().newCDPSession(phone);
    const touch=(type,coords)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:coords.map(([x,y],id)=>({x,y,id}))});
    const block=phone.locator('[data-piece="0"]');await block.waitFor({state:'visible'});
    const box=await block.boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2;
    await touch('touchStart',[[cx,cy]]);await touch('touchMove',[[cx,cy+box.height/4]]);await touch('touchEnd',[]);
    assert.equal(await block.getAttribute('transform'),'translate(1 8)');
    await touch('touchStart',[[150,400],[240,400]]);await touch('touchMove',[[105,400],[285,400]]);await touch('touchEnd',[]);
    assert.equal(await phone.locator('#zoom .percent').textContent(),'200%');
    await phone.locator('#mobile [data-action=terrain]').tap();await phone.locator('[data-action="add:3"]').tap();
    assert.equal(await phone.locator('[data-piece]').count(),13);
    assert.deepEqual(errors,[]);
    console.log('Touch drag, two-finger zoom and mobile terrain panel OK');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
