'use strict';
// Deeds are a local projection of the player's holdings. Ownership, prices,
// draws and deadlines always come from the host, never from a card click.
window.StreetCards=(()=>{
 const portraits=new Map(),quiet=matchMedia('(prefers-reduced-motion: reduce)');
 let hand,fan,shelf,book,drawBox,notice,received,lastHand,activeDraw,stampTimer;
 const band=q=>GROUPS[q.group-1].color;
 const members=g=>SQUARES.filter(q=>q.group===g);
 const delta=e=>(e.percent>0?'+':'')+e.percent+'%';
 const me=s=>s.players.find(p=>p.id===App.myId);
 const lots=(s,p)=>SQUARES.filter(q=>q.group&&s.props[q.idx]?.owner===p.id)
    .sort((a,b)=>a.group-b.group||a.price-b.price);
 function init(){
  hand=document.createElement('aside');hand.id='deedHand';hand.hidden=true;
  hand.innerHTML='<button id="showDeeds" aria-controls="deedShelf" aria-expanded="false" title="Open your hand (H)"><span id="deedFan"></span><span class="handCount"></span></button>'+
   '<section id="deedShelf" hidden><header><b>Your deeds</b><span></span><button class="small" aria-label="Close hand">×</button></header><div id="deedBook"></div></section>';
  notice=document.createElement('aside');notice.id='cityNotice';notice.hidden=true;
  received=document.createElement('div');received.id='deedReceived';received.hidden=true;received.setAttribute('role','status');
  drawBox=document.createElement('section');drawBox.id='cityDraw';drawBox.hidden=true;drawBox.setAttribute('role','status');
  $('game').append(hand,notice,received,drawBox);
  fan=$('deedFan');shelf=$('deedShelf');book=$('deedBook');
  $('showDeeds').onclick=toggle;shelf.querySelector('button').onclick=close;
  book.addEventListener('wheel',e=>{
   if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&book.scrollWidth>book.clientWidth){
    e.preventDefault();book.scrollLeft+=e.deltaY;
   }
  },{passive:false});
  document.addEventListener('pointerdown',e=>{if(!hand.contains(e.target))close()});
 }
 function close(){
  if(!shelf||shelf.hidden)return;
  shelf.hidden=true;$('showDeeds').setAttribute('aria-expanded','false');
 }
 function toggle(){
  if(hand.hidden||Market.isOpen||Ending.active||!drawBox.hidden||App.animating)return;
  if(!shelf.hidden)return close();
  $('inspect').hidden=true;Social.hide();
  const build=$('actions').querySelector('[aria-expanded="true"]');
  if(build)build.click();
  shelf.hidden=false;$('showDeeds').setAttribute('aria-expanded','true');fx('paper')
 }
 function sign(q,p,small=false){
  const el=document.createElement('span');el.className='signedBy'+(small?' miniSign':'');
  el.style.setProperty('--seat',p.color);
  el.append(avatar(p));
  const who=document.createElement('span');
  who.innerHTML='<small>'+(p.id===App.myId?'YOUR DEED':'HELD BY')+'</small><b>'+esc(p.name)+'</b>';
  el.append(who);
  return el
 }
 function inspection(info,s,q,p){
  const el=document.createElement('div');el.className='lotPrint';
  el.innerHTML=PaperArt.block(q.idx);
  if(p)el.append(sign(q,p,true));
  info.append(el);
  if(s.cityEvent?.group===q.group){
   const event=document.createElement('b');event.className='cardRate';
   event.textContent=s.cityEvent.title+' · Rent '+delta(s.cityEvent);info.append(event)
  }
 }
 function face(s,q){
  const i=q.idx,d=s.props[i],paired=Finance.full(s,d.owner,q.group),ev=s.cityEvent;
  const card=document.createElement('span');card.className='deedCard';card.dataset.street=i;
  card.style.setProperty('--band',band(q));
  const label=d.mortgaged?'MORTGAGED':paired?'PAIR COMPLETE':BUILDINGS[d.level].toUpperCase();
  const partner=members(q.group).find(o=>o.idx!==i);
  card.innerHTML='<span class="deedBand"><span>OSLO · '+String(i+1).padStart(2,'0')+'</span><i>'+q.group+'/8</i></span>'+
   '<strong>'+esc(q.name)+'</strong>'+PaperArt.block(i)+
   '<span class="deedStatus'+(d.mortgaged?' lien':paired?' paired':'')+'">'+label+'</span>'+
   '<span class="deedValue">Rent <b>'+kr(Finance.rent(s,i))+'</b></span>'+
   '<span class="deedEarnings">Collected '+kr(d.collected||0)+'</span>'+
   '<small>'+(ev?.group===q.group&&!d.mortgaged?'Rent '+delta(ev)+' · '+ev.rolls+(ev.rolls===1?' roll':' rolls'):
    d.mortgaged?'Redeem '+kr(Finance.redeem(i)):(paired?BUILDINGS[d.level]+' · '+kr(q.price):'Pair with '+esc(partner.name)))+'</small>';
  return card
 }
 // The match is a public tip beside a first deed, never a second card in the fan.
 function pairHint(s,lot,other){
  const d=s.props[other.idx],owner=s.players.find(p=>p.id===d?.owner);
  const sum=[lot,other].reduce((n,q)=>n+Finance.rate(s,q.idx,s.props[q.idx]?.level||0,true),0);
  const locked=s.props[lot.idx].mortgaged||d?.mortgaged;
  const hint=button('',()=>{close();inspectSquare(other.idx)},'pairHint');
  hint.style.setProperty('--band',band(lot));
  hint.innerHTML='<small>COMPLETE THE PAIR</small><strong>'+esc(other.name)+'</strong>'+
   '<span>'+(owner?'Held by '+esc(owner.name):'For sale · '+kr(other.price))+'</span>'+
   '<span class="pairSum">'+(locked?'After redemption':'Combined pair rent')+'<b>'+kr(sum)+'</b></span>'+
   '<span class="pairLink">Inspect street →</span>';
  return hint
 }
 function voucher(n){
  const tag=document.createElement('span');tag.className='deedCard voucher';
  tag.innerHTML='<span class="deedBand">COP COUSIN <i>×'+n+'</i></span><strong>Free release</strong>'+PaperArt.event('siren')+
   '<span class="deedStatus">DRUNK TANK</span><span class="deedValue">Use on your turn</span><small>Call cop cousin to leave</small>';
  return tag
 }
 function deal(s,q,p,many){
  clearTimeout(stampTimer);received.replaceChildren();
  const card=q?face(s,q):voucher(p.jailCards);
  const stamp=document.createElement('b');stamp.className='rubberStamp';
  stamp.textContent=!q?'KEEP IT':many>1?many+' NEW DEEDS':Finance.full(s,p.id,q.group)?'PAIR COMPLETE':'YOURS';
  card.append(stamp);received.append(card);received.hidden=false;
  fx('paper');if(q)Social.play(p.id,'victory',true);
  const target=fan.getBoundingClientRect(),src=received.getBoundingClientRect();
  const dx=target.x+target.width/2-src.x-src.width/2,dy=target.y+target.height/2-src.y-src.height/2;
  for(const a of received.getAnimations())a.cancel();
  if(!quiet.matches)received.animate([
   {transform:'translate(-55px,80px) rotate(-21deg) scale(.2)',opacity:0},
   {transform:'translate(0,-5px) rotate(5deg) scale(1.1)',opacity:1,offset:.19},
   {transform:'rotate(2deg)',opacity:1,offset:.30},
   {transform:'rotate(2deg)',opacity:1,offset:.74},
   {transform:'translate('+dx+'px,'+dy+'px) rotate(12deg) scale(.26)',opacity:.2}
  ],{duration:1670,fill:'forwards',easing:'ease-in-out'});
  stampTimer=setTimeout(()=>{fx('stamp');stampTimer=setTimeout(()=>received.hidden=true,1270)},400)
 }
 function update(s,prev){
  const p=me(s),live=s.phase==='playing'&&p&&!p.bankrupt,ev=s.cityEvent;
  notice.hidden=!ev||s.phase!=='playing';
  if(!notice.hidden){
   notice.style.setProperty('--band',GROUPS[ev.group-1].color);
   notice.innerHTML='<strong>'+esc(ev.title)+'</strong><small>'+members(ev.group).map(q=>esc(q.name)).join(' + ')+'</small>'+
     '<b>Rent '+delta(ev)+' · '+ev.rolls+(ev.rolls===1?' roll':' rolls')+'</b>';
  }
  hand.hidden=!live;
  if(!live||App.animating||s.bankruptcy||['auction','debt','challenge'].includes(s.decision)){
   close();received.hidden=true;clearTimeout(stampTimer)
  }
  if(!live){
   lastHand=null;book.replaceChildren();fan.replaceChildren();received.replaceChildren();return
  }
  const owned=lots(s,p),passes=p.jailCards||0;
  const match=owned.length===1&&!passes?members(owned[0].group).find(q=>q.idx!==owned[0].idx):null;
  const other=match&&s.props[match.idx];
  const key=JSON.stringify([p.id,passes,...owned.map(q=>[q.idx,s.props[q.idx].level,!!s.props[q.idx].mortgaged,s.props[q.idx].collected||0]),
    ev,other?.owner,other?.level,!!other?.mortgaged]);
  if(key===lastHand)return;
  lastHand=key;
  const gained=prev?.phase==='playing'?owned.filter(q=>prev.props[q.idx]?.owner!==p.id):[];
  const added=prev?.phase==='playing'&&passes>(me(prev)?.jailCards||0);
  const count=owned.length;
  const cards=owned.map(q=>face(s,q));if(passes)cards.push(voucher(passes));
  const display=cards.slice(-3);
  fan.replaceChildren();
  for(let j=0;j<display.length;j++){
   const q=display[j],c=q.cloneNode(true),offset=j-(display.length-1)/2;
   c.style.setProperty('--n',offset);fan.append(c)
  }
  fan.setAttribute('aria-hidden','true');
  $('showDeeds').querySelector('.handCount').innerHTML='<b>'+count+'</b> My deed'+(count===1?'':'s')+(passes?' + '+passes+' pass'+(passes>1?'es':''):'')+' <kbd>H</kbd>';
  const sum=owned.reduce((v,q)=>v+Finance.rent(s,q.idx),0);
  shelf.querySelector('header span').textContent=count?count+' street'+(count===1?'':'s')+' · Combined rent '+kr(sum):'Your first street goes here';
  const left=book.scrollLeft;book.replaceChildren();
  for(const c of cards){
   const q=SQUARES[c.dataset.street];
   if(!q){book.append(c);continue}
   const el=button('',()=>{close();inspectSquare(q.idx)},'selectDeed');el.append(c);
   el.title='Inspect '+q.name;book.append(el)
  }
  if(match)book.append(pairHint(s,owned[0],match));
  if(!cards.length)book.innerHTML='<p>Buy a street, win an auction or make a trade. Your signed deeds stay here.</p>';
  book.scrollLeft=left;
  if((gained.length||added)&&!App.animating&&!s.bankruptcy)deal(s,gained[0],p,gained.length)
 }
 function draw(s,m,age){
  const c=s.card;
  if(!c||activeDraw===m.seq)return;
  close();$('inspect').hidden=true;activeDraw=m.seq;
  const player=s.players[s.turn],booze=c.kind==='booze';
  const art=PaperArt.event(c.art);
  drawBox.hidden=false;
  drawBox.className=booze?'fromShop':'fromTip';
  drawBox.innerHTML='<article><header><span>'+(booze?'LIQUOR STORE':'ANONYMOUS TIP')+'</span><b>'+(booze?'18+':'?')+'</b></header>'+
   '<div class="artWindow">'+art+'</div><div class="cardCopy"><small></small><h2>'+esc(c.title)+'</h2><p>'+esc(c.text)+'</p></div>'+
   '<footer>'+esc(c.result)+'</footer><div class="readClock"></div></article>';
  drawBox.querySelector('small').textContent=player.id===App.myId?'YOUR DRAW':player.name+' DREW';
  const elapsed=Math.max(0,age-m.drawAt);
  drawBox.style.setProperty('--time',m.drawMs+'ms');drawBox.style.setProperty('--age',-elapsed+'ms');
  if(elapsed<400)fx('paper');
  if(!quiet.matches&&elapsed<500){
   const rect=drawBox.querySelector('article').getBoundingClientRect();
   const [x,y]=OsloCity.project(c.idx);
   if(Number.isFinite(x+y)){
    drawBox.querySelector('article').animate([
     {transform:'translate('+(x-rect.left-rect.width/2)+'px,'+(y-rect.top-rect.height/2)+'px) scale(.08) rotate(-20deg) rotateY(148deg)',opacity:0},
     {transform:'rotate(4deg) scale(1.05)',opacity:1,offset:.8},{transform:'rotate(-1.5deg)',opacity:1}
    ],{duration:490,delay:-elapsed,easing:'ease-out'})
   }
  }
 }
 function hideDraw(){if(activeDraw!=null){activeDraw=null;drawBox.hidden=true}}
 // A separate enamel portrait sits on the curb; it never recolours a district.
 function place(e,i,s,owner){
  const q=SQUARES[i],deck=q.type==='tip'||q.type==='booze',event=q.group&&s.cityEvent?.group===q.group;
  if(deck){
   const f=(x,y,h)=>e.quay(i,24.24+y,h,x-2.82);
   e.add(f(0,0,0),(x,y,z)=>{
    const w=e.clamp(z*.043,.75,2.4);
    for(let k=0;k<4;k++){
     const front=k*.11+.07,ofs=k%2*.08;
     e.poly([f(-1+ofs,-.61,front),f(.94+ofs,-.6,front),f(1,.62,front),f(-.93,.62,front)],k===3?(q.type==='tip'?'#ffbf33':'#dd5d72'):e.paper,e.ink,w)
    }
    if(z>10){
     const p=e.screen(f(0,0,.45));e.label(q.type==='tip'?'?':'!',p[0],p[1],e.clamp(z*.94,10,35),e.ink,e.paper,1.4)
    }
   },1.4)
  }
  if(event){
   const positive=s.cityEvent.percent>0;
   for(const side of [-1,1]){
    const x=side*4.32;
    e.add(e.quay(i,25.58,0,x),(px,py,z)=>{
     const f=(dx,h)=>e.quay(i,25.58,h,x+dx);
     const offset=quiet.matches?0:.09*Math.sin(e.tm*5+i);
     e.poly([f(0,0),f(0,2.7)],null,e.ink,e.clamp(z*.07,1,4));
     e.poly([f(0,2.7),f(-side*1.17,2.27+offset),f(0,1.88)],positive?e.yellow:'#77e3dd',e.ink,e.clamp(z*.041,.8,2));
    },1)
   }
  }
  if(!owner)return;
  e.add(e.quay(i,22.27,.04,3.76),(x,y,z)=>{
   const g=e.ctx,k=e.clamp(z*.71,5,32);
   const tag=owner.id+'-'+owner.color;
   if(!portraits.has(tag))portraits.set(tag,avatar(owner));
   g.save();g.translate(x,y);g.scale(k,k);g.rotate(-.09);
   e.roundBox(-.83,-1.48,1.72,1.72,.24,e.ink,null);
   e.roundBox(-.9,-1.58,1.73,1.7,.22,owner.color,e.ink,.105);
   if(k>8){
    g.drawImage(portraits.get(tag),-.75,-1.5,1.44,1.44);
    e.roundBox(-.87,-1.55,1.68,1.66,.20,'#0000',e.ink,.08)
   }
   if(owner.id===App.myId)e.shape([[-.67,-1.56],[-.83,-2.04],[-.44,-1.83],[-.28,-2.16],[-.12,-1.84],[.2,-2.03],[.09,-1.56]],e.yellow,e.ink,.086);
   g.restore()
  },1.4,-.55)
 }
 return {init,inspection,update,toggle,close,place,draw,hideDraw,get open(){return !!shelf&&!shelf.hidden}}
})();
