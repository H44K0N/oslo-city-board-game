'use strict';
// The host chooses the dice, route, and game outcome. A client chooses only its shot.
const Director = (() => {
 const n=SQUARES.length,wrap=x=>(x%n+n)%n,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const mix=(a,b,x)=>a+(b-a)*x, ease=t=>{t=clamp(t);return t*t*(3-2*t)};
 const nearest=(x,y)=>x+wrap(y-x+n/2)-n/2;
 const rig={u:.67,h:1.22,pitch:.23,dist:10.3,off:.22,map:0};
 // A single zoom axis. Negative values move in closer than the automatic shot.
 let zoom=0,previousZoom=0,drag,manual=0,tilt=0,yaw=0,following=true;
 let time=0,last=0,motion=null,transition=null,effect=null,previousSeq=-1,where=-1;
 const demo={phase:'lobby',turn:0,props:{},players:[0,1].map(i=>({id:'preview'+i,pos:1,name:'',color:PLAYER_COLORS[i]}))};
 const pips=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
 function dice(values){
  [...$('dice').children].forEach((e,j)=>{e.innerHTML=Array.from({length:9},(_,k)=>'<b class="'+(pips[values[j]].includes(k)?'':'off')+'"></b>').join('')});
 }
 function setZoom(next,automatic=false){
  const wasMap=zoom>=.93;
  zoom=clamp(next,-.15,1);following=automatic;
  if(automatic){manual=tilt=yaw=0}
  if(zoom>=.93&&!wasMap)yaw=0;
  $('cam').innerHTML=icon('camera')+'<span>'+(following?'Following':'Follow action')+'</span>';
  $('zoom').value=Math.round(100-zoom*100);
  $('zoomIn').disabled=zoom<=-.15;$('zoomOut').disabled=zoom>=1;
  $('map').classList.toggle('on',zoom>=.93);
  $('map').setAttribute('aria-pressed',String(zoom>=.93));
  document.body.classList.toggle('mapMode',zoom>=.70)
 }
 const adjust=by=>setZoom(Math.round((zoom+by)*1000)/1000);
 const map=()=>{
  if(zoom>=.93)setZoom(previousZoom,previousZoom===0);
  else{previousZoom=zoom;setZoom(1)}
 };
 const reset=()=>{previousZoom=0;setZoom(0,true)};
 function init(){
  reset();
  const refreshLook=()=>demo.players[0].look=getMyLook();
  refreshLook();addEventListener('lookchange',refreshLook);
  $('cam').onclick=reset;$('map').onclick=map;
  $('zoomIn').onclick=()=>adjust(-.1);$('zoomOut').onclick=()=>adjust(.1);
  $('zoom').oninput=e=>setZoom(1-e.target.value/100);
  window.addEventListener('wheel',e=>{
   if(e.ctrlKey||e.metaKey||App.S?.phase!=='playing'||!$('stage').classList.contains('hidden')||!$('panel').classList.contains('hidden')||e.target.closest?.('#upgrades'))return;
   if(!e.deltaY)return;
   e.preventDefault();
   const dy=e.deltaY*(e.deltaMode===1?28:e.deltaMode===2?200:1);
   adjust(clamp(dy/850,-.18,.18))
  },{passive:false});
  const c=$('world');
  c.onpointerdown=e=>{
   if(App.S?.phase!=='playing')return;
   c.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,a:manual,b:tilt,c:yaw}
  };
  c.onpointermove=e=>{
   if(!drag)return;
   let dx=(e.clientX-drag.x)/innerWidth,dy=(e.clientY-drag.y)/innerHeight;
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5&&!drag.moved)return;
   if(!drag.moved){drag.moved=true;setZoom(zoom)}
   if(zoom>.7)yaw=drag.c-dx*3;
   else{manual=clamp(drag.a-dx*3,-1.27,1.27);tilt=clamp(drag.b+dy,-.23,.68)}
  };
  c.onpointerup=e=>{
   if(drag&&!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6){
    const i=OsloCity.hit(e.clientX,e.clientY);if(i>=0)inspectSquare(i)
   }
   drag=null
  };
  c.onpointercancel=()=>drag=null;
  $('location').onclick=()=>inspectSquare(where);
  requestAnimationFrame(frame)
 }
 function pop(msg,mood,sound){
  effect={start:performance.now(),mood};
  const e=$('effect');e.textContent=msg;e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop');fx(sound)
 }
 function take(s,old,age){
  const now=performance.now(),pl=s.players[s.turn],q=s.travel;
  const enter=!old||old.phase==='lobby';
  if(enter||s.turn!==old.turn){
   transition={from:rig.u,to:nearest(rig.u,pl.pos),start:now,ms:enter?750:970};
   if(following)manual=tilt=0;effect=null;$('effect').classList.remove('pop')
  }
  if(q&&previousSeq!==q.seq&&age<q.duration&&s.phase==='playing'){
   if(following)manual=tilt=0;effect=transition=null;
   motion={...q,start:now-age,tick:-1};App.animating=true;
   if(age<850){dice(s.dice);$('dice').classList.add('show');fx('roll')}
  }
  // A background tab may have slept through the entire walk.
  if(motion&&(!q||motion.seq!==q.seq||age>=q.duration||motion.id!==pl.id)){
   motion=null;App.animating=false;$('dice').classList.remove('show')
  }
  previousSeq=s.rollSeq;
  if(!enter&&s.phase==='playing'&&!App.animating){
   const owned=Object.keys(s.props).find(i=>!old.props[i]||s.props[i].level>old.props[i].level);
   if(owned!=null)pop((s.props[owned].level?BUILDINGS[s.props[owned].level]+' built':'Sold!')+' · '+SQUARES[owned].name,'happy','buy');
   else if(s.challenge?.result&&!old.challenge?.result)fx(s.challenge.result==='win'?'win':'rent');
  }
  if(s.phase==='over'){motion=null;App.animating=false;$('dice').classList.remove('show');fx('win')}
  where=-1;if(!motion)street(pl.pos);
 }
 function street(u){
  const i=wrap(Math.round(u));if(where===i)return;where=i;
  const sq=SQUARES[i];$('tileNo').textContent=i===0?'START   /   +2 000 kr':'OSLO   /   '+String(i+1).padStart(2,'0')+' OF '+n;
  streetMeta(i);
  $('place').textContent=sq.name;
  $('place').style.boxShadow='inset 0 -5px '+(sq.group?GROUPS[sq.group-1].color:'#ffcb32')
 }
 function walk(m,elapsed){
  let u=m.from,left=elapsed-850;
  if(left<0)return {u,dice:true,progress:elapsed/850};
  for(let leg of m.legs){
   let end=leg.kind==='jump'?nearest(u,leg.to):leg.kind==='back'?u-wrap(u-leg.to):u+wrap(leg.to-u);
   if(left<leg.ms){
    let p=left/leg.ms;
    return {u:mix(u,end,leg.kind==='jump'?ease(p):p),reverse:leg.kind==='back',jump:leg.kind==='jump',walk:leg.kind!=='jump',progress:p}
   }
   left-=leg.ms;u=end
  }
  return {u,progress:1,land:true}
 }
 function frame(ms){
  requestAnimationFrame(frame);
  let dt=clamp((ms-last)*.001,0,.08);
  if(dt<.013&&last)return;
  last=ms;time+=dt;
  paintSpeaker(time);
  if(Studio.isOpen)return;
  if(!App.S||App.S.phase==='lobby'){
   let s=App.S?.players?.length?App.S:demo,base=s===demo?1:0;
   rig.u=base-Math.min(.55,.204*innerWidth/innerHeight);
   OsloCity.render(s,{u:rig.u,h:1.42,pitch:.255,off:.16+.115*Math.sin(time*.31),dist:9.35+.4*Math.cos(time*.24),ignoreLabels:true,time,focus:0});return
  }
  const s=App.S,pl=s.players[s.turn];if(!pl)return;
  if(!$('stage').classList.contains('hidden')&&!motion)return;
  let u=pl.pos,focus=s.turn,dist=10.5,h=1.3,off=.27+.042*Math.sin(time*.49),pitch=.32;
  let mood='idle',walking=false,reverse=false,positions={},elapsed=0,precise=false;
  if(motion){
   const m=motion,age=performance.now()-m.start,a=walk(m,age);u=a.u;
   positions[m.id]=a.u;focus=s.players.findIndex(p=>p.id===m.id);
   if(focus<0)focus=s.turn;
   let k=a.progress;elapsed=age*.001;
   if(a.dice){
    mood='roll';off=mix(.27,-.21,ease(k));dist=7.7;pitch=.16;h=1.5
   }else{
    $('dice').classList.remove('show');precise=true;
    if(a.walk){
     walking=true;reverse=a.reverse;
     const side=ease((k-.1)/.47),rise=ease((k-.62)/.38);
     off=mix(1.17,-.52,side)*(reverse?-1:1);
     dist=9.55+rise*4.8;pitch=.185+rise*.53;h=1.44-rise*.82;
     const foot=Math.floor((age-850)/155);if(m.tick!==foot){fx('step');m.tick=foot}
    }else if(a.jump){dist=11+Math.sin(k*Math.PI)*31;pitch=.44+Math.sin(k*Math.PI)*.91;off=.12}
    else{dist=10;pitch=.43;off=-.18}
   }
   if(age>=m.duration){
    motion=null;App.animating=false;u=pl.pos;focus=s.turn;positions={};
    fx('land');arrival(s)
   }
  }else if(transition){
   const tr=transition,t=clamp((ms-tr.start)/tr.ms),rise=Math.sin(Math.PI*t);
   u=mix(tr.from,tr.to,ease(t));precise=true;
   dist+=rise*Math.min(38,Math.abs(tr.to-tr.from)*4);pitch+=rise*.83;
   if(t===1)transition=null;
  }else if(effect&&ms-effect.start<1480){
   elapsed=(ms-effect.start)/1000;mood=effect.mood;
   dist=6.85+elapsed*.6;off=-.43+elapsed*.58;pitch=.155;h=1.57;
  }else if(s.offer!=null){dist=9.15;off=-.275;pitch=.275;h=1.3}
  if(!following){
   // Once the player frames a shot, preserve it even during movement.
   off=.15;pitch=.36;dist=10.7+Math.min(0,zoom)*24;h=1.16
  }
  if(!transition)street(u);
  rig.u=mix(rig.u,nearest(rig.u,u),precise?1:1-Math.exp(-dt*11));
  for(const [key,val] of Object.entries({h,pitch,dist,off,map:Math.max(0,zoom)})){
   rig[key]=mix(rig[key],val,1-Math.exp(-dt*(key==='map'?10:motion?10:6.5)));
   if(Math.abs(rig[key]-val)<.001)rig[key]=val
  }
  OsloCity.render(s,{...rig,off:rig.off+manual,pitch:rig.pitch+tilt,mapYaw:yaw,time,elapsed,focus,positions,mood,walk:walking,reverse,myId:App.myId});
 }
 return {init,take,map,adjust,reset,get isMap(){return zoom>=.93}}
})();
