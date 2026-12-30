// Original demo note and a hand-lettered vector signature. These samples
// are also replayed through the site's real pen input while exporting a gift.
export const shootingStar={
  paper:'midnight',wax:'gold',cord:true,flower:false,
  greeting:'Знаешь, что я загадала?',
  body:['Пока все смотрели на падающую звезду, я смотрела на тебя.\n\nИ впервые за много лет мне не пришлось ничего загадывать.'],
  secret:'Я люблю тебя.',signature:''
};
// Cubic pen curves for "Аня", sampled at roughly equal arc length.
const starPaths=[
  [[43,62],[29,63,38,86,57,79],[82,70,88,21,128,14],[143,11,117,51,114,65],[111,80,121,80,133,66]],
  [[78,52],[85,47,114,46,133,45]],
  [[129,69],[138,62,151,35,147,50],[143,60,126,91,144,63],[152,50,154,56,158,56],[164,56,167,43,166,43],[158,58,150,84,171,66],[180,59,190,43,201,43],[213,45,174,64,172,54],[174,47,185,44,199,44],[188,51,180,66,170,75],[182,58,195,45,202,41],[198,52,182,75,202,65],[211,59,217,50,228,48]],
  [[58,96],[128,80,197,72,303,55],[332,51,316,61,239,83]]
];
shootingStar.lines=starPaths.map((path,num)=>{
  let [x0,y0]=path[0];
  const pts=[[x0,y0,1.56]];
  for(const [x1,y1,x2,y2,x3,y3] of path.slice(1)){
    for(let i=1;i<=88;i++){
      const u=i/88,r=1-u;
      const x=x0*r**3+3*x1*r*r*u+3*x2*r*u*u+x3*u**3;
      const y=y0*r**3+3*y1*r*r*u+3*y2*r*u*u+y3*u**3;
      const last=pts.at(-1),d=Math.hypot(x-last[0],y-last[1]);
      if(d<2.5&&i<88)continue;
      pts.push([+x.toFixed(2),+y.toFixed(2),Math.min(3.21,Math.max(1.11,2+(y-last[1])*.36-(num===3?.79:0)))]);
    }
    x0=x3;y0=y3;
  }
  return pts;
});
