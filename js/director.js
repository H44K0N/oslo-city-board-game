'use strict';
// The host chooses the dice, route, and game outcome. A client chooses only its shot.
const Director = (() => {
 const n=SQUARES.length,wrap=x=>(x%n+n)%n,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const mix=(a,b,x)=>a+(b-a)*x, ease=t=>{t=clamp(t);return t*t*(3-2*t)};
 const nearest=(x,y)=>x+wrap(y-x+n/2)-n/2;
 const diceMs=ROLL_MS,side=n/4;
 const quiet=matchMedia('(prefers-reduced-motion: reduce)');
 const rig={u:0,h:1.1,pitch:.72,dist:24.5,lead:.18,map:0,mapYaw:0};
 // Watching the table is private to this tab. The active pawn still moves on
 // the shared clock even when this lens is centred on a different player.
 let watching=false;
 const isLocal=(s=App.S)=>!!s&&s.players[s.turn]?.id===App.myId;
 const background=(s=App.S)=>!watching&&!isLocal(s);
 const home=s=>s.players.find(p=>p.id===App.myId)?.pos??rig.u;
 function preview(s){
  if(background(s))$('throwGuide')?.replaceChildren();
  else DiceThrow.preview(s)
 }
 // Fit and restore are shortcuts along the same zoom range as the wheel.
 let zoom=0,drag,manual=0,tilt=0,following=true,beforeFit=null,opening=0,fitAxis=0;
 let time=0,last=0,motion=null,transition=null,effect=null,previousSeq=-1,where=-1,cut=false;
 const demo={phase:'lobby',turn:0,props:{},players:[0,1].map(i=>({id:'preview'+i,pos:1,name:'',color:PLAYER_COLORS[i]}))};
 function setZoom(next,automatic=false){
  // The nearest long edge stays at the bottom as the lens backs away.
  // Keep that orientation across turns until the player returns to street level.
  if(zoom<=0&&next>0)fitAxis=Math.round(heading(rig.u)/(Math.PI/2))*(Math.PI/2);
  if(next<1)beforeFit=null;
  zoom=clamp(next,-.15,1);following=automatic;
  $('zoom').value=Math.round(100-zoom*100);
  $('zoomIn').disabled=zoom<=-.15;$('zoomOut').disabled=zoom>=1;
  $('map').classList.toggle('on',zoom===1);
  $('map').setAttribute('aria-pressed',String(zoom===1));
  document.body.toggleAttribute('data-wide',zoom>=.9)
 }
 // Leave several wheel detents between the tabletop view and the street close-up.
 function adjust(by){
  const next=(zoom<0?zoom*4:zoom)+by;
  setZoom(Math.round((next<0?next/4:next)*10000)/10000)
 }
 function reset(){
  drag=null;manual=tilt=0;opening=0;setZoom(0,true);
  watch(false)
 }
 // Glide towards the target's live position, never the end of a pending roll.
 function reframe(to,now){
  transition=null;
  if(quiet.matches){cut=true;return}
  const gap=Math.abs(nearest(rig.u,to)-rig.u);
  if(gap>.01)transition={from:rig.u,start:now,ms:clamp(300+gap*48,310,840)}
 }
 function watch(on=!watching){
  if(watching===!!on)return;
  watching=!!on;
  const s=App.S;
  if(s?.phase==='playing'&&!isLocal(s)){
   const now=performance.now(),age=motion?now-motion.start:0;
   const pose=motion&&walk(motion,age);
   clearPeek();effect=null;opening=0;
   reframe(watching?(pose?.u??s.players[s.turn].pos):home(s),now);
   DiceThrow.clear();StreetCards.hideDraw();preview(s);
   if(motion){
    motion.cue=null;
    present(motion,pose);
    if(watching&&age<diceMs)DiceThrow.start(s,age)
   }
  }
  window.refreshWatch?.()
 }
 function map(){
  drag=null;
  if(zoom<1){
   beforeFit={zoom,manual,tilt,following};
   return setZoom(1)
  }
  if(!beforeFit)return setZoom(0);
  ({manual,tilt}=beforeFit);
  setZoom(beforeFit.zoom,beforeFit.following)
 }
 // A hover is a magnifier for tiny pavement signs. It never changes the camera.
 let cursor,peekIndex=-1,peekState=null;
 function clearPeek(){
  cursor=null;peekIndex=-1;
  const el=$('streetPeek');if(el)el.hidden=true
 }
 function streetPeek(){
  if(!cursor)return;
  const state=displayState(App.S),el=$('streetPeek');
  if(!state||state.phase!=='playing'||(App.animating&&!background())||drag||Market.isOpen||Ending.active||
     !$('inspect').hidden||!$('stage').classList.contains('hidden')||!$('panel').classList.contains('hidden'))return clearPeek();
  const {x,y}=cursor;
  const i=OsloCity.hit(x,y);
  if(i<0){el.hidden=true;peekIndex=-1;return}
  if(peekState!==state||peekIndex!==i){
   peekIndex=i;peekState=state;
   const q=SQUARES[i],deed=state.props[i],owner=state.players.find(player=>player.id===deed?.owner);
   // A player planning ahead should see distances and loans for their own pawn.
   const planning=background(state),p=planning?state.players.find(player=>player.id===App.myId):state.players[state.turn];
   const total=wrap(i-p?.pos),canRoll=p&&!p.bankrupt&&(planning||state.decision==='roll')&&total>=2&&total<=12;
   const arrival=canRoll&&(!p.jail||p.jail>=3||total%2===0)?(planning?' · Your roll ':' · Roll ')+total:'';
   const price=owner?owner.name+' · '+(deed.mortgaged?'Mortgaged':BUILDINGS[deed.level]):'For sale · '+kr(q.price||0);
   const sub=q.type==='street'?price+(deed?.mortgaged?'':' · Rent '+kr(Finance.rent(state,i))):
     q.type==='start'?'Collect '+kr(BALANCE.passStart-(p?.loan||0)):q.sub||'Draw a card';
   el.style.setProperty('--peek',GROUPS[q.group-1]?.color||'#ffcc39');
   const title=document.createElement('strong');title.textContent=q.name+arrival;
   el.replaceChildren(title,document.createTextNode(sub));
   el.hidden=false;
  }
  el.style.left=clamp(x+13,8,innerWidth-el.offsetWidth-8)+'px';
  el.style.top=(y-el.offsetHeight<93?y+23:y-el.offsetHeight-12)+'px'
 }
 function init(){
  DiceThrow.init();
  reset();
  const refreshLook=()=>demo.players[0].look=getMyLook();
  refreshLook();addEventListener('lookchange',refreshLook);
  $('cam').innerHTML=icon('camera')+'<span>My pawn</span>';
  $('cam').title='Centre on my pawn and reset the camera (C)';
  $('cam').setAttribute('aria-label',$('cam').title);
  $('cam').onclick=reset;$('map').onclick=map;
  $('zoomIn').onclick=()=>adjust(-.1);$('zoomOut').onclick=()=>adjust(.1);
  $('zoom').oninput=e=>setZoom(1-e.target.value/100);
  window.addEventListener('wheel',e=>{
   if(e.ctrlKey||e.metaKey||App.S?.phase!=='playing'||!$('stage').classList.contains('hidden')||!$('panel').classList.contains('hidden')||e.target.closest?.('#deedHand,#rentWatch,#upgrades,#inspect,[role="dialog"],input,select,textarea'))return;
   if(!e.deltaY)return;
   e.preventDefault();
   const dy=e.deltaY*(e.deltaMode===1?28:e.deltaMode===2?200:1);
   adjust(clamp(dy/850,-.18,.18))
  },{passive:false});
  const c=$('world');
  c.addEventListener('pointerleave',clearPeek);
  c.onpointerdown=e=>{
   clearPeek();
   if(App.S?.phase!=='playing')return;
   c.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,a:manual,b:tilt}
  };
  c.onpointermove=e=>{
   if(!drag){
    if(zoom>.36&&e.pointerType!=='touch')cursor={x:e.clientX,y:e.clientY};
    else clearPeek();
    return
   }
   let dx=(e.clientX-drag.x)/innerWidth,dy=(e.clientY-drag.y)/innerHeight;
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5&&!drag.moved)return;
   if(!drag.moved){drag.moved=true;setZoom(zoom)}
   manual=drag.a-dx*3;tilt=clamp(drag.b+dy,-.44,.54)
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
  const enter=!old||old.phase==='lobby',foreground=!background(s);
  if(enter||s.turn!==old.turn){
   effect=null;opening=0;
   if(enter){
    transition=null;cut=true;
    if(foreground&&!q&&!quiet.matches&&following)opening=now
   }else if(watching)reframe(q&&age<q.duration?walk(q,age).u:pl.pos,now)
  }
  if(q&&(enter||previousSeq!==q.seq)&&age<q.duration&&s.phase==='playing'){
   effect=null;opening=0;DiceThrow.clear();
   motion={...q,start:now-age,tick:-1};App.animating=true;preview(s);
   if(foreground&&age<diceMs)DiceThrow.start(s,age);
   present(motion,walk(motion,age))
  }
  // A background tab may have slept through the entire walk.
  if(motion&&(!q||motion.seq!==q.seq||age>=q.duration||motion.id!==pl.id)){
   motion=null;App.animating=false;if(foreground)cut=true;DiceThrow.clear()
  }
  previousSeq=s.rollSeq;
  if(foreground&&!enter&&s.phase==='playing'&&!App.animating){
   const owned=Object.keys(s.props).find(i=>s.props[i].owner===pl.id&&(!old.props[i]||s.props[i].level>old.props[i].level));
   if(owned!=null){
    const lot=Number(owned);
    effect={start:now,lot,ms:Math.abs(nearest(pl.pos,lot)-pl.pos)>2?2200:1500};
   }
   else if(s.challenge?.result==='win'&&!old.challenge?.result)fx('win');
  }
  if(s.phase==='over'){motion=null;App.animating=false;DiceThrow.clear();fx('win')}
  if(!motion){StreetCards.hideDraw();where=-1;street(pl.pos);preview(s)}
 }
 function street(u){
  const i=wrap(Math.round(u));if(where===i)return;where=i;
  const sq=SQUARES[i],s=displayState(App.S);
  const income=s.travel?.income??(BALANCE.passStart-(s.players[s.turn]?.loan||0));
  $('tileNo').textContent=i===0?'START   /   +'+kr(income):'OSLO   /   '+String(i+1).padStart(2,'0')+' OF '+n;
  streetMeta(i);
  $('place').textContent=sq.name;
  $('place').style.boxShadow='inset 0 -5px '+(sq.group?GROUPS[sq.group-1].color:'#ffcb32')
 }
 // Keep the presentation on the same clock as the host. A redirect starts
 // a new leg, never a preview of the next square while the dice are in the air.
 function walk(m,elapsed){
  let from=m.from,left=elapsed-diceMs;
  // The compact remote total becomes public on the same beat as dice.js.
  if(left<0||!m.legs.length)return {u:from,dice:left<0,cue:{leg:-1,from,to:null,total:0,remaining:0,kind:'dice',
    revealed:m.id!==App.myId&&left>=-1430}};
  if(m.drawMs && elapsed>=m.drawAt){
   if(elapsed<m.drawAt+m.drawMs){
    const to=m.legs[0].to;
    return {u:to,drawing:true,progress:(elapsed-m.drawAt)/m.drawMs,
      cue:{leg:0,kind:'draw',total:0,remaining:0,from,to}}
   }
   left-=m.drawMs;
  }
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
    return {u,reverse,walking:!jump&&t<1,progress:t,
     cue:{leg,from,to,total,remaining,kind}}
   }
   left-=ms;from=to
  }
 }
 function present(m,a){
  const prev=m.cue,next=a.cue;
  if(prev?.leg===next.leg&&prev.remaining===next.remaining&&prev.kind===next.kind&&prev.revealed===next.revealed)return;
  if(prev?.leg>=0&&prev.leg!==next.leg&&prev.remaining){
   street(prev.to);
   travelCue({...prev,remaining:0})
  }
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
  const now=performance.now(),foreground=!background(s);
  let u=foreground?pl.pos:home(s),dist=24.5,h=1.1,pitch=.72,lead=.18,orbit=0,aimAt,bearing;
  const auto=foreground&&following&&!quiet.matches;
  // Move the focus through world space instead of following unrelated
  // squares around the perimeter during a handoff, arrest or construction.
  const glide=(from,to,t)=>{
   const dest=nearest(from,to),gap=Math.abs(dest-from);
   u=mix(from,dest,t);
   aimAt={from,to:dest,t};
   const a=heading(from),b=heading(dest);
   bearing=a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
   if(auto){
    const arch=Math.sin(Math.PI*t);
    dist+=Math.min(21,gap*2.7)*arch;pitch+=Math.min(.22,gap*.04)*arch
   }
  };
  let mood='idle',walking=false,reverse=false,positions={},elapsed=0,route,built,arrest;
  if(motion){
   const m=motion,age=now-m.start,a=walk(m,age);
   present(m,a);
   if(foreground&&a.drawing){
    StreetCards.draw(s,m,age);
    if(auto){const pan=ease(a.progress*5)*ease((1-a.progress)*5);dist-=5*pan;orbit+=.14*pan;lead-=.25*pan}
   }else StreetCards.hideDraw();
   // Pawn pose and route are shared. Only the selected viewer gets a camera
   // move, full-screen dice, card, or footstep/landing sounds.
   positions[m.id]=a.u;
   if(foreground)u=a.u;
   elapsed=age*.001;
   if(a.dice){
    mood='roll';
    if(foreground)DiceThrow.paint(age);
    if(auto){
     const wind=Math.sin(Math.PI*age/diceMs);
     dist-=2.55*wind;pitch-=.042*wind;orbit=-.084*wind
    }
   }else{
    if(foreground){
     if(m.legs.length)DiceThrow.clear();else DiceThrow.paint(age)
    }
    if(a.cue.leg>=0)route=m.cue;
    if(a.cue.kind==='jump'){
     const detained=a.cue.to===JAIL_IDX&&pl.jail;
     if(detained&&!m.siren){
      m.siren=true;
      if(foreground&&a.progress<.5)fx('siren')
     }
     if(detained&&SQUARES[a.cue.from].type==='gotojail')arrest=a.progress;
     // Hold on the patrol car for the first beat of the existing jump.
     if(foreground&&!quiet.matches)glide(a.cue.from,a.cue.to,ease(arrest==null?a.progress:(arrest-.23)/.77))
    }
    if(a.walking){
     walking=true;reverse=a.reverse;
     if(auto){
      const drive=ease(a.progress*5)*ease((1-a.progress)*3.6);
      lead=mix(lead,reverse?-.33:.41,drive);
      dist+=2.4*drive;pitch+=.046*drive;orbit=(reverse?1:-1)*drive*.12
     }
     const foot=Math.floor((age-diceMs)/195);if(m.tick!==foot){if(foreground)fx('step');m.tick=foot}
    }
   }
   if(age>=m.duration){
    motion=null;App.animating=false;positions={};route=null;
    if(foreground){
     u=pl.pos;fx('land');
     if(m.siren)setTimeout(()=>{
      if(App.S?.phase==='playing'&&App.S.rollSeq===m.seq&&!background(App.S)&&App.S.players[App.S.turn]?.jail)fx('cell')
     },600)
    }
    DiceThrow.clear();preview(s);
    where=-1;street(pl.pos);arrival(s)
   }
  }else if(effect&&now-effect.start<effect.ms){
   elapsed=(now-effect.start)/1000;
   const t=(now-effect.start)/effect.ms;
   built=effect.lot;
   if(s.props[built]?.owner===pl.id)mood='happy';
   if(auto){
    const focus=ease(t/.35)*ease((1-t)/.35);
    dist-=3.7*focus;pitch-=.12*focus;lead-=.17*focus;
    if(built!==pl.pos)glide(pl.pos,built,focus);
    else orbit=.13*focus
   }
  }else if((s.offer!=null||s.decision==='auction')&&auto){
   dist=22.4;pitch=.68;lead=.07
  }else if(opening&&auto){
   const t=1-ease((now-opening)/1540);
   dist+=17*t;pitch+=.16*t;orbit=.24*t;if(!t)opening=0
  }
  if(transition){
   const tr=transition,t=clamp((now-tr.start)/tr.ms);
   if(t===1)transition=null;
   else glide(tr.from,u,ease(t))
  }
  const close=clamp(-zoom/.15);
  const target={dist:mix(dist,9.8,close),pitch:mix(pitch,.31,close),lead:lead*(1-close),h:mix(h,1.3,close),map:Math.max(0,zoom)};
  rig.u=nearest(rig.u,u);
  for(const [key,val] of Object.entries(target)){
   rig[key]=mix(rig[key],val,1-Math.exp(-dt*(key==='map'?11:9)));
   if(Math.abs(rig[key]-val)<.001)rig[key]=val
  }
  // Use the actual eased lens lead on both ends. At street level this is
  // zero, so the first handoff frame cannot kick sideways by a whole pawn.
  if(aimAt){aimAt.from+=rig.lead;aimAt.to+=rig.lead}
  // Drag rotates the same lens at every distance, with no zoom threshold.
  rig.mapYaw=fitAxis+manual;
  OsloCity.render(displayState(s),{...rig,u:rig.u+rig.lead,aimAt,heading:(bearing??heading(rig.u))+manual+orbit,pitch:clamp(rig.pitch+tilt,.115,1.34),
   time,elapsed,focus:s.turn,positions,mood,walk:walking,reverse,myId:App.myId,route,built,arrest,cut});
  if(zoom<=.36&&cursor)clearPeek();
  if(cursor)streetPeek();
  cut=false
 }
 return {init,take,map,adjust,reset,watch,isLocal,background,
  get watching(){return watching},get isMap(){return zoom===1}}
})();
