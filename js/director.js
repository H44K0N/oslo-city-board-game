'use strict';
// The host chooses the dice, route, and game outcome. A client chooses only its shot.
const Director = (() => {
 const n=SQUARES.length,wrap=x=>(x%n+n)%n,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const mix=(a,b,x)=>a+(b-a)*x, ease=t=>{t=clamp(t);return t*t*(3-2*t)};
 const nearest=(x,y)=>x+wrap(y-x+n/2)-n/2;
 const diceMs=850,side=n/4;
 const rig={u:0,h:1.1,pitch:.72,dist:24.5,lead:.18,map:0,mapYaw:0};
 // A map peek borrows the camera. On the way back, restore even a hand-framed
 // shot whose zoom happens to be exactly the default.
 let zoom=0,drag,manual=0,tilt=0,yaw=0,following=true,beforeMap=null,custom=null;
 let time=0,last=0,motion=null,transition=null,effect=null,previousSeq=-1,where=-1,cut=false;
 const demo={phase:'lobby',turn:0,props:{},players:[0,1].map(i=>({id:'preview'+i,pos:1,name:'',color:PLAYER_COLORS[i]}))};
 const pips=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
 function dice(values){
  [...$('dice').children].forEach((e,j)=>{e.innerHTML=Array.from({length:9},(_,k)=>'<b class="'+(pips[values[j]].includes(k)?'':'off')+'"></b>').join('')});
 }
 function setZoom(next,automatic=false){
  if(following&&!automatic)custom={...rig};
  if(next<.93)beforeMap=null;
  zoom=clamp(next,-.15,1);following=automatic;
  $('cam').innerHTML=icon('camera')+'<span>'+(following?'Following':'Follow action')+'</span>';
  $('zoom').value=Math.round(100-zoom*100);
  $('zoomIn').disabled=zoom<=-.15;$('zoomOut').disabled=zoom>=1;
  $('map').classList.toggle('on',zoom>=.93);
  $('map').setAttribute('aria-pressed',String(zoom>=.93));
  document.body.classList.toggle('mapMode',zoom>=.70)
 }
 // Leave several wheel detents between the tabletop view and the street close-up.
 function adjust(by){
  const next=(zoom<0?zoom*4:zoom)+by;
  setZoom(Math.round((next<0?next/4:next)*10000)/10000)
 }
 function reset(){
  custom=drag=null;manual=tilt=yaw=0;setZoom(0,true)
 }
 function map(){
  drag=null;
  if(zoom<.93){
   beforeMap={zoom,manual,tilt,yaw,following};
   return setZoom(1)
  }
  // Reaching the map by scrolling has no saved toggle target.
  if(!beforeMap)return setZoom(0);
  ({manual,tilt,yaw}=beforeMap);
  setZoom(beforeMap.zoom,beforeMap.following)
 }
 function init(){
  reset();
  const refreshLook=()=>demo.players[0].look=getMyLook();
  refreshLook();addEventListener('lookchange',refreshLook);
  $('cam').onclick=reset;$('map').onclick=map;
  $('zoomIn').onclick=()=>adjust(-.1);$('zoomOut').onclick=()=>adjust(.1);
  $('zoom').oninput=e=>setZoom(1-e.target.value/100);
  window.addEventListener('wheel',e=>{
   if(e.ctrlKey||e.metaKey||App.S?.phase!=='playing'||!$('stage').classList.contains('hidden')||!$('panel').classList.contains('hidden')||e.target.closest?.('#upgrades,#inspect'))return;
   if(!e.deltaY)return;
   e.preventDefault();
   const dy=e.deltaY*(e.deltaMode===1?28:e.deltaMode===2?200:1);
   adjust(clamp(dy/850,-.18,.18))
  },{passive:false});
  const c=$('world');
  c.onpointerdown=e=>{
   if(App.S?.phase!=='playing')return;
   c.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,a:manual,b:tilt,c:yaw,map:zoom>=.7}
  };
  c.onpointermove=e=>{
   if(!drag)return;
   let dx=(e.clientX-drag.x)/innerWidth,dy=(e.clientY-drag.y)/innerHeight;
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5&&!drag.moved)return;
   if(!drag.moved){drag.moved=true;setZoom(zoom)}
   if(drag.map)yaw=drag.c-dx*3;
   else{manual=clamp(drag.a-dx*3,-1.5,1.13);tilt=clamp(drag.b+dy,-.44,.54)}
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
 // Spread each quarter turn across a few tiles. The road itself bends in
 // just one square, which is too fast for the lens to follow directly.
 function heading(u){
  const corner=Math.round(u/side)*side;
  return OsloCity.angle(corner)+.42+(ease((u-corner+1.4)/3.3)-.5)*Math.PI/2
 }
 function take(s,old,age=0){
  const now=performance.now(),pl=s.players[s.turn],q=s.travel;
  const enter=!old||old.phase==='lobby';
  if(enter||s.turn!==old.turn){
   const from=rig.u,to=nearest(from,pl.pos),gap=Math.abs(to-from);
   const far=gap>2||Math.abs(heading(to)-heading(from))>.78;
   transition=null;effect=null;
   if(enter||zoom>=.7||gap<.01)cut=true;
   else transition={from,to,start:now,ms:far?210:230+gap*95,far}
  }
  if(q&&(enter||previousSeq!==q.seq)&&age<q.duration&&s.phase==='playing'){
   if(transition)cut=true;
   effect=transition=null;
   motion={...q,start:now-age,tick:-1};App.animating=true;
   if(age<diceMs){dice(s.dice);$('dice').classList.add('show');fx('roll')}
   present(motion,walk(motion,age))
  }
  // A background tab may have slept through the entire walk.
  if(motion&&(!q||motion.seq!==q.seq||age>=q.duration||motion.id!==pl.id)){
   motion=null;App.animating=false;cut=true;$('dice').classList.remove('show')
  }
  previousSeq=s.rollSeq;
  if(!enter&&s.phase==='playing'&&!App.animating){
   const owned=Object.keys(s.props).find(i=>!old.props[i]||s.props[i].level>old.props[i].level);
   if(owned!=null){effect={start:now,lot:Number(owned)};fx('buy')}
   else if(s.challenge?.result&&!old.challenge?.result)fx(s.challenge.result==='win'?'win':'rent');
  }
  if(s.phase==='over'){motion=null;App.animating=false;$('dice').classList.remove('show');fx('win')}
  if(!motion){where=-1;street(pl.pos)}
 }
 function street(u){
  const i=wrap(Math.round(u));if(where===i)return;where=i;
  const sq=SQUARES[i];$('tileNo').textContent=i===0?'START   /   +2 000 kr':'OSLO   /   '+String(i+1).padStart(2,'0')+' OF '+n;
  streetMeta(i);
  $('place').textContent=sq.name;
  $('place').style.boxShadow='inset 0 -5px '+(sq.group?GROUPS[sq.group-1].color:'#ffcb32')
 }
 // Keep the presentation on the same clock as the host. A redirect starts
 // a new leg, never a preview of the next square while the dice are in the air.
 function walk(m,elapsed){
  let from=m.from,left=elapsed-diceMs;
  if(left<0||!m.legs.length)return {u:from,dice:left<0,cue:{leg:-1,from,to:null,total:0,remaining:0,kind:'dice'}};
  for(let leg=0;leg<m.legs.length;leg++){
   const {kind,to,ms}=m.legs[leg];
   if(left<ms||leg===m.legs.length-1){
    const jump=kind==='jump',reverse=kind==='back',sign=reverse?-1:1;
    const total=jump?1:wrap(sign*(to-from));
    // Ease the first and last footfalls without slowing the middle of a long walk.
    const t=clamp(left/ms),ramp=Math.min(.16,95/ms);
    const p=(t<ramp?t*t/(2*ramp):t>1-ramp?1-ramp-(1-t)**2/(2*ramp):t-ramp/2)/(1-ramp);
    const steps=jump?Number(t>=.5):p*total;
    const u=jump?(steps?to:from):from+sign*steps;
    const remaining=total-Math.floor(steps);
    return {u,reverse,walking:!jump&&t<1,progress:t,dip:jump?clamp(1-Math.abs(left-ms*.5)/110):0,
     cue:{leg,from,to,total,remaining,kind}}
   }
   left-=ms;from=to
  }
 }
 function present(m,a){
  const prev=m.cue,next=a.cue;
  if(prev?.leg===next.leg&&prev.remaining===next.remaining)return;
  if(prev?.leg>=0&&prev.leg!==next.leg&&prev.remaining){
   street(prev.to);
   travelCue({...prev,remaining:0})
  }
  if(next.kind==='jump'&&next.remaining===0)cut=true;
  m.cue=next;
  street(next.leg<0||next.remaining?next.from:next.to);
  travelCue(next)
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
  const now=performance.now();
  let u=pl.pos,dist=24.5,h=1.1,pitch=.72,lead=.18,dip=0;
  let mood='idle',walking=false,reverse=false,positions={},elapsed=0,route,built;
  if(motion){
   const m=motion,age=now-m.start,a=walk(m,age);
   present(m,a);
   positions[m.id]=u=a.u;
   elapsed=age*.001;
   if(a.dice){
    mood='roll';
    if(following)dist-=1.35*Math.sin(Math.PI*age/diceMs)
   }else{
    $('dice').classList.remove('show');
    if(a.cue.leg>=0)route=m.cue;
    dip=a.dip||0;
    if(a.walking){
     walking=true;reverse=a.reverse;
     if(following){
      const drive=ease(a.progress*5)*ease((1-a.progress)*3.6);
      lead=mix(lead,reverse?-.33:.41,drive);
      dist+=2.4*drive;pitch+=.046*drive;
     }
     const foot=Math.floor((age-diceMs)/155);if(m.tick!==foot){fx('step');m.tick=foot}
    }
   }
   if(age>=m.duration){
    motion=null;App.animating=false;u=pl.pos;positions={};route=null;
    where=-1;street(u);fx('land');arrival(s)
   }
  }else if(transition){
   // For a nearby pawn slide along the street. A far handoff uses a short
   // match cut, so it can never look like a pawn racing past unrelated lots.
   const tr=transition,t=clamp((now-tr.start)/tr.ms);
   if(tr.far){
    u=t<.5?tr.from:tr.to;
    if(t>=.5&&!tr.switched){tr.switched=true;cut=true}
    dip=Math.sin(Math.PI*t)
   }else u=mix(tr.from,tr.to,ease(t));
   if(t===1)transition=null;
  }else if(effect&&now-effect.start<1450){
   elapsed=(now-effect.start)/1000;mood='happy';built=effect.lot
  }else if(s.offer!=null&&following){
   dist=22.4;pitch=.68;lead=.07
  }
  if(!following)({dist,pitch,h,lead}=custom);
  const close=clamp(-zoom/.15);
  const target={dist:mix(dist,9.8,close),pitch:mix(pitch,.31,close),lead:lead*(1-close),h:mix(h,1.3,close),map:Math.max(0,zoom)};
  rig.u=nearest(rig.u,u);
  for(const [key,val] of Object.entries(target)){
   rig[key]=mix(rig[key],val,1-Math.exp(-dt*(key==='map'?11:9)));
   if(Math.abs(rig[key]-val)<.001)rig[key]=val
  }
  // Drag responds directly. On leaving a rotated map, unwind only the short
  // arc while the camera descends, even after multiple full rotations.
  if(rig.mapYaw!==yaw){
   const turn=Math.atan2(Math.sin(yaw-rig.mapYaw),Math.cos(yaw-rig.mapYaw));
   rig.mapYaw=drag?.map||Math.abs(turn)<.001?yaw:rig.mapYaw+turn*(1-Math.exp(-dt*11))
  }
  const style=$('world').style;
  if(dip||style.opacity)style.opacity=dip?String(1-.48*dip*(1-rig.map)):'';
  OsloCity.render(displayState(s),{...rig,u:rig.u+rig.lead,heading:heading(rig.u)+manual,pitch:clamp(rig.pitch+tilt,.115,1.34),
   time,elapsed,focus:s.turn,positions,mood,walk:walking,reverse,myId:App.myId,route,built,cut});
  cut=false
 }
 return {init,take,map,adjust,reset,get isMap(){return zoom>=.93}}
})();
