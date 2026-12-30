// A small, dependency-free 3D paper stage. The site, portable letter and film
// share this projection. Each wing is hinged at the paper's central crease.
export function makeFlight(c) {
  const {sin,cos,PI,pow,abs,min,max,sqrt} = Math;
  const tau = 2*PI;
  const cap = x => min(1,max(0,x));
  const mix = (x,y,k) => x+(y-x)*k;
  const smooth = (a,b,x) => { const t=cap((x-a)/(b-a)); return t*t*(3-2*t) };
  const fract = x => x-Math.floor(x);
  const noise = k => fract(sin(791*k+13.142)*18735.07);
  const dust = Array.from({length:156}, (_,i) => [noise(i+2),noise(2*i+12),noise(3*i+317),noise(2*i+135),noise(i+521)]);
  const paper = [
    // The points in front of the centre form the forewing. Each valley is
    // depressed slightly, so that its two faces catch the light separately.
    [.023,-.235,.015], [.27,-.55,.058],[.99,-.887,.118],[.825,-.23,-.026],
    [.47,.032,.081], [.71,.285,.054], [.406,.672,.092],[.108,.514,.008],
    [.026,.22,.036],[.038,.017,0],[.50,-.405,-.07],[.272,.275,-.105],
    [.792,-.405,.014],[.781,-.063,.078],[.227,.34,.097]
  ];
  const triangles = [
    [0,1,2,1],[0,2,10,.63],[0,10,9,.39],[10,2,12,.91],[9,10,12,.78],[9,12,3,.43],[3,13,4,1],
    [9,3,4,.65],[9,4,11,.42],[4,5,11,.95],[11,5,6,.68],[11,6,14,.32],[14,6,7,.89],[11,14,7,.85],
    [8,11,7,.56],[9,11,8,.95]
  ];
  const lit = Array.from({length:129},(_,i) => {
    const t=i/128;
    const r=mix(133,255,min(1,t*1.52)), g=mix(54,245,t), b=mix(15,203,pow(t,1.42));
    return 'rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')';
  });
  const point=(x,y,r,color) => {
    c.fillStyle=color;
    c.beginPath(); c.arc(x,y,r,0,tau); c.fill();
  };
  function light(x,y,r,alpha,hot=false) {
    if(r<=0 || alpha<=0) return;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,hot?'#fffbd9':'#ffb84e');
    g.addColorStop(.21,hot?'#ffcd79ba':'#ffa94692');
    g.addColorStop(1,'#ff994900');
    const before=c.globalAlpha;
    c.globalAlpha=before*cap(alpha);
    c.fillStyle=g;
    c.fillRect(x-r,y-r,2*r,2*r);
    c.globalAlpha=before;
  }
  function star(x,y,r,strength,angle=0) {
    if(strength<=.005 || r<=0) return;
    c.save(); c.globalAlpha*=cap(strength); c.translate(x,y); c.rotate(angle);
    light(0,0,r*1.55,.57,true);
    c.fillStyle='#fffae4'; c.beginPath(); c.moveTo(0,-r);
    const v=.092*r;
    c.quadraticCurveTo(v,-v,r*.74,0); c.quadraticCurveTo(v,v,0,r);
    c.quadraticCurveTo(-v,v,-r*.74,0); c.quadraticCurveTo(-v,-v,0,-r);
    c.fill(); c.restore();
  }
  function moth(x,y,size,az,bank,pitch,wing,alpha=1) {
    if(size<1 || alpha<.004)return;
    const ya=cos(bank),yb=sin(bank),ca=cos(pitch),cb=sin(pitch);
    function project(a,b,z) {
      const px=ya*a-yb*z, z0=yb*a+ya*z,py=ca*b+cb*z0,pz=ca*z0-cb*b;
      const k=3.82/(3.82-pz);
      return [px*k,py*k,pz];
    }
    const parts=[];
    for(const side of [-1,1]) {
      const w=wing+side*.022;
      const cw=cos(w),sw=sin(w);
      const points=paper.map(([u,v,f]) => project(side*(cw*u-sw*f),v,sw*u+cw*f));
      for(const [a,b,d,tone] of triangles){
        const A=points[a],B=points[b],D=points[d];
        const e0=B[0]-A[0], e1=B[1]-A[1], e2=B[2]-A[2],
              f0=D[0]-A[0], f1=D[1]-A[1], f2=D[2]-A[2];
        const nx=e1*f2-e2*f1,ny=e2*f0-e0*f2,nz=e0*f1-e1*f0;
        const face=(-nx*.45-ny*.56+nz*.69)/(sqrt(nx*nx+ny*ny+nz*nz)||1);
        const sheen=.29*abs(face)+.16*pow(abs(face),15);
        const idx=Math.round(128*cap(.038+.64*tone+sheen+.076*side*yb));
        parts.push([A,B,D,(A[2]+B[2]+D[2])/3,idx]);
      }
    }
    parts.sort((p,q)=>p[3]-q[3]);
    c.save();
    c.globalAlpha*=cap(alpha); c.translate(x,y); c.rotate(az); c.scale(size,size);
    light(0,0,1.42,.09);
    c.lineJoin='round';
    c.lineWidth=min(.023,.66/size);
    for(const [a,b,d,,idx] of parts){
      c.beginPath(); c.moveTo(a[0],a[1]); c.lineTo(b[0],b[1]); c.lineTo(d[0],d[1]); c.closePath();
      c.fillStyle=c.strokeStyle=lit[idx];
      c.fill(); c.stroke();
    }
    // A slim spine, two cut paper feelers and gold leaf at the wing tips.
    const head=project(0,-.298,.107),tail=project(0,.35,.03),mid=project(0,0,.098);
    c.lineWidth=.043; c.strokeStyle='#7d401a';
    c.beginPath(); c.moveTo(head[0],head[1]); c.lineTo(mid[0],mid[1]); c.lineTo(tail[0],tail[1]); c.stroke();
    c.lineWidth=.015; c.strokeStyle='#fff0c2';
    c.beginPath(); c.moveTo(head[0],head[1]); c.lineTo(tail[0],tail[1]); c.stroke();
    for(const side of [-1,1]){
      const tip=project(.188*side,-.701,.138);
      c.lineWidth=.012; c.beginPath(); c.moveTo(head[0],head[1]);
      c.quadraticCurveTo(head[0]+side*.023,head[1]-.26,tip[0],tip[1]); c.stroke();
      point(tip[0],tip[1],.018,'#ffdfaa');
    }
    c.restore();
  }
  function fly(u,ox,oy,w,h,k,span,kind,t){
    const j=dust[k],s=k%2?-1:1;
    const time=(u-.27*j[2])/(.69+j[3]*.27);
    if(time<0 || time>1)return;
    const rise=sin(min(1,time)*PI*.98);
    const x=ox+s*(w*(.36+j[1]*.45)*pow(time,1.32)+rise*span*.15*sin(8*time+j[0]*9));
    const y=oy-h*((.14+j[3]*.19)*rise+(.02+j[0]*.78)*time)+span*.06*sin(time*13+k)*rise;
    const radius=span*(.021+j[4]*.056)*(.4+time*(k%4===0?2.45:.93));
    const power=smooth(0,.14,time)*(1-smooth(.71,1,time));
    const phase=t*(14+j[4]*9)+2*k+.4*sin(11*time);
    moth(x,y,radius,s*(.42+.76*time+.35*sin(time*12+k)),s*.66*sin(6.6*time+1),.29+.17*cos(8*time),.65+.65*sin(phase),power);
    if(k%2===0)star(x+s*radius*.4,y+radius*.24,radius*.21,power*(.5+.45*cos(phase)),.1);
  }
  // Loose flakes orbit the message, trace a heart and then fall away.
  function wish(now,x,y,w,h,span) {
    if(now<0 || now>=3.075)return;
    const r=min(span*.295,w*.29,h*.245);
    const into=smooth(0,.889,now),release=smooth(1.37,3.051,now);
    const pulse=1+.069*pow(sin(now*5.31),6);
    c.save();
    for(let i=0;i<dust.length;i++){
      const [a,b,d,f,z]=dust[i],u=cap((now-d*.23)/2.759);
      if(u<=0||u>=1)continue;
      const spin=tau*i/dust.length+(1-into)*.67+(a-.5)*.064;
      const heartX=sin(spin)**3;
      const heartY=(-13*cos(spin)+5*cos(2*spin)+2*cos(3*spin)+cos(4*spin))/16;
      const reach=1-(1-smooth(0,.81,now-d*.21))**1.59;
      const rad=r*reach*(pulse+.101*(f-.5)+release*.43);
      const px=x+(i%2?-1:1)*span*(1-reach)*z*.5+heartX*rad+release*r*(b-.5);
      const py=y+(1-reach)*r*(z-.5)*.54+heartY*rad+r*release*(2*z-.781-1.11*cos(spin));
      const size=(.0027+.0049*a*a)*span;
      const alpha=cap(8*u)*(.61+.39*abs(sin(tau*b+5.62*now)))*(1-smooth(.53,.98,u));
      c.save();c.globalAlpha*=alpha;
      if(i%11===1)star(px,py,size*4.68,.88,now*.67+z);
      if(i%3===0)light(px,py,size*5,.55,true);
      c.fillStyle=lit[19+Math.round(63*abs(sin(5.3*now+d*tau)))];
      c.translate(px,py);c.rotate(spin+now*(2+b*4));
      c.fillRect(-size*.61,-size,size*1.22,size*2.35);c.restore();
    }
    const show=smooth(.14,.66,now)*(1-smooth(1.69,2.63,now));
    for(const dir of [-1,1]){
      const phase=dir*.41+4.132*now;
      const ox=x+dir*r*(.91*into+.178*sin(phase)+release*1.2);
      const oy=y-r*(.559*into+.127*cos(phase)+release*1.76);
      moth(ox,oy,r*.137,dir*.527+.235*cos(phase),.36*dir,.31,.61+.537*cos(13.6*now+dir*2),show);
    }
    c.restore();
  }
  function explosion(now,x,y,w,h,span,kind,mobile) {
    if(kind==='wish')return wish(now,x,y,w,h,span);
    const stamp=kind==='press', swipe=kind==='change', hatch=kind==='open';
    if(now<0 || now>2.65)return;
    const sparkle=pow(1-cap(now/.55),2);
    light(x,y,span*(.15+.46*min(1,now*3.4)),sparkle*.86,true);
    star(x,y,span*(.09+.26*min(1,now*3)),sparkle*.86,.4*now-.27);
    if(!swipe && now<.46) {
      const u=cap(now/.46);
      c.save(); c.globalAlpha=.66*(1-u)**2;
      c.beginPath(); c.ellipse(x,y,span*(.086+.64*u),span*(.081+.55*u),-.2,0,tau);
      c.strokeStyle='#ffdc97'; c.lineWidth=span*(.0032-.003*u); c.stroke(); c.restore();
    }
    const flakes=mobile?80:dust.length;
    for(let i=0;i<flakes;i++) {
      const [a,b,d,e,f]=dust[i],u=(now-.16*e)/(.6+b*(hatch?1.39:1.04));
      if(u<=0 || u>1)continue;
      const local=1-(1-u)**(1.3+2*d);
      const rad=span*((swipe?.1:.07)+local*(.145+.77*f))*(stamp?.82:1);
      const angle=tau*a+.24*u*sin(8*u+i);
      const px=x+rad*cos(angle),py=y+rad*sin(angle)*.78-span*.28*u+span*u*u*(hatch?.063:.56);
      const size=span*(.00088+d*d*.0034)*(1-.38*u);
      const alpha=cap(8*u)*cap(1.9*(1-u))*(.34+.66*abs(sin(i+u*5)));
      if(i%11===1)star(px,py,size*4.8,alpha,angle+u*3);
      else {
        c.save(); c.globalAlpha=alpha;
        if(i%4===1)light(px,py,size*5,.57,true);
        c.translate(px,py);c.rotate(angle+u*(8+9*f));
        c.fillStyle=lit[63+Math.floor(65*abs(cos(e+u*11)))];
        c.fillRect(-size*.56,-size*1.29,size*(.23+abs(cos(17*u+e))),size*2.5);
        c.restore();
      }
    }
    const count=mobile?(hatch?5:3):(hatch?11:stamp?6:3);
    for(let k=0;k<count;k++)fly(now/(hatch?2.48:1.93),x,y,w,h,k,span,kind,now);
  }
  function meteor(w,h,t){
    const q=(t-1.09)/.86;
    if(q<=0||q>=1)return;
    const a=sin(PI*q),u=.81*q+.19*smooth(0,1,q);
    const x=(.94-.73*u)*w,y=(.017+.152*u)*h;
    const len=.36*w*a,k=min(1.38,w/810+.49);
    c.save();c.translate(x,y);c.rotate(Math.atan2(.152*h,-.73*w));c.globalAlpha*=a*.89;
    const tail=c.createLinearGradient(-len,0,0,0);
    tail.addColorStop(0,'#ffb34100');tail.addColorStop(.58,'#ffdd8766');tail.addColorStop(1,'#fffae8');
    c.strokeStyle=tail;c.lineWidth=k*1.5;
    c.beginPath();c.moveTo(-len,0);c.lineTo(0,0);c.stroke();
    for(let i=0;i<21;i++){
      const [d,b,z]=dust[i+51];
      point(-d*len,(b-.5)*8*d*k,k*z*.84,'#ffdfab');
    }
    star(0,0,10*k*a,.94,.33);
    c.restore();
  }
  function play({width:w,height:h,time:t,span,x=w/2,y=h*.56,windX=0,windY=0,perch=false,ambient=true,move=0,landing=1,
                 burst=[],trail=[],clear=true,night=false,mobile=false}) {
    c.save();
    if(clear)c.clearRect(0,0,w,h);
    const scale=min(w,h);
    if(ambient) {
      const n=mobile?36:w>740?106:63;
      for(let j=0;j<n;j++){
        const [u,v,z,d,a]=dust[j];
        const px=w*(u+.045*sin(t*.4+d*tau))-(.035+z*.035)*span*windX;
        const py=h*(fract(v+.021*cos(1.45*u+t*.53)-t*.013*(a+.43)))-(.05+z*.06)*span*windY;
        const flicker=.54+.43*sin(t*(.7+1.52*d)+53*j);
        if(perch && abs(px-x)<span*.46 && abs(py-y)<span*.26) continue;
        const r=(.82+.57*z)*(.59+scale*.00082);
        if(j%13===1)star(px,py,r*4.9,flicker*.85,t*.11);
        else {
          c.save(); c.globalAlpha=flicker*(.52+.46*d);
          if(j%3!==0)light(px,py,r*5,.44,true);
          point(px,py,r*.84,'#ffe7a4');c.restore();
        }
      }
    }
    if(perch) {
      const a=cap(move),flutter=sin(a*PI);
      const far=pow(1-cap(landing),2.65), bank=1-smooth(.09,.83,landing);
      const bx=x+span*(.471+.245*flutter+.061*sin(t*4)*flutter-.56*far-.20*bank*sin(6.6*landing));
      const by=y-span*(.342+.018*abs(sin(t*.83))+.22*sin(a*PI)+.061*sin(a*tau*2)-.43*far+.052*bank*sin(8.7*landing));
      const size=span*(.074+.014*flutter+.241*far);
      const wing=.56+.12*cos(t*2.84)+.21*pow(.5+.5*sin(t*2.7),6)*cos(t*14)+(flutter+bank)*.6*sin(t*18);
      moth(bx,by,size,-.32+.14*sin(t*.75)+1.2*sin(a*tau)+bank*(.5-1.09*cos(7*landing)),.39+flutter*.4-.64*far,.26,wing);
      star(bx-size*.63,by-size*.48,size*.32,pow(.5+.5*sin(t*2.6),9),.12);
      const ax=x-span*(.558+.03*sin(t*.92)), ay=y+span*(.222+.059*sin(t*1.85));
      moth(ax,ay,.039*span,.55+.42*cos(t*1.6),-.41,.6,.54+.62*sin(t*9.58),.88);
      const focus=pow(.5+.5*cos(t*1.94),11);
      star(x+span*.064,y+span*.025,span*.034,focus,.31);
    }
    if(night) {
      const open=burst.find(e=>e.kind==='open');
      if(open)meteor(w,h,t-open.t);
      else if(perch)meteor(w,h,(t+4.67)%11);
    }
    for(const e of trail){
      const life=(t-e.t)/.86;
      if(life<0||life>1)continue;
      const a=(1-life)**2,px=e.x+sin(7*life+e.x)*4*life,py=e.y-22*life+sin(e.y)*life*24;
      star(px,py,e.r*(1-.5*life),a,life*1.4);
    }
    for(const e of burst)explosion(t-e.t,e.x,e.y,w,h,e.span||span,e.kind,mobile);
    c.restore();
  }
  return {play,moth,star,light};
}
