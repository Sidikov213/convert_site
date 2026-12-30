import { one, all, paintModel, motion, entrance, finishIntro, animate, dismiss } from './motion.js';
import { papers } from './letters.js';
import { createReader } from './reader.js';
import { createBuilder } from './builder.js';
import { workshop } from './bench.js';
import { collection } from './collection.js';
import { createSound } from './sound.js';
import { changeWorld, makeAtmosphere, touchLetter } from './stage.js';
import { createPost } from './post.js';

const heroEnvelope = one('.hero-envelope');
const hero=one('.hero');
const air=makeAtmosphere(hero);
const playPaper=createSound();
let selected = 'garnet';
const scenes = collection(key => selectPaper(key,false));
function selectPaper(paper, sync = true,direction=1) {
  const design = papers[paper];
  selected = paper;
  changeWorld(hero,paper,air,direction);
  paintModel(heroEnvelope, {paper, ...design}, !one('.hero').classList.contains('asleep'));
  if (sync) scenes.select(paper);
  heroEnvelope.setAttribute('aria-label','Открыть письмо в конверте «' + design.name + '»');
  one('.palette-name').textContent = design.name;
  all('.swatches button').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.color === paper)));
}
all('.swatches button').forEach(button => button.addEventListener('click',()=>{
  const keys=Object.keys(papers);
  if(button.dataset.color!==selected)playPaper('wings');
  selectPaper(button.dataset.color,true,keys.indexOf(selected)<keys.indexOf(button.dataset.color)?1:-1);
}));
one('#replay').addEventListener('click',() => {
  selectPaper('garnet');
  window.scrollTo({top:0, behavior:'instant'});
  requestAnimationFrame(() => entrance(true));
});
one('.skip-intro').addEventListener('click',finishIntro);
entrance();

const openBuilder = createBuilder();
const reader = createReader(playPaper);
const writePost = createPost(reader,playPaper,openBuilder);
const menu = one('#menu');
const menuButton = one('.menu-button');
menuButton.addEventListener('click',() => {
  menu.showModal();
  menuButton.setAttribute('aria-expanded','true');
  animate(menu,[{clipPath:'inset(0 0 100%)'},{clipPath:'inset(0 0 0)'}],{duration:500});
  all('nav a',menu).forEach((a,i) => animate(a,[
    {opacity:0,translate:'0 20px'},
    {opacity:1,translate:'0 0'}
  ],{delay:120 + i*65,fill:'backwards'}));
});
menu.addEventListener('close',() => menuButton.setAttribute('aria-expanded','false'));
all('a',menu).forEach(a => a.addEventListener('click', () => menu.close()));
all('[data-close]').forEach(button => button.addEventListener('click', () => dismiss(button.closest('dialog'))));
all('dialog').forEach(dialog => dialog.addEventListener('cancel',e => {
  e.preventDefault();
  dismiss(dialog);
}));

// This fragment is a fixed, fictional example. No address ever contains a
// visitor's note or signature.
function starRoute(){
  if(window.location.hash!=='#star')return;
  selectPaper('midnight',true,-1);
  if(window.scrollY)window.scrollTo({top:0,behavior:'instant'});
}
window.addEventListener('hashchange',starRoute);
starRoute();
touchLetter(heroEnvelope,reader,air,()=>selected,selectPaper,playPaper);
all('[data-write]').forEach(button=>button.addEventListener('click',()=>{
  const stock=button.dataset.write==='reader'?reader.current():selected;
  button.closest('dialog')?.close();
  writePost(stock);
}));
one('.invitation').addEventListener('click',() => reader.read(selected,heroEnvelope));
one('.view-letter').addEventListener('click',() => reader.read(scenes.current()));
all('[data-build]').forEach(button => {
  button.addEventListener('click',() => {
    const source = button.dataset.build;
    const paper = source === 'reader' ? reader.current() : source === 'collection' ? scenes.current() : selected;
    button.closest('dialog')?.close();
    openBuilder(paper);
  });
});

workshop(openBuilder, playPaper);
motion();
