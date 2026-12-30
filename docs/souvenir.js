import { pictureUrl } from './motion.js';
import { makeSurface, tint } from './sketch.js';
import { makeFlight } from './air.js';
import { goldLeaf, foilStyle } from './foil.js';
import { autograph, paintSignature } from './pen.js';

// All recipient files are created on the author's own device. The interactive
// version contains a rendered letter in ordinary HTML, not a remote link.
function encodeText(s){
  const values={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
  return String(s).replace(/[&<>"']/g,v=>values[v]);
}
function bytesAsURL(blob){
  return new Promise((resolve,reject)=>{
    const read=new FileReader();
    read.onload=()=>resolve(read.result);
    read.onerror=()=>reject(read.error);
    read.readAsDataURL(blob);
  });
}
async function localResource(src) {
  if(src.startsWith('data:'))return src;
  const response=await fetch(src,{credentials:'same-origin'});
  if(!response.ok)throw Error('Missing local asset');
  return bytesAsURL(await response.blob());
}
async function loadPicture(name){
  const picture=new Image();
  picture.src=pictureUrl(name);
  if(picture.decode)await picture.decode();
  else if(!picture.complete)await new Promise((ok,no)=>{picture.onload=ok;picture.onerror=no});
  return picture;
}
async function letterFonts(){
  // Read only the original local font-face declarations. Some file viewers
  // omit font sources from CSSOM, even when they render those fonts.
  const bundled=document.querySelector('style[data-bundle]');
  let css,licenses;
  if(bundled) {
    css=bundled.textContent;
    licenses=document.querySelector('#font-credits')?.content?.textContent||'';
  } else {
    const response=await fetch('styles.css');
    if(!response.ok)throw Error('Missing local type');
    css=await response.text();
    const licenseFiles=['cormorant-garamond','great-vibes','manrope'];
    licenses=(await Promise.all(licenseFiles.map(async name=>{
      const response=await fetch('assets/fonts/'+name+'-OFL.txt');
      if(!response.ok)throw Error('Missing type licence');
      return response.text();
    }))).join('\n');
  }
  if(!licenses)return '';
  const fonts=[];
  for(const item of css.matchAll(/@font-face\s*\{([^}]*)\}/g)){
    if(item[1].includes('font-style: italic'))continue;
    const url=item[1].match(/url\(["']?([^"')]+)["']?\)/);
    if(!url||!(/^(assets\/fonts\/[a-z.0-9-]+\.woff2|data:font\/woff2;base64,[a-z0-9/+=]+)$/i.test(url[1])))continue;
    const data=await localResource(url[1]);
    fonts.push(item[0].replace(url[0],'url("'+data+'")'));
  }
  return fonts.join('\n')+'\n/*'+licenses.replaceAll('*/','* /').replaceAll('<',' ')+'*/';
}
function textureURL(image,filter){
  let surface=tint(image,filter,makeSurface);
  if(surface===image){
    surface=makeSurface(image.naturalWidth||image.width,image.naturalHeight||image.height);
    surface.getContext('2d').drawImage(image,0,0);
  }
  return surface.toDataURL('image/webp',.92);
}

// The portable player also works as a native <details> disclosure when an
// attachment viewer blocks scripts. No message is interpolated into JS.
export function openSouvenir(makeFlight,goldLeaf){
  const find=s=>document.querySelector(s),root=document.documentElement;
  const parcel=find('details'),handle=find('summary'),sheet=find('article');
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=find('.sky');
  let renderer=null;
  try{const c=canvas.getContext('2d'); if(c)renderer=makeFlight(c)}catch{}
  const now=()=>performance.now()/1000;
  let active=null,swallow=false,animating=false,anim=[],flight=[],id,pass=0;
  let trail=[];
  const gold=find('.gold-note');
  const wish=gold?.querySelector('.afterword').textContent;
  const gift=gold && goldLeaf().attach(gold,media,(kind,x,y,span)=>{
    if(kind==='touch'||media.matches||!renderer)return;
    if(kind==='reveal')flight.push({kind:'wish',x,y,span,t:now()});
    else{
      trail.push({x,y,r:2.6+Math.abs(Math.cos(y*.55))*3.6,t:now()});
      if(trail.length>31)trail.shift();
    }
    refresh();
  });
  gift?.load(wish);
  function refresh(){
    if(!renderer||media.matches||document.hidden||id)return;
    id=requestAnimationFrame(frame);
  }
  let last=0;
  function frame(ms){
    id=null;
    if(document.hidden||media.matches||!renderer)return;
    if(ms-last<27 && !flight.length&&!trail.length){refresh();return}
    last=ms;
    const t=ms/1000;
    const w=innerWidth,h=innerHeight,r=Math.min(devicePixelRatio||1,2,Math.sqrt(2350000/(w*h)));
    if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){
      canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);
      canvas.getContext('2d').setTransform(r,0,0,r,0,0);
    }
    const a=handle.getBoundingClientRect();
    flight=flight.filter(p=>t-p.t<(p.kind==='wish'?3.09:2.8));
    trail=trail.filter(p=>t-p.t<.89);
    for(const effect of flight)if(effect.kind==='wish'&&gold){
      const r=gold.getBoundingClientRect();
      effect.x=r.left+r.width*.5;effect.y=r.top+r.height*.5;effect.span=r.width;
    }
    renderer.play({width:w,height:h,time:t,span:a.width,x:w*.5,y:a.top+a.height*.5,perch:!parcel.open&&!active&&!animating,burst:flight,trail,night:root.classList.contains('moonlit')});
    if(!parcel.open||flight.length||trail.length)refresh();
    else canvas.getContext('2d').clearRect(0,0,w,h);
  }
  function clean(){
    pass++;
    for(const a of anim)a.cancel();anim=[];
    active=null;animating=false;flight=[];trail=[];
    root.style.removeProperty('--p');root.classList.remove('opening','pulled');
  }
  function sign(){
    if(media.matches||!sheet.animate)return;
    const paths=Array.from(sheet.querySelectorAll('svg path'));
    const name=sheet.querySelector('.signed');
    const duration=Math.min(1680,540+paths.length*3);
    if(paths.length>0){
      const start=performance.now()+505,cycle=pass;
      let at=0;
      for(const path of paths)path.style.opacity='0';
      const draw=t=>{
        if(!parcel.open||cycle!==pass)return;
        const u=media.matches?1:Math.min(1,Math.max(0,(t-start)/duration));
        const count=Math.floor(u*paths.length);
        while(at<count)paths[at++].style.opacity='1';
        if(u<1)requestAnimationFrame(draw);
      };
      requestAnimationFrame(draw);
    }
    if(name)name.animate([{clipPath:'inset(-50% 100% -50% -10%)'},{clipPath:'inset(-50% -16% -50% -10%)'}],{duration:880,delay:485,fill:'backwards'});
  }
  function paint(value){
    const p=Math.min(1,Math.max(0,value));
    root.style.setProperty('--p',p);
    root.classList.add('pulled');
    for(const a of anim)a.currentTime=p*900;
  }
  function hinge(){
    if(anim.length||media.matches||!handle.animate)return;
    function add(target,frames,duration,delay=0){
      const a=find(target).animate(frames,{duration,delay,easing:'cubic-bezier(.36,.07,.29,1)',fill:'both'});
      a.pause();a.currentTime=0;anim.push(a);
    }
    add('.mark',[{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:'translate(-50%,-112%) scale(1.48) rotate(-23deg)',opacity:0}],380);
    add('.detail',[{opacity:1},{opacity:0}],240);
    add('.lift',[
      {transform:'perspective(1150px) rotateX(0deg)'},
      {transform:'perspective(1150px) rotateX(179deg)'}
    ],595,172);
    add('.full',[{opacity:1},{opacity:0}],97,157);
    add('.edge',[{transform:'translateY(0)'},{transform:'translateY(-76%)'}],380,520);
  }
  function go(p=0){
    if(animating||parcel.open)return;
    animating=true;
    const a=handle.getBoundingClientRect();
    const show=()=>{
      parcel.open=true;
      root.classList.remove('opening','pulled');
      sheet.focus({preventScroll:true});window.scrollTo(0,0);
      // A replay can start with partial strokes if reduced motion changed
      // between opening and closing the letter.
      if(media.matches)for(const path of sheet.querySelectorAll('svg path'))path.style.opacity='1';
      if(sheet.animate&&!media.matches){
        sheet.animate([{opacity:0,transform:'translateY(35%) scale(.62) rotate(7deg)'},{opacity:1,transform:'translateY(0) scale(1) rotate(-1.5deg)'}],{duration:820,easing:'cubic-bezier(.17,.79,.24,1)'});
        sign();
      }
      animating=false;
    };
    if(media.matches||!handle.animate){show();return}
    hinge();paint(p);
    root.classList.add('opening');
    flight=[{t:now()+Math.max(0,.428-p*.9),x:innerWidth*.5,y:a.top+a.height*.37,span:a.width,kind:'open'}];
    refresh();
    const period=performance.now(),cycle=pass;
    function play(t){
      if(!animating||cycle!==pass)return;
      const next=p+(t-period)/900;
      paint(next);
      if(next<1.035&&!media.matches)requestAnimationFrame(play);else show();
    }
    requestAnimationFrame(play);
  }
  handle.addEventListener('pointerdown',e=>{
    if(active||e.button!==0||!e.isPrimary||animating||parcel.open)return;
    active={id:e.pointerId,y:e.clientY,p:0,moved:false};swallow=false;
    try{handle.setPointerCapture(e.pointerId)}catch{}
  });
  function drag(e){
    if(active?.id!==e.pointerId)return;
    const d=active.y-e.clientY;
    if(!active.moved && d<6)return;
    active.moved=true;
    active.p=Math.max(0,Math.min(1,d/Math.min(205,handle.clientWidth*.48)));
    if(!media.matches){hinge();paint(active.p)}
  }
  handle.addEventListener('pointermove',drag);
  handle.addEventListener('pointerup',e=>{
    if(active?.id!==e.pointerId)return;
    drag(e);
    const {p,moved}=active;
    active=null;swallow=moved;
    if(!moved)return;
    if(p>=.37)go(p);
    else clean();
  });
  for(const type of ['pointercancel','lostpointercapture'])handle.addEventListener(type,e=>{if(active?.id===e.pointerId)clean()});
  function abort(){if(active)clean()}
  window.addEventListener('blur',abort);
  window.addEventListener('resize',abort);
  handle.addEventListener('click',e=>{
    e.preventDefault();
    if(swallow&&e.detail){swallow=false;return}
    go();
  });
  function close(){
    clean();parcel.open=false;gift?.load(wish);handle.focus({preventScroll:true});window.scrollTo(0,0);refresh();
  }
  find('.again').addEventListener('click',close);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  document.addEventListener('visibilitychange',refresh);
  media.addEventListener?.('change',()=>{
    if(media.matches)canvas.getContext('2d')?.clearRect(0,0,innerWidth,innerHeight);
    else refresh();
  });
  root.classList.add('ready');
  refresh();
}


// Quote the four values that can come from the sender. Decorative attributes
// are selected from predefined themes and compressed bitmap data only.
export function souvenirHTML(data,art){
  const email=encodeText;
  const salut=email(data.greeting);
  const words=email(data.body.join('\n\n'));
  const name=email(data.signature||'');
  const signature=data.lines.length?art.sign:name?'<p class="signed">'+name+'</p>':'';
  const surprise=data.secret?'<div class="gold-note"><span class="afterword" tabindex="-1">'+email(data.secret)+'</span><button type="button" aria-label="Сотрите золото пальцем или нажмите, чтобы открыть фразу" hidden><canvas width="920" height="240" aria-hidden="true"></canvas><span>Сотрите золото</span></button></div>':'';
  const css=`
${art.fonts}
${foilStyle}
.gold-note{--gold-ink:${art.ink};margin-top:1.04rem}
.gold-note .afterword{padding:.69em 8%}
*{box-sizing:border-box}
html{background:${art.shade};color:#fff4df;--p:0}
body{margin:0;font:500 1rem/1.5 Manrope,sans-serif;--scene:url("${art.bg}")}
body:before{content:"";position:fixed;inset:0;pointer-events:none;background:linear-gradient(180deg,#10030769,transparent 36% 58%,#12030691),var(--scene) center/100% 100%}
main{width:100%;position:relative;display:grid;place-items:center;min-height:100vh;min-height:100svh;padding:6vh 0 7vh;overflow:hidden}
details{text-align:center;width:100%;position:relative}
summary{list-style:none;cursor:grab;width:min(78vw,67svh,40rem);display:block;position:relative;aspect-ratio:1.705;margin:18svh auto 14svh;touch-action:none;user-select:none;outline-offset:19px;perspective:1120px}
summary::-webkit-details-marker{display:none}
summary:active{cursor:grabbing}
.title{position:absolute;bottom:115%;display:block;width:136%;margin-left:-18%;line-height:1;font-family:Cormorant,serif;font-size:min(18vw,13.4svh);font-weight:450;letter-spacing:-.06em;white-space:nowrap;pointer-events:none}
.title i{font:400 1em/1 Vibes,cursive;display:inline-block;color:#ffe0af;transform:rotate(-5deg);letter-spacing:0}
.hint{position:absolute;top:122%;left:-10%;width:120%;font:400 clamp(1.63rem,4svh,2.7rem)/1.2 Vibes,cursive;color:#ffdfae;transform:rotate(-4deg);pointer-events:none}
.title,.hint{opacity:clamp(0,1 - var(--p)*3,1)}
.parcel{position:absolute;inset:0;transform:rotate(calc(-7deg + var(--p)*7deg)) translateY(calc(var(--p)*15%));filter:drop-shadow(0 26px 26px #0f000c9e)}
.parcel span{display:block;position:absolute;pointer-events:none}
.stock{inset:0;background:url("${art.stock}") center/101.25% 115.19% no-repeat}
.back{background-size:230% 225%;background-position:45% 21%;filter:brightness(.63)}
.edge{inset:5%;background:#fff8e9;box-shadow:0 0 12px #10011287;outline:1px solid #b07f577a;outline-offset:-10px}
.pocket{clip-path:polygon(0 1%,5% 14%,34% 64%,66% 64%,95% 14%,100% 1%,100% 100%,0 100%)}
.lift{clip-path:polygon(0 0,100% 0,96% 14%,52% 74%,49% 75%,4% 14%);transform-origin:top center}
.detail{inset:0}
.detail .cord{inset:64% 0 33.4%;transform:rotate(-.83deg);border:solid #d2a355;border-width:2px 0;filter:drop-shadow(0 2px 1px #37101182)}
.detail .sprig{position:absolute;width:28%;bottom:23%;left:49%;transform-origin:40% 90%;transform:translateX(-36%) rotate(28deg);filter:drop-shadow(2px 6px 3px #33131060)}
.mark{position:absolute;left:50%;top:66.5%;width:20.8%;transform:translate(-50%,-50%);filter:drop-shadow(5px 8px 6px #13000783);user-select:none;pointer-events:none}
.mark:before{content:"";position:absolute;inset:0;border:1px solid #ffe6b484;border-radius:50%;animation:pulse 3.8s infinite}
.mark img{display:block;width:100%}
@keyframes pulse{0%,55%,100%{opacity:0;scale:1}12%{opacity:1}39%{opacity:0;scale:1.65}}
details[open] summary{font-size:0;width:0;height:0;margin:0;visibility:hidden}
article{width:min(87vw,37rem);margin:auto;padding:clamp(32px,5svh,58px) clamp(29px,7vw,61px);text-align:left;color:#311d17;background:linear-gradient(115deg,#fff3db,#fff9ee 38%,#fff5df);min-height:53svh;display:flex;flex-direction:column;justify-content:center;transform:rotate(-1.5deg);box-shadow:2px 28px 51px #11000362;outline:none;overflow-wrap:anywhere;position:relative}
article:after{content:"";position:absolute;inset:12px;border:1px solid #af76554e;pointer-events:none}
h1,.signed,.autograph,b{color:${art.ink}}
h1{font:550 clamp(1.9rem,4vw,2.6rem)/1.08 Cormorant,serif;letter-spacing:-.035em;margin:.72em 0 .58em}
p{white-space:pre-wrap;margin:0;font:500 clamp(1.35rem,3svh,1.58rem)/1.34 Cormorant,serif}
b{display:block;font:400 1.75rem/1 Cormorant,serif;text-align:center}
.signed{font:400 clamp(2.07rem,5.1svh,2.88rem)/1.15 Vibes,cursive;align-self:flex-end;margin-top:.7em}
.autograph{align-self:flex-end;width:76%;height:auto;margin-top:1.05rem}
.again{display:none;padding:.9em 1.8em;border:none;background:#fff2db;color:#401323;border-radius:44px;font:600 1rem/1.5 Manrope,sans-serif;cursor:pointer;margin:2.6rem auto 0}
.ready .again{display:block}
.sky{pointer-events:none;position:fixed;inset:0;width:100%;height:100%}
@media(max-aspect-ratio:5/4){
 body{background:radial-gradient(ellipse at 50% 49%,${art.ink}6e,transparent 76%) fixed}
 body:before,body:after{content:"";position:fixed;inset:8% 0 16%;pointer-events:none;background:var(--scene) no-repeat;background-size:auto 100%;background-position:left calc(23vw - 31svh) center;mask-image:radial-gradient(ellipse 66% 63% at 0 50%,black 40%,transparent 100%)}
 body:after{inset:18% 0 6%;background-position:right calc(24vw - 32svh) center;mask-image:radial-gradient(ellipse 62% 65% at 100% 52%,black 40%,transparent 100%)}
 main{z-index:1}.sky{z-index:2}
 .title{bottom:134%}.hint{top:128%}
}
@media(prefers-reduced-motion:reduce){*{animation:none!important}.sky{display:none}}
`;
  return '<!DOCTYPE html><html lang="ru"'+(data.paper==='midnight'?' class="moonlit"':'')+'><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; font-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>Вам письмо · Лист</title><style>'+css+'</style></head>'+
    '<body><main><details><summary aria-label="Открыть письмо"><span class="title">Вам <i>письмо</i></span>'+
    '<span class="parcel" aria-hidden="true"><span class="stock back"></span><span class="edge"></span><span class="stock pocket"></span><span class="stock lift"></span><span class="stock full"></span>'+
    '<span class="detail">'+(data.cord?'<span class="cord"></span>':'')+(data.flower?'<img alt="" class="sprig" src="'+art.sprig+'">':'')+'</span>'+
    '<span class="mark"><img draggable="false" alt="" src="'+art.wax+'"></span></span><span class="hint">Потяните за печать</span></summary>'+
    '<article tabindex="-1"><b aria-hidden="true">✦</b><h1>'+salut+'</h1><p>'+words+'</p>'+surprise+signature+'</article><button type="button" class="again">Прочитать ещё раз</button></details></main>'+
    '<canvas class="sky" aria-hidden="true"></canvas><script>('+openSouvenir.toString()+')('+makeFlight.toString()+','+goldLeaf.toString()+')</scr'+'ipt></body></html>';
}

export function paintLetterPhoto(ctx,data,art,w=1440,h=1920){
  const {greeting,body,signature,lines}=data;
  const pad=.155*w,textWidth=w-2*pad;
  const paper='Cormorant, Georgia, serif';
  const script='Vibes, Cormorant, Georgia, serif';
  const bg=art.bg;
  // Compress only the negative space behind the paper, matching the source
  // columns at both joins. Keep undistorted flower details in the margins.
  ctx.drawImage(bg,0,0,bg.width*.31,bg.height,-.18*w,0,w*.57+.5,h);
  ctx.drawImage(bg,bg.width*.31,0,bg.width*.38,bg.height,w*.39-.5,0,w*.22+1,h);
  ctx.drawImage(bg,bg.width*.69,0,bg.width*.31,bg.height,w*.61-.5,0,w*.59+.5,h);
  ctx.fillStyle='#16010a40';ctx.fillRect(0,0,w,h);
  ctx.save();
  ctx.translate(w/2,h/2);ctx.rotate(-.021);ctx.translate(-w/2,-h/2);
  ctx.shadowColor='#0801079c';ctx.shadowBlur=73;ctx.shadowOffsetY=42;
  ctx.fillStyle='#fff9ef';ctx.fillRect(w*.073,h*.065,w*.854,h*.87);
  ctx.shadowColor='transparent';
  if(art.table){
    ctx.save();ctx.globalAlpha=.27;
    const table=art.table;
    ctx.drawImage(table,.16*table.width,.13*table.height,table.width*.35,table.height*.61,w*.073,h*.065,w*.854,h*.87);
    ctx.restore();
  }
  ctx.strokeStyle='#9c633f73';ctx.lineWidth=1.6;
  ctx.strokeRect(.092*w,.08*h,w*.816,h*.84);
  ctx.textAlign='left';ctx.textBaseline='alphabetic';
  const wrap=(text,font)=>{
    ctx.font=font;
    const out=[];
    const chunks=text.split('\n');
    for(const para of chunks) {
      let line='';
      for(const token of para.split(/\s+/)){
        const candidate=line?line+' '+token:token;
        if(ctx.measureText(candidate).width<=textWidth){line=candidate;continue}
        if(line)out.push(line);
        line='';
        for(const letter of token){
          if(line&&ctx.measureText(line+letter).width>textWidth){out.push(line);line=''}
          line+=letter;
        }
      }
      out.push(line);
    }
    return out;
  };
  let size=w*.043,lead,heading,closing,block,scribe,top,part,bottom,extra,extraFont;
  for(let turn=0;turn<132;turn++){
    top='550 '+size*1.41+'px '+paper;
    part='500 '+size+'px '+paper;
    bottom='400 '+size*1.47+'px '+script;
    heading=wrap(greeting,top);block=wrap(body.join('\n\n'),part);
    closing=signature?wrap(signature,bottom):[];
    extraFont='600 '+size*1.04+'px '+paper;
    extra=data.secret?wrap(data.secret,extraFont):[];
    lead=size*1.265;
    scribe=heading.length*size*1.51+size*.66+block.length*lead+size*.89+(lines.length?size*3.47:closing.length*size*1.69);
    if(extra.length)scribe+=size*(extra.length*1.28+.81);
    if(scribe<h*.627||size<=2.1)break;
    size*=.951;
  }
  ctx.fillStyle=art.ink;
  const xx=w*.5,yy=h*.161;
  ctx.beginPath();ctx.moveTo(xx,yy-26);
  for(const [x,y] of [[6,-7],[22,0],[6,7],[0,26],[-6,7],[-22,0],[-6,-7]]) ctx.lineTo(xx+x,yy+y);
  ctx.closePath();ctx.fill();
  let y=(h-scribe)/2+size*1.23+h*.034;
  ctx.font=top;
  for(const line of heading){ctx.fillText(line,pad,y,textWidth);y+=size*1.51}
  y+=size*.2;
  ctx.font=part;ctx.fillStyle='#321e17';
  for(const line of block){ctx.fillText(line,pad,y,textWidth);y+=lead}
  if(extra.length){
    ctx.save();ctx.translate(w*.5,y-size*.31);
    const r=size*.195;
    ctx.fillStyle='#b98134';
    ctx.beginPath();ctx.moveTo(0,-r*1.22);ctx.lineTo(r*.26,-r*.22);ctx.lineTo(r,0);ctx.lineTo(r*.26,r*.22);ctx.lineTo(0,r*1.22);ctx.lineTo(-r*.26,r*.22);ctx.lineTo(-r,0);ctx.lineTo(-r*.26,-r*.22);ctx.closePath();ctx.fill();
    for(const dir of [-1,1])ctx.fillRect(dir*r*2,0,dir*r*4.85,Math.max(1,size*.021));
    ctx.restore();
    y+=size*.81;ctx.textAlign='center';ctx.font=extraFont;ctx.fillStyle=art.ink;
    for(const line of extra){ctx.fillText(line,w*.5,y,textWidth);y+=size*1.28}
  }
  ctx.textAlign='right';ctx.fillStyle=art.ink;
  if(lines.length){
    const sw=Math.min(textWidth*.81,size*10.6);
    ctx.save();ctx.translate(w-pad-sw,y-size*.19);ctx.scale(sw/360,sw/360);
    paintSignature(ctx,lines,art.ink);ctx.restore();
  }else if(closing.length){
    ctx.font=bottom;
    for(const line of closing){y+=size*1.69;ctx.fillText(line,w-pad,y,textWidth)}
  }
  ctx.restore();
}
export async function saveLetter(data,photo){
  const ink={garnet:'#761729',pearl:'#83511e',midnight:'#1c2a43',sage:'#354328'}[data.paper];
  const key='view-'+data.paper;
  if(photo){
    const [bg,table]=await Promise.all([loadPicture(key),loadPicture('table'),
      document.fonts?.load('500 64px Cormorant',data.body.join(' ')),
      document.fonts?.load('550 84px Cormorant',data.greeting),
      document.fonts?.load('600 64px Cormorant',data.secret||'П'),
      document.fonts?.load('400 98px Vibes',data.signature||'А')]);
    const canvas=makeSurface(1440,1920);
    paintLetterPhoto(canvas.getContext('2d'),data,{ink,bg,table});
    const result=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.955));
    if(!result)throw Error('Missing photo');
    return result;
  }
  const shade={garnet:'#230609',pearl:'#230d05',sage:'#061504',midnight:'#05081e'}[data.paper];
  const [stock,wax,bg,sprig,fonts]=await Promise.all([
    loadPicture('envelope'),loadPicture('wax'),localResource(pictureUrl(key)),
    data.flower?localResource(document.querySelector('.hero-envelope .stem img').src):'',letterFonts()
  ]);
  let sign='';
  if(data.lines.length){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','autograph');
    svg.setAttribute('viewBox','0 0 360 108');
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label','Рукописная подпись');
    autograph(svg,data.lines,false);
    sign=svg.outerHTML;
  }
  const page=souvenirHTML(data,{ink,shade,bg,sign,sprig,fonts,stock:textureURL(stock,data.paper),wax:textureURL(wax,'wax-'+data.wax)});
  return new Blob([page],{type:'text/html;charset=utf-8'});
}
