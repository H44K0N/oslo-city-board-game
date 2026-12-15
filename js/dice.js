'use strict';
// Dice are presentation only. The host sends two faces and a clock, never a
// landing guessed from a browser's frame rate. Seek into any hop on reconnect.
const DiceThrow = (() => {
 const {sin,cos,PI}=Math,TAU=PI*2,clamp=t=>Math.max(0,Math.min(1,t));
 const mix=(a,b,t)=>a+(b-a)*t;
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
 const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
 const axis=[[1,0,0],[0,1,0],[0,0,1]];
 const root=.408,radius=.5-root;
 // Local faces are +X/-X, +Y/-Y, +Z/-Z. Opposing faces always sum to seven.
 const numbers=[[3,4],[1,6],[2,5]];
 const pips=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
 const ring=Array.from({length:18},(_,i)=>[cos(i*TAU/18),sin(i*TAU/18)]);
 const signs=[-1,1],quad=[[-1,-1],[1,-1],[1,1],[-1,1]];
 const mesh=[];
 // Flat fields, quarter-cylinder edges, and eight rounded corner caps.
 function face(normal,points,value,u,v){mesh.push({normal,points,value,u,v})}
 for(let a=0;a<3;a++){
  const U=axis[a],V=axis[(a+1)%3],W=axis[(a+2)%3];
  for(const i of signs){
   const n=mul(U,i);
   face(n,quad.map(([j,k])=>add(add(mul(n,.5),V,j*root),W,k*root)),
    numbers[a][i<0?1:0],V,W);
   for(const j of signs){
    const normal=t=>add(mul(V,i*cos(t)),W,j*sin(t));
    const at=(t,k)=>add(add(add(mul(U,k*root),V,i*root),W,j*root),normal(t),radius);
    for(let s=0;s<3;s++){
     const x=s*PI/6,y=x+PI/6;
     face(normal((x+y)/2),[at(x,-1),at(y,-1),at(y,1),at(x,1)])
    }
   }
  }
 }
 for(const i of signs)for(const j of signs)for(const k of signs){
  const normal=(a,b)=>[i*cos(a)*cos(b),j*sin(a)*cos(b),k*sin(b)];
  const at=(a,b)=>add([i*root,j*root,k*root],normal(a,b),radius);
  for(let s=0;s<3;s++)for(let h=0;h<3;h++){
   const a=s*PI/6,b=h*PI/6,z=PI/6;
   face(normal(a+z/2,b+z/2),[at(a,b),at(a+z,b),at(a+z,b+z),at(a,b+z)])
  }
 }
 // Camera looks down on the throw. Keep the die's side faces visible but
 // noticeably darker than its top, even when the pips show the same count.
 const sn=sin(1.08),cs=cos(1.08),eye=[0,sn*11,cs*11];
 const proj=([x,y,z])=>{
  const f=11/(11-sn*y-cs*z);
  return [x*f,(sn*z-cs*y)*f]
 };
 function hull(points){
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const half=list=>{
   const out=[];
   for(const p of list){
    while(out.length>1){
     const a=out.at(-2),b=out.at(-1);
     if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break;
     out.pop()
    }
    out.push(p)
   }
   out.pop();return out
  };
  return half(points).concat(half(points.reverse()))
 }
 let ctx,canvas,layer,score,guide,shot,quiet;
 function path(points,fill,stroke,width){
  ctx.beginPath();
  for(const point of points)ctx.lineTo(...point);
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
 }
 function die({rot,c,index}){
  const project=p=>proj(add(c,rot(p))),view=add(eye,c,-1);
  const visible=[],dots=[],vertices=[];
  for(const {normal,points,value,u,v} of mesh){
   const n=rot(normal);
   if(dot(view,n)<dot(points[0],normal))continue;
   const pts=points.map(project);
   vertices.push(...pts);
   const light=clamp(.24+.79*n[1]-.31*n[0]+.08*n[2]);
   const color=index?'hsl('+(27+18*light)+' 98% '+(41+33*light)+'%)':
    'hsl('+(26+19*light)+' 72% '+(56+41*light)+'%)';
   visible.push({pts,color});
   if(!value)continue;
   for(const slot of pips[value]){
    const center=add(add(mul(normal,.501),u,(slot%3-1)*.259),v,(Math.floor(slot/3)-1)*.259);
    const circle=(offset,r)=>ring.map(([x,y])=>project(add(add(center,u,x*r),v,y*r+offset)));
    dots.push({rim:circle(.012,.091),hole:circle(0,.09),color:value===1?'#b2202d':'#1b1828'})
   }
  }
  path(hull(vertices),'#ddb26a','#171422',.071);
  for(const {pts,color} of visible)path(pts,color,color,.012);
  for(const {rim,hole,color} of dots){
   path(rim,'#fff5c6');
   path(hole,color)
  }
 }
 function shadow({c:[x,y,z],height}){
  const p=proj([x+.09*y,0,z+.025*y]);
  ctx.save();
  ctx.translate(...p);ctx.scale(1,.75);
  const r=.83+height*.32;
  const fill=ctx.createRadialGradient(0,0,.24,0,0,r);
  fill.addColorStop(0,'#100d22');fill.addColorStop(1,'#100d2200');
  ctx.globalAlpha=.76/(1+height);ctx.fillStyle=fill;
  ctx.fillRect(-r,-r,2*r,2*r);ctx.restore()
 }
 // Rotate a rigid body in world space. The last pre-rotation places the
 // actual winning face on top, with its opposite underneath for the full toss.
 function transform(value,spin,roll,yaw){
  const x0=[0,0,-PI/2,0,0,PI/2,PI][value],z0=value===3?PI/2:value===4?-PI/2:0;
  const A=cos(x0),B=sin(x0),C=cos(z0),D=sin(z0);
  const a=cos(spin),b=sin(spin),e=cos(roll),f=sin(roll),g=cos(yaw),h=sin(yaw);
  return ([x,y,z])=>{
   const w=A*y-B*z,v=B*y+A*z,u=C*x-D*w,r=D*x+C*w;
   const i=a*r-b*v,j=b*r+a*v,k=e*u-f*i;
   return [g*k+h*j,e*i+f*u,g*j-h*k]
  }
 }
 function trajectory(value,index,seed){
  const side=index?1:-1, rand=i=>.5+.5*sin(seed*4.861+i*107.22+index*71);
  const hops=[];
  let span=.691+.07*rand(2)+index*.097,t=.026+index*.042;
  for(let i=0;i<4;i++){
   hops.push({start:t,span,hit:t+span});t+=span;span*=.54
  }
  const x=side*(.824+.078*rand(3)),z=(rand(4)-.5)*.16+side*.037;
  const tilt=side*(.08+.16*rand(5)),drift=(rand(6)-.5)*.79;
  const spin=TAU*(1.73+.72*rand(7)),roll=side*(2.9+3.4*rand(8));
  return {hops,at(now){
   const time=Math.max(now,hops[0].start),left=Math.max(t-time,0);
   const hop=hops.find(h=>h.hit>time);
   // Ballistic arcs share one gravity. At each impact duration and upward
   // velocity decay together, while the center rides the rolling corners.
   const height=hop?8.6*(time-hop.start)*(hop.hit-time):0;
   const amount=left/(t-hops[0].start),travel=amount**1.79,twist=amount**1.44;
   const settle=Math.max(0,time-t),wobble=.074*sin(40*settle)*Math.exp(-15*settle);
   const rot=transform(value,spin*twist+wobble,roll*twist+side*wobble*.57,
    tilt+side*TAU*travel*.64);
   const support=radius+root*axis.reduce((sum,v)=>sum+Math.abs(rot(v)[1]),0);
   return {index,rot,height,c:[x+travel*(side*.67+drift)+side*.126*sin(amount*PI),
    support+height,z+travel*4.7]}
  }}
 }
 // Show only the first possible destination, never a card drawn after landing.
 function outcome(s,player,idx){
  const sq=SQUARES[idx],deed=s.props[idx],income=BALANCE.passStart-(player.loan||0);
  let msg='',cost=0,type='';
  if(sq.type==='street'){
   if(deed?.mortgaged)msg='Mortgaged · no rent';
   else if(!deed){
    const cash=player.money+(idx<player.pos?income:0);
    msg=(cash<sq.price?'Auction · list ':'For sale · ')+kr(sq.price);type='sale'
   }
   else if(deed.owner===player.id)msg='Own street · no rent';
   else{
    cost=rent(s,idx);msg=kr(cost)+' rent';type='rent'
   }
  }else if(sq.type==='tax'){cost=sq.amount;msg=kr(cost)+' fine';type='fee'}
  else if(sq.type==='gotojail'){msg='Glattcelle';type='fee'}
  else if(sq.type==='start')msg=income===BALANCE.passStart?'Collect '+kr(income):kr(income)+' after loan';
  else if(sq.type==='tip'||sq.type==='booze')msg='Draw a card';
  else if(sq.type==='jail')msg='Just visiting';
  else msg='Free stop';
  return {name:sq.name,msg,type,cost,idx}
 }
 function init(){
  layer=$('dice');
  canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  score=document.createElement('div');score.id='diceTotal';
  score.setAttribute('role','status');
  layer.replaceChildren(canvas,score);
  ctx=canvas.getContext('2d');
  quiet=matchMedia('(prefers-reduced-motion: reduce)');
  guide=document.createElement('div');guide.id='throwGuide';
  guide.setAttribute('role','group');guide.setAttribute('aria-label','Where each roll takes you');
  $('controls').appendChild(guide)
 }
 function preview(s){
  guide.replaceChildren();
  if(s.phase!=='playing'||s.decision!=='roll'||App.animating)return;
  const p=s.players[s.turn];
  if(p.jail){
   const tip=document.createElement('strong');
   tip.textContent='Doubles get out · 1 in 6'+(p.jail>=3?'   /   Otherwise pay '+kr(BALANCE.jailFine):'');
   guide.append(tip);return
  }
  const label=document.createElement('strong'),track=document.createElement('div'),readout=document.createElement('span');
  label.textContent='ROLL';
  readout.id='rollRisk';
  guide.append(label,track,readout);
  const options=[];
  for(let value=2;value<=12;value++){
   const third=s.doubles===2&&value%2===0;
   const ways=6-Math.abs(7-value),forced=third&&ways===1;
   const idx=forced?JAIL_IDX:(p.pos+value)%SQUARES.length;
   const item=forced?{type:'fee',name:'Glattcelle',msg:'Three doubles'}:outcome(s,p,idx);
   const chip=button(String(value),()=>inspectSquare(idx));
   chip.dataset.type=item.type;
   // Only project a wallet here, before the roll. Never apply a payday
   // twice to a resolved landing or reveal a hidden card's outcome.
   const balance=p.money+(idx<p.pos?BALANCE.passStart-(p.loan||0):0);
   const left=balance-(item.cost||0);
   const wallet=item.cost?(left<0?' · Short '+kr(-left):' · '+kr(left)+' left'):'';
   const desc=value+' → '+item.name+' · '+item.msg+wallet;
   chip.title=ways+' in 36 · '+Math.round(ways/36*100)+'%'+(third&&!forced?' · Doubles mean arrest':'');
   chip.setAttribute('aria-label',desc+' · '+chip.title);
   chip.style.setProperty('--odds',Math.round(ways/6*100)+'%');
   const show=()=>{
    readout.dataset.type=item.type;
    readout.textContent=desc;
    for(const el of track.children)el.classList.toggle('lit',el===chip)
   };
   chip.onpointerenter=chip.onfocus=show;
   chip.onkeydown=e=>{if(e.code==='Space')e.stopPropagation()};
   options.push({show,score:item.type==='fee'&&!item.cost?1800:item.cost||(item.type==='sale'?2:1)});
   track.appendChild(chip)
  }
  const worst=options.sort((a,b)=>b.score-a.score)[0];
  const reset=()=>{
   if(s.doubles===2){
    readout.dataset.type='fee';readout.textContent='Doubles → Glattcelle';
    for(const el of track.children)el.classList.remove('lit')
   }else worst.show()
  };
  track.onpointerleave=track.onfocusout=reset;
  reset()
 }
 function start(s,age){
  const t=s.travel,prior=displayState(s),p=prior.players[s.turn];
  const seed=t.seq*21+t.from*39+s.dice[0]*7+s.dice[1];
  const pair=s.dice.map((value,i)=>trajectory(value,i,seed));
  const taps=pair.flatMap(d=>d.hops.map(({hit},i)=>({hit,gain:.94*.58**i}))).sort((a,b)=>a.hit-b.hit);
  const first=t.legs[0];
  let place;
  if(!first)place={name:'Glattcelle',msg:s.debt?'Bail due':'Still locked up',type:'fee',stay:true};
  else if(first.kind==='jump')place={name:'Glattcelle',msg:'Three doubles',type:'fee',jump:true};
  else {
   place=outcome(prior,p,first.to);
   if(place.type==='sale'&&s.auction?.idx===first.to)place.msg='Auction · list '+kr(SQUARES[first.to].price);
   if(first.to===0&&t.income!=null&&t.income!==BALANCE.passStart)place.msg=kr(t.income)+' after loan'
  }
  shot={pair,taps,place,dice:s.dice,prev:age*.001,shown:false,
   who:p.id===App.myId?'You':p.name,from:t.from};
  guide.replaceChildren();score.replaceChildren();layer.classList.add('show');
  if(age<260)fx('roll');
  paint(age)
 }
 function reveal(){
  const {place,dice:[a,b]}=shot;
  const tally=document.createElement('b'),label=document.createElement('span');
  tally.textContent=a+b;
  label.textContent=place.name+' · '+place.msg;
  const math=document.createElement('small');math.textContent=(a===b?'DOUBLES   ':'')+a+' + '+b;
  score.dataset.type=place.type;
  score.setAttribute('aria-label',math.textContent+' equals '+(a+b)+'. '+label.textContent);
  score.replaceChildren(math,tally,label);
  shot.shown=true
 }
 function status(){
  const {place,dice:[a,b],who,from}=shot;
  const turn=who+' rolled '+(a+b);
  if($('turnInfo').textContent===turn)return;
  $('turnInfo').textContent=turn;
  $('tileNo').textContent=(place.stay?'STAY':'FROM')+'  /  '+String(from+1).padStart(2,'0');
  $('context').textContent=place.stay?place.msg:place.jump?'Three doubles → Glattcelle':
   (place.type==='rent'?'Dodge rent at ':'To ')+place.name
 }
 function paint(age){
  if(!shot)return;
  const t=age*.001;
  for(const {hit,gain} of shot.taps){
   if(shot.prev<hit&&t>=hit&&t-hit<.14&&prefs.fx)audio.play('diceTap',gain)
  }
  shot.prev=t;
  if(!shot.shown&&age>=ROLL_MS-1430){
   reveal();if(age<ROLL_MS-1140)fx('diceTotal')
  }
  if(shot.shown)status();
  const w=innerWidth,h=innerHeight,pixel=Math.min(1.75,devicePixelRatio||1,2350/w);
  layer.style.opacity=quiet.matches?1:Math.min(clamp(t*6),clamp((ROLL_MS+(shot.place.stay?500:0)-age)/155));
  const cw=Math.round(w*pixel),ch=Math.round(h*pixel);
  if(shot.painted&&canvas.width===cw&&canvas.height===ch)return;
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
  ctx.resetTransform();ctx.clearRect(0,0,cw,ch);
  const scale=Math.min(cw*.169,ch*.151);
  ctx.setTransform(scale,0,0,scale,cw*.5,ch*.46);
  ctx.lineJoin=ctx.lineCap='round';
  const poses=shot.pair.map(d=>d.at(quiet.matches?Math.max(2.45,t):t));
  poses.forEach(shadow);
  poses.sort((a,b)=>dot(a.c,eye)-dot(b.c,eye)).forEach(die);
  shot.painted=t>2.28
 }
 function clear(){
  if(shot){
   shot=null;layer.classList.remove('show');score.replaceChildren();score.removeAttribute('aria-label')
  }
 }
 return {init,preview,start,paint,clear}
})();
