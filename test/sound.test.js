import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

globalThis.matchMedia = () => ({matches:false});
const {createSound} = await import('../docs/sound.js');
const tick = () => new Promise(resolve => setImmediate(resolve));
const blocked = () => Promise.reject(new DOMException('Gesture required','NotAllowedError'));

function setup(t,{start,stored,hidden=false,privateMode=false}={}) {
  const ids = ['piano','fold','fx-ink','fx-foil','fx-wings','fx-impact','fx-crack'];
  const {window} = new JSDOM(`
    <button class="sound"><span></span></button><div id="audio-status"></div>
    ${ids.map(id=>`<audio preload="none" id="${id}"></audio>`).join('')}`,
    {url:'https://example.test/convert_site/'});
  t.after(()=>window.close());
  const {document} = window;
  Object.assign(globalThis,{window,document});
  Object.defineProperty(document,'hidden',{get:()=>hidden});
  if (privateMode) Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage disabled')}});
  else if (stored) Object.defineProperty(window,'localStorage',{value:stored});
  const plays = [], pauses = [], loads = [];
  const media = window.HTMLMediaElement.prototype;
  media.canPlayType = mime => mime==='audio/mpeg' ? 'probably' : '';
  media.play = function() {
    plays.push(this.id);
    return this.id==='piano' ? start?.() : Promise.resolve();
  };
  media.pause = function() { pauses.push(this.id) };
  media.load = function() { loads.push(this.id) };

  // jsdom marks all synthetic input untrusted. Exercise the registered handler
  // with the same trusted target and signal lifecycle as browser events.
  const listeners = new Map();
  const listen = document.addEventListener.bind(document);
  document.addEventListener = (name,fn,opts) => {
    listen(name,fn,opts);
    if (opts?.signal) {
      listeners.set(name,fn);
      opts.signal.addEventListener('abort',()=>listeners.delete(name));
    }
  };
  const button = document.querySelector('.sound');
  const cue = createSound();
  return {button,document,window,plays,pauses,loads,cue,
    gesture(type,target=document.body,details={}) {
      listeners.get(type)?.({type,isTrusted:true,target,...details});
    },
    visibility(next) {
      hidden = next;
      document.dispatchEvent(new window.Event('visibilitychange'));
    }};
}

test('Starts only the piano and requests effects individually on demand',async t=>{
  const {button,document,plays,loads,cue} = setup(t);
  assert.equal(button.getAttribute('aria-pressed'),'true');
  assert.equal(button.getAttribute('aria-label'),'Выключить звук');
  assert.deepEqual(plays,['piano']);
  await cue('ink');
  assert.deepEqual(plays,['piano','fx-ink']);
  assert.deepEqual(loads,[]);
  for (const audio of document.querySelectorAll('audio')) assert.equal(audio.preload,'none');
});

test('Blocked autoplay waits silently for genuine mouse, touch or keyboard input',async t=>{
  for (const [type,details] of [['pointerdown',{pointerType:'mouse'}],['pointerup',{pointerType:'touch'}],['keydown',{key:'Enter'}],['click',{}]]) {
    let calls = 0;
    const {button,document,plays,gesture,cue} = setup(t,{start:()=>++calls===1?blocked():Promise.resolve()});
    await tick();
    assert.equal(button.getAttribute('aria-pressed'),'true');
    assert.equal(document.querySelector('#audio-status').textContent,'');
    document.body.click();
    gesture('pointerdown',document.body,{pointerType:'touch'});
    await cue('fold');
    assert.deepEqual(plays,['piano']);
    gesture(type,document.body,details);
    gesture('click');
    await cue('fold');
    assert.deepEqual(plays,['piano','piano','fold']);
  }
});

test('First gesture on the mute control never unlocks playback and mute survives reload',async t=>{
  const page = setup(t,{start:blocked});
  await tick();
  const icon = page.button.firstElementChild;
  page.gesture('pointerdown',icon,{pointerType:'mouse'});
  page.gesture('pointerup',icon);
  page.gesture('click',icon);
  icon.click();
  page.gesture('click');
  page.visibility(true);
  page.visibility(false);
  await page.cue();
  assert.equal(page.button.getAttribute('aria-pressed'),'false');
  assert.deepEqual(page.plays,['piano']);
  const stored = page.window.localStorage;
  const muted = setup(t,{stored});
  assert.equal(muted.button.title,'Включить звук');
  muted.gesture('click');
  await muted.cue();
  assert.deepEqual(muted.plays,[]);
  muted.button.click();
  assert.deepEqual(muted.plays,['piano']);
  assert.deepEqual(setup(t,{stored}).plays,['piano']);
});

test('A stale rejection cannot resume a muted player, even without storage',async t=>{
  let reject;
  const page = setup(t,{privateMode:true,start:()=>new Promise((_,fail)=>{reject=fail})});
  page.button.click();
  reject(new DOMException('Cancelled','AbortError'));
  await tick();
  page.gesture('click');
  assert.deepEqual(page.plays,['piano']);
  page.button.click();
  assert.deepEqual(page.plays,['piano','piano']);
});

test('A background tab stays quiet, resumes only the piano, and respects mute',async t=>{
  const page = setup(t,{hidden:true});
  await page.cue();
  assert.deepEqual(page.plays,[]);
  page.visibility(false);
  await page.cue('foil');
  page.visibility(true);
  await page.cue('impact');
  assert(page.pauses.includes('piano') && page.pauses.includes('fx-foil'));
  page.visibility(false);
  page.button.click();
  page.visibility(true);
  page.visibility(false);
  assert.deepEqual(page.plays,['piano','fx-foil','piano']);
});
