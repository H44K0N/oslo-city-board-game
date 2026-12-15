// World-space board renderer. All positions are fractional indices into SQUARES.
// Camera state is local: the simulation never depends on frames or artwork.
(() => {
'use strict';
const N = SQUARES.length, TAU = Math.PI*2, sector = TAU / N, R = 43;
const sin = Math.sin, cos = Math.cos;
const clamp = (n,a=0,b=1) => Math.min(b, Math.max(a,n));
const mix = (a,b,t) => a + (b-a)*t;
const wrap = a => (a%N+N)%N;
const ink = '#191829', paper = '#fff6db', yellow = '#ffca37';
const other = {start:'#4aceaf', park:'#83c955', tip:'#ffb726', tax:'#fc8670', jail:'#9eaed1', gotojail:'#fc654c', booze:'#ba89c9'};
const stripe = SQUARES.map(q => q.group ? GROUPS[q.group-1].color : other[q.type] || '#d2b787');
const canvas = document.getElementById('world');
const ctx = canvas.getContext('2d',{alpha:false});
let W,H,dpr,cam,tm=0,queue=[],camAmount=0,midY;
function size(){
  const w=canvas.clientWidth??innerWidth,h=canvas.clientHeight??innerHeight;
  const ratio=Math.min(devicePixelRatio||1,1.8,2200/w);
  if (!w || !h){W=H=0;return}
  if(w===W && h===H && dpr===ratio)return;
  W=w;H=h;dpr=ratio;
  canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.lineJoin='round';ctx.lineCap='round';
}
// The road follows four straight blocks joined by a quarter turn at each corner.
// A local frame is shared by pavement, signs, tracks, vehicles, shops and actors.
const STEP=9.6, SIDE=N/4, HALF=(SIDE-1)*STEP/2, BEND=STEP*.60, EDGE=HALF+BEND;
function road(u){
 const k=Math.floor((u+.5)/SIDE),v=u-k*SIDE,axis=k*Math.PI/2;
 let x=(v-SIDE*.5)*STEP,z=EDGE,a=axis;
 if(v<.5){
  const bend=(v-.5)*Math.PI/2;
  a+=bend;x=-HALF+BEND*sin(bend);z=HALF+BEND*cos(bend)
 }
 const c=cos(axis),s=sin(axis);
 return {x:x*c+z*s,z:z*c-x*s,c:cos(a),s:sin(a),a}
}
const at=(u,r=R,h=0,dx=0)=>{
 const t=road(u),d=r-R;
 return [t.x+t.s*d+t.c*dx,t.z+t.c*d-t.s*dx,h]
};
const quay=(u,r,y,dx)=>at(u,R-23+r,y,dx);
const rand=i=>{let k=sin(i*762.4863+1.22)*4138.472;return k-Math.floor(k)};
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const delta=(a,b)=>Math.atan2(sin(b-a),cos(b-a));
function aim(v){
 const m=camAmount,pan=m*m;
 const u=v.u??0,base=v.heading??(road(u).a+(v.off??.25)),target=v.mapYaw??0;
 // Carry only the change in bearing across frames. A whole lap at partial
 // zoom must not wind up a spare revolution when the player opens the map.
 let yaw=base+delta(base,target)*pan;
 if(cam&&!v.cut){
  yaw=cam.yaw+mix(delta(cam.base,base),delta(cam.target,target),cam.pan);
  if(pan>cam.pan)yaw+=delta(yaw,target)*(pan-cam.pan)/(1-cam.pan);
  if(pan<cam.pan)yaw+=delta(yaw,base)*(cam.pan-pan)/cam.pan
 }
 // One physical lens for the whole trip. Moving away lifts the lens and
 // draws the point of interest towards the harbour, without stretching X.
 const tilt=clamp(v.pitch??.35,.02,1.48);
 const pitch=mix(tilt,1.03+clamp(tilt-.72,-.4,.4)*.38,ease(m));
 const f=Math.min(H*1.23,W*1.12);
 const fit=Math.abs(cos(target))+Math.abs(sin(target));
 const dist=mix(v.dist??10.2,8*STEP*fit*f/Math.min(H*.746,W*.878),m**1.58);
 const tr=v.aimAt,p=tr?at(tr.from):at(u,v.r??R);
 if(tr){
  const q=at(tr.to);
  p[0]=mix(p[0],q[0],tr.t);p[1]=mix(p[1],q[1],tr.t)
 }
 const x=p[0]*(1-pan),z=p[1]*(1-pan);
 const c=cos(yaw),s=sin(yaw),a=cos(pitch),b=sin(pitch);
 midY=H*mix(.49,.419,pan);
 cam={x:x-dist*a*s,z:z-dist*a*c,y:(v.h??1.25)*(1-m)+dist*b,c,s,a,b,f,pitch,yaw,dist,base,target,pan};
}

function cameraPoint(p){
 let x=p[0]-cam.x,z=p[1]-cam.z,y=p[2]-cam.y,d=x*cam.s+z*cam.c;
 return [x*cam.c-z*cam.s,-y*cam.a-d*cam.b,d*cam.a-y*cam.b]
}
function project(q){return [W/2+cam.f*q[0]/q[2],midY+cam.f*q[1]/q[2],q[2]]}
function screen(p){return project(cameraPoint(p))}
function shape(q,col,edge=ink,l=1.6){
 ctx.beginPath();ctx.moveTo(q[0][0],q[0][1]);for(let i=1;i<q.length;i++)ctx.lineTo(q[i][0],q[i][1]);
 if(col){ctx.closePath();ctx.fillStyle=col;ctx.fill()}
 if(edge&&l>0){ctx.strokeStyle=edge;ctx.lineWidth=l;ctx.stroke()}
}
function poly(points,color,edge=ink,l=1.6){
 let q=points.map(cameraPoint);
 if(q.some(p=>p[2]<.32)){
  let out=[],a=q[q.length-1];
  for(let b of q){if((a[2]<.32)!=(b[2]<.32)){let f=(.32-a[2])/(b[2]-a[2]);out.push([mix(a[0],b[0],f),mix(a[1],b[1],f),.32])}if(b[2]>=.32)out.push(b);a=b}
  q=out;if(q.length<2)return;
 }
 q=q.map(project);
 if(q.every(p=>p[0]<-8)||q.every(p=>p[0]>W+8)||q.every(p=>p[1]<-8)||q.every(p=>p[1]>H+8))return;
 shape(q,color,edge,l)
}
function patch(u0,u1,r0,r1,fill,stroke=null,w=1.5,h=0,n=3){
 const a=[],b=[];
 for(let j=0;j<=n;j++){let u=mix(u0,u1,j/n);a.push(quay(u,r0,h));b.push(quay(u,r1,h))}
 poly(a.concat(b.reverse()),fill,stroke,w);
}
function ellipse(x,y,rx,ry,col,s,l=2){
 ctx.beginPath();ctx.ellipse(x,y,Math.abs(rx),Math.abs(ry),0,0,TAU);ctx.fillStyle=col;ctx.fill();
 if(s){ctx.lineWidth=l;ctx.strokeStyle=s;ctx.stroke()}
}
function roundBox(x,y,w,h,r,col,edge=ink,l=2.5){
 ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=col;ctx.fill();
 if(edge){ctx.lineWidth=l;ctx.strokeStyle=edge;ctx.stroke()}
}
function label(str,x,y,sz,col=ink,outline=null,l=3,limit=1000){
 ctx.font=sz<=22?'800 '+sz+'px Arial, sans-serif':sz+'px Impact, "Arial Black", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=col;
 if(outline){ctx.lineWidth=l;ctx.strokeStyle=outline;ctx.strokeText(str,x,y,limit)}
 ctx.fillText(str,x,y,limit)
}
function drawSky(){
 const h=midY-cam.f*Math.tan(cam.pitch),dy=Math.max(h,10);
 let sky=ctx.createLinearGradient(0,0,0,dy);sky.addColorStop(0,'#64c9ed');sky.addColorStop(1,'#ffe9bf');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 if(h < -80){ctx.fillStyle='#a7d8dd';ctx.fillRect(0,0,W,H);return}
 let scale=cam.f/800;
 for(let i=-8;i<12;i++){
  let j=Math.floor(cam.yaw/.39)+i,x=W/2+(j*.39-cam.yaw)*cam.f+sin(tm*.04+j)*40,y=h-(90+145*rand(j))*scale;
  if(x<-250||x>W+250)continue;
  for(let k=0;k<4;k++)ellipse(x+(k-1.5)*36*scale,y+Math.abs(1.5-k)*9*scale,(35+15*rand(j+k))*scale,(26+10*rand(j-k))*scale,'#fff9e2');
 }
 const bank=[[0,H+1]];for(let n=-1;n<=W/15+1;n++){let x=n*15,u=x/cam.f+cam.yaw;bank.push([x,h-(32+22*sin(5*u)+14*cos(11*u))*scale])}
 bank.push([W+2,H+1]);shape(bank,'#8eb69e','#526478',1.8);
 for(let i=-16;i<20;i++){
  let k=Math.floor(cam.yaw/.068)+i,x=W/2+(k*.068-cam.yaw)*cam.f,y=h-(24+40*rand(k+55))*scale;
  if(x < -90 || x>W+70)continue;
  ctx.fillStyle=['#868ba0','#b49b99','#e5c5a1'][Math.abs(k%3)];ctx.fillRect(x,y,cam.f*.071,H);
  ctx.fillStyle='#fff3c4';for(let j=1;j<4;j++)ctx.fillRect(x+j*cam.f*.014,y+6,cam.f*.006,cam.f*.01)
 }
}
function floorText(u,r,text,wide,tall,color,offset=0){
 // Sample the local axes symmetrically so lettering stays centered on its
 // band even on an oblique shot. Print upright when read from either side.
 const a=screen(quay(u,r,0,offset));
 if(a[2]<1||a[0]<-W||a[0]>W*2||a[1]<0||a[1]>H*1.3)return;
 const b=screen(quay(u,r,0,offset+.5)),c=screen(quay(u,r,0,offset-.5));
 const d=screen(quay(u,r-.5,0,offset)),e=screen(quay(u,r+.5,0,offset));
 const scale=b[0]>=c[0] ? .01 : -.01;
 ctx.save();ctx.transform((b[0]-c[0])*scale,(b[1]-c[1])*scale,(d[0]-e[0])*scale,(d[1]-e[1])*scale,a[0],a[1]);
 label(text,0,0,tall*100,color,null,0,wide*100);ctx.restore()
}

function streetInfo(i,s){
 const q=SQUARES[i],pr=s.props?.[i],owner=pr&&s.players.find(p=>p.id===pr.owner);
 const rent=q.group?Finance.rent(s,i):null;
 return {q,pr,owner,accent:stripe[i],rent}
}
// Choose the stronger text contrast for each seat and district once. Green
// and bright pink need dark lettering even if their average RGB looks low.
const inks=new Map([...PLAYER_COLORS,...stripe].map(c=>{
 const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
 const [r,g,b]=[1,3,5].map(i=>linear(parseInt(c.slice(i,i+2),16)/255));
 return [c,.2126*r+.7152*g+.0722*b>.19?ink:paper]
}));
const lightInk=c=>inks.get(c)||ink;
function environment(){
 return {ctx,cam,poly,patch,screen,add,quay,at,prop,ink,paper,yellow,shape,label,ellipse,roundBox,clamp,mix,rand,tm,camAmount,N,R,road,stand,W,H}
}
let env;
// Only the leg that has actually been revealed may leave marks on the street.
// Jumps identify their destination without suggesting a walk through the city.
function guides(v){
 const r=v.route,dir=r?.kind==='back'?-1:1;
 const to=r?wrap(r.to):-1;
 const count=r&&r.kind!=='jump'?clamp(Math.ceil(r.remaining),0,wrap(dir*(to-r.from))):0;
 return {to,count,dir,built:v.built}
}
// A single card printed on the tile. Its outline and question mark project
// with the pavement even at a low angle or on the far side of the board.
const tipOutline=[[-1.82,-2.65],[1.78,-2.65],[2,-2.55],[2.08,-2.34],[2.08,2.33],[1.99,2.56],[1.8,2.66],[-1.81,2.66],[-2,2.55],[-2.08,2.33],[-2.08,-2.35],[-2,-2.56]];
const hook=[[-1.37,-.88],[-1.3,-1.32],[-1.05,-1.71],[-.62,-1.96],[-.06,-2.05],[.54,-1.99],[1,-1.77],[1.28,-1.41],[1.36,-.91],[1.27,-.49],[1.03,-.15],[.55,.23],[.41,.41],[.38,.8],[-.47,.8],[-.49,.38],[-.4,.01],[-.2,-.23],[.23,-.56],[.37,-.8],[.36,-1.05],[.2,-1.22],[-.08,-1.26],[-.31,-1.19],[-.45,-1],[-.48,-.79]];
const tipDot=Array.from({length:12},(_,k)=>[-.04+.5*cos(k*TAU/12),1.56+.5*sin(k*TAU/12)]);
function tipCard(i,px,people){
 // Slide the card aside to leave the question mark visible under a pawn.
 const nearby=people.reduce((a,p)=>Math.max(a,1-Math.abs(wrap(p.u-i+N/2)-N/2)/.5),0);
 const shift=-1.98*ease(nearby),angle=.2,c=cos(angle),s=sin(angle);
 const mark=(pts,col,shadow=0,border=null)=>poly(pts.map(([x,y])=>
   quay(i,22.54-y*c-x*s-shadow,.03,x*c-y*s+shift+shadow)),col,border,clamp(px*.105,.85,7));
 mark(tipOutline,ink,.14);
 mark(tipOutline,paper,0,ink);
 mark(hook,ink);
 mark(tipDot,ink)
}
function ground(s,focusSquare,guide,people){
 // The far shore and water remain part of the same scene as the quay.
 poly([[-165,-165,-.8],[165,-165,-.8],[165,165,-.8],[-165,165,-.8]],'#609fae',null);
 if(cam.dist>38)for(let k=0;k<165;k++){
  const x=rand(k*19)*206-103,z=rand(k*89)*180-90;
  if(Math.max(Math.abs(x),Math.abs(z))<58)continue;
  const d=.45+rand(k)*1.5;
  poly([[x-d,z,-.7],[x,z+.2*sin(k+tm),-.7],[x+d,z,-.7]],null,k%2?'#8bc4cb':'#538c9c',1.45)
 }
 poly([[-EDGE,-EDGE,-.28],[EDGE,-EDGE,-.28],[EDGE,EDGE,-.28],[-EDGE,EDGE,-.28]],'#58b9c6','#58b9c6',2);
 for(let i=0;i<N;i++)patch(i-.502,i+.502,18.5,52,'#cfb78f','#cfb78f',2);
 // Reflections break up the open harbour water behind the inner city.
 for(let i=0;i<100;i++){
  let x=rand(i*3)*57-28.5,z=rand(i*6+1)*57-28.5,d=.26+rand(i+9)*.5;
  if(Math.abs(x)<22&&Math.abs(z)<22)continue;
  x+=sin(tm*.61+i)*.67;
  poly([[x-d,z,-.17],[x+d,z,-.16]],null,i%2?'#96e1dc':'#3ba2b9',1.5)
 }
 for (let i=0;i<N;i++) {
  let a=i-.5,b=i+.5,q=SQUARES[i],pt=cameraPoint(at(i)),corner=!(i%SIDE);
  if (pt[2]<-18 || Math.abs(pt[0]) > 18 + (pt[2]+18)*W/(2*cam.f)) continue;
  let near=pt[2]<Math.max(51,cam.dist+23);
  if(near&&!corner&&camAmount<.5){
   // Water darkens under the quay. Short angular strokes break up the
   // foreground without competing with street names on the paper band.
   patch(a,b,17.25,18.65,'#4095a970',null,0,-.12,1);
   for(let k=0;k<7;k++){
    const j=i*711+k,u=i+rand(j)*.82-.41+.033*sin(tm*.86+j),r=11+rand(j+46)*7.15;
    if(Math.min(u%SIDE-.5,SIDE-.5-u%SIDE)*STEP<18.5-r)continue;
    const p=(x,z)=>quay(u,r+z,-.11,x);
    poly([p(-.56,0),p(-.15,.07),p(.37,-.08),p(.72,.03)],null,k%2?'#c5f8ee88':'#337c995c',1.9)
   }
  }
  if(camAmount>.22||near&&cam.pitch>.4){
   patch(a,b,35,50,'#c8b5a1','#aa9689',1);
   patch(a,b,36.32,39.18,'#858693','#4e4856',1.3);
   for(let j=0;j<3;j++){
    const x=a+j/3;
    patch(x+.03,x+.205,37.69,37.84,'#ecddad',null,0,0,1);
    const begin=39.82+rand(i*71+j)*.66,end=begin+3.5+rand(i+j)*2.5;
    const c=['#8d6558','#7a7775','#873c36','#705c69','#768796','#6e676f'][Math.floor(rand(i+j*22)*6)];
    patch(x+.003,x+.325,begin,end,c,ink,1,0,corner?3:1);
    patch(x+.003,x+.325,begin,(begin+end)/2,'#f4c68946',ink,.7,0,corner?3:1);
    patch(x+.065,x+.159,begin+.34,begin+.93,'#94949d',ink,.8,0,1)
   }
  }
  patch(a,b,18.65,19.42,'#b29278',ink,1.2);
  patch(a,b,19.42,20,'#f4d5aa',ink,1);
  patch(a,b,25.9,30.3,'#898999','#545363');
  if (q.type==='start'||q.slug==='aker-brygge'||q.slug==='tjuvholmen') {
   patch(i+.012,b,29.4,40,'#62c9de',ink,1.5);
   if (near) for(let k=0;k<17;k++){
    let u=i+.035+rand(i+k)*.38,r=29.64+rand(i+2*k)*9.7;
    poly([quay(u,r),quay(u+.015+rand(2*k)*.05,r)],null,'#cff7fb',2)
   }
  }
  if(q.type==='park'||q.slug==='st-hanshaugen'||q.slug==='toyen')
    patch(a,b,30.34,50,'#99ca5e','#5b9254',1);
  if(corner&&near&&q.type!=='start'){
   const park=q.type==='park',p=(x,z)=>quay(i,z,.015,x);
   poly([p(-1.76,30.32),p(1.76,30.32),p(1.76,36.35),p(-1.76,36.35)],park?'#efd491':'#898999','#595467',1.3);
   if(!park)for(let k=0;k<5;k++){
    const x=-1.51+k*.69;
    poly([p(x,30.6),p(x+.33,30.6),p(x+.33,31.46),p(x,31.46)],paper,null)
   }
  }
  for(let r of [26.55,28.13])patch(a,b,r,r+.13,'#dbd9da','#474050',near?1:.45,0,corner?12:1);
  if(near)for(let k=0;k<6;k++){
   let u=a+k/6;
   patch(u,u+.075,29.03,29.11,'#ffecad',null,0,0,1);
   poly([quay(u,30.3),quay(u,32)],null,'#b79579',1);
  }
  const active=i===focusSquare,start=q.type==='start',accent=stripe[i];
  const px=cam.f/Math.max(1,pt[2]),edge=clamp(px*.06,.75,2.4);
  const front=corner?20:18.98;
  if(q.type==='tip'){
   patch(a,b,front,25.9,accent,ink,edge);
   if(pt[2]>0)tipCard(i,px,people)
  }else{
   patch(a,b,front,25.9,'#51495d',ink,edge);
   // Each street has permanent enamel and paving, including while mortgaged.
   const paving=q.group?['#d1af91','#f0b594','#ffda87','#d6e58e','#93d5bd','#a4d8ef','#b1b4ec','#eab3d9'][q.group-1]:'#f5e7c9';
   patch(a+.012,b-.012,front+.12,25.85,start?'#8bedd4':paving,ink,edge);
   patch(a+.012,b-.012,front+.12,q.group?20.97:21.76,accent,ink,edge);
   patch(a+.017,b-.017,25.39,25.84,accent,ink,edge*.8)
  }
  const goal=i===guide.to,built=i===guide.built;
  if(goal||built||active&&guide.to===-1){
   const w=clamp(px*.11,2,6)+.45*sin(tm*8);
   patch(a+.012,b-.012,front+.12,25.85,'#0000',ink,w+edge*1.4,.015,corner?14:1);
   patch(a+.012,b-.012,front+.12,25.85,'#0000',built?'#4bffca':yellow,w,.02,corner?14:1);
  }
  if(pt[2]>0&&q.type!=='tip'){
   const fg=lightInk(accent);
   if(corner){
    poly([quay(i,20.34,0,-2.71),quay(i,20.34,0,2.71),quay(i,21.77,0,2.71),quay(i,21.77,0,-2.71)],accent,ink,1.7);
    floorText(i,21.08,start?'START  /  OSLO S':q.name.toUpperCase(),4.9,.93,fg)
   }else if(q.group){
    // The enamel carries only the street name. Prices live on the pavement.
    floorText(i,20.01,q.name.toUpperCase(),8.33,1.31,fg)
   }else{
    floorText(i,19.91,q.name.toUpperCase(),8.04,1.16,fg);
    floorText(i,21.14,q.amount?'−'+q.amount+' kr':'DRAW A CARD',6.8,.83,fg)
   }
   if(start){
    for(let k=0;k<8;k++)for(let j=0;j<2;j++){
     const r=22.04+k*.412;
     patch(i+.224+j*.037,i+.261+j*.037,r,r+.413,(k+j)%2?paper:ink)
    }
   }
   // Each street has two stencilled arrows. Light only the remaining steps
   // and turn the stencils around for a backwards card.
   const moving=guide.to!==-1,dir=guide.dir,left=wrap((guide.to-i)*dir);
   for(const j of [-1,1]){
    if(moving&&!(j===1?left>0&&left<=guide.count:left<guide.count))continue;
    const p=i+j*dir*.394,mark=(x,y)=>quay(p+dir*x,23.13+y,.02);
    const tone=moving?yellow:active?'#ea852e':'#ab885f';
    poly([mark(-.048,-.55),mark(.011,-.55),mark(.063,0),mark(.011,.55),mark(-.048,.55),mark(.004,0)],
     tone,moving?ink:null,clamp(cam.f/Math.max(pt[2],1)*.05,1.3,3));
   }
   if(px>16&&i<18)for(let j=0;j<(i<7?18:7);j++){
    let k=i*666+j*19,u=i+rand(k)*.79-.395,r=21.85+rand(k+1)*3.28;
    poly([quay(u,r),quay(u+.015*rand(k+2),r+.012)],null,'#865d3c55',1.35)
   }
  }
 }
}

const propSizes={pigeon:[180,190],eagle:[175,200],scooter:[145,120],tram:[575,210],tree:[160,250],lamp:[90,245],fruit:[235,190],yacht:[325,160]};
const cached={};
function propImg(kind){
 if(!cached[kind]){
  let [w,h]=propSizes[kind],c=document.createElement('canvas');c.width=w*2;c.height=h*2+14;
  let g=c.getContext('2d');g.scale(2,2);g.translate(w/2,h);drawProp(g,kind);cached[kind]=c;
 }
 return cached[kind]
}
function add(p,fn,margin=6,priority=0){
 let q=cameraPoint(p);if(q[2]<.5||Math.abs(q[0])>W*.5*q[2]/cam.f+margin)return;
 let [x,y,d]=project(q);if(y<-120||y>H+cam.f*margin/d)return;
 queue.push({d:d+priority,fn:()=>fn(x,y,cam.f/d,d)})
}
// Fixed paper cutouts have world-space width and height. A foreshortened side
// must stay narrow when orbiting, including the poles, signs and vehicles.
function stand(u,r,y=0){
 const p=screen(quay(u,r,y)),a=screen(quay(u,r,y,.05)),b=screen(quay(u,r,y-.05));
 ctx.transform((a[0]-p[0])*20,(a[1]-p[1])*20,(b[0]-p[0])*20,(b[1]-p[1])*20,p[0],p[1]);
}
function prop(k,u,r,s,flip=1){
 let h0=k==='yacht'?-.24:0,p=quay(u,r,h0),[w,h]=propSizes[k];add(p,(x,y,z,d)=>{
  if(y-s*z*h*.01>H||s*z*h*.01<5)return;
  ctx.save();stand(u,r,h0);ctx.scale(s*.01*flip,s*.01);
  ellipse(0,-1,w*.44,Math.min(11,w*.09),'#26133440');
  ctx.drawImage(propImg(k),-w/2,-h,w,h+7);ctx.restore()
 },s*w*.006+.4)
}
// A tram is three hinged cars. Compute each axle on the same path as its
// rails and draw the visible end, side, roof and pantograph in world space.
function tram(distance){
 const curve=(BEND+4.41)*Math.PI/2,span=6*STEP+curve;
 for(let car=0;car<3;car++){
  const axle=distance-car*2.14+curve/2,k=Math.floor(axle/span),along=axle-k*span;
  const t=k*SIDE-.5+(along<curve?along/curve:1+(along-curve)/STEP);
  const p=quay(t,27.41),dir=road(t);
  add(p,(x,y,z)=>{
   const f=(x,y,h)=>[p[0]+x*dir.c+h*dir.s,p[1]-x*dir.s+h*dir.c,y];
   const l=clamp(z*.037,.75,2.5),dx=cam.x-p[0],dz=cam.z-p[1],x0=dx*dir.c-dz*dir.s,z0=dx*dir.s+dz*dir.c;
   const side=z0>0?.67:-.67,end=x0>0?1.07:-1.07;
   const blue='#79b8e7',steel='#434957',glass='#465676';
   const face=(a,b,c,d,col,s=ink,w=l)=>poly([f(a,b,side),f(c,b,side),f(c,d,side),f(a,d,side)],col,s,w);
   const front=(a,b,c,d,col,s=ink,w=l)=>poly([f(end,b,a),f(end,b,c),f(end,d,c),f(end,d,a)],col,s,w);
   if(Math.abs(z0)>.66){
    face(-.94,0,.94,.26,steel);
    face(-1.07,.17,1.07,1.35,blue);
    face(-1.05,.33,1.05,.44,'#ffe5a1',null);
    for(let j=0;j<5;j++){
     let a=-.97+j*.405;
     face(a,.56,a+.31,1.17,glass,ink,l*.68);
     face(a+.025,.60,a+.09,1.13,'#78accc',null)
    }
    face(-.576,.21,-.24,1.21,steel,ink,l*.74);
    face(-.535,.43,-.28,1.17,'#7493ac',ink,l*.5)
   }
   if(Math.abs(x0)>1.05){
    front(-.67,.17,.67,1.35,blue);
    front(-.56,.56,.56,1.22,glass);
    front(-.45,1.02,.45,1.18,'#2e2837',null);
    front(-.25,1.06,.25,1.13,'#f2bc51',null);
    for(let j of [-.55,.32])front(j,.29,j+.23,.45,car===0?'#ffed9d':'#fd5f43',ink,l*.5)
   }
   if(cam.y>1.34)poly([f(-1.07,1.35,-.67),f(1.07,1.35,-.67),f(1.07,1.35,.67),f(-1.07,1.35,.67)],'#b6d8e3',ink,l);
   if(car===1)poly([f(-.25,1.36,0),f(.29,1.8,0),f(-.2,2.16,0),f(-.7,1.81,0),f(-.25,1.36,0)],null,steel,l*1.4)
  },2)
 }
}

// Profiles are attached to the square, never to the turn order.
const profiles={
 start:['#e7a75f','#fdeec4',5.3,'OSLO S'],tip:['#ffc044','#915374',6.4,'TIPSLINJA'],
 tax:['#95a6b6','#ffca66',6.7,'GEBYR'],jail:['#7e8c9b','#9097a1',6.6,'ARREST'],
 gotojail:['#3a7dc7','#efc568',7.5,'POLITI'],park:['#ad6332','#81bc31',4.5,'PARKEN'],
 booze:['#ffa787','#7fc293',5.7,'VIN & ØL'],
 brugata:['#efad53','#ef785b',6.6,'KEBAB'],
 vaterland:['#85aec6','#ac9d92',11.9,'HOTELL'],
 gronland:['#f6bd5b','#da7355',6.4,'FRUKT'],
 toyen:['#b7e4c3','#eeb74d',4.9,'BOTANISK'],
 storgata:['#abe1dd','#ed915c',8.1,'KIOSK'],
 torggata:['#bf6a51','#e8b561',6.9,'NATTÅPENT'],
 'thorvald-meyers':['#f2a7a7','#92dac5',7.1,'KAFFE'],
 markveien:['#e08070','#e5b479',6.2,'BRUKT'],
 'st-hanshaugen':['#bf4844','#f9e1aa',4.9,'PARKEN'],
 bislett:['#eab050','#f7e6c4',5.4,'STADION'],
 majorstuen:['#faf0cd','#92b4cf',6.4,'KINO'],
 frogner:['#ffe9c3','#ffda92',8.8,'SALONG'],
 'karl-johan':['#f5cb67','#dfab64',7.2,'GRAND'],
 'aker-brygge':['#af5841','#d89565',6.5,'BRYGGA'],
 tjuvholmen:['#d3e4ed','#7fb5c4',8.8,'GALLERI'],
 barcode:['#4f6482','#f8f6dc',13.5,'BAR']
};
const colors=SQUARES.map(q=>profiles[q.slug||q.type]||profiles.tax);
const shops=SQUARES.map((q,i)=>q.type==='tax'?({4:'BOMRING',12:'KONTROLL',24:'SKATT'}[i]||'AVGIFT'):colors[i][3]);
function building(i,u,side,w,h,front,type,mortgaged){
 // Each shop is built from world-space polygons. Window frames and shopfronts turn with the wall.
 const a=road(u).a,qa=quay(u,front),f=(x,y,z=0)=>quay(u,front+z,y,x),sq=SQUARES[i];
 add(qa,(bx,by,z,d)=>{
  let tall=type==='glass',simple=z<15,wall=colors[i][side],roof=tall?'#486175':['#855349','#9d5046','#75647a','#605060'][i%4];
  let ww=w/2,dep=3.7,l=clamp(z*.04,.9,3),left=-ww,right=ww;
  let xx=(cam.x-qa[0])*cos(a)-(cam.z-qa[1])*sin(a),sx=xx<0?-ww:ww;
  let rect=(a,b,x,y,c,s=ink,j=l,k=0)=>poly([f(a,b,k),f(x,b,k),f(x,y,k),f(a,y,k)],c,s,j);
  if(Math.abs(xx)>ww){
   poly([f(sx,0),f(sx,0,dep),f(sx,h,dep),f(sx,h)],wall,ink,l);
   poly([f(sx,0),f(sx,0,dep),f(sx,h,dep),f(sx,h)],'#33223d45',null);
   if(!simple)for(let j=1;j<h-1.6;j+=1.9)poly([f(sx,j,.9),f(sx,j,2.4),f(sx,j+1.14,2.4),f(sx,j+1.14,.9)],'#627284',ink,l*.75)
  }
  rect(left,0,right,h,wall);
  let ridge=tall?0:Math.min(.98,h*.15);
  let top=[f(left,h),f(right,h),f(right-.18,h+ridge,1.3),f(left+.18,h+ridge,1.3)];
  if(cam.y>h)poly([f(left,h),f(right,h),f(right,h,dep),f(left,h,dep)],roof,ink,l);
  if(!tall)poly(top,roof,ink,l);
  if(simple){
   rect(left+.15,h*.17,right-.15,h*.74,tall?'#79cfe9':'#795e5b',ink,1);
   for(let j=1;j<4;j++){let x=mix(left,right,j/4);rect(x-.1,h*.15,x+.1,h*.77,wall,null)}
   if(cam.y>h){
    poly([f(-.68,h+.1,1.8),f(.34,h+.1,1.8),f(.34,h+.1,2.9),f(-.68,h+.1,2.9)],'#b8a59d',ink,.75);
    poly([f(-ww+.08,h+.1,3.37),f(ww-.08,h+.1,3.37)],null,'#ffffff5c',1.1)
   }
   return
  }
  if(sq.type==='start'||sq.slug==='karl-johan'){
   poly([f(-ww-.25,h),f(0,h+1.58),f(ww+.25,h)],paper,ink,l);
   for(let k=0;k<4;k++)rect(-ww+.08+k*(w-.46)/3,0,-ww+.34+k*(w-.46)/3,Math.min(h,2.7),paper);
   if(sq.type==='start'){
    let p=screen(f(0,h+.54));
    ellipse(p[0],p[1],z*.73,z*.73,'#db924f',ink,l);
    ellipse(p[0],p[1],z*.59,z*.59,paper,ink,l*.75);
    shape([[p[0]-z*.27,p[1]-z*.17],p,[p[0]+z*.13,p[1]-z*.4]],null,ink,l*1.3)
   }
  }else if(!tall){
   rect(-ww*.64,h+.1,-ww*.43,h+1.36,'#a55847');rect(-ww*.69,h+1.28,-ww*.39,h+1.47,'#804233');
  }
  rect(left-.09,h-.24,right+.09,h+.04,tall?ink:paper);
  let cols=tall?5:3,dx=(w-.7)/cols,rows=Math.floor((h-2.5)/1.62),dy=(h-2.8)/Math.max(1,rows);
  for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
   let x=left+.35+dx*k,y=h-.48-(j+1)*dy+.2,a=x+.12,b=x+dx-.14,v=y+dy-.43,lit=rand(j*18+i*77+k+side*19)>.77;
   if(!tall)rect(a-.09,y-.11,b+.09,v+.09,i>7?paper:'#734854',ink,l*.58);
   rect(a,y,b,v,tall?(lit?'#c5eeed':'#72bdd2'):lit?'#ffda8e':'#8cacc4',ink,l*.78);
   if(z>24){
    poly([f(a,y),f(a,v),f(b,v)],'#ffffff30',null);
    if(!tall){poly([f(a,y+(v-y)*.65),f(b,y+(v-y)*.65)],null,ink,l*.55);poly([f((a+b)*.5,v),f((a+b)*.5,y)],null,ink,l*.6)}
    if(sq.type==='jail'||sq.type==='gotojail')for(let b1=a+.16;b1<b;b1+=.27)poly([f(b1,y),f(b1,v)],null,ink,l*1.3);
    if(sq.slug==='brugata'&&k===1&&j===0)poly([f(a-.17,y+.05),f(b+.15,v-.2),f(b+.13,v+.09),f(a-.18,y+.3)],'#bf8053',ink,l*.8)
   }
  }
  rect(left,.03,right,.25,'#876c6f');rect(left+.28,.09,left+1.58,2.3,'#383344');
  rect(left+.46,.86,left+1.38,2.12,'#7b9db2',ink,l*.7);rect(left+1.23,.62,left+1.38,.74,yellow,null);
  rect(left+1.91,.4,right-.29,2.28,'#456179');
  rect(left+2.05,.5,right-.44,2.16,tall?'#65bcd0':'#ffc67a',ink,l*.5);
  if(sq.slug==='brugata'&&side===1){
   rect(1,.48,1.07,2.1,'#897762');
   poly([f(.37,1.95),f(1.75,1.95),f(1.4,.7),f(.8,.76)],'#ac5129',ink,l);
   for(let j=0;j<4;j++)poly([f(.57+j*.065,1.77-j*.22),f(1.52-j*.06,1.81-j*.22)],null,'#f5a653',l)
  }else{
   for(let j=0;j<3;j++){let x=left+2.2+j*(w-2.75)/3;rect(x,.49,x+.41,.94+rand(j+i)*.45,colors[(i+j+2)%N][side],ink,l*.6)}
   rect(.24,.35,.36,2.2,ink,null)
  }
  if(side===1&&sq.type!=='jail'&&!tall){
   const tint=['#df4842','#4c857c','#3b9c5b','#437345','#3e739a','#e7544a'][i%6];
   for(let k=0;k<9;k++){
    let a=left+k*w/9,b=a+w/9,c=k%2?paper:tint;
    poly([f(a,2.65),f(b,2.65),f(b,2.13,-.64),f(a,2.13,-.64)],c,ink,l*.68);
    rect(a,1.99,b,2.16,c,ink,l*.65,-.64)
   }
  }
  if(side===0&&d>3&&z>20&&cam.c*cos(a)+cam.s*sin(a)>.25){
   rect(-ww+.22,2.19,ww-.21,2.99,sq.type==='start'?'#165079':i%2?'#8d3043':'#213c52',ink,l);
   let p=screen(f(0,2.59)),q=screen(f(1,2.59)),b=screen(f(0,1.59));
   ctx.save();ctx.transform(q[0]-p[0],q[1]-p[1],b[0]-p[0],b[1]-p[1],p[0],p[1]);ctx.scale(.01,.01);
   label(shops[i],0,0,63,paper,null,0,(w-.85)*100);ctx.restore()
  }
  window.OsloScenery?.facade?.(env,{i,u,side,w,h,front,type,f,rect,l,ww,sq,wall});
  if(mortgaged){
   for(const [x,x1] of [[left+.28,left+1.58],[left+1.91,right-.29]]){
    for(const j of [-1,1])poly([f(x,1.19+j*.63,-.04),f(x,1.47+j*.63,-.04),f(x1,1.47-j*.63,-.04),f(x1,1.19-j*.63,-.04)],'#986141',ink,l*.85)
   }
  }
 },w,1)
}

function flag(u,r){
 add(quay(u,r),(x,y,z)=>{
  if(z<12)return;
  ctx.save();stand(u,r);
  shape([[0,0],[0,-4.72]],null,ink,.083);
  ellipse(0,-4.72,.1,.1,yellow,ink,.04);
  const tip=.1*sin(tm*2.4);
  shape([[0,-4.61],[1.75,-4.61+tip],[1.75,-3.4+tip],[0,-3.4]],'#ef3543',ink,.056);
  for(let [c,w] of [[paper,.29],['#174682',.155]]){
   shape([[.05,-4],[1.7,-4+tip]],null,c,w);
   shape([[.58,-4.56],[.58,-3.45]],null,c,w)
  }
  ctx.restore()
 },2)
}
function opera(i){
 // Faceted white roof and recessed turquoise foyer of the opera, across the water.
 let f=(x,y,z=0)=>quay(i+.236,37+z,y,x);
 add(f(0,0),(x,y,z)=>{
  let l=clamp(z*.045,1,2.4);
  poly([f(-3.28,.08),f(-2.52,2.45),f(2.76,2.99),f(3.31,.08)],'#c7e5eb',ink,l);
  poly([f(-1.49,.42),f(-1.49,2.84),f(1.83,3.1),f(1.83,.44)],'#69cbe5',ink,l);
  for(let k=0;k<5;k++)poly([f(-1.2+.61*k,.42),f(-1.2+k*.61,2.87+k*.04)],null,ink,l*.7);
  poly([f(-3.5,.05),f(-3.22,1.23),f(1.34,.05)],'#fffbe8',ink,l);
  poly([f(-.39,.06),f(3.26,1.69),f(3.46,.06)],'#fffbe8',ink,l);
  poly([f(-2.78,2.21),f(-2.32,2.87),f(2.51,3.44),f(3.14,2.9)],'#fffbe8',ink,l)
 },4)
}
function kiosk(i,type){
 // Oversized road signs distinguish non-property spaces without a floating menu.
 add(quay(i-.34,25.79),(x,y,z)=>{
  if(z<15)return;
  ctx.save();stand(i-.34,25.79);ctx.scale(.01,.01);
  shape([[0,0],[0,-176]],null,ink,9);
  ellipse(0,0,32,6,'#2d20574c');
  if(type==='tax'){
   ellipse(0,-165,61,61,'#fa564a',ink,6);ellipse(0,-165,46,46,paper);
   label('kr',0,-165,50,ink)
  }else if(type==='booze'){
   roundBox(-17,-235,34,86,6,'#3f7850',ink,6);
   roundBox(-38,-176,76,154,16,'#3f7850',ink,6);
   roundBox(-21,-241,42,21,4,yellow,ink,5);
   roundBox(-38,-139,76,80,5,paper,ink,5);label('18⁺',0,-100,36)
  }
  ctx.restore()
 },1)
}
function luggage(i){
 add(quay(i-.31,25.77),(x,y,z)=>{
  if(z<15)return;
  ctx.save();stand(i-.31,25.77);ctx.scale(.01,.01);
  ellipse(-7,1,95,12,'#1e1a3d44');
  // An abandoned pile of suitcases and an Oslo S ticket tucked under the handle.
  for(const [x,y,f,c,angle] of [[-14,0,1,'#943d33',.025],[-19,-69,.86,'#ffc438',-.08],[39,4,.65,'#48afbb',.06]]){
   ctx.save();ctx.translate(x,y);ctx.scale(f,f);ctx.rotate(angle);
   roundBox(-18,-86,36,26,7,ink);
   roundBox(-11,-80,22,16,4,paper);
   roundBox(-66,-69,132,69,11,c,ink,5);
   for(let j of [-46,37])roundBox(j,-68,10,66,3,'#8b6141',ink,4);
   ctx.rotate(-.14);roundBox(-25,-45,45,26,4,paper,ink,3);
   shape([[-16,-37],[8,-37]],null,ink,3);shape([[-16,-31],[0,-31]],null,ink,3);
   ctx.restore()
  }
  ctx.restore()
 },2)
}
// A quiet second row closes the gaps between the curved corner shops.
function backstreet(i){
 const corner=!(i%SIDE),n=corner?6:2,w=corner?3.28:2.34;
 for(let j=0;j<n;j++){
  const u=i-.5+(j+.5)/n,t=road(u),k=71*i+j,a=quay(u,40.5);
  const f=(x,y,z=0)=>quay(u,40.5+z,y,x);
  add(a,(X,Y,scale)=>{
   const h=3.2+rand(k)*3.2,c=['#bb937e','#e6b989','#9d9ab3','#acb8a1'][k%4];
   const edge='#504456',side=(cam.x-a[0])*t.c-(cam.z-a[1])*t.s>0?w:-w;
   const face=(cam.x-a[0])*t.s+(cam.z-a[1])*t.c>3.5?3.5:0,stroke=clamp(scale*.07,.69,1.3);
   poly([f(side,0),f(side,h),f(side,h,3.5),f(side,0,3.5)],'#8a7175',edge,stroke);
   poly([f(-w,0,face),f(-w,h,face),f(w,h,face),f(w,0,face)],c,edge,stroke);
   poly([f(-w,h),f(-w,h,3.5),f(w,h,3.5),f(w,h)],['#866666','#646075','#8b5352','#726678'][k%4],edge,stroke);
   if(scale>12&&!face)for(let y=.6;y<h-.96;y+=1.45)for(let x=-w+.56;x<w-.7;x+=1.41){
    poly([f(x,y),f(x+.68,y),f(x+.68,y+.84),f(x,y+.84)],'#7897a6',edge,1.2)
   }
   if(scale<=12)poly([f(-.9,h,.56),f(-.9,h,1.56),f(.9,h,1.56),f(.9,h,.56)],'#aa9286',edge,stroke)
  },w)
 }
}
function landscape(s){
 for(let i=0;i<N;i++){
  backstreet(i);
  const info=streetInfo(i,s),{q:sq,pr,owner}=info,k=sq.slug||sq.type;
  const park=['toyen','park','st-hanshaugen'].includes(k);
  const harbor=['start','aker-brygge','tjuvholmen'].includes(k);
  let glass=['barcode','vaterland','tjuvholmen'].includes(k);
  for(let side of [0,1]){
   if((park||harbor)&&side===1)continue;
   let h=colors[i][2]+(side?rand(i*88)*3-1.9:0);
   if(k==='vaterland'&&side===1)h=5.6;
   if(k==='park')h=3.3;
   building(i,i+(side?.246:-.246),side,i%SIDE?4.77:7.1,h,31.53,glass?'glass':'old',pr?.mortgaged)
  }
  window.OsloScenery?.district?.(env,i,sq,owner,pr,s);
  window.StreetCards?.place(env,i,s);
  if(sq.group)window.OsloSigns.place(env,s,info);
  if(cameraPoint(at(i))[2]>0){
   if(sq.type!=='tip')prop('lamp',i-.466,25.91,1.53);
   if(!harbor&&k!=='brugata'&&k!=='barcode')prop('tree',i+.45,30.36,1.46+rand(i)*.5);
   if(park){
    for(let j=0;j<3;j++)prop('tree',i+.06+.14*j,31.73+rand(j)*1.4,2+rand(j)*.45);
    if(k==='park')prop('scooter',i-.36,25.79,1.27)
   }
   if(['brugata','torggata','storgata'].includes(k)){
    if(!owner)prop('pigeon',i+.12,25.78,1.32);
    if(!pr?.level)prop('scooter',i+.32,25.69,1.31)
   }
   if(!pr?.level&&k==='gronland')prop('fruit',i+.31,25.59,1.42);
   if(!pr?.level&&(k==='vaterland'||k==='thorvald-meyers'))prop('scooter',i+.29,25.97,1.3,-1);
   if(k==='bislett'||k==='karl-johan'||k==='start')flag(i-.427,30.51);
   if(k==='start'){opera(i);luggage(i)}
   if(k==='tjuvholmen')opera(i);
   if(!owner&&['frogner','barcode'].includes(k))prop('eagle',i+.34,25.68,1.46);
   if(harbor)prop('yacht',i+.264,31.25+.06*sin(tm),1.49);
   if(sq.type==='tax'||sq.type==='booze')kiosk(i,sq.type)
  }
 }
 const travel=window.OsloLife?.tram?.(tm)??tm*2.37;
 for(let k=0;k<4;k++)tram(k*(6*STEP+(BEND+4.41)*Math.PI/2)+travel-2.26)
}

function playerSet(s,v){
 const focus=v.focus??s.turn??0,counts=new Map(),positions=v.positions;
 const set=s.players.map((p,j)=>{
  const u=(positions?.get?positions.get(p.id):positions?.[p.id])??p.pos;
  const i=wrap(Math.round(u));
  const rank=j===focus?0:(counts.get(i)||0)+1;
  if(rank&&!p.bankrupt)counts.set(i,rank);
  return {p,u,i,j,rank,active:j===focus,who:Math.max(0,PLAYER_COLORS.indexOf(p.color))}
 }).filter(a=>!a.p.bankrupt);
 return set.map(a=>{
  const together=set.some(b=>b.active&&b.i===a.i);
  const n=(counts.get(a.i)||0)+(together?1:0);
  if(!together){
   if(n===1)a.rank=0;
   else if(n%2===1)a.rank--;
  }
  const slots=[[0,-.35],[1.98,.05],[-1.98,.05],[3.63,.12],[-3.63,.12]];
  const crowd=[[0,-.35],[1.42,.12],[-1.42,.12],[2.44,.12],[-2.44,.12],[3.46,.12],[-3.46,.12],[4.48,.12]];
  const [dx,dz]=(n>4?crowd:slots)[a.rank]||slots[0];
  // Keep players sharing a street a step clear of the front sign and deed.
  const edge=SQUARES[a.i].group&&n>1&&(dx<0||dx>3.15);
  return {...a,dx,dz:a.active?0:edge?.86:dz,n};
 })
}
function pawn(a,v,tags){
 const {p,u,dx,dz,who,active,n}=a;
 const moving=active&&v.walk,emotion=active?v.mood||'idle':'idle';
 const facing=Math.sin(cam.yaw-road(u).a),forward=v.reverse?-1:1;
 let view=moving?(forward*facing>.73?'back':forward*facing<-.64?(forward>0?'right3':'left3'):(forward*cos(cam.yaw-road(u).a)>0?'right':'left')):dx>0?'left3':'right3';
 if(!moving){
  const yaw=cam.yaw-road(u).a+(dx>0?-.42:.42);
  view=cos(yaw)<-.38?'back':Math.abs(sin(yaw))<.26?'front':(sin(yaw)>0?'right':'left')+(Math.abs(sin(yaw))>.89?'':'3')
 }
 add(at(u,R+dz,0,dx),(x,y,z)=>{
  const scale=Math.max(z*.013,active?.144:.105)*(active?1:n<=2?.95:n<5?.78:.6);
  const c=scale*200;
  if(y-c>H+32||c<9)return;
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ellipse(2,0,73,19,'#281b3438');
  if(active)ellipse(0,-3,68,17,'#fff5ca77',p.color,6);
  else if(!v.ignoreLabels)ellipse(0,-3,63,15,p.color,ink,3);
  let boost=emotion==='happy'?Math.abs(sin((v.elapsed??0)*7))*21:0;
  ctx.translate(0,-boost);
  const reaction=window.OsloLife?.pose?.(a);
  drawActor(ctx,who,{phase:u*TAU*2.88,walk:moving?1:0,mood:reaction?.mood||emotion,
   gesture:reaction?.gesture,beat:reaction?.beat,time:tm,color:p.color,look:p.look,view,player:p,crowd:n,active,moving});
  ctx.restore();
  window.OsloLife?.emote?.(env,a,v,{x,y,z,scale});
  if(!v.ignoreLabels&&active&&(c<=55||p.id!==v.myId)){
   const tip=y-c-2+sin(tm*5)*1.6;
   shape([[x-8,tip-9],[x+8,tip-9],[x,tip]],yellow,ink,2)
  }
  if(!v.ignoreLabels&&c>55&&p.id===v.myId){
   const selected=p.id===v.myId;
   const text='YOU';
   const y1=y-scale*(214+boost)-10+(active?2*sin(tm*4):0);
   const fs=clamp(c*.078,10,16);
   ctx.font='800 '+fs+'px Arial, sans-serif';
   const w=clamp(ctx.measureText(text).width+21,35,112);
   tags.push({x,y1,w,fs,active,selected,text,color:p.color})
  }
 },2,active?-500:dx<0&&SQUARES[a.i].group?-.22:-2.2)
}
function nameplates(tags){
 // Reserve the mover's name first. At a crowded corner, raise a neighbouring
 // tag one row or let its coloured base identify it instead of stacking text.
 const placed=[];
 tags.sort((a,b)=>b.active-a.active||b.selected-a.selected||a.x-b.x);
 for(const {x,y1,w,fs,active,selected,text,color} of tags){
  let y=y1;
  const overlaps=b=>Math.abs(x-b.x)<(w+b.w)/2+4&&y+6>b.top&&y-fs-7<b.bottom+4;
  for(const box of placed)if(overlaps(box))y=box.top-7;
  if(!selected&&(y1-y>fs+17||placed.some(overlaps)))continue;
  placed.push({x,w,top:y-fs-7,bottom:y+(active?8:2)});
  roundBox(x-w/2,y-fs-7,w,fs+9,7,active?yellow:paper,ink,2);
  ellipse(x-w/2+8,y-fs*.5-2,4,4,color,ink,1.3);
  label(text,x+4,y-fs*.5-2,fs,ink,null,0,w-17);
  if(active)shape([[x-5,y+1],[x+5,y+1],[x,y+8]],yellow,ink,1.6)
 }
}
function onTile(q,x,y){
 let above=false;
 for(let k=0,l=q.length-1;k<q.length;l=k++){
  let a=q[k],b=q[l];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])above=!above
 }
 return above
}
function hit(x,y){
 if(!cam)return -1;
 const v=(y-midY)/cam.f,d=cam.y/(v*cam.a+cam.b);
 if(!(d>0))return -1;
 const dx=(x-W/2)*d/cam.f,dz=d*(cam.a-v*cam.b);
 const X=cam.x+dx*cam.c+dz*cam.s, Z=cam.z-dx*cam.s+dz*cam.c;
 for(let i=0;i<N;i++){
  let q=[];
  for(let k=0;k<=6;k++)q.push(quay(i-.5+k/6,i%SIDE?18.98:20));
  for(let k=6;k>=0;k--)q.push(quay(i-.5+k/6,25.9));
  if(onTile(q,X,Z))return i
 }
 return -1
}

function render(s,v={}){
 if(!canvas||!s)return;
 size();if(!W||!H)return;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 queue=[];tm=v.time??0;camAmount=clamp(v.map??0);aim(v);
 const people=playerSet(s,v),active=people.find(p=>p.active),guide=guides(v),tags=[];
 env=environment();drawSky();ground(s,active?.i??wrap(Math.round(v.u||0)),guide,people);
 window.OsloScenery?.ground?.(env,s);
 window.OsloBrygge?.draw(env);
 window.OsloLife?.draw?.(env,s,v);
 landscape(s);
 for(const a of people)pawn(a,v,tags);
 queue.sort((a,b)=>b.d-a.d);
 for(let item of queue)item.fn();
 window.OsloLife?.weather?.(env,s,v);
 nameplates(tags)
}
window.OsloCity={render,hit,R,sector,angle:u=>road(u).a,project:(u,r=R,h=0,dx=0)=>cam?screen(at(u,r,h,dx)):[-1,-1,-1]};
})();
