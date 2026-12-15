'use strict';
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const LOCAL=params.get('local')==='1';
const App={net:null,isHost:false,game:null,code:null,myId:null,S:null,conn2player:new Map(),mouth:null,animating:false,shownChallenge:null,resultShown:false,solo:false};
const audio=makeSound();
const prefs=roomSession.read('oslo-audio')||{muted:false,fx:true,subs:true,vol:.75};
const BOT_NAMES=['Kjell','Trine','Ola','Svein','Bjørn','Petter','Arne','Geir'];
const glyphs={
 pencil:'<path d="M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4M4 16l4 4"/>',
 camera:'<rect x="2" y="6" width="13" height="12" rx="2"/><path d="m15 10 7-4v12l-7-4z"/>',
 full:'<path d="M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5"/>',
 audio:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
 help:'<path d="M7.8 8a4.3 4.3 0 1 1 7.3 3.2Q12 13 12 15m0 4v.3"/>',
 map:'<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15"/>',
 players:'<circle cx="9" cy="8" r="4"/><path d="M2 20v-2q0-5 7-5t7 5v2M16 4q6 3 0 7m2 3q4 1 4 6"/>',
 dice:'<rect x="2" y="2" width="20" height="20" rx="4" fill="#fff8de"/><path stroke-width="3.5" d="M7 7h.1M17 7h.1M12 12h.1M7 17h.1M17 17h.1"/>',
 x:'<path d="M5 5l14 14m0-14L5 19"/>',
 arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
 plus:'<path d="M12 4v16M4 12h16"/>'
};
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+glyphs[name]+'</svg>'}
function fx(event){if(prefs.fx)audio.play(event)}
function seat(p){return Math.max(0,PLAYER_COLORS.indexOf(p.color))}
function avatar(p){
 const c=document.createElement('canvas');c.width=130;c.height=130;c.className='face';
 c.style.setProperty('--tint',p.color);let g=c.getContext('2d');g.translate(63,254);g.scale(1.22,1.22);
 drawActor(g,seat(p),{view:'right3',time:1,color:p.color,look:p.look});return c
}
function button(text,fn,cls=''){
 const b=document.createElement('button');b.textContent=text;b.className=cls;b.onclick=fn;return b
}
function setNetStatus(text){$('netStatus').textContent=text||''}
let sayTimeout=0,talking=false;
function showSay(text,duration){
 clearTimeout(sayTimeout);$('line').textContent=text;
 $('sayBar').classList.toggle('visible',!!text&&prefs.subs);
 sayTimeout=setTimeout(()=>$('sayBar').classList.remove('visible'),Math.max(2800,(duration||text.length*62)+500))
}
function paintSpeaker(time){
 for(let id of ['dag','dagBig']){
  if(id==='dag'?!$('sayBar').classList.contains('visible'):$('panel').classList.contains('hidden')||$('soundPanel').classList.contains('hidden'))continue;
  const c=$(id),g=c.getContext('2d');
  g.setTransform(c.width/100,0,0,c.height/100,0,0);g.clearRect(0,0,100,100);
  drawDag(g,time,talking)
 }
}
function soundOptions(){
 const mouth=App.mouth;
 mouth.onTalking=on=>talking=on;
 function refresh(){
  $('btnMute').textContent=prefs.muted?'Unmute Due-Dag':'Mute Due-Dag';
  $('sound').innerHTML=icon(prefs.muted?'mute':'audio');
  $('vol').value=prefs.vol;$('subs').checked=prefs.subs;$('fx').checked=prefs.fx;
  $('voiceSel').value=mouth.engine;
  mouth.volume=prefs.vol;
  if(mouth.muted!==prefs.muted)mouth.setMuted(prefs.muted);
  roomSession.write('oslo-audio',prefs)
 }
 refresh();
 $('btnMute').onclick=()=>{prefs.muted=!prefs.muted;refresh()};
 $('vol').oninput=e=>{prefs.vol=Number(e.target.value);refresh()};
 $('subs').onchange=e=>{prefs.subs=e.target.checked;if(!prefs.subs)$('sayBar').classList.remove('visible');refresh()};
 $('fx').onchange=e=>{prefs.fx=e.target.checked;audio.enable(prefs.fx);fx('click');refresh()};
 $('testVoice').onclick=()=>{prefs.muted=false;if(!prefs.vol)prefs.vol=.75;refresh();mouth.stop();mouth.push("I'm Due-Dag. Welcome to Oslo. Even the pigeons charge rent.",2)};
 $('voiceSel').onchange=e=>{mouth.setEngine(e.target.value);refresh()};
 const unlock=()=>{if(prefs.fx)audio.enable(true);removeEventListener('pointerdown',unlock);removeEventListener('keydown',unlock)};
 addEventListener('pointerdown',unlock);addEventListener('keydown',unlock)
}
function renderLook(){
 const look=getMyLook();
 $('portrait').replaceChildren(avatar({color:PLAYER_COLORS[0],look}));
 $('lookLabel').textContent=look?'Edit character':'Create character'
}
function exportCharacterPNG(look,view='right3'){
 const player=App.S?.players.find(p=>p.id===App.myId)||{color:PLAYER_COLORS[0]};
 const raw=player.name||$('name').value.trim()||'Oslo';
 let name=raw.normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').replace(/[ .]+$/,'')||'Oslo';
 if(/^(con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(name))name='_'+name;
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=1536;
 const g=canvas.getContext('2d');
 g.translate(512,1436);g.scale(6.2,6.2);
 drawActor(g,seat(player),{look,view,color:player.color,time:1});
 canvas.toBlob(blob=>{
  if(!blob)return;
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download=name+'.png';
  document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 },'image/png')
}
function init(){
 document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
 Stage.init();App.mouth=new NarratorMouth(showSay);initSession();soundOptions();DagAI.init();Studio.init();Director.init();
 renderLook();addEventListener('lookchange',renderLook);
 $('editLook').onclick=$('roomLook').onclick=()=>{if(!App.net||App.S?.phase==='lobby')Studio.open()};
 const saved=loadSaved();
 if(saved){$('btnResume').textContent=saved.solo?'Resume solo':'Resume '+saved.code;$('btnResume').classList.remove('hidden')}
 if($('joinCode').value){$('btnJoin').classList.add('primary');$('btnCreate').classList.remove('primary')}
 $('btnCreate').onclick=()=>createRoom(null);
 $('btnJoin').onclick=()=>joinRoom();
 $('btnResume').onclick=()=>createRoom(loadSaved());
 $('btnSolo').onclick=async()=>{if(await createRoom(null,true)){addBot();App.game.start({minutes:0})}};
 $('joinCode').onkeydown=e=>{if(e.key==='Enter')joinRoom()};
 $('name').onkeydown=e=>{if(e.key==='Enter')$('joinCode').value?joinRoom():createRoom(null)};
 $('btnCopy').onclick=$('copyGame').onclick=e=>copyInvite(e.currentTarget);
 $('btnBot').onclick=addBot;
 $('btnStart').onclick=()=>{if(App.isHost)App.game.start({minutes:Number($('minutes').value)})};
 $('btnLeave').onclick=leaveRoom;
 $('roster').onclick=$('heads').onclick=$('clock').onclick=()=>panel('Match','roomPanel');
 $('sound').onclick=()=>{panel('Sound','soundPanel');DagAI.status()};
 $('help').onclick=help;
 $('closePanel').onclick=closePanel;
 $('panel').onclick=e=>{if(e.target===$('panel'))closePanel()};
 $('skip').onclick=()=>{if(App.isHost){send({type:'forceEnd'});closePanel()}};
 $('exitGame').onclick=()=>{
  panel('Leave this match?');
  $('details').textContent=App.isHost?'The match pauses until you resume it from this browser.':'Rejoin from this browser with the same name and room code.';
  $('details').appendChild(button('Leave game',leaveRoom,'primary wide'))
 };
 $('full').hidden=!document.fullscreenEnabled;
 $('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').hidden=true}};
 addEventListener('keydown',hotkeys);setInterval(clock,150)
}
function addBot(){
 if(!App.isHost||!App.game||App.game.s.phase!=='lobby')return;
 const n=App.game.s.players.length;
 App.game.addPlayer({id:'bot'+roomSession.random(5),name:BOT_NAMES[n%8],bot:true})
}
async function copyInvite(el){
 if(!inviteLink())return;
 try{await navigator.clipboard.writeText(inviteLink());const old=el.textContent;el.textContent='Copied!';el.disabled=true;setTimeout(()=>{el.disabled=false;el.textContent=old},1550)}
 catch{const t=document.createElement('input');t.readOnly=true;t.value=inviteLink();t.style.width='100%';el.parentElement.after(t);t.select()}
}
function renderLobby(s){
 document.body.className='waiting';$('entry').classList.add('hidden');$('room').classList.remove('hidden');
 $('roomCode').textContent=App.code;
 $('linkNote').textContent=LOCAL?'Local test room · tabs in this browser only.':'Share the code or invite link. 2–8 players.';
 $('plist').replaceChildren();
 s.players.forEach(p=>{
  const el=document.createElement('div');el.className='seat';el.appendChild(avatar(p));
  const b=document.createElement('b');b.className='who';b.textContent=p.name;el.appendChild(b);
  const tag=document.createElement('small');tag.textContent=p.id===App.myId?'YOU':p.bot?'BOT':p===s.players[0]?'HOST':'ONLINE';el.appendChild(tag);
  if(App.isHost&&p.id!==App.myId)el.appendChild(button('Kick',()=>kickPlayer(p.id),'small'));
  $('plist').appendChild(el)
 });
 $('hostCtl').classList.toggle('hidden',!App.isHost);
 $('waitHost').classList.toggle('hidden',App.isHost);
 $('btnStart').disabled=s.players.length<2;$('btnBot').disabled=s.players.length>=8;
 $('btnStart').textContent=s.players.length<2?'Waiting for players':'Start game';
}
function applyState(s,ageMs=0){
 const prev=App.S;App.S=s;
 App.skew=Number.isFinite(s.hostNow)?s.hostNow-Date.now():0;
 if(s.phase==='lobby')return renderLobby(s);
 if(!prev||prev.phase==='lobby'){
  if(Studio.isOpen)Studio.close();
  document.body.className='playing';$('lobby').classList.add('hidden');$('game').classList.remove('hidden');closePanel()
 }
 Director.take(s,prev,ageMs);
 renderPlayers(s);renderCenter(s);clock();
 if(!App.animating)handleChallenge(s);
 if(s.phase==='over')renderOver(s)
}
function arrival(s){if(s!==App.S)return;renderCenter(s);clock();handleChallenge(s)}
function clock(){
 const s=App.S;if(s?.phase!=='playing')return;
 const now=Date.now()+App.skew;
 const seconds=Math.max(0,Math.ceil((s.deadline-Math.max(now,s.readyAt))/1000));
 const countdown=$('seconds');
 const tick=App.animating||!s.deadline?'':seconds+'s';
 if(tick!==countdown.textContent)countdown.textContent=tick;
 countdown.classList.toggle('urgent',seconds<=5&&s.decision!=='auto'&&!App.animating);
 const total=s.deadline-s.readyAt;
 $('turnLine').style.setProperty('--left',App.animating||!total?'0%':Math.min(100,Math.max(0,(s.deadline-now)/total*100))+'%');
 const left=Math.max(0,Math.ceil((s.endsAt-now)/1000));
 const timer=s.endsAt?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'∞';
 if($('timer').textContent!==timer)$('timer').textContent=timer;
 $('codeSmall').textContent=App.solo?'SOLO':'ROOM '+App.code
}
const BUILDINGS=['Lot','Tent','House','Apartments','Hotel'];
function rent(s,i){
 const d=s.props[i],level=d?.level||0;
 return SQUARES[i].baseRent*BALANCE.rentMult[level]*(d&&!level&&sameGroup(s,i,d.owner)?2:1)
}
function streetMeta(i){
 const s=App.S,q=SQUARES[i],slot=$('streetMeta');if(!s)return;
 const d=s.props[i],owner=s.players.find(p=>p.id===d?.owner);
 slot.style.setProperty('--tint',owner?.color||'#191829');
 slot.classList.toggle('owned',!!owner);
 if(q.type==='street'){
  const title=owner?owner.name+(d.level?' · '+BUILDINGS[d.level]:''):'For sale '+kr(q.price);
  slot.textContent=title+'  ·  Rent '+kr(rent(s,i))
 }else slot.textContent=q.type==='start'?'Collect when passing':q.type==='tip'?'Draw a tip':q.type==='booze'?'Draw a card':q.type==='park'?'Take a breather':q.type==='jail'&&s.players[s.turn].jail?'Roll doubles to escape':q.sub||''
}
function worth(s,p){return Object.entries(s.props).filter(([,v])=>v.owner===p.id).reduce((n,[i,v])=>n+SQUARES[i].price+upgradeCost(i)*v.level,p.money)}
function upgradeCost(i){return Math.round(SQUARES[i].price*BALANCE.upgradeCostFactor/10)*10}
function sameGroup(s,i,id){return SQUARES.filter(q=>q.group===SQUARES[i].group).every(q=>s.props[q.idx]?.owner===id)}
function renderPlayers(s){
 $('heads').replaceChildren();$('players').replaceChildren();
 const cur=s.players[s.turn],me=s.players.find(p=>p.id===App.myId),other=me!==cur?me:s.players.find(p=>p!==cur&&!p.bankrupt);
 for(const p of [cur,other].filter(Boolean)){
  const box=document.createElement('span');box.className='head'+(p===cur?' active':'');
  box.style.setProperty('--seat',p.color);box.appendChild(avatar(p));
  const txt=document.createElement('span');txt.innerHTML='<small>'+esc(p.name)+(p.id===App.myId?' · YOU':p.bot?' · BOT':'')+'</small><b>'+kr(p.money)+'</b>';
  box.appendChild(txt);$('heads').appendChild(box)
 }
 $('mapKey').innerHTML=s.players.filter(p=>!p.bankrupt).map(p=>{
  const count=Object.values(s.props).filter(d=>d.owner===p.id).length;
  return '<div class="mapSeat'+(p===cur?' playingNow':'')+'" style="--seat:'+p.color+'"><i></i><span>'+esc(p.name)+(p.id===App.myId?' · You':'')+'</span><strong>'+count+(count===1?' lot':' lots')+'</strong></div>'
 }).join('');
 $('roomSummary').textContent=App.solo?'Solo':'Room '+App.code;
 $('copyGame').hidden=App.solo;
 $('skip').classList.toggle('hidden',!App.isHost||cur===me||cur.bot||s.decision==='auto'||App.animating);
 $('players').innerHTML=s.players.map((p,i)=>{
  let deeds=Object.entries(s.props).filter(([,v])=>v.owner===p.id).map(([k,v])=>esc(SQUARES[k].name)+' · '+BUILDINGS[v.level]+' · '+kr(rent(s,k)));
  let flags=[p.bot?'Bot':p.id===App.myId?'You':p.connected?'Online':'Offline',p.jail?'Drunk tank':'',p.jailCards?'Cop cousin':'','Worth '+kr(worth(s,p))].filter(Boolean);
  return '<div class="pl '+(p===cur?'turn ':'')+(p.bankrupt?'dead':'')+'" style="border-color:'+p.color+'"><div class="top"><b>'+esc(p.name)+'</b><b>'+kr(p.money)+'</b></div><div class="sub">'+flags.join(' · ')+'</div><div class="sub">'+deeds.join(' / ')+'</div></div>'
 }).join('');
 $('log').innerHTML=s.log.slice(-25).reverse().map(l=>'<div>'+esc(l)+'</div>').join('')
}

function renderCenter(s){
 const cur=s.players[s.turn],mine=cur.id===App.myId,who=mine?'You':cur.name;
 const act=$('actions'),ups=$('upgrades'),turn=$('turnInfo'),line=$('turnLine');
 act.replaceChildren();ups.replaceChildren();turn.textContent='';
 line.style.setProperty('--seat',cur.color);
 line.classList.toggle('mine',mine);
 const btn=(label,type,cls='primary')=>{
  const b=button(label,()=>send({type}),cls);act.appendChild(b);return b
 };
 $('cardBox').classList.toggle('hidden',!s.card||App.animating);
 if(s.card)$('cardBox').textContent=s.card.text;
 if(s.phase!=='playing')return;
 const q=SQUARES[cur.pos];
 if(App.animating){
  turn.textContent=who+' rolled '+s.dice.join(' + ')+'   →   '+q.name;return
 }
 const opening=mine?'Your turn':cur.name+'’s turn';
 const decision=s.decision;
 if(!cur.connected&&!cur.bot)turn.textContent=cur.name+' is reconnecting';
 else if(decision==='challenge')turn.textContent=cur.name+' is dodging '+kr(s.challenge.rent)+' rent';
 else if(decision==='auto'){
  const delta=s.landing?.amount||0;
  const msg=cur.bankrupt?'Bankrupt':s.challenge?.result?(s.challenge.paid?'Paid '+kr(s.challenge.paid):'Escaped rent'):cur.jail?'Locked up':delta?(delta>0?'+':'')+kr(delta):q.name;
  turn.textContent=who+' · '+msg+'  ·  '+(!s.noExtra&&!cur.jail&&!cur.bankrupt?'Doubles! Roll again':'Next turn')
 }else if(decision==='buy'){
  const full=SQUARES.filter(x=>x.group===q.group&&x.idx!==cur.pos).every(x=>s.props[x.idx]?.owner===cur.id);
  turn.textContent=(mine?q.name:cur.name+' can buy '+q.name)+' · '+(full?'Full set! ':'')+'Rent '+kr(q.baseRent*(full?2:1))
 }else if(decision==='build')turn.textContent=mine?'Build now or finish your turn':cur.name+' can build';
 else turn.textContent=opening+(cur.jail?' · Drunk tank':s.doubles?' · Doubles!':mine?' · Space to roll':' · '+q.name);
 if(!mine)return;
 if(decision==='roll'){
  if(cur.jail){
   btn('Try for doubles','roll');
   if(cur.money>=BALANCE.jailFine)btn('Pay bail '+kr(BALANCE.jailFine),'payJail','');
   if(cur.jailCards)btn('Call cop cousin','jailCard','')
  }else btn('Roll dice','roll').insertAdjacentHTML('afterbegin',icon('dice'));
 }else if(decision==='buy'){
  btn('Buy '+kr(q.price),'buy');
  btn('Pass','skip','')
 }else if(decision==='build')btn('Done','end','');
 if(!['roll','build'].includes(decision))return;
 const lots=Object.entries(s.props).filter(([i,v])=>v.owner===cur.id&&v.level<BALANCE.maxLevel&&sameGroup(s,i,cur.id)&&cur.money>=upgradeCost(i));
 if(!lots.length)return;
 const list=document.createElement('select');list.setAttribute('aria-label','Choose a building');
 lots.sort(([i],[j])=>Number(Number(j)===cur.pos)-Number(Number(i)===cur.pos));
 const remembered=App.buildChoice;

 for(const [i,v] of lots){
  const o=document.createElement('option');o.value=i;
  o.textContent=BUILDINGS[v.level+1]+' · '+SQUARES[i].name+' · '+kr(upgradeCost(i));
  list.appendChild(o);if(remembered?.seq===s.rollSeq&&remembered.idx===i)o.selected=true
 }
 const build=button('Build',()=>send({type:'upgrade',idx:Number(list.value)}),'turq small');
 const change=()=>{
  const i=list.value,v=s.props[i];
  const label='Rent '+kr(rent(s,i))+' → '+kr(SQUARES[i].baseRent*BALANCE.rentMult[v.level+1]);
  list.title=build.title=label;
  App.buildChoice={seq:s.rollSeq,idx:i}
 };
 list.onchange=change;change();
 ups.append(list,build)
}
function handleChallenge(s){
 const c=s.challenge;
 if(!c){if(App.shownChallenge&&!App.resultShown)Stage.close();App.shownChallenge=null;return}
 if(s.phase!=='playing'||App.animating)return;
 const victim=s.players.find(p=>p.id===c.victim),owner=s.players.find(p=>p.id===c.owner);
 const ctx={victimName:victim.name,ownerName:owner.name,seat:seat(victim),color:victim.color,look:victim.look,isVictim:c.victim===App.myId,
  onResult:success=>send({type:'mgResult',id:c.id,success})};
 if(App.shownChallenge!==c.id){
  App.shownChallenge=c.id;App.resultShown=!!c.result;
  if(!c.result){closePanel();Stage.runChallenge(c,ctx)}
 }else if(c.result&&!App.resultShown){App.resultShown=true;Stage.showResult(c,ctx)}
}
function panel(title,id){
 $('panelTitle').textContent=title;$('details').replaceChildren();
 for(const k of ['soundPanel','roomPanel'])$(k).classList.toggle('hidden',id!==k);
 $('panel').classList.remove('hidden');$('panel').firstElementChild.scrollTop=0;$('closePanel').focus()
}
function closePanel(){$('panel').classList.add('hidden')}
function help(){
 panel('How to play');
 $('details').innerHTML='<p>Host a room and share its code or invite link. Start with 2–8 players, including bots. The host should keep this tab open.</p>'+
 '<p>Roll through Oslo and buy streets. Own both streets in a group to double base rent and unlock upgrades. Land on a rival’s street and beat the challenge to dodge rent.</p>'+
 '<p>Highest net worth wins when time runs out. Without a timer, be the last player standing.</p>'+
 '<p><b>Space</b> rolls. You have 25 seconds before the automatic roll, 20 to buy before passing and 15 to build. Turns advance automatically. Upgrade a full set from a tent to a house, apartments and finally a hotel.</p>'+
 '<p>Scroll or use <b>− / +</b> to zoom. Drag to turn the camera. Click a space for details. <b>M</b> toggles the map and <b>C</b> follows the action. Your controls work at every zoom.</p>'+
 '<p><b>S</b> changes Due-Dag’s voice and captions. <b>P</b> shows players, invites and the match log. <b>F</b> toggles full screen.</p>'+
 '<p>Disconnected? The host can resume a saved game for six hours. Rejoin with the same name, browser and room code.</p>'
}
function inspectSquare(i){
 const q=SQUARES[i],s=App.S;if(!q||!s)return;
 panel(q.name);
 if(q.type!=='street'){$('details').textContent=q.sub||({tip:'Draw an anonymous tip.',booze:'Draw a liquor store card.'})[q.type]||q.name;return}
 const deed=s.props[i],level=deed?.level||0,owner=s.players.find(p=>p.id===deed?.owner);
 const next=level<BALANCE.maxLevel?BUILDINGS[level+1]+' for '+kr(upgradeCost(i))+' · Rent '+kr(q.baseRent*BALANCE.rentMult[level+1]):'Fully developed';
 $('details').innerHTML='<p>'+esc(GROUPS.find(g=>g.id===q.group).name)+' · '+SQUARES.filter(x=>x.group===q.group).map(x=>esc(x.name)).join(' / ')+'</p>'+
 '<h3>'+(owner?'Owned by '+esc(owner.name):'For sale')+'</h3><p>Price '+kr(q.price)+' · Current rent '+kr(rent(s,i))+'</p>'+
 '<p>'+BUILDINGS[level]+' · '+next+'</p>'
}
function hotkeys(e){
 if(Studio.isOpen||e.ctrlKey||e.altKey||e.metaKey||e.repeat||!$('stage').classList.contains('hidden'))return;
 if(e.key==='Escape'){if(!$('panel').classList.contains('hidden'))closePanel();else if(Director.isMap)Director.map();return}
 if(!$('panel').classList.contains('hidden')||(e.target.id!=='zoom'&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)))return;
 const k=e.key.toLowerCase();
 if(k==='s')$('sound').click();
 if(k==='f')$('full').click();
 if(k==='?')help();
 const s=App.S;if(s?.phase!=='playing')return;
 if(k==='m')Director.map();
 if(k==='c')Director.reset();
 if(k==='+'||k==='=')Director.adjust(-.1);
 if(k==='-')Director.adjust(.1);
 if(k==='p')$('roster').click();
 if(e.code!=='Space')return;
 e.preventDefault();
 const p=s.players[s.turn];if(App.animating||p.id!==App.myId)return;
 if(s.decision==='roll')send({type:'roll'})
}
function renderOver(s){
 Stage.close();closePanel();$('over').classList.remove('hidden');
 const sheet=document.createElement('article');sheet.className='sheet';
 sheet.innerHTML='<h2>'+esc(s.ranking[0].name)+' wins!</h2>'+s.ranking.map((r,i)=>'<p class="row spread"><b>'+(i+1)+'. '+esc(r.name)+'</b><span>'+kr(r.worth)+'</span></p>').join('');
 sheet.appendChild(button('Back to lobby',leaveRoom,'wide primary'));$('over').replaceChildren($('sayBar'),sheet)
}
init();
