'use strict';
// Run with node tests/market.cjs. Exercises real buttons and host commits in an
// eight-seat local game. Remote decisions use the same Game.act as the session.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const browser=[process.env.CHROME_BIN,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium',
  '/usr/bin/chromium-browser','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(f=>f && fs.existsSync(f));
if (!browser) throw Error('Set CHROME_BIN to a Chromium browser');

function install() {
  window.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),70);
  window.cancelAnimationFrame=clearTimeout;
  window.errorReport=e=>parent.postMessage({type:'market',error:e.stack || String(e)},'*');
  addEventListener('error',e=>errorReport(e.error || e.message));
  addEventListener('unhandledrejection',e=>errorReport(e.reason));
}
function exercise() {
  const expect=(yes,msg)=>{ if (!yes) throw Error(msg); };
  const cmd=name=>document.querySelector('[data-do="'+name+'"]');
  const key=(key,el=document.body)=>el.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
  const input=(id,value)=>{
    const el=$(id); el.value=value; el.dispatchEvent(new Event('input',{bubbles:true}));
  };
  const hit=el=>{
    expect(el,'missing control');
    const r=el.getBoundingClientRect(), label=el.id || el.dataset.do || el.textContent;
    const cover=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    expect(r.width&&r.height&&el.contains(cover),'cannot reach '+label+' behind '+(cover?.id||cover?.tagName));
    expect(r.left>=-1 && r.top>=-1 && r.right<innerWidth+1 && r.bottom<innerHeight+1,'clipped '+label);
    return el;
  };
  function click(el) {
    if (typeof el==='string') el=cmd(el);
    expect(el,'missing button');
    if (el.classList.contains('mLot')) el.scrollIntoView({block:'nearest'});
    expect(!el.disabled,'unexpected disabled '+el.textContent);
    hit(el).click();
  }
  function visible(name) {
    expect(Market.isOpen && $('market').dataset.mode===name,'expected '+name);
    const card=$('market').firstElementChild;
    expect(card.scrollWidth<=card.clientWidth+1,'horizontal overflow on '+name);
    hit($('marketTitle'));
  }
  async function play() {
    App.mouth.setMuted(true);
    $('name').value='Ada';
    expect(await createRoom() && App.net instanceof LocalTransport,'local session');
    const g=App.game,m=App.myId,s=g.s;
    for (const name of ['Bo','Cai','Dee','Eli','Fay','Guri','Hal']) g.addPlayer({id:name,name});
    const own=(i,owner=m,level=0,mortgaged=false)=>{s.props[i]={owner,level,mortgaged};};
    own(1); own(3); own(5,m,2); own(6,'Bo'); own(8); own(9,'Bo'); own(13,m,0,true);
    own(15); own(18); own(20); own(22); own(23); own(25);
    const random=Math.random;
    try {Math.random=()=>.999; $('btnStart').click();} finally {Math.random=random;}
    expect(g.cur.id===m,'fixture turn');
    const me=g.P(m), bo=g.P('Bo'), start=me.money, deadline=s.deadline;
    const dock=['reactButton','tradeBtn','bankBtn'].map(id=>hit($(id)).getBoundingClientRect());
    expect(dock[0].bottom<=dock[1].top && dock[1].bottom<=dock[2].top,'dock overlap');

    key('b'); visible('bank');
    click('lot-1'); click('mortgage');
    expect(!s.props[1].mortgaged,'mortgage before confirmation');
    expect(/pair/.test($('marketContent').textContent),'missing broken pair warning');
    key('Escape');
    expect(!cmd('confirm') && Market.isOpen,'cancel confirmation');
    click('mortgage'); click('confirm');
    expect(s.props[1].mortgaged && me.money===start+Finance.mortgage(1) && Finance.rent(s,1)===0,'mortgage');
    click('redeem'); click('confirm');
    expect(Finance.rent(s,1)===2*SQUARES[1].baseRent && me.money===start+Finance.mortgage(1)-Finance.redeem(1),'redeem');
    click('lot-5'); click('sellLevel'); click('confirm');
    expect(s.props[5].level===1,'single level sale');
    key('Escape'); expect(!Market.isOpen,'close bank');

    key('t'); visible('trade');
    expect($('marketSubmit').disabled && cmd('lot-13').disabled,'empty offer or locked deed');
    click('lot-6'); click('lot-8');
    expect($('preview-give').textContent.includes('Kebab Belt'),'set preview');
    input('marketGive',me.money+1); expect($('marketSubmit').disabled,'too much cash');
    input('marketGive',200); input('marketTake',150); expect($('marketSubmit').disabled,'cash in both directions');
    input('marketTake',0); click('trade');
    let t=s.trades[0];
    expect(t && t.from===m && t.to==='Bo' && t.give[0]===8 && t.take[0]===6 && t.giveCash===200,'outgoing terms');
    g.act('Bo',{type:'offerTrade',to:m,give:[6],take:[8],takeCash:300,counter:t.id});
    click('counter');
    expect($('marketGive').value==='300' && cmd('lot-8').ariaPressed==='true','counter direction');
    input('marketGive',250); click('trade'); t=s.trades[0];
    expect(t.from===m && t.giveCash===250,'counter submission');
    const before=me.money;
    g.act('Bo',{type:'acceptTrade',id:t.id});
    expect(s.props[8].owner==='Bo' && s.props[6].owner===m && me.money===before-250 && !s.trades.length,'trade assets');
    expect(/Trade complete/.test($('marketNote').textContent),'completion feedback');
    key('Escape');
    g.act('Bo',{type:'offerTrade',to:m,give:[9],take:[1],giveCash:600});
    expect($('tradeBtn').classList.contains('invited'),'incoming offer badge');
    click($('tradeBtn')); click('decline');
    expect(!s.trades.length && s.props[1].owner===m,'decline');
    click('lot-1'); click('trade'); key('Escape');
    key('b'); click('lot-1'); click('mortgage'); click('confirm');
    expect(!s.trades.length && /balance changed/.test($('marketInbox').textContent),'invalidate offer on mortgage');
    key('Escape');
    expect(s.deadline===deadline,'bank or negotiation changed the turn deadline');

    // Set up a fresh decision without running a dice animation.
    function turn(p,phase) {
      s.turn=s.players.indexOf(p); s.turnPhase=phase; s.decision=null;
      s.offer=null; s.deadline=0; s.travel=null; s.card=null; s.challenge=null;
    }
    turn(bo,'roll'); g.commit();
    key('b'); click('lot-3');
    expect(!cmd('sellStreet').disabled && !cmd('mortgage').disabled,'pre-roll bank controls');
    const remoteClock=s.deadline;
    click('mortgage'); click('confirm');
    expect(s.props[3].mortgaged && s.deadline===remoteClock,'independent mortgage');
    click('redeem'); click('confirm');
    expect(!s.props[3].mortgaged && s.deadline===remoteClock,'independent redemption');
    key('Escape'); Market.tradeTo('Bo'); click('lot-9'); click('trade');
    expect(s.trades[0]?.from===m && g.cur===bo,'out-of-turn negotiation');
    click('trade'); expect(!s.trades.length,'withdraw');
    click('lot-9'); input('marketGive',333);
    const amountInput=$('marketGive'); amountInput.focus();
    turn(bo,'action'); bo.pos=11; s.offer=11; g.commit();
    expect(document.activeElement===amountInput && amountInput.value==='333','remote decision replaced a focused draft');
    g.act(bo.id,{type:'skip'});
    visible('auction');
    expect($('auctionInvite').hidden && !!cmd('bid-100'),'guest should get a live bid sheet');
    key('Escape'); visible('trade');
    expect(document.activeElement===$('marketGive') && !$('auctionInvite').hidden,'missing trade focus or rejoin');
    g.commit();visible('trade');
    expect($('marketGive').value==='333' && cmd('lot-9').ariaPressed==='true','auction lost draft');
    Market.backToBoard();
    expect(!Market.isOpen && !$('auctionInvite').hidden,'missing optional auction');
    key('a'); visible('auction');
    g._timeUp();
    expect(!Market.isOpen && $('auctionInvite').hidden,'stale auction');
    Market.tradeTo(bo.id);
    expect($('marketGive').value==='333','draft lost after returning to board');key('Escape');

    turn(me,'action'); me.pos=11; s.offer=11; g.commit();
    const ticket=$('context').querySelector('.buyTicket');
    expect(ticket?.textContent.includes(kr(me.money-SQUARES[11].price)+' left'),'purchase balance');
    expect(ticket.textContent.includes(kr(SQUARES[11].baseRent)) && ticket.textContent.includes('4 payments'),'purchase rent and recovery');
    const pass=[...$('actions').children].find(el=>/pass/i.test(el.textContent));
    expect(/auction/i.test(pass.textContent),'pass should name auction');
    click(pass); visible('auction');
    key('Escape'); expect(!Market.isOpen && !$('auctionInvite').hidden,'mover must be able to minimize');
    click($('auctionInvite')); visible('auction');
    input('marketCustom',99); expect($('marketBid').disabled,'minimum bid');
    input('marketCustom',100.5); expect($('marketBid').disabled,'fractional bid');
    input('marketCustom',1234);
    g.act('Bo',{type:'bid',amount:400,id:s.auction.id});
    expect($('marketCustom').value==='1234' && $('context').textContent.includes('Bo'),'preserve bid draft');
    const auctionBox=$('market').firstElementChild.getBoundingClientRect();
    key('Enter',$('marketCustom'));
    expect(Math.abs($('market').firstElementChild.getBoundingClientRect().top-auctionBox.top)<2,'auction jumps on win');
    expect(s.auction.leader===m && s.auction.bid===1234 && !$('marketBid'),'winning bidder');
    const old=s.deadline=Date.now()+1750;
    g.act('Bo',{type:'bid',amount:1500,id:s.auction.id});
    expect(s.deadline===old+3000,'late bid extension');
    click('bid-1600');
    const cash=me.money;
    s.deadline=Date.now()-1; g._timeUp();
    expect(s.props[11]?.owner===m && me.money===cash-1600 && !Market.isOpen,'auction settlement');

    turn(bo,'action'); me.money=0; bo.money=0;
    g._charge(me,1000,null,'Rent'); g._charge(bo,300,null,'A second bill'); g.commit();
    visible('debt'); expect(!cmd('redeem'),'cannot redeem while in debt');
    click('lot-13');
    const residual=Finance.sale(s,13);
    click('sellStreet'); expect(/clear the mortgage/.test($('marketContent').textContent),'mortgage proceeds');
    click('confirm');
    expect(!s.props[13] && me.money===residual,'sell a mortgaged deed');
    click('lot-3'); click('sellStreet');
    expect(!!s.props[3] && /Still short/.test($('marketContent').textContent),'debt preview');
    click('confirm');
    expect(!s.props[3] && s.props[5].level===1 && s.debt.pid===m,'picked specific street');
    click('loan'); click('confirm');
    expect(me.loan===Finance.repayment && s.debt.pid==='Bo' && !Market.isOpen,'another player’s debt took over');
    key('b');visible('bank');
    expect(cmd('sellStreet').disabled && !cmd('bankrupt'),'another player’s debt presented local actions');
    g.act('Bo',{type:'loan',id:s.debt.id});
    expect(Market.isOpen && !s.debt,'bank closed after another player paid');key('Escape');
    turn(me,'action'); me.money=0;
    g._charge(me,2000,null,'Tax'); g.commit();
    expect(!cmd('loan'),'second loan denied'); click('bankrupt');
    expect(!me.bankrupt,'bankruptcy before confirmation');
    click('back'); click('lot-25'); click('sellStreet'); click('confirm');
    expect(!me.bankrupt && !s.debt && !s.props[25] && s.props[1].owner===m,'settle with chosen street');
    // A player with no deeds must still be able to borrow or concede.
    turn(me,'action');
    for (const i of g.owned(m)) delete s.props[i];
    me.loan=0; me.money=0;
    g._charge(me,1000,null,'No assets'); g.commit();
    expect(/need the loan/.test($('marketNote').textContent),'critical loan warning');
    click('bankrupt'); click('back'); click('loan'); click('confirm');
    expect(!s.debt && me.money===Finance.advance-1000 && me.loan===Finance.repayment,'borrow without assets');
    turn(me,'action');
    g._charge(me,2000,null,'No borrowing left'); g.commit();
    expect(/short/.test($('marketNote').textContent) && !cmd('loan'),'insolvency warning');
    g.dispose();
  }
  play().then(()=>parent.postMessage({type:'market',ok:true},'*')).catch(errorReport);
}
function run() {
  const cases=[[900,560],[1120,680],[1440,900]];
  const log=document.querySelector('pre');
  let frame;
  const next=()=>{
    if (!cases.length) {log.textContent+='MARKET_PASSED';return;}
    const [w,h]=cases.shift();
    frame=document.createElement('iframe'); frame.width=w; frame.height=h;
    frame.src='index.html?local=1'; log.textContent+=w+'×'+h+' ';
    document.body.append(frame);
  };
  addEventListener('message',e=>{
    if (e.source!==frame.contentWindow || e.data?.type!=='market') return;
    log.textContent+=(e.data.error||'passed')+'\n';
    frame.remove();
    if (e.data.ok) next();
  });
  next();
}
const tmp=path.resolve(os.tmpdir()), dir=fs.mkdtempSync(path.join(tmp,'oslo-market-ui-'));
const script=f=>'<script>('+f.toString()+')();</script>';
try {
  for (const file of fs.readdirSync(root).filter(f=>f==='js'||f.endsWith('.css')))
    fs.cpSync(path.join(root,file),path.join(dir,file),{recursive:true});
  fs.writeFileSync(path.join(dir,'index.html'),fs.readFileSync(path.join(root,'index.html'),'utf8')
    .replace(/<body[^>]*>/,m=>m+script(install)).replace('</body>',()=>script(exercise)+'</body>'));
  const page=path.join(dir,'market.html');
  fs.writeFileSync(page,'<!doctype html><meta charset="utf-8"><body><pre>Market UI\n</pre>'+script(run));
  const r=spawnSync(browser,['--headless=new','--disable-gpu','--disable-background-networking','--no-first-run',
    '--no-default-browser-check','--mute-audio','--window-size=1500,970','--virtual-time-budget=8000','--dump-dom',
    '--user-data-dir='+path.join(dir,'profile'),pathToFileURL(page).href],{windowsHide:true,encoding:'utf8',timeout:65000});
  const report=r.stdout?.match(/<pre>([\s\S]*?)<\/pre>/)?.[1];
  console.log(report||r.stderr||r.error||'No browser output');
  if (!report?.includes('MARKET_PASSED')) process.exitCode=1;
} finally {
  if (path.dirname(dir)===tmp && path.basename(dir).startsWith('oslo-market-ui-'))
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100});
}
