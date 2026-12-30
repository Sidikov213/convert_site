import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const {window} = new JSDOM(readFileSync(new URL('../docs/index.html',import.meta.url),'utf8'), {
  url:'https://example.test/', pretendToBeVisual:true
});
const {document} = window;
const errors = [];
window.addEventListener('error', e => { errors.push(e.error);e.preventDefault() });
window.HTMLDialogElement.prototype.showModal = function () { this.open = true };
window.HTMLDialogElement.prototype.close = function () { this.open = false;this.dispatchEvent(new window.Event('close')) };
Object.assign(globalThis,{
  window,document,FormData:window.FormData,Event:window.Event,
  matchMedia: () => ({matches:true,addEventListener(){}}),
  requestAnimationFrame: () => 1,
  IntersectionObserver: class {observe(){}}
});
const get = s => {
  const element = document.querySelector(s);
  assert(element,'Missing ' + s);
  return element;
};
const click = s => get(s).click();
const fill = (name,value) => {
  const el = get('[name="' + name + '"]');
  el.value = value;
  el.dispatchEvent(new window.Event('input',{bubbles:true}));
};
const step = () => +get('[data-step]:not([hidden])').dataset.step;
const send = () => new URL(get('.send').href);
await import('../docs/script.js');

test('Menu links close the menu and the scene swatches open distinct notes',() => {
  click('.menu-button');
  assert(get('#menu').open);
  click('#menu nav a');
  assert(!get('#menu').open);
  const greetings = new Set();
  for (const paper of ['midnight','sage','pearl','garnet']) {
    click('.swatches [data-color="' + paper + '"]');
    assert.equal(get('.hero-envelope').dataset.paper,paper);
    assert.equal(get('#collection').dataset.current,paper);
    click('.hero-envelope');
    assert(get('#reader').open);
    assert.equal(get('.delivery').dataset.paper,paper);
    greetings.add(get('#note-greeting').textContent);
    click('#reader .close');
    assert(!get('#reader').open);
  }
  assert.equal(greetings.size,4);
  assert.deepEqual(errors,[]);
});
test('A sample chosen in the deck carries through the reading and the builder',() => {
  click('.themes [data-scene="sage"]');
  assert.equal(get('#collection').dataset.current,'sage');
  assert.equal(get('.hero-envelope').dataset.paper,'sage');
  assert.equal(get('.swatches [aria-pressed=true]').dataset.color,'sage');
  click('.view-letter');
  assert(get('#reader').open);
  click('[data-build="reader"]');
  assert(!get('#reader').open);
  assert(get('#builder').open);
  assert.equal(get('.model').dataset.paper,'sage');
  assert.equal(get('.model').dataset.wax,'cream');
  assert(get('.model').classList.contains('has-flower'));
  assert.equal(get('input[name=occasion]').value,'Благодарность');
  click('#builder .close');
  assert.deepEqual(errors,[]);
});
test('A visitor can configure, correct and preview a valid draft without sending anything',() => {
  click('.swatches [data-color="garnet"]');
  click('.hero-action button');
  assert.equal(step(),0);
  assert(!get('input[name=flower]').checked);
  assert(!get('input[name=cord]').checked);
  click('input[value="pearl"]');
  click('input[value="wine"]');
  click('input[name=cord]');
  click('input[name=flower]');
  assert.equal(get('.model').dataset.paper,'pearl');
  assert(get('.model').classList.contains('has-flower'));
  click('.next');
  assert.equal(step(),1);
  fill('occasion','  ');
  fill('name','Лиза');
  click('.next');
  assert.equal(step(),1);
  assert.equal(get('[name=occasion]').validity.valid,false);
  fill('occasion','Для сестры, выпускной 💐');
  fill('name','     ');
  click('.next');
  assert.equal(step(),1);
  fill('name','Лиза & Оля');
  fill('quantity','0');
  click('.next');
  assert.equal(step(),1);
  fill('quantity','2.7');
  click('.next');
  assert.equal(step(),1);
  fill('quantity','2');
  click('[data-count="1"]');
  assert.equal(get('[name=quantity]').value,'3');
  fill('size','Свой формат');
  click('.next');
  assert.equal(step(),1);
  fill('dimensions','11 × 15 см');
  fill('details','<b>Светлый</b> + #письмо = 100%');
  click('.next');
  assert.equal(step(),2);
  assert.equal(send().host,'t.me');
  assert.equal(send().pathname,'/ZAIRIQUE');
  const msg = send().searchParams.get('text');
  assert.equal(msg,get('.request-text').textContent);
  assert(!get('.request-text').querySelector('b'));
  for (const line of ['золотая нить, сухоцвет','Жемчуг','Бордо','Лиза & Оля','💐','11 × 15 см','3 шт.','+ #письмо = 100%']) assert(msg.includes(line),line);
  click('.prev');
  fill('size','Под визитку');
  click('.prev');
  click('input[value="none"]');
  click('input[name=flower]');
  click('.next');
  assert.equal(get('[name=occasion]').value,'Для сестры, выпускной 💐');
  click('.next');
  assert(!send().searchParams.get('text').includes('11 × 15 см'));
  assert(send().searchParams.get('text').includes('Без печати'));
  assert(!send().searchParams.get('text').includes('сухоцвет'));
  assert.deepEqual(errors,[]);
});
test('Manual copying works if clipboard access is unavailable and closing removes the request URL',async () => {
  click('#copy');
  await Promise.resolve();
  assert.equal(window.getSelection().toString(),get('.request-text').textContent);
  click('#builder .close');
  assert.equal(send().search,'');
  assert(!get('#builder').open);
  assert.deepEqual(errors,[]);
});
test('The final order action remembers the collection while preserving a private draft',() => {
  click('.themes [data-scene="midnight"]');
  click('.order-actions [data-build]');
  assert.equal(get('.model').dataset.paper,'midnight');
  assert.equal(get('input[name=name]').value,'Лиза & Оля');
  assert(get('input[name=cord]').checked);
  click('.next');
  const message = 'С'.repeat(500);
  fill('details',message);
  click('.next');
  assert.equal(step(),2);
  assert(get('#form-status').textContent.includes('скопировать'));
  assert(send().searchParams.get('text').includes(message));
  click('#builder .close');
  assert.equal(send().search,'');
  assert.deepEqual(errors,[]);
});
test('The three folding stops and range are usable with reduced motion',()=>{
  const rail=get('.fold-timeline');
  assert.equal(rail.value,'100');
  click('[data-mark="0"]');
  assert.equal(rail.value,'0');
  assert.equal(get('.wing-top').style.getPropertyValue('--high'),'180deg');
  assert.equal(get('.bench-piece .finished').style.opacity,'0');
  click('[data-mark="50"]');
  assert.equal(rail.value,'50');
  assert.equal(get('.fold-rail').style.getPropertyValue('--at'),'50%');
  assert.equal(get('.calling-card').style.visibility,'visible');
  assert.equal(get('.wing-bottom').style.getPropertyValue('--low'),'0deg');
  rail.value='82';
  rail.dispatchEvent(new window.Event('input'));
  assert.equal(get('.bench-pour').style.opacity,'1');
  assert.equal(get('.bench-brass').style.opacity,'1');
  click('.run-fold');
  assert.equal(rail.value,'100');
  assert.equal(get('.bench-piece .seal').style.opacity,'1');
  click('.bench-view');
  assert.equal(rail.value,'0');
  click('[data-mark="100"]');
  assert.equal(get('.fold-labels [aria-current]').textContent,'Печать');
  assert.deepEqual(errors,[]);
});
test('Every workshop design transfers to the order independently of the hero and the collection',()=>{
  const current=get('.hero-envelope').dataset.paper;
  const old=get('#collection').dataset.current;
  for(const paper of ['pearl','midnight','sage','garnet']){
    click('[data-sheet="'+paper+'"]');
    for(const wax of ['wine','cream','gold']){
      click('[data-imprint="'+wax+'"]');
      const piece=get('.bench-piece');
      assert.equal(piece.dataset.paper,paper);
      assert.equal(piece.dataset.wax,wax);
      click('.bench-order');
      assert(get('#builder').open);
      assert.equal(get('.model').dataset.paper,paper);
      assert.equal(get('.model').dataset.wax,wax);
      assert(get('input[name=cord]').checked);
      assert.equal(get('input[name=flower]').checked,['sage','pearl'].includes(paper));
      assert.equal(get('.hero-envelope').dataset.paper,current);
      assert.equal(get('#collection').dataset.current,old);
      click('#builder .close');
    }
  }
  assert.deepEqual(errors,[]);
});
test('Releasing a swatch outside the stage or losing focus does not change it or lock the next drag',()=>{
  const stage=get('.bench-view'), sample=get('[data-sheet=midnight]');
  stage.getBoundingClientRect=()=>({left:75,right:350,top:60,bottom:400});
  const point=(target,kind,x,y)=>target.dispatchEvent(new window.PointerEvent(kind,{
    isPrimary:true,bubbles:true,button:0,pointerId:6,clientX:x,clientY:y
  }));
  const old=globalThis.getComputedStyle;
  globalThis.getComputedStyle=window.getComputedStyle;
  for(const action of ['blur','pointercancel','outside','inside']){
    point(sample,'pointerdown',510,170);
    point(window,'pointermove',300,170);
    assert(get('.bench-carry'));
    assert(stage.classList.contains('over'));
    if(action==='blur')window.dispatchEvent(new window.Event('blur'));
    else point(window,action==='pointercancel'?action:'pointerup',action==='outside'?490:214,170);
    assert(!document.querySelector('.bench-carry'));
    assert(!stage.classList.contains('over'));
    assert.equal(get('.bench-piece').dataset.paper,action==='inside'?'midnight':'garnet');
  }
  globalThis.getComputedStyle=old;
  point(stage,'pointerdown',245,160);
  point(window,'pointermove',185,160);
  point(window,'pointerup',170,160);
  assert.equal(get('.fold-timeline').value,'50');
  assert.deepEqual(errors,[]);
  window.close();
});
