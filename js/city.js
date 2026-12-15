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
const other = {start:'#4aceaf', park:'#83c955', tip:'#f6bc54', tax:'#fc8670', jail:'#9eaed1', gotojail:'#fc654c', booze:'#ba89c9'};
const stripe = SQUARES.map(q => q.group ? GROUPS[q.group-1].color : other[q.type] || '#d2b787');
const canvas = document.getElementById('world');
const ctx = canvas.getContext('2d',{alpha:false});
let W,H,dpr,cam,tm=0,queue=[],mapHits=[],camAmount=0,midY,xf;
function size(){
  const w=canvas.clientWidth??innerWidth,h=canvas.clientHeight??innerHeight;
  const ratio=Math.min(devicePixelRatio||1,1.8,2200/w);
  if (!w || !h){W=H=0;return}
  if(w===W && h===H && dpr===ratio)return;
  W=w;H=h;dpr=ratio;
  canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.lineJoin='round';ctx.lineCap='round';
}
const at=(u,r=R,h=0,dx=0)=>[sin(u*sector)*r+cos(u*sector)*dx,cos(u*sector)*r-sin(u*sector)*dx,h];
// Radius 23 in the original 15-space model corresponds to this ring's centre line.
const quay=(u,r,y,dx)=>at(u,R-23+r,y,dx);
const rand=i=>{let k=sin(i*762.4863+1.22)*4138.472;return k-Math.floor(k)};
function aim(v){
 const f=Math.min(H*1.16,W*1.12),m=camAmount;
 const u=v.u??0,base=u*sector+(v.off??.25),target=v.mapYaw??0;
 const yaw=mix(base,target+Math.round((base-target)/TAU)*TAU,m);
 const pitch=mix(clamp(v.pitch??.35,.02,1.55),1.40,m);
 const fit=Math.max(1,Math.min(H*.746,W*(W<H?.76:.86)));
 const dist=mix(v.dist??10.2,2*f*(R+10)/fit,m);
 const [x,z]=at(u,mix(v.r??R,0,m));
 const c=cos(yaw),s=sin(yaw),a=cos(pitch),b=sin(pitch);
 midY=H*mix(.49,W<H?.485:.467,m);
 xf=mix(1,clamp(W/H*.77,1,1.42),m);
 cam={x:x-dist*a*s,z:z-dist*a*c,y:(v.h??1.25)*(1-m)+dist*b,c,s,a,b,f,pitch,yaw,dist};
}
function cameraPoint(p){
 let x=p[0]-cam.x,z=p[1]-cam.z,y=p[2]-cam.y,d=x*cam.s+z*cam.c;
 return [x*cam.c-z*cam.s,-y*cam.a-d*cam.b,d*cam.a-y*cam.b]
}
function project(q){return [W/2+cam.f*xf*q[0]/q[2],midY+cam.f*q[1]/q[2],q[2]]}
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
 ctx.font='800 '+sz+'px Impact, "Arial Black", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=col;
 if(outline){ctx.lineWidth=l;ctx.strokeStyle=outline;ctx.strokeText(str,x,y,limit)}
 ctx.fillText(str,x,y,limit)
}
// Draw upgrade stars as polygons so missing symbol fonts do not obscure ownership.
function upgrades(amount,x,y,r){
 const n=Math.min(amount,BALANCE.maxLevel);
 for(let i=0;i<n;i++){
  const cx=x+(i-(n-1)/2)*r*2.12,points=[];
  for(let k=0;k<10;k++){
   const a=k*TAU*.1,len=k%2?r*.5:r;
   points.push([cx+sin(a)*len,y-cos(a)*len])
  }
  shape(points,yellow,ink,r*.16)
 }
}
function drawSky(){
 if(camAmount>.61||cam.pitch>1.18){
  ctx.fillStyle='#f0dbac';ctx.fillRect(0,0,W,H);
  let v=clamp(H/50,12,23);
  ctx.fillStyle='#d9bd8c';
  for(let y=0;y<H;y+=v)for(let x=0;x<W;x+=v)ctx.fillRect(x+((y/v)%2)*v/2,y,2,2);
  return
 }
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
function floorText(u,r,text,wide,tall,color){
 let a=screen(quay(u,r)),b=screen(quay(u,r,0,1)),d=screen(quay(u,r-1));
 if(a[2]<1||a[0]<-W||a[0]>W*2||a[1]<0||a[1]>H*1.3)return;
 ctx.save();ctx.transform((b[0]-a[0])*.01,(b[1]-a[1])*.01,(d[0]-a[0])*.01,(d[1]-a[1])*.01,a[0],a[1]);label(text,0,0,tall*100,color,null,0,wide*100);ctx.restore()
}

function ground(s,focusSquare) {
 for (let i=0;i<N;i++) {
  let lo=i-.5,hi=i+.5;
  poly([[0,0,-.28],quay(lo,20,-.28),quay(i,20,-.28),quay(hi,20,-.28)],'#57baca','#57baca',2);
  patch(lo-.002,hi+.002,18.5,40,'#dec49b','#dec49b',2);
 }
 for (let i=0;i<N;i++) {
  let a=i-.5,b=i+.5,q=SQUARES[i],pt=cameraPoint(at(i));
  // Avoid rebuilding the back of the board on foot.
  if (pt[2]<-18 || Math.abs(pt[0]) > 15 + (pt[2]+15)*W/(2*cam.f*xf)) continue;
  let near=camAmount<.62&&pt[2]<40;
  patch(a,b,18.65,19.42,'#b29278',ink,1.2);
  patch(a,b,19.42,20,'#f4d5aa',ink,1);
  patch(a,b,25.9,30.3,'#8e91a3','#555569');
  if (q.type==='start'||q.slug==='aker-brygge'||q.slug==='tjuvholmen') {
   patch(i+.012,b,29.4,40,'#62c9de',ink,1.5);
   if (near) for(let k=0;k<17;k++){
    let u=i+.035+rand(i+k)*.38,r=29.64+rand(i+2*k)*9.7;
    poly([quay(u,r),quay(u+.015+rand(2*k)*.05,r)],null,'#cff7fb',2)
   }
  }
  if(q.type==='park'||q.slug==='st-hanshaugen'||q.slug==='toyen')
    patch(a,b,30.34,40,'#99ca5e','#5b9254',1);
  for(let r of [26.55,28.13])patch(a,b,r,r+.13,'#dbd9da','#474050',near?1:.45);
  for(let k=0;k<6;k++){
   let u=a+k/6;
   if(near){
    patch(u,u+.075,29.03,29.11,'#ffecad',null,0,0,1);
    poly([quay(u,30.3),quay(u,32)],null,'#b79579',1);
   }
   let rr=R-5.8-(R-8)*rand(i*77+k),v=u+.08*sin(tm*.23+i+k);
   poly([at(v,rr,-.22,-.35),at(v,rr,-.22,.35)],null,'#9ee9e3',2)
  }
  const active=i===focusSquare,accent=stripe[i],pr=s.props?.[i];
  const owner=pr&&s.players.find(p=>p.id===pr.owner);
  patch(a,b,20,25.9,'#51495d',ink,1.8);
  patch(a+.012,b-.012,20.21,25.85,active?'#ffe9a9':(q.group?'#f2ddb8':'#f5e7c9'),ink,near?2.4:1.4);
  patch(a+.012,b-.012,20.21,21.52,accent,ink,near?2:1.1);
  patch(a+.017,b-.017,owner?25.22:25.54,25.84,owner?.color||accent,ink,1.45);
  if(active){patch(a+.03,b-.03,21.68,25.35,null,'#f8a433',near?3:2)}
  if(near){
   floorText(i,20.85,q.name.toUpperCase(),7.7,.96,q.group&&![4,5].includes(q.group)?paper:ink);
   if(owner&&pr.level){
    for(let j=0;j<pr.level;j++){
     let u=i+.092*(j-(pr.level-1)*.5);
     patch(u-.036,u+.036,25.32,25.76,yellow,ink,1)
    }
   }
   for(let j of [-1,1]){
    let p=i+j*.396;
    poly([quay(p-.048,22.58),quay(p+.011,22.58),quay(p+.063,23.13),quay(p+.011,23.68),quay(p-.048,23.68),quay(p+.004,23.13)],active?'#ea852e':'#ba9767',null);
   }
   for(let j=0;j<10;j++){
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
 let q=cameraPoint(p);if(q[2]<.5||Math.abs(q[0])>W*.5*q[2]/(cam.f*xf)+margin)return;
 let [x,y,d]=project(q);if(y<-120||y>H+cam.f*margin/d)return;
 queue.push({d:d+priority,fn:()=>fn(x,y,cam.f/d,d)})
}
function prop(k,u,r,s,flip=1){
 let p=quay(u,r,k==='yacht'?-.24:0),[w,h]=propSizes[k];add(p,(x,y,z,d)=>{
  let f=s*z/100;
  if(y-f*h>H||f*h<5)return;
  ctx.save();ctx.translate(x,y);ctx.scale(f*flip,f);
  ellipse(0,-1,w*.44,Math.min(11,w*.09),'#26133440');
  ctx.drawImage(propImg(k),-w/2,-h,w,h+7);ctx.restore()
 },s*w*.006+.4)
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
function building(i,u,side,w,h,front,type){
 // Each shop is built from world-space polygons. Window frames and shopfronts turn with the wall.
 const a=u*sector,qa=quay(u,front),f=(x,y,z=0)=>quay(u,front+z,y,x),sq=SQUARES[i];
 add(qa,(bx,by,z,d)=>{
  let tall=type==='glass',simple=z<17||camAmount>.45,wall=colors[i][side],roof=tall?'#445166':'#58505b';
  let ww=w/2,dep=3.7,l=clamp(z*.04,.9,3),left=-ww,right=ww;
  if(camAmount>0)h*=1-.71*camAmount;
  let xx=cam.x*cos(a)-cam.z*sin(a),sx=xx<0?-ww:ww;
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
 },w,1)
}

function flag(u,r){
 add(quay(u,r),(x,y,z)=>{
  if(z<12)return;
  ctx.save();ctx.translate(x,y);ctx.scale(z,z);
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
  ctx.save();ctx.translate(x,y);ctx.scale(z/100,z/100);
  shape([[0,0],[0,-176]],null,ink,9);
  ellipse(0,0,32,6,'#2d20574c');
  if(type==='tax'){
   ellipse(0,-165,61,61,'#fa564a',ink,6);ellipse(0,-165,46,46,paper);
   label('kr',0,-165,50,ink)
  }else if(type==='tip'){
   ctx.translate(0,-154);ctx.rotate(-.11);roundBox(-49,-66,98,132,9,'#f4a735',ink,5);
   roundBox(-41,-59,82,118,5,paper,ink,3);
   label('?',0,2,88,ink)
  }else if(type==='booze'){
   roundBox(-17,-235,34,86,6,'#3f7850',ink,6);
   roundBox(-38,-176,76,154,16,'#3f7850',ink,6);
   roundBox(-21,-241,42,21,4,yellow,ink,5);
   roundBox(-38,-139,76,80,5,paper,ink,5);label('18⁺',0,-100,36)
  }else{
   roundBox(-58,-217,116,100,17,'#4577c1',ink,6);
   for(let j=0;j<4;j++)shape([[-33+j*22,-201],[-33+j*22,-133]],null,paper,8);
   roundBox(-32,-259,64,40,11,sin(7*tm)>0?'#f8645c':'#8ce6ff',ink,6);
   roundBox(-44,-226,88,15,4,ink)
  }
  ctx.restore()
 },1)
}
function luggage(i){
 add(quay(i-.31,25.77),(x,y,z)=>{
  if(z<15)return;
  ctx.save();ctx.translate(x,y);ctx.scale(z*.01,z*.01);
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
function landscape(s){
 for(let i=0;i<N;i++){
  const sq=SQUARES[i],k=sq.slug||sq.type;
  const park=['toyen','park','st-hanshaugen'].includes(k);
  const harbor=['start','aker-brygge','tjuvholmen'].includes(k);
  let glass=['barcode','vaterland','tjuvholmen'].includes(k);
  for(let side of [0,1]){
   if((park||harbor)&&side===1)continue;
   let h=colors[i][2]+(side?rand(i*88)*3-1.9:0);
   if(k==='vaterland'&&side===1)h=5.6;
   h+=(s.props?.[i]?.level||0)*.92;
   if(k==='park')h=3.3;
   building(i,i+(side?.246:-.246),side,5.8,h,31.53,glass?'glass':'old')
  }
  if(camAmount<.63){
   prop('lamp',i-.466,25.91,1.53);
   if(!harbor&&k!=='brugata'&&k!=='barcode')prop('tree',i+.45,30.36,1.46+rand(i)*.5);
   if(park){
    for(let j=0;j<3;j++)prop('tree',i+.06+.14*j,31.73+rand(j)*1.4,2+rand(j)*.45);
    prop('scooter',i-.36,25.79,1.27)
   }
   if(['brugata','torggata','storgata'].includes(k)){
    prop('pigeon',i-.315,25.78,1.51);prop('scooter',i+.32,25.69,1.31)
   }
   if(k==='gronland'||k==='markveien')prop('fruit',i+.31,25.96,1.44);
   if(k==='vaterland'||k==='thorvald-meyers')prop('scooter',i+.29,25.97,1.3,-1);
   if(k==='bislett'||k==='karl-johan'||k==='start')flag(i-.427,30.51);
   if(k==='start'){opera(i);luggage(i)}
   if(k==='tjuvholmen')opera(i);
   if(['frogner','karl-johan','barcode'].includes(k))prop('eagle',i-.34,25.93,1.46);
   if(harbor)prop('yacht',i+.264,31.25+.06*sin(tm),1.49);
   if(!['street','park','start'].includes(sq.type))kiosk(i,sq.type)
  }
 }
 if(camAmount<.72){
  for(let k=0;k<6;k++)prop('tram',k*N/6+tm*.139-.24,27.42,1.35)
 }
 for(let j=0;j<5;j++)prop('yacht',tm*.055+j*N/5,7+sin(j*13)*3.7,1.55)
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
  return {...a,dx,dz:a.active?0:dz,n};
 })
}
function pawn(a,v){
 const {p,u,dx,dz,who,active,n}=a;
 const moving=active&&v.walk,emotion=active?v.mood||'idle':'idle';
 const facing=Math.sin(cam.yaw-u*sector),forward=v.reverse?-1:1;
 let view=moving?(forward*facing>.73?'back':forward*facing<-.64?(forward>0?'right3':'left3'):(forward*cos(cam.yaw-u*sector)>0?'right':'left')):dx>0?'left3':'right3';
 if(active&&emotion!=='idle'&&!moving)view='front';
 add(at(u,R+dz,0,dx),(x,y,z)=>{
  const scale=z*.013*(active?1:n<=2?.95:n<5?.78:.6);
  const c=scale*200;
  if(y-c>H+32||c<9)return;
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ellipse(2,0,73,19,'#281b3438');
  if(active)ellipse(0,-3,68,17,'#fff5ca77',p.color,6);
  let boost=emotion==='happy'?Math.abs(sin((v.elapsed??0)*7))*21:0;
  ctx.translate(0,-boost);
  drawActor(ctx,who,{phase:u*TAU*2.88,walk:moving?1:0,mood:emotion,time:tm,color:p.color,view});
  ctx.restore();
  if(!v.ignoreLabels&&c>55&&camAmount<.45&&(active||n<=4||p.id===v.myId)){
   const selected=p.id===v.myId;
   const text=selected?'YOU':p.name||'Player';
   const y1=y-scale*(214+boost)-10+(active?2*sin(tm*4):0);
   const fs=clamp(c*.078,10,16);
   ctx.font='800 '+fs+'px Arial, sans-serif';
   const w=clamp(ctx.measureText(text).width+21,35,112);
   roundBox(x-w/2,y1-fs-7,w,fs+9,7,active?yellow:paper,ink,2);
   ellipse(x-w/2+8,y1-fs*.5-2,4,p.color,ink,1.3);
   label(text,x+4,y1-fs*.5-2,fs,ink,null,0,w-17);
   if(active)shape([[x-5,y1+1],[x+5,y1+1],[x,y1+8]],yellow,ink,1.6)
  }
 },2,active?-6:-.32)
}
function deed(i,s){
 const pr=s.props[i],o=s.players.find(a=>a.id===pr.owner);
 if(!o)return;
 add(quay(+i+.339,25.81),(x,y,z)=>{
  if(z<21)return;
  ctx.save();ctx.translate(x,y);ctx.scale(z*.01,z*.01);
  shape([[0,-135],[0,-3]],null,ink,9);
  roundBox(-85,-192,170,70,10,paper,ink,5);
  roundBox(-84,-191,168,17,6,o.color,ink,3);
  label(o.name,0,-148,25,ink,null,0,152);
  if(pr.level)upgrades(pr.level,0,-100,18);
  ctx.restore()
 },1)
}
function mapLabels(s,people,v){
 if(camAmount<.56||v.ignoreLabels)return;
 ctx.save();ctx.globalAlpha=clamp((camAmount-.56)/.41);
 const font=clamp(Math.min(W/46,H/43),10,17);
 const [cx,cy]=screen([0,0,0]),size=clamp(Math.min(W,H)/775,.38,1.4);
 ctx.save();ctx.translate(cx,cy);ctx.rotate(-.089);ctx.scale(size,size);
 label('SLUMLORD',0,-19,40,paper,ink,6);label('O S L O',0,23,50,yellow,ink,7);
 ctx.restore();
 const mid=camAmount>.96, height=font+8;
 const land=SQUARES.map((q,i)=>{
  const [x,y]=screen(at(i,R+11)),[px,py]=screen(at(i,R));
  const owner=s.players.find(p=>p.id===s.props?.[i]?.owner);
  const compact=W<760||H<510;
  const t=q.name,txt=compact?({'Anonymous Tip':'Tip','Thorvald Meyers gate':'Thorvald M.','St. Hanshaugen':'St. Hansh.','Sofienberg Park':'Sofienberg','Ticket Inspector':'Inspector'}[t]||t):t;
  ctx.font='800 '+font+'px Impact, "Arial Black", sans-serif';
  const w=Math.min(ctx.measureText(txt).width+17,Math.max(62,W*.184));
  return {x,y,a:px,b:py,i,txt,w,owner};
 });
 // Keep every label legible and clickable even around the top/bottom of the ring.
 for(let sign of [-1,1]){
  let side=land.filter(p=>sign===1?p.x>=cx:p.x<cx).sort((a,b)=>a.y-b.y);
  let room=Math.min(H*.81,Math.max(height*side.length+12,H*.759));
  let pad=Math.min(height+1,room/side.length);
  let prev=cy-room/2-pad;
  for(let k=0;k<side.length;k++){
   const p=side[k],target=cy+room*((k+.5)/side.length-.5);
   p.y=clamp(mix(p.y,target,.27),prev+pad,cy+room/2-(side.length-k-1)*pad);
   prev=p.y;
   p.y=clamp(p.y,height/2+3,H-height/2-3);
   p.x=clamp(p.x+sign*(p.w*.5+3),sign<0?p.w/2+4:cx+p.w/2+3,sign<0?cx-p.w/2-3:W-p.w/2-4);
   shape([[p.x,p.y],[p.a,p.b]],null,ink,1.6);
   ellipse(p.a,p.b,4,4,p.owner?.color||stripe[p.i],ink,1.3)
  }
 }
 for(let p of land){
  const {x,y,w,i,owner,txt}=p;
  roundBox(x-w/2,y-height/2,w,height,5,paper,ink,1.7);
  roundBox(x-w/2+2,y-height/2+2,6,height-4,2,owner?.color||stripe[i],null);
  label(txt,x+3,y+1,font,ink,null,0,w-11);
  const level=s.props?.[i]?.level;
  if(owner&&level)for(let j=0;j<level;j++){
   ctx.fillStyle=ink;ctx.fillRect(x-w/2+3,y+height/2-5-j*(height-5)/4,4,2)
  }
  if(mid)mapHits.push({x,y,w,h:height,i})
 }
 // Head markers scale independently of the close-range puppets.
 for(let a of people.slice().sort((a,b)=>Number(a.active)-Number(b.active))){
  let [x,y]=screen(at(a.u,R-2.6+a.dz*1.45,0,a.dx*1.36));
  let r=clamp(Math.min(W,H)/57,7,17)*(a.active?1.22:(a.n>3?.73:.91));
  ctx.save();ctx.translate(x,y);ellipse(0,0,r,r,a.p.color,a.active?yellow:ink,3);
  ctx.clip();ctx.scale(r/54,r/54);ctx.translate(0,152);
  drawActor(ctx,a.who,{time:tm,view:a.dx>0?'left3':'right3',color:a.p.color});
  ctx.restore();
 }
 ctx.restore()
}
function hit(x,y){
 if(!cam)return -1;
 let tag=mapHits.find(p=>Math.abs(x-p.x)<=p.w/2+1&&Math.abs(y-p.y)<=p.h/2+1);
 if(tag)return tag.i;
 const v=(y-midY)/cam.f,d=cam.y/(v*cam.a+cam.b);
 if(!(d>0))return -1;
 const dx=(x-W/2)*d/(cam.f*xf),dz=d*(cam.a-v*cam.b);
 const X=cam.x+dx*cam.c+dz*cam.s, Z=cam.z-dx*cam.s+dz*cam.c;
 if(Math.abs(Math.hypot(X,Z)-R)>(camAmount>.6?8:3.4))return -1;
 return wrap(Math.round(Math.atan2(X,Z)/sector))
}
function render(s,v={}){
 if(!canvas||!s)return;
 size();if(!W||!H)return;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 queue=[];mapHits=[];tm=v.time??0;camAmount=clamp(v.map??0);aim(v);
 const people=playerSet(s,v),active=people.find(p=>p.active);
 drawSky();ground(s,active?.i??wrap(Math.round(v.u||0)));landscape(s);
 if(camAmount<.68){
  if(!v.ignoreLabels)for(const i of Object.keys(s.props||{}))deed(i,s);
  for(const a of people)pawn(a,v);
 }
 queue.sort((a,b)=>b.d-a.d);
 for(let item of queue)item.fn();
 mapLabels(s,people,v)
}
window.OsloCity={render,hit,R,sector,project:(u,r=R,h=0,dx=0)=>cam?screen(at(u,r,h,dx)):[-1,-1,-1]};
})();
