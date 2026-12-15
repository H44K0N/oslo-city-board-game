'use strict';
// This HUD belongs to one browser. It cannot advance a turn, choose dice or
// send a camera position to the host.
const TurnView=(()=>{
 const faces=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
 let view,actor,roll,watch,draw,back,portraitKey;
 function init(){
  view=$('controls');actor=$('roller');roll=$('smallRoll');watch=$('watch');draw=$('remoteDraw');
  watch.onclick=()=>Director.watch();
  back=document.createElement('button');back.id='backToTurn';back.hidden=true;
  back.onclick=()=>{Market.backToBoard();closePanel();StreetCards.close();$('inspect').hidden=true;back.hidden=true};
  document.body.append(back)
 }
 function sync(s){
  const p=s.players[s.turn],mine=p.id===App.myId,live=s.phase==='playing';
  view.dataset.view=mine?'mine':Director.watching?'watch':'remote';
  view.style.setProperty('--actor',p.color);
  actor.hidden=mine||!live;watch.hidden=mine||!live;
  roll.hidden=true;draw.hidden=true;
  if(!live){back.hidden=true;return}
  if(!mine){
   const key=JSON.stringify([p.id,p.color,p.look]);
   if(key!==portraitKey){actor.replaceChildren(avatar(p));portraitKey=key}
   const watching=Director.watching;
   watch.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+
    (watching?'<path d="M4 12h16M11 5l-7 7 7 7"/>':'<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.5"/>')+
    '</svg><span>'+(watching?'Back to me':'Watch')+'</span>';
   watch.setAttribute('aria-pressed',String(watching));
   watch.title=watching?'Return to my pawn (W)':'Follow the active player, including their throws (W)';
   watch.setAttribute('aria-label',watching?'Back to me':'Watch '+p.name+' and follow the turn')
  }
 }
 function die(value){
  const el=document.createElement('i');el.className='miniDie';el.setAttribute('aria-hidden','true');
  for(const index of faces[value]){
   const dot=document.createElement('b');dot.style.gridArea=(1+Math.floor(index/3))+' / '+(1+index%3);el.append(dot)
  }
  return el
 }
 function total(s){
  if(!Director.background(s)||!s.travel||s.travel.id!==s.players[s.turn].id)return;
  const [a,b]=s.dice,signature=s.travel.seq+'/'+a+'/'+b;
  roll.hidden=false;
  if(roll.dataset.roll===signature)return;
  roll.dataset.roll=signature;
  const sum=document.createElement('strong');sum.textContent=a+b;
  roll.setAttribute('aria-label',a+' + '+b+' = '+(a+b));
  roll.replaceChildren(die(a),die(b),sum)
 }
 function mover(s){
  const p=s.players[s.turn];
  $('turnInfo').textContent=p.id===App.myId?'Your turn':p.name+'’s turn';
  return p
 }
 function moving(s,cue){
  const p=mover(s),detail=$('context'),ready=cue.leg>=0||cue.revealed;
  const end=cue.leg>=0?cue.to:s.travel?.legs[0]?.to;
  if(ready)total(s);else roll.hidden=true;
  const destination=ready&&end!=null?SQUARES[end].name:'';
  draw.hidden=true;
  $('cardBox').classList.add('hidden');
  if(cue.kind==='draw'&&s.card){
   const c=s.card;
   detail.textContent=c.title+' · '+c.result;
   if(draw.dataset.seq!==String(s.rollSeq)){
    draw.dataset.seq=s.rollSeq;
    const art=document.createElement('span');art.innerHTML=PaperArt.event(c.art);
    const copy=document.createElement('div'),title=document.createElement('b'),story=document.createElement('div');
    title.textContent=p.name+' drew '+c.title;story.textContent=c.text;
    copy.append(title,story);draw.replaceChildren(art,copy)
   }
   draw.hidden=false;return
  }
  if(!ready)detail.textContent='Rolling the dice…';
  else if(!destination)detail.textContent=s.debt?'Bail due':'Staying in the Drunk Tank';
  else if(cue.leg>0&&s.card)detail.textContent=s.card.result;
  else detail.textContent=(cue.leg<0?'Rolled '+(s.dice[0]+s.dice[1])+' → ':cue.remaining?'Heading to ':'Landed on ')+
     destination+(cue.remaining?' · '+cue.remaining+' left':'')
 }
 function decision(s){
  const p=mover(s),q=SQUARES[p.pos],name=id=>s.players.find(t=>t.id===id)?.name||'Player';
  let text;
  total(s);
  if(s.decision==='debt')text=name(s.debt.pid)+' owes '+kr(s.debt.amount);
  else if(s.decision==='bankruptcy')text=name(s.bankruptcy.pid)+' went bankrupt';
  else if(s.decision==='auction')text=s.auction.leader?name(s.auction.leader)+' leads · '+kr(s.auction.bid):'Auction open';
  else if(!p.connected&&!p.bot)text='Reconnecting…';
  else if(s.decision==='roll')text=p.jail?'Trying for doubles':s.doubles?'Doubles · Rolling again':p.bot?'Thinking…':'Waiting for a roll';
  else if(s.decision==='buy')text='Buy for '+kr(q.price)+' or auction';
  else if(s.decision==='build')text='Choosing an upgrade';
  else if(s.decision==='challenge')text='Dodging '+kr(s.challenge.rent)+' rent · '+name(s.challenge.owner);
  else {
   const delta=s.landing?.amount||0;
   const result=App.receipt||(s.challenge?.result?(s.challenge.paid?'Paid '+kr(s.challenge.paid):'Escaped rent'):
    p.jail?'In the Drunk Tank':s.card?.result|| (delta?(delta>0?'+':'−')+kr(Math.abs(delta)):
    q.type==='jail'?'Just visiting':q.group&&s.props[p.pos]?.owner===p.id?'Own street':q.name));
   text=result+' · '+handoff(s)
  }
  $('context').textContent=text
 }
 function tick(s,seconds){
  const needed=Director.isLocal(s)&&!App.animating&&['roll','build','buy'].includes(s.decision)&&
    (!$('panel').classList.contains('hidden')||Market.isOpen&&!Market.required);
  back.hidden=!needed;
  if(needed){
   const caption='Your turn · '+seconds+'s   Back to board →';
   if(back.textContent!==caption)back.textContent=caption
  }
 }
 function start(s,prev){
  if(s.phase!=='playing'||!Director.isLocal(s)||s.decision!=='roll'||!prev||prev.phase!=='playing')return;
  if(prev.players[prev.turn]?.id===App.myId&&prev.decision==='roll')return;
  fx('myTurn');
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
   view.animate([{outlineOffset:'1px',outline:'4px solid #ffcd38'},{outlineOffset:'10px',outline:'1px solid #ffcd3800'}],{duration:840})
 }
 return {init,sync,moving,decision,tick,start}
})();

function refreshWatch(){
 const s=App.S;
 if(s?.phase!=='playing')return;
 renderCenter(s);clock();
 if(s.decision==='bankruptcy'&&!App.animating)Ending.render(s)
}
