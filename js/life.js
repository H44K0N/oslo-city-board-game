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
 function draw(e,s){
  const seq=s.rollSeq||0;phase=(seq%18)/18;
  const dark=.5-.5*cos(phase*tau),wet=seq%15;
  const step=reduced.matches?1:.028;
  light+=(dark-light)*step;rain+=((wet>=4&&wet<=6?1:0)-rain)*step;snow+=((wet>=11&&wet<=13?1:0)-snow)*step;
  for(let i=0;i<e.N;i++){
   if([0,23,25].includes(i))harbor(e,i);
   if(i===18||i===20||i===27)car(e,i);
   if(e.camAmount<.86){
    if(![0,4,14,21,23,25].includes(i))pedestrian(e,i,0);
    if([1,6,9,11,19,22].includes(i))pedestrian(e,i,1)
   }
   if(light>.12&&e.camAmount<.72){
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
