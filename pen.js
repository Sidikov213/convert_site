import { one, canMove, reduced } from './motion.js';

// Signature coordinates always refer to the same 360×108 sheet, even if the
// phone rotates. Each segment is a midpoint quadratic, with width determined
// by pen pressure and sample speed. The JPG and portable card use these too.
export function penMarks(lines,draw) {
  function mid(a,b){return [(a[0]+b[0])/2,(a[1]+b[1])/2]}
  for(const stroke of lines){
    if(!stroke.length)continue;
    const first=stroke[0];
    if(stroke.length===1){draw(first,first,[first[0]+.12,first[1]],first[2]);continue}
    let start=first;
    for(let i=1;i<stroke.length;i++) {
      const current=stroke[i];
      const last=i===stroke.length-1;
      const end=last?current:mid(current,stroke[i+1]);
      draw(start,current,end,(current[2]+stroke[i-1][2])*.5*(last?.73:1));
      start=end;
    }
  }
}

export function paintSignature(ctx,lines,ink='#70152b'){
  ctx.save();ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle=ink;
  penMarks(lines,(a,b,c,width)=>{
    ctx.lineWidth=width;ctx.beginPath();
    ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(b[0],b[1],c[0],c[1]);ctx.stroke();
  });
  ctx.restore();
}

export function autograph(svg,lines,progressive=true){
  svg.replaceChildren();
  const trim=x=>Number(x.toFixed(2));
  penMarks(lines,(a,b,c,w)=>{
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d','M'+trim(a[0])+' '+trim(a[1])+'Q'+trim(b[0])+' '+trim(b[1])+' '+trim(c[0])+' '+trim(c[1]));
    path.setAttribute('fill','none');
    path.setAttribute('stroke','currentColor');
    path.setAttribute('stroke-width',String(trim(w)));
    path.setAttribute('stroke-linecap','round');
    svg.append(path);
  });
  const marks=Array.from(svg.children);
  const show=on=>{for(const mark of marks)mark.style.opacity=on?'1':'0'};
  let id;
  function stop(){
    if(id)window.cancelAnimationFrame?.(id);
    id=null; show(true);
  }
  function play(){
    if(!progressive || !marks.length || !canMove() || !window.requestAnimationFrame)return stop();
    show(false);
    let at=0,base=null;
    const length=Math.min(1680,510+marks.length*2.7);
    function draw(time){
      if(base===null)base=time;
      const end=Math.min(marks.length,Math.floor(marks.length*(time-base)/length)+1);
      while(at<end)marks[at++].style.opacity='1';
      if(at<marks.length && !reduced.matches)id=window.requestAnimationFrame(draw);else stop();
    }
    id=window.requestAnimationFrame(draw);
  }
  if(progressive && canMove())show(false);
  return {play,stop};
}

export function createPen(panel,sound){
  const area=one('.ink-pad',panel),pad=one('.pen-area',panel);
  const typed=one('.typed-signature',panel),input=one('#ink-name',panel);
  const undo=one('.undo',panel),toggle=one('.pen-mode',panel);
  let mode='ink',current,active,previous,lines=[],size=0;
  let ctx,colour='#73172a';
  const round=x=>Math.round(x*100)/100;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function redraw(){
    pad.classList.toggle('marked',lines.length>0);
    undo.disabled=!lines.length;
    if(ctx){
      ctx.clearRect(0,0,360,108);
      paintSignature(ctx,lines,colour);
    }
  }
  function setMode(next,focus=true){
    if(active!=null)finish({pointerId:active});
    mode=next;
    const hand=mode==='ink';
    typed.hidden=hand;pad.hidden=!hand;
    undo.hidden=!hand;
    toggle.textContent=hand?'Ввести имя':'Расписаться';
    if(focus)(hand?area:input).focus({preventScroll:true});
  }
  toggle.addEventListener('click',()=>setMode(mode==='ink'?'name':'ink'));
  undo.addEventListener('click',()=>{
    if(active!=null)finish({pointerId:active});
    size-=lines.pop()?.length||0;
    redraw();
  });
  function add(e,bounds){
    const box=bounds;
    if(!box.width||!box.height||size>=3400)return;
    const x=round(clamp(360*(e.clientX-box.left)/box.width,1.8,358.2));
    const y=round(clamp(108*(e.clientY-box.top)/box.height,1.8,106.2));
    const dist=previous?Math.hypot(previous.x-x,previous.y-y):0;
    if(previous&&dist<.62)return;
    const velocity=dist/Math.max(4,e.timeStamp-(previous?.t || e.timeStamp));
    const power=e.pointerType==='pen'?clamp(.24+1.6*e.pressure,.45,1.65):1;
    const thick=round(clamp((2.44/(1+velocity*.69)+.56)*power,.83,4.2));
    current.push([x,y,thick]);size++;
    previous={x,y,t:e.timeStamp};
  }
  area.addEventListener('pointerdown',e=>{
    if(e.button!==0||active!=null||size>=3400||mode!=='ink')return;
    if(!ctx){
      try{ctx=area.getContext('2d')}catch{}
      if(!ctx){setMode('name');return}
      ctx.scale(area.width/360,area.height/108);
    }
    e.preventDefault();
    try{area.setPointerCapture(e.pointerId)}catch{}
    active=e.pointerId;current=[];previous=null;lines.push(current);
    add(e,area.getBoundingClientRect());redraw();tip();
    sound('ink');
  });
  area.addEventListener('pointermove',e=>{
    if(active!==e.pointerId)return;
    const samples=e.getCoalescedEvents?.(),bounds=area.getBoundingClientRect();
    if(samples?.length)for(const sample of samples)add(sample,bounds);else add(e,bounds);
    redraw();tip();
  });
  function tip(){
    if(!previous||reduced.matches)return;
    pad.style.setProperty('--tip-left',previous.x/3.6+'%');
    pad.style.setProperty('--tip-top',previous.y/1.08+'%');
    pad.classList.add('drawing');
  }
  function finish(e){
    if(active!==e.pointerId)return;
    if(e.type==='pointerup')add(e,area.getBoundingClientRect());
    pad.classList.remove('drawing');
    active=null;previous=null;
    if(!current.length)lines.pop();
    current=null;
    redraw();
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(event,finish);
  function lift(){if(active!=null)finish({pointerId:active})}
  window.addEventListener('blur',lift);
  area.closest('dialog')?.addEventListener('close',lift);
  area.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();setMode('name')}
  });
  function reset(){
    lift();lines=[];size=0;
    input.value='';redraw();setMode('ink',false);
  }
  return {
    reset,
    tint(value){if(value && colour!==value){colour=value;redraw()}},
    read:()=>mode==='ink' ? {lines:lines.map(row=>row.map(point=>[...point])),signature:''}
      : {lines:[],signature:input.value.trim()}
  };
}
