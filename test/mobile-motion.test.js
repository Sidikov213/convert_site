import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const media = query => ({ matches:query.includes('max-width'), addEventListener(){} });
globalThis.matchMedia = media;
const {makeAtmosphere} = await import('../docs/stage.js');

function screen(t) {
  const {window} = new JSDOM(
    '<div id="top"><div class="still-life"></div><canvas class="air"></canvas></div>' +
    '<dialog id="reader"><canvas class="air"></canvas></dialog>',{pretendToBeVisual:true});
  t.after(()=>window.close());
  const {document} = window;
  let time=100, id=0, observer;
  const frames = new Map(), draws = [];
  const noop=()=>{};
  const ctx = new Proxy({
    clearRect(){ draws.push(time) },
    createRadialGradient(){ return {addColorStop:noop} }
  },{get:(obj,key)=>obj[key]??noop});
  window.HTMLCanvasElement.prototype.getContext = ()=>ctx;
  Object.assign(window,{
    devicePixelRatio:3, CanvasRenderingContext2D:class {},
    requestAnimationFrame(fn){frames.set(++id,fn);return id},
    cancelAnimationFrame(key){frames.delete(key)}
  });
  const reader = document.querySelector('#reader'), hero = document.querySelector('#top');
  for(const node of [reader,hero]) {
    Object.defineProperties(node,{clientWidth:{value:390},clientHeight:{value:844}});
  }
  Object.assign(globalThis,{
    window,document,
    IntersectionObserver:class {constructor(cb){observer=cb} observe(){}}
  });
  t.mock.method(performance,'now',()=>time);
  const step = ms=>{
    time+=ms;
    const queue=[...frames.values()];
    frames.clear();
    for(const run of queue)run(time);
  };
  return {reader,hero,frames,draws,step,visible:ratio=>observer([{intersectionRatio:ratio,isIntersecting:true}])};
}

test('A phone stops drawing while reading and restarts effects after a long pause',t=>{
  const {reader,frames,step,draws}=screen(t);
  const air=makeAtmosphere(reader);
  reader.open=true;
  air.wake();
  step(50);
  const canvas=reader.querySelector('canvas');
  assert(canvas.width*canvas.height<=600000);
  assert.equal(frames.size,0);
  step(30000);
  air.burst('open');
  step(50);
  assert.equal(frames.size,1);
  step(3000);
  assert.equal(frames.size,0);
  const last=draws.length;
  step(5000);
  assert.equal(draws.length,last);
  air.track(105,220);
  step(50);
  assert.equal(frames.size,1);
  step(1000);
  assert.equal(frames.size,0);
});

test('Touch scrolling and offscreen sections do not keep the hero canvas running',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {hero,step,frames,draws,visible}=screen(t);
  makeAtmosphere(hero);
  step(60);
  assert.equal(draws.length,1);
  window.dispatchEvent(new window.Event('scroll'));
  step(50);
  assert.equal(draws.length,1);
  assert.equal(frames.size,0);
  t.mock.timers.tick(150);
  step(150);
  assert.equal(draws.length,2);
  visible(0);
  step(100);
  assert.equal(frames.size,0);
  visible(1);
  step(100);
  assert.equal(draws.length,3);
});
