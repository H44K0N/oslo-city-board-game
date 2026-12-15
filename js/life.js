'use strict';
// The miniature city is cosmetic. Street traffic uses the same world axes as the lots.
window.OsloLife=(()=>{
 const tau=2*Math.PI,{sin,cos,abs}=Math;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let light=0, rain=0,snow=0,phase=0;
 const paint=['#df6151','#ffce54','#ae8dca','#56567c','#4fab93','#3889bd'];
 function tram(t){
  // Braking, a short dwell at the platform, then acceleration.
  const span=18,period=9.9,x=t%period,lap=Math.floor(t/period);
  const eased=x<1.8?0:x<2.8?.5*(x-1.8)**2:x<8.9?x-2.3:7.1-.5*(9.9-x)**2;
  return span*(lap+eased/7.1)
 }
 function pedestrian(e,i,n){
  const {add,ink,tm,stand,ctx:g,ellipse,quay,rand}=e;
  const t=reduced.matches?0:tm, cop=i===1||i===7, drunk=i===9||i===19;
  const f=t*(.47+.17*rand(n*4+i))+n*3+i*11;
  const u=i+(cop?.15:.30)*sin(f),dir=cos(f)>0?1:-1,r=30.47+n*.28;
  const skin=['#f3ac7b','#9e573b','#eca279','#6c392c'][i%4],coat=cop?'#353d5d':paint[(i+3*n)%paint.length];
  add(quay(u,r),(x,y,z)=>{
   if(z<8)return;
   const b=sin(f*12)*.16;
   g.save();stand(u,r);g.scale(dir,1);
   ellipse(0,0,.27,.07,'#25152c48');
   g.strokeStyle=ink;g.lineWidth=.106;g.lineCap='round';
   for(let k of [-1,1]){
    g.beginPath();g.moveTo(.08*k,-.51);g.lineTo(k*(.08+b),-.05);g.lineTo(k*(.08+b)+.08,-.05);g.stroke()
   }
   g.translate(0,-.47-abs(b)*.26);g.rotate(drunk?.28*sin(5*f):.05);
   g.lineWidth=.04;
   g.fillStyle=coat;g.fillRect(-.17,-.55,.34,.55);g.strokeRect(-.17,-.55,.34,.55);
   if(cop){g.fillStyle='#dfff5d';g.fillRect(-.17,-.3,.34,.11)}
   g.beginPath();g.moveTo(-.05,-.45);g.lineTo(drunk?.24:-b*1.4,drunk?-.32:-.04);
   g.lineWidth=.102;g.stroke();
   if(drunk){g.fillStyle='#347158';g.fillRect(.2,-.6,.11,.32);g.fillRect(.23,-.68,.05,.11)}
   ellipse(.01,-.74,.207,.246,skin,ink,.042);
   ellipse(.045,-.893,.245,.11,cop?'#485784':ink,ink,.032);
   ellipse(.146,-.73,.025,.04,ink);
   if(cop){g.fillStyle=e.yellow;g.fillRect(.06,-.913,.08,.06)}
   g.restore()
  },1)
 }
 function car(e,i){
  const {tm,ink,add,quay,cam,poly,road}=e;
  const k=sin((reduced.matches?0:tm)*.32+i);
  const u=i+.236*k,dir=road(u),o=quay(u,29.31),gold=i===20;
  add(o,(x,y,z)=>{
   if(z<5)return;
   const f=(a,b,h)=>[o[0]+dir.c*a+dir.s*b,o[1]-dir.s*a+dir.c*b,h];
   const w=dir.s*(cam.x-o[0])+dir.c*(cam.z-o[1])>0?1:-1;
   const end=dir.c*(cam.x-o[0])-dir.s*(cam.z-o[1])>0?1:-1;
   const box=(l,d,h,H,color,top)=>{
    const face=(a,b,c,q,col)=>poly([a,b,c,q],col,ink,Math.min(z*.04,1.7));
    face(f(-l,d*w,h),f(l,d*w,h),f(l,d*w,H),f(-l,d*w,H),color);
    face(f(l*end,-d,h),f(l*end,d,h),f(l*end,d,H),f(l*end,-d,H),color);
    face(f(-l,-d,H),f(-l,d,H),f(l,d,H),f(l,-d,H),top);
   };
   const enamel=gold?'#fff5da':'#394559';
   box(1.59,.67,.16,.57,enamel,gold?'#ffdfa0':'#65717e');
   box(.86,.59,.57,1,'#7599ad',enamel);
   for(let side of [-1,1]){
    const a=side*1.04;
    const wheel=(r,col)=>poly(Array.from({length:12},(_,j)=>f(a+r*cos(tau*j/12),.68*w,.27+r*sin(tau*j/12))),col,null);
    wheel(.297,ink);wheel(.136,gold?'#eebc50':'#e2e5ee')
   }
   for(let b of [-.51,.3])poly([f(1.6*end,b,.27),f(1.6*end,b+.21,.27),f(1.6*end,b+.21,.42),f(1.6*end,b,.42)],end>0?'#fff5a7':'#ff5644',null)
  },2.1)
 }
 // Parked across the arrest corner. The suspension rocks, the blue
 // light sweeps the paving and the patrol pulls out on an arrest.
 function patrol(e,i,v){
  const {cam,poly,quay,clamp,ink}=e;
  const t=reduced.matches?0:e.tm,go=reduced.matches?0:v.arrest||0;
  const turn=go*go*(3-2*go),roll=.43*sin(t*1.48)+1.45*sin(turn*Math.PI);
  const spring=.052*sin(5*t)+.1*sin(go*21);
  const anchor=quay(i,24.1,0,roll-.46);
  e.add(anchor,(x,y,px)=>{
   const dir=e.road(i),dx=cam.x-anchor[0],dz=cam.z-anchor[1];
   const side=dx*dir.s+dz*dir.c>0?1:-1,end=dx*dir.c-dz*dir.s>0?1:-1;
   const l=clamp(px*.05,.75,3),blue='#174d99',lime='#e9fa42',white='#fffdeb';
   const p=(a,b,h)=>[anchor[0]+dir.c*a+dir.s*b,anchor[1]-dir.s*a+dir.c*b,h];
   const face=(points,c,line=ink,w=l)=>poly(points.map(pt=>p(...pt)),c,line,w);
   const strip=(a,b,y,h,z,c,line=null)=>face([[a,z,y],[b,z,y],[b,z,h],[a,z,h]],c,line);
   const block=(a,b,d,y,h,c,top)=>{
    const k=end>0?b:a;
    face([[k,-d,y],[k,d,y],[k,d,h],[k,-d,h]],c);
    strip(a,b,y,h,side*d,c,ink);
    face([[a,-d,h],[b,-d,h],[b,d,h],[a,d,h]],top)
   };
   const rim=(a,z,r,c,phase=0)=>face(Array.from({length:12},(_,j)=>{
    const ang=j*tau/12+phase;return [a+r*cos(ang),z,.49+r*sin(ang)]
   }),c,null);
   face([[-2.83,-1.2,.05],[2.8,-1.18,.05],[2.92,1.07,.05],[-2.74,1.24,.05]],'#45273b50',null);
   const sweep=sin(4.7*t),pulse=sin(t*6.7);
   if(!reduced.matches)for(const k of [-1,1]){
    const a=1.2*sweep+k*.7;
    face([[0,0,.07],[a-1.2,2*k,.07],[a+1.2,2*k,.07]],'#37caff75',null)
   }
   // High-visibility livery, deliberately crooked wheel arches and bumpers.
   const h=1.14+spring,d=1.02*side;
   block(-2.66,2.66,1,.31,h,white,white);
   block(-2.76,2.76,1.04,.29,.5+spring,blue,'#2c4167');
   strip(-2.65,2.65,h-.49,h-.09,d,blue);
   for(let j=0;j<7;j++)strip(-2.63+.76*j,-2.26+.76*j,h-.46,h-.12,d,lime);
   for(const k of [-1,1]){
    const a=1.77*k;
    rim(a,side*1.07,.49,ink);rim(a,side*1.08,.26,'#abc6d7');
    if(px>10){
     const theta=-roll/.49;
     face([[a-.18*cos(theta),side*1.09,.49-.18*sin(theta)],[a+.18*cos(theta),side*1.09,.49+.18*sin(theta)]],null,ink,l*.78)
    }
    const z=k*.69;
    face([[end*2.67,z-.21,h-.38],[end*2.67,z+.21,h-.38],[end*2.67,z+.21,h-.1],[end*2.67,z-.21,h-.1]],end>0?'#fff390':'#f44848')
   }
   // Tapered cabin, two panes and a visor.
   const roof=h+1.08,glass='#72bed8',a=end>0?1.63:-2.16,b=end>0?.94:-1.82;
   face([[a,-.98,h],[a,.98,h],[b,.84,roof],[b,-.84,roof]],glass);
   face([[-2.16,.98*side,h],[1.63,.98*side,h],[.94,.84*side,roof],[-1.82,.84*side,roof]],blue);
   for(const [x0,x1,x2,x3] of [[-1.94,-.39,-.39,-1.69],[-.17,1.37,.82,-.17]]){
    face([[x0,.99*side,h+.12],[x1,.99*side,h+.12],[x2,.86*side,roof-.12],[x3,.86*side,roof-.12]],glass,ink,l*.64)
   }
   if(px>11){
    face([[-1.58,.97*side,h+.22],[-1.03,.87*side,roof-.24]],null,'#d6faff',l*1.6);
    face([[.37,.97*side,h+.25],[.76,.87*side,roof-.24]],null,'#d6faff',l*1.45)
   }
   block(-1.9,1.04,.88,roof-.04,roof+.08,white,white);
   block(-.99,.4,.47,roof+.09,roof+.23,ink,ink);
   for(const k of [-1,1]){
    const lit=k*pulse>0,xx=-.3+k*.36;
    block(xx-.31,xx+.31,.42,roof+.22,roof+.56,lit?'#008bea':'#2244b2',lit?'#c3ffff':'#409bff');
    if(lit&&!reduced.matches){
     const [sx,sy,depth]=e.screen(p(xx,0,roof+.55));
     if(depth<1)continue;
     const radius=clamp(px*.72,3,36)*abs(pulse);
     e.ellipse(sx,sy,radius,radius,'#71edff59');
     e.ellipse(sx,sy,radius*.33,radius*.33,'#edffff')
    }
   }
  },5)
 }
 function harbor(e,i){
  for(let j=0;j<3;j++){
   const t=(reduced.matches?0:e.tm)+i+5*j;
   const u=i+.46*cos(.32*t),r=32+1.7*sin(t*.32),y=3.6+.15*sin(2*t)+j*.52;
   e.add(e.quay(u,r,y),()=>{
    const wings=.28*sin(7*t);
    for(let side of [-1,1]){
     e.poly([e.quay(u,r,y),e.quay(u,r,y+.15,side*.34),e.quay(u,r+.11,y+wings,side*.61),e.quay(u,r+.14,y,side*.26)],e.paper,e.ink,1.1)
    }
   },.9)
  }
 }
 function draw(e,s,v={}){
  const seq=s.rollSeq||0;phase=(seq%18)/18;
  const dark=.5-.5*cos(phase*tau),wet=seq%15;
  const step=reduced.matches?1:.028;
  light+=(dark-light)*step;rain+=((wet>=4&&wet<=6?1:0)-rain)*step;snow+=((wet>=11&&wet<=13?1:0)-snow)*step;
  for(let i=0;i<e.N;i++){
   if(SQUARES[i].type==='gotojail')patrol(e,i,v);
   if([0,23,25].includes(i))harbor(e,i);
   if(i===18||i===20||i===27)car(e,i);
   if(e.camAmount<.86){
    if(![0,4,14,21,23,25].includes(i))pedestrian(e,i,0);
    if([1,6,9,11,19,22].includes(i))pedestrian(e,i,1)
   }
   if(light>.12&&e.camAmount<.72&&SQUARES[i].type!=='tip'){
    const u=i-.466;
    e.add(e.quay(u,25.91,1.94),(x,y,z)=>{
     if(z<10)return;
     const glow=e.ctx.createRadialGradient(x,y,0,x,y,z*1.24);
     glow.addColorStop(0,'#fff4b1e6');glow.addColorStop(1,'#ffb41d00');
     e.ctx.save();e.ctx.globalAlpha=light;e.ellipse(x,y,z*1.24,z*1.24,glow);e.ctx.restore()
    },1.3,-.8)
   }
  }
 }
 function weather(e){
  if(light+snow+rain<.02)return;
  const {ctx:g,W,H,tm}=e;
  g.save();
  const sky=g.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,'rgba(41,24,92,'+(.38*light+.16*rain)+')');
  sky.addColorStop(.7,'rgba(37,28,88,'+(.10*light+.06*rain)+')');
  sky.addColorStop(1,'rgba(253,160,99,'+(.05*light)+')');
  g.fillStyle=sky;g.fillRect(0,0,W,H);
  if((rain>.04||snow>.04)&&!reduced.matches){
   const wet=rain>snow;g.globalAlpha=wet?rain*.46:snow*.83;
   g.strokeStyle='#e2f1ff';g.fillStyle='#fff';g.lineWidth=1.22;
   g.beginPath();
   const count=Math.min(250,Math.ceil(W*H/6900));
   for(let i=0;i<count;i++){
    const dx=i*173.24,rate=wet?710:48;
    const y=(i*127.63+tm*(rate+(i%13)*rate*.045))%(H+22)-12;
    const x=(dx+W+sin(tm*1.4+i)*12+(wet?y*.23:tm*14))%W;
    if(wet){g.moveTo(x,y);g.lineTo(x+2.6,y+11)}
    else{g.moveTo(x,y);g.arc(x,y,1+i%4*.47,0,tau)}
   }
   if(wet)g.stroke();else g.fill()
  }
  g.restore()
 }
 function pose(a){return Social.pose(a)}
 function emote(e,a,v,{x,y,z,scale}){
  const r=pose(a);if(!r||scale<.16)return;
  const g=e.ctx,beat=r.beat,step=(beat/1.35)%1;
  g.save();
  if(r.gesture==='slipper'){
   const handed=x>e.W*.63?-1:1;
   g.translate(x+handed*(38+step*113),y-scale*122-54*sin(step*Math.PI));g.rotate(beat*11);
   g.scale(.8,.8);
   e.ellipse(0,0,11,24,'#f5b75a',e.ink,2.5);
   e.roundBox(-12,-13,24,15,4,'#d64f51',e.ink,2.5)
  }else{
   const glyph=({dance:'♫',taunt:'HA!',cry:'☂',sleep:'Z z',victory:'★'})[r.gesture];
   g.translate(x+scale*66,y-152*scale-8*sin(beat*7));g.rotate(.16*cos(beat*9));
   e.label(glyph,0,0,Math.min(37,15+scale*16),e.yellow,e.ink,4)
  }
  g.restore()
 }
 return {draw,weather,tram,pose,emote}
})();
