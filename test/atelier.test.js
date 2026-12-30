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
test('The magnifier supports keyboard controls and workshop details open one at a time',async () => {
  const box = get('.craft-window');
  box.getBoundingClientRect = () => ({width:480,height:550,left:10,top:200});
  Object.defineProperty(get('.craft-photo'),'naturalWidth',{value:1024});
  Object.defineProperty(get('.craft-photo'),'naturalHeight',{value:1536});
  const magnifier = get('.magnify');
  magnifier.click();
  assert.equal(magnifier.getAttribute('aria-pressed'),'true');
  const pos = get('.lens').style.left;
  magnifier.dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowRight'}));
  assert.notEqual(get('.lens').style.left,pos);
  magnifier.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape'}));
  assert.equal(magnifier.getAttribute('aria-pressed'),'false');
  // Let the initially open <details> dispatch its first native toggle event.
  await new Promise(resolve => setTimeout(resolve,0));
  const toggled = new Promise(resolve => get('[data-detail="1"]').addEventListener('toggle',resolve,{once:true}));
  click('[data-detail="1"] summary');
  await toggled;
  assert(get('[data-detail="1"]').open && !get('[data-detail="0"]').open);
  assert.deepEqual(errors,[]);
  window.close();
});
