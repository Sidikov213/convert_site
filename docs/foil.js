// The same gold leaf is printed on the four sample letters, an author's
// preview and the self-contained gift. The film uses the same paint and
// brush routines. Keep this function independent of its module scope.
export function goldLeaf(){
  const {min,max,sin,cos,PI}=Math;
  const clamp=x=>max(0,min(1,x));
  function paint(c,w,h){
    let n=792;
    const random=()=>{n=(n*16807)%2147483647;return n/2147483647};
    c.save();
    c.clearRect(0,0,w,h);
    const gold=c.createLinearGradient(0,.15*h,w,.82*h);
    for(const [p,tone] of [[0,'#a85e24'],[.076,'#edb75c'],[.156,'#ffe7a4'],[.309,'#d99b42'],[.355,'#edb563'],[.603,'#fff2bb'],[.683,'#ffdb87'],[.778,'#e1a553'],[.921,'#ffe3a2'],[1,'#ae6925']]){
      gold.addColorStop(p,tone);
    }
    // Uneven torn edges, spattered leaf and the hairline border.
    const corners=[[.014,.06],[.24,.037],[.59,.04],[.992,.048],[.976,.95],[.81,.94],[.087,.97],[.006,.958]];
    c.fillStyle=gold;c.beginPath();
    for(let i=0;i<corners.length;i++){
      const [x,y]=corners[i],[a,b]=corners[(i+1)%corners.length];
      const steps=Math.ceil(Math.hypot((a-x)*w,(b-y)*h)/1.8);
      for(let j=0;j<steps;j++){
        const portion=j/steps;
        c.lineTo((x+(a-x)*portion)*w+(random()-.5)*h*.047,(y+(b-y)*portion)*h+(random()-.5)*h*.037);
      }
    }
    c.closePath();c.fill();
    c.save();c.clip();
    for(let i=0;i<224;i++){
      const x=w*random(),y=h*random(),s=(.015+random()*.356)*h;
      c.globalAlpha=.016+random()*.098;
      c.fillStyle=i%3?'#fffbd8':'#743603';
      c.beginPath();c.moveTo(x,y);c.lineTo(x+s*.88,y-s*.61);c.lineTo(x+s*random(),y+s*.87);c.closePath();c.fill();
    }
    for(let i=0;i<1842;i++){
      c.globalAlpha=.067+random()*.45;
      c.fillStyle=i%3?'#fff9c6':'#713609';
      const x=w*random(),y=h*random();
      c.fillRect(x,y,h*(.003+random()**6*.069),h*(.002+random()**5*.013));
    }
    c.globalAlpha=.65;c.lineWidth=max(.7,h*.006);
    c.strokeStyle='#8b4b12';c.strokeRect(.036*w,.148*h,.928*w,.704*h);
    c.strokeStyle='#fff9ce';c.strokeRect(.036*w,.154*h,.928*w,.704*h);
    c.restore();
    for(let i=0;i<218;i++){
      const x=w*random(),y=(i%2?.975:.025)*h;
      c.globalAlpha=.66;c.fillStyle=gold;
      c.fillRect(x,y,h*(.004+random()*.046),h*(.004+random()*.019));
    }
    c.restore();
  }
  function rub(c,ax,ay,bx,by,r){
    c.save();c.globalCompositeOperation='destination-out';c.strokeStyle=c.fillStyle='#000';
    c.lineCap=c.lineJoin='round';c.lineWidth=r*1.76;
    c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();
    c.beginPath();c.arc(bx,by,r*.88,0,2*PI);c.fill();
    const length=Math.hypot(ax-bx,ay-by);
    const k=max(1,Math.ceil(length/(r*.26)));
    for(let j=0;j<=k;j++){
      const x=ax+(bx-ax)*j/k,y=ay+(by-ay)*j/k;
      for(let i=0;i<8;i++){
        const angle=i*2.39,x1=x+cos(angle)*r*.865,y1=y+sin(angle)*r*.865;
        c.beginPath();c.arc(x1,y1,r*(.072+.102*Math.abs(sin(x1*.007+y1*.531))),0,2*PI);c.fill();
      }
    }
    c.restore();
  }
  function attach(box,media,effect=()=>{}){
    const button=box.querySelector('button'),text=box.querySelector('.afterword');
    const layer=button.querySelector('canvas');
    const tiles=new Set();
    let ctx=null,hold=null,state='empty',turn=0,skip=false;
    const point=(e,rect)=>{
      const w=button.clientWidth||rect.width||1,h=button.clientHeight||rect.height||1;
      const real=button.clientWidth&&button.clientHeight&&e.target===button&&Number.isFinite(e.offsetX)&&Number.isFinite(e.offsetY);
      const x=real?e.offsetX:e.clientX-rect.left,y=real?e.offsetY:e.clientY-rect.top;
      return [clamp(x/w),clamp(y/h),w,h];
    };
    function load(words){
      turn++;hold=null;tiles.clear();skip=false;
      box.classList.remove('rubbed','lifted','printed');
      text.textContent=words||'';
      state=words?'covered':'empty';
      box.hidden=!words;button.hidden=!words;
      text.removeAttribute('aria-hidden');
      if(!words)return;
      text.setAttribute('aria-hidden','true');
      if(!ctx&&window.CanvasRenderingContext2D){
        try{ctx=layer.getContext('2d')}catch{}
      }
      if(ctx?.createLinearGradient){
        paint(ctx,layer.width,layer.height);
        box.classList.add('printed');
      }else ctx=null;
    }
    function wipe(a,b){
      const [x,y,w,h]=b;
      const r=min(h*.482,w*.126);
      if(ctx){
        ctx.save();
        ctx.scale(layer.width/w,layer.height/h);
        rub(ctx,a[0]*w,a[1]*h,x*w,y*h,r);ctx.restore();
      }
      // Measure a tiny logical grid, never read pixels back from the GPU.
      const ax=a[0]*w,ay=a[1]*h,dx=x*w-ax,dy=y*h-ay;
      for(let i=0;i<36;i++)for(let j=0;j<12;j++){
        const qx=w*(i+.5)/36-ax,qy=h*(j+.5)/12-ay;
        const u=clamp((qx*dx+qy*dy)/(dx*dx+dy*dy||1));
        if((qx-u*dx)**2+(qy-u*dy)**2<r*r*.85)tiles.add(i+36*j);
      }
    }
    function reveal(manual=false){
      if(state!=='covered')return;
      state='opening';hold=null;
      const id=++turn;
      const rect=button.getBoundingClientRect();
      box.classList.add('rubbed');
      function finish(){
        if(id!==turn)return;
        const focus=document.activeElement===button;
        text.removeAttribute('aria-hidden');
        button.hidden=true;state='shown';
        box.classList.add('lifted');
        if(focus)text.focus({preventScroll:true});
        effect('reveal',rect.left+rect.width/2,rect.top+rect.height/2,rect.width);
      }
      if(!ctx||media.matches||!window.requestAnimationFrame)return finish();
      const start=performance.now(),w=rect.width||320,h=rect.height||80;
      if(!manual)effect('touch');
      const duration=manual?290:645;
      let prev=[0,.55];
      const frame=t=>{
        if(id!==turn)return;
        const p=clamp((t-start)/duration);
        const x=1-(1-p)**2,pt=[x,.5+sin(x*14)*.21,w,h];
        wipe(prev,pt);prev=pt;
        layer.style.opacity=String(1-p*p);
        if(p<1&&!media.matches)window.requestAnimationFrame(frame);else finish();
      };
      window.requestAnimationFrame(frame);
    }
    function drag(e){
      if(hold?.id!==e.pointerId||state!=='covered')return;
      const pt=point(e,hold.rect);
      if(!hold.moved&&Math.hypot((pt[0]-hold.start[0])*pt[2],(pt[1]-hold.start[1])*pt[3])<3)return;
      if(!ctx)return reveal(true);
      if(!hold.moved)effect('touch');
      hold.moved=true;
      box.classList.add('rubbed');
      wipe(hold.last,pt);hold.last=pt;
      effect('scratch',e.clientX,e.clientY,hold.rect.width);
      if(tiles.size>=155)reveal(true);
    }
    button.addEventListener('pointerdown',e=>{
      if(hold||state!=='covered'||e.button!==0||e.isPrimary===false)return;
      const rect=button.getBoundingClientRect(),at=point(e,rect);
      hold={id:e.pointerId,rect,start:at,last:at,moved:false};skip=false;
      try{button.setPointerCapture(e.pointerId)}catch{}
    });
    button.addEventListener('pointermove',drag);
    button.addEventListener('pointerup',e=>{
      if(hold?.id!==e.pointerId)return;
      const hand=hold;
      drag(e);skip=hand.moved;hold=null;
    });
    function cancel(e){if(!e||hold?.id===e.pointerId)hold=null}
    for(const name of ['pointercancel','lostpointercapture'])button.addEventListener(name,cancel);
    button.addEventListener('click',e=>{
      if(skip&&e.detail){skip=false;return}
      reveal();
    });
    window.addEventListener('blur',()=>cancel());
    return {
      load(words){layer.style.removeProperty('opacity');load(words)},
      clear(){load('')}
    };
  }
  return {paint,rub,attach};
}

export const foilStyle=
`
.gold-note{position:relative;display:grid;align-items:center;justify-items:stretch;width:100%;margin:1.04em auto .06em;isolation:isolate;color:var(--gold-ink,#6c1a28)}
.gold-note[hidden],.gold-note button[hidden]{display:none!important}
.gold-note .afterword{display:block;width:100%;max-width:100%;padding:.69em 8%;text-align:center;overflow-wrap:anywhere;white-space:pre-wrap;outline-offset:7px;font:600 clamp(1.38rem,3svh,1.67rem)/1.15 var(--gold-font,Cormorant),Georgia,serif;text-wrap:balance}
.gold-note button{display:grid;align-items:center;justify-items:center;position:absolute;inset:0;cursor:pointer;touch-action:none;width:100%;height:100%;font:600 clamp(.91rem,1.8svh,1rem)/1.5 Manrope,sans-serif;letter-spacing:0;border:0;background:linear-gradient(112deg,#ebb860,#fff0ac 34%,#f7be65 71%,#ffebad);padding:0;color:#542505;overflow:hidden;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.gold-note.printed button{background:transparent}
.gold-note button:focus-visible{outline:2px solid currentColor;outline-offset:5px}
.gold-note button span{position:relative;display:flex;align-items:center;justify-content:center;gap:.84em;pointer-events:none;z-index:1;transition:opacity .15s}
.gold-note button span::before,.gold-note button span::after{content:"✦";font-size:.87em}
.gold-note button::after{content:"";position:absolute;inset:9% 2.5%;pointer-events:none;background:linear-gradient(105deg,transparent 31%,#fffbddbe,transparent 67%);transform:translateX(-150%);animation:foil-sheen 4.7s ease-in-out infinite;mix-blend-mode:screen}
.gold-note button canvas{position:absolute;inset:0!important;width:100%!important;height:100%!important;pointer-events:none;display:block!important;z-index:0}
.gold-note.rubbed button::after,.gold-note.rubbed button span{animation:none;opacity:0}
.gold-note.lifted .afterword{animation:delight .56s ease-out both}
@keyframes foil-sheen{0%,36%{transform:translateX(-140%)}69%,100%{transform:translateX(140%)}}
@keyframes delight{0%{transform:scale(.958);filter:blur(.6px)}50%{transform:scale(1.045);filter:blur(0)}100%{transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.gold-note button::after,.gold-note.lifted .afterword{animation:none}.gold-note button span{transition:none}}
`;
