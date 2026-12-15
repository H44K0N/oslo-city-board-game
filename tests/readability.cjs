'use strict';
// node tests/readability.cjs. Uses a disposable Chromium profile and local rooms.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const root = path.resolve(__dirname, '..');
const browser = [process.env.CHROME_BIN,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(f => f && fs.existsSync(f));
if (!browser) throw Error('Set CHROME_BIN to your local Chromium or Edge browser');

function setup() {
  window.report = (event, message) => parent.postMessage({event, message}, '*');
  addEventListener('error', e => report('error', e.error?.stack || e.message+' '+e.lineno));
  addEventListener('unhandledrejection', e => report('error', String(e.reason)));
  // Chromium's virtual clock usually advances just one native compositor frame.
  window.requestAnimationFrame = fn => setTimeout(() => fn(performance.now()), 80);
  window.cancelAnimationFrame = clearTimeout;
}

function exercise() {
  const count = Number(new URLSearchParams(location.search).get('seats'));
  const id = key => document.getElementById(key);
  const text = el => el.innerText.replace(/\s+/g,' ').trim();
  const turn = () => text(id('turnInfo'));
  const expect = (ok,why) => {if (!ok) throw Error(why)};
  const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
  const visible = el => {
    if (!el || !el.getClientRects().length) return false;
    const b = el.getBoundingClientRect(), style = getComputedStyle(el);
    return b.width && b.height && b.left>=-1 && b.top>=-1 && b.right<=innerWidth+1 &&
      b.bottom<=innerHeight+1 && style.visibility==='visible' && +style.opacity>0;
  };
  function reachable(el) {
    expect(visible(el) && !el.disabled, 'missing or disabled '+(el?.id||el?.textContent));
    const b = el.getBoundingClientRect(), hit = document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
    expect(el.contains(hit),'blocked '+(el.id||el.textContent)+' by '+(hit?.id||hit?.tagName));
    return el;
  }
  function action(pattern) {
    const el = [...document.querySelectorAll('#actions button')].find(b=>pattern.test(b.textContent));
    expect(el,'no action '+pattern+' in '+text(id('controls')));
    return reachable(el);
  }
  function hasAmount(el,amount) {
    return new RegExp('(?:^|[^0-9])'+amount+'(?:[^0-9]|$)').test(text(el).replace(/\s/g,''));
  }
  function projection(cost,current,next,left) {
    const el = id('context');
    expect(visible(id('controls')) && visible(el),'decision panel outside the viewport');
    expect(hasAmount(id('controls'),cost),'missing cost '+cost);
    for (const value of [current,next,left])
      expect(hasAmount(el,value),'expected '+value+' in visible controls, got '+text(el));
    const line=text(el).replace(/\s/g,'');
    expect(line.indexOf(current)<line.indexOf(next),'rent preview reversed: '+line);
  }
  function heads(cash = App.S.players[0].money) {
    const seats = [...document.querySelectorAll('#heads .head')];
    expect(seats.length===count,'expected '+count+' visible players, got '+seats.length);
    seats.forEach((el,i) => {
      const p = App.S.players[i];
      expect(visible(el) && text(el).toLowerCase().includes(p.name.toLowerCase()),'missing or reordered '+p.name+' in '+text(id('heads')));
      expect(el.classList.contains('active')===(i===App.S.turn),'wrong active marker for '+p.name);
      const balance=el.querySelector('.balance b');
      expect(visible(balance) && hasAmount(balance,i===0?cash:p.money),'wrong balance for '+p.name+': '+text(el));
    });
    return seats;
  }
  async function wait(label,test,max=7500) {
    const start=Date.now();
    while (!test()) {
      if (Date.now()-start>max) throw Error(label+' timed out, '+text(id('controls')));
      await pause(30);
    }
  }
  function checkTurn() {
    heads();
    expect(visible(id('turnInfo')) && turn() && visible(id('seconds')) && /\d/.test(text(id('seconds'))),
      'missing turn or countdown at zoom '+id('zoom').value);
  }
  function spectator() {
    checkTurn();
    expect(!document.querySelector('#actions button') && /\bBo\b/i.test(turn()),'spectator turn unclear: '+turn());
  }
  async function map() {
    const previous = Director.isMap;
    reachable(id('map')).click();
    await pause(650);
    expect(Director.isMap!==previous,'map toggle failed');
    checkTurn();
  }
  async function deskTools(){
    const original=App.S.deadline;
    const world=id('world');
    await pause(440);
    const [x,y]=OsloCity.project(1);
    expect(OsloCity.hit(x,y)===1,'Brugata center is not a tile');
    world.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,pointerType:'mouse'}));
    await pause(190);
    const peek=id('streetPeek');
    expect(visible(peek)&&/Brugata/.test(text(peek))&&/Ada/.test(text(peek))&&hasAmount(peek,150),'hover lost street name, owner or rent: '+text(peek));
    world.dispatchEvent(new PointerEvent('pointerleave'));
    expect(!visible(peek),'hover stuck');
    const first=reachable(id('heads').firstElementChild);
    first.click();
    expect(visible(id('players'))&&/Net worth/i.test(text(id('players'))),'seat did not open a portfolio');
    const deed=reachable(id('players').querySelector('.portfolio button'));
    expect(/Brugata/.test(text(deed))&&hasAmount(deed,150),'portfolio deed lost rent');
    deed.click();
    expect(visible(id('inspect'))&&/Brugata/.test(text(id('inspect'))),'portfolio opened wrong lot');
    reachable(id('dismissLot')).click();
    reachable(id('reactButton')).click();
    reachable(id('reactions').firstElementChild).click();
    expect(Social.pose({p:App.S.players[0]})?.gesture==='dance','gesture missing on local player');
    expect(App.S.deadline===original,'desktop tools changed the turn length');
  }
  async function inspectOffer() {
    const deadline=App.S.deadline;
    reachable(id('location')).click();
    await pause(160);
    expect(visible(id('inspect')) && /Vaterland/i.test(text(id('inspect'))),'inspection did not open for Vaterland');
    checkTurn(); action(/buy/i); action(/pass/i);
    expect(App.S.deadline===deadline,'inspection changed the deadline');
    reachable(id('dismissLot')).click();
    await pause(160);
    expect(!visible(id('inspect')),'inspection did not close');
  }
  function roll(first,second) {
    const dice = [(first-.5)/6,(second-.5)/6], random = Math.random;
    Math.random = () => dice.length ? dice.shift() : random();
    try {action(/roll/i).click()} finally {Math.random=random}
    expect(App.animating && App.S.dice.join() === [first,second].join(),'roll fixture failed');
  }
  async function play() {
    App.mouth.setMuted(true);
    id('name').value='Ada';
    expect(await createRoom() && App.net instanceof LocalTransport,'local room failed');
    const game=App.game;
    for (const name of ['Bo','Cy','Dee','Erik','Fay','Guri','Haakon'].slice(0,count-1))
      game.addPlayer({id:'seat'+name,name});
    // The opening position is a fixture. Everything after Start uses real game actions.
    game.s.props[1]={owner:App.myId,level:0};
    game.tipDeck.push(TIPS.findIndex(c=>c.kind==='moveTo' && c.to===27));
    const random=Math.random;
    Math.random=()=>.999;
    try {id('btnStart').click()} finally {Math.random=random}
    expect(App.S.players[0].id===App.myId,'unexpected turn order');
    await pause(300);
    checkTurn(); action(/roll/i);
    for (const zoom of [113,45]) {
      id('zoom').value=zoom;
      id('zoom').dispatchEvent(new Event('input',{bubbles:true}));
      await pause(160);
      checkTurn(); action(/roll/i);
    }
    const before=id('zoom').value;
    await map(); action(/roll/i);
    await deskTools();
    await map(); action(/roll/i);
    expect(id('zoom').value===before,'map lost the manually selected zoom');
    await map();
    if (count!==2 && count!==8) {
      send({type:'forceEnd'});
      expect(App.S.turn===1,'did not advance to the second seat');
      spectator();
      return;
    }

    // Doubles twice leave the same player in control for the entire sequence.
    roll(2,2);
    expect(App.S.players[0].money===BALANCE.startMoney-1000,'Toll Ring debit fixture failed');
    await pause(220);
    const mover=heads(BALANCE.startMoney)[0];
    expect(!hasAmount(mover,BALANCE.startMoney-1000) && !hasAmount(mover,1000),'tax revealed during dice toss: '+text(mover));
    expect(!/Toll Ring/i.test(turn()),'destination revealed during dice toss: '+turn());
    await wait('first destination',()=>App.animating && /Toll Ring/i.test(turn()));
    await wait('tax arrival',()=>!App.animating);
    await pause(760); // Allow the animated cash counter to settle.
    const debit=heads(BALANCE.startMoney-1000)[0].querySelector('.difference');
    expect(debit && hasAmount(debit,1000) && /[−-]/.test(text(debit)),'missing tax change on arrival');
    await wait('roll again',()=>App.S.decision==='roll');

    roll(3,3);
    expect(App.S.players[0].pos===27 && App.S.travel.legs[0].to===10,'card fixture failed');
    await pause(240);
    expect(!/Barcode|Anonymous Tip/i.test(turn()) && !visible(id('cardBox')),'card revealed on dice: '+turn());
    await wait('tip leg',()=>App.animating && /Anonymous Tip/i.test(turn()));
    const diversionAt=App.S.travel.startedAt+ROLL_MS+App.S.travel.legs[0].ms;
    expect(Date.now()<diversionAt,'first destination appeared too late');
    while (Date.now()<diversionAt) {
      expect(!/Barcode/i.test(turn()) && !visible(id('cardBox')),'card spoiled on first leg: '+turn());
      expect(/Toll Ring/i.test(text(id('place'))),'street sign changed before arrival');
      await pause(50);
    }
    await wait('card diversion',()=>App.animating && /Barcode/i.test(turn()));
    const card=id('cardBox');
    expect(visible(card) && /Barcode/i.test(text(card)),'card missing or clipped on diversion: '+JSON.stringify(card.getBoundingClientRect()));
    await wait('offer at Barcode',()=>!App.animating && App.S.decision==='buy');
    checkTurn(); action(/pass/i).click();
    expect(App.S.decision==='auction' && App.S.auction.idx===27,'no auction on pass');
    await wait('second extra roll',()=>App.S.decision==='roll',17000);

    roll(1,3);
    await wait('Vaterland',()=>!App.animating && App.S.decision==='buy');
    expect(App.S.offer===3 && App.S.players[0].money===BALANCE.startMoney+1000,'START income or offer missing');
    await pause(760);
    checkTurn(); projection(700,180,360,(BALANCE.startMoney+300));
    await inspectOffer();
    await map(); projection(700,180,360,(BALANCE.startMoney+300));
    action(/buy/i).click();
    await wait('build phase',()=>App.S.decision==='build');
    await pause(760);
    heads((BALANCE.startMoney+300));
    expect(/Ada bought Vaterland/i.test(text(id('effect'))) && hasAmount(id('effect'),700),'purchase receipt missing');
    for(const [idx,cost,current,next] of [[3,420,360,540],[1,360,300,450]]) {
      const select=reachable(document.querySelector('#upgrades select'));
      select.value=idx;
      select.dispatchEvent(new Event('change',{bubbles:true}));
      await pause(60);
      projection(cost,current,next,(BALANCE.startMoney+300)-cost);
      reachable(document.querySelector('#upgrades button'));
      await map(); projection(cost,current,next,(BALANCE.startMoney+300)-cost);
    }
    reachable(document.querySelector('#upgrades button')).click();
    await wait('tent',()=>App.S.props[1].level===1);
    await pause(760);
    heads(14940);
    expect(/tent on Brugata/i.test(text(id('effect'))) && hasAmount(id('effect'),360),'build receipt missing');
    action(/done|finish/i).click();
    await wait('turn handoff',()=>App.S.turn===1);
    spectator(); await map(); spectator();
  }
  play().then(()=>report('passed')).catch(e=>report('error',e.stack||String(e)));
}

function orchestrate() {
  const log=document.querySelector('pre');
  const cases=[[2,1280,720],[3,1120,680],[4,1366,768],[5,1440,900],[6,1280,720],[7,1120,680],[8,1120,680],[8,1440,900]];
  let frame;
  function run() {
    if (!cases.length) {log.textContent+='\nREADABILITY_PASSED';return}
    const [seats,w,h]=cases.shift();
    log.textContent+='\n'+seats+' players '+w+'x'+h+' ';
    frame=document.createElement('iframe');
    frame.style='position:absolute;inset:0;border:none';
    frame.width=w; frame.height=h;
    frame.src='index.html?local=1&seats='+seats;
    document.body.appendChild(frame);
  }
  window.onmessage=e=>{
    if (!frame || frame.contentWindow!==e.source) return;
    const {event,message}=e.data||{};
    if (event!=='passed' && event!=='error') return;
    frame.remove(); frame=null;
    log.textContent+=message||event;
    if (event==='passed') run();
  };
  run();
}

const tmp=path.resolve(os.tmpdir()), dir=fs.mkdtempSync(path.join(tmp,'oslo-readability-'));
const script=fn=>'<script>('+fn.toString()+')();</script>';
try {
  for (const entry of fs.readdirSync(root).filter(n=>n==='js'||n.endsWith('.css')))
    fs.cpSync(path.join(root,entry),path.join(dir,entry),{recursive:true});
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8')
    .replace(/<body[^>]*>/,m=>m+script(setup)).replace('</body>',()=>script(exercise)+'</body>');
  fs.writeFileSync(path.join(dir,'index.html'),html);
  const page=path.join(dir,'test.html');
  fs.writeFileSync(page,'<!doctype html><meta charset="utf-8"><body><pre>Readability</pre>'+script(orchestrate));
  const result=spawnSync(browser,['--headless=new','--disable-gpu','--disable-background-networking','--no-first-run',
    '--no-default-browser-check','--mute-audio','--window-size=1500,970','--dump-dom','--virtual-time-budget=175000',
    '--user-data-dir='+path.join(dir,'profile'),pathToFileURL(page).href],{encoding:'utf8',windowsHide:true,timeout:110000});
  const report=result.stdout?.match(/<pre>([\s\S]*?)<\/pre>/)?.[1];
  console.log(report||result.stderr||result.error||'No browser output');
  if (!report?.includes('READABILITY_PASSED')) process.exitCode=1;
} finally {
  if (path.dirname(dir)===tmp && path.basename(dir).startsWith('oslo-readability-'))
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100});
}
