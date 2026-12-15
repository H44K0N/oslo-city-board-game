'use strict';
// Reactions are short-lived host relays. They never restart a timer or replay a roll.
const Social=(()=>{
 const gestures={dance:['♫','Dance'],taunt:['☞','Taunt'],cry:['☂','Cry'],slipper:['🩴','Slipper'],sleep:['Zz','Sleep'],victory:['★','Victory']};
 const cooldowns=new Map(), reactions=new Map();
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 let dock,choices,active,availableAt=0;
 function init(){
  dock=document.createElement('div');dock.id='emotes';
  choices=document.createElement('div');choices.id='reactions';choices.hidden=true;
  const open=button('React',null, 'small');open.id='reactButton';open.onclick=toggle;open.title='React (E)';open.setAttribute('aria-expanded','false');
  open.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7 14q5 7 10 0m-8-6v2m6-2v2"/></svg>');
  for(const [id,[glyph,title]] of Object.entries(gestures)){
   const b=button(title,()=>{hide();if(performance.now()<availableAt)return;
    availableAt=performance.now()+2600;open.disabled=true;setTimeout(()=>open.disabled=false,2600);
    if(App.isHost)relay(App.myId,id);
    else send({type:'emote',gesture:id})
   },'small');
   b.insertAdjacentHTML('afterbegin','<b>'+glyph+'</b>');choices.append(b)
  }
  dock.append(open,choices);$('game').append(dock);
  document.addEventListener('pointerdown',e=>{if(!dock.contains(e.target))hide()});
 }
 function update(s){
  dock.hidden=s.phase!=='playing'||s.players.find(p=>p.id===App.myId)?.bankrupt||
   (!App.animating&&(s.debt?.pid===App.myId||s.challenge?.victim===App.myId||Market.required));
  if(dock.hidden)hide();
 }
 function toggle(){if(dock.hidden||$('reactButton').disabled)return;choices.hidden=!choices.hidden;$('reactButton').setAttribute('aria-expanded',String(!choices.hidden))}
 function hide(){choices.hidden=true;$('reactButton').setAttribute('aria-expanded','false')}
 function relay(pid,gesture){
  const p=App.game?.P(pid),s=App.game?.s,now=performance.now();
  if(!App.isHost||!p||p.bankrupt||s.phase!=='playing'||typeof gesture!=='string'||!Object.hasOwn(gestures,gesture)||(cooldowns.get(pid)??0)>now)return;
  cooldowns.set(pid,now+2400);
  if(p.stats)p.stats.emotes=(p.stats.emotes||0)+1;
  App.net.broadcast({t:'emote',pid,gesture});play(pid,gesture)
 }
 function play(pid,gesture,automatic=false){
  if(typeof gesture!=='string'||!Object.hasOwn(gestures,gesture)||!App.S?.players.some(p=>p.id===pid))return;
  if(automatic&&pose({p:{id:pid}}))return;
  const r={gesture,start:performance.now(),duration:automatic?1400:2600};
  reactions.set(pid,r);
  const box=[...$('heads').children].find(el=>el.dataset.id===pid);
  if(box&&!automatic)bubble(box,r)
 }
 function bubble(box,r){
  const ms=r.start+r.duration-performance.now();if(ms<=0)return;
  box.querySelector('.reacting')?.remove();
  const badge=document.createElement('i');badge.className='reacting';
  badge.textContent=gestures[r.gesture][0];badge.title=gestures[r.gesture][1];
  box.append(badge);setTimeout(()=>badge.remove(),ms)
 }
 function pose(a){
  const r=reactions.get(a.p.id);if(!r)return null;
  const age=performance.now()-r.start;
  if(age>=r.duration){reactions.delete(a.p.id);return null}
  return {gesture:r.gesture,beat:reduced()?0:age/1000,mood:({sleep:'idle',cry:'sad',slipper:'roll',taunt:'roll'})[r.gesture]||'happy'}
 }
 const owned=(s,p)=>Object.keys(s.props).filter(k=>s.props[k].owner===p.id).map(Number);
 function badges(s,p,box){
  const all=owned(s,p);
  const full=GROUPS.filter(g=>Finance.full(s,p.id,g.id)).length;
  box.title+=' · '+full+(full===1?' pair':' pairs')+' · Worth '+kr(p.bankrupt?0:worth(s,p));
  box.setAttribute('aria-label',box.title+'. Open portfolio');
  if(all.length){
   const strip=document.createElement('span');strip.className='deedStrip';
   for(let i of all){
    const piece=document.createElement('i');piece.style.background=GROUPS[SQUARES[i].group-1].color;
    if(s.props[i].mortgaged)piece.style.opacity='.35';strip.append(piece)
   }
   box.append(strip)
  }
  const r=reactions.get(p.id);if(r&&r.duration>1500)bubble(box,r);
 }
 function portfolio(pid){
  active=pid||App.myId;panel('Players & deeds','roomPanel');roster(displayState(App.S));
  $('players').querySelector('[open]')?.scrollIntoView({block:'nearest'})
 }
 function roster(s){
  const list=$('players'),top=list.scrollTop;
  if(!$('panel').classList.contains('hidden')&&$('roomPanel').classList.contains('hidden'))return;
  const entries=s.players.map(p=>{
   const all=owned(s,p),pairs=GROUPS.filter(g=>Finance.full(s,p.id,g.id)).length;
   const d=document.createElement('details');d.open=active===p.id;
   d.className='pl'+(p===s.players[s.turn]?' turn':'')+(p.bankrupt?' dead':'');d.style.borderColor=p.color;
   const summary=document.createElement('summary');
   const flags=[p.bot?'Bot':p.id===App.myId?'You':p.connected?'Online':'Away',p.jail?'Drunk tank':'',p.jailCards?'Cop cousin':'',all.length+(all.length===1?' street':' streets'),pairs+(pairs===1?' pair':' pairs'),p.loan?'Loan '+kr(p.loan):''].filter(Boolean);
   summary.innerHTML='<div class="top"><b>'+esc(p.name)+'</b><b>'+(p.bankrupt?'OUT':kr(p.money))+'</b></div><div class="sub">'+flags.join(' · ')+'</div>';
   summary.onclick=()=>{active=d.open?null:p.id;for(const other of list.children)if(other!==d)other.open=false};
   const meta=document.createElement('div');meta.className='row spread equity';
   meta.textContent='Net worth '+kr(p.bankrupt?0:worth(s,p));
   if(p.id!==App.myId&&!p.bankrupt&&(p.connected||p.bot)&&!s.players.find(x=>x.id===App.myId)?.bankrupt&&s.phase==='playing'){
    meta.append(button('Trade',()=>{closePanel();Market.tradeTo(p.id)},'turq small'))
   }
   const grid=document.createElement('div');grid.className='portfolio'+(p.id===App.myId?'':' publicRecord');
   for(const i of all){
    const q=SQUARES[i],pr=s.props[i],full=sameGroup(s,i,p.id);
    const b=button('',()=>{closePanel();inspectSquare(i)});
    b.style.setProperty('--band',GROUPS[q.group-1].color);
    b.innerHTML='<b>'+esc(q.name)+'</b><small>'+(pr.mortgaged?'Mortgaged':BUILDINGS[pr.level]+(full?' · Pair':''))+'</small><strong>Rent '+kr(rent(s,i))+'</strong>';grid.append(b)
   }
   if(!all.length)grid.textContent=p.bankrupt?'Estate closed':'No streets yet';
   d.append(summary,meta,grid);return d
  });
  list.replaceChildren(...entries);list.scrollTop=top
 }
 function transfers(s,prev){
  if(!prev||s.phase!=='playing'||prev.phase!=='playing')return;
  const changes=s.players.map((p,i)=>{
   const start=prev.players.find(q=>q.id===p.id)?.money??p.money;
   const box=$('heads').children[i];
   return {p,box,start,delta:p.money-start}
  }).filter(c=>c.delta);
  const sales=Object.keys(s.props).filter(k=>s.props[k].owner!==prev.props[k]?.owner);
  if(!changes.length&&!sales.length)return;
  const at=c=>{const r=c.box.getBoundingClientRect();return [r.left+r.width*.5,r.bottom+6]};
  const bank=[innerWidth*.50,innerHeight*.59];
  const losers=changes.filter(c=>c.delta<0),winners=changes.filter(c=>c.delta>0);
  const senders=losers.length>1?losers:winners.length?winners:losers;
  const quiet=Director.background(s)&&!changes.some(c=>c.p.id===App.myId)&&!sales.some(i=>s.props[i].owner===App.myId);
  if(!quiet)fx('cash');
  for(const c of changes){
   if(c.p.bankrupt)continue;
   if(c.delta>0)play(c.p.id,'victory',true);
   else if(winners.length||s.challenge?.result==='fail')play(c.p.id,'cry',true);
   if(reduced())continue;
   const counter=c.box.querySelector('.balance b');
   const begin=performance.now();
   // Keep the settled balance accessible throughout the animation.
   counter.setAttribute('aria-label',kr(c.p.money));
   function count(t){
    if(!counter.isConnected)return;
    const phase=Math.max(0,(t-begin)/720);
    if(phase>=1){counter.textContent=kr(c.p.money);return}
    counter.textContent=kr(Math.round(c.start+c.delta*(1-(1-phase)**3)));
    requestAnimationFrame(count)
   }
   count(begin)
  }
  if(quiet||reduced())return;
  for(const c of senders){
   const src=c.delta<0?c:losers[0],dst=c.delta>0?c:winners[0];
   for(let n=0;n<3;n++)fly(src?at(src):bank,dst?at(dst):bank,'kr',n)
  }
  for(const k of sales){
   if(s.props[k].owner===App.myId)continue;
   const src=prev.props[k]?.owner,dst=s.props[k].owner;
   const find=pid=>[...$('heads').children].find(box=>box.dataset.id===pid);
   if(find(dst))fly(find(src)?at({box:find(src)}):bank,at({box:find(dst)}),'◆',2,GROUPS[SQUARES[k].group-1].color)
  }
 }
 function fly(a,b,title,n,band){
  const el=document.createElement('b');el.className='paperCash'+(band?' paperTitle':'');
  if(band)el.style.borderTopColor=band;
  el.textContent=title;document.body.append(el);
  const frame=(x,y,r,k,opacity)=>({transform:'translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+r+'deg) scale('+k+')',opacity});
  const arc=Math.min(innerHeight*.36,120+Math.abs(a[0]-b[0])*.08);
  const move=el.animate([frame(...a,-15,0,0),frame((a[0]+b[0])*.5+n*9,Math.max(arc,(a[1]+b[1])*.5),15-n*11,1,1),frame(...b,24,.5,0)],{duration:band?1040:690,delay:n*85,easing:'ease-in-out'});
  move.onfinish=move.oncancel=()=>el.remove()
 }
 return {init,relay,play,pose,badges,roster,portfolio,transfers,update,toggle,hide,get isOpen(){return !choices.hidden}};
})();
