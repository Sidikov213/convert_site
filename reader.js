import { one, all, paintModel, canMove, animate, ease, glide, reduced, dismiss, phoneMotion } from './motion.js';
import { papers } from './letters.js';
import { shootingStar } from './star.js';
import { makeAtmosphere } from './stage.js';
import { autograph } from './pen.js';
import { goldLeaf, foilStyle } from './foil.js';

// The pointer starts outside the dialog. During a drag its paper is a
// non-modal, non-hit-testable layer. Only a committed gesture enters the
// native modal stack. The original button keeps pointer capture throughout.
export function createReader(sound) {
  const dialog=one('#reader'), delivery=one('.delivery',dialog);
  const air=makeAtmosphere(dialog);
  const note=one('.note',dialog),reading=one('.reading',dialog),close=one('.close',dialog);
  const strokes=one('.autograph',note);
  const goldCSS=document.createElement('style');
  goldCSS.textContent=foilStyle;
  document.head.append(goldCSS);
  const hiddenLine=goldLeaf().attach(one('.gold-note',note),reduced,(kind,x,y,span)=>{
    if(kind==='touch')sound('foil');
    else if(kind==='scratch')air.track(x,y);
    else if(dialog.open){
      sound('wings');
      air.burst('wish',x,y,span,one('.gold-note',note));
    }
  });
  let mode='closed', active, origin, run=[], cue, generation=0, drawing=null;
  const bound=(x,a,b)=>Math.max(a,Math.min(x,b));
  const setTime=value=>{ for(const animation of run)animation.currentTime=value };
  function stop(){
    ++generation;
    clearTimeout(cue);
    run.forEach(a=>a.cancel());
    run=[];
    all('.flake',delivery).forEach(f=>f.remove());
    dialog.classList.remove('intro-note','is-held');
    dialog.removeAttribute('aria-hidden');
    delivery.hidden=true;
    if(origin){origin.style.removeProperty('visibility');origin.style.removeProperty('opacity')}
    origin=null;
  }
  function showText(){
    if(mode!=='animating')return;
    mode='open';
    stop();
    dialog.scrollTop=0;
    drawing?.play();
  }
  function cancelPull(){
    if(mode!=='held' && mode!=='retracting')return;
    mode='closed';
    dialog.removeAttribute('open');
    stop();
    air.stop();
    one('.hero').dispatchEvent(new window.Event('letter-returned'));
  }
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    mode='closed';
    stop();
    drawing?.stop();drawing=null;
    hiddenLine.clear();
    air.stop();
    one('.hero').dispatchEvent(new window.Event('letter-returned'));
  });
  dialog.addEventListener('click',e=>{
    if(mode==='animating' && !close.contains(e.target))return showText();
    if(mode==='open' && e.target===dialog)dismiss(dialog);
  });
  dialog.addEventListener('keydown',e=>{
    if(mode==='animating' && ['Tab',' '].includes(e.key))showText();
  });
  const settle=()=>{ cancelPull();showText() };
  window.addEventListener('resize',settle);
  reduced.addEventListener('change',()=>{if(reduced.matches)settle()});
  one('.back-to-post',dialog).addEventListener('click',()=>dismiss(dialog));
  function move(el,frames,duration,delay=0,easing=ease){
    const target=typeof el==='string'?one(el,dialog):el;
    const a=animate(target,frames,{duration,delay,easing,fill:'both'});
    run.push(a);
    return a;
  }
  function load(paper,from,personal,held){
    if(mode==='retracting')cancelPull();
    if(dialog.open)return false;
    if(mode!=='closed')stop();
    active=paper;
    const featured=paper==='midnight' && window.location.hash==='#star';
    const design=personal || (featured?shootingStar:papers[paper]);
    hiddenLine.load(design.secret);
    const blocks=one('.note-body',dialog);
    blocks.replaceChildren(...design.body.map(line=>{
      const p=document.createElement('p');
      p.textContent=line;
      return p;
    }));
    one('#note-greeting',dialog).textContent=design.greeting;
    const signature=one('.signature',dialog);
    signature.textContent=design.signature||'';
    signature.hidden=!design.signature;
    strokes.toggleAttribute('hidden',!design.lines?.length);
    strokes.replaceChildren();
    drawing?.stop();
    drawing=design.lines?.length?autograph(strokes,design.lines):null;
    one('.reading-actions',dialog).hidden=Boolean(personal);
    one('.back-to-post',dialog).hidden=!personal;
    dialog.dataset.world=paper;
    paintModel(delivery,{paper,...design},false);
    delivery.hidden=false;
    dialog.classList.add('intro-note');
    dialog.scrollTop=0;
    if(held){
      mode='held';
      dialog.classList.add('is-held');
      dialog.setAttribute('aria-hidden','true');
      dialog.setAttribute('open','');
    }else{
      mode='animating';
      dialog.showModal();
    }
    dialog.scrollTop=0;
    air.wake();
    if(!canMove()){showText();return true}
    try {
      unfold(from);
      if(held){
        for(const a of run) a.pause();
        setTime(0);
      }
    }catch(error){
      if(held)cancelPull();else showText();
      console.warn('Открываю письмо без анимации.',error);
    }
    return true;
  }
  function scatter(width){
    const host=one('.envelope',delivery);
    const count=phoneMotion.matches ? 8 : 15;
    for(let k=0;k<count;k++){
      const flake=document.createElement('i');
      flake.className='flake';
      flake.style.width=Math.max(2,width*(.0045+(k%4)*.0019))+'px';
      host.append(flake);
      const angle=k*2.39996+.24, speed=(.075+.027*(k%5))*width;
      const keys=[];
      for(let j=0;j<=10;j++){
        const t=j/10;
        const x=Math.cos(angle)*(.078*width+t*speed);
        const y=Math.sin(angle)*(.075*width+t*speed)-.19*t*width+.29*t*t*width;
        const spin=(k%2===0?1:-1)*t*455;
        keys.push({transform:'translate('+x+'px,'+y+'px) rotateZ('+(spin+k*51)+'deg) rotateY('+spin+'deg)',opacity:Math.min(t*7,(1-t)*2.6,1)});
      }
      move(flake,keys,650+(k%4)*65,210+(k%5)*19,'linear');
    }
  }
  function unfold(from){
    const target=delivery.getBoundingClientRect();
    let x=0,y=-target.height*.12,scale=.67,angle='8deg';
    if(from){
      const a=from.getBoundingClientRect();
      x=a.left+a.width/2-target.left-target.width/2;
      y=a.top+a.height/2-target.top-target.height/2;
      scale=(from.offsetWidth||a.width)/target.width;
      angle=getComputedStyle(one('.hero')).getPropertyValue('--angle').trim();
      origin=from;
      if(mode==='held'||from.classList.contains('station'))from.style.opacity='0';else from.style.visibility='hidden';
    }
    const start='translate('+x+'px,'+y+'px) rotate('+angle+') scale('+scale+')';
    const end='translate(0px,0px) rotate(0deg) scale(1)';
    // On touch screens a full-screen blur would be recalculated on every
    // pull. Fade to the paper's existing background color instead.
    move(dialog,phoneMotion.matches ? [
      {backgroundColor:'transparent'},
      {backgroundColor:getComputedStyle(dialog).backgroundColor}
    ] : [
      {backgroundColor:'rgba(15,3,8,0)',backdropFilter:'blur(0px)'},
      {backgroundColor:'rgba(15,3,8,.51)',backdropFilter:'blur(7px)'}
    ],685);
    move(delivery,[
      {transform:start,opacity:from?1:0,easing:'cubic-bezier(.26,.26,.38,1)'},
      {transform:end,opacity:1,offset:.34,easing:glide},
      {transform:'translate(0px,11%) rotate(-2deg) scale(.99)',opacity:1,offset:.64,easing:glide},
      {transform:'translate(0px,94%) rotate(9deg) scale(.84)',opacity:0}
    ],1760,0,'linear');
    move('.seal-strip',[{opacity:1},{opacity:0}],160,154);
    move('.stem',[{opacity:1},{opacity:0,translate:'12% -20%'}],260,76);
    move('.cords',[{opacity:1},{opacity:0,translate:'0 220%'}],260,108);
    scatter(target.width);
    move('.seal',[
      {opacity:1,transform:'translate(-50%,-50%) scale(1)'},
      {opacity:1,transform:'translate(-50%,-70%) scale(1.23) rotate(-8deg)',offset:.52},
      {opacity:0,transform:'translate(-50%,-142%) scale(1.51) rotate(-20deg)'}
    ],410,20,'cubic-bezier(.36,.09,.46,1)');
    move('.lid',[
      {transform:'perspective(1050px) rotateX(0deg)',zIndex:4,offset:0},
      {transform:'perspective(1050px) rotateX(90deg)',zIndex:4,offset:.48},
      {transform:'perspective(1050px) rotateX(92deg)',zIndex:1,offset:.49},
      {transform:'perspective(1050px) rotateX(179deg)',zIndex:1,offset:1}
    ],722,175,'cubic-bezier(.42,0,.33,1)');
    move('.gleam',[
      {opacity:0,transform:'scale(.42,.12)'},
      {opacity:1,transform:'scale(1,1)',offset:.45},
      {opacity:0,transform:'scale(1.35,1.52)'}
    ],920,310);
    move('.insert',[
      {transform:'translateY(0)',opacity:1},
      {transform:'translateY(-76%)',opacity:1,offset:.65},
      {transform:'translateY(-100%)',opacity:0}
    ],730,733,glide);
    const r=note.getBoundingClientRect();
    const sheetY=target.top-r.top-(r.height-target.height)/2-target.height*.61;
    move(reading,[{visibility:'hidden'},{visibility:'visible'}],1,1095);
    move(note,[
      {transform:'translateY('+sheetY+'px) rotate(1deg) scale('+target.width*.925/r.width+','+target.height*.90/r.height+')',opacity:0},
      {opacity:1,offset:.24},
      {transform:'translateY(0) rotate(-1.7deg) scale(1)',opacity:1}
    ],791,1095);
    all('.note > :not(.signature)',dialog).forEach((el,k)=>move(el,[
      {opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}
    ],437,1340+k*62));
    move('.signature',[
      {clipPath:'inset(-50% 120% -45% -15%)'},
      {clipPath:'inset(-50% -18% -45% -15%)'}
    ],605,1530,'cubic-bezier(.24,.1,.4,1)');
    const button=one('.reading-actions',dialog).hidden?one('.back-to-post',dialog):one('.reading .btn',dialog);
    const final=move(button,[{opacity:0,translate:'0 15px'},{opacity:1,translate:'0 0'}],527,1650);
    move('.order-link',[{opacity:0},{opacity:1}],375,1720);
    const finish=()=>{if(run.includes(final))showText()};
    final.finished.then(finish,finish);
  }
  function release(at){
    sound('fold');
    if(!canMove() || mode!=='animating')return;
    const tag=generation;
    const origin=delivery.getBoundingClientRect();
    cue=setTimeout(()=>{
      if(tag!==generation || mode!=='animating')return;
      air.burst('open',dialog.clientWidth*.5,dialog.clientHeight*.46,origin.width);
      sound('wings');
    },Math.max(0,630-at));
  }
  function read(paper,from,personal){
    if(load(paper,from,personal,false))release(0);
  }
  function startPull(paper,from){
    if(!canMove()||!load(paper,from,null,true)||mode!=='held')return null;
    const tag=generation;
    let ms=0,cracked=false;
    function seek(amount,x,y){
      if(tag!==generation||mode!=='held')return;
      ms=bound(amount*1075,0,1075);
      setTime(ms);
      air.track(x,y);
      if(!cracked && ms>308){
        cracked=true;
        air.burst('grip',x,y,delivery.offsetWidth*.44);
        sound('crack');
      }
    }
    function end(ok){
      if(tag!==generation||mode!=='held')return;
      if(!ok){
        if(ms<=28 || !canMove() || document.hidden)return cancelPull();
        mode='retracting';
        const start=performance.now();
        const slip=()=>{
          if(tag!==generation||mode!=='retracting')return;
          const time=bound((performance.now()-start)/286,0,1);
          setTime(ms*(1-time)**2);
          if(time<1)requestAnimationFrame(slip);else cancelPull();
        };
        requestAnimationFrame(slip);return;
      }
      mode='animating';
      dialog.removeAttribute('open');
      dialog.removeAttribute('aria-hidden');
      dialog.classList.remove('is-held');
      dialog.showModal();
      dialog.scrollTop=0;
      for(const a of run){a.currentTime=ms;a.play()}
      air.wake();
      release(ms);
    }
    return {seek,end};
  }
  return {read,startPull,current:()=>active};
}
