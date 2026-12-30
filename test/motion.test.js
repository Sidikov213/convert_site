import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

// Run the actual ES modules with a controllable clock for native Web Animations.
// This checks target selection, control flow and cleanup, not CSS rendering.
const {window} = new JSDOM(readFileSync(new URL('../docs/index.html',import.meta.url),'utf8'), {
  url:'https://example.test/', pretendToBeVisual:true
});
const {document} = window;
const errors = [], moves = [], queue = [], played = [];
window.HTMLMediaElement.prototype.canPlayType = () => 'probably';
window.HTMLMediaElement.prototype.play = async function () { played.push(this.id) };
window.HTMLMediaElement.prototype.pause = function () {};
const tick = () => new Promise(resolve => setImmediate(resolve));
const el = selector => {
  const box = document.querySelector(selector);
  assert(box,selector);
  return box;
};
const click = selector => el(selector).click();
window.addEventListener('error', e => { errors.push(e.error);e.preventDefault() });
window.HTMLDialogElement.prototype.showModal = function () { this.open = true };
window.HTMLDialogElement.prototype.close = function () { this.open = false;this.dispatchEvent(new window.Event('close')) };
window.HTMLImageElement.prototype.decode = async function () {};
window.HTMLElement.prototype.getBoundingClientRect = function () {
  const hero = this.matches('.hero');
  return {x:0, y:0, left:hero ? 0 : 210, top:hero ? 0 : 95, width: hero ? 1280 : 475,height:hero ? 900 : 285};
};
Object.defineProperty(window.HTMLElement.prototype,'offsetWidth',{get(){return this.getBoundingClientRect().width}});
Object.defineProperty(window.HTMLElement.prototype,'offsetHeight',{get(){return this.getBoundingClientRect().height}});
window.HTMLElement.prototype.setPointerCapture = () => {};
window.scrollTo = () => {};
window.Element.prototype.animate = function (frames, options) {
  let complete;
  const animation = {
    target:this, frames, options, cancelled:false,
    finished:new Promise(resolve => { complete = resolve }),
    cancel() { this.cancelled = true },
    finish() { complete(this) }
  };
  moves.push(animation);
  return animation;
};
const preference = new window.EventTarget();
preference.matches = false;
Object.assign(globalThis,{
  window,document,FormData:window.FormData,Event:window.Event,Element:window.Element,
  Image:window.Image,innerHeight:900, innerWidth:1280,location:window.location,AbortController:window.AbortController,
  getComputedStyle: () => ({ getPropertyValue: () => '-11deg' }),
  matchMedia: () => preference,
  requestAnimationFrame: cb => queue.push(cb),
  IntersectionObserver: class {observe(){}}
});
document.documentElement.classList.add('arriving');
await import('../docs/script.js');
await tick();

test('The small entrance and full replay both clean up their animations',async () => {
  assert(el('html').classList.contains('arriving'));
  assert(moves.find(a => a.target.matches('.flight') && a.frames.length === 3));
  assert(moves.find(a => a.target.matches('.shine')));
  moves.forEach(a => a.finish());
  await tick();
  assert(!el('html').classList.contains('arriving'));
  moves.length = 0;
  click('#replay');
  queue.splice(0).forEach(cb => cb());
  await tick();
  assert(el('html').classList.contains('cinematic'));
  assert(moves.find(a => a.target.matches('.hand')));
  window.dispatchEvent(new Event('wheel'));
  assert(!el('html').classList.contains('cinematic'));
  assert.equal(el('.flight').style.transform,'');
  assert(moves.every(a => a.cancelled));
  assert.deepEqual(errors,[]);
});
test('Quick colour changes always leave just the last paper and its seal',async () => {
  moves.length = 0;
  for (const paper of ['pearl','sage','pearl','midnight','garnet']) {
    click('.swatches [data-color="' + paper + '"]');
    assert.equal(document.querySelectorAll('.hero-envelope .old-stock').length,1);
    assert.equal(el('.hero-envelope').dataset.paper,paper);
  }
  assert(moves.some(a => a.cancelled));
  moves.forEach(a => a.finish());
  await tick();
  assert.equal(document.querySelectorAll('.old-stock').length,0);
  assert.equal(document.querySelectorAll('.hero-envelope .paper').length,1);
  assert.deepEqual(errors,[]);
});
test('Opening the seal reaches the sheet on its own and restores the original envelope',async () => {
  moves.length = 0;
  click('.hero-envelope');
  assert.deepEqual(errors,[]);
  assert(el('#reader').open);
  assert.equal(el('.hero-envelope').style.visibility,'hidden');
  for (const selector of ['.delivery','.lid','.delivery .seal','.flake','.insert','.note','.signature','.reading .btn']) {
    assert(moves.find(a => a.target.matches(selector)), 'Missing animation ' + selector);
  }
  for(const a of moves) {
    for(const frame of a.frames) assert(!/NaN|undefined|Infinity/.test(JSON.stringify(frame)));
    a.finish();
  }
  await tick();
  assert(!el('#reader').classList.contains('intro-note'));
  assert.equal(document.querySelectorAll('.flake').length,0);
  assert(el('.delivery').hidden);
  assert.equal(el('.hero-envelope').style.visibility,'');
  click('#reader .close');
  assert(el('#reader').classList.contains('leaving'));
  moves.forEach(a => a.finish());
  await tick();
  assert(!el('#reader').open);
});
test('It is safe to skip or close during the fold, switch collections, and go straight to an order',async () => {
  click('.hero-envelope');
  el('#reader').dispatchEvent(new window.KeyboardEvent('keydown',{key:'Tab'}));
  assert(el('.delivery').hidden);
  click('#reader .close');
  moves.forEach(a => a.finish());
  await tick();
  assert(!el('#reader').open);
  click('.hero-envelope');
  click('#reader .close');
  assert.equal(el('.hero-envelope').style.visibility,'');
  click('.themes [data-scene="pearl"]');
  click('.view-letter');
  click('#reader');
  assert(el('#reader').open);
  click('[data-build="reader"]');
  assert(!el('#reader').open && el('#builder').open);
  assert.equal(el('.model').dataset.paper,'pearl');
  click('input[value="wine"]');
  click('.next');
  const escape = new Event('cancel',{cancelable:true});
  el('#builder').dispatchEvent(escape);
  assert(escape.defaultPrevented);
  assert(el('#builder').classList.contains('leaving'));
  moves.forEach(a => a.finish());
  await tick();
  assert(!el('#builder').open);
  assert.deepEqual(errors,[]);
});
test('Switching on reduced motion during opening clears the movement instantly',() => {
  click('.hero-envelope');
  assert(!el('.delivery').hidden);
  preference.matches = true;
  preference.dispatchEvent(new Event('change'));
  assert(el('.delivery').hidden);
  assert.equal(document.querySelectorAll('.flake').length,0);
  assert.equal(el('.hero-envelope').style.visibility,'');
  click('#reader .close');
  preference.matches = false;
  preference.dispatchEvent(new Event('change'));
  assert.deepEqual(errors,[]);
});
test('Gallery swipes work and the sound switch mutes music and effects together',() => {
  const deck = el('.deck');
  for(const [type,clientX] of [['pointerdown',250],['pointermove',178],['pointerup',130]]) {
    deck.dispatchEvent(new window.PointerEvent(type,{bubbles:true,clientX,clientY:100,pointerId:6,isPrimary:true,button:0}));
  }
  assert.equal(el('#collection').dataset.current,'sage');
  assert.equal(played[0],'piano');
  assert.equal(el('.sound').getAttribute('aria-pressed'),'true');
  played.length = 0;
  click('.sound');
  click('.hero-envelope');
  click('#reader .close');
  assert.deepEqual(played,[]);
  click('.sound');
  click('.hero-envelope');
  click('#reader .close');
  click('.sound');
  assert.deepEqual(played,['piano','fold']);
  assert.equal(el('.sound').getAttribute('aria-pressed'),'false');
  assert.deepEqual(errors,[]);
  window.close();
});
