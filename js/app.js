'use strict';
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const LOCAL=params.get('local')==='1';
const App={net:null,isHost:false,game:null,code:null,myId:null,S:null,conn2player:new Map(),mouth:null,animating:false,shownChallenge:null,resultShown:false,solo:false};
const audio=makeSound();
const prefs=roomSession.read('oslo-audio')||{muted:false,fx:true,subs:true,vol:.75};
// A saved opt-in is required before fetching the optional on-device model.
prefs.names=prefs.names===true;
// Preserve an explicit choice from the old off-turn checkbox.
if(!['all','mine','highlights'].includes(prefs.narration))
 prefs.narration=prefs.otherVoice===false?'mine':prefs.otherVoice===true?'all':'highlights';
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
function fx(event,parameter){if(prefs.fx)audio.play(event,parameter)}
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
let sayTimeout=0,talking=false,dagLook=0,previewTier=null;
function previewDag(tier){
 previewTier=tier;
 App.mouth.preview(DAG_SAMPLES[tier])
}
function showSay(text,duration,tier){
 if([0,1,2].includes(tier))dagLook=tier;
 clearTimeout(sayTimeout);$('line').textContent=text;
 $('sayBar').classList.toggle('visible',!!text&&prefs.subs);
 sayTimeout=setTimeout(()=>$('sayBar').classList.remove('visible'),Math.max(2800,(duration||text.length*62)+500))
}
function hearTable(text,prio,cue){
 const offTurn=App.S?.phase==='playing'&&!Director.isLocal(App.S);
 const quiet=offTurn&&prio!==4&&prefs.narration!=='all'&&
  (prefs.narration==='mine'||!cue?.highlight);
 App.mouth.push(text,prio,quiet?{...cue,speech:''}:cue)
}
function paintSpeaker(time){
 for(let id of ['dag','dagBig']){
  if(id==='dag'?!$('sayBar').classList.contains('visible'):$('panel').classList.contains('hidden')||$('soundPanel').classList.contains('hidden'))continue;
  const c=$(id),g=c.getContext('2d');
  g.setTransform(c.width/100,0,0,c.height/100,0,0);g.clearRect(0,0,100,100);
  const sample=id==='dagBig'&&previewTier!==null;
  drawDag(g,time,talking&&(sample?App.mouth.previewing:!App.mouth.previewing),sample?previewTier:dagLook)
 }
}
function soundOptions(){
 const mouth=App.mouth;
 mouth.onTalking=on=>talking=on;
 mouth.backend.onStatus=message=>{
  $('namesStatus').textContent=prefs.names?message:''
 };
 function refresh(){
  $('btnMute').textContent=prefs.muted?'Unmute Due-Dag':'Mute Due-Dag';
  $('sound').innerHTML=icon(prefs.muted?'mute':'audio');
  $('vol').value=prefs.vol;$('subs').checked=prefs.subs;$('fx').checked=prefs.fx;
  $('otherVoice').value=prefs.narration;
  $('testNote').textContent=prefs.muted?'Game stays muted':!prefs.vol?'Game volume stays at zero':'Only you hear this';
  $('sayNames').checked=prefs.names;
  mouth.volume=prefs.vol;
  if(mouth.muted!==prefs.muted)mouth.setMuted(prefs.muted);
  roomSession.write('oslo-audio',prefs)
 }
 refresh();
 mouth.backend.enableNames(prefs.names);
 $('sayNames').onchange=e=>{
  prefs.names=e.target.checked;
  $('namesStatus').textContent='';
  refresh();
  mouth.backend.enableNames(prefs.names)
 };
 $('btnMute').onclick=()=>{prefs.muted=!prefs.muted;refresh()};
 $('vol').oninput=e=>{prefs.vol=Number(e.target.value);refresh()};
 $('subs').onchange=e=>{prefs.subs=e.target.checked;if(!prefs.subs)$('sayBar').classList.remove('visible');refresh()};
 $('otherVoice').onchange=e=>{prefs.narration=e.target.value;mouth.stop();refresh()};
 $('fx').onchange=e=>{prefs.fx=e.target.checked;audio.enable(prefs.fx);fx('click');refresh()};
 const samples=Array.from($('voiceSamples').children);
 samples.forEach((button,tier)=>{
  button.onclick=()=>{
   samples.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
   $('voiceQuote').textContent='“'+DAG_SAMPLES[tier]+'”';
   previewDag(tier)
  }
 });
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
 Stage.init();App.mouth=new NarratorMouth(showSay);initSession();soundOptions();DagAI.init();Studio.init();Director.init();Market.init();Social.init();StreetCards.init();
 TurnView.init();renderLook();addEventListener('lookchange',renderLook);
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
 $('roster').onclick=$('clock').onclick=()=>Social.portfolio();
 $('sound').onclick=()=>{panel('Sound','soundPanel');DagAI.status()};
 $('help').onclick=help;
 $('closePanel').onclick=closePanel;
 $('dismissLot').onclick=()=>$('inspect').hidden=true;
 $('world').addEventListener('pointerdown',()=>$('inspect').hidden=true);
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
// Only the presentation waits for the pawn. The host keeps resolving actions
// and deadlines immediately, even for spectators and suspended tabs.
function displayState(s){return App.animating && App.before || s}
function applyState(s,ageMs=0){
 const prev=App.S;App.S=s;
 if(s.phase==='playing'&&prev?.phase==='playing'&&
   (s.turn!==prev.turn||s.rollSeq!==prev.rollSeq||(!s.travel&&prev.travel)))App.mouth.handoff();
 App.skew=Number.isFinite(s.hostNow)?s.hostNow-Date.now():0;
 if(s.phase==='lobby')return renderLobby(s);
 if(!prev||prev.phase==='lobby'){
  if(Studio.isOpen)Studio.close();
  document.body.className='playing';$('lobby').classList.add('hidden');$('game').classList.remove('hidden');closePanel()
 }
 const fresh=prev?.phase!=='playing'||s.rollSeq!==prev.rollSeq||s.turn!==prev.turn||(!s.travel&&!!prev.travel);
 if(fresh){
  App.cue=null;App.receipt='';App.before=null;
  $('effect').classList.remove('pop');
  if(Director.isLocal(s)&&s.travel)$('inspect').hidden=true;
  if(prev?.phase==='playing'&&s.travel&&s.rollSeq!==prev.rollSeq&&s.travel.id===prev.players[prev.turn].id){
   App.before=prev;
  }
 }
 Director.take(s,prev,ageMs);
 if(!App.animating){
  if(!fresh && prev)transaction(s,prev);
  renderPlayers(s,App.before||(!fresh?prev:null));
  App.before=null;
 }else renderPlayers(displayState(s));
 renderCenter(s);Market.render(s,prev);Social.update(s);clock();TurnView.start(s,prev);
 if(!$('inspect').hidden)inspectSquare(App.inspectIdx);
 if(!App.animating)handleChallenge(s);
 Ending.render(s);
 if(s.phase==='over')renderOver(s)
}
function arrival(s){
 if(s!==App.S)return;
 const prev=App.before;
 renderPlayers(s,prev);App.before=null;App.cue=null;
 renderCenter(s);Market.render(s,prev);Social.update(s);Ending.render(s);clock();
 if(!$('inspect').hidden)inspectSquare(App.inspectIdx);
 handleChallenge(s)
}
function transaction(s,prev){
 const p=s.players[s.turn],before=prev.players[prev.turn];
 const lot=Object.keys(s.props).find(i=>s.props[i].owner===p.id &&
     (!prev.props[i]||s.props[i].level>prev.props[i].level));
 let message='';
 if(prev.auction&&!s.auction){
  const {idx,bid,leader}=prev.auction;
  const winner=s.players.find(q=>q.id===leader);
  message=winner?winner.name+' won '+SQUARES[idx].name+' · '+kr(bid):SQUARES[idx].name+' · No bids';
 }else if(prev.debt&&!s.debt&&!s.bankruptcy){
  const payer=s.players.find(q=>q.id===prev.debt.pid);
  if(payer&&!payer.bankrupt)message=payer.name+' paid '+kr(prev.debt.amount);
 }else if(lot!==undefined){
  const level=s.props[lot].level;
  const action=level?' built '+(level===3?'':'a ')+BUILDINGS[level].toLowerCase()+' on ':' bought ';
  message=p.name+action+SQUARES[lot].name+' · '+kr(before.money-p.money);
 }else if(prev.offer!=null && s.offer==null&&!s.auction)message=p.name+' passed on '+SQUARES[prev.offer].name;
 else if(prev.decision==='roll' && before.jail&&!p.jail)message=p.name+(before.money>p.money?' paid bail':' called in a favor');
 if(!message)return;
 App.receipt=message;
 if(Director.background(s))return;
 $('inspect').hidden=true;
 if(s.decision==='auto')return;
 const el=$('effect');
 clearTimeout(App.receiptTimer);
 el.textContent=message;el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');
 App.receiptTimer=setTimeout(()=>el.classList.remove('pop'),1800)
}
function travelCue(cue){
 const s=App.S;
 App.cue=cue;
 // The first street rolled is the only destination until the draw is visible.
 const p=s.players[s.turn],who=p.id===App.myId?'You':p.name;
 const dice=s.dice[0]+s.dice[1];
 const moving=cue.leg>=0, redirect=cue.leg>0;
 const here=moving&&!cue.remaining?cue.to:cue.from;
 if(here!=null)$('tileNo').textContent=(moving&&cue.remaining?'FROM':moving?'ARRIVED':'ROLLING')+'  /  '+String(here+1).padStart(2,'0');
 if(Director.background(s))return TurnView.moving(s,cue);
 const showCard=redirect&&!!s.card;
 $('cardBox').classList.toggle('hidden',!showCard);
 $('cardBox').textContent=showCard?(s.card.result||s.card.text):'';
 $('turnInfo').textContent=moving?who+'  →  '+SQUARES[cue.to].name:(who==='You'?'Rolling the dice':who+' is rolling');
 const detail=$('context');
 detail.replaceChildren();
 if(cue.kind==='draw'){
  $('turnInfo').textContent=who+(who==='You'?' draw':' draws')+' a card';
  detail.textContent=SQUARES[cue.to].name;
  return
 }
 if(!moving)return;
 const title=redirect?(cue.kind==='back'?'Backtrack':showCard?'Card move':'Arrested'):
    cue.kind==='jump'?'Three doubles':s.dice.join(' + ')+' = '+dice;
 const steps=cue.kind==='jump'?'':cue.remaining?'   ·   '+cue.remaining+' left':'   ·   Arrived';
 const info=document.createElement('span');info.textContent=title+steps;detail.append(info);
 if(cue.kind!=='jump'){
  const rail=document.createElement('span');rail.className='progress';rail.setAttribute('aria-hidden','true');
  for(let k=0;k<cue.total;k++){
   const pip=document.createElement('i');if(k<cue.total-cue.remaining)pip.className='passed';
   rail.appendChild(pip)
  }
  detail.appendChild(rail)
 }
}
function clock(){
 const s=App.S;if(s?.phase!=='playing')return;
 Market.clock();
 const now=Date.now()+App.skew;
 const seconds=Math.max(0,Math.ceil((s.deadline-Math.max(now,s.readyAt))/1000));
 TurnView.tick(s,seconds);
 const countdown=$('seconds');
 const label={roll:'Auto-roll',buy:'Auction',build:'Finish',debt:'Resolve',auction:'Going once'}[s.decision];
 const tick=App.animating||!s.deadline||s.decision==='auto'?'':(label?label+' ':'')+seconds+'s';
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
function rent(s,i){return Finance.rent(s,i)}
function streetMeta(i){
 const s=displayState(App.S),q=SQUARES[i],slot=$('streetMeta');if(!s)return;
 const d=s.props[i],owner=s.players.find(p=>p.id===d?.owner);
 slot.style.setProperty('--tint',owner?.color||'#191829');
 slot.classList.toggle('owned',!!owner);
 if(q.type==='street'){
  const title=owner?owner.name+(d.level?' · '+BUILDINGS[d.level]:''):'For sale '+kr(q.price);
  slot.textContent=title+(d?.mortgaged?' · Mortgaged':'  ·  Rent '+kr(rent(s,i)))
 }else slot.textContent=q.type==='start'?(s.players[s.turn].loan?'After loan repayment':'Collect when passing'):q.type==='tip'?'Draw a tip':q.type==='booze'?'Draw a card':q.type==='park'?'Take a breather':q.type==='jail'&&s.players[s.turn].jail?'Roll doubles to escape':q.sub||''
}
function worth(s,p){return Finance.worth(s,p)}
function upgradeCost(i){return Math.round(SQUARES[i].price*BALANCE.upgradeCostFactor/10)*10}
function sameGroup(s,i,id){return Finance.full(s,id,SQUARES[i].group)}
function renderPlayers(s,prev){
 const heads=$('heads');
 const cur=s.players[s.turn],me=s.players.find(p=>p.id===App.myId);
 heads.replaceChildren();
 for(const p of s.players){
  const box=button('',()=>Social.portfolio(p.id));box.dataset.id=p.id;box.className='head'+(p===cur?' active':'')+(p.bankrupt?' out':'');
  box.style.setProperty('--seat',p.color);box.appendChild(avatar(p));
  const lots=Object.values(s.props).filter(d=>d.owner===p.id).length;
  const name=p.name+(p===me?' · You':p.bot?' · Bot':!p.connected?' · Away':'');
  box.title=name+' · '+kr(p.money)+' · '+lots+(lots===1?' street':' streets');
  const label=document.createElement('span');label.className='balance';
  label.innerHTML='<small>'+esc(p.name)+'</small><b>'+(p.bankrupt?'OUT':kr(p.money))+'</b>';
  box.appendChild(label);
  if(p===me){
   const you=document.createElement('span');you.className='you';you.textContent='YOU';box.append(you)
  }
  if(lots){
   const owned=document.createElement('span');owned.className='lotCount';
   owned.textContent=lots;owned.setAttribute('aria-label',lots+(lots===1?' street':' streets'));box.append(owned)
  }
  Social.badges(s,p,box);
  heads.appendChild(box)
 }
 StreetCards.update(s,prev);
 Social.transfers(s,prev);
 heads.setAttribute('aria-label','Open portfolios. '+[...heads.children].map(el=>el.title).join('. '));
 $('roomSummary').textContent=App.solo?'Solo':'Room '+App.code;
 $('copyGame').hidden=App.solo;
 $('skip').classList.toggle('hidden',!App.isHost||cur===me||cur.bot||!['roll','buy','build'].includes(s.decision)||App.animating);
 Social.roster(s);
 $('log').innerHTML=s.log.slice(-25).reverse().map(l=>'<div>'+esc(l)+'</div>').join('')
}

function handoff(s){
 const p=s.players[s.turn];
 if(s.players.filter(q=>!q.bankrupt).length<=1)return 'Final scores';
 if(!s.noExtra&&!p.jail&&!p.bankrupt)return 'Doubles · Roll again';
 for(let i=1;i<s.players.length;i++){
  const next=s.players[(s.turn+i)%s.players.length];
  if(!next.bankrupt)return next.id===App.myId?'You’re next':'Up next · '+next.name
 }
 return ''
}
// The amount in the wallet is the real balance after this landing, including
// any payday or loan. Only the local buyer sees this tear-off quote.
function purchaseQuote(s,cur,q,detail){
 const {pair,completes,rent,left,visits}=Finance.quote(s,cur,q.idx);
 const low=left<Finance.lowCash;
 $('streetMeta').textContent=(completes?'Completes pair with ':'Pairs with ')+pair.name;
 $('turnInfo').textContent=completes?'Complete the pair?':'Buy this street?';
 const ticket=document.createElement('div');
 ticket.className='buyTicket'+(low?' low':'');
 const share=(100*left/cur.money).toFixed(2)+'%';
 ticket.style.setProperty('--kept',share);
 ticket.innerHTML='<div class="walletAfter"><small>'+(low?'Low cash':'Wallet')+'</small><b>'+kr(cur.money)+
   ' <span>→</span> <strong>'+kr(left)+' left</strong></b><i aria-hidden="true"></i></div>'+
   '<div class="payback"><small>'+(completes?'Pair rent':'Rent')+'</small><b>'+kr(rent)+'</b></div>'+
   '<div class="payback"><small>Earn back</small><b>'+(visits===null?'No rent':visits+(visits===1?' payment':' payments'))+'</b></div>';
 ticket.title='Full rent payments on '+q.name+' at the current rate to cover the purchase price. Dodged rent earns nothing.';
 detail.replaceChildren(ticket);
}
function renderCenter(s){
 const cur=s.players[s.turn],mine=cur.id===App.myId,who=mine?'You':cur.name;
 TurnView.sync(s);
 const act=$('actions'),ups=$('upgrades'),turn=$('turnInfo'),line=$('turnLine'),detail=$('context');
 const wasBuilding=mine&&s.decision==='roll'&&!!act.querySelector('[aria-controls="upgrades"][aria-expanded="true"]');
 act.replaceChildren();ups.replaceChildren();turn.textContent='';detail.replaceChildren();
 line.style.setProperty('--seat',cur.color);
 const decision=s.decision;
 $('controls').dataset.action=App.animating?'move':decision;
 const btn=(label,type,cls='primary')=>{
  const b=button(label,()=>send({type}),cls);act.appendChild(b);return b
 };
 const showCard=!Director.background(s) && s.card && !App.animating && !App.receipt && !s.travel?.drawMs;
 $('cardBox').classList.toggle('hidden',!showCard);
 $('cardBox').textContent=showCard?s.card.text:'';
 if(s.phase!=='playing')return;
 const q=SQUARES[cur.pos];
 if(App.animating){
  travelCue(App.cue||{leg:-1});return
 }
 if(!mine)return TurnView.decision(s);
 const opening=mine?'Your turn':cur.name+'’s turn';
 if(['auction','debt','bankruptcy'].includes(decision))return TurnView.decision(s);
 if(!cur.connected&&!cur.bot)turn.textContent=cur.name+' is reconnecting';
 else if(decision==='challenge'){
  turn.textContent=cur.name+' is dodging rent';
  detail.textContent=kr(s.challenge.rent)+' owed to '+s.players.find(p=>p.id===s.challenge.owner).name
 }else if(decision==='auto'){
  const delta=s.landing?.amount||0;
  const outcome=cur.bankrupt?cur.name+' went bankrupt':s.challenge?.result?
   (s.challenge.paid?cur.name+' paid '+kr(s.challenge.paid):cur.name+' escaped rent'):
   cur.jail?cur.name+' is locked up':delta?cur.name+'  '+(delta>0?'+':'−')+kr(Math.abs(delta)):
   q.type==='street'?(s.props[q.idx]?.mortgaged?'Mortgaged · No rent':s.props[q.idx]?.owner===cur.id?'Own street · No rent':s.props[q.idx]?'Sale complete':'No bids'):
   q.type==='jail'?'Just visiting':q.type==='park'?'A moment of peace':who+' · '+q.name;
  turn.textContent=App.receipt||outcome;
  detail.textContent=handoff(s)
 }else if(decision==='buy'){
  purchaseQuote(s,cur,q,detail)
 }else if(decision==='build'){
  turn.textContent=mine?'Improve a street':cur.name+' can build';
  if(!mine)detail.textContent='Choosing a property'
 }else{
  turn.textContent=opening;
  detail.textContent=cur.jail?'Roll doubles to escape':s.doubles?'Doubles · Roll again':mine?'Space to roll':cur.bot?'Bot is thinking':'Waiting for a roll'
 }
 if(!mine)return;
 if(decision==='roll'){
  if(cur.jail){
   btn('Try for doubles','roll');
   if(cur.money>=BALANCE.jailFine)btn('Pay bail '+kr(BALANCE.jailFine),'payJail','');
   if(cur.jailCards)btn('Call cop cousin','jailCard','')
  }else btn('Roll dice','roll').insertAdjacentHTML('afterbegin',icon('dice'));
 }else if(decision==='buy'){
  btn('Buy '+kr(q.price),'buy');
  btn('Pass → auction','skip','')
 }else if(decision==='build')btn('Done','end','');
 if(!['roll','build'].includes(decision))return;
 const lots=Object.entries(s.props).filter(([i,v])=>v.owner===cur.id&&v.level<BALANCE.maxLevel&&sameGroup(s,i,cur.id)&&cur.money>=upgradeCost(i));
 if(!lots.length)return;
 const list=document.createElement('select');list.setAttribute('aria-label','Choose a building');
 lots.sort(([i],[j])=>Number(Number(j)===cur.pos)-Number(Number(i)===cur.pos));
 const remembered=App.buildChoice;
 for(const [i,v] of lots){
  const o=document.createElement('option');o.value=i;
  o.textContent=SQUARES[i].name;
  list.appendChild(o);if(remembered?.seq===s.rollSeq&&remembered.idx===i)o.selected=true
 }
 const build=button('Build',()=>send({type:'upgrade',idx:Number(list.value),rollSeq:s.rollSeq,level:s.props[list.value].level}),'turq small');
 const preview=document.createElement('span');preview.className='projection';
 const change=()=>{
  const i=list.value,v=s.props[i];
  const label='Rent '+kr(rent(s,i))+' → '+kr(Finance.rate(s,i,v.level+1))+'  ·  '+kr(cur.money-upgradeCost(i))+' left';
  list.title=build.title=label;
  build.textContent=BUILDINGS[v.level+1]+' · '+kr(upgradeCost(i));
  build.setAttribute('aria-label','Build '+BUILDINGS[v.level+1]+' on '+SQUARES[i].name+' for '+kr(upgradeCost(i)));
  if(decision==='build')detail.textContent=label;
  else preview.textContent=label;
  App.buildChoice={seq:s.rollSeq,idx:i}
 };
 list.onchange=change;change();
 ups.append(list,build,preview);
 // Construction before rolling is optional. Keep the board clear until
 // requested, then show the same price and projection as the build phase.
 ups.hidden=false;
 if(decision==='roll'){
  const toggle=button('Build',()=>{
   $('inspect').hidden=true;
   ups.hidden=!ups.hidden;
   toggle.setAttribute('aria-expanded',String(!ups.hidden))
  });
  toggle.setAttribute('aria-controls','upgrades');toggle.setAttribute('aria-expanded',String(wasBuilding));
  act.append(toggle);ups.hidden=!wasBuilding
 }
}
function handleChallenge(s){
 const c=s.challenge;
 if(!c){if(App.shownChallenge&&!App.resultShown)Stage.close();App.shownChallenge=null;return}
 if(s.phase!=='playing'||App.animating)return;
 const victim=s.players.find(p=>p.id===c.victim),owner=s.players.find(p=>p.id===c.owner);
 const ctx={victimName:victim.name,ownerName:owner.name,seat:seat(victim),color:victim.color,look:victim.look,isVictim:c.victim===App.myId,
  onResult:(success,report)=>send({type:'mgResult',id:c.id,success,report})};
 if(App.shownChallenge!==c.id){
  App.shownChallenge=c.id;App.resultShown=!!c.result;
  if(!c.result){if(ctx.isVictim)closePanel();Stage.runChallenge(c,ctx)}
 }else if(c.result&&!App.resultShown){App.resultShown=true;Stage.showResult(c,ctx)}
}
function panel(title,id){
 $('inspect').hidden=true;
 $('panelTitle').textContent=title;$('details').replaceChildren();
 for(const k of ['soundPanel','roomPanel'])$(k).classList.toggle('hidden',id!==k);
 $('panel').classList.remove('hidden');$('panel').firstElementChild.scrollTop=0;$('closePanel').focus()
}
function closePanel(){
 if(App.mouth?.previewing)App.mouth.stop();
 $('panel').classList.add('hidden')
}
function help(){
 panel('How to play');
 $('details').innerHTML='<p>Host a room and share its code or invite link. Start with 2–8 players, including bots. The host should keep this tab open.</p>'+
 '<p>Roll through Oslo and buy streets. Own both streets in a group to double base rent and unlock upgrades. Land on a rival’s street and beat the challenge to dodge rent.</p>'+
 '<p>Highest net worth wins when time runs out. Without a timer, be the last player standing.</p>'+
 `<p><b>Space</b> rolls. You have ${RESPONSE_MS.roll/1000} seconds to roll, ${RESPONSE_MS.buy/1000} to buy and ${RESPONSE_MS.build/1000} to build. Turns advance automatically. Upgrade a full set from a tent to a house, apartments and finally a hotel.</p>`+
 '<p>Your camera stays with your pawn. The bottom strip follows the other player’s turn. Press <b>W</b> to watch the action and again to return. <b>C</b> centres on your pawn. Drag to rotate, scroll to zoom and press <b>M</b> to fit the board.</p>'+
 '<p>While a friend plays, inspect a square, open your deeds or draft a trade. Before anyone rolls you can build from your hand or manage your streets at the bank. Once the dice leave their hand the rent is locked.</p>'+
 '<p>Hover over a dice total to see where it leads. Red warns of rent, a fine or arrest. Green marks a street for sale. Click it for the full deed.</p>'+
 '<p><b>H</b> opens your deed hand. Pick a card to check its partner and rent. Match both district colours to build. Each solid square matches its owner’s player colour. Event cards can change both rents in a district for the next four rolls. A new district event replaces the previous one.</p>'+
 `<p>Auctions open for everyone still playing and start with ${RESPONSE_MS.auction/1000} seconds. A bid in the final ${RESPONSE_MS.extension/1000} seconds adds ${RESPONSE_MS.extension/1000} seconds, up to ${RESPONSE_MS.auctionCap/1000} seconds total. <b>Esc</b> minimizes the auction and <b>A</b> reopens it.</p>`+
 `<p>Check your cash after buying and the number of full rent payments to earn the price back at today’s rate. Your deeds track actual rent received while you own them. Press <b>T</b> to negotiate, <b>B</b> to bank, or <b>E</b> to react. Trade offers last ${RESPONSE_MS.trade/1000} seconds.</p>`+
 `<p>Short on cash? You have ${RESPONSE_MS.debt/1000} seconds to sell buildings or streets, mortgage a lot or take a loan. Mortgaged streets collect no rent. A loan comes out of your next payday.</p>`+
 '<p><b>S</b> opens Due-Dag’s commentary, volume and captions. <b>P</b> shows players, invites and the match log. <b>F</b> toggles full screen.</p>'+
 '<p>Disconnected? The host can resume a saved game for six hours. Rejoin with the same name, browser and room code.</p>'
}
function inspectSquare(i){
 const q=SQUARES[i],s=displayState(App.S);if(!q||!s)return;
 App.inspectIdx=i;
 if(s.decision==='roll'){
  const toggle=$('actions').querySelector('[aria-controls="upgrades"]');
  if(toggle){toggle.setAttribute('aria-expanded','false');$('upgrades').hidden=true}
 }
 const el=$('inspect'),info=$('lotInfo');
 el.hidden=false;
 const deed=s.props[i],level=deed?.level||0,owner=s.players.find(p=>p.id===deed?.owner);
 const group=GROUPS.find(g=>g.id===q.group);
 el.style.setProperty('--stripe',group?.color||'#ffcd38');
 const kind=group?.name||'Oslo';
 info.innerHTML='<small>'+esc(kind)+' · '+String(i+1).padStart(2,'0')+'</small><h3>'+esc(q.name)+'</h3>';
 if(!group){
  const loan=s.players.find(p=>p.id===App.myId)?.loan||0;
  const desc=q.type==='start'?(loan?'Next pass · '+kr(BALANCE.passStart-loan)+' after repaying '+kr(loan):'Collect '+kr(BALANCE.passStart)+' when passing Oslo S.'):q.type==='jail'?'Roll doubles or pay '+kr(BALANCE.jailFine)+' for bail. Visitors walk free.':q.sub||({tip:'Draw an anonymous tip.',booze:'Draw a liquor store card.'})[q.type]||q.name;
  info.insertAdjacentHTML('beforeend','<p>'+esc(desc)+'</p>');return
 }
 const pair=SQUARES.find(x=>x.group===q.group&&x.idx!==i);
 const full=owner&&sameGroup(s,i,owner.id);
 StreetCards.inspection(info,s,q,owner);
 const flavor=DAG_DISTRICTS[q.slug]?.tag;
 if(flavor)info.insertAdjacentHTML('beforeend','<em>'+esc(flavor)+'</em>');
 info.insertAdjacentHTML('beforeend','<div class="tiers" aria-label="Price band '+q.group+' of 8">'+GROUPS.map(g=>'<i style="--band:'+g.color+'" class="'+(g.id===q.group?'current':'')+'"></i>').join('')+'</div>');
 info.insertAdjacentHTML('beforeend','<p>'+(owner?(deed.mortgaged?'Mortgaged':BUILDINGS[level]):'For sale · '+kr(q.price))+'</p>'+
  '<div class="rentRow"><b>Rent</b><b>'+kr(rent(s,i))+'</b></div>'+
  '<p>'+(full?'Paired with ':'Pairs with ')+esc(pair.name)+'</p>'+
  '<div class="rentRow"><span>Full pair</span><span>'+kr(Finance.rate(s,i,0,true))+'</span></div>'+
  BUILDINGS.slice(1).map((name,k)=>'<div class="rentRow'+(k+1===level?' installed':'')+'"><span>'+name+'</span><span>'+kr(Finance.rate(s,i,k+1))+'</span></div>').join('')+
  '<p>'+(level===BALANCE.maxLevel?'Fully developed':'Each upgrade costs '+kr(upgradeCost(i)))+'</p>')
}
function hotkeys(e){
 if(Ending.active&&App.S?.bankruptcy?.pid!==App.myId&&['Escape','c','w'].includes(e.key)){
  Director.watch(false);return
 }
 if(Studio.isOpen||Market.isOpen||Ending.active||e.ctrlKey||e.altKey||e.metaKey||e.repeat||!$('stage').classList.contains('hidden'))return;
 if(e.key==='Escape'){
  if(StreetCards.open)StreetCards.close();
  else if(Social.isOpen)Social.hide();
  else if(!$('panel').classList.contains('hidden'))closePanel();
  else if(!$('inspect').hidden)$('inspect').hidden=true;
  else if($('actions').querySelector('[aria-expanded="true"]'))$('actions').querySelector('[aria-expanded="true"]').click();
  else if(Director.isMap)Director.map();
  return
 }
 if(!$('panel').classList.contains('hidden')||(e.target.id!=='zoom'&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)))return;
 const k=e.key.toLowerCase();
 if(k==='s')$('sound').click();
 if(k==='f')$('full').click();
 if(k==='?')help();
 const s=App.S;if(s?.phase!=='playing')return;
 if(k==='m')Director.map();
 if(k==='c')Director.reset();
 if(k==='w'&&(!Director.isLocal(s)||Director.watching))Director.watch();
 if(k==='+'||k==='=')Director.adjust(-.1);
 if(k==='-')Director.adjust(.1);
 if(k==='p')$('roster').click();
 if(k==='h')StreetCards.toggle();
 if(k==='e')Social.toggle();
 if(k==='escape')Social.hide();
 if(e.code!=='Space'||e.target.closest?.('#deedHand,#watch,#rentWatch,#backToTurn,#auctionInvite'))return;
 e.preventDefault();
 const p=s.players[s.turn];if(App.animating||p.id!==App.myId)return;
 if(s.decision==='roll')send({type:'roll'})
}
function renderOver(s){
 Stage.close();closePanel();Ending.awards(s)
}
init();
