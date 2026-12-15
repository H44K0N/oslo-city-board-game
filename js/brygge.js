// The east bathing dock belongs to the little island, independent of the
// current player, the dice clock and the direction of the viewer's camera.
'use strict';
window.OsloBrygge=(()=>{
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 const {PI,sin,cos}=Math, tau=2*PI, water=-.64, deck=.32;
 const ink='#251d30', white='#fff5dc', foam='#deffff';
 const suits=[
  {skin:'#ffb489',hair:'#f5bb3c',suit:'#ff2045',band:'#ffc82f',dots:true},
  {skin:'#ab5f43',hair:'#3d232c',suit:'#14f3df',band:'#fc6289',dots:false}
 ];
 const mix=(a,b,t)=>a+(b-a)*t;
 function ease(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
 function ring(x,z,y,r,start=0,span=tau,n=16){
  return Array.from({length:n+1},(_,i)=>[x+r*cos(start+span*i/n),z+r*sin(start+span*i/n),y])
 }
 function dock(e,scale){
  const stroke=e.clamp(scale*.048,.64,2.2),p=e.poly;
  const rect=(x,z,w,d,h,c,line=null)=>p([[x,z,h],[x+w,z,h],[x+w,z+d,h],[x,z+d,h]],c,line,stroke);
  function planks(x,z,w,n){
   const end=x+w,d=n*.53,edge=e.cam.x>end?end:x,side=e.cam.z>z+d?z+d:z;
   rect(x+.12,z+.16,w+.28,d+.24,water,'#18425272');
   p([[x,side,deck],[end,side,deck],[end,side,-.25],[x,side,-.25]],'#7c4939',ink,stroke);
   p([[edge,z,deck],[edge,z+d,deck],[edge,z+d,-.25],[edge,z,-.25]],'#9e5d40',ink,stroke);
   for(let k=0;k<n;k++){
    const a=z+.53*k;
    rect(x,a,w,.53,deck,['#efad5b','#ffe09b','#eda55d','#f3bc76'][k%4],'#80482e');
    if(scale>15)rect(x+.18,a+.16,w*(.24+.36*e.rand(k)),.06,deck+.01,'#bf7846')
   }
   rect(x,z,w,d,deck,null,ink)
  }
  planks(22.04,2.47,2.27,6);planks(24.1,.55,2.3,13);
  for(const x of [24.2,26.26])for(const z of [.69,7.27]){
   p([[x,z,water],[x,z,.77]],null,ink,scale*.44);
   p([[x,z,.29],[x,z,.75]],null,'#9f624a',scale*.28);
   p(ring(x,z,.78,.23,0,tau,8),white,ink,stroke)
  }
  // A striped life ring, a turquoise springboard and bent chrome handrails.
  const buoy=(a,arc,col,w)=>p(ring(23.01,4.46,.46,.59,a,arc,20),null,col,w*scale);
  buoy(0,tau,ink,.57);buoy(0,tau,'#ed3a32',.38);
  for(let k=0;k<4;k++)buoy(k*PI/2,.54,white,.38);
  rect(24.7,1.95,2.17,1.26,.53,'#23bcca',ink);
  rect(26.39,2.04,.18,1.08,.55,white);
  for(const z of [5.14,6.52]){
   const rail=[[25.79,z,.33],[25.79,z,.95],[25.96,z,1.2],[26.46,z,1.2],[26.68,z,.92],[26.68,z,water]];
   p(rail,null,ink,scale*.22);p(rail,null,'#c3e8ed',scale*.095)
  }
  for(const h of [-.48,.01,.5])p([[26.68,5.14,h],[26.68,6.52,h]],null,ink,scale*.13)
 }
 // One ten-second lap. The second diver follows half a lap later.
 function pose(t){
  const u=t-2, walk=ease(t/1.47),prep=sin(PI*ease((t-1.35)/.65));
  let x=24.96+1.46*walk,z=4.32-1.74*walk,h=deck+1.8+.21*walk-.54*prep,
   yaw=-.92*(1-walk),lean=.57*prep,step=.4*sin(walk*3*PI),reach=ease((t-1.4)/.6);
  if(u>=0&&t<3.34){
   x=26.42+2.32*u;z=2.58;h=2.33+3.28*u-6.55*u*u;
   lean=2.91*ease(u/1.05);reach=1;step=0
  }else if(t>=3.34&&t<5.45){
   const s=ease((t-3.6)/1.85);
   x=28.95-1.94*s;z=2.58+3.25*s;
   h=water-1.21-1.54*(1-ease((t-3.34)/.47))+.085*sin(t*10);
   yaw=1.56+1.58*s;lean=.24*sin(PI*s)
  }else if(t>=5.45&&t<7.19){
   const up=ease((t-5.45)/1.35),back=ease((t-6.36)/.83);
   x=27.01-1.87*back;z=5.83-.56*back;h=mix(water-1.21,deck+1.8,up);
   yaw=PI+1.35*back;lean=.39*sin(PI*up);reach=0;
   step=.4*sin(4*PI*up)
  }else if(t>=7.19){
   const back=ease((t-7.19)/1.03);
   x=25.14-.18*back;z=5.27-.95*back;h=deck+1.8;
   yaw=PI+1.35+(.87*back);step=.36*sin(2*PI*back);
   reach=sin(PI*ease((t-7.24)/1.74))
  }
  return {x,z,h,yaw,lean,step,prep,reach,t}
 }
 function spray(e,t,m,k){
  const age=t-2.76;
  if(age>=0&&age<1.82){
   for(let n=0;n<2;n++){
    const d=age-n*.19;
    if(d>0&&d<1.48)e.poly(ring(28.87,2.58,water,.32+.83*d),null,foam,k*(1.6-d))
   }
   if(age<.96)for(let j=0;j<11;j++){
    const a=j*tau/11,v=3.7+e.rand(j)*3.4;
    const at=d=>[28.87+(d*1.66+.14)*cos(a),2.58+(d*1.66+.14)*sin(a),water+d*(v-7.8*d)];
    const b=at(age);
    if(b[2]>=water)e.poly([at(Math.max(0,age-.12)),b],null,j%2?foam:'#7be6fb',k*1.94)
   }
  }
  if(t>3.62&&t<6.1){
   for(let j=0;j<2;j++)e.poly(ring(m.x,m.z,water,.61+.38*((t*1.8+j*.5)%1),m.yaw+1.1,4.07),null,foam,k)
  }
 }
 function diver(e,m,look,scale){
  const {skin,hair,suit,band}=look,{x,z,h,yaw,lean,step,prep,reach,t}=m;
  const swim=t>3.34&&t<5.45,climb=t>=5.45&&t<6.8,jump=t>=2&&t<3.34;
  const c=cos(yaw),s=sin(yaw),l=sin(lean),u=cos(lean);
  // Project a jointed paper figure. During the dive, rotate its spine
  // and extended limbs together about the hips on the ballistic arc.
  function joint(side,height,front=0,rotate=true){
   const f=rotate?front*u+height*l:front;
   return [x+c*f-s*side,z+s*f+c*side,h+(rotate?height*u-front*l:height)]
  }
  const k=e.clamp(scale*.05,.61,2.2);
  function disk(p,r,color,edge=ink){
   if(p[2]<water)return;
   const [a,b,d]=e.screen(p);
   if(d>.5)e.ellipse(a,b,r*scale,r*scale,color,edge,k)
  }
  function limb(a,b,width,color){
   if(a[2]<water&&b[2]<water)return;
   const cut=(p,q)=>p[2]>=water?p:p.map((v,i)=>mix(v,q[i],(water-p[2])/(q[2]-p[2])));
   const part=[cut(a,b),cut(b,a)];
   e.poly(part,null,ink,width*scale+2*k);e.poly(part,null,color,width*scale)
  }
  const side=(e.cam.z-z)*c-(e.cam.x-x)*s,near=side>0?1:-1;
  const face=((e.cam.x-x)*c+(e.cam.z-z)*s)*u-(e.cam.y-h)*l;
  // Keep the cutout's width across the spine even as she pitches into the
  // dive. The halter and tied back share the same shoulder and hip points.
  function bikini(){
   const distance=Math.hypot(face,side)||1,front=face/distance,across=side/distance;
   const point=(a,b)=>joint(a*front,b,-a*across*.76);
   const line=k*.79,detail=scale>16,gold='#ffd245';
   function panel(path,colour,edge=ink,w=line){
    const points=path.map(([a,b])=>point(a,b));
    if(points.every(p=>p[2]>=water)){e.poly(points,colour,edge,w);return}
    // Clip a panel on entry and again when she comes up the ladder.
    const dry=[];
    let prev=points[points.length-1];
    for(const p of points){
     if((p[2]<water)!==(prev[2]<water)){
      const f=(water-prev[2])/(p[2]-prev[2]);
      dry.push([mix(prev[0],p[0],f),mix(prev[1],p[1],f),water])
     }
     if(p[2]>=water)dry.push(p);
     prev=p
    }
    if(dry.length>=3)e.poly(dry,colour,edge,w)
   }
   function tie(ax,ay,bx,by){
    const a=point(ax,ay),b=point(bx,by);
    if(Math.min(a[2],b[2])<water)return;
    e.poly([a,b],null,ink,line*1.5);
    e.poly([a,b],null,suit,line*.75)
   }
   const half=[[.13,1.37],[.14,1.17],[.38,1.07],[.39,.87],[.25,.57],
    [.24,.45],[.38,.17],[.38,.02],[.21,-.1]];
   panel(half.concat(half.map(([a,b])=>[-a,b]).reverse()),skin,ink,k);
   const back=face<=-.35;
   if(detail)for(const a of [-1,1]){
    if(!back)tie(a*.24,1,a*.13,1.19);
    else tie(a*.13,1.23,a*.23,1.12);
    tie(a*.35,.19,a*.52,.1);
    tie(a*.36,.18,a*.44,-.045)
   }
   // High-cut bottoms with knotted sides and a dipped waistband.
   panel([[-.39,.23],[0,.11],[.39,.23],[.4,.12],[.27,.035],
    [.1,-.155],[-.1,-.155],[-.27,.035],[-.4,.12]],suit);
   if(back){
    panel([[-.355,.92],[0,.845],[.355,.92],[.34,.74],[0,.68],[-.34,.74]],suit);
    if(detail){
     tie(0,.78,-.1,.58);tie(0,.78,.15,.55);
     for(const a of [-1,1])panel([[0,.79],[a*.14,.92],[a*.17,.75],[0,.75]],suit,ink,line*.65)
    }
   }else{
    for(const a of [-1,1]){
     const peak=look.dots?1.08:1.015;
     panel([[0,.8],[a*.205,peak],[a*.29,peak-.01],[a*.405,.84],
      [a*.36,.715],[a*.18,.675],[0,.725]],suit);
     if(detail&&look.dots)for(const [px,py] of [[.23,.97],[.135,.81],[.30,.79]]){
      disk(point(a*px,py),.038,white,null)
     }
    }
   }
   if(detail){
    function clasp(x,y,col){
     const p=point(x,y);
     disk(p,look.dots?.063:.077,look.dots?col:gold);
     if(!look.dots&&scale>26)disk(p,.032,ink,null)
    }
    clasp(0,.78,white);
    for(const a of [-1,1]){
     clasp(a*.37,.17,suit);
     if(look.dots)disk(point(a*.14,.075),.037,white,null)
    }
   }
  }
  function arm(a){
   const shoulder=joint(a*.36,1.02),swing=sin(9*t)*a;
   let elbow,hand;
   if(swim){
    elbow=joint(a*.69,1.3+.25*swing,.3);hand=joint(a*.69,1.18,.47+.58*cos(t*9)*a)
   }else if(climb){
    elbow=joint(a*.64,.84,.16);hand=joint(a*.62,1.21+.24*swing,.54)
   }else{
    const wave=t>7?reach*.34*sin(t*14):0;
    elbow=joint(a*(.53+wave*.4),1.02-.56*cos(PI*reach),.47*sin(PI*reach)-a*step*.5);
    hand=joint(a*(.47+wave),1.02-1.12*cos(PI*reach),.8*sin(PI*reach)-a*step+.12)
   }
   limb(shoulder,elbow,.19,skin);limb(elbow,hand,.16,skin)
  }
  arm(-near);
  for(const a of [-near,near]){
   const kick=jump?.1:a*step,hip=joint(a*.19,0);
   const knee=joint(a*.19,-.82+.23*prep,.53*prep+kick*.5,jump);
   const ankle=joint(a*.2,-1.68+.54*prep+Math.max(0,kick)*.43,kick,jump);
   limb(hip,knee,.3,skin);limb(knee,ankle,.22,skin);
   limb(ankle,joint(a*.2,jump?-1.88:-1.69+.54*prep+Math.max(0,kick)*.43,kick+.18,jump),.19,skin)
  }
  bikini();
  arm(near);
  const head=joint(0,1.58,.02),bun=joint(0,1.9,-.24);
  disk(joint(0,1.65,-.12),.39,hair);
  if(face>-.35){
   disk(head,.335,skin);
   disk(joint(0,1.84,.03),.26,hair);
   if(scale>9){
    for(const a of [-1,1]){
     disk(joint(a*.136,1.61,.255),.12,ink,null);
     if(scale>25)disk(joint(a*.136-.036,1.644,.262),.027,white,null)
    }
    disk(joint(0,1.44,.28),.053,'#e33548',null)
   }
  }
  disk(bun,.205,hair);
  disk(joint(.14,1.88,-.1),.082,band,null)
 }
 function draw(e){
  const opacity=e.clamp((e.cam.y-8)/5);
  if(!opacity)return;
  const t=still.matches?1.13:e.tm;
  const people=[pose(t%10),pose((t+5)%10)];
  function layer(at,priority,fn){
   e.add(at,(x,y,scale,depth)=>{
    if(depth<4||x< -6*scale||x>e.W+6*scale||y< -6*scale||y>e.H+6*scale)return;
    e.ctx.save();e.ctx.globalAlpha*=opacity;fn(scale);e.ctx.restore()
   },6,priority)
  }
  layer([24.75,4,0],.76,scale=>dock(e,scale));
  people.forEach((m,i)=>{
   const behindDock=m.h<water&&e.cam.x<26.4;
   layer([m.x,m.z,Math.max(water,m.h)],behindDock?1.15:-.5,scale=>{
    const shadow=m.x<26.4?deck:m.x<26.87&&m.z<3.21?.55:water;
    if(m.h>shadow)e.poly(ring(m.x,m.z,shadow,.39),'#251d3044',null);
    spray(e,m.t,m,e.clamp(scale*.109,.8,2.5));
    diver(e,m,suits[i],scale)
   })
  })
 }
 return {draw}
})();
