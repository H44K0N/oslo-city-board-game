'use strict';
// Presentation only. Work from the two *displayed* snapshots, so neither a
// bill nor the balance it leaves behind can reveal an unfinished roll.
const Cash = (() => {
  const paper = [
    [1000,'#cba6ea'], [500,'#ffb464'], [200,'#7acff1'], [100,'#f48e94'], [50,'#8bd9a1']
  ];
  const brass = '#ffce5b', ink = '#191829';
  const tint = n => paper.find(([value]) => n >= value)?.[1] || brass;
  const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));

  // Small payments show each note. Bundle repeated notes on large payments.
  // The loose change covers odd kroner from auctions, trades and event rates.
  function notes(total) {
    const pack=[];
    let left=total;
    for(const [value] of paper) {
      const count=Math.floor(left/value);
      if(count)pack.push({value,count});
      left-=value*count;
    }
    if(left)pack.push({value:left,count:1});
    if(pack.reduce((n,p)=>n+p.count,0)>4)return pack;
    return pack.flatMap(p=>Array.from({length:p.count},()=>({value:p.value,count:1})));
  }

  // A sale or emergency loan can settle a bill in the very same snapshot.
  // Extract the host's actual payment before distributing any net change.
  // A null endpoint is the bank. No transfer is inferred from an unpaid bill.
  function plan(s,prev) {
    const legs=[],net=new Map();
    for(const p of s.players){
      const old=prev.players.find(o=>o.id===p.id);
      net.set(p.id,p.money-(old?.money??p.money));
    }
    const pay=(from,to,amount,lot=null)=>{
      if(!(amount>0))return;
      legs.push({from,to,amount,lot});
      if(from!=null)net.set(from,net.get(from)+amount);
      if(to!=null)net.set(to,net.get(to)-amount);
    };
    const c=s.challenge,bill=prev.debt;
    if(c?.paid && (c.id!==prev.challenge?.id||!prev.challenge?.paid)) {
      pay(c.victim,c.owner,c.paid,c.idx);
    } else if(bill && bill.id!==s.debt?.id) {
      const paid=bill.amount-(s.bankruptcy?.short||0);
      if(bill.recipients?.length) {
        const n=bill.recipients.length;
        bill.recipients.forEach((id,i)=>pay(bill.pid,id,Math.floor(paid/n)+Number(i<paid%n)));
      } else pay(bill.pid,bill.to,paid);
    }
    if(s.travel?.income && s.rollSeq!==prev.rollSeq)pay(null,s.travel.id,s.travel.income);
    // A trade exchanges one cash amount. Group cards can pay in either
    // direction, including a mix of immediate and still outstanding payments.
    for(const [from,balance] of net) {
      if(balance>=0)continue;
      for(const [to,due] of net) {
        if(due>0)pay(from,to,Math.min(due,-net.get(from)));
        if(!net.get(from))break;
      }
    }
    for(const [id,n] of net) {
      if(n>0)pay(null,id,n);
      if(n<0)pay(id,null,-n);
    }
    return legs;
  }

  function height(stack,n) {
    stack.hidden=!n;
    stack.style.setProperty('--bundle',tint(n));
    stack.style.setProperty('--depth',clamp(Math.round(Math.sqrt(n/15000)*10),1,13)+'px');
  }
  function stack(p,box) {
    if(p.bankrupt)return;
    const el=document.createElement('span');
    el.className='walletStack';el.setAttribute('aria-hidden','true');
    height(el,p.money);
    box.querySelector('.balance').append(el);
  }
  function balance(box,p,start,animate) {
    const label=box.querySelector('.balance b'),pile=box.querySelector('.walletStack');
    const delta=p.money-start;
    if(!delta||p.bankrupt)return;
    const tag=document.createElement('span');
    tag.className='difference'+(delta>0?' credit':'');
    tag.textContent=(delta>0?'+':'−')+kr(Math.abs(delta));
    box.append(tag); setTimeout(()=>tag.remove(),1750);
    if(!animate)return;
    label.setAttribute('aria-label',kr(p.money));
    const begin=performance.now(),delay=delta>0?300:0,ms=delta>0?470:620;
    function frame(now) {
      // A re-render always creates a new seat with the authoritative balance.
      if(!label.isConnected)return;
      const t=clamp((now-begin-delay)/ms,0,1);
      const n=Math.round(start+delta*t*(2-t));
      label.textContent=kr(n);height(pile,n);
      if(t<1)requestAnimationFrame(frame);
    }
    frame(begin);
  }

  // A deliberately crooked Oslo note, with Due-Dag instead of a real seal.
  function money({value,count,envelope}) {
    const el=document.createElement('canvas'),g=el.getContext('2d');
    el.className='osloNote';el.setAttribute('aria-hidden','true');
    el.dataset.amount=value*count;el.width=300;el.height=162;g.scale(2,2);
    g.lineJoin='round';g.textAlign='center';g.fillStyle=ink;
    if(envelope){
      // A multi-seat bill sends one pay envelope per player, not a swarm of
      // overlapping notes. The number on the envelope is the exact subtotal.
      el.classList.add('payEnvelope');
      g.fillStyle='#ffdfa0';g.strokeStyle=ink;g.lineWidth=4;
      g.fillRect(12,6,126,68);g.strokeRect(12,6,126,68);
      g.beginPath();g.moveTo(12,6);g.lineTo(75,37);g.lineTo(138,6);g.stroke();
      g.fillStyle=ink;g.font='28px Impact, sans-serif';g.fillText(kr(value),75,64,100);
      return el;
    }
    if(value<50){
      for(let i=value>20?1:0;i>=0;i--){
        const x=75+i*12,y=36+i*8;
        g.strokeStyle=ink;g.lineWidth=3;
        g.fillStyle=value<10?'#d6e3eb':brass;
        g.beginPath();g.arc(x,y,31,0,Math.PI*2);g.fill();g.stroke();
        g.lineWidth=1.5;g.strokeStyle='#765632';
        g.beginPath();g.arc(x,y,26,0,Math.PI*2);g.stroke();
      }
      g.fillStyle=ink;g.font='26px Impact, sans-serif';g.fillText(value+' kr',75,44,48);
      return el;
    }
    const colour=tint(value);
    const outline=new Path2D('M5 6L56 3 63 5 143 3 145 65 85 67 72 65 4 68Z');
    g.strokeStyle=ink;g.lineWidth=3.7;
    if(count>1){
      g.save();g.translate(0,9);g.fillStyle='#fff3ce';g.fill(outline);g.stroke(outline);g.restore();
    }
    g.fillStyle=colour;g.fill(outline);g.stroke(outline);
    g.lineWidth=1.3;g.strokeStyle='#1918299e';g.strokeRect(11,10,127,51);
    g.save();g.beginPath();g.arc(37,35,22,0,2*Math.PI);
    g.fillStyle='#fff5d9';g.fill();g.stroke();g.clip();
    g.translate(15,14);g.scale(.45,.45);drawDag(g,0,false);g.restore();
    g.fillStyle=ink;g.font='bold 10px Arial, sans-serif';
    g.fillText('OSLO  •  KR',98,22);
    g.font='34px Impact, sans-serif';g.fillText(value,98,54,68);
    if(count>1){
      g.fillStyle='#fff5d9';g.fillRect(12,45,48,26);g.strokeStyle=ink;g.lineWidth=2;g.strokeRect(12,45,48,26);
      g.fillStyle=ink;g.font='20px Impact, sans-serif';g.fillText('×'+count,36,65,44);
    }
    return el;
  }
  function center(el){
    const r=el?.getBoundingClientRect();
    if(!r?.width||!r.height)return null;
    const x=r.left+r.width*.5,y=r.top+r.height*.5;
    return x>0&&x<innerWidth&&y>0&&y<innerHeight?{x,y}:null;
  }
  function fly(note,a,b,i,duration,delay,stage) {
    const el=money(note);
    if(stage)el.classList.add('stageNote');
    document.body.append(el);
    const d=b.x-a.x,span=Math.min(135,innerHeight*.19),side=i%2?1:-1;
    const x=clamp((a.x+b.x)/2+side*(Math.abs(d)<180?34:16),70,innerWidth-70);
    // An arc below the seat rail, or above the two avatars on the result sheet.
    const y=clamp((a.y+b.y)/2+(stage?-span:Math.min(span,40+Math.abs(d)*.42)),120,innerHeight-80);
    const frame=(x,y,r,k,opacity)=>({transform:'translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+r+'deg) scale('+k+')',opacity});
    const frames=[frame(a.x,a.y,side*28,.24,0),
      frame(.4*a.x+.6*x,.3*a.y+.7*y,side*14,.82,1),
      frame(x,y,-4*side,1,1),frame(.4*b.x+.6*x,.4*b.y+.6*y,-side*15,.86,.95),
      frame(b.x,b.y,-side*30,.25,0)];
    const anim=el.animate(frames,{duration,delay,easing:'ease-in-out'});
    anim.onfinish=anim.oncancel=()=>el.remove();
  }
  function show(s,prev,legs,animate){
    if(document.hidden||App.S!==s||Ending.active)return;
    const mine=App.myId, first=legs.find(t=>t.lot!=null)||legs[0];
    const buy=Object.keys(s.props).find(i=>!prev.props[i]&&s.props[i].owner===first.from);
    const payment=first.lot!=null,receiving=first.to===mine;
    const stage=$('stage'), cast=stage.querySelectorAll('.rentCast');
    const result=payment&&!stage.classList.contains('hidden')&&cast.length===2;
    const modal=Market.isOpen||!$('panel').classList.contains('hidden');
    const pack=legs.length>2?
      legs.map(t=>({t,note:{value:t.amount,count:1,envelope:true}})):
      legs.flatMap(t=>notes(t.amount).map(note=>({t,note})));
    const spread=Math.min(buy!=null?310:420,125*(pack.length-1));
    const gap=spread/Math.max(1,pack.length-1);
    // The stamp and board flag have a shared 900 ms impact point.
    const duration=buy!=null?900-spread:Math.min(820,520+Math.round(Math.sqrt(first.amount)*4.5));
    const ms=duration+spread;
    const receipt=receiving&&payment?StreetCards.rentReceipt(first.lot,first.amount,animate?ms:0):null;
    const kind=buy!=null?'buy':receiving?'receive':payment?'rent':'spend';
    if(!modal||legs.some(t=>t.from===mine||t.to===mine))fx('cash',{kind,amount:first.amount,ms,count:pack.length,gap});
    if(result) {
      // The payer's HUD sits behind the challenge stage until it closes.
      [first.from,first.to].forEach((id,i)=>{
        const p=s.players.find(q=>q.id===id),tag=cast[i].querySelector('b');
        if(tag&&p)tag.textContent+=' · '+kr(p.money)+(i?' now':' left');
      });
    }
    if(!animate||(!result&&!stage.classList.contains('hidden')))return;
    if(modal){
      // Keep dialogs usable. Only pulse the cash field on the sheet in use.
      const market=$('market');
      const field=Market.isOpen&&market.querySelector(market.dataset.mode==='debt'?
        '.mStats > div:nth-child(2) b':'.mWho b, .mStats > div:first-child b');
      if(field&&legs.some(t=>t.from===mine||t.to===mine))
        field.animate([{background:receiving?'#78edc5':'#ffba87'},{background:'transparent'}],{duration:ms});
      return;
    }
    const heads=new Map([...$('heads').children].map(box=>[box.dataset.id,center(box.querySelector('.balance'))]));
    const idx=buy==null?s.players[s.turn].pos:Number(buy);
    const [x,y,z]=OsloCity.project(idx);
    const board=z>0&&x>65&&x<innerWidth-65&&y>125&&y<innerHeight-106?
      {x,y}:{x:innerWidth*.5,y:innerHeight*.58};
    const src=result&&center(cast[0]),dst=result&&center(cast[1]);
    pack.forEach(({t,note},i)=>{
      const a=src||heads.get(t.from)||board;
      const b=dst||(t.lot!=null&&receipt)||heads.get(t.to)||board;
      fly(note,a,b,i,duration,gap*i,result);
    });
  }
  function transfers(s,prev) {
    if(!prev||s.phase!=='playing'||prev.phase!=='playing'||App.animating)return;
    const mine=App.myId,actor=s.players[s.turn].id;
    const legs=plan(s,prev).filter(t=>t.from===mine||t.to===mine||
      (!Director.background(s)&&(t.from===actor||t.to===actor)));
    if(!legs.length)return;
    const animate=!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!!document.body.animate;
    for(const box of $('heads').children){
      const id=box.dataset.id;
      if(!legs.some(t=>t.from===id||t.to===id))continue;
      const p=s.players.find(q=>q.id===id),old=prev.players.find(q=>q.id===id);
      if(p&&old)balance(box,p,old.money,animate);
    }
    // The market and challenge sheets render later in this same host update.
    queueMicrotask(()=>show(s,prev,legs,animate));
  }
  return {stack,transfers,notes,plan};
})();
