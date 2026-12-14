'use strict';
const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos, clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), mix=(a,b,k)=>a+(b-a)*k, ease=k=>k*k*(3-2*k), wrap=a=>(a%15+15)%15;
const names=['Brugata','Vaterland','Grønland','Tøyen','Storgata','Torggata','Grünerløkka','St. Hanshaugen','Majorstuen','Bogstadveien','Frogner','Karl Johan','Aker Brygge','Tjuvholmen','Barcode'];
const price=[120,145,180,205,240,260,310,345,380,420,470,510,575,650,760];
const ink='#191829', paper='#fff6db', yellow='#ffca37', team=['#ff6245','#38d4c3'];
const group=['#dd8254','#dd8254','#74d1e9','#74d1e9','#e67db9','#e67db9','#ff9447','#ff9447','#fa6454','#fa6454','#ffcd38','#ffcd38','#66cc8b','#66cc8b','#7298fa'];
const world=document.getElementById('world'),ctx=world.getContext('2d',{alpha:false});
const sector=TAU/15, R=23;
let W,H,dpr,cam,tm=0,queue=[],marks=[],mapHits=[],camAmount=0;
function size(){
 W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,1.8,2200/W);
 world.width=Math.round(W*dpr);world.height=Math.round(H*dpr);
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.lineJoin='round';ctx.lineCap='round';
}
size();addEventListener('resize',size);
const at=(u,r=R,h=0,dx=0)=>[sin(u*sector)*r+cos(u*sector)*dx,cos(u*sector)*r-sin(u*sector)*dx,h];
const point=(p,h)=>[p[0],p[1],h];
const rand=i=>{let k=sin(i*762.4863+1.22)*4138.472;return k-Math.floor(k)};
function aim(u,r,h,yaw,pitch,dist){
 const f=Math.min(H*1.16,W*1.12),[x,z]=at(u,r),c=cos(yaw),s=sin(yaw),a=cos(pitch),b=sin(pitch);
 cam={x:x-dist*a*s,z:z-dist*a*c,y:h+dist*b,c,s,a,b,f,pitch,yaw,dist};
}
function cameraPoint(p){
 let x=p[0]-cam.x,z=p[1]-cam.z,y=p[2]-cam.y,d=x*cam.s+z*cam.c;
 return [x*cam.c-z*cam.s,-y*cam.a-d*cam.b,d*cam.a-y*cam.b]
}
function project(q){return [W/2+cam.f*q[0]/q[2],H*(.49-.053*camAmount)+cam.f*q[1]/q[2],q[2]]}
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
 for(let j=0;j<=n;j++){let u=mix(u0,u1,j/n);a.push(at(u,r0,h));b.push(at(u,r1,h))}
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
 ctx.font=sz+'px Impact, "Arial Black", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=col;
 if(outline){ctx.lineWidth=l;ctx.strokeStyle=outline;ctx.strokeText(str,x,y,limit)}
 ctx.fillText(str,x,y,limit)
}
function drawSky(){
 if(camAmount>.61){
  ctx.fillStyle='#f0dbac';ctx.fillRect(0,0,W,H);
  let v=clamp(H/50,12,23);
  ctx.fillStyle='#d9bd8c';
  for(let y=0;y<H;y+=v)for(let x=0;x<W;x+=v)ctx.fillRect(x+((y/v)%2)*v/2,y,2,2);
  return
 }
 const h=H*.49-cam.f*Math.tan(cam.pitch),dy=Math.max(h,10);
 let sky=ctx.createLinearGradient(0,0,0,dy);sky.addColorStop(0,'#64c9ed');sky.addColorStop(1,'#ffe9bf');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 if(h < -80)return;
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
 let a=screen(at(u,r)),b=screen(at(u,r,0,1)),d=screen(at(u,r-1));
 if(a[2]<1||a[0]<-W||a[0]>W*2||a[1]<0||a[1]>H*1.3)return;
 ctx.save();ctx.transform((b[0]-a[0])*.01,(b[1]-a[1])*.01,(d[0]-a[0])*.01,(d[1]-a[1])*.01,a[0],a[1]);label(text,0,0,tall*100,color,null,0,wide*100);ctx.restore()
}
function ground(st){
 // The quay, rails and thirty-metre sightlines all share one set of world coordinates.
 for(let i=0;i<15;i++){
  let lo=i-.5,hi=i+.5;
  poly([[0,0,-.28],at(lo,20,-.28),at(i,20,-.28),at(hi,20,-.28)],'#56baca','#56baca',2);
  patch(lo-.002,hi+.002,18.5,38,'#dec49b','#dec49b',2);
 }
 for(let i=0;i<15;i++){
  let a=i-.5,b=i+.5;
  patch(a,b,18.65,19.42,'#b29278',ink,1.4);
  patch(a,b,19.42,20,'#f4d5aa',ink,1);
  patch(a,b,25.9,30.3,'#8e91a3','#555569');
  if(i===12||i===13){
   patch(i+.065,b,29.35,36.5,'#68cfe1',ink,1.7);
   for(let k=0;k<9;k++){
    let u=i+.095+rand(i+k)*.32,r=29.7+rand(i*k)*5.25;
    poly([at(u,r),at(u+.045,r)],null,'#caf0f6',2)
   }
  }
  for(let r of [26.55,28.13])patch(a,b,r,r+.13,'#dbd9da','#474050',1.1);
  for(let k=0;k<6;k++){
   let u=a+k/6;
   patch(u,u+.075,29.03,29.11,'#ffecad');
   patch(u,u+.0009,30.3,31.9,'#b79579');
   {
    let rr=17.5-13*rand(i*77+k),v=u+.08*sin(tm*.23+i+k);
    poly([at(v,rr,-.22,-.35),at(v,rr,-.22,.35)],null,'#9ee9e3',2)
   }
  }
  const owner=st.owners[i],active=wrap(Math.round(st.pos))===i,accent=owner<0?group[i]:team[owner];
  patch(a,b,20,25.9,'#51495d',ink,2);
  patch(a+.012,b-.012,20.21,25.85,active?'#ffe9a9':'#f2ddb8',ink,2.5);
  patch(a+.012,b-.012,20.21,21.52,accent,ink,2);
  patch(a+.017,b-.017,25.54,25.84,accent,ink,1.5);
  if(active){patch(a+.03,b-.03,21.68,25.35,null,'#f8a433',3)}
  if(camAmount<.72){
   floorText(i,20.84,names[i].toUpperCase(),6.25,.93,ink);
   for(let j of [-1,1]){
    let p=i+j*.393;
    poly([at(p-.048,22.58),at(p+.011,22.58),at(p+.063,23.13),at(p+.011,23.68),at(p-.048,23.68),at(p+.004,23.13)],active?'#ea852e':'#ba9767',null);
   }
   for(let j=0;j<14;j++){
    let k=i*666+j*19,u=i+rand(k)*.79-.395,r=21.85+rand(k+1)*3.28;
    poly([at(u,r),at(u+.015*rand(k+2),r+.012)],null,'#865d3c55',1.35)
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
function prop(k,u,r,s,flip=1){
 let p=at(u,r,k==='yacht'?-.24:0),[w,h]=propSizes[k];add(p,(x,y,z,d)=>{
  let f=s*z/100;
  if(y-f*h>H||f*h<5)return;
  ctx.save();ctx.translate(x,y);ctx.scale(f*flip,f);
  ellipse(0,-1,w*.44,Math.min(11,w*.09),'#26133440');
  ctx.drawImage(propImg(k),-w/2,-h,w,h+7);ctx.restore()
 },s*w*.006+.4)
}
const colors=[
 ['#efad53','#ef785b'],['#85aec6','#ac9d92'],['#f6bd5b','#da7355'],['#b7e4c3','#eeb74d'],['#abe1dd','#ed915c'],
 ['#c36b55','#edb963'],['#f2a7a7','#92dac5'],['#b84337','#ffdc8e'],['#faf0cd','#92b4cf'],['#f4d59c','#df8385'],
 ['#ffe9c3','#ffda92'],['#f5cb67','#dfab64'],['#af5841','#d89565'],['#d3e4ed','#7fb5c4'],['#4f6482','#f8f6dc']
];
const shops=['KEBAB','HOTELL','FRUKT','BOTANISK','KIOSK','NATTÅPENT','KAFFE','PARKEN','KINO','SALG','SALONG','GRAND','BRYGGA','GALLERI','BAR'];
function building(i,u,side,w,h,front,type){
 // Each shop is built from world-space polygons. Window frames and shopfronts turn with the wall.
 const a=u*sector,qa=at(u,front),f=(x,y,z=0)=>at(u,front+z,y,x);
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
  if(!tall){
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
    if(i===0&&k===1&&j===0)poly([f(a-.17,y+.05),f(b+.15,v-.2),f(b+.13,v+.09),f(a-.18,y+.3)],'#bf8053',ink,l*.8)
   }
  }
  rect(left,.03,right,.25,'#876c6f');rect(left+.28,.09,left+1.58,2.3,'#383344');
  rect(left+.46,.86,left+1.38,2.12,'#7b9db2',ink,l*.7);rect(left+1.23,.62,left+1.38,.74,yellow,null);
  rect(left+1.91,.4,right-.29,2.28,'#456179');
  rect(left+2.05,.5,right-.44,2.16,tall?'#65bcd0':'#ffc67a',ink,l*.5);
  if(i===0&&side===1){
   rect(1,.48,1.07,2.1,'#897762');
   poly([f(.37,1.95),f(1.75,1.95),f(1.4,.7),f(.8,.76)],'#ac5129',ink,l);
   for(let j=0;j<4;j++)poly([f(.57+j*.065,1.77-j*.22),f(1.52-j*.06,1.81-j*.22)],null,'#f5a653',l)
  }else{
   for(let j=0;j<3;j++){let x=left+2.2+j*(w-2.75)/3;rect(x,.49,x+.41,.94+rand(j+i)*.45,colors[(i+j+2)%15][side],ink,l*.6)}
   rect(.24,.35,.36,2.2,ink,null)
  }
  if(side===1||i===4){
   const tint=['#df4842','#4c857c','#3b9c5b','#437345','#3e739a','#e7544a'][i%6];
   for(let k=0;k<9;k++){
    let a=left+k*w/9,b=a+w/9,c=k%2?paper:tint;
    poly([f(a,2.65),f(b,2.65),f(b,2.13,-.64),f(a,2.13,-.64)],c,ink,l*.68);
    rect(a,1.99,b,2.16,c,ink,l*.65,-.64)
   }
  }
  if(side===0&&d>3&&z>20&&cam.c*cos(a)+cam.s*sin(a)>.25){
   rect(-ww+.22,2.19,ww-.21,2.99,i%2?'#213c52':'#a53439',ink,l);
   let p=screen(f(0,2.59)),q=screen(f(1,2.59)),b=screen(f(0,1.59));
   ctx.save();ctx.transform(q[0]-p[0],q[1]-p[1],b[0]-p[0],b[1]-p[1],p[0],p[1]);ctx.scale(.01,.01);
   label(shops[i],0,0,63,paper,null,0,(w-.85)*100);ctx.restore()
  }
 },w,1)
}
function landscape(){
 for(let i=0;i<15;i++){
  let glass=i===14||i===13||i===1;
  for(let side of [0,1]){
   if((i===3||i===7||i===12||i===13)&&side===1)continue;
   let h=[6.6,11.8,6.4,4.7,8,6.9,7.1,4.9,7,8,8.8,7.2,6.5,8.8,13.5][i]+(side?rand(i*88)*3-1.9:0);
   if(i===1&&side===1)h=5.6;
   building(i,i+(side?.246:-.246),side,6.5,h,31.53,glass?'glass':'old');
  }
  if(camAmount<.63){
   prop('lamp',i-.47,25.91,1.67,1);
   if(i!==0&&i!==14)prop('tree',i+.45,30.36,1.65+rand(i)*.52);
   if([3,7,10].includes(i))for(let k=0;k<3;k++)prop('tree',i+.06+.14*k,31.73+rand(k)*1.4,2+rand(k)*.45);
   if(i===0||i===5){prop('pigeon',i-.332,25.78,1.52);prop('scooter',i+.3,25.69,1.38)}
   if(i===2||i===6)prop('fruit',i+.31,25.96,1.49);
   if(i===1)prop('scooter',i+.29,25.97,1.3,-1);
   if([4,8,9,11].includes(i))prop('scooter',i-.32,25.83,1.43);
   if(i>9)prop('eagle',i-.38,25.93,1.46);
   if(i===12||i===13)prop('yacht',i+.29,31.3,1.75);
  }
 }
 if(camAmount<.72){
  for(let k=0;k<3;k++){let u=k*5+tm*.137+.015;prop('tram',u,27.48,1.43)}
 }
 for(let j=0;j<4;j++)prop('yacht',tm*.045+j*3.75,13+sin(j*13)*1.8,1.28);
}
function pawn(st,j){
 const pl=st.players[j],u=pl.u;
 const p=at(u,R+(j? .26:-.28),0, j?1.06:-1.06);
 let active=j===st.turn;
 add(p,(x,y,z,d)=>{
  let scale=z*.013*(1+camAmount*.26),walk=st.walk&&active;
  let ang=cam.yaw-u*sector,view=walk?(sin(ang)>.72?'back':sin(ang)<-.69?'right3':cos(ang)<0?'left':'right'):(j?'left3':'right3');
  if(active&&st.mood!=='idle'&&!walk)view='front';
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ellipse(2,0,73,19,'#281b3438');
  if(active&&camAmount<.8)ellipse(0,-3,68,17,'#fff5ca77',team[j],6);
  let boost=active&&st.mood==='happy'?Math.abs(sin(st.elapsed*7))*21:0;
  ctx.translate(0,-boost);
  drawActor(ctx,j,{phase:pl.u*TAU*2.88,walk:walk?1:0,mood:active?st.mood:'idle',time:tm,view});
  ctx.restore();
  if(camAmount<.5&&active){
   let y1=y-scale*222-5+3*sin(tm*4);
   shape([[x-10,y1-12],[x+10,y1-12],[x,y1]],yellow,ink,2.6)
  }
 },2,-.28);
}
function mapLabels(st){
 if(camAmount<.55)return;
 ctx.save();ctx.globalAlpha=clamp((camAmount-.55)/.4);mapHits=[];
 const font=clamp(Math.min(W/64,H/45),10,19);
 let [cx,cy]=screen([0,0,0]),size=clamp(Math.min(W,H)/728,.46,1.45);
 ctx.save();ctx.translate(cx,cy);ctx.rotate(-.089);ctx.scale(size,size);
 label('O S L O',0,-31,18,paper,ink,4);
 label('BUDKRIG',0,7,51,ink,ink,8);label('BUDKRIG',0,3,51,yellow,ink,6);
 ctx.restore();
 for(let i=0;i<15;i++){
  let [x,y]=screen(at(i,31.4)),[a,b]=screen(at(i,23)),owner=st.owners[i];
  ctx.font=font+'px Impact, Arial Black, sans-serif';
  let text=names[i],w=Math.min(ctx.measureText(text).width+16,W*.218+4),h=font+9;
  x=clamp(x,w/2+6,W-w/2-6);
  shape([[x,y],[a,b]],null,ink,2);
  if(!st.players.some(p=>wrap(Math.round(p.u))===i))ellipse(a,b,5,5,owner<0?group[i]:team[owner],ink,1.8);
  roundBox(x-w/2,y-h/2,w,h,5,owner<0?paper:team[owner],ink,1.8);
  label(text,x,y+.5,font,ink,null,0,w-9);mapHits.push({x,y,w,h,i})
 }
 for(let j=0;j<2;j++){
  let [x,y]=screen(at(st.players[j].u,R,0,j?1.38:-1.38));
  let r=clamp(Math.min(W,H)/50,9,19);
  ctx.save();ctx.translate(x,y);ellipse(0,0,r,r,team[j],st.turn===j?yellow:ink,3);
  ctx.clip();ctx.scale(r/54,r/54);ctx.translate(0,152);drawActor(ctx,j,{time:tm,view:j?'left3':'right3'});ctx.restore();
 }
 ctx.restore()
}
function renderCity(st){
 marks=[];queue=[];mapHits=[];
 drawSky();ground(st);landscape();
 pawn(st,0);pawn(st,1);
 queue.sort((a,b)=>b.d-a.d);
 for(let item of queue)item.fn();
 mapLabels(st)
}
