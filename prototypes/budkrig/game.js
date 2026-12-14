'use strict';
const el=id=>document.getElementById(id),svg=s=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+s+'</svg>';
const icons={
 map:svg('<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15"/>'),
 sound:svg('<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>'),
 off:svg('<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>'),
 help:svg('<path d="M7.8 8a4.3 4.3 0 1 1 7.3 3.2Q12 13 12 15m0 4v.3"/>'),
 full:svg('<path d="M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5"/>'),
 movie:svg('<rect x="2" y="6" width="13" height="12" rx="2"/><path d="m15 10 7-4v12l-7-4z"/>'),
 house:svg('<path d="M2 10 12 2l10 8v11h-7v-7H9v7H2z"/>'),
 pin:svg('<path d="M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>'),
 die:svg('<rect x="2" y="2" width="20" height="20" rx="4"/><path d="M7 7h.1M17 7h.1M12 12h.1M7 17h.1M17 17h.1" stroke-width="3.4"/>')
};
for(let id of ['map','sound','help','full'])el(id).innerHTML=icons[id];
el('roll').innerHTML=icons.die+'ROLL DICE <kbd>SPACE</kbd>';
for(let j=0;j<2;j++){
 let g=el('p'+j).querySelector('canvas').getContext('2d');g.translate(72,284);g.scale(1.36,1.36);drawActor(g,j,{view:j?'left3':'right3',time:1})
}
const cash=n=>n.toLocaleString('nb-NO')+'k kr',who=['Nima','Mads'],rounds=10;
let st,rig,mode=0,lastMode=0,manual=0,tilt=0,drag=null,audio=makeSound(),soundOn=false,paused=false,priorStamp='',lastT=0;
function init(){
 st={players:[{u:0,cash:1750},{u:0,cash:1750}],owners:Array(15).fill(-1),level:Array(15).fill(0),turn:0,round:1,pos:0,phase:'ready',elapsed:0,mood:'idle',walk:false,toast:'',action:'',effect:0};
 rig={u:0,off:.27,pitch:.41,dist:10.2,h:1.25,r:23};
 manual=tilt=0;paused=false;mode=lastMode=0;camAmount=0;el('overlay').hidden=true;
 cameraButtons();sync()
}
function play(name){if(soundOn)audio.play(name)}
function toggleAudio(){soundOn=!!audio.enable(!soundOn);el('sound').innerHTML=icons[soundOn?'sound':'off'];play('click')}
el('sound').innerHTML=icons.off;
const active=()=>st.players[st.turn],space=()=>wrap(Math.round(st.pos));
const rent=i=>Math.round(price[i]*(st.level[i]===2?.82:.44));
const cost=i=>Math.round(price[i]*(st.level[i]===1?.53:1));
function total(j){return st.players[j].cash+st.owners.reduce((n,o,i)=>n+(o===j?Math.round(price[i]*(st.level[i]===2?1.53:1)):0),0)}
function sync(){
 for(let j=0;j<2;j++){
  let pnl=el('p'+j);pnl.classList.toggle('playing',st.turn===j);
  pnl.querySelector('span').innerHTML=icons.house+st.owners.filter(x=>x===j).length;
  pnl.querySelector('b').textContent=cash(st.players[j].cash)
 }
 el('number').textContent=st.round+' / '+rounds;
 el('roll').hidden=st.phase!=='ready';
 el('prompt').hidden=st.phase!=='choice';
 el('event').hidden=!st.toast;
 if(st.toast)el('event').innerHTML=st.toast;
 let i=space();
 if(st.phase==='choice'){
  el('detail').textContent=names[i]+'  ·  '+(st.level[i]?'New rent ':'Rent ')+cash(st.level[i]?Math.round(price[i]*.82):rent(i));
  el('buy').textContent=(st.level[i]?'Upgrade ':'Buy ')+cash(cost(i))
 }
 updatePlace(true)
}
function updatePlace(force=false){
 let i=space(),key=i+'-'+st.phase;
 if(!force&&key===priorStamp)return; priorStamp=key;
 el('streetNum').innerHTML=icons.pin+' OSLO &nbsp; '+String(i+1).padStart(2,'0')+' / 15';
 el('street').textContent=names[i];el('street').style.boxShadow='inset 0 -5px '+group[i];
}
function phase(name,mood='idle',toast=''){
 st.phase=name;st.elapsed=0;st.walk=name==='move';st.mood=mood;st.toast=toast;sync();
}
function roll(){
 if(paused||!['ready','bot'].includes(st.phase))return;
 st.from=active().u;st.dice=1+Math.floor(Math.random()*6);st.to=st.from+st.dice;
 st.duration=.53+st.dice*.96;st.lastStep=0;st.lastLand=st.from;st.bonus=false;
 manual=tilt=0;
 phase('roll','roll');play('roll')
}
function resolve(){
 let i=space(),mine=st.owners[i]===st.turn;
 if(st.owners[i]>=0&&!mine){
  let n=rent(i);active().cash-=n;st.players[1-st.turn].cash+=n;
  play('rent');effect(-n);
  phase('pay','sad',who[st.turn]+' paid '+who[1-st.turn]+' <em>'+cash(n)+'</em>');return
 }
 if(st.level[i]===2||active().cash<cost(i)){
  phase('pass','idle',st.level[i]===2?'Already upgraded':'Too expensive this turn');return
 }
 if(st.turn===0)phase('choice');
 else phase('think','idle','Mads is eyeing <em>'+names[i]+'</em>')
}
function effect(value){st.effect=tm;st.money=value}
function purchase(yes){
 if(paused||!['choice','think'].includes(st.phase))return;
 const i=space(),n=cost(i);
 if(!yes||active().cash<n){phase('pass','idle',who[st.turn]+' passed');return}
 active().cash-=n;st.owners[i]=st.turn;st.level[i]++;
 play('buy');effect(-n);
 phase('purchase','happy',who[st.turn]+(st.level[i]===1?' bought ':' upgraded ')+'<em>'+names[i]+'</em>')
}
function nextTurn(){
 if(active().cash<0||(st.turn===1&&st.round===rounds)){finish();return}
 st.turn=1-st.turn;if(st.turn===0)st.round++;
 st.pos=active().u;manual=tilt=0;phase('transfer','idle',st.turn?'Mads’ turn':'Your turn')
}
function update(dt){
 st.elapsed+=dt;let t=st.elapsed;
 switch(st.phase){
 case 'transfer':if(t>1.25)phase(st.turn?'bot':'ready');break;
 case 'bot':if(t>.38)roll();break;
 case 'roll':if(t>1.28)phase('move','walk');break;
 case 'move':{
  let p=clamp(t/st.duration),k=.12;
  let f=(p<k?p*p/(2*k):p>1-k?1-k-(1-p)*(1-p)/(2*k):p-k*.5)/(1-k);
  st.pos=active().u=mix(st.from,st.to,f);
  let foot=Math.floor((st.pos-st.from)*5.76);
  if(foot!==st.lastStep){play('step');st.lastStep=foot}
  if(Math.floor(st.pos/15)>Math.floor(st.from/15)&&!st.bonus){
   active().cash+=300;st.bonus=true;play('lap');effect(300);st.toast='Across Brugata  <em>+300k kr</em>';sync()
  }
  if(t>=st.duration){active().u=st.pos=st.to;play('land');phase('land')}
  break}
 case 'land':if(t>.55)resolve();break;
 case 'think':if(t>.93)purchase(active().cash>=cost(space())+(st.round<8?115:0));break;
 case 'pay':case 'purchase':case 'pass':if(t>(st.phase==='pass'?.85:1.98))nextTurn();break;
 }
 updatePlace()
}
function cameraButtons(){
 el('cam').innerHTML=icons.movie+'<span>'+['Director','Street','City view'][mode]+'</span>';
 el('map').setAttribute('aria-pressed',String(mode===2));
 el('cam').setAttribute('aria-label','Camera: '+['Director','Street','City view'][mode]+'. Switch view')
}
function cameraMode(n){
 if(n!==2)lastMode=n;mode=n;manual=tilt=0;cameraButtons();play('click')
}
function toggleMap(){cameraMode(mode===2?lastMode:2)}
function direct(dt){
 let t=st.elapsed,s=st.phase,u=st.pos,off=.265,pitch=.348,dist=10.54,h=1.36,r=R;
 let damp=5.8;
 let follow=st.turn?1.04:-1.04;
 if(s!=='ready'&&s!=='transfer'&&s!=='bot')u+=follow*.092;
 if(mode!==1){
  if(s==='roll'){
   off=.18-.48*ease(clamp(t/1.18));dist=7.1;pitch=.19;h=1.52;
  }else if(s==='move'){
   let p=t/st.duration;
   // Pan from a three-quarter pursuit to a side dolly, then crane over the landing space.
   let catchup=ease(clamp((p-.16)/.38)),crane=ease(clamp((p-.56)/.39));
   off=mix(1.26,-.66,catchup)+.38*crane;
   pitch=.18+.65*crane;dist=8.4+5.2*crane;h=1.4-.82*crane;u+=.146*(1-crane);
   damp=8
  }else if(s==='land'||s==='choice'||s==='think'){
   off=-.28+Math.min(t,3)*.04;pitch=.33;dist=8.7;h=1.29;
  }else if(s==='purchase'||s==='pay'){
   let k=ease(clamp(t/1.54));
   off=(s==='purchase'?1:-1)*mix(-.31,.46,k);pitch=s==='pay'?.08:.18;
   dist=6.6+k*.8;h=1.54;damp=6.6
  }else if(s==='transfer'){
   let a=sin(Math.PI*clamp(t/1.25));
   dist+=a*12;pitch+=.65*a;damp=6.3
  }else off+=.052*sin(tm*.43);
 }else{
  off=.48;pitch=.27;dist=9.4;h=1.38;
 }
 let k=1-Math.exp(-dt*damp);
 let delta=wrap(u-rig.u+7.5)-7.5;
 if(s==='transfer'&&t<dt*1.1){st.origin=rig.u;st.dest=rig.u+delta}
 if(s==='transfer'&&st.origin!=null)rig.u=mix(st.origin,st.dest,ease(clamp(t/1.16)));
 else rig.u+=delta*k;
 for(let [key,v] of Object.entries({off,pitch,dist,h,r}))rig[key]=mix(rig[key],v,k);
 camAmount=mix(camAmount,mode===2?1:0,1-Math.exp(-dt*5.4));
 if(camAmount<.001)camAmount=0;if(camAmount>.999)camAmount=1;
 const aspect=W/H,portrait=clamp((1.15-aspect)*1.6);
 let mapDist=Math.max(91,84*H/W)*Math.min(1,W/(H*1.035));
 let m=camAmount;
 let camYaw=rig.u*sector+rig.off+manual;
 let mapYaw=manual+Math.round((camYaw-manual)/TAU)*TAU;
 aim(rig.u,mix(rig.r,0,m),mix(rig.h+.13*portrait,0,m),mix(camYaw,mapYaw,m),
   mix(clamp(rig.pitch+tilt,.05,1.18),1.26,m),mix(rig.dist*(1-.26*portrait),mapDist,m));
}
function overlayArt(){
 const shot=closeup();
 const t=st.elapsed,j=st.turn,walk=st.phase==='move',v=tm-st.effect;
 if(!shot&&camAmount<.53){
  for(let i=0;i<15;i++){
   if(st.owners[i]===-1)continue;
   let [x,y,d]=screen(at(i+.29,25.2,2.48));if(d<1.2||d>24||x<-40||x>W+40)continue;
   let q=clamp(cam.f/d/67,.5,1.18);
   ctx.save();ctx.translate(x,y);ctx.scale(q,q);
   let own=st.owners[i],upgrade=st.level[i]===2;
   shape([[0,10],[0,32]],null,ink,4);
   roundBox(-48,-17,96,33,7,team[own]);label(who[own]+(upgrade?' ★':''),0,0,20,ink);
   ctx.restore()
  }
 }
 if(st.phase==='roll'){
  let q=clamp(Math.min(H,W)/620,.6,1.25);
  ctx.save();ctx.translate(W*.5+(j?1:-1)*Math.min(W*.29,H*.36),H*.437-Math.abs(sin(Math.PI*t*1.9))*34*clamp(1.6-t*2));
  ctx.scale(q,q);ctx.rotate(t<.75?ease(t/.75)*Math.PI*4-.17:-.17);
  let n=t<.73?Math.floor(t*21)%6+1:st.dice;
  roundBox(-43,-36,86,86,15,'#cf9758',ink,4);roundBox(-43,-44,86,86,15,paper,ink,4);
  for(let p of [[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n-1])ellipse((p%3-1)*24,(Math.floor(p/3)-1)*24-1,7.5,7.5,ink);
  ctx.restore()
 }
 if(walk){
  let max=Math.min(230,W*.48),a=max/st.dice,b=st.pos-st.from;
  ctx.save();ctx.translate((W-max)*.5,H*.9);
  roundBox(-8,-14,max+16,28,14,ink);
  for(let k=0;k<st.dice;k++)ellipse((k+.5)*a,0,Math.min(a*.3,8.5),Math.min(a*.3,8.5),k<=b-.5?yellow:'#736f81');
  ctx.restore()
 }
 if(st.money&&v<1.5&&!(shot&&st.phase==='pay')){
  let p=screen(at(active().u,R,2.85,j?1:-1));
  let x=clamp(p[0]+(W>600?Math.min(H*.3,W*.22):97),65,W-65),y=clamp(p[1],H*.34,H*.56);
  if(shot&&W<600){x=W/2;y=H*.34}
  ctx.save();ctx.globalAlpha=clamp((1.5-v)*2.6);
  for(let k=0;k<10;k++){
   let a=k*TAU/10,rx=cos(a)*v*94,ry=sin(a)*v*80+80*v*v-113*v;
   ellipse(x+rx,y+ry,Math.abs(cos(k+v*9))*8+2,11,yellow,ink,2)
  }
  label((st.money>0?'+':'−')+cash(Math.abs(st.money)),x,y-v*42,clamp(W/36,22,36),st.money>0?'#85ee97':'#ffbc90',ink,6);ctx.restore()
 }
}
function loop(stamp){
 let dt=clamp((stamp-lastT)*.001,0,.065);lastT=stamp;
 if(!paused){tm+=dt;update(dt);direct(dt)}
 renderCity(st);overlayArt()
 requestAnimationFrame(loop)
}
function modal(title,html,end=false){
 paused=true;el('overlay').hidden=false;el('title').textContent=title;el('copy').innerHTML=html;
 el('resume').textContent=end?'Play again':'Resume';el('reset').hidden=end;
 el('resume').focus({preventScroll:true})
}
function help(){
 modal('BUDKRIG · OSLO','<p><b>Beat Mads in ten rounds.</b> Roll a die and walk the Oslo waterfront. Buy a street to collect rent when Mads lands there. Visit your own street again to upgrade it once.</p><p>Cross Brugata to earn <b>300k kr</b>. If someone runs out of cash paying rent, they lose. Otherwise, whoever has the most cash and property value after ten rounds wins.</p><hr><p><b>Space</b> rolls. <b>C</b> changes camera. <b>M</b> shows the city. Drag to swivel or tilt. Tap any street label in City view to inspect it.</p><p><b>F</b> toggles full screen. <b>S</b> toggles sound.</p>')
}
function finish(){
 st.phase='end';let a=total(0),b=total(1);
 let winner=st.players[0].cash<0?1:st.players[1].cash<0?0:a===b?-1:a>b?0:1;
 play('win');modal(winner===0?'OSLO IS YOURS!':winner===1?'MADS WINS':'A TIE IN OSLO',
 '<p>'+(st.players.some(p=>p.cash<0)?'A rent bill broke the bank.':'Ten rounds down. Final net worth including property and upgrades.')+'</p><p><b>Nima</b> &nbsp; '+cash(a)+'</p><p><b>Mads</b> &nbsp; '+cash(b)+'</p>',true)
}
function resume(){if(st.phase==='end')init();else{paused=false;el('overlay').hidden=true}}
el('resume').onclick=resume;
el('reset').onclick=()=>{el('title').textContent='Restart this match?';el('copy').innerHTML='<p>This clears both players’ balances and properties.</p>';el('resume').textContent='Keep playing';el('reset').textContent='Restart';el('reset').onclick=()=>{el('reset').textContent='New game';el('reset').onclick=restart;init()}};
const restart=el('reset').onclick;
el('resume').addEventListener('click',()=>{el('reset').textContent='New game';el('reset').onclick=restart});
el('roll').onclick=roll;el('pass').onclick=()=>purchase(false);el('buy').onclick=()=>purchase(true);
el('map').onclick=toggleMap;el('cam').onclick=()=>cameraMode((mode+1)%3);
el('sound').onclick=toggleAudio;el('help').onclick=help;
el('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{el('full').hidden=true}};
if(!document.fullscreenEnabled)el('full').hidden=true;
world.addEventListener('pointerdown',e=>{
 if(paused)return;world.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,start:manual,tilt:tilt}
});
world.addEventListener('pointermove',e=>{
 if(!drag||paused)return;let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 manual=clamp(drag.start-dx*3/W,mode===2?-6.28:-1.12,mode===2?6.28:1.12);
 tilt=clamp(drag.tilt+dy*1.25/H,-.26,.64)
});
world.addEventListener('pointerup',e=>{
 if(!drag)return;
 if(mode===2&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7){
  let p=mapHits.find(p=>Math.abs(p.x-e.clientX)<(p.w/2+3)&&Math.abs(p.y-e.clientY)<p.h/2+3);
  if(p){
   let i=p.i;
   modal(names[i],'<p>'+(st.owners[i]<0?'Available for <b>'+cash(price[i])+'</b>':'Owned by <b>'+who[st.owners[i]]+'</b>'+(st.level[i]===2?' · Upgraded':''))+'</p><p>Rent <b>'+cash(rent(i))+'</b></p>')
  }
 }
 drag=null
});
world.addEventListener('pointercancel',()=>drag=null);
addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.metaKey||e.ctrlKey)return;
 if(e.key==='Escape'){if(paused)el('resume').click();else if(mode===2)toggleMap();else help();return}
 if(paused)return;
 let key=e.key.toLowerCase();
 if(key===' '){e.preventDefault();if(st.phase==='ready')roll()}
 if(key==='m')toggleMap();if(key==='s')toggleAudio();if(key==='f')el('full').click();
 if(key==='c')el('cam').click();if(key==='?')help();
});
init();direct(0);renderCity(st);requestAnimationFrame(loop);
