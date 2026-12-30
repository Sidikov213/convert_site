import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const {window:w}=new JSDOM(readFileSync(new URL('../docs/index.html',import.meta.url),'utf8'),{
  url:'https://test.invalid/',pretendToBeVisual:true
});
const d=w.document;
const errors=[];
const selector=key=>{const el=d.querySelector(key);assert(el,key);return el};
const all=s=>Array.from(d.querySelectorAll(s));
const click=s=>selector(s).click();
const fill=(id,value)=>{const a=selector(id);a.value=value;a.dispatchEvent(new w.Event('input',{bubbles:true}))};
const point=(s,type,x,y,id=1,extra={})=>selector(s).dispatchEvent(new w.PointerEvent(type,{bubbles:true,button:0,isPrimary:true,pointerType:'touch',pointerId:id,clientX:x,clientY:y,...extra}));
const phase=name=>assert.equal(selector('#post').dataset.phase,name);
const reduce=new w.EventTarget();
reduce.matches=true;
w.addEventListener('error',e=>{errors.push(e.error);e.preventDefault()});
w.HTMLDialogElement.prototype.showModal=function(){assert(!this.open);this.open=true};
w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
const events=[],colours=[];
w.HTMLCanvasElement.prototype.getContext=function(){
  return {
    scale(){},clearRect(){},save(){},restore(){},beginPath(){},stroke(){colours.push(this.strokeStyle)},moveTo(){},
    quadraticCurveTo(...values){events.push(values)}
  };
};
w.HTMLElement.prototype.setPointerCapture=function(id){this.grab=id};
w.HTMLElement.prototype.hasPointerCapture=function(id){return this.grab===id};
w.HTMLElement.prototype.releasePointerCapture=function(){this.grab=undefined};
w.HTMLElement.prototype.getBoundingClientRect=function(){return {width:360,height:108,top:0,left:0}};
Object.defineProperty(w.HTMLElement.prototype,'offsetWidth',{get(){return 360}});
const queue=[];
Object.assign(globalThis,{
  window:w,document:d,FormData:w.FormData,Element:w.Element,Event:w.Event,matchMedia:()=>reduce,
  requestAnimationFrame:cb=>queue.push(cb), getComputedStyle:()=>({getPropertyValue:s=>s==='--angle'?'-7deg':''}),
  IntersectionObserver:class{observe(){}}
});
const anim=[];
w.Element.prototype.animate=function(keys,options){
  let done;
  const a={el:this,keys,options,finished:new Promise(r=>done=r),
    pause(){this.paused=true},play(){this.played=true},cancel(){this.canceled=true},finish(){done()}};
  anim.push(a);
  return a;
};
const tick=async()=>new Promise(resolve=>setImmediate(resolve));
const finish=async()=>{anim.splice(0).forEach(a=>a.finish());await tick()};
const {souvenirHTML}=await import('../docs/souvenir.js');
await import('../docs/script.js');
after(()=>{assert.deepEqual(errors,[]);w.close()});

test('On a phone, scroll on the paper and pull only from the seal',t=>{
  t.mock.method(globalThis,'getComputedStyle',()=>({
    getPropertyValue:key=>key==='touch-action'?'pan-y pinch-zoom':''
  }));
  point('.hero-envelope','pointerdown',160,200);
  point('.hero-envelope','pointermove',160,120);
  point('.hero-envelope','pointerup',160,80);
  assert(!selector('#reader').open);
  point('.hero-envelope .seal','pointerdown',160,200);
  point('.hero-envelope','pointerup',160,80);
  assert(selector('#reader').open);
  click('#reader .close');
});

test('Switch four worlds using the envelope itself and honour keyboard controls',()=>{
  click('.turn-paper.paper-prev');
  assert.equal(selector('.hero').dataset.world,'midnight');
  click('.turn-paper.paper-next');
  assert.equal(selector('.hero').dataset.world,'garnet');
  const keys=['pearl','sage','midnight','garnet'];
  for(const name of keys){
    point('.hero-envelope','pointerdown',240,289);
    point('.hero-envelope','pointermove',185,291);
    assert.equal(selector('.hero').dataset.tug,'next');
    point('.hero-envelope','pointerup',117,295);
    assert(!selector('.hero').hasAttribute('data-tug'));
    selector('.hero-envelope').dispatchEvent(new w.MouseEvent('click',{bubbles:true,detail:1}));
    assert(!selector('#reader').open);
    for(const s of ['.hero','.world.is-here'])assert.equal(selector(s).dataset.world,name);
    assert.equal(all('.world.is-here').length,1);
    assert.equal(selector('#collection').dataset.current,name);
  }
  selector('.hero-envelope').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft'}));
  assert.equal(selector('.hero').dataset.world,'midnight');
  point('.hero-envelope','pointerdown',140,275);
  point('.hero-envelope','pointercancel',27,77);
  assert.equal(selector('.hero').dataset.world,'midnight');
  point('.hero-envelope','pointerdown',160,200);
  point('.hero-envelope','pointerup',160,80);
  assert(selector('#reader').open);
  click('.reading [data-write]');
  assert(!selector('#reader').open&&selector('#post').open);
  phase('write');
  assert.equal(selector('#post').dataset.world,'midnight');
});

test('A private note can be signed, amended, folded, read and ordered without leaking words',()=>{
  fill('#words','    ');click('.seal-letter');phase('write');
  assert(!selector('#words').validity.valid);
  click('.inspire');const idea=selector('#words').value;
  click('.inspire');assert.notEqual(selector('#words').value,idea);
  const privateText='Тайна 💌 <b>только для тебя</b>\n& # = </script> — привет!';
  fill('#dear','Для Аси');fill('#words',privateText);
  assert(selector('.inspire').hidden);
  click('.inspire');assert.equal(selector('#words').value,privateText);
  assert(!selector('.add-afterword').hidden);
  click('.add-afterword');assert(!selector('#extra-line').hidden);
  const secret='Фраза <под золотом> & </script>';
  fill('#ps',secret);
  click('.add-afterword');assert(selector('#extra-line').hidden);
  click('.add-afterword');assert.equal(selector('#ps').value,secret);
  click('.hues [data-color=pearl]');click('[data-tone=wine]:is(button)');
  assert.equal(selector('#paper-value').textContent,'Жемчуг');
  for(const m of ['.mini-place','.station .delivery']){
    assert.equal(selector(m).dataset.paper,'pearl');
    assert.equal(selector(m).dataset.wax,'wine');
    assert(selector(m).classList.contains('has-flower'));
  }
  for(const n of [10,77]){
    point('.ink-pad','pointerdown',n,80);
    point('.ink-pad','pointermove',n+60,14);
    point('.ink-pad','pointermove',n+102,78);
    point('.ink-pad','pointerup',n+163,41);
  }
  click('.undo');
  assert.equal(colours.at(-1),'#763d1b');
  click('.hues [data-color=midnight]');
  assert.equal(colours.at(-1),'#1f3356');
  click('.hues [data-color=pearl]');
  assert.equal(colours.at(-1),'#763d1b');
  assert(selector('.pen-area.marked'));
  assert(events.flat().every(Number.isFinite));
  click('.seal-letter');phase('press');
  click('.stamp-hit');phase('done');
  click('.open-post');
  assert(selector('#reader').open && selector('#post').open);
  assert.equal(selector('#note-greeting').textContent,'Для Аси');
  assert.equal(selector('.note-body').textContent,privateText);
  assert.equal(all('.note-body b').length,0);
  assert.equal(all('.reading .autograph path').length,3);
  assert(!selector('.gold-note').hidden);
  assert.equal(selector('.afterword').getAttribute('aria-hidden'),'true');
  click('.gold-note button');
  assert(selector('.gold-note button').hidden);
  assert.equal(selector('.afterword').textContent,secret);
  assert.equal(selector('.afterword').querySelectorAll('*').length,0);
  assert(!selector('.afterword').hasAttribute('aria-hidden'));
  assert(selector('.reading-actions').hidden);
  click('.back-to-post');assert(!selector('#reader').open);phase('done');
  click('.receipt .edit-again');phase('write');
  assert.equal(selector('#words').value,privateText);
  click('.pen-mode');fill('#ink-name','От Кати');
  click('.seal-letter');click('.press-now');click('.open-post');
  assert.equal(selector('.signature').textContent,'От Кати');
  assert(!selector('.gold-note button').hidden);
  assert(selector('.autograph').hasAttribute('hidden'));
  click('.back-to-post');
  click('.post-order');
  assert(selector('#builder').open && !selector('#post').open);
  assert.equal(selector('.model').dataset.wax,'wine');
  assert.equal(selector('.model').dataset.paper,'pearl');
  assert(selector('[name=flower]').checked);
  assert(selector('[name=cord]').checked);
  click('.next');fill('[name=name]','Алиса');click('.next');
  const message=new URL(selector('.send').href).searchParams.get('text');
  assert(message.includes('Алиса')&&message.includes('Бордо')&&message.includes('Жемчуг'));
  for(const word of ['Аси','Тайна','Кати','Фраза','золотом'])assert(!message.includes(word));
  click('#builder .close');
  click('.hero-meta [data-write]');
  assert.equal(selector('#words').value,privateText);
  assert.equal(selector('#ink-name').value,'От Кати');
  click('.seal-letter');click('.press-now');click('.another');click('.keep-it');
  assert.equal(selector('#words').value,privateText);
  click('.another');click('.clear-post');phase('write');
  assert.equal(selector('#words').value,'');
  assert.equal(selector('#ink-name').value,'');
  assert.equal(selector('#ps').value,'');
  assert(selector('#extra-line').hidden);
  assert(!selector('.pen-area').classList.contains('marked'));
  click('#post .close');
});

test('The portable recipient player treats every letter as text and contains no network dependencies',async()=>{
  const attack='</script><img src=x onerror=alert(1)> & "тест" <script>';
  const page=souvenirHTML({greeting:attack,body:[attack],signature:attack,secret:attack,lines:[]},{shade:'#123',ink:'#000',bg:'',fonts:'',wax:'',stock:''});
  const read=new JSDOM(page,{runScripts:'outside-only',pretendToBeVisual:true});
  const recipient=read.window,doc=recipient.document;
  recipient.matchMedia=()=>({matches:true});recipient.scrollTo=()=>{};
  recipient.HTMLCanvasElement.prototype.getContext=()=>null;
  assert.equal(doc.querySelectorAll('script').length,1);
  assert(!doc.querySelector('[onerror],script[src],link,form,iframe'));
  assert(!page.includes('https:'));
  assert(!page.includes('http:'));
  for(const tag of ['h1','p','.signed','.afterword'])assert.equal(doc.querySelector(tag).textContent,attack);
  recipient.eval(doc.querySelector('script').textContent);
  doc.querySelector('summary').click();
  assert(doc.querySelector('details').open);
  assert(!doc.querySelector('.gold-note button').hidden);
  doc.querySelector('.gold-note button').click();
  assert(doc.querySelector('.gold-note button').hidden);
  assert(!doc.querySelector('.afterword').hasAttribute('aria-hidden'));
  doc.querySelector('.again').click();
  assert(!doc.querySelector('.gold-note button').hidden);
  assert(!doc.querySelector('details').open);
  recipient.close();
});

test('Scrubbing pauses every animation, cancellation is reversible and release resumes the same timelines',async()=>{
  reduce.matches=false;anim.splice(0);
  const handle='.hero-envelope';
  point(handle,'pointerdown',180,250); point(handle,'pointermove',180,206);
  assert(selector('#reader.is-held').open);
  assert(anim.length>20);
  assert(anim.every(a=>a.paused&&a.currentTime>0));
  const stone=anim.find(a=>a.el.matches('.delivery .seal'));
  const early=stone.currentTime;
  point(handle,'pointermove',180,163);assert(early<stone.currentTime);
  point(handle,'pointermove',180,247);assert(early>stone.currentTime);
  point(handle,'pointerup',180,247);
  assert(!selector('#reader').open);
  assert.equal(selector(handle).style.visibility,'');
  assert(anim.every(a=>a.canceled));
  anim.splice(0);
  point(handle,'pointerdown',200,350);point(handle,'pointermove',199,242);
  const mid=anim[0].currentTime;assert(mid>520 && mid<900);
  point(handle,'pointerup',199,242);
  assert(selector('#reader').open && !selector('#reader').classList.contains('is-held'));
  assert(anim.every(a=>a.played && a.currentTime===mid));
  await finish();
  assert(selector('.delivery').hidden);
  click('#reader .close');await finish();
  assert(!selector('#reader').open);
  point(handle,'pointerdown',200,350);point(handle,'pointermove',199,261);
  w.dispatchEvent(new w.Event('resize'));
  assert(!selector('#reader').open);
  assert.equal(selector(handle).style.visibility,'');
});

test('The fold and the stamp can complete and can be interrupted without stale callbacks',async()=>{
  click('.write-letter[data-write]');
  fill('#words','Жду тебя у старого маяка.');
  point('.ink-pad','pointerdown',28,26);
  point('.ink-pad','pointermove',96,45);
  assert(selector('.pen-area').classList.contains('drawing'));
  point('.ink-pad','pointerup',122,34);
  assert(!selector('.pen-area').classList.contains('drawing'));
  click('.seal-letter');phase('fold');
  assert(anim.find(a=>a.el.matches('.station .lid')));
  assert.equal(all('.folding-sheet .paper-panel').length,4);
  assert.equal(selector('.flap-b .pen-fold').width,720);
  await finish();phase('press');
  const raf=[];
  w.requestAnimationFrame=cb=>raf.push(cb);
  w.cancelAnimationFrame=()=>{};
  point('.stamp-hit','pointerdown',167,88);
  point('.stamp-hit','pointermove',160,109);
  const frame=()=>raf.splice(0).forEach(cb=>cb(30));
  frame();
  assert(Number(selector('.meter circle').style.strokeDashoffset)<100);
  point('.stamp-hit','pointercancel',160,112);
  assert.equal(selector('.meter circle').style.strokeDashoffset,'100');
  point('.stamp-hit','pointerdown',158,81);
  point('.stamp-hit','pointermove',158,199);
  frame();phase('stamping');await finish();phase('done');
  click('.open-post');assert.equal(selector('.station').style.opacity,'0');
  await finish();assert.equal(selector('.station').style.opacity,'');
  click('.back-to-post');await finish();phase('done');
  click('.receipt .edit-again');click('.seal-letter');phase('fold');
  selector('#post').close();await finish();
  assert(!selector('#post').open);
  click('.write-letter[data-write]');phase('write');
  click('.seal-letter');
  reduce.matches=true;
  reduce.dispatchEvent(new w.Event('change'));phase('press');
  click('.press-now');phase('done');
  click('#post .close');
});

test('The fixed #star link opens the filmed sample, accepts a pull and never replaces an author’s own letter',()=>{
  w.history.replaceState(null,'','#star');
  w.dispatchEvent(new w.Event('hashchange'));
  assert.equal(selector('.hero').dataset.world,'midnight');
  assert.equal(selector('.palette-name').textContent,'Полночь');
  assert.equal(selector('.world.is-here').dataset.world,'midnight');
  point('.hero-envelope','pointerdown',160,200);
  point('.hero-envelope','pointerup',160,70);
  assert.equal(selector('#note-greeting').textContent,'Знаешь, что я загадала?');
  assert(all('.autograph path').length>100);
  assert.equal(selector('.afterword').getAttribute('aria-hidden'),'true');
  assert(!selector('.gold-note button').hidden);
  click('.gold-note button');
  assert.equal(selector('.afterword').textContent,'Я люблю тебя.');
  click('.reading [data-write]');phase('write');
  fill('#words','Другое письмо.');click('.hues [data-color=midnight]');
  click('.seal-letter');click('.press-now');click('.open-post');
  assert.equal(selector('.note-body').textContent,'Другое письмо.');
  assert(selector('.gold-note').hidden);
  assert.equal(selector('.afterword').textContent,'');
  click('.back-to-post');click('#post .close');
  w.history.replaceState(null,'','#top');
  click('.hero-envelope');
  assert.equal(selector('#note-greeting').textContent,'Привет из прошлого!');
  click('#reader .close');
});
