import { one, all, animate, canMove, reduced } from './motion.js';
import { papers, waxes } from './letters.js';

// This timeline has no queued transitions. Dragging, playback and rewind all
// sample the same angles, so any movement can be interrupted or reversed.
export function workshop(order, sound) {
  const section = one('#atelier');
  if(!section)return;
  const get = selector => one(selector, section);
  const piece = get('.bench-piece'), stage = get('.bench-view');
  const rail = get('.fold-timeline'), control = get('.run-fold');
  const gauge = get('.fold-rail');
  const leftWing = get('.wing-left'), rightWing = get('.wing-right'), lowerWing = get('.wing-bottom');
  const labels = all('[data-mark]', section);
  const sheet = get('.calling-card'), stock = get('.finished');
  const panels = all('.plane', piece), flap = get('.wing-top');
  const wax = get('.seal'), liquid = get('.bench-pour'), handle = get('.bench-brass');
  const cord = get('.cords'), flower = get('.stem'), sparks = get('.bench-sparks');
  const sheetOptions = all('[data-sheet]',section);
  const waxOptions = all('[data-imprint]',section);
  const paperName = get('.stocks .material-name'), waxName = get('.waxes .material-name');
  const description = get('.bench-description');
  const clamp = n => Math.max(0, Math.min(n,1));
  let value = 100, frame = 0, running = false, auto = true, movement = null;
  let previousStep, previousMode, gesture = null, suppress = false;
  let {paper, wax:tone} = piece.dataset;
  const design = () => ({paper, wax:tone, cord:true, flower:papers[paper].flower});

  const glints = Array.from({length:24}, (_,i) => {
    const fleck = document.createElement('i');
    const angle = 2.4*i;
    const length = 11 + 16*(i*7%13)/13;
    sparks.append(fleck);
    return {fleck, dx:Math.cos(angle)*length, dy:Math.sin(angle)*length, size:.45+i%5*.25};
  });

  function playbackButton() {
    const mode = running?'pause':value>=100?'replay':'play';
    if (previousMode===mode) return;
    previousMode = mode;
    const label = !canMove() ? (mode==='replay'?'Развернуть лист':'Собрать конверт')
      : {pause:'Приостановить сборку', replay:'Повторить сборку', play:'Продолжить сборку'}[mode];
    if(mode==='replay') delete control.dataset.mode;
    else control.dataset.mode = mode;
    control.title = label;
    for(const button of [control,stage]) button.setAttribute('aria-label',label);
  }

  function draw(position, audible=false) {
    const before = value;
    value = Math.max(0,Math.min(position,100));
    const at = (a,b) => clamp((value-a)/(b-a));
    function sweep(a,b) {
      const t=at(a,b);
      return t*t*(3-2*t);
    }
    const show = (node,on) => { node.style.visibility=on?'visible':'hidden' };
    const fade = (node,alpha) => { node.style.opacity=String(alpha) };
    const left=sweep(6,27), right=sweep(15,35), low=sweep(29,48), high=sweep(51,68);
    const tuck=sweep(49,60), cover=sweep(67.5,70);
    const pour=sweep(72,79), press=sweep(78,85), rise=sweep(87,97);
    const compress=at(84,86)*(1-sweep(86,92));
    const zoom=.50+.044*right+.139*low+.317*high;
    const tilt= -4.5-2*right+3.75*low-3.25*high;
    const lifted=(Math.sin(low*Math.PI)*.035+Math.sin(high*Math.PI)*.03);
    piece.style.transform='translateY('+((low-high)*24+3*(1-low)-2*lifted+3*(pour-rise))+'%) rotate('+tilt+'deg) scale('+(zoom+lifted-.028*compress)+')';
    // Keep changing CSS variables local to each hinge and the progress rail.
    leftWing.style.setProperty('--left',(1-left)*180+'deg');
    rightWing.style.setProperty('--right',(right-1)*180+'deg');
    lowerWing.style.setProperty('--low',(low-1)*180+'deg');
    flap.style.setProperty('--high',(1-high)*180+'deg');
    flap.style.setProperty('--under',1-high);
    // Fold around the four actual hinges. Switch to the matching complete
    // stock at contact so its real edge fibres and seam shadows are visible.
    panels.forEach(node=>show(node,cover<1));
    flap.style.zIndex=high>.48?'2':'0';
    sheet.style.transform='translateY('+(-16*(1-tuck))+'%) rotate('+(2*(1-tuck))+'deg)';
    show(sheet,tuck<1 && value>=7);
    fade(sheet,sweep(7,18));
    fade(stock,cover);
    const ribbon=sweep(66,75);
    cord.style.clipPath='inset(0 '+((1-ribbon)*50)+'%)';
    const sprig = sweep(65,75);
    fade(flower,design().flower ? sprig : 0);
    flower.style.translate=((1-sprig)*20)+'% '+((sprig-1)*43)+'%';
    const heat = sweep(84.8,87.5);
    fade(liquid,pour*(1-heat));
    liquid.style.scale=String(.5+pour*.43+press*.2);
    liquid.style.transformOrigin='0 0';
    const waxScale=.76+.24*heat+.075*compress;
    fade(wax,heat);
    wax.style.transform='translate(-50%,-50%) scale('+waxScale+')';
    const enter = sweep(68,79);
    fade(handle,enter*(1-rise));
    handle.style.transform='translate('+((1-enter)*78+rise*95)+'%,'+(-6*(1-enter)-11*(1-press)-8*rise)+'%) rotate('+(6+32*(1-enter)+41*rise)+'deg) scale('+(1.04-.04*press+rise*.09)+')';
    const factor=at(85,99);
    fade(sparks,sweep(85,87)*(1-sweep(92,99)));
    if (factor>0 && factor<1) {
      const distance=.26+.74*(1-(1-factor)**2);
      for(const {fleck,dx,dy,size} of glints) {
        fleck.style.transform='translate('+(dx*distance)+'cqw,'+(dy*distance+factor*factor*4)+'cqw) scale('+(size*(1-factor*.55))+') rotate('+(factor*180)+'deg)';
      }
    }
    if(audible){
      const cross = p => before<p && value>=p;
      if(cross(85))sound('impact');
      else if(cross(17)||cross(54))sound('fold');
      else if(cross(74))sound('foil');
    }
    const rounded = String(Math.round(value));
    if(rail.value!==rounded)rail.value=rounded;
    gauge.style.setProperty('--at',value+'%');
    const step = value<27?0:value<70?1:2;
    if(previousStep!==step) {
      previousStep=step;
      labels.forEach((b,i)=>{
        if(i===step)b.setAttribute('aria-current','step');
        else b.removeAttribute('aria-current');
      });
    }
    rail.setAttribute('aria-valuetext',labels[step].textContent+', '+Math.round(value)+'%');
    playbackButton();
  }

  function pause() {
    if(frame) window.cancelAnimationFrame?.(frame);
    frame=0; movement=null; running=false;
    playbackButton();
  }
  function play(to, duration, quiet=false) {
    pause();
    if(!canMove() || !window.requestAnimationFrame || Math.abs(value-to)<.01){
      draw(to);
      return;
    }
    running=true;
    playbackButton();
    const from = value;
    const current={to,quiet};
    movement=current;
    let start;
    const tick = time => {
      if(current!==movement) return;
      start ??= time;
      const t=clamp((time-start)/duration);
      draw(from+(to-from)*t,!quiet);
      if(t<1) frame=window.requestAnimationFrame(tick);
      else {
        pause();
        if(to===100)shine();
      }
    };
    frame=window.requestAnimationFrame(tick);
  }
  function shine() {
    animate(get('.shine'),[{backgroundPosition:'110% 0'},{backgroundPosition:'-12% 0'}],{duration:790});
  }
  function toggle() {
    auto=false;
    if(running) return pause();
    if(!canMove()){
      draw(value>=100?0:100);
      return;
    }
    if(value>=100) draw(0);
    play(100,Math.max(520,(100-value)*46));
  }
  function choose() {
    auto=false;
    paperName.textContent=papers[paper].name;
    waxName.textContent=waxes[tone];
    piece.dataset.paper=paper;
    piece.dataset.wax=tone;
    for(const b of sheetOptions)b.setAttribute('aria-pressed',String(b.dataset.sheet===paper));
    for(const b of waxOptions)b.setAttribute('aria-pressed',String(b.dataset.imprint===tone));
    const {flower} = design();
    description.textContent='Бумага «'+papers[paper].name+'», сургуч «'+waxes[tone]+'», золотая нить'+(flower?', сухоцвет':'')+'.';
    draw(value);
  }
  sheetOptions.forEach(b=>b.addEventListener('click',()=>{
    if(paper===b.dataset.sheet)return;
    const resume=movement;
    pause();
    paper=b.dataset.sheet;
    choose();
    sound('fold');
    animate(piece,[{translate:'0 0',rotate:'0deg'},{translate:'-2% -5%',rotate:'-3deg',offset:.35},{translate:'0 0',rotate:'0deg'}],{duration:570});
    if(resume)play(resume.to,Math.max(420,Math.abs(resume.to-value)*29),resume.quiet);
  }));
  waxOptions.forEach(b=>b.addEventListener('click',()=>{
    pause();
    tone=b.dataset.imprint;
    choose();
    if(!canMove()) {draw(100);sound('impact');return}
    if(value>70)draw(70);
    play(100,Math.max(1220,(100-value)*32));
  }));
  control.addEventListener('click',toggle);
  labels.forEach(b=>b.addEventListener('click',()=>{
    auto=false;
    const target=Number(b.dataset.mark);
    play(target,Math.max(450,Math.abs(value-target)*28));
  }));
  function grab() {auto=false;pause()}
  rail.addEventListener('pointerdown',grab);
  rail.addEventListener('input',()=>{
    grab();
    draw(Number(rail.value),true);
  });
  // Horizontal dragging is reversible. Vertical gestures scroll the page.
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || gesture || held)return;
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,start:value,drag:false};
    suppress=false;
    try{stage.setPointerCapture(e.pointerId)}catch{}
  });
  function drag(e){
    if(gesture?.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(!gesture.drag){
      if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy))return;
      gesture.start=value;
      grab();gesture.drag=true;
    }
    const distance=Math.max(150,stage.clientWidth*.68);
    draw(gesture.start+100*dx/distance,true);
  }
  function release(e) {
    if(gesture?.id!==e.pointerId)return;
    if(e.type==='pointerup')drag(e);
    suppress=gesture.drag;
    gesture=null;
  }
  stage.addEventListener('lostpointercapture',release);
  stage.addEventListener('click',e=>{
    if(suppress&&e.detail){suppress=false;return}
    toggle();
  });
  // Use pointer capture so a swatch works exactly the same way over the
  // photo, over the surrounding paper and when carried with a fingertip.
  const layout=get('.bench-layout');
  let held=null, blocked=null;
  function overView(e){
    const r=stage.getBoundingClientRect();
    return e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom;
  }
  function carry(e){
    if(held?.id!==e.pointerId)return;
    const {x,y,button}=held;
    if(!held.ghost){
      if(Math.hypot(e.clientX-x,e.clientY-y)<7)return;
      const r=button.getBoundingClientRect();
      const ghost=document.createElement('span');
      ghost.className='bench-carry';
      ghost.setAttribute('aria-hidden','true');
      if(button.dataset.sheet){
        ghost.dataset.sheet=button.dataset.sheet;
        ghost.style.setProperty('--pigment',getComputedStyle(button).getPropertyValue('--pigment'));
      }else{
        ghost.dataset.imprint=button.dataset.imprint;
        ghost.append(one('img',button).cloneNode());
      }
      ghost.style.width=r.width+'px';
      ghost.style.height=r.height+'px';
      held.ghost=ghost;
      section.append(ghost);
      button.classList.add('held');
      layout.classList.add('dragging');
    }
    const over=overView(e);
    const ghost=held.ghost;
    ghost.style.left=e.clientX+'px';
    ghost.style.top=e.clientY+'px';
    ghost.style.transform='translate(-50%,-55%) rotate('+((e.clientX-x)*.04)+'deg) scale('+(over?1.42:1.15)+')';
    stage.classList.toggle('over',over);
  }
  function letGo(e){
    if(!held || (e.pointerId!==undefined && held.id!==e.pointerId))return;
    const {button,ghost}=held;
    held=null;
    if(!ghost)return;
    stage.classList.remove('over');
    layout.classList.remove('dragging');
    button.classList.remove('held');
    ghost.remove();
    blocked=button;
    if(e.type==='pointerup' && overView(e))button.click();
  }
  for(const button of [...sheetOptions,...waxOptions]){
    button.addEventListener('pointerdown',e=>{
      if(!e.isPrimary || e.button!==0 || held || gesture)return;
      auto=false;
      blocked=null;
      held={id:e.pointerId,x:e.clientX,y:e.clientY,button};
      try{button.setPointerCapture(e.pointerId)}catch{}
    });
    button.addEventListener('lostpointercapture',letGo);
    button.addEventListener('click',e=>{
      if(e.detail && button===blocked){ e.stopImmediatePropagation();blocked=null }
    },true);
  }
  // Still clean up a release outside the control if pointer capture was denied.
  window.addEventListener('pointermove',e=>{
    if(held)carry(e);
    else if(gesture)drag(e);
  });
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{
    if(held)letGo(e);
    if(gesture)release(e);
  });
  function resetPointer(e){
    gesture=null;
    letGo(e);
  }
  window.addEventListener('blur',resetPointer);
  window.addEventListener('resize',resetPointer);
  window.addEventListener('keydown',e=>{ if(e.key==='Escape')resetPointer(e) });
  get('.bench-order').addEventListener('click',()=>{
    grab();
    order(paper,design());
  });
  reduced.addEventListener('change',()=>{
    if(reduced.matches && running){ pause();draw(100) }
    previousMode=null;playbackButton();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      resetPointer({});
      if(running)pause();
    }
  });
  draw(100);
  const observer = new IntersectionObserver(([entry])=>{
    section.classList.toggle('in-view',entry.isIntersecting);
    if(!entry.isIntersecting) {
      if(running){pause();draw(100)}
    }else if(entry.intersectionRatio>=.55 && auto && !document.hidden){
      auto=false;
      if(canMove()){
        draw(0);
        play(100,4620,true);
      }
    }
  },{threshold:[0,.55]});
  observer.observe(stage);
}
