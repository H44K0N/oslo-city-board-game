'use strict';

// All prices and outcomes come from the host engine. Keep only the unfinished
// offer and the player's current selection here, never a second game state.
const Market = (() => {
  let dock, dialog, title, content, timer, inbox, mode='', forced='', roundId, focusBefore;
  let draft, selected, confirm, customBid='', tradeMessage='', lastBid, busy=false;
  let busyTimer, noticeTimer, invite, openRound, returnTo, lastTerms, lastAccess, previousOffers;
  const mine = s => player(s, App.myId);
  const player = (s,id) => s.players.find(p => p.id === id);
  const owned = (s,id) => SQUARES.filter(q => s.props[q.idx]?.owner === id);
  const tint = q => GROUPS.find(g => g.id === q.group).color;
  const group = q => GROUPS.find(g => g.id === q.group).name;
  const peer = t => t.from === App.myId ? t.to : t.from;
  const trades = s => (s.trades || []).filter(t => t.to === App.myId || t.from === App.myId);
  const tradeWith = (s,id) => trades(s).find(t => peer(t) === id);
  const others = s => s.players.filter(p => p.id !== App.myId && !p.bankrupt);
  const now = () => Date.now() + (App.skew || 0);
  const canEdit = () => !App.animating && Finance.canManage(App.S,App.myId,now());
  const canAccept = () => !App.animating && Finance.canSettle(App.S,now(),draft && tradeWith(App.S,draft.to));
  // The board hides any unrevealed result, but offers are live throughout the walk.
  const view = s => App.animating ? {...displayState(s),trades:s.trades} : s;
  const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + kr(Math.abs(n));
  const seatName = p => p.id === App.myId ? 'You' : esc(p.name);

  const svg = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
  const tradeIcon = svg('M3 7h17m-5-5 5 5-5 5M21 17H4m5-5-5 5 5 5');
  const bankIcon = svg('M2 8 12 2l10 6H2zM5 11v7m7-7v7m7-7v7M2 21h20');
  const action = (cmd,text,css='',disabled=false) =>
    '<button type="button" data-do="'+cmd+'" class="small '+css+'"'+(disabled?' disabled':'')+'>'+text+'</button>';
  const moneyInput = (id,amount,label) => '<label class="mCash"><span>'+label+'</span><input id="'+id+
    '" type="number" min="0" step="1" autocomplete="off" placeholder="0" value="'+esc(amount || '')+'"> kr</label>';
  const metric = (label,value,css='') => '<div class="'+css+'"><small>'+label+'</small><b>'+value+'</b></div>';
  const frame = (label,p) => '<div class="mWho" style="--color:'+p.color+'"><span>'+label+'</span><b>'+kr(p.money)+'</b></div>';

  function init() {
    if (dock) return;
    document.body.insertAdjacentHTML('beforeend',
      '<button id="auctionInvite" class="in-game" aria-haspopup="dialog" hidden></button>'+
      '<div id="marketDock" class="in-game">'+
        '<button id="tradeBtn" title="Trade streets and cash (T)" aria-haspopup="dialog">'+tradeIcon+'<span>Trade</span><kbd>T</kbd></button>'+
        '<button id="bankBtn" title="Sell, mortgage or redeem property (B)" aria-haspopup="dialog">'+bankIcon+'Bank<kbd>B</kbd></button>'+
        '<button id="marketInbox" hidden aria-live="polite"></button></div>'+
      '<section id="market" hidden><article class="sheet" role="dialog" aria-modal="true" aria-labelledby="marketTitle" tabindex="-1">'+
        '<header><h2 id="marketTitle"></h2><span id="marketTime"></span>'+
        '<button id="marketClose" aria-label="Back to the board">'+icon('x')+'</button></header>'+
        '<div id="marketContent"></div></article></section>');
    dock=$('marketDock'); dialog=$('market'); content=$('marketContent'); title=$('marketTitle');
    timer=$('marketTime'); inbox=$('marketInbox');
    invite=$('auctionInvite');
    invite.onclick=()=>{ if (!invite.hidden) open('auction'); };
    $('tradeBtn').onclick=()=>tradeTo();
    $('bankBtn').onclick=()=>open('bank');
    inbox.onclick=()=>tradeTo();
    $('marketClose').onclick=close;
    dialog.addEventListener('click', e => {
      if (e.target === dialog) return close();
      const b=e.target.closest('button[data-do]');
      if (!b || b.disabled || busy) return;
      fx('click');
      handle(b.dataset.do);
    });
    dialog.addEventListener('input', e => {
      const input=e.target;
      if (input.id === 'marketCustom') {
        customBid=input.value;
        validateBid(App.S);
      } else if (input.id==='marketGive' || input.id==='marketTake') {
        draft[input.id==='marketGive'?'giveCash':'takeCash']=input.value;
        tradeMessage='';
        preview(view(App.S));
      }
    });
    dialog.addEventListener('change', e => {
      if (e.target.id==='marketPartner') tradeTo(e.target.value);
    });
    addEventListener('keydown',keys,true);
  }

  function keys(e) {
    if (!App.S || App.S.phase!=='playing' || e.ctrlKey || e.metaKey || e.altKey ||
        !$('stage').classList.contains('hidden') || !$('panel').classList.contains('hidden')) return;
    if (!invite.hidden && !e.repeat && e.key.toLowerCase()==='a' && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) {
      e.preventDefault();e.stopPropagation();invite.click();return;
    }
    if (!mode) {
      if (dock.hidden || e.repeat || e.target.id!=='zoom' && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key.toLowerCase()==='t') tradeTo();
      else if (e.key.toLowerCase()==='b') open('bank');
      return;
    }
    if (e.key==='Escape') {
      e.preventDefault(); e.stopPropagation();
      if (confirm) { confirm=null; draw(App.S); }
      else close();
    }
    if (e.key==='Enter' && e.target.id==='marketCustom') {
      e.preventDefault(); if (!e.repeat) $('marketBid')?.click();
    }
    if (e.key!=='Tab') return;
    const els=[...dialog.querySelectorAll('button:enabled,input:enabled,select:enabled')].filter(el=>el.getClientRects().length);
    if (!els.length) { e.preventDefault(); return; }
    const i=els.indexOf(document.activeElement);
    if (i<0 || (e.shiftKey ? i===0 : i===els.length-1)) {
      e.preventDefault(); els[e.shiftKey?els.length-1:0].focus();
    }
  }

  function open(next) {
    if (forced || App.S?.phase!=='playing' || !mine(App.S) || mine(App.S).bankrupt ||
        App.S.bankruptcy?.pid===App.myId) return;
    if (next==='auction') {
      if (!App.S.auction || invite.hidden) return;
      returnTo=mode?{mode,selected,focus:document.activeElement?.id}:null;
    }
    closePanel(); $('inspect').hidden=true;
    if (!mode) focusBefore=document.activeElement;
    mode=next; selected=null; confirm=null;
    draw(App.S);
  }
  function close() {
    if (forced) return;
    if (mode==='auction' && returnTo && App.S?.phase==='playing' && !mine(App.S)?.bankrupt && App.S.bankruptcy?.pid!==App.myId) {
      const resume=returnTo;
      ({mode,selected}=resume);returnTo=null;confirm=null;
      if (mode!=='trade' || others(App.S).some(p=>p.id===draft?.to)) {
        draw(App.S);
        if (resume.focus && content.contains($(resume.focus))) $(resume.focus).focus({preventScroll:true});
        return;
      }
    }
    returnTo=null;
    mode=''; dialog.hidden=true; dock.hidden=App.S?.phase!=='playing' || !!mine(App.S)?.bankrupt;
    confirm=null; selected=null;
    if (focusBefore?.isConnected) focusBefore.focus({preventScroll:true});
    focusBefore=null;
    auctionPrompt(App.S);
  }
  function auctionPrompt(s) {
    // This is the return button after a player minimizes a shared auction.
    const a=s?.auction,me=s&&mine(s);
    invite.hidden=!a || App.animating || s.phase!=='playing' || s.decision!=='auction' ||
      !me || me.bankrupt || mode==='auction';
    if (invite.hidden) return;
    const parent=mode?dialog.querySelector('header'):document.body;
    if (invite.parentElement!==parent) parent.insertBefore(invite,mode?$('marketClose'):null);
    const left=Math.max(0,Math.ceil((s.deadline-now())/1000));
    const amount=a.leader===me.id?'You lead '+kr(a.bid):a.bid?'Bid '+kr(a.min):'From '+kr(a.min);
    const label='Auction · '+SQUARES[a.idx].name+' · '+amount+' · '+left+'s';
    if (invite.textContent!==label) invite.textContent=label;
    invite.title='Open auction (A)';
    invite.classList.toggle('urgent',left<=4);
  }
  function submit(a) {
    // The host can publish a snapshot synchronously. Latch before send, and
    // release on the next snapshot or an unacknowledged guest action.
    if (busy) return;
    busy=true;
    clearTimeout(busyTimer);
    busyTimer=setTimeout(()=>{
      if (!busy) return;
      busy=false;
      if (mode==='trade') tradeMessage='No confirmation yet. Check the offer before sending again.';
      if (mode) draw(App.S);
      if (mode==='bank') $('marketNote').textContent='No confirmation yet. Check your balance and street before trying again.';
    },1600);
    send(a);
  }

  function notice(text) {
    clearTimeout(noticeTimer);
    inbox.textContent=text; inbox.hidden=false;
    noticeTimer=setTimeout(()=>{ inbox.hidden=true; },4300);
  }

  function render(s,prev) {
    if (!dock) return;
    busy=false;
    const me=mine(s);
    const active=s.phase==='playing' && !!me;
    const visible=active && !App.animating;
    const auction=visible && s.decision==='auction' && s.auction;
    if (!s.auction) openRound=null;
    const next=visible && !me.bankrupt && s.decision==='debt' && s.debt?.pid===me.id ? 'debt' : '';
    const blocked=!active || visible && ((s.decision==='challenge' && s.challenge?.victim===me.id) || s.bankruptcy?.pid===me.id);
    const round=next ? s[next].id : null;
    if (forced!==next || roundId!==round || blocked || (me?.bankrupt && !next) ||
        (mode==='auction' && !auction)) {
      roundId=round;
      forced=next || '';
      if (!forced) {
        if (blocked || me?.bankrupt) returnTo=null;
        close();
      }
      else {
        mode=forced; confirm=null; selected=null; returnTo=null;
        closePanel(); $('inspect').hidden=true;
      }
    }
    dock.hidden=blocked || !!forced || me?.bankrupt || !!mode;
    auctionPrompt(s);
    if (!active) {previousOffers=null;return;}
    // Arrival compares the board against the start of a roll. The market
    // may already have handled several offers during that same animation.
    const prior=previousOffers || trades(prev || {});
    previousOffers=trades(s);
    if (!me.bankrupt) {
      const incoming=previousOffers.filter(t=>t.to===me.id);
      $('tradeBtn').classList.toggle('invited',!!incoming.length);
      $('tradeBtn').querySelector('span').textContent=incoming.length?'Trade ('+incoming.length+')':'Trade';
      const received=incoming.find(t=>!prior.some(old=>old.id===t.id));
      if (received) { notice('Offer from '+player(s,received.from).name+'  →'); fx('land'); }
      const gone=prior.find(t=>!tradeWith(s,peer(t)));
      if (gone) {
        const sold=gone.give.every(i=>s.props[i]?.owner===gone.to) && gone.take.every(i=>s.props[i]?.owner===gone.from);
        const changed=[...gone.give,...gone.take].some(i=>s.props[i]?.mortgaged || s.props[i]?.level!==gone.levels?.[i]) ||
          gone.give.some(i=>s.props[i]?.owner!==gone.from) || gone.take.some(i=>s.props[i]?.owner!==gone.to) ||
          gone.giveCash>player(s,gone.from).money || gone.takeCash>player(s,gone.to).money;
        const msg=sold?'Trade complete':gone.expiresAt<=now()?'Offer expired':changed?'Offer closed after a deed or balance changed':'Offer closed';
        if (draft?.to===peer(gone)) { draft=blank(peer(gone)); tradeMessage=msg; }
        notice(msg+' · '+player(s,peer(gone)).name);
      }
    }
    if (mode==='bank' && !canEdit()) confirm=null;
    if (mode==='trade' && !others(s).some(p=>p.id===draft?.to)) {
      const p=others(s)[0];
      if (!p) return close();
      draft=blank(p.id);
    }
    // The host may announce an unaffordable street before the dice have
    // settled. Open exactly once per round, after each screen's arrival.
    // A new bid or a deadline extension must never undo a local minimize.
    if (auction && auction.id!==openRound && !me.bankrupt && !blocked) {
      openRound=auction.id;customBid='';lastBid=null;
      fx('gavel');
      open('auction');
      return;
    }
    if (mode==='trade' && lastTerms===termsKey(view(s))) {
      // Background moves must not rebuild focused cash inputs.
      preview(view(s)); clock();
    } else if (mode) draw(s);
  }

  function termsKey(s) {
    const involved=id=>id===App.myId || id===draft.to;
    const lots=Object.entries(s.props).filter(([,p])=>involved(p.owner));
    return JSON.stringify([s.players.map(p=>[p.id,involved(p.id)?p.money:null,p.bankrupt,p.connected]),
      lots,s.cityEvent?.group,s.cityEvent?.percent,trades(s),draft.to]);
  }

  function draw(s) {
    const opening=dialog.hidden || dialog.dataset.mode!==mode;
    const old=document.activeElement;
    const scroll=[...content.querySelectorAll('.mList')].map(el=>el.scrollTop);
    dialog.dataset.mode=mode; dialog.hidden=false; dock.hidden=true;
    $('marketClose').hidden=!!forced;
    const closeLabel=mode==='auction'?'Minimize auction (Esc)':'Back to the board';
    $('marketClose').setAttribute('aria-label',closeLabel);
    $('marketClose').title=closeLabel;
    const display=view(s);
    lastAccess=mode==='bank'?canEdit():canAccept();
    if (mode==='auction') auction(s);
    else if (mode==='trade') {trade(display);lastTerms=termsKey(display);}
    else assets(display);
    clock();
    if (opening) dialog.firstElementChild.focus({preventScroll:true});
    else {
      content.querySelectorAll('.mList').forEach((el,i)=>{el.scrollTop=scroll[i] || 0;});
      if (old && !old.isConnected) {
        const next=old.id?$(old.id):[...content.querySelectorAll('button[data-do]')].find(b=>b.dataset.do===old.dataset.do);
        next?.focus({preventScroll:true});
      }
    }
    content.querySelector('.mAssets .mLot[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});
  }

  function clock() {
    if (!App.S || !invite) return;
    const s=App.S;
    auctionPrompt(s);
    if (!mode) return;
    if (mode==='bank' && lastAccess!==canEdit()) {
      if (!canEdit()) confirm=null;
      return draw(s);
    }
    if (mode==='trade' && lastAccess!==canAccept()) {
      lastAccess=canAccept();preview(view(s));
    }
    const offer=mode==='trade' && draft && tradeWith(s,draft.to);
    const deadline=offer?.expiresAt || s.deadline;
    const left=Math.max(0,Math.ceil((deadline-Math.max(now(),offer?0:s.readyAt || 0))/1000));
    const mover=s.players[s.turn];
    const prefix=offer?'Offer · ':forced || mode==='auction'?'':(mover.id===App.myId?'Your turn · ':mover.name+' · ');
    const myTurn=offer && s.players[s.turn].id===App.myId && !App.animating && s.deadline;
    const turnLeft=myTurn ? Math.max(0,Math.ceil((s.deadline-now())/1000)) : null;
    const label=!offer && App.animating ? mover.name+' is rolling' :
      deadline ? (myTurn?'Turn '+turnLeft+'s  ·  ':'')+prefix+left+'s' : '';
    if (timer.textContent!==label) timer.textContent=label;
    const urgent=!!offer || !!forced || mode==='auction' || (!App.animating && mover.id===App.myId);
    timer.classList.toggle('last',urgent && (left<=5 || !!myTurn && turnLeft<=5));
    if ((forced || mode==='auction') && deadline) {
      const duration=s.deadline-s.readyAt;
      dialog.style.setProperty('--remaining',Math.min(100,Math.max(0,(s.deadline-now())/duration*100))+'%');
    }
    if (mode==='debt' && confirm) {
      const button=content.querySelector('[data-do="confirm"]');
      if (button) button.disabled=now()<s.readyAt || !left;
    }
    if (mode==='trade' && offer && !left) {
      $('marketSubmit')?.setAttribute('disabled','');
      $('marketNote').textContent='Offer expired.';
    }
  }

  function bidHint(s) {
    if (s.deadline>=s.auction.limitAt) return 'Final countdown. Bids cannot add more time.';
    const seconds=RESPONSE_MS.extension/1000;
    return `Bids in the last ${seconds}s add ${seconds}s, up to ${RESPONSE_MS.auctionCap/1000}s total. Wait to pass.`;
  }

  function auction(s) {
    const a=s.auction, q=SQUARES[a.idx], me=mine(s), leader=player(s,a.leader);
    const winning=leader===me, eligible=!winning&&!me.bankrupt&&me.money>=a.min;
    const {pair,completes,rent,left,visits}=Finance.quote(s,me,a.idx,winning?a.bid:a.min);
    const stamp=leader?seatName(leader)+(winning?' lead':' leads'):'No bids yet';
    const listDelta=q.price-a.bid;
    const ticket=winning?'<div class="mStats">'+
      metric('Cash after',kr(left),left<Finance.lowCash?'negative':'')+metric('Rent',kr(rent))+
      metric(listDelta<0?'Over list':'Under list',kr(Math.abs(listDelta)),listDelta<0?'negative':'positive')+
      '</div><span>'+recovery(visits)+'</span>':
      me.bankrupt?'Spectating':'Next bid '+kr(a.min)+' · You’re '+kr(a.min-me.money)+' short';
    title.textContent='Street auction';
    $('turnLine').style.setProperty('--seat',leader?.color || s.players[s.turn].color);
    $('turnInfo').textContent=q.name+' auction';
    $('context').textContent=leader?(winning?'You lead':leader.name+' leads')+' · '+kr(a.bid):'Bidding opens at '+kr(a.min);
    const options=[a.min,a.min+400,a.min+900].filter(n=>n<=me.money);
    content.innerHTML=
      '<div class="mDeed" style="--stripe:'+tint(q)+'"><small>'+esc(group(q))+'</small><h3>'+esc(q.name)+'</h3>'+
      '<p>List '+kr(q.price)+' · '+(completes?'Pair rent ':'Rent ')+kr(rent)+'</p>'+
      '<p>'+(completes?'Completes your pair with ':'Pairs with ')+esc(pair.name)+'</p></div>'+
      '<div class="mHigh'+(winning?' winning':'')+(lastBid!==a.bid?' changed':'')+'" role="status">'+
      '<span>'+stamp+'</span><strong>'+kr(a.bid)+'</strong></div>'+
      '<div class="mBids">'+(eligible?'<div class="mSpread"><span>Your cash</span><b>'+kr(me.money)+'</b></div>'+
      '<div class="mFast">'+options.map((amount,i)=>action('bid-'+amount,'Bid '+kr(amount)+
        '<small>'+kr(me.money-amount)+' left</small>',(i?'':'turq ')+(me.money-amount<Finance.lowCash?'mRisk':''))).join('')+'</div>'+
      '<div class="mCustom">'+moneyInput('marketCustom',customBid,'Other bid')+'<button id="marketBid" class="small" data-do="bid">Place bid</button></div>':
      '<div class="mBanner">'+ticket+'</div>')+'</div>'+
      '<p id="marketNote">'+bidHint(s)+'</p>';
    if (leader) content.querySelector('.mHigh').prepend(avatar(leader));
    if (lastBid!==null && lastBid!==a.bid) fx('click');
    lastBid=a.bid;
    validateBid(s);
  }
  function recovery(n) {
    return n===null?'No rent at the current rate.':n+(n===1?' rent payment covers':' rent payments cover')+' your bid at this rate.';
  }
  function validateBid(s) {
    if (!$('marketBid')) return;
    const n=Number(customBid),valid=Number.isSafeInteger(n)&&n>=s.auction.min&&n<=mine(s).money;
    const error=!Number.isSafeInteger(n) || n<s.auction.min?'Minimum '+kr(s.auction.min)+' · Whole kroner only':
      n>mine(s).money?'You only have '+kr(mine(s).money):kr(mine(s).money-n)+' left · '+recovery(Finance.quote(s,mine(s),s.auction.idx,n).visits);
    $('marketBid').disabled=!valid;
    $('marketNote').classList.toggle('warn',!!customBid&&(!valid||mine(s).money-n<Finance.lowCash));
    $('marketNote').textContent=customBid?error:bidHint(s);
  }

  function deed(s,q,active,disabled=false) {
    const d=s.props[q.idx], mate=SQUARES.find(x=>x.idx!==q.idx && x.group===q.group);
    const info=d.mortgaged?'Mortgaged':BUILDINGS[d.level]+' · '+kr(Finance.rent(s,q.idx))+' rent';
    const proceeds=Finance.sale(s,q.idx);
    const covers=mode==='debt' && mine(s).money+proceeds>=s.debt.amount;
    const sale=mode==='trade'?'':'<span class="mProceeds'+(covers?' positive':'')+'">Sell '+signed(proceeds)+(covers?' · Covers bill':'')+'</span>';
    return '<button class="mLot" data-do="lot-'+q.idx+'" aria-pressed="'+active+'"'+(disabled?' disabled':'')+
      ' style="--stripe:'+tint(q)+'" title="'+esc(group(q))+' · Pairs with '+esc(mate.name)+'">'+
      '<span><b>'+esc(q.name)+'</b><small>'+info+sale+'</small></span><i aria-hidden="true">'+(active?'✓':'')+'</i></button>';
  }
  function options(s,q) {
    const i=q.idx,d=s.props[i];
    const sale={type:'sellStreet',label:'Sell street',amount:Finance.sale(s,i),
      hint:'Return the deed'+(d.level?' and buildings':'')+' to the bank.'};
    if (d.mortgaged) {
      sale.hint='Proceeds already deduct '+kr(Finance.redeem(i))+' to clear the mortgage.';
      return mode==='debt'?[sale]:[{type:'redeem',label:'Redeem',amount:-Finance.redeem(i),hint:'Collect rent again.'},sale];
    }
    const edit=d.level?
      {type:'sellLevel',label:'Sell '+BUILDINGS[d.level].toLowerCase(),amount:Finance.levelSale(i),
        hint:'Keep the street as '+BUILDINGS[d.level-1].toLowerCase()+'.'}:
      {type:'mortgage',label:'Mortgage',amount:Finance.mortgage(i),
        hint:'Keep the deed. No rent until you redeem it for '+kr(Finance.redeem(i))+'.'};
    return [edit,sale];
  }
  function assets(s) {
    const d=mode==='debt'?s.debt:null, p=d?player(s,d.pid):mine(s), mineNow=p.id===App.myId;
    const short=d?Math.max(0,d.amount-p.money):0;
    const creditor=d&&player(s,d.to);
    title.textContent=d?(mineNow?'Cover your bill':p.name+' owes '+kr(d.amount)):'The bank';
    let summary='';
    if (d) {
      $('turnLine').style.setProperty('--seat',p.color);
      $('turnInfo').textContent=mineNow?'Cover your bill':p.name+' is raising cash';
      $('context').textContent=d.reason+' · Short '+kr(short);
      summary='<div class="mDue">'+esc(d.reason)+(creditor?' → '+esc(creditor.name):'')+'</div>'+
        '<div class="mStats">'+metric('Bill',kr(d.amount))+metric('Cash',kr(p.money))+metric('Short',kr(short),'negative')+'</div>';
      if (!mineNow) {
        content.innerHTML=summary+'<p id="marketNote">Choosing how to pay. The game continues when the bill is settled.</p>';
        return;
      }
    } else summary='<div class="mStats">'+metric('Cash',kr(p.money))+metric('Net worth',kr(Finance.worth(s,p)))+
      metric('Loan due',kr(p.loan || 0))+'</div>';
    const lots=owned(s,p.id);
    let q=lots.find(x=>x.idx===selected);
    if (!q) {
      q=lots.find(x=>x.idx>selected && !s.props[x.idx].mortgaged) || lots.find(x=>!s.props[x.idx].mortgaged) || lots[0];
      selected=q?.idx;
      if (!['loan','bankrupt'].includes(confirm)) confirm=null;
    }
    const editable=d || canEdit();
    const actions=q?options(s,q):[];
    if (q && actions.length) {
      const pair=SQUARES.find(x=>x.group===q.group && x.idx!==q.idx);
      const together=s.props[pair.idx]?.owner===p.id && !s.props[pair.idx].mortgaged;
      for (const action of actions) {
        if (action.type==='sellLevel') {
          const before=s.props[q.idx].level, after=before-1;
          const next=Finance.rate(s,q.idx,after,together);
          action.hint='Keep the deed. Rent '+kr(Finance.rent(s,q.idx))+' → '+kr(next)+'.';
        } else if (together && (!s.props[q.idx].mortgaged || action.type==='redeem')) {
          action.hint+=action.type==='redeem'?' Restores the pair.':' Breaks the pair with '+pair.name+'.';
        }
      }
    }
    const loan=d&&!p.loan;
    let confirmOption=actions.find(a=>a.type===confirm);
    if (confirm==='loan' && loan) confirmOption={type:'loan',label:'Borrow',amount:Finance.advance,hint:'Repay '+kr(Finance.repayment)+' next time you pass Oslo S.'};
    if (confirm==='bankrupt' && d) confirmOption={type:'bankrupt',label:'Declare bankruptcy',hint:'You lose your assets and can only spectate.'};
    if (!confirmOption) confirm=null;
    const menu=q?'<div class="mSide"><small>'+esc(group(q))+'</small><h3>'+esc(q.name)+'</h3>'+
      '<p>Rent '+kr(Finance.rent(s,q.idx))+' · '+BUILDINGS[s.props[q.idx].level]+'</p>'+
      actions.map(a=>action(a.type,a.label+' '+signed(a.amount),a.type==='sellStreet'?'':'turq',!editable || p.money+a.amount<0)).join('')+
      (actions.find(a=>a.amount+p.money<0)?'<small>Not enough cash to redeem.</small>':'')+'</div>':'';
    const rows=q?'<div class="mAssets"><div class="mList">'+lots.map(x=>deed(s,x,x.idx===selected)).join('')+'</div>'+menu+'</div>':
      '<div class="mEmpty">No streets to mortgage or sell.</div>';
    let footer='';
    if (confirmOption) {
      const a=confirmOption, i=selected,after=p.money+(a.amount||0)-(d?.amount||0);
      const impact=d?(after<0?'Still short '+kr(-after):'Bill paid · '+kr(after)+' left'):kr(after)+' left';
      const what=confirm==='bankrupt'?'Declare bankruptcy?':confirm==='loan'?'Borrow '+kr(a.amount)+'?':
        a.label+' · '+esc(SQUARES[i].name)+' · '+signed(a.amount)+'?';
      footer='<div class="mConfirm"><div><b>'+what+'</b><span>'+esc(a.hint)+'</span>'+
        (confirm==='bankrupt'?'':'<strong>'+impact+'</strong>')+'</div><div class="mButtons">'+
        action('back','Back')+action('confirm','Confirm',confirm==='bankrupt'?'mDanger':'mGold')+'</div></div>';
    } else if (d) {
      footer='<div class="mButtons mEmergency">'+(loan?action('loan','Borrow '+kr(Finance.advance),'mGold')+
        '<span>Pay back '+kr(Finance.repayment)+' next lap</span>':'<span>Emergency loan outstanding · '+kr(p.loan)+'</span>')+
        action('bankrupt','Declare bankruptcy','mText')+'</div>';
    }
    let note=d?'The bill is paid once you have enough cash. At timeout, the bank chooses which assets to sell or mortgage.':
      !editable?'You can review your streets now. Bank actions reopen before the next roll or during your build phase.':
      'Sell a street or one building level. Mortgage an empty lot to keep it without collecting rent.';
    let warn=false;
    if (d && confirm!=='bankrupt') {
      // Selling buildings separately yields the same proceeds as a full
      // street sale, but a mortgage adds a redemption fee to that final sale.
      const gap=short-lots.reduce((n,x)=>n+Finance.sale(s,x.idx),0);
      const fee=confirm==='mortgage'?Finance.redeem(selected)-Finance.mortgage(selected):0;
      const maxLoan=loan?Finance.advance:0;
      if (gap>maxLoan) {
        warn=true;
        note='Even selling every deed'+(loan?' and borrowing':'')+' leaves you '+kr(gap-maxLoan)+' short.';
      } else if (gap+fee>maxLoan) {
        warn=true;
        note='This mortgage would make your bill impossible to pay. Sell the deed instead.';
      } else if (gap+fee>0 && confirm!=='loan') {
        warn=true;
        note='You need the loan to survive. The bank won’t borrow for you when time runs out.';
      }
    }
    content.innerHTML=summary+rows+footer+'<p id="marketNote"'+(warn?' class="warn" role="alert"':'')+'>'+note+'</p>';
  }

  function blank(to) { return {to,give:[],take:[],giveCash:'',takeCash:''}; }
  function tradeTo(id) {
    const s=App.S;
    if (!s || !others(s).length || forced || (s.decision==='challenge' && s.challenge?.victim===App.myId) ||
        s.bankruptcy?.pid===App.myId || mine(s)?.bankrupt) return;
    const other=player(s,id || trades(s).find(t=>t.to===App.myId)?.from || draft?.to || trades(s)[0]?.to);
    const to=other && !other.bankrupt && other.id!==App.myId ? other.id : others(s)[0].id;
    if (draft?.to!==to) {
      draft=blank(to);
      tradeMessage='';
    }
    open('trade');
  }
  // Always express the terms from the local seat. A counteroffer reverses
  // the envelope once, never the selected deeds or amounts.
  function orient(t) {
    const sender=t.from===App.myId;
    return {
      to:peer(t),give:(sender?t.give:t.take).slice(),take:(sender?t.take:t.give).slice(),
      giveCash:sender?t.giveCash:t.takeCash,takeCash:sender?t.takeCash:t.giveCash
    };
  }
  function trade(s) {
    const p=mine(s), other=player(s,draft.to), offer=tradeWith(s,draft.to);
    const incoming=offer?.to===p.id;
    if (offer && draft.counter!==offer.id) {
      draft=orient(offer);
      tradeMessage='';
    } else if (draft.counter && !offer) {
      tradeMessage='Offer closed. Review the new terms before sending.';
      draft=blank(draft.to);
    }
    let lost=false;
    for (const [key,id] of [['give',p.id],['take',other.id]]) {
      draft[key]=draft[key].filter(i=>{
        const valid=s.props[i]?.owner===id && !s.props[i]?.mortgaged;
        if (!valid) lost=true;
        return valid;
      });
    }
    if (lost) tradeMessage='A street changed hands or was mortgaged. Review the new terms.';
    const read=offer&&!draft.counter;
    title.textContent=read?(incoming?'Trade offer':'Offer sent'):draft.counter?'Counteroffer':'Trade';
    const selector='<label id="marketPick">Trade with<select id="marketPartner">'+others(s).map(x=>{
      const t=tradeWith(s,x.id);
      return '<option value="'+esc(x.id)+'"'+(x.id===other.id?' selected':'')+'>'+esc(x.name)+(x.bot?' · Bot':!x.connected?' · Away':'')+
        (t?(t.to===p.id?' · Received':' · Sent'):'')+'</option>';
    }).join('')+'</select></label>';
    const side=(who,key,label)=>{
      const lots=owned(s,who.id).filter(q=>!read || draft[key].includes(q.idx));
      const cash=draft[key+'Cash'];
      const rows=lots.map(q=>deed(s,q,draft[key].includes(q.idx),read||s.props[q.idx].mortgaged)).join('');
      return '<div class="mSide">'+frame(label,who)+
        '<div class="mList">'+(rows || '<div class="mEmpty">'+(read?'No streets':'No streets owned')+'</div>')+'</div>'+
        (read?'<div class="mCash">Cash <b>'+kr(cash)+'</b></div>':moneyInput(key==='give'?'marketGive':'marketTake',cash,key==='give'?'Pay':'Receive'))+
        '<div id="preview-'+key+'" class="mPreview"></div></div>';
    };
    const controls=read?(incoming?action('decline','Decline')+action('counter','Counter'):''):
      draft.counter?action('original','Original offer'):'';
    const label=read?(incoming?'Accept':'Withdraw offer'):draft.counter?'Send counteroffer':'Send offer';
    content.innerHTML=selector+'<div class="mTerms">'+side(p,'give','You give')+side(other,'take',esc(other.name)+' gives')+
      '</div><p id="marketNote" role="status"></p><div class="mButtons">'+controls+
      '<button id="marketSubmit" class="small mGold" data-do="trade">'+label+'</button></div>';
    preview(s);
  }

  function preview(s) {
    const p=mine(s), other=player(s,draft.to), t=tradeWith(s,draft.to);
    const before=[p,other], give=Number(draft.giveCash), take=Number(draft.takeCash);
    const out=t && !draft.counter && t.from===p.id;
    const invalid=[give,take].some(x=>!Number.isSafeInteger(x)||x<0) ||
      [...content.querySelectorAll('input')].some(el=>!el.validity.valid);
    const reason=t && !draft.counter && !out && !canAccept()?'Acceptance is paused until the current decision settles. You can counter or decline now.':
      out?'':invalid?'Use whole kroner, zero or more.':
      !draft.give.length&&!draft.take.length?'Choose at least one street. Mortgaged deeds stay at the bank.':
      give>0 && take>0?'Send cash one way only.':
      give>p.money?'You cannot cover this offer.':
      take>other.money?'Your partner cannot cover this offer.':'';
    $('marketSubmit').disabled=!!reason;
    $('marketNote').textContent=tradeMessage || reason || (t && !draft.counter ?
      out?'Waiting for a reply. You can close this window.':'Accept to swap these deeds and cash immediately.':
      `Select a street to add it. Buildings travel with the deed. Offers last ${RESPONSE_MS.trade/1000} seconds.`);
    const after={...s,props:{...s.props}};
    const changes=[[draft.give,other.id],[draft.take,p.id]];
    for (const [lots,to] of changes) for (const i of lots) after.props[i]={...s.props[i],owner:to};
    for (const [index,who] of before.entries()) {
      const cash=who.money+(invalid?0:(index===0?take-give:give-take));
      const delta=Finance.worth(after,{...who,money:cash})-Finance.worth(s,who);
      const totalRent=state=>owned(state,who.id).reduce((n,q)=>n+Finance.rent(state,q.idx),0);
      const rent=totalRent(after)-totalRent(s);
      const oldGroups=GROUPS.filter(g=>Finance.full(s,who.id,g.id));
      const newGroups=GROUPS.filter(g=>Finance.full(after,who.id,g.id));
      const gained=newGroups.filter(g=>!oldGroups.includes(g)), lost=oldGroups.filter(g=>!newGroups.includes(g));
      const pairs=[...gained.map(g=>'+ '+g.name),...lost.map(g=>'− '+g.name)].join(' · ');
      const name=index?'take':'give';
      $('preview-'+name).innerHTML='<div><span>Cash after</span><b class="'+(cash<0?'negative':'')+'">'+kr(cash)+'</b></div>'+
        '<div><span>Worth change</span><b class="'+(delta<0?'negative':delta>0?'positive':'')+'">'+signed(delta)+'</b></div>'+
        '<div title="Change in rent if every street were visited once"><span>Rent change</span><b class="'+(rent<0?'negative':rent>0?'positive':'')+'">'+signed(rent)+'</b></div>'+
        '<div><span>Pairs</span><b>'+oldGroups.length+' → '+newGroups.length+'</b></div>'+
        (pairs?'<small>'+esc(pairs)+'</small>':'');
    }
  }

  function handle(cmd) {
    const s=App.S;
    if (!mode || s.phase!=='playing') return;
    if (mode==='auction') {
      if (cmd==='bid' || cmd.startsWith('bid-')) {
        const amount=cmd==='bid'?Number(customBid):Number(cmd.slice(4));
        if (s.auction && amount>=s.auction.min && amount<=mine(s).money && Number.isSafeInteger(amount))
          submit({type:'bid',id:s.auction.id,amount});
      }
      return;
    }
    if (cmd.startsWith('lot-')) {
      const i=Number(cmd.slice(4));
      if (mode==='trade') {
        const list=view(s).props[i]?.owner===App.myId?draft.give:draft.take;
        if (list.includes(i)) list.splice(list.indexOf(i),1);
        else list.push(i);
        tradeMessage='';
      } else { selected=i; confirm=null; }
      return draw(s);
    }
    if (mode==='trade') {
      const t=tradeWith(s,draft.to);
      if (cmd==='original' || cmd==='counter') {
        if (t) draft=orient(t);
        if (t && cmd==='counter') draft.counter=t.id;
        return draw(s);
      }
      if (cmd==='decline' && t) return submit({type:'declineTrade',id:t.id});
      if (cmd!=='trade' || $('marketSubmit').disabled) return;
      if (t && !draft.counter) {
        if (t.to===App.myId && !canAccept()) return preview(view(s));
        return submit({type:t.to===App.myId?'acceptTrade':'cancelTrade',id:t.id});
      }
      if (draft.counter && t?.id!==draft.counter) return;
      return submit({type:'offerTrade',...draft,giveCash:Number(draft.giveCash),takeCash:Number(draft.takeCash)});
    }
    if (cmd==='confirm' && confirm) {
      const type=confirm; confirm=null;
      if (mode==='bank' && !canEdit()) return draw(s);
      const payload=['loan','bankrupt'].includes(type)?{type,id:s.debt?.id}:
        {type,idx:selected,rollSeq:s.rollSeq,level:s.props[selected]?.level};
      draw(s);
      return submit(payload);
    }
    confirm=cmd==='back'?null:cmd;
    draw(s);
  }
  function backToBoard() {
    if (!mode || forced) return;
    returnTo=null;
    close();
  }
  return {init,render,clock,tradeTo,backToBoard,get isOpen(){return !!mode;},get required(){return !!forced;}};
})();
