// Additional paper scenery. All geometry, including the tiny models seen from
// above, is anchored to the table. The camera only determines visible faces.
(() => {
'use strict';
const ink='#201c2a',cream='#fff1cf',gold='#ffc43d',rust='#a44537';
const {sin,cos,PI}=Math;

// Local coordinates are (across, up, away). Use the same solids at street and
// model scale without tilting the facade back toward the viewer on every pan.
function model(e,f,stroke) {
 const {cam,poly}=e;
 const o=f(0,0,0),a=f(1,0,0),b=f(0,0,1);
 const along=p=>((p[0]-o[0])*(cam.x-o[0])+(p[1]-o[1])*(cam.z-o[1]));
 const cx=along(a),cz=along(b);
 const paint=(pts,c,edge=ink,t=stroke)=>poly(pts.map(p=>f(...p)),c,edge,t);
 function rect(x,y,X,Y,c,z=0,edge=ink,t=stroke){
  poly([f(x,y,z),f(X,y,z),f(X,Y,z),f(x,Y,z)],c,edge,t);
 }
 function box(x,z,w,d,y,h,c,top=cream,shade='#44223558'){
  const L=x-w/2,R=x+w/2,F=z-d/2,B=z+d/2,Y=y+h;
  if(cx<L||cx>R){
   const k=cx<L?L:R;
   const wall=[f(k,y,F),f(k,y,B),f(k,Y,B),f(k,Y,F)];
   poly(wall,c,ink,stroke);poly(wall,shade,null);
  }
  if(cz<F||cz>B)rect(L,y,R,Y,c,cz<F?F:B);
  if(cam.y>Y)poly([f(L,Y,F),f(R,Y,F),f(R,Y,B),f(L,Y,B)],top,ink,stroke);
 }
 function gable(x,z,w,d,h,r,c){
  const l=x-w/2,k=x+w/2,A=z-d/2,B=z+d/2;
  for(const s of cx<x?[k,l]:[l,k]){
   const pts=[f(s,h,A),f(s,h,B),f(x,h+r,B),f(x,h+r,A)];
   poly(pts,c,ink,stroke);
   if(s===k)poly(pts,'#40294447',null);
  }
  const q=cz<z?A:B;
  if(cz<A||cz>B)paint([[l,h,q],[x,h+r,q],[k,h,q]],c);
 }
 return {paint,rect,box,gable,cx,cz};
}

// The four buyable improvements are miniature buildings on the property.
function improvement(e,i,level,c){
 const f=(x,y,z=0)=>e.quay(i,25.23+z,y,x+2.85);
 e.add(f(0,0),(px,py,z)=>{
  const l=e.clamp(.041*z,1,3.3);
  const {paint,rect,box,gable,cz}=model(e,f,l);
  paint([[-1.57,.01,-.74],[1.57,.01,-.74],[1.85,.01,.85],[-1.06,.01,1.1]],'#40254640',null);
  box(0,0,2.96,1.44,0,.13,c,cream);
  if(level===1){
   gable(0,0,2.72,1.28,.14,1.62,c);
   const u=cz<0?-.65:.65;
   paint([[-.75,.15,u],[0,1.65,u],[.57,.15,u]],'#352739');
   paint([[-.73,.15,u],[0,1.65,u],[-.29,.37,u]],cream);
   for(let dx of [-1.3,1.3])paint([[0,1.79,u],[dx,.17,u]],null,cream,l*.57);
   return
  }
  const cottage=level===2, grand=level===4;
  const h=cottage?1.35:grand?3.91:2.95,w=cottage?2.16:2.48;
  box(0,0,w,1.17,.13,h,grand?'#ffe4af':c,'#674c63');
  if(cottage){
   gable(0,0,2.55,1.39,h+.13,.99,'#be4633');
   box(.75,.11,.33,.29,1.86,.75,rust,rust);
   box(.75,.11,.45,.4,2.61,.1,cream,'#594448');
  }else{
   box(0,0,w+.22,1.35,h+.09,.19,grand?gold:cream,grand?c:'#71515f');
   if(grand)box(0,0,1.28,.75,h+.27,.48,c,gold);
  }
  if(Math.abs(cz)<.59)return;
  const u=cz<0?-.6:.6;
  rect(-.26,.13,.26,1.03,'#462e3c',u);
  rect(.11,.54,.19,.64,gold,u,null);
  const rows=cottage?1:grand?4:3;
  for(let j=0;j<rows;j++)for(let k=-1;k<=1;k++){
   if(!k&&!j)continue;
   let x=k*(cottage?.66:.79),y=.52+j*.86;
   rect(x-.21,y,x+.21,y+.44,(j+k)%3?'#91e0fa':gold,u,ink,l*.7);
   if(cottage)rect(x-.21,y+.23,x+.21,y+.27,cream,u,null)
  }
  if(!cottage){
   for(let j=1;j<rows;j++)rect(-1.22,j*.86+.28,1.22,j*.86+.38,cream,u,ink,l*.47);
   if(grand){
    for(let k=-3;k<=3;k++)rect(k*.24-.12,.91,k*.24+.12,1.21,k%2?cream:c,u,ink,l*.57);
    rect(-.45,h+.14,.45,h+.97,c,u);
    for(let k of [-.17,.17])rect(k-.048,h+.31,k+.048,h+.78,cream,u,null);
    rect(-.19,h+.49,.19,h+.59,cream,u,null)
   }
  }
 },2)
}

// Fixed outlying skerries give the player a sense of the harbour's scale
// when the camera rises or turns over the centre of town.
function skerries(e){
 const {add,poly,rand}=e;
 const outline=[[1.06,.12],[.84,.66],[.29,.87],[-.08,.66],[-.57,.87],[-1.07,.42],[-.93,-.23],[-.65,-.92],[.1,-1.05],[.61,-.63]];
 for(const [x,z,size,site] of [[-76,11,1.14,0],[73,-9,.92,1],[-14,-75,.95,2],[14,76,1.07,3]]){
  const f=(a,y,b=0)=>[x+a*size,z+b*size,y*size];
  add(f(0,0),(X,Y,scale)=>{
   const stroke=e.clamp(scale*.13,.8,1.45);
   const island=(r,h,c,s=ink)=>poly(outline.map(([a,b])=>f(a*r,h,b*r*.8)),c,s,stroke);
   island(12.3,-.61,'#8dd4ce',null);island(10.4,-.41,'#786275');
   island(10,.44,'#b5aaa3');island(8.52,.59,'#7a9e4b');
   const pine=(a,b,j)=>{
    const h=1.42+rand(j)*2.73;
    for(let k=0;k<3;k++){
     const r=h*(.41-.057*k),top=f(a,.62+h*(.67+k*.23),b);
     const base=[[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dz])=>f(a+dx*r,.62+k*.24*h,b+dz*r));
     poly(base,'#285451',ink,stroke);
     for(let t=0;t<4;t++)poly([base[t],base[(t+1)%4],top],t%2?'#355d4c':'#5f984b',ink,stroke*.67)
    }
   };
   for(let j=0;j<6;j++)pine(-6+j*1.97,2.57+rand(j+site)*.93,j*13+site);
   const {box,gable,rect,cz}=model(e,f,stroke);
   box(-2,-7.12,1.29,8.51,-.52,.82,'#996553','#dfad65');
   box(-1,-10.56,4.74,1.15,-.52,.82,'#916446','#eac17e');
   if(site%2){
    box(1,0,3.14,3.14,.48,2.42,cream);
    box(1,0,2.24,2.24,2.9,2.39,'#dc4944');
    box(1,0,2.24,2.24,5.29,2,cream);
    box(1,0,3.19,3.19,7.29,.38,ink);
    box(1,0,2.12,2.12,7.67,1.34,gold);
    gable(1,0,2.93,2.93,9.01,1.63,'#c63536');
    rect(.47,.62,1.52,2.09,ink,cz>0?1.58:-1.58)
   }else for(let j=0;j<3;j++){
    const a=(j-1)*3.65,b=-1.41+j*.39;
    box(a,b,3.15,3.68,.48,2.43,['#b23e36','#ebc061','#ac5650'][j]);
    gable(a,b,3.6,4.05,2.91,1.78,'#524a56');
    rect(a-.48,.57,a+.43,2.18,cream,b+(cz>b?1.85:-1.85))
   }
  },15*size)
 }
}

function outskirts(e){
 const {patch,quay,poly,rand}=e;
 // Continue the footpaths through Tøyen, Sofienbergparken and St. Hanshaugen.
 const grove=(u,r,size,k)=>{
  const [sx,sy,d]=e.screen(quay(u,r,1.62));
  if(d<1||sx< -86||sy< -86||sx>innerWidth+86||sy>innerHeight+86)return;
  const p=(x,z,y)=>quay(u,r+z*size,y*size,x*size);
  const crown=[[.21,1.04],[-.66,.84],[-1.06,-.24],[-.71,-.74],[.21,-1.09],[.95,-.54],[1.1,.41]];
  poly(crown.map(([x,z])=>p(x+.31,z-.29,.07)),'#35433d60',null);
  poly(crown.map(([x,z])=>p(x,z,1.38)),'#4e8441',ink,.94);
  poly(crown.map(([x,z])=>p(x*.81,z*.81,2.49)),['#86b948','#a7c94b','#70ac55'][k%3],ink,.86);
  poly([p(-.47,.11,2.62),p(-.18,.53,2.62),p(.34,.38,2.62)],null,'#d4dd78',1.36)
 };
 for(const i of [6,14,15]){
  const corner=i===14;
  const foot=(u,r)=>quay(i+u,r,.08);
  const path=[foot(.16,30.34),foot(.04,35.88),foot(-.13,38.77),foot(-.07,41.45),foot(.14,46),foot(.08,50)];
  poly(path,null,'#758849',4.82);poly(path,null,'#ecda95',3.63);
  patch(i-.5,i+.5,37.08,38.55,'#e6cb92','#7b8d4d',.7,.08,corner?8:1);
  patch(i-.5,i+.5,43.78,44.91,'#dbbc86','#7b8d4d',.7,.08,corner?8:1);
  for(let j=0;j<5;j++){
   const r=31.8+j*3.48;
   const count=corner?8:2;
   for(let k=0;k<count;k++){
    const seed=643*i+j*17+k*47,u=-.44+(k+.54)*.88/count;
    if(j===0&&u<.08||corner&&Math.abs(u)<.14||j===2&&k%4===0)continue;
    grove(i+u+(rand(seed)-.5)*.057,r+rand(seed+36)*.66,.84+rand(seed+1)*.56,seed)
   }
  }
 }
 // Boat slips beside the station and the two western quays.
 for(const i of [0,23,25]){
  const corner=i===0;
  patch(i+.415,i+.5,30.32,39.97,'#b88457',ink,.85,.05);
  const boat=(u,r,c)=>{
   const p=(x,z,y=.25)=>quay(i+u,r+z,y,x);
   poly([p(-.72,-1.6),p(-.78,.68),p(0,1.67),p(.78,.68),p(.72,-1.6)],cream,ink,1.2);
   poly([p(-.56,-.76,.5),p(-.43,.37,.5),p(.41,.37,.5),p(.56,-.76,.5)],c,ink,.94);
   poly([p(-.42,.46,.54),p(0,1.22,.54),p(.43,.46,.54)],'#93cada','#416977',.7)
  };
  for(const r of [31.5,36.47]){
   patch(i+.19,i+.424,r,r+.63,'#ce975b',ink,.73,.07,corner?4:1);
   boat(.29,r+2.22,r===31.5?'#cd5c42':'#466893');
   if(corner)boat(.11,r+1.63,'#a74637');
   for(let j=0;j<3;j++){
    const u=i+.07+rand(i+j*24)*.12;
    poly([quay(u,r+j,.1,-.31),quay(u,r+j,.1,.31)],null,'#bbefff',1.3)
   }
  }
 }
 for(let i=0;i<28;i++){
  if(i===6||i===14||i===15)continue;
  patch(i-.502,i+.502,46.69,48.23,'#a8978b',null,.7,.04);
  for(let j=0;j<2;j++)grove(i-.38+j*.56,47.79+rand(43*i+j)*.81,.72+.54*rand(39*i+j),i+j)
 }
}

function ground(e){
 const {ctx,add,poly,clamp,tm}=e;
 skerries(e);
 // Keep the scenery out of a street-level camera standing inside the island.
 const alpha=clamp((e.cam.y-8)/5);
 if(alpha===0)return;
 outskirts(e);
 // Keep the island the same height all the way from the pier to the rooftops.
 const p=(x,z,y=0)=>[x*1.12,z*1.12,y];
 const floor=(pts,c,line=null,w=1,h=.01)=>poly(pts.map(([x,z])=>p(x,z,h)),c,line,w);
 const slab=(x,z,w,d,c,line=null)=>floor([[x,z],[x+w,z],[x+w,z+d],[x,z+d]],c,line);
 ctx.save();ctx.globalAlpha=alpha;
 const island=[[-20,-13],[-11,-13],[-11,-7],[-8,-7],[-8,-4],[-1,-4],[-1,-8],[4,-8],[4,-5],[8,-5],[8,-14],[17,-14],[20,-10],[20,11],[16,15],[16,18],[-11,18],[-11,16],[-18,16],[-21,13]];
 floor(island.map(([x,z])=>[x,z-1]),'#957363',ink,1.5);
 floor(island,'#efcf9b',ink,1.5);
 // Slottsparken, the harbour and a crooked, bridged Akerselva.
 floor([[-20,10],[-19,14],[-10,14.8],[-10,17],[5,17],[4,10]],'#88b953','#557c4c');
 slab(-17,-11.9,5.2,9.8,'#9cbb56');
 slab(11,1,7.5,5.58,'#a7c95f');
 slab(14,1,1.16,5.58,'#ecc898');
 floor([[4,-8],[4.7,2],[2.9,5],[6,13],[6,18],[9,18],[8.7,13],[6.4,5],[7.8,2],[8,-8]],'#50bacc','#2c6479',1.1);
 for(const [x,z,w,d] of [[-19,7.1,38,2.25],[-19,-1.61,38,1.94],[-10.5,-6,2,21],[-1.79,-3,2,10],[9.4,-6,2,22]]){
  slab(x,z,w,d,'#858598','#615769');
  for(let i=1;i<Math.max(w,d)-1;i+=3){
   if(w>d)slab(x+i,z+d*.5,1.33,.14,cream);
   else slab(x+w*.5,z+i,.14,1.33,cream)
  }
 }
 for(let k=0;k<4;k++){
  const x=-18+k*1.91;
  slab(x,-17.2+(k%2),.89,4.3,'#c8955d',ink);
 }
 for(let k=0;k<12;k++){
  const x=-17.5+k*3+.36*sin(tm*.78+k),z=-19+.98*cos(k*1.9);
  floor([[x,z],[x+.38,z+.13],[x+.79,z],[x+1.25,z+.16]],null,'#d1ffff',1.2)
 }
 ctx.restore();
 // Give each building its own depth. Streets cross in world space even as
 // the player turns the board by hand.
 function structure(x,z,w,d,h,draw){
  const f=(a,y,b=0)=>p(x+a,z+b,y);
  ctx.save();ctx.globalAlpha=alpha;
  floor([[x-w*.5,z-d*.5],[x+w*.5,z-d*.5],[x+w*.5+h*.46,z+d*.5+h*.28],[x-w*.5+h*.46,z+d*.5+h*.28]],'#4524383b');
  ctx.restore();
  add(f(0,.1),(X,Y,scale)=>{
   ctx.save();ctx.globalAlpha=alpha;
   draw(model(e,f,clamp(scale*.102,.84,1.72)),scale);
   ctx.restore()
  },w+d)
 }
 function town(x,z,h,body,roof,w=2.72,d=3.26){
  structure(x,z,w,d,h,({box,gable,rect,cz})=>{
   box(0,0,w,d,0,h,body,roof);
   gable(0,0,w+.29,d+.15,h,1.13,roof);
   if(Math.abs(cz)>d*.5){
    const z1=cz<0?-d*.5:d*.5;
    for(let k of [-.53,.53])rect(k-.26,h*.32,k+.26,h*.77,'#6ba7bb',z1,ink,.72);
   }
  })
 }
 const fronts=['#eda866','#fff1c6','#f8c26e','#db7156','#fcddab'];
 for(let i=0;i<4;i++){
  town(-18.44+i%2*4.06,1.99+Math.floor(i/2)*3.4,3.51+i*.68,fronts[i],i%2?rust:'#785268',3.42,2.75);
  town(1.83+i%2*1.88,2.12+Math.floor(i/2)*3,2.6+i*.78,fronts[3-i],i%2?'#586578':rust,1.52,2.38);
  town(12.96+i*1.68,11.9,3.12+(i%2)*1.7,fronts[(i+1)%5],i%2?rust:'#5f697b',1.43,4.14);
 }
 for(let k=0;k<3;k++)town(-18.28+k*2.4,-9.32,2.14,fronts[3-k],rust,2,4.3);
 // Twin red brick towers of Rådhuset and the copper roof of the middle hall.
 structure(-5.21,3.62,3.4,4.2,3,({box})=>box(0,0,3.4,4.2,0,3,'#bc6551','#4d978a'));
 for(let k of [-1,1])structure(-5.21+k*1.91,3.27,2.34,4.86,8,({box,rect,cz})=>{
  box(0,0,2.34,4.86,0,8,'#bd553d','#733938');
  box(0,0,2.47,5,8,.34,'#d99161','#d48557');
  box(0,0,1.6,3.55,8.34,.22,'#965551','#7f4440');
  if(Math.abs(cz)>2.43)for(let j=0;j<3;j++)rect(-.78,1+j*2,.78,1.87+j*2,'#542f3e',cz<0?-2.43:2.43,ink,.8);
  if(k===1)box(0,0,.74,1.42,8.55,.88,'#376567','#699881');
 });
 // Royal Palace with a Norwegian flag in the park.
 structure(-5.83,13.75,11.1,3.76,4,({box,paint,rect})=>{
  box(0,0,11.1,3.76,0,3.16,'#ffcb6f','#596970');
  box(0,-.5,4.4,4.7,0,3.7,cream,'#748388');
  paint([[-2.28,3.7,-2.9],[0,5.08,-2.9],[2.28,3.7,-2.9]],cream);
  for(let j=0;j<4;j++)rect(-1.84+j*1.11,.28,-1.48+j*1.11,3.48,'#e5be83',-2.96,ink,.69);
  paint([[0,3.72,0],[0,9.5,0]],null,ink,1.35);
  const t=.2*sin(tm*2.6);
  paint([[0,6,0],[2.93,6+t,0],[2.93,9.4+t,0],[0,9.4,0]],'#eb433a',ink,1);
  rect(.73,6,1.09,9.4,'#273a67',0,cream,.72);
  paint([[0,7.7,0],[2.93,7.7+t,0]],null,cream,2.6);
  paint([[0,7.7,0],[2.93,7.7+t,0]],null,'#273a67',1.25);
 });
 // Sloping marble planes overlap the glazed foyer of the Opera House.
 structure(13.65,-8.4,8.5,7,4.4,({box,paint})=>{
  box(0,0,7.5,4.22,0,3.06,'#7ccddd','#e1f3f3');
  paint([[-5,.07,-5.2],[-2,2.3,3.9],[4,3.85,1.6],[-.92,.11,-3]],'#fff6de');
  paint([[-4.44,.16,-5.34],[5,.14,-3.1],[3.7,2.54,.82],[1.56,.28,-2.55]],'#f7fbff');
  paint([[-3.04,2.6,2.7],[-2.31,4.4,4.4],[3.94,4.36,3.48],[4.56,3.36,1.2]],'#fffdf7');
 });
 for(let j=0;j<13;j++){
  const x=j<6?-18+(j%3)*2.69:j<10?-.52+(j-6)*1.35:13+(j-10)*2.17;
  const z=j<6?11.52+Math.floor(j/3)*2.58:j<10?13.82+(j%2)*1.2:3.74+(j%2)*1.24;
  structure(x,z,1.14,1.25,2,({box,paint})=>{
   box(0,0,.4,.36,0,1.14,'#885849');
   const crown=[[.14,1.4,1.03],[-.64,1.46,.67],[-.98,1.48,-.36],[-.31,1.46,-.94],[.48,1.46,-.92],[.94,1.42,-.17],[.73,1.45,.74]];
   paint(crown,'#417347',ink,.97);
   paint(crown.map(([a,y,b])=>[a*.88,y+.82,b*.88]),j%3?'#76b94d':'#a0cc55',ink,.88);
   paint([[-.58,2.54,.33],[-.16,2.58,.68],[.34,2.54,.4]],null,'#c6dc76',1.4)
  })
 }
 // The small ferry stays aligned with its wake when orbiting the map.
 const x=-3.6+sin(tm*.16)*4.74,z=-13.69+cos(tm*.31)*1.44;
 structure(x,z,4.2,1.75,1.81,({box,paint})=>{
  paint([[-3,0,0],[-1.6,.45,-1.08],[2,.45,-.86],[2,.45,.86],[-1.6,.45,1.08]],cream);
  box(0,0,2.74,1.41,.5,.9,'#588eb3',cream);
  box(.53,0,.8,.9,1.38,.62,rust,rust);
 });
}

// Each lot has a local landmark on the left and space for development on
// the right. Solid shapes, shadows and lighting still line up after a turn.
function frontage(e,i,sq,pr){
 const f=(x,y,z=0)=>e.quay(i,24.91+z,y,x-2.82);
 e.add(f(0,0),(X,Y,scale)=>{
  const stroke=e.clamp(scale*.044,.66,2.7);
  const {box,paint,rect,gable,cz}=model(e,f,stroke),small=scale<14;
  const line=(pts,c=ink,w=1)=>paint(pts,null,c,Math.max(.63,stroke*w));
  const post=(x,z,h,c=ink)=>box(x,z,.095,.095,0,h,c,c);
  const disk=(x,y,z,r,c,edge=ink)=>paint(Array.from({length:12},(_,k)=>[x+r*cos(k*PI/6),y+r*sin(k*PI/6),z]),c,edge);
  const glass='#96e3ec',red='#d34043',green='#57944c',steel='#73718c',blue='#2c73a7';
  const side=cz<0?-1:1;
  paint([[-1.28,.02,-.64],[1.16,.02,-.65],[1.56,.02,.83],[-.79,.02,.94]],'#3c244333',null);
  switch(sq.slug){
   case 'brugata': {
    // Old jukebox leaning against a pair of battered beer crates.
    box(-.69,0,.87,1.08,0,.61,green,ink);
    box(-.54,0,.82,.89,.62,.44,'#b1473a',ink);
    box(.43,0,1.28,.83,.01,1.44,'#79333e',red);
    const z=side*.43;
    disk(.43,1.38,z,.64,red);disk(.43,1.38,z,.49,gold);disk(.43,1.38,z,.36,'#a2e1ce');
    rect(-.06,.18,.91,1.08,'#eda342',z);
    rect(.02,.24,.84,.92,'#713642',z);
    if(!small){
     for(let j=0;j<4;j++)line([[.08+.19*j,.31,z],[.08+.19*j,.85,z]],gold,1.28);
     disk(.43,1.34,z,.18,ink);
     for(let x of [-.82,-.47])box(x,.03,.14,.14,1.02,.39,'#31512e',cream)
    }
    break
   }
   case 'vaterland': {
    // Coach terminal, complete with the airport bus.
    box(0,0,2.52,1.06,.27,1.12,'#da483b',cream);
    const z=side*.54;
    rect(-1.17,.75,1.17,1.31,'#304164',z);
    for(let k=0;k<4;k++)rect(-1.12+k*.59,.83,-.74+k*.59,1.25,glass,z);
    line([[-1.23,.56,z],[1.24,.56,z]],cream,1.42);
    for(const x of [-.79,.76]){disk(x,.29,z,.28,ink);disk(x,.29,z,.11,cream)}
    box(.41,.02,.68,.62,1.39,.13,steel);
    break
   }
   case 'gronland': {
    // Two shallow produce crates. The cucumbers are on the right.
    for(let j=0;j<2;j++){
     const x=j*1.17-.61;
     box(x,0,1.16,1.32,0,.56,'#ce8952','#734335');
     if(!small)line([[x-.51,.31,.67*side],[x+.51,.31,.67*side]],ink,.69);
     for(let a=-1;a<=1;a++)for(let b of [-1,1]){
      if(j)box(x+a*.32,b*.31,.25,.54,.56,.31,a===0?'#63ae3e':'#3b8a47',green);
      else disk(x+a*.32,.75,b*.22,.19,b===1?'#e24131':'#ffaf3d')
     }
    }
    for(let x of [-1.08,1.08])post(x,.56,1.88);
    for(let k=0;k<7;k++)box((k-3)*.37,0,.37,1.58,1.79,.22,green,k%2?cream:green);
    break
   }
   case 'toyen': {
    box(0,0,2.27,1.4,0,1.04,'#6ac5ac',green);
    gable(0,0,2.37,1.58,1.04,.97,'#b7f0de');
    const z=.72*side;
    for(const x of [-.88,0,.88])line([[x,.03,z],[x,1.08,z]],cream,1.65);
    if(!small)for(let x of [-.5,.5]){
     disk(x,.42,z,.29,'#327b52');disk(x-.09,.63,z,.22,green)
    }
    break
   }
   case 'storgata': {
    // Tram shelter and a crooked bench.
    for(const x of [-1.12,1.12])post(x,.5,2,blue);
    rect(-1.08,.35,1.08,1.85,'#8fc8df94',.49);
    box(0,.03,2.53,1.24,1.91,.16,blue,cream);
    box(0,.14,1.75,.51,.54,.12,'#8d4f38','#dba065');
    for(const x of [-.7,.7])post(x,.14,.52,steel);
    rect(.45,.94,1.03,1.68,cream,.46);
    for(let k=0;k<3;k++)line([[.54,1.12+k*.19,.44],[.93,1.12+k*.19,.44]],k?blue:red)
    break
   }
   case 'torggata': {
    // Street-food hatch, a tiled bar and a pair of hanging lamps.
    for(const x of [-1,1])post(x,.27,1.92);
    box(0,0,2.35,1.29,0,.94,'#2b8f8d',cream);
    for(let j=0;j<7;j++)box((j-3)*.36,0,.36,1.58,1.86,.23,j%2?cream:red,j%2?cream:red);
    if(!small)for(let x of [-.56,.56]){
     line([[x,1.86,-.32],[x,1.56,-.32]]);
     disk(x,1.51,-.32,.18,gold)
    }
    break
   }
   case 'thorvald-meyers': {
    post(0,0,1.86,cream);box(0,0,1.02,.84,.83,.15,steel,cream);
    for(let x of [-.88,.88]){
     box(x,.02,.52,.55,0,.51,'#8a5547','#bf8554');
     box(x,.29,.53,.11,.51,.53,'#bf8554');
    }
    for(let j=0;j<8;j++){
     const p=k=>[1.25*cos(k*PI/4),1.65,.91*sin(k*PI/4)];
     paint([p(j),p(j+1),[0,2.23,0]],j%2?cream:'#cf563f')
    }
    break
   }
   case 'markveien': {
    for(let x of [-1.12,1.12]){post(x,0,1.97,steel);box(x,0,.18,1.02,.03,.13,steel)}
    box(0,0,2.41,.12,1.87,.13,steel);
    for(let k=0;k<3;k++){
     const x=(k-1)*.66,z=k*.06;
     line([[x,1.9,z],[x,1.6,z]]);
     paint([[x-.21,1.59,z],[x-.45,1.33,z],[x-.28,1.15,z],[x-.22,1.26,z],[x-.22,.45,z],[x+.23,.45,z],[x+.23,1.23,z],[x+.43,1.33,z],[x+.19,1.58,z]],[red,gold,blue][k])
    }
    break
   }
   case 'st-hanshaugen': {
    for(let j=0;j<3;j++)box(0,j*.22,2.18-j*.13,1.45-j*.41,j*.22,.22,'#897666','#d6be89');
    for(const x of [-.67,.67]){
     box(x,.4,.17,.19,.63,.87,ink,steel);
     box(x,.4,.69,.85,1.44,.47,steel,cream);
     for(const a of [-.15,.15])disk(x+a,1.66,.4+.46*side,.12,glass)
    }
    break
   }
   case 'bislett': {
    for(let k=0;k<3;k++){
     box(0,(k-1)*.46,2.54,.46,0,.4+k*.4,'#a43230',red);
     for(let j=-1;j<=1;j++)box(j*.76,(k-1)*.46,.6,.32,.4+k*.4,.16,(k+j)%2?cream:blue)
    }
    post(-1,.6,2.31);rect(-.98,1.8,-.04,2.28,cream,.6);
    for(let k=0;k<4;k++)rect(-.98+k*.23,1.8+k%2*.24,-.75+k*.23,2.04+k%2*.24,ink,.59);
    break
   }
   case 'majorstuen': {
    post(-.64,.02,1.82);disk(-.64,1.75,0,.65,blue);disk(-.64,1.75,0,.52,cream);
    rect(-.72,1.42,-.56,2.03,blue,0);rect(-.98,1.94,-.3,2.1,blue,0);
    for(let j=0;j<2;j++){
     const x=.15+j*.64,h=.86+j*.32;
     box(x,j*.19,.73,.68,0,h,j?red:gold,ink);
     line([[x-.18,h,0],[x-.17,h+.3,0],[x+.17,h+.3,0],[x+.18,h,0]])
    }
    break
   }
   case 'frogner':
   case 'karl-johan': {
    const royal=sq.slug==='karl-johan';
    box(0,.2,2.36,1.08,0,1.58,royal?'#e2b758':'#eda187',cream);
    for(const x of [-1,-.4,.4,1])box(x,-.45,.17,.23,0,1.42,cream);
    box(0,-.21,2.6,.83,1.43,.18,'#dbbd8b',cream);
    paint([[-1.36,1.6,-.58],[1.36,1.6,-.58],[0,2.25,-.58]],cream);
    if(royal)disk(0,1.85,-.59,.16,gold);
    else{post(.89,.22,2.42);rect(.89,1.99,1.58,2.43,red,.22)}
    break
   }
   case 'aker-brygge': {
    box(0,0,2.61,1.37,0,.22,'#497b92','#47bfd0');
    paint([[-1.21,.72,-.34],[1.21,.72,-.34],[.89,.31,-.34],[-.83,.31,-.34]],cream);
    box(.14,0,1.83,.72,.34,.39,'#efeed9',cream);post(0,0,2.32);
    paint([[-1.02,.88,0],[-.06,2.36,0],[-.06,.88,0]],cream);
    paint([[.06,.88,0],[.06,2.01,0],[.95,.88,0]],'#e26048');
    break
   }
   case 'tjuvholmen': {
    box(0,0,2.33,1.19,0,.33,'#cbab98',cream);
    paint([[-1,.33,.11],[.47,2.55,.36],[.12,.33,.62]],'#3694ac');
    paint([[.12,.33,.62],[.47,2.55,.36],[.81,.33,-.21]],'#276786');
    paint([[-.95,1.84,.18],[1.26,1.46,-.48],[.66,.77,-.62]],'#f05e46');
    disk(-.56,.9,-.39,.47,gold);break
   }
   case 'barcode': {
    for(let k=0;k<4;k++){
     const x=(k-1.5)*.63,h=[1.76,2.7,2.07,2.44][k];
     box(x,0,.53,1.12,0,h,k%2?cream:'#36425b',glass);
     for(let y=.29;y<h-.11;y+=small?.58:.38)rect(x-.19,y,x+.19,y+.18,k%2?blue:glass,side*.57,ink,stroke*.46)
    }
   }
  }
  if(pr?.mortgaged){
   for(const d of [-1,1]){
    const z=side*.84;
    paint([[-1.33,.84-d*.53,z],[-1.33,1.09-d*.53,z],[1.33,1.09+d*.53,z],[1.33,.84+d*.53,z]],'#ad7952')
   }
  }
 },2)
}

// Use the *displayed* seats so the latch cannot give away a pending arrest.
const stillTank=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
let inmates,gateStart=-Infinity;
function drunkTank(e,i,s){
 const f=(x,y,z=0)=>e.quay(i,23+z,y,x);
 const inside=s?.players?.filter(p=>p.pos===i&&!p.bankrupt)||[];
 const count=inside.filter(p=>p.jail>0).length,locked=count>0;
 if(inmates!==undefined&&(count>inmates||(!count&&inmates)))gateStart=e.tm;
 inmates=count;
 const still=stillTank.matches,t=still?0:e.tm,age=still?Infinity:t-gateStart;
 const progress=e.clamp(age/.6);
 const bounce=age>.6&&age<.77?.055*sin((age-.6)*PI/.17):0;
 const shut=locked?progress**2-bounce:(1-progress)**2;
 // Telescoping grille with a short rebound on impact. Draw the low bars
 // in front of shoes, leaving heads clear even at a crowded cell.
 e.add(f(0,0,-.85),(X,Y,scale)=>{
  const l=e.clamp(scale*.049,.64,2.8);
  const {rect,paint,cz}=model(e,f,l);
  if(cz>-.85)return;
  const h=inside.length>4?.63:inside.length>2?.84:1.06;
  const span=3.06,edge=(span-.25)*(1-shut),z=-.85;
  for(const side of [-1,1]){
   const x=side*span,k=side*edge;
   rect(x-.095,0,x+.095,h+.13,'#455367',z);
   rect(x-.14,h+.06,x+.14,h+.2,'#9fb3bf',z);
   if(scale>9&&shut>.16)for(let j=1;j<5;j++){
    const a=k+(x-k)*j/5;
    rect(a-.041,.11,a+.041,h,'#a3b9c1',z,ink,l*.66)
   }
   for(const y of [.06,h-.075])rect(k,y,x,y+.12,'#8195a6',z);
   rect(k-.069,.03,k+.069,h+.05,'#56657b',z)
  }
  if(locked&&progress===1){
   const y=h*.58;
   paint([[-.15,y,z],[-.15,y+.29,z],[0,y+.39,z],[.15,y+.29,z],[.15,y,z]],null,ink,l*1.8);
   rect(-.28,y-.21,.28,y+.19,gold,z);
   rect(-.045,y-.1,.045,y+.07,ink,z,null)
  }
 },4,-510);
 e.add(f(0,0,1.1),(X,Y,scale)=>{
  const l=e.clamp(scale*.048,.69,2.7),steel='#424558',blue='#849cab';
  const {box,paint,rect,cz}=model(e,f,l);
  const line=(pts,c=ink,w=1)=>paint(pts,null,c,l*w);
  const oval=(x,y,z,rx,rz,c,edge=ink)=>paint(Array.from({length:16},(_,k)=>[x+rx*cos(k*PI/8),y,z+rz*sin(k*PI/8)]),c,edge,l*.84);
  const slab=(x,z,u,v,c,edge=ink)=>paint([[x,.03,z],[u,.03,z],[u,.03,v],[x,.03,v]],c,edge,l*.65);
  // Worn lino, trapped floor drain and a stained back wall.
  slab(-3,-.68,3,1.99,'#8b9f9e');
  if(scale>13)for(let row=0;row<3;row++)for(let col=0;col<7;col++){
   const x=-2.99+col*.853,z=-.68+row*.88;
   slab(x,z,x+.85,z+.88,(row+col)%2?'#9facac':'#b1bcb5','#787e84')
  }
  slab(-1.76,-.59,-1.2,-.06,steel);
  for(let k=0;k<4;k++)line([[-1.68,-.001,-.51+k*.12],[-1.28,-.001,-.51+k*.12]],blue,.57);
  box(0,2.03,6.55,.29,0,2.49,'#76858d','#8a938e');
  const rear=cz>2,wall=rear?2.19:1.87;
  rect(-3.24,.03,3.24,.83,'#535f68',wall);
  for(const x of [-1.93,1.93]){
   rect(x-.95,1.04,x+.95,2.16,'#283044',wall);
   rect(x-.82,1.17,x+.82,2.03,'#6591a0',wall);
   for(let j=-2;j<=2;j++){
    const cx=x+j*.31;
    line([[cx,1.08,wall],[cx,2.14,wall]],ink,2);
    line([[cx-.028,1.11,wall],[cx-.028,2.1,wall]],blue,.68)
   }
   line([[x-.92,1.59,wall],[x+.92,1.59,wall]],ink,1.35)
  }
  box(0,1.72,1.52,.29,2.25,.19,'#fffbd3',steel);
  // A rotating reflector, red while occupied and steady green for visitors.
  const beacon=locked?'#ef4642':'#4ac9a1';
  box(-2.34,2,.94,.72,2.49,.14,steel,blue);
  box(-2.34,2,.72,.56,2.63,.46,beacon,locked?'#ff9165':'#abf5bf');
  const shine=-2.34+(locked?.25*sin(t*4.5):-.19);
  rect(shine-.05,2.7,shine+.05,3.01,cream,rear?2.29:1.71,null);
  if(locked&&scale>8)for(const side of [-1,1]){
   const ray=.68+.14*sin(4.5*t+side);
   line([[-2.34+side*.46,2.92,2],[-2.34+side*ray,3.14,2]],gold,1.3)
  }
  // Scratched tally and clamped pipe.
  if(scale>12){
   for(let k=0;k<4;k++)line([[-.4+k*.16,1.26,wall],[-.38+k*.16,1.75,wall]],ink,.75);
   line([[-.54,1.35,wall],[.27,1.67,wall]],ink,.75);
   line([[-3.02,.2,wall],[-3.02,2.35,wall],[-2.32,2.35,wall]],steel,2.8)
  }
  // Tiny cot bolted to the wall, with one pillow and a crumpled blanket.
  for(const x of [1.18,2.84])for(const z of [.22,1.28])box(x,z,.12,.12,0,.53,steel);
  box(2,.81,2.06,1.31,.52,.14,steel,blue);
  box(2,.81,1.97,1.27,.66,.24,cream,'#d5c9a6');
  box(2.65,.8,.51,.98,.91,.16,cream,cream);
  box(1.48,.79,.78,1.31,.75,.22,'#81413a','#b56248');
  // Porcelain toilet, green water, loose paper, and last night's kebab.
  box(-2.21,1.39,1.12,.5,0,1.34,'#e3e3d1',cream);
  box(-2.21,1.39,1.23,.61,1.34,.15,cream,cream);
  box(-2.21,1.38,.22,.16,1.5,.06,steel,blue);
  box(-2.21,.68,.61,.81,.04,.46,'#acbcba',cream);
  oval(-2.21,.48,.55,.51,.67,'#c3ccbd');
  oval(-2.21,.63,.55,.61,.74,cream);
  oval(-2.21,.66,.55,.42,.51,'#687467');
  oval(-2.21,.69,.55,.31,.36,'#acbe4c',null);
  if(scale>14&&!still)for(let j=0;j<3;j++){
   const u=(t*.67+j/3)%1,x=-2.21+.21*sin(t*4+j*7),y=.71+u*.95,r=.123*sin(u*PI);
   if(r<.02)continue;
   paint(Array.from({length:8},(_,k)=>[x+r*cos(k*PI/4),y+r*sin(k*PI/4),.44]),'#d9e873','#657527',l*.57);
   line([[x-r*.45,y+r*.18,.44],[x-r*.14,y+r*.53,.44]],cream,.62)
  }
  box(-1.11,1.58,.38,.34,.83,.34,cream,cream);
  rect(-1.27,.55,-.96,1.03,cream,1.39);
  const pool=[[-2.57,-.14],[-2.12,-.21],[-1.84,-.1],[-1.3,.15],[-.98,.06],[-1.17,-.31],[-.82,-.38],[-1.2,-.72],[-1.98,-.59],[-2.17,-.83],[-2.56,-.72],[-2.37,-.46]];
  paint(pool.map(([x,z])=>[x,.07,z]),'#a8b638','#666b27',l*.7);
  if(scale>10)for(let j=0;j<9;j++){
   oval(-2.29+e.rand(i*23+j),.08,-.53+e.rand(j+8)*.39,.07,.06,j%2?gold:'#688230',null)
  }
  // Short barred side screens leave the opening in front clear.
  if(!rear)for(let sign of [-1,1]){
   const x=sign*3.18;
   for(let k=0;k<5;k++)box(x,.14+k*.4,.081,.081,0,2.06,steel,blue);
   box(x,.96,.14,1.79,2.03,.12,steel,blue)
  }
 },4)
}

// Ground clutter and brass hotel ropes are fixed to the curb, between the
// building line and the rails. Keep the playable tile and rent unobstructed.
function district(e,i,sq,owner,pr,s){
 if(sq.type==='jail')return drunkTank(e,i,s);
 if(sq.type==='street')frontage(e,i,sq,pr);
 if(pr?.level&&owner)improvement(e,i,pr.level,GROUPS[sq.group-1].color);
 if(!i)return;
 const {quay,add,clamp,rand}=e;
 if(i<7&&sq.type!=='tip'){
  const f=(x,y,z=0)=>quay(i,23+z,y,x);
  add(f(0,0),(X,Y,scale)=>{
   if(scale<16)return;
   const l=clamp(scale*.035,.82,2.9);
   const {paint,box,rect}=model(e,f,l);
   // Stale chip fat, a buckled pavement and an abandoned takeaway carton.
   const sign=i%2?1:-1;
   const stain=[[1.95,1.81],[2.27,1.47],[2.91,1.56],[3.31,1.22],[3.74,1.49],[3.4,1.75],[4.06,2.08],[3.16,2.19],[2.65,2.53],[2.25,2.21],[2.54,1.97]];
   paint(stain.map(([x,z])=>[sign*x,.02,z]),i<4?'#b99d4259':'#af784938','#7b4f3466',l*.48);
   const x=sign*2.44;
   paint([[x,.012,-1.41],[x-.46,.012,-1.09],[x-.23,.012,-.97],[x-.68,.012,-.68]],null,'#915d40ab',l*.57);
   paint([[x-.32,.012,-1.02],[x-.76,.012,-1.1]],null,'#915d40ab',l*.57);
   if(i===1||i===4){
    const k=-2.56*sign;
    box(k,1.34,.48,.4,.01,.19,'#f19d49',cream);
    paint([[k-.23,.18,1.49],[k-.34,.49,1.76],[k+.14,.52,1.79],[k+.24,.18,1.49]],cream,ink,l*.62);
    rect(k-.1,.08,k+.11,.17,'#ca3834',1.12,null);
    for(let j=0;j<5;j++){
     const x=k+rand(18*i+j)*.65,z=rand(i+13*j)*.57+.82;
     paint([[x-.1,.04,z],[x+.08,.06,z+.09],[x,.09,z+.17]],gold,ink,l*.48)
    }
   }
  },5,5);
 }
 const curb=(x,y,z=0)=>quay(i,30.94+z,y,x);
 add(curb(0,0),(X,Y,scale)=>{
  if(scale<14)return;
  const l=clamp(scale*.048,1.16,3.3);
  const {paint,rect,box,cz}=model(e,curb,l);
  if(i<10){
   // Spilled chip wrappers, crushed cans, dayglo green drain stain.
   const sign=i%2?1:-1;
   paint([[sign*3.86,.02,.64],[sign*4.45,.02,.54],[sign*4.48,.02,-.31],[sign*3.97,.02,-.6],[sign*3.56,.02,-.29],[sign*3.85,.02,-.23]],'#a89f36',ink,l*.6);
   if(i===1||i===3||i===8){
    for(let j=0;j<2;j++){
     const x=sign*(-3.91+1.06*j),y=.98+j*.26;
     paint([[x-.57,.04],[x-.71,.46],[x-.35,y*.76],[x,y],[x-.19,y+.21],[x+.21,y+.29],[x+.05,y],[x+.48,y*.8],[x+.68,.31],[x+.42,.03]],'#3b3746');
     paint([[x-.6,.43],[x-.24,y*.72],[x-.16,y*.64]],'#74697b',null);
     paint([[x-.18,y],[x+.17,y*.94]],null,gold,l);
    }
    const x=-sign*(i===3?1.37:3.04);
    box(x,-.08,1.13,.63,0,.85,'#518547','#9ab747');
    box(x,-.08,1.29,.78,.79,.17,'#889b38','#718d31');
    if(cz<-.49){
     paint([[x-.44,.89,-.52],[x-.41,.47,-.52],[x-.21,.78,-.52],[x-.02,.37,-.52],[x+.13,.85,-.52]],'#b3a21e',ink,l*.61);
     paint([[x-.55,.97,-.32],[x-.33,1.4,-.14],[x+.14,1.22,-.19],[x+.41,1.42,-.14],[x+.52,.95,-.27]],cream,ink,l*.72);
    }
   }
   for(let j=0;j<11-i*.5;j++){
    const x=rand(j*2+i*117)*8.84-4.42,z=-.35-rand(j+83)*.54;
    if(j%3){
     paint([[x-.19,.012,z],[x+.21,.012,z-.12],[x+.12,.05,z+.14],[x+.03,.12,z+.11],[x-.2,.03,z+.21]],j%2?cream:gold,ink,l*.4)
    }else{
     box(x,z,.21,.22,.01,.36,'#d32f38',cream);
     rect(x-.11,.12,x+.11,.25,cream,z-.12,null)
    }
   }
  }else if(i>=17&&sq.type==='street'){
   const twoSides=i!==23&&i!==25;
   if(i>=22){
    // Half a street dedicated to the queue for a very exclusive lobby.
    const dx=twoSides?0:-2.36;
    paint([[dx-1.29,.01,-.92],[dx+1.29,.01,-.92],[dx+1.14,.01,.55],[dx-1.14,.01,.55]],'#c32a45',gold,l*.78);
    for(let j=0;j<4;j++){
     const x=dx+(j<2?-1:1)*(1.34+1.12*(j%2));
     box(x,0,.39,.33,.01,.17,gold,cream);
     box(x,0,.13,.13,.12,1.03,gold,cream);
     box(x,0,.29,.27,1,.29,gold,cream);
     if(j%2===0){
      const d=j<2?-1.09:1.09;
      const chain=[[x,.94],[x+d*.35,.73],[x+d*.65,.73],[x+d,.94]];
      paint(chain,null,ink,l*2.54);paint(chain,null,'#c82949',l*1.5)
     }
    }
   }
   for(const x of twoSides?[-3.74,3.74]:[-4.17]){
    box(x,0,1,.86,.02,.62,cream,gold);
    box(x,0,.95,.92,.6,.92,'#3a8751','#80bc4d');
    box(x,0,.69,.67,1.51,.53,'#368249','#98c953')
   }
  }else if(i>=10&&i<17&&sq.type==='street'){
   box(-2.46,-.17,2.53,.66,0,.68,'#b5704e','#674247');
   for(let j=0;j<5;j++)box(-3.5+j*.55,-.17,.54,.53,.66,.54+rand(i+j)*.43,'#478051','#9bc756');
  }
 },5.4)
}

// Add character to each facade in wall coordinates. Gutter seams, wires and
// chalk marks deliberately miss the edges by a few centimetres.
function facade(e,{i,side,w,h,f,l,ww,sq}){
 if(!i)return;
 const {rand,tm}=e;
 const {paint,rect,cz}=model(e,f,l);
 if(cz>0)return;
 const seed=i*93+side*391,dx=ww-.14;
 const line=(pts,c=ink,t=1)=>paint(pts,null,c,t*l);
 const chip=(x,y,size,c)=>{
  const pts=[];
  for(let k=0;k<13;k++){
   const a=k*PI*2/13,r=size*(.39+.76*rand(seed+k*87+y));
   pts.push([x+cos(a)*r*.77,y+sin(a)*r*1.25])
  }
  paint(pts,c,ink,l*.45)
 };
 if(i<10){
  // Torn render, long leaks, rust, broken shopfronts.
  paint([[-ww,.03],[ww,.02],[ww,h-.2],[-ww,h-.18]],i<5?'#47364b2b':'#643c4314',null);
  for(let k=0;k<(i<5?9:4);k++){
   let x=(rand(k+seed)-.5)*(w-.62),y=k<3?.43:3.36+rand(k*31+seed)*(h-3.81);
   if(k%3===0)x=(k%2?-1:1)*(ww-.45);
   chip(x,y,.18+rand(k+seed+1)*.24,k%2?'#dbbf90':'#bf865e');
   if(k%2)line([[x,y-.11],[x-.03,y-.46],[x+.07,y-.49],[x+.01,y-.82]],'#613c47aa',.62)
  }
  const sideX=side?dx:-dx;
  const pipe=[[sideX,h-.09],[sideX*.96,1.82],[sideX*.87,1.52],[sideX*.94,.58],[sideX*.81,.36]];
  line(pipe,ink,3.84);line(pipe,'#8c8490',2.39);
  for(const y of [1.06,h*.58,h-.42])line([[sideX-.17,y],[sideX+.12,y-.02]],ink,1.22);
  if(i<5){
   line([[sideX*.81,.31],[sideX*.81,.07],[sideX*.85,.03]],'#cec02f',1.32);
   const y=h*.76;
   line([[-ww,y,-.32],[-ww*.66,y-.18,-.32],[0,y-.3,-.32],[ww*.64,y-.26,-.32],[ww,y,-.32]],ink,.95);
   if(i<3)line([[-ww,y-.12,-.31],[-.15,y-.62,-.31],[ww,y-.18,-.31]],ink,.67);
   if(!side){
    const a=-ww+.22;
    paint([[a+.26,.87],[a+.77,1.54],[a+.63,1.59],[a+1.07,2.16],[a+.94,1.66],[a+.81,1.57],[a+.8,1.31]],'#332d37',ink,l*.6);
    paint([[a,.62],[a+1.44,1.42],[a+1.4,1.65],[a-.09,.93]],'#b57851',ink,l*.82);
    line([[a+.17,.86],[a+.29,.92]],ink,.7);
    line([[a+1.13,1.4],[a+1.26,1.47]],ink,.7)
   }else{
    // Ripped teeth on the striped kebab awning.
    for(let j=0;j<6;j++){
     const x=-ww+.24+rand(seed+j)*(w-.66);
     paint([[x,1.99,-.66],[x+.18,2.15,-.66],[x+.23,1.99,-.66]],ink,null)
    }
    line([[.3,1.95],[.18,1.73],[.32,1.57],[.25,1.35]],ink,.64);
    line([[1.83,2.01],[1.67,1.76],[1.76,1.61],[1.68,1.43]],ink,.65)
   }
  }
  // Crooked, dripping graffiti crown, repeated at different scales.
  if((i===1&&!side)||i===8||i===3){
   const ox=-ww+2.07,oy=.38,sz=i===1?1.14:.8;
   const tag=(pts,c,t)=>line(pts.map(([x,y])=>[ox+x*sz,oy+y*sz,-.04]),c,t);
   const loops=[[0,.35],[.34,.69],[.25,.16],[.88,.78],[.72,.21],[1.31,.77],[1.08,.09],[1.54,.59]];
   const crown=[[.23,.89],[.12,1.18],[.56,.99],[.7,1.44],[.89,1.02],[1.34,1.29],[1.18,.89]];
   const c=i===3?'#6ae2e2':'#ed6aad';
   for(const points of [loops,crown]){
    tag(points,ink,2.64);tag(points,points===crown?gold:c,1.38)
   }
   for(const x of [.27,.71,1.11])tag([[x,.21],[x-.01,-.12-rand(x)*.15]],c,.57)
  }
  if(i<=4)return
 }
 if(i>=5&&i<16&&side){
  // Market flags on a sagging string.
  const y=x=>3.04+.58*(x/ww)**2;
  for(let k=0;k<8;k++){
   const x=-ww+w*k/8,b=x+w/8;
   line([[x,y(x),-.28],[b,y(b),-.28]],ink,.74);
   paint([[x+.05,y(x),-.28],[b-.01,y(b),-.28],[(x+b)*.5,y(x)-.43,-.32]],[gold,'#e65746','#55ccb9',cream][(i+k)%4],ink,l*.57)
  }
 }
 if(i<15||sq.type!=='street')return;
 if(i<23){
  // Carved cornice and wrought iron balconies on the west side.
  rect(-ww-.03,h-.42,ww+.07,h-.28,cream,0,ink,l*.61);
  for(let j=0;j<3;j++){
   const x=(j-1)*((w-.7)/3),y=3.08;
   rect(x-.59,y,x+.59,y+.14,cream,-.12,ink,l*.7);
   for(let k=0;k<5;k++){
    const dx=x-.51+.25*k;
    line([[dx,y+.14,-.13],[dx-.055,y+.34,-.13],[dx,y+.69,-.13]],ink,.56)
   }
   rect(x-.58,y+.68,x+.58,y+.76,ink,-.14,null);
   if(i>17){
    rect(x-.43,y+.26,x+.43,y+.48,'#7c523c',-.2,ink,l*.6);
    for(let k=-1;k<2;k++){
     const s=x+k*.24;
     paint([[s-.12,y+.51,-.24],[s,y+.76,-.24],[s+.13,y+.5,-.24]],k?'#ef4c69':'#f8ca48',ink,l*.45)
    }
   }
  }
 }
 if(i>=22){
  for(let j=0;j<4;j++){
   const x=(rand(j+seed)-.5)*(w-1.2),y=3.23+rand(2*j+seed)*(h-4.15);
   line([[x-.43,y],[x+.25,y+.82]],'#f9ffffb0',1.01);
   line([[x-.24,y],[x+.21,y+.55]],'#f9ffffb0',.5);
   const s=.26+.14*sin(tm*2.41+seed+j*3.55);
   paint([[x,y+s*1.48],[x+s*.21,y+s*.24],[x+s,y],[x+s*.21,y-s*.24],[x,y-s*1.48],[x-s*.21,y-s*.24],[x-s,y],[x-s*.21,y+s*.24]],'#fffde0',ink,l*.53)
  }
  if(i===27){
   rect(-ww+.09,.03,-ww+.23,h,cream,0,ink,l*.71);
   rect(ww-.23,.03,ww-.09,h,cream,0,ink,l*.71);
   rect(-ww,.14,ww,.31,gold,0,ink,l*.7)
  }
 }
}

window.OsloScenery={ground,district,facade};
})();
