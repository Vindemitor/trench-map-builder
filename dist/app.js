'use strict';
(() => {
const M=Trench, {icon,swatch}=Art, $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('tmb.'+key))??fallback}catch{return fallback}};
let timeout;
function toast(message) {
  clearTimeout(timeout); $('toast').hidden=true;
  const output=modal.open?$('formError'):$('toast'); output.textContent=message; output.hidden=false;
  timeout=setTimeout(()=>output.hidden=true,3800);
}
function write(key,value){try{localStorage.setItem('tmb.'+key,JSON.stringify(value));return true}
  catch {toast(t('Память недоступна. Экспортируйте JSON.','Storage unavailable. Export JSON.'));return false}}
let prefs={en:false,dark:false,grid:true,labels:true,...read('prefs',{})};
const t=(ru,en)=>prefs.en?en:ru;
const num=n=>String(+n.toFixed(3)).replace('.',t(',','.'));
const inch=n=>num(n)+'″';
const dims=p=>num(p.w)+' × '+inch(p.h);
const sizes=p=>[p.w,p.h,...(p.ladder?[]:[p.z])].map(num).join(' × ')+'″';
const names=()=>[t('Большой блок','Large block'),t('Средний блок','Medium block'),t('Малый блок','Small block'),t('Лестница','Stairs')];
const label=p=>p.label || (p.ladder?names()[3]:names()[p.c]||t('Блок','Block'));
const title=i=>[t('Линия фронта','Front line'),t('Атака и оборона','Attack and defence')][i];
const blank=()=>({...M.preset(0,t('Новая карта','New map')),pieces:[]});
const starter=()=>M.preset(0,title(0));
let m, saved=read('maps',[]), kits=read('kits',[]), kit=0;
try {m=M.cleanMap(read('draft',starter()))}catch{m=starter()}
let hist=[],future=[],sel=-1,mode='pointer',first=-1,measurement=null,tab='terrain',panel=false;
let scale=1,dx=0,dy=0,gesture=null,points=new Map(),editingKit=null;
const board=$('board'),scene=$('scene'),modal=$('modal'),mobile=matchMedia('(max-width: 760px)');
const current=()=>kit?kits[kit-1]:{name:t('Базовый набор','Base kit'),types:M.base};
const b=(action,symbol,text='',cls='',hint='',extra='')=>`<button type="button" data-action="${action}" class="${cls}" ${hint?`title="${esc(hint)}" aria-label="${esc(hint)}"`:''} ${extra}>${symbol?icon(symbol):''}${text}</button>`;
const ib=(a,i,h,c='',extra='')=>b(a,i,'','square '+c,h,extra);
const input=(name,caption,value,min=0,max=240,step=.001)=>`<label>${caption}<input required type="number" lang="en" inputmode="decimal" name="${name}" value="${value}" step="${step}" min="${min}" max="${max}"></label>`;
const textField=(caption,value,max=48)=>`<label>${caption}<input required type="text" name="name" value="${esc(value)}" maxlength="${max}" pattern=".*\\S.*"></label>`;
const option=(value,chosen,text)=>`<option value="${value}" ${value===chosen?'selected':''}>${esc(text)}</option>`;
const select=(name,caption,options)=>`<label>${caption}<span class="select"><select name="${name}">${options}</select>${icon('down',16)}</span></label>`;
const check=(name,caption,on)=>`<label class="check">${caption}<input type="checkbox" name="${name}" ${on?'checked':''}></label>`;
const saveText=()=>t('Сохранить','Save'),addText=()=>t('Добавить','Add'),closeText=()=>t('Закрыть','Close');
const gridText=()=>t('Сетка','Grid'),kitText=()=>t('Наборы','Kits'),mapsText=()=>t('Мои карты','My maps');
const settingsText=()=>t('Настройки','Settings'),genText=()=>t('Сгенерировать','Generate');
const terrainText=()=>t('Террейн','Terrain'),fieldText=()=>t('Поле','Field');
const delText=()=>t('Удалить','Delete');
const noRoom=()=>t('Нет места. Измените размеры поля или расстановку.','No space. Adjust the board or layout.');
function historyPush(value) {hist.push(value);if(hist.length>80)hist.shift();future=[]}
function clearTools(){sel=-1;first=-1;measurement=null;mode='pointer';panel=false}
function commit(next,chosen=-1,fit=false) {
  try{next=M.cleanMap(next)}catch{toast(noRoom());return false}
  historyPush(m);m=next;clearTools();sel=chosen;tab='terrain';
  if(fit) resetView();write('draft',m);render();return true;
}
function undo(redo) {
  const from=redo?future:hist;
  if(!from.length)return;
  (redo?hist:future).push(m);m=from.pop();clearTools();resetView();write('draft',m);render();
}
function top(){
  $('top').innerHTML=`<div class="brand"><svg width="37" height="37" viewBox="0 0 40 40" aria-hidden="true"><path d="m2 11 18-9 18 9-18 9zM2 16l18 9 18-9v5l-18 9-18-9zM2 26l18 9 18-9v5l-18 9-18-9z" fill="#e5672d"/><path d="m13 5 15 8" stroke="var(--panel)" stroke-width="2.7"/></svg><strong>TRENCH <span>MAP BUILDER</span></strong></div>
  ${b('rename','',`<span>${esc(m.name)}</span>${icon('edit',16)}`,'mapname',t('Переименовать карту','Rename map'))}
  <div class="headtools">${ib('undo','undo',t('Отменить','Undo'),' ',hist.length?'':'disabled')}${ib('redo','redo',t('Повторить','Redo'),' ',future.length?'':'disabled')}<i></i>
  ${b('maps','folder',mapsText(),'desktop')}${ib('settings','settings',settingsText(),'desktop')}
  ${b('share','share','<span>'+t('Поделиться','Share')+'</span>','primary',t('Поделиться и экспортировать','Share and export'))}</div>`;
  $('mobile').innerHTML=[['terrain','terrain',terrainText()],['field','sliders',fieldText()],['generate','dice',t('Генератор','Generate')],['maps','folder',mapsText()],['settings','settings',t('Ещё','More')]].map(([a,i,l])=>b(a,i,l,panel&&a===tab?'active':'')).join('');
}
function terrainPanel() {
  return `<div class="section-head"><h2>${t('Набор террейна','Terrain kit')}</h2>${b('kits','',t('Управлять','Manage'),'text-btn')}</div>
   <div class="kit-row"><div class="picker">${icon('layers')}${select('kit','',[t('Базовый набор','Base kit'),...kits.map(k=>k.name)].map((k,i)=>option(i,kit,k)).join(''))}</div>
   ${ib('placekit','plus',t('Добавить набор целиком','Place entire kit'),'outline')}</div>
   <div class="catalog">${current().types.map((p,i)=>`<button type="button" class="item" data-action="add:${i}" title="${esc(addText()+' · '+label(p))}">${swatch(p)}<span><strong>${esc(label(p))}</strong><small>${sizes(p)}</small></span><i>${icon('plus',18)}</i></button>`).join('')}</div>
   ${b('custom','plus',t('Свой элемент','Custom piece'),'wide dashed')}
   <div class="summary"><div>${t('На поле','On board')}<strong>${m.pieces.length}</strong></div><div>${t('Покрытие','Coverage')}<strong>${num(+M.cover(m).toFixed(1))}%</strong></div></div>`;
}
function fieldForm(obj,create=false){
  return `<form data-form="${create?'new':'field'}">
    ${create?textField(t('Название','Name'),obj.name,60):''}
    <h2>${t('Размер поля','Field size')}</h2>
    <div class="pair">${input('w',t('Ширина, ″','Width, ″'),obj.w,1)}${input('h',t('Длина, ″','Length, ″'),obj.h,1)}</div>
    <small>${num(M.round(obj.w*2.54))} × ${num(M.round(obj.h*2.54))} ${t('см','cm')}</small>
    <h2>${t('Зоны развёртывания','Deployment zones')}</h2>
    ${select('side',t('Стороны поля','Edges'),option(0,+obj.side,t('Сверху и снизу','Top and bottom'))+option(1,+obj.side,t('Слева и справа','Left and right')))}
    <div class="pair">${input('a',t('Зона A, ″','Zone A, ″'),obj.a)}${input('b',t('Зона B, ″','Zone B, ″'),obj.b)}</div>
    <small>${t('Задайте 0, чтобы убрать зону.','Set a zone to 0 to hide it.')}</small>
    ${select('step',t('Шаг перемещения','Snap distance'),steps(obj.step))}
    <button class="wide primary">${create?t('Создать поле','Create field'):t('Применить','Apply')}</button>
  </form>`;
}
const steps=value=>[.1,.25,.5,1,2].map(n=>option(n,value,inch(n))).join('');
function sidebar(){
  $('sidebar').classList.toggle('open',panel);
  $('sidebar').innerHTML=`<div class="tabs">${b('terrain','layers',terrainText(),tab==='terrain'?'active':'')}${b('field','sliders',fieldText(),tab==='field'?'active':'')}${ib('hide','close',closeText(),'phone')}</div>
  <div class="scroll">${tab==='terrain'?terrainPanel():fieldForm(m)}</div>
  ${tab==='terrain'?`<div class="foot">${b('generate','dice',genText(),'contrast wide')}${ib('clear','trash',t('Очистить поле','Clear field'),'outline',m.pieces.length?'':'disabled')}</div>`:''}`;
  $('sidebar').querySelector('[name=kit]')?.setAttribute('aria-label',t('Набор террейна','Terrain kit'));
}
function controls(){
  $('tools').innerHTML=[['pointer',t('Выбор','Select')],['hand',t('Перемещение поля','Pan')],['ruler',t('Замер между блоками','Measure blocks')],['scan',t('Ширина проходов','Passage widths')]].map(([id,caption])=>ib(id,id,caption,mode===id?'on':'')).join('')+'<i></i>'+ib('grid','grid',gridText(),prefs.grid?'toggled':'');
  $('zoom').innerHTML=ib('out','minus',t('Уменьшить','Zoom out'))+b('fit','',Math.round(100*scale)+'%','percent',t('По размеру окна','Fit'))+ib('in','plus',t('Увеличить','Zoom in'))+'<i></i>'+ib('fit','fit',t('Показать всё поле','Fit board'));
  $('scale').innerHTML=b('field','field',dims(m))+'<i></i><span>'+t('Шаг','Snap')+'</span>'+select('stepQuick','',steps(m.step));
  $('scale').querySelector('select').setAttribute('aria-label',t('Шаг перемещения','Snap distance'));
  const p=m.pieces[sel];
  $('context').hidden=!p || mode!=='pointer';
  if(!$('context').hidden) {
    $('context').innerHTML=`<button data-action="edit" class="coords"><strong>${dims(p)}</strong><small>X ${num(p.x)} · Y ${num(p.y)}</small></button><i></i>${ib('edit','edit',t('Свойства','Properties'))}${ib('rotate','rotate',t('Повернуть на 90°','Rotate 90°'))}${ib('duplicate','copy',t('Дублировать','Duplicate'))}${ib('delete','trash',delText())}${ib('deselect','close',closeText())}`;
  }
  let msg='';
  if(mode==='ruler') msg=measurement?inch(+measurement.d.toFixed(2))+' · '+num(+(measurement.d*2.54).toFixed(2))+' '+t('см','cm'):first<0?t('Выберите первый блок','Select the first block'):t('Выберите второй блок','Select the second block');
  if(mode==='scan') {
    const g=M.gaps(m), n=g.filter(l=>l.d<2).length,ok=g.filter(l=>l.d>=2&&l.d<=3).length;
    msg=g.length?t(`Уже 2″ · ${n}    В пределах 2–3″ · ${ok}    Шире 3″ · ${g.length-n-ok}`,`Under 2″ · ${n}    2–3″ · ${ok}    Over 3″ · ${g.length-n-ok}`):t('Нет параллельных проходов','No parallel passages');
  }
  $('notice').hidden=!msg;$('notice').innerHTML=esc(msg)+ib('deselect','close',closeText());
  scene.dataset.mode=mode;
}
const isCompact=()=>Math.min(board.clientWidth,board.clientHeight)<510;
let compact;
function draw(map=m,invalid=false){
  compact=isCompact();
  const plan=drawPlan(map,{...prefs,compact,selected:mode==='ruler'?first:sel,invalid,lines:mode==='scan'?M.gaps(map):measurement?[measurement]:[]});
  board.setAttribute('viewBox',plan.viewBox);board.innerHTML=plan.html;
}
function render(){
  document.documentElement.lang=t('ru','en');
  document.documentElement.dataset.theme=prefs.dark?'dark':'light';
  $('workspace').setAttribute('aria-label',t('Игровое поле','Game board'));
  top();sidebar();controls();draw();transform();
}
function show(caption,body) {
  modal.innerHTML=`<div class="dialog-head"><h1>${caption}</h1>${ib('close','close',closeText())}</div><div class="dialog-content">${body}</div><div id="formError" role="status" hidden></div>`;
  if(!modal.open)modal.showModal();
  modal.querySelector('.dialog-content').scrollTop=0;
}
const submit=caption=>`<button class="wide primary">${caption}</button>`;
function addPiece(type){
  const p=M.place(m,type);
  if(!p){toast(m.pieces.length>=M.LIMIT?t('Не более 300 элементов','Maximum 300 pieces'):noRoom());return false}
  return commit({...m,pieces:[...m.pieces,p]},m.pieces.length);
}
function update(p) {
  if(sel<0||!M.fits(m,p,sel)){toast(t('Элемент пересекается с другим или выходит за край поля.','Piece overlaps or crosses the field boundary.'));return false}
  return commit({...m,pieces:m.pieces.map((q,i)=>i===sel?p:q)},sel);
}
function pieceForm(p,kind,index=-1) {
  const editing=kind==='edit',inKit=kind==='kitpiece';
  const distances=editing?m.pieces.filter((q,i)=>i!==sel&&!q.ladder).map(q=>M.measure(p,q).d):[];
  show(editing?t('Свойства элемента','Piece properties'):t('Свой элемент','Custom piece'),`
  <form data-form="${kind}" data-index="${index}">
    ${textField(t('Название','Name'),p.label||(editing?label(p):t('Мой блок','My block')))}
    <div class="triple">${input('w',t('Ширина, ″','Width, ″'),p.w,.1)}${input('h',t('Длина, ″','Length, ″'),p.h,.1)}${input('z',t('Высота, ″','Height, ″'),p.z)}</div>
    ${editing?`<div class="pair">${input('x','X, ″',p.x)}${input('y','Y, ″',p.y)}</div>`:''}
    ${distances.length?`<small>${t('До ближайшего блока','Nearest block')} · ${inch(+Math.min(...distances).toFixed(2))}</small>`:''}
    ${editing&&M.inZone(m,p)?`<small>${t('Целиком в зоне развёртывания','Fully inside a deployment zone')}</small>`:''}
    <div class="colors">${Art.palette.map(([color],i)=>`<label style="--chip:${color}"><input type="radio" name="c" value="${i}" ${p.c===i?'checked':''} aria-label="${t('Цвет','Color')} ${i+1}">${icon('check')}</label>`).join('')}</div>
    ${check('ladder',t('Лестница','Stairs'),p.ladder)}
    ${inKit?input('qty',t('Количество в наборе','Quantity in kit'),p.qty||1,1,300,1):''}
    ${submit(editing||index>=0?saveText():addText())}
  </form>`);
}
function kitList(){
  show(kitText(),`<div class="list">${[{name:t('Базовый набор','Base kit'),types:M.base},...kits].map((k,i)=>`<div>${b('choose:'+i,kit===i?'check':'layers',esc(k.name))}${ib('kitcopy:'+i,'copy',t('Копировать набор','Copy kit'))}${i?ib('kitedit:'+i,'edit',t('Изменить','Edit'))+ib('kitdel:'+i,'trash',delText()):''}</div>`).join('')}</div>
  ${b('kitnew','plus',t('Новый набор','New kit'),'wide primary')}${b('kitfrom','layers',t('Создать набор из карты','Create kit from map'),'wide outline')}`);
}
function kitForm(){
  const {name,types}=editingKit;
  show(t('Редактор набора','Kit editor'),`<form data-form="kit">
    ${textField(t('Название набора','Kit name'),name)}
    <div class="list">${types.map((p,i)=>`<div>${b('type:'+i,'',`${swatch(p)}<span>${esc(label(p))} ×${p.qty}<small>${sizes(p)}</small></span>`)}${ib('typedel:'+i,'trash',delText())}</div>`).join('')}</div>
    ${b('type:-1','plus',t('Добавить элемент','Add type'),'wide dashed')}${submit(saveText())}
  </form>`);
}
function maps(){
  show(mapsText(),`<div class="pair">${b('new','plus',t('Новая карта','New map'),'primary')}${b('save','save',saveText(),'outline')}</div>
    <h2>${t('Готовые схемы','Templates')}</h2><div class="list">${[0,1].map(i=>`<div>${b('preset:'+i,'map',title(i))}<small>36 × 36″</small></div>`).join('')}</div>
    <h2>${t('На этом устройстве','On this device')}</h2>
    ${saved.length?`<div class="list">${saved.map((v,i)=>`<div>${b('load:'+i,'folder',`<span>${esc(v.name)}<small>${dims(v)} · ${v.pieces.length} ${t('эл.','pcs')}</small></span>`)}${ib('forget:'+i,'trash',delText())}</div>`).join('')}</div>`:`<small>${t('Черновик сохраняется автоматически. Сохраните копию, чтобы вернуться к ней позже.','The draft is automatic. Save a copy to revisit it later.')}</small>`}
    ${b('import','file',t('Открыть JSON','Open JSON'),'wide outline')}`);
}
function generator(){
  show(t('Генератор карты','Map generator'),`<form data-form="generate">
    ${select('source',t('Использовать','Use'),(m.pieces.length?option(-1,-1,t('Элементы на поле','Pieces on the field')):'')+[t('Базовый набор','Base kit'),...kits.map(k=>k.name)].map((n,i)=>option(i,m.pieces.length?-1:kit,n)).join(''))}
    <div id="multiplicity" ${m.pieces.length?'hidden':''}>${input('count',t('Количество наборов','Number of kits'),2,1,300,1)}${check('stairs',t('Включить лестницы','Include stairs'),false)}</div>
    ${input('gap',t('Минимальный проход, ″','Minimum passage, ″'),2,0,100)}
    <small>${t('Генератор заново расставит элементы и оставит часть каждого блока за пределами зон развёртывания. Действие можно отменить.','Rearranges the pieces, keeping part of each block outside deployment zones. You can undo the result.')}</small>
    ${submit(genText())}
  </form>`);
}
function share(){
  const link=location.href.split('#')[0]+'#map='+M.encode(m);
  const local=location.protocol==='file:'||['localhost','127.0.0.1'].includes(location.hostname);
  show(t('Поделиться картой','Share map'),`<small>${local?t('Этот адрес работает на вашем устройстве. Для другого устройства отправьте JSON.','This address is local. Send JSON to other devices.'):t('Ссылка открывает редактируемую копию. Получателю нужен доступ к приложению.','The link opens an editable copy. The recipient needs access to the app.')}</small>
    <input id="shareURL" aria-label="URL" readonly value="${esc(link)}">
    ${b('copylink','link',t('Скопировать ссылку','Copy link'),'wide primary')}
    <h2>${t('Скачать карту','Download map')}</h2>
    <div class="triple">${['png','svg','json'].map(fmt=>b(fmt,'file',fmt.toUpperCase(),'outline')).join('')}</div>
    <small>${t('PNG и SVG для просмотра и печати. JSON для дальнейшего редактирования.','PNG and SVG for viewing and printing. JSON for further editing.')}</small>`);
}
function settings(){
  show(settingsText(),`<form data-form="settings">
    ${select('language',t('Язык','Language'),option(0,+prefs.en,'Русский')+option(1,+prefs.en,'English'))}
    ${check('dark',t('Тёмная тема','Dark theme'),prefs.dark)}
    ${check('labels',t('Размеры на блоках','Block dimensions'),prefs.labels)}
    ${check('grid',gridText()+' · 1″',prefs.grid)}
    ${submit(saveText())}
  </form>
  <h2>${t('Управление','Controls')}</h2>
  <small>${t('Перетащите блок пальцем. Сведите или разведите два пальца для масштаба. Линейкой выберите два блока для замера. Красным отмечены проходы уже 2″, зелёным — 2–3″, синим — шире 3″.','Drag a block to move it. Pinch to zoom. Use the ruler to select two blocks. Red gaps are under 2″, green 2–3″, blue over 3″.')}</small>
  <small>${t('R — поворот · Del — удалить · Ctrl + Z — отменить','R — rotate · Del — delete · Ctrl + Z — undo')}</small>
  ${b('import','file',t('Импортировать JSON','Import JSON'),'outline wide')}`);
}
function download(blob,ext){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download=(m.name.replace(/[^\p{L}\p{N} _-]/gu,'').trim()||'trench-map')+'.'+ext;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
async function exportMap(fmt){
  if(fmt==='json')return download(new Blob([JSON.stringify(m,null,2)],{type:'application/json'}),'json');
  const plan=drawPlan(m,{...prefs,exporting:true,selected:-1});
  const k=2400/Math.max(plan.width,plan.height),width=Math.round(plan.width*k),height=Math.round(plan.height*k);
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${plan.viewBox}">${plan.html}</svg>`;
  const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});
  if(fmt==='svg')return download(blob,'svg');
  const img=new Image(),canvas=document.createElement('canvas');
  img.src=URL.createObjectURL(blob);
  try{
    await img.decode();canvas.width=width;canvas.height=height;canvas.getContext('2d').drawImage(img,0,0);
    const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!png)throw Error('png');download(png,'png');
  }catch{toast(t('Не удалось создать PNG. Попробуйте SVG.','PNG failed. Try SVG.'))}
  finally {URL.revokeObjectURL(img.src)}
}
function changeName(save) {
  show(save?t('Сохранить копию','Save a copy'):t('Название карты','Map name'),
    `<form data-form="${save?'save':'rename'}">${textField(t('Название','Name'),m.name,60)}${submit(saveText())}</form>`);
  modal.querySelector('input').select();
}
function confirmDelete(what,index,name){
  show(t('Удалить «','Delete “')+esc(name)+t('»?','”?'),
    `<div class="pair">${b('close','',t('Отмена','Cancel'),'outline')}${b(what+':'+index,'trash',delText(),'primary')}</div>`);
}
function kitFromMap(){
  const types=[];
  for(const p of m.pieces) {
    const type=M.cleanType(p);
    if(type.w>type.h)[type.w,type.h]=[type.h,type.w];
    const same=types.find(q=>q.w===type.w&&q.h===type.h&&q.z===type.z&&q.c===type.c&&q.label===type.label&&q.ladder===type.ladder);
    if(same)same.qty++;else types.push({...type,qty:1});
  }
  editingKit={name:m.name.slice(0,48),types,index:-1};kitForm();
}
function kitPieces(which,count,stairs){
  const list=which?kits[which-1].types:M.base, result=[];
  for(const p of list) if(!p.ladder||stairs){
    if(result.length+p.qty*count>M.LIMIT) return null;
    for(let i=0;i<p.qty*count;i++)result.push(p);
  }
  return result;
}
function rotate(){
  const p=m.pieces[sel];if(!p)return;
  const x=M.round(M.clamp(p.x+(p.w-p.h)/2,0,m.w-p.h));
  const y=M.round(M.clamp(p.y+(p.h-p.w)/2,0,m.h-p.w));
  const next={...p,x,y,w:p.h,h:p.w};
  if(!M.fits(m,next,sel)){next.x=p.x;next.y=p.y}
  update(next);
}
document.addEventListener('click',async e=>{
  const btn=e.target.closest('button[data-action]');if(!btn)return;
  const [action,arg]=btn.dataset.action.split(':'),i=Number(arg);
  switch(action) {
    case 'terrain':case 'field': tab=action;panel=true;top();sidebar();break;
    case 'hide':panel=false;top();sidebar();break;
    case 'rename':changeName(false);break;
    case 'save':changeName(true);break;
    case 'maps':maps();break;
    case 'new':show(t('Новая карта','New map'),fieldForm(blank(),true));break;
    case 'preset':modal.close();commit(M.preset(i,title(i)),-1,true);break;
    case 'load':modal.close();commit(saved[i],-1,true);break;
    case 'forget':confirmDelete('forgetok',i,saved[i].name);break;
    case 'forgetok':saved.splice(i,1);write('maps',saved);maps();break;
    case 'share':share();break;
    case 'copylink':{
      const field=$('shareURL');field.select();
      try{await navigator.clipboard.writeText(field.value)}
      catch{if(!document.execCommand('copy'))return toast(t('Выделенная ссылка готова к копированию','Select and copy the link'))}
      modal.close();toast(t('Ссылка скопирована','Link copied'));break;
    }
    case 'json':case 'png':case 'svg':await exportMap(action);break;
    case 'import':$('openFile').click();break;
    case 'settings':settings();break;
    case 'close':modal.close();break;
    case 'undo':case 'redo':undo(action==='redo');break;
    case 'pointer':case 'hand':case 'ruler':case 'scan':case 'deselect':{
      const next=action==='deselect'||mode===action?'pointer':action;
      clearTools();mode=next;render();break;
    }
    case 'grid':prefs.grid=!prefs.grid;write('prefs',prefs);controls();draw();break;
    case 'fit':resetView();controls();break;
    case 'in':case 'out':zoomAt(scale*(action==='in'?1.25:.8));break;
    case 'add':addPiece(current().types[i]);break;
    case 'placekit':show(t('Добавить набор','Add kit'),`<form data-form="placekit">
      <h2>${esc(current().name)}</h2>
      ${input('count',t('Количество наборов','Number of kits'),1,1,300,1)}
      ${current().types.some(p=>p.ladder)?check('stairs',t('Включить лестницы','Include stairs'),true):''}
      <small>${t('Уже расставленные блоки останутся на своих местах.','Existing pieces will stay in place.')}</small>
      ${submit(addText())}</form>`);break;
    case 'custom':pieceForm({...M.base[2],c:4},'custom');break;
    case 'edit':pieceForm(m.pieces[sel],'edit');break;
    case 'duplicate':addPiece(m.pieces[sel]);break;
    case 'delete':commit({...m,pieces:m.pieces.filter((_,j)=>j!==sel)});break;
    case 'rotate':rotate();break;
    case 'clear':commit({...m,pieces:[]});break;
    case 'generate':generator();break;
    case 'kits':kitList();break;
    case 'choose':kit=i;modal.close();sidebar();break;
    case 'kitnew':editingKit={name:t('Мой набор','My kit'),types:[],index:-1};kitForm();break;
    case 'kitfrom':kitFromMap();break;
    case 'kitcopy':case 'kitedit':{
      const src=i?kits[i-1]:{name:t('Базовый набор','Base kit'),types:M.base};
      editingKit={...M.copy(src),index:action==='kitcopy'?-1:i-1};
      if(action==='kitcopy')editingKit.name=(src.name+' 2').slice(0,48);
      kitForm();break;
    }
    case 'kitdel':confirmDelete('kitdelok',i,kits[i-1].name);break;
    case 'kitdelok':kits.splice(i-1,1);kit=0;write('kits',kits);sidebar();kitList();break;
    case 'type':case 'typedel':
      editingKit.name=modal.querySelector('[name=name]').value;
      if(action==='typedel'){editingKit.types.splice(i,1);kitForm()}
      else pieceForm(i<0?{w:4,h:4,z:3,c:4}:editingKit.types[i],'kitpiece',i);
      break;
  }
});
document.addEventListener('change',async e=>{
  const el=e.target;
  if(el.name==='kit'){kit=+el.value;sidebar()}
  if(el.name==='stepQuick')commit({...m,step:+el.value},sel);
  if(el.name==='source')$('multiplicity').hidden=+el.value<0;
  if(el.id==='openFile'&&el.files.length){
    const file=el.files[0];el.value='';
    try{
      if(file.size>1000000) throw Error();
      const next=M.cleanMap(JSON.parse(await file.text()));modal.close();commit(next,-1,true);
    }catch{toast(t('Неверный JSON, размеры или пересечения. Карта не изменена.','Invalid file, dimensions or overlap. Map unchanged.'))}
  }
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const form=e.target,kind=form.dataset.form, data=Object.fromEntries(new FormData(form));
  const name=data.name?.trim(), n=k=>Number(data[k]);
  if(kind==='settings') {
    prefs={en:!!n('language'),dark:!!data.dark,grid:!!data.grid,labels:!!data.labels};
    write('prefs',prefs);render();
  }
  if(kind==='save'){
    const next=[{...m,name},...saved];
    if(!write('maps',next))return;
    saved=next;modal.close();toast(t('Копия сохранена','Copy saved'));return;
  }
  if(kind==='rename')commit({...m,name},sel);
  if(kind==='field'||kind==='new') {
    const next={...(kind==='new'?blank():m),w:n('w'),h:n('h'),a:n('a'),b:n('b'),side:!!n('side'),step:n('step')};
    if(kind==='new')next.name=name;
    if(next.a+next.b>(next.side?next.w:next.h)+1e-7) return toast(t('Зоны глубже поля. Уменьшите их.','Zones exceed the field size.'));
    if(!commit(next,-1,true))return;
  }
  if(['custom','edit','kitpiece'].includes(kind)) {
    const type={w:n('w'),h:n('h'),z:n('z'),label:name,c:n('c'),ladder:!!data.ladder};
    if(kind==='kitpiece') {
      const index=+form.dataset.index;
      editingKit.types[index<0?editingKit.types.length:index]={...type,qty:n('qty')};
      return kitForm();
    }
    if(kind==='custom'?!addPiece(type):!update({...type,x:n('x'),y:n('y')}))return;
  }
  if(kind==='kit') {
    const {types,index}=editingKit;
    if(!types.length||types.reduce((s,p)=>s+p.qty,0)>M.LIMIT)return toast(t('В наборе должно быть от 1 до 300 элементов.','A kit must contain 1–300 pieces.'));
    kit=index<0?kits.length+1:index+1;kits[kit-1]={name,types};write('kits',kits);sidebar();
  }
  if(kind==='placekit') {
    const types=kitPieces(kit,n('count'),data.stairs);
    if(!types?.length || m.pieces.length+types.length>M.LIMIT)
      return toast(t('Выберите от 1 до 300 элементов с учётом уже размещённых.','Select 1 to 300 pieces including those already placed.'));
    const next={...m,pieces:m.pieces.slice()};
    for(const p of types.sort((a,b)=>b.w*b.h-a.w*a.h)){
      const item=M.place(next,p);
      if(!item)return toast(t('Весь набор не помещается. Попробуйте генератор.','The full kit will not fit. Try the generator.'));
      next.pieces.push(item);
    }
    commit(next);
  }
  if(kind==='generate') {
    const types=n('source')<0?m.pieces:kitPieces(n('source'),n('count'),data.stairs);
    if(!types?.length) return toast(t('Выберите от 1 до 300 элементов.','Choose 1 to 300 pieces.'));
    const pieces=M.generate(m,types,n('gap'));
    if(!pieces)return toast(t('Не удалось расставить всё. Сократите набор или ширину прохода.','Could not place everything. Reduce the kit or gap.'));
    commit({...m,pieces},-1,true);
  }
  modal.close();
});

modal.addEventListener('click',e=>{if(e.target===modal){
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
}});
document.addEventListener('keydown',e=>{
  if(modal.open || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || points.size)return;
  const key=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&['KeyZ','KeyY'].includes(e.code)){e.preventDefault();undo(e.shiftKey||e.code==='KeyY');return}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(key==='escape'){clearTools();render()}
  if(sel<0)return;
  const p=m.pieces[sel];
  if(key==='delete'||key==='backspace'){e.preventDefault();commit({...m,pieces:m.pieces.filter((_,i)=>i!==sel)})}
  if(e.code==='KeyR')rotate();
  const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(delta){e.preventDefault();update({...p,x:M.round(p.x+delta[0]*m.step),y:M.round(p.y+delta[1]*m.step)})}
});
function transform(){
  const w=scene.clientWidth,h=scene.clientHeight;
  const padX=Math.max(0,(w*scale-w*.36)/2),padY=Math.max(0,(h*scale-h*.36)/2);
  dx=M.clamp(dx,-padX,padX);dy=M.clamp(dy,-padY,padY);
  board.style.transform=`translate(${dx}px,${dy}px) scale(${scale})`;
  if($('zoom').querySelector('.percent'))$('zoom').querySelector('.percent').textContent=Math.round(scale*100)+'%';
}
function resetView(){scale=1;dx=dy=0;transform()}
function center(x,y){
  const r=scene.getBoundingClientRect();return [x-r.left-r.width/2,y-r.top-r.height/2];
}
function zoomAt(value,x=0,y=0){
  const k=M.clamp(value,.5,6)/scale;
  dx=x+(dx-x)*k;dy=y+(dy-y)*k;scale*=k;transform();
}
function toPoint(e){
  return new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse());
}
function pinch(){
  const [p,q]=points.values();
  const [x,y]=center((p.x+q.x)/2,(p.y+q.y)/2);
  return {x,y,d:Math.max(1,Math.hypot(q.x-p.x,q.y-p.y))};
}
scene.addEventListener('wheel',e=>{
  e.preventDefault();if(!points.size)zoomAt(scale*Math.exp(-e.deltaY*.0016),...center(e.clientX,e.clientY));
},{passive:false});
scene.addEventListener('pointerdown',e=>{
  if(e.button!==0 || points.size>=2)return;
  const item=e.target.closest('[data-piece]'),index=item?+item.dataset.piece:-1;
  scene.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(points.size===2){gesture={type:'pinch',...pinch(),scale,dx,dy};draw();return}
  const drag=index>=0&&mode==='pointer';
  gesture={type:drag?'move':'pan',index,start:toPoint(e),x:e.clientX,y:e.clientY,dx,dy};
  if(drag){sel=index;draw();controls()}
});
scene.addEventListener('pointermove',e=>{
  if(!gesture||!points.has(e.pointerId))return;
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const g=gesture;
  if(g.type==='pinch'){
    const c=pinch();scale=M.clamp(g.scale*c.d/g.d,.5,6);
    dx=c.x+(g.dx-g.x)*scale/g.scale;dy=c.y+(g.dy-g.y)*scale/g.scale;transform();return;
  }
  const mx=e.clientX-g.x,my=e.clientY-g.y;
  if(!g.moved&&Math.hypot(mx,my)<3)return;
  g.moved=true;
  if(g.type==='pan'){dx=g.dx+mx;dy=g.dy+my;transform();return}
  const p=m.pieces[g.index],pt=toPoint(e);
  const pos=(v,d,end)=>M.round(M.clamp(M.snap(v+d,m.step),0,end));
  g.next={...p,x:pos(p.x,pt.x-g.start.x,m.w-p.w),y:pos(p.y,pt.y-g.start.y,m.h-p.h)};
  g.bad=!M.fits(m,g.next,g.index);
  draw({...m,pieces:m.pieces.map((q,i)=>i===g.index?g.next:q)},g.bad);
  const coords=$('context').querySelector('small');
  if(coords)coords.textContent='X '+num(g.next.x)+' · Y '+num(g.next.y);
});
function finish(e) {
  if(!points.delete(e.pointerId))return;
  const g=gesture;gesture=null;
  if(!g)return;
  if(g.type==='pinch'){points.clear();return}
  if(e.type==='pointerup'){
    if(g.next){
      const old=m.pieces[g.index];
      if(g.bad)toast(t('Блоки не могут пересекаться','Blocks cannot overlap'));
      else if(g.next.x!==old.x||g.next.y!==old.y){update(g.next);return}
    } else if(!g.moved){
      if(mode==='ruler'&&g.index>=0){
        if(first<0||measurement||first===g.index){first=g.index;measurement=null}
        else measurement=M.measure(m.pieces[first],m.pieces[g.index]);
      }else if(mode==='pointer'&&g.index<0)sel=-1;
    }
  }
  controls();draw();
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(ev,finish);
mobile.addEventListener('change',()=>{panel=false;render()});
window.addEventListener('resize',()=>{transform();if(!gesture&&compact!==isCompact())draw()});
function openHash(){
  if(!location.hash.startsWith('#map='))return;
  try{
    const loaded=M.decode(location.hash.slice(5));
    historyPush(m);m=loaded;clearTools();resetView();render();
    toast(t('Открыта копия карты','Opened a copy of the map'));
  }catch{toast(t('Ссылка повреждена. Текущая карта сохранена.','Invalid link. Current map preserved.'))}
  try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
}
window.addEventListener('hashchange',openHash);
render();openHash();
if('serviceWorker' in navigator && /^https?:$/.test(location.protocol))
  navigator.serviceWorker.register('./sw.js').catch(()=>toast(t('Офлайн-режим недоступен','Offline mode unavailable')));
})();
