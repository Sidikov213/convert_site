import { one, all, reduced, animate, canMove, finishIntro } from './motion.js';
import { makeFlight } from './air.js';

// Pause the compositor while the stage is covered or below the fold. All
// time calculations use seconds so slower devices see the same choreography.
export function makeAtmosphere(host, follow) {
  const canvas=one('.air',host);
  const none={burst(){}, track(){}, flutter(){}, wake(){}, stop(){}};
  if(!canvas || !window.CanvasRenderingContext2D || !window.requestAnimationFrame) return none;
  const ctx=canvas.getContext('2d');
  if(!ctx)return none;
  const scene=makeFlight(ctx);
  const hero=host.id==='top';
  const world = hero ? one('.still-life',host) : null;
  let w=0,h=0,ratio=1,id=0,visible=true,active=hero;
  let last=0,start=0,elapsed=0,moveAt=-10,mouseX=0,mouseY=0;
  let x,y,span;
  let burst=[],trail=[];
  let lastPoint;
  function size() {
    w=host.clientWidth;
    h=host.clientHeight;
    if(!w||!h) return;
    ratio=Math.max(.65,Math.min(window.devicePixelRatio || 1,2,Math.sqrt(2450000/(w*h))));
    const W=Math.round(w*ratio),H=Math.round(h*ratio);
    if(canvas.width!==W||canvas.height!==H){ canvas.width=W;canvas.height=H }
    if(world) {
      const area=world.getBoundingClientRect();
      const bounds=host.getBoundingClientRect();
      x=area.left+area.width/2-bounds.left;
      y=area.top+area.height/2-bounds.top;
      span=area.width;
    } else {
      x=w*.5;y=h*.5;span=Math.min(w*.8,h*.59);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
  }
  function allowed(){
    return !document.hidden && !reduced.matches && visible && active && (hero ? !document.querySelector('dialog[open]') : host.open && (host.id!=='post' || !one('#reader').open));
  }
  let driftX=0,driftY=0;
  function draw(stamp) {
    id=0;
    if(!allowed())return;
    if(!w||!h) size();
    if(!w||!h)return;
    const frantic=burst.length||trail.length||elapsed-moveAt<1.6;
    if(stamp-last < (frantic?13:29)) { schedule();return }
    if(!start)start=stamp;
    elapsed=(stamp-start)/1000;
    last=stamp;
    burst=burst.filter(item=>elapsed-item.t<(item.kind==='wish'?3.09:2.77));
    trail=trail.filter(item=>elapsed-item.t<.89);
    for(const item of burst)if(item.anchor){
      const r=item.anchor.getBoundingClientRect();
      item.x=r.left+r.width*.5;item.y=r.top+r.height*.5;item.span=r.width;
    }
    driftX+=(mouseX-driftX)*.16; driftY+=(mouseY-driftY)*.16;
    const sx=8*driftX,sy=8*driftY+(hero?window.scrollY*.16:0);
    const perch=hero&&!document.documentElement.classList.contains('cinematic')&&!host.classList.contains('changing');
    scene.play({width:w,height:h,time:elapsed,x:x+sx,y:y+sy,span,windX:driftX,windY:driftY,perch,trail,burst,night:host.dataset.world==='midnight',landing:elapsed/1.49,move:(elapsed-moveAt)/1.61});
    schedule();
  }
  function schedule(){ if(!id && allowed()) id=window.requestAnimationFrame(draw) }
  function stop(){
    if(id)window.cancelAnimationFrame(id);
    id=0; start=0; last=0;elapsed=0; moveAt=-10;burst=[];trail=[];lastPoint=null;
    ctx.clearRect(0,0,w,h);
    active=hero;
  }
  function wake(){
    if(!hero)active=true;
    size();schedule();
  }
  function add(kind,atX=x,atY=y,scale=span,anchor){
    if(reduced.matches)return;
    if(!hero && !active)wake();
    burst.push({kind,t:elapsed,x:atX,y:atY,span:scale,anchor});
    if(burst.length>2)burst.shift();
    schedule();
  }
  function flutter(){
    if(elapsed-moveAt>1.63)moveAt=elapsed;
    schedule();
  }
  function track(px,py) {
    if(reduced.matches||!w||!h||!active)return;
    mouseX=px/w*2-1;
    mouseY=py/h*2-1;
    if(lastPoint&&Math.hypot(lastPoint[0]-px,lastPoint[1]-py)<9)return;
    lastPoint=[px,py];
    trail.push({x:px,y:py,t:elapsed,r:2.45+3.89*Math.abs(Math.sin(px*23.4+py*.21))});
    if(trail.length>31)trail.shift();
    if(hero&&Math.hypot(px-(x+span*.471),py-(y-span*.35))<span*.19)flutter();
  }
  if(hero){
    if(typeof IntersectionObserver==='function'){
      const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)wake()});
      observer.observe(host);
    }
    all('dialog').forEach(dialog=>dialog.addEventListener('close',schedule));
    host.addEventListener('letter-returned',schedule);
    host.addEventListener('pointermove',e=>{
      if(!visible||!active||e.pointerType==='touch'||reduced.matches)return;
      track(e.clientX,e.clientY+window.scrollY);
    },{passive:true});
    host.addEventListener('pointerleave',()=>{mouseX=mouseY=0});
    host.addEventListener('pointerdown',e=>{
      if(e.target.closest('button,a,.invitation'))return;
      flutter();
      add('change',e.clientX,e.clientY+window.scrollY,span*.38);
    });
    wake();
  } else {
    host.addEventListener('close',()=>{ if(!host.open)stop() });
    if(host.id==='post')one('#reader').addEventListener('close',schedule);
  }
  if('ResizeObserver' in window)new window.ResizeObserver(()=>{ if(active)wake() }).observe(host);
  window.addEventListener('resize',()=>{if(active)wake()});
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',()=>{
    stop();
    if(!reduced.matches && (hero||host.open))wake();
  });
  return {burst:add,track,flutter,wake,stop};
}

export function changeWorld(section,key,air,direction=1) {
  const layers=all('.world',section);
  const image=layers.find(el=>el.dataset.world===key);
  if(!image||section.dataset.world===key)return;
  const old=one('.world.is-here',section);
  for(const layer of layers) {
    layer.getAnimations?.().forEach(a=>a.cancel());
    layer.classList.remove('is-here');
    layer.style.zIndex='';
  }
  image.classList.add('is-here'); image.style.zIndex='2';
  section.dataset.world=key;
  document.querySelector('meta[name=theme-color]').content={garnet:'#240308',pearl:'#311609',sage:'#081509',midnight:'#03091a'}[key];
  if(!canMove() || !old)return;
  const origin=direction>0?'62% 56%':'38% 56%';
  animate(old,[{opacity:1,transform:'scale(1)'},{opacity:.66,transform:'scale(1.09)'}],{duration:940});
  const clip=animate(image,[
    {clipPath:'circle(0% at '+origin+')',transform:'scale(1.13)',opacity:0},
    {clipPath:'circle(46% at '+origin+')',opacity:1,offset:.49},
    {clipPath:'circle(104% at '+origin+')',transform:'scale(1)',opacity:1}
  ],{duration:930,easing:'cubic-bezier(.27,.34,.19,1)'});
  section.classList.add('changing');
  const end=()=>{if(image.classList.contains('is-here'))section.classList.remove('changing')};
  clip.finished.then(end,end);
  air.burst('change');
  air.flutter();
}

// Drag along the seam to travel between papers, or upwards to lift the lid.
// The gesture does not compete with page scrolling outside the paper itself.
export function touchLetter(letter,reader,air,current,select,sound){
  const area=one('.hero');
  const keys=all('.swatches button').map(b=>b.dataset.color);
  let hold=null,swallow=false,swipe,expire;
  function step(dir){
    const i=keys.indexOf(current());
    const next=keys[(i+dir+keys.length)%keys.length];
    select(next,true,dir);
    sound('wings');
  }
  for(const button of all('.turn-paper',area)){
    button.addEventListener('click',()=>{
      if(hold)return;
      finishIntro();
      const direction=button.classList.contains('paper-next')?1:-1;
      step(direction);
      swipe?.cancel();
      swipe=animate(letter,[
        {translate:'0 0',rotate:'0deg'},
        {translate:(-direction*13)+'% 2%',rotate:(-direction*7)+'deg',offset:.24},
        {translate:(direction*1.6)+'% -4%',rotate:(direction*4)+'deg',offset:.68},
        {translate:'0 0',rotate:'0deg'}
      ],{duration:790,easing:'cubic-bezier(.22,.31,.16,1)'});
    });
  }
  function inhibit(){
    swallow=true; clearTimeout(expire);
    expire=setTimeout(()=>swallow=false,420);
  }
  letter.addEventListener('click',e=>{
    if(swallow && e.detail){ e.preventDefault();e.stopImmediatePropagation();swallow=false;return }
    reader.read(current(),letter);
  });
  letter.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault(); step(e.key==='ArrowRight'?1:-1);
    }
  });
  letter.addEventListener('pointerdown',e=>{
    if(hold || !e.isPrimary || e.button!==0)return;
    swipe?.cancel();
    finishIntro();
    swallow=false;
    // On phones, a vertical drag on the paper scrolls the page. Only the seal
    // captures that gesture. A tap or a sideways swipe can start anywhere.
    const panPage=e.pointerType==='touch' && !e.target.closest('.seal') &&
      getComputedStyle(letter).getPropertyValue('touch-action').includes('pan-y');
    hold={id:e.pointerId,x:e.clientX,y:e.clientY,start:e.timeStamp,width:Math.max(letter.offsetWidth,160),axis:'',progress:0,panPage};
    try{letter.setPointerCapture(e.pointerId)}catch{}
  });
  function move(e){
    if(!hold || hold.id!==e.pointerId)return;
    const dx=e.clientX-hold.x,dy=e.clientY-hold.y;
    if(!hold.axis){
      if(Math.hypot(dx,dy)<7)return;
      hold.axis=Math.abs(dx)>Math.abs(dy)*1.12?'x':hold.panPage?'scroll':dy<0?'pull':'down';
      if(hold.axis==='pull')hold.scrub=reader.startPull(current(),letter);
    }
    if(hold.axis==='x'){
      const fraction=Math.max(-.8,Math.min(.8,dx/hold.width));
      area.dataset.tug=fraction<0?'next':'previous';
      if(!reduced.matches){
        letter.style.translate=fraction*59+'% '+Math.abs(fraction)*-6+'%';
        letter.style.rotate=fraction*23+'deg';
      }
      air.track(e.clientX,e.clientY+window.scrollY);
    }else if(hold.axis==='pull'){
      const reach=Math.min(244,hold.width*.47);
      hold.progress=Math.min(1,Math.max(0,-dy/reach));
      hold.scrub?.seek(hold.progress,e.clientX,e.clientY);
    }else if(hold.axis==='down'&&dy>0 && window.scrollY>0 && e.pointerType==='touch'){
      window.scrollBy({top:-Math.max(0,e.movementY||0),behavior:'instant'});
    }
  }
  function drop(e){
    if(!hold || e.pointerId!==hold.id)return;
    if(e.type==='pointerup')move(e);
    const {x,y,id,start,width,axis,progress,scrub}=hold;
    hold=null;
    delete area.dataset.tug;
    if(letter.hasPointerCapture?.(id))letter.releasePointerCapture(id);
    const ok=e.type==='pointerup', dx=e.clientX-x;
    if(!axis)return;
    inhibit();
    const fast=e.timeStamp-start<300;
    if(axis==='x'){
      const forward=ok&&Math.abs(dx)>(fast?21:Math.min(62,width*.146));
      const from={translate:letter.style.translate||'0% 0%',rotate:letter.style.rotate||'0deg'};
      letter.style.removeProperty('translate');letter.style.removeProperty('rotate');
      if(forward)step(dx<0?1:-1);
      swipe=animate(letter,[
        from,...(forward?[{translate:(dx<0?3:-3)+'% -4%',rotate:(dx<0?6:-6)+'deg',offset:.65}]:[]),
        {translate:'0% 0%',rotate:'0deg'}
      ],{duration:forward?570:340});
    }else if(axis==='pull'){
      const accept=ok&&(progress>=.4 || fast && y-e.clientY>20);
      if(scrub)scrub.end(accept);
      else if(accept)reader.read(current(),letter);
    }
  }
  letter.addEventListener('pointermove',move);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])letter.addEventListener(type,drop);
  function abort(){
    if(hold)drop({pointerId:hold.id,type:'pointercancel',clientX:hold.x,clientY:hold.y,timeStamp:Infinity});
  }
  window.addEventListener('blur',abort);
  window.addEventListener('resize',abort);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)abort()});
  area.addEventListener('keydown',e=>{ if(e.key==='Escape')abort() });
}
