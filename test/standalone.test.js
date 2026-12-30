import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

test('Single-file edition contains the complete assets and runs the order flow from disk',async t => {
  const temp = mkdtempSync(join(tmpdir(),'list-'));
  t.after(() => rmSync(temp,{recursive:true,force:true}));
  const output = join(temp,'Лист.html');
  execFileSync(process.execPath,[fileURLToPath(new URL('../tools/standalone.mjs',import.meta.url)),output]);
  const html = readFileSync(output,'utf8');
  assert(!html.match(/(?:src=|href=|url\()["']?(?:assets\/|icons.svg|\.\/)/));
  assert(html.includes('data:font/woff2;base64,'));
  const {window} = new JSDOM(html,{url:'file:///List.html',runScripts:'outside-only',pretendToBeVisual:true});
  t.after(() => window.close());
  const {document} = window;
  const get = selector => document.querySelector(selector);
  const errors = [];
  window.addEventListener('error',e => {errors.push(e.error);e.preventDefault()});
  const allIds = Array.from(document.querySelectorAll('[id]'),node => node.id);
  assert.equal(new Set(allIds).size,allIds.length);
  for (const use of document.querySelectorAll('use')) assert(get(use.getAttribute('href')),'missing SVG symbol');
  for (const img of document.querySelectorAll('img')) assert(img.getAttribute('src').startsWith('data:image/webp;base64,'));
  for (const audio of document.querySelectorAll('audio')) assert(audio.getAttribute('src').startsWith('data:audio/mpeg;base64,'));
  Object.assign(window,{
    matchMedia: () => ({matches:true,addEventListener(){}}),
    IntersectionObserver: class {observe(){}}
  });
  let copied;
  Object.defineProperty(window.navigator,'clipboard',{value:{writeText:async str => { copied = str }}});
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true };
  window.HTMLDialogElement.prototype.close = function () { this.open = false;this.dispatchEvent(new window.Event('close')) };
  for (const script of document.querySelectorAll('script')) {
    assert(!script.src);
    assert(!/^\s*(?:import |export )/m.test(script.textContent));
    window.eval('"use strict";\n' + script.textContent);
  }
  get('[data-color=midnight]').click();
  get('.hero-envelope').click();
  assert.equal(get('#note-greeting').textContent,'Привет из прошлого!');
  get('[data-build=reader]').click();
  assert(get('#builder').open);
  assert.equal(get('.model').dataset.paper,'midnight');
  assert(get('.preview-actions .save-sketch'));
  get('.next').click();
  get('[name=name]').value = 'Вера';
  get('.next').click();
  assert(!get('.send').hidden);
  assert(new URL(get('.send').href).searchParams.get('text').includes('Вера'));
  get('button#copy').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(get('.request-text').textContent,copied);
  assert.equal(get('#copy span').textContent,'Скопировано');
  assert(get('.summary-actions .save-sketch'));
  // Check offline image resolution and the client-side download path. Text
  // is recorded instead of rasterised to guard against leaking private data.
  const text = [];
  let downloaded;
  window.HTMLImageElement.prototype.decode = async function () {
    assert(this.getAttribute('src').startsWith('data:image/webp;base64,'));
  };
  window.HTMLCanvasElement.prototype.getContext = function () {
    return {
      save(){},restore(){},fillRect(){},drawImage(){},stroke(){},beginPath(){},
      rotate(){},translate(){},moveTo(){},lineTo(){},transform(){},
      createLinearGradient:()=>({addColorStop(){}}),
      fillText: str => text.push(str),
      getImageData:()=>({data:new Uint8ClampedArray([56,9,16,255])}),putImageData(){}
    };
  };
  window.HTMLCanvasElement.prototype.toBlob = function (callback,type) {
    assert.equal(this.width,1200);
    assert.equal(this.height,1500);
    assert.equal(type,'image/jpeg');
    callback(new window.Blob(['test'],{type}));
  };
  window.URL.createObjectURL = () => 'blob:local-sketch';
  window.HTMLAnchorElement.prototype.click = function () {
    downloaded = {href:this.href,name:this.download};
  };
  get('.save-sketch').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(downloaded,{href:'blob:local-sketch',name:'Лист — Полночь.jpg'});
  assert(text.includes('Полночь'));
  assert(text.some(s => s.includes('Золотая нить')));
  assert(!text.join(' ').includes('Вера'));
  assert.deepEqual(errors,[]);
});
