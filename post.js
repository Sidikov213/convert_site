import { one, all, paintModel, animate, canMove, reduced, ease, glide } from './motion.js';
import { papers, waxes } from './letters.js';
import { makeAtmosphere } from './stage.js';
import { createPen,paintSignature } from './pen.js';
import { saveLetter } from './souvenir.js';

export function createPost(reader,sound,order){
  const box=one('#post'),form=one('.compose',box),stage=one('.press-panel',box),title=one('#post-title');
  const get=s=>one(s,box);
  const subject=get('#dear'), words=get('#words'), inspire=get('.inspire');
  const pen=createPen(get('.pen'),sound);
  const air=makeAtmosphere(box);
  const station=get('.station'), folding=get('.folding-sheet');
  const brass=get('.stamp'),surface=get('.wax-pool'),meter=get('.meter circle');
  const hit=get('.stamp-hit'),receipt=get('.receipt');
  const startPress=get('.press-now'),status=get('.download-tip');
  const defaultTip=status.textContent;
  const secret=get('#ps'),extra=get('.extra-line'),addLine=get('.add-afterword');
  const tip=()=>letter?.secret?'В файле HTML фраза спрятана под золотом. На фото она видна сразу.':defaultTip;
  const doneActions=get('.delivery-options'),confirm=get('.ask-another');
  const saveControls=all('.save-gift,.save-photo',box);
  const small=get('.mini-place');
  const empty=one('#reader .delivery').cloneNode(true);
  empty.hidden=false;
  empty.removeAttribute('style');
  station.prepend(empty);
  const sample=one('.hero-envelope .envelope').cloneNode(true);
  small.append(sample);
  const wax=one('.seal',empty);
  let style,letter,phase='write',animations=[],serial=0,written='',recent=-1,pressure,nullify,pressed,hold,sending=0,scatterTimer;
  let previousPaper,clean=true;
  const inks={garnet:'#73172a',pearl:'#763d1b',sage:'#3b4e24',midnight:'#1f3356'};
  const hints={
    garnet:['Помнишь тот день, когда мы…','Мне давно хочется признаться…','Я люблю, как ты…'],
    pearl:['Один важный день мы хотим разделить с тобой.','У нас есть новость, которой хочется поделиться…','В этот день мне очень хочется увидеть тебя рядом.'],
    sage:['Спасибо за то, что однажды ты…','Сегодня я вдруг вспомнила, как мы…','Мне так повезло, что однажды…'],
    midnight:['Когда ты откроешь это письмо…','Представь, где мы будем через пять лет.','Я хочу, чтобы ты помнил об одной мечте.']
  };
  function updateStyle(next,lively=true){
    style=next;
    const {paper,wax}=style;
    box.dataset.world=paper;
    box.dataset.tone=wax;
    pen.tint(inks[paper]);
    get('#paper-value').textContent=papers[paper].name;
    get('#wax-value').textContent=waxes[wax];
    all('[data-choose] button',box).forEach(button=>{
      const match=button.dataset.color?button.dataset.color===paper:button.dataset.tone===wax;
      button.setAttribute('aria-pressed',String(match));
    });
    paintModel(small,style,lively);
    paintModel(empty,style,false);
  }
  for(const button of all('[data-choose] button',box)){
    button.addEventListener('click',()=>{
      if(phase!=='write')return;
      clean=false;
      const paper=button.dataset.color;
      if(paper){
        const {cord,flower}=papers[paper];
        updateStyle({...style,paper,cord,flower});
        sound('wings');
      }else{
        updateStyle({...style,wax:button.dataset.tone});
        sound('crack');
      }
      const r=button.getBoundingClientRect();
      air.burst('change',r.left+r.width*.5,r.top+r.height*.5,r.width*2.35);
    });
  }
  function count(){
    get('.count-ink').textContent=words.value.length+' / 360';
    words.setCustomValidity('');
    inspire.hidden=!extra.hidden || !!secret.value.trim() || Boolean(words.value.trim() && words.value!==written);
    addLine.hidden=!inspire.hidden && extra.hidden && !secret.value.trim();
  }
  function tuck(enabled){
    extra.hidden=!enabled;
    addLine.setAttribute('aria-expanded',String(enabled));
    one('span',addLine).textContent=enabled?'Убрать фразу':'Спрятать фразу';
    count();
  }
  addLine.addEventListener('click',()=>{
    tuck(extra.hidden);
    if(!extra.hidden) {
      secret.focus();
      animate(extra,[{opacity:.42,clipPath:'inset(0 100% 0 0)'},{opacity:1,clipPath:'inset(0 0 0 0)'}],{duration:480});
      sound('wings');
    }
  });
  words.addEventListener('input',()=>{
    if(words.value!==written)written='';
    count();
  });
  form.addEventListener('input',()=>{ clean=false });
  inspire.addEventListener('click',()=>{
    if(inspire.hidden || (words.value.trim() && words.value!==written))return;
    const options=hints[style.paper];
    written=options[++recent%options.length];
    words.value=written;
    one('span',inspire).textContent='Другой вариант';
    count(); clean=false;
    words.focus();
    const p=words.value.length;
    words.setSelectionRange(written.endsWith('…')?p-1:p,p);
    sound('ink');
  });
  function focusHeading(){
    title.focus({preventScroll:true});
    box.scrollTop=0;
  }
  function changePhase(key){
    phase=key;
    box.dataset.phase=key;
    const writing=key==='write',done=key==='done';
    form.hidden=!writing;
    stage.hidden=writing;
    stage.classList.toggle('is-stamped',done);
    title.textContent=writing?'Ваше письмо':done?'Письмо готово':key==='fold'?'Складываем письмо':'Поставьте печать';
    const inactive=key!=='press';
    hit.hidden=inactive;
    startPress.disabled=inactive;
    get('.press-prompt').toggleAttribute('inert',inactive);
    receipt.hidden=!done;
    if(done){
      chooseReset(false);
      status.textContent=tip();
    }
  }
  function endAnimations(){
    serial++;
    clearTimeout(scatterTimer);
    clearTimeout(nullify);
    for(const animation of animations)animation?.cancel();
    animations=[];
    brass.classList.remove('is-waiting');
    if(pressure)window.cancelAnimationFrame?.(pressure);
    pressure=0; pressed=null;hold=false;
    meter.style.strokeDashoffset='100';
    brass.style.removeProperty('transform');
    surface.style.removeProperty('transform');
    wax.style.removeProperty('visibility');
    folding.style.removeProperty('visibility');
    folding.replaceChildren();
  }
  function goWrite(focus=true){
    endAnimations();
    changePhase('write');
    if(focus)focusHeading();
    animate(get('.sheet-field'),[
      {opacity:0,transform:'rotate(-7deg) translateY(36px) scale(.93)'},
      {opacity:1,transform:'none'}
    ],{duration:646});
    animate(get('.stationery'),[{opacity:0,translate:'0 20px'},{opacity:1,translate:'0 0'}],{delay:85,duration:620,fill:'backwards'});
  }
  function clip(target,keys,ms,delay=0,easing=ease){
    const element=typeof target==='string'?get(target):target;
    const a=animate(element,keys,{duration:ms,delay,easing,fill:'both'});
    animations.push(a);
    return a;
  }
  function atFinish(animation,fn,ms){
    const now=serial;
    let closed=false;
    const end=()=>{
      if(closed||now!==serial||!box.open)return;
      closed=true;clearTimeout(nullify);fn();
    };
    if(!animation)return end();
    animation.finished.then(end,end);
    nullify=setTimeout(end,ms+360);
  }
  function makeFolds(){
    const inner=document.createElement('div');
    inner.className='paper-inner';
    const to=document.createElement('strong');
    to.textContent=letter.greeting;
    const words=document.createElement('span');
    words.textContent=letter.body.join('\n\n');
    inner.append(to,words);
    for(const row of ['a','b']){
      const flap=document.createElement('div');
      flap.className='flap-'+row;
      const front=document.createElement('div');
      front.className='paper-panel';
      front.append(inner.cloneNode(true));
      if(row==='b' && (letter.lines.length || letter.signature)){
        const sign=document.createElement(letter.lines.length?'canvas':'span');
        sign.className='pen-fold';
        if(letter.lines.length){
          sign.width=720; sign.height=216;
          const ctx=sign.getContext('2d');
          if(ctx){ctx.scale(2,2);paintSignature(ctx,letter.lines,inks[letter.paper])}
        }else sign.textContent=letter.signature;
        front.append(sign);
      }
      const back=document.createElement('div');
      back.className='paper-panel obverse';
      flap.append(front,back);
      folding.append(flap);
    }
    folding.style.visibility='visible';
  }
  function waitForStamp(){
    endAnimations();
    changePhase('press');brass.classList.add('is-waiting');
    focusHeading();
    animate(get('.press-prompt'),[{opacity:0,translate:'0 15px'},{opacity:1,translate:'0 0'}],{duration:425});
  }
  function beginFold(from){
    endAnimations();
    changePhase('fold');focusHeading();
    air.wake();
    sound('fold');
    if(!canMove())return waitForStamp();
    const r=station.getBoundingClientRect();
    const x=from.left+from.width/2-r.left-r.width/2;
    const y=from.top+from.height/2-r.top-r.height/2;
    const sx=from.width/(r.width||1),sy=from.height/(r.height||1);
    makeFolds();
    clip(folding,[
      {transform:'translate3d('+x+'px,'+y+'px,0px) scale('+sx+','+sy+')',opacity:1},
      {transform:'translate3d(0,-38%,42px) rotate(3deg) scale(.91,1.55)',offset:.42},
      {transform:'translate3d(0,-44%,12px) rotate(0deg) scale(.88,1.61)',opacity:1,offset:.81},
      {transform:'translate3d(0,7%,0) scale(.88,1.59)',opacity:0}
    ],1135,0,'cubic-bezier(.39,.07,.29,1)');
    clip('.flap-a',[{transform:'rotateX(0deg)'},{transform:'rotateX(-179.7deg)'}],524,194,glide);
    clip(empty,[
      {opacity:0,transform:'translateY(144%) rotate(-12deg) scale(.84)'},
      {opacity:1,transform:'translateY(32%) rotate(2deg) scale(.96)',offset:.66},
      {opacity:1,transform:'none'}
    ],1110,286);
    clip('.station .seal-strip',[{opacity:0},{opacity:1}],94,1400);
    clip('.station .lid',[
      {transform:'perspective(1120px) rotateX(179deg)',zIndex:1},
      {transform:'perspective(1120px) rotateX(92deg)',zIndex:1,offset:.49},
      {transform:'perspective(1120px) rotateX(89deg)',zIndex:4,offset:.5},
      {transform:'perspective(1120px) rotateX(0deg)',zIndex:4}
    ],547,976,glide);
    clip('.station .insert',[{opacity:0,transform:'translateY(-76%)'},{opacity:1,offset:.36},{opacity:1,transform:'translateY(0)'}],504,785);
    clip('.station .cords',[{clipPath:'inset(0 50%)'},{clipPath:'inset(0)'}],380,1405);
    clip('.station .stem',[{opacity:0,translate:'13% -25%'},{opacity:1,translate:'0 0'}],440,1425);
    clip(surface,[
      {opacity:0,scale:'.12'},
      {opacity:1,scale:'1.1',offset:.65},
      {opacity:1,scale:'1'}
    ],355,1510);
    const final=clip(brass,[
      {transform:'translate(62%,-120%) rotate(23deg)',opacity:0},
      {transform:'translate(-4%,2%) rotate(-3deg)',opacity:1,offset:.78},
      {transform:'translate(0,0) rotate(0deg)',opacity:1}
    ],622,1370);
    scatterTimer=setTimeout(()=>{if(phase==='fold')sound('crack')},1490);
    atFinish(final,waitForStamp,1992);
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(phase!=='write')return;
    if(!words.value.trim()){
      words.setCustomValidity('Напишите хотя бы одну строку.');
      words.reportValidity();return;
    }
    const body=words.value.trim().replace(/\r/g,'').replace(/\n{3,}/g,'\n\n');
    if(body.split('\n').length>20){
      words.setCustomValidity('В письме поместится до 20 строк. Объедините несколько строк.');
      words.reportValidity();return;
    }
    letter={...style,greeting:subject.value.trim()||'Для тебя',body:[body],secret:extra.hidden?'':secret.value.trim(),...pen.read()};
    clean=false;
    const from=get('.sheet-field').getBoundingClientRect();
    document.activeElement?.blur?.();
    beginFold(from);
  });
  function ready(){
    endAnimations();
    const old=station.getBoundingClientRect();
    changePhase('done');
    focusHeading();
    const next=station.getBoundingClientRect();
    const shift=old.top-next.top+(old.height-next.height)*.5;
    const k=old.width/(station.offsetWidth||old.width||1);
    animate(station,[
      {translate:'0 '+shift+'px',rotate:'7deg',scale:String(k)},
      {translate:'0 0',rotate:'0deg',scale:'1'}
    ],{duration:871,easing:'cubic-bezier(.26,.65,.25,1)'});
    animate(receipt,[{opacity:0},{opacity:1}],{duration:580,delay:222,fill:'backwards'});
    animate(get('.receipt h3'),[
      {clipPath:'inset(-50% 92% -50% 0)'},{clipPath:'inset(-50% 0 -50% 0)'}
    ],{duration:945,delay:136,fill:'backwards'});
  }
  function depth(q){
    const k=Math.max(0,Math.min(1,q));
    meter.style.strokeDashoffset=String(100-100*k);
    brass.style.transform='translateY('+k*25.8+'%) rotate('+(-1.3*Math.sin(k*Math.PI))+'deg)';
    surface.style.transform='translate(-50%,-50%) scale('+(1+.155*k*k)+')';
  }
  function emboss(){
    if(phase!=='press')return;
    if(pressure)window.cancelAnimationFrame?.(pressure);
    pressure=0; pressed=null;hold=false;
    depth(1);
    changePhase('stamping');
    sound('impact');
    const r=station.getBoundingClientRect();
    air.burst('press',r.left+r.width/2,r.top+r.height*.665,r.width);
    if(!canMove())return ready();
    wax.style.visibility='visible';
    clip(surface,[{opacity:1,scale:'1.13'},{opacity:0,scale:'.88'}],290);
    clip('.station .seal img',[
      {scale:'.54',opacity:0},{scale:'1.08',opacity:1,offset:.66},{scale:'1',opacity:1}
    ],486);
    clip(brass,[
      {transform:'translateY(25.8%) scale(1)',opacity:1},
      {transform:'translateY(24.1%) scale(.983)',opacity:1,offset:.14},
      {transform:'translateY(25.8%) rotate(-4deg)',opacity:1,offset:.4},
      {transform:'translate(80%,-104%) rotate(21deg)',opacity:0}
    ],913,0,'cubic-bezier(.4,.1,.4,1)');
    clip(station,[{scale:'.965'},{scale:'1.014',offset:.46},{scale:'1'}],710);
    const shine=document.createElement('span');
    shine.className='shine';wax.replaceChildren(one('img',wax),shine);
    const flash=clip(shine,[{backgroundPosition:'110% 0'},{backgroundPosition:'-12% 0'}],538,425);
    atFinish(flash,ready,963);
  }
  function drive(){
    if(!pressed||phase!=='press')return;
    const now=performance.now();
    const time=(now-pressed.t)/ (hold?825:315);
    const step=Math.max(0,Math.min(1,time));
    const q=Math.max(pressed.drag,pressed.base+(1-pressed.base)*step*step*(3-2*step));
    pressed.q=q;
    depth(q);
    if(q>=.998)emboss();
    else pressure=window.requestAnimationFrame(drive);
  }
  function proceed(){
    if(phase!=='press')return;
    brass.classList.remove('is-waiting');
    if(!canMove() || !window.requestAnimationFrame)return emboss();
    if(pressure)window.cancelAnimationFrame(pressure);
    hold=false;
    pressed={q:pressed?.q||0,base:pressed?.q||0,drag:0,t:performance.now()};
    drive();
  }
  hit.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||phase!=='press'||pressed)return;
    if(!canMove()||!window.requestAnimationFrame)return;
    try{hit.setPointerCapture(e.pointerId)}catch{}
    brass.classList.remove('is-waiting');
    hold=true;pressed={id:e.pointerId,y:e.clientY,q:0,base:0,drag:0,t:performance.now()};
    drive();
  });
  hit.addEventListener('pointermove',e=>{
    if(!hold || pressed?.id!==e.pointerId)return;
    pressed.drag=Math.min(1,Math.max(0,(e.clientY-pressed.y)/Math.max(54,station.offsetWidth*.165)));
    air.track(e.clientX,e.clientY);
  });
  hit.addEventListener('click',()=>{ if(!pressed)proceed() });
  hit.addEventListener('pointerup',e=>{ if(hold && e.pointerId===pressed?.id)proceed() });
  function resetPress(e){
    if(!hold || (e && e.pointerId!==pressed?.id))return;
    if(pressure)window.cancelAnimationFrame(pressure);
    pressure=0;pressed=null;hold=false;depth(0);brass.classList.add('is-waiting');
  }
  for(const type of ['lostpointercapture','pointercancel'])hit.addEventListener(type,resetPress);
  window.addEventListener('blur',()=>resetPress());
  startPress.addEventListener('click',proceed);
  reduced.addEventListener('change',()=>{
    if(!reduced.matches || !box.open)return;
    if(phase==='fold')waitForStamp();
    else if(phase==='stamping')ready();
    else if(pressed)resetPress();
  });
  for(const edit of all('.edit-again',box))edit.addEventListener('click',()=>{ resetExport();goWrite() });
  function chooseReset(ask){
    confirm.hidden=!ask;doneActions.hidden=ask;
    if(ask)get('.keep-it').focus({preventScroll:true});
  }
  get('.another').addEventListener('click',()=>chooseReset(true));
  get('.keep-it').addEventListener('click',()=>{chooseReset(false);get('.another').focus({preventScroll:true})});
  get('.clear-post').addEventListener('click',()=>{
    resetExport();
    recent=-1;written='';letter=null;clean=true;
    subject.value='';words.value='';secret.value='';tuck(false);pen.reset();
    one('span',inspire).textContent='Подсказать начало';
    chooseReset(false);goWrite();
  });
  get('.open-post').addEventListener('click',()=>{
    if(phase==='done'&&letter)reader.read(letter.paper,station,letter);
  });
  get('.post-order').addEventListener('click',()=>{
    const choice={...style};
    box.close();
    order(choice.paper,choice);
  });
  function resetExport(){
    sending++;
    for(const el of saveControls){el.disabled=false;el.removeAttribute('aria-busy')}
    status.textContent=defaultTip;
  }
  for(const el of saveControls)el.addEventListener('click',async ()=>{
    if(phase!=='done'||!letter)return;
    const turn=++sending,photo=el.classList.contains('save-photo');
    el.setAttribute('aria-busy','true');
    for(const control of saveControls)control.disabled=true;
    status.textContent=photo?'Готовим фото…':'Собираем конверт для получателя…';
    try{
      const result=await saveLetter(letter,photo);
      if(turn!==sending||!box.open)return;
      const link=document.createElement('a');
      link.download=photo?'Лист — письмо.jpg':'Лист — вам письмо.html';
      link.href=URL.createObjectURL(result);
      link.hidden=true;
      box.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),45000);
      status.textContent=letter.secret
        ? (photo?'Фото готово. На нём фраза видна сразу.':'В браузере адресат откроет конверт и сотрёт золотой слой. На фото фраза видна сразу.')
        : photo?'Фото письма готово. Его можно прикрепить к сообщению.':'Передайте скачанный HTML-файл адресату. Чтобы открыть конверт, запустите файл в браузере.';
    }catch(error){
      if(turn!==sending)return;
      status.textContent='Не удалось создать файл. Попробуйте ещё раз или выберите другой формат.';
    }finally{
      if(turn===sending){
        el.removeAttribute('aria-busy');
        for(const control of saveControls)control.disabled=false;
      }
    }
  });
  box.addEventListener('close',()=>{
    if(box.open)return;
    resetExport();endAnimations();air.stop();
  });
  return function open(paper){
    if(box.open)return;
    if(!style || (clean && !words.value.trim() && !pen.read().lines.length) || previousPaper!==paper){
      const {wax,flower,cord}=papers[paper];
      updateStyle({paper,wax,flower,cord},false);
      previousPaper=paper;
    }
    box.showModal();
    goWrite();air.wake();
    sound('fold');
  };
}
