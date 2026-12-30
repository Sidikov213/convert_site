import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { goldLeaf } from '../docs/foil.js';

const {window}=new JSDOM(readFileSync(new URL('../docs/index.html',import.meta.url),'utf8'),{pretendToBeVisual:true});
const {document}=window;
const area=document.querySelector('.gold-note'),hit=area.querySelector('button');
const text=area.querySelector('.afterword'),mask=area.querySelector('canvas');
const frames=[],actions=[];
let erasing=false,strokes=0;
const ctx={
  save(){},restore(){},clip(){},clearRect(){},scale(){},translate(){},beginPath(){},
  lineTo(){},closePath(){},fill(){},strokeRect(){},fillRect(){},moveTo(){},arc(){},
  createLinearGradient:()=>({addColorStop(){}}),
  set globalCompositeOperation(value){erasing=value==='destination-out'},
  stroke(){if(erasing)strokes++}
};
window.requestAnimationFrame=fn=>frames.push(fn);
window.CanvasRenderingContext2D=class{};
mask.getContext=()=>ctx;
hit.setPointerCapture=id=>{hit.grab=id};
hit.getBoundingClientRect=()=>({top:100,left:15,width:310,height:75});
Object.assign(globalThis,{window,document});
const media={matches:false};
const foil=goldLeaf().attach(area,media,(...event)=>actions.push(event));
const advance=(delta=1000)=>frames.splice(0).forEach(cb=>cb(performance.now()+delta));
const fire=(name,x,y=136,id=5)=>hit.dispatchEvent(new window.PointerEvent(name,{clientX:x,clientY:y,pointerId:id,button:0,pointerType:'touch',isPrimary:true,bubbles:true}));
after(()=>window.close());

test('Touch scrapes distinct regions, a short stroke stays partial, and a long swipe reveals the sentence exactly once',()=>{
  foil.load('Привет!');
  assert(area.classList.contains('printed'));
  assert.equal(text.getAttribute('aria-hidden'),'true');
  fire('pointerdown',31);fire('pointermove',44);
  assert(strokes>=1);
  fire('pointermove',305,136,9);
  assert(!hit.hidden);assert.equal(hit.grab,5);
  fire('pointerup',63);
  hit.dispatchEvent(new window.MouseEvent('click',{detail:1}));
  advance();assert(!hit.hidden);
  fire('pointerdown',60);
  fire('pointermove',316);
  fire('pointerup',318);
  assert(!hit.hidden);advance();
  assert(hit.hidden);
  assert.equal(actions.filter(([x])=>x==='reveal').length,1);
  assert.equal(text.textContent,'Привет!');
  assert(!text.hasAttribute('aria-hidden'));
});

test('Cancelling, switching letters or closing mid-reveal never uncovers the next line',()=>{
  foil.load('А');
  fire('pointerdown',20);fire('pointermove',43);fire('pointercancel',43);fire('pointerup',309);
  advance();assert(!hit.hidden);
  hit.click();advance(163);
  assert(Number(mask.style.opacity)<1);
  foil.clear();assert(area.hidden);
  assert(!text.textContent);
  foil.load('Б');advance();
  assert.equal(mask.style.opacity,'');
  assert(!hit.hidden);assert.equal(text.textContent,'Б');assert(!area.classList.contains('lifted'));
  hit.focus();hit.click();advance();
  assert.equal(document.activeElement,text);
  assert(hit.hidden);
  foil.load('В');media.matches=true;
  hit.click();assert(hit.hidden);
  assert.equal(frames.length,0);
});
