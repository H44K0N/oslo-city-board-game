'use strict';
// Three desktop clients in a fresh local Edge/Chromium profile. No npm packages.
// Run node tests/qa35.cjs [game-directory] from the repository root.
// Set CHROME_BIN to override the browser executable. Uses no external game room.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const repo = path.resolve(__dirname,'..');
const source = path.resolve(process.argv[2] || (fs.existsSync(path.join(repo,'index.html')) ? repo : path.join(repo,'live')));
const chrome = [
  process.env.CHROME_BIN,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(exe => exe && fs.existsSync(exe));
if (!chrome) throw Error('Set CHROME_BIN to an installed Chromium, Chrome or Edge executable');
const root = path.resolve(os.tmpdir());
const dir = fs.mkdtempSync(path.join(root,'oslo-regression-'));

function setup() {
  const role = new URLSearchParams(location.search).get('qa');
  window.tell = (what,value='') => parent.postMessage({role,what,value},'*');
  window.addEventListener('error', e => tell('error', e.error?.stack || e.message+' @'+e.lineno));
  window.addEventListener('unhandledrejection', e => tell('error', String(e.reason)));
  // Virtual time advances timers but normally provides just one compositor tick.
  window.requestAnimationFrame = fn => setTimeout(() => fn(performance.now()), window.slowFrames ? 600 : 40);
  window.cancelAnimationFrame = clearTimeout;
}

function play() {
  const query = new URLSearchParams(location.search), role = query.get('qa');
  const host = role === 'host', owner = role === 'owner', challenger = role === 'challenger';
  const id = name => document.getElementById(name), game = () => App.S;
  const player = name => game()?.players.find(p => p.name === name);
  const active = () => game().players[game().turn];
  const visible = el => !!(el && el.getClientRects().length && el.offsetHeight && getComputedStyle(el).visibility !== 'hidden');
  const buttons = () => [...document.querySelectorAll('#actions button')].filter(b => visible(b) && !b.disabled);
  const expect = (ok,msg) => { if(!ok) throw Error(msg) };
  const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
  async function wait(label, test, max = 7000) {
    const start = Date.now();
    while (!test()) {
      if (Date.now() - start > max) {
        const s = game() || {};
        throw Error(label+' timeout '+JSON.stringify([s.phase,s.seq,s.rollSeq,s.decision,s.turn,s.challenge?.result,
          App.animating,buttons().map(b=>b.textContent),id('err')?.textContent,id('line')?.textContent]));
      }
      await pause(55);
    }
  }
  async function act(re) {
    const get = () => buttons().find(b => re.test(b.textContent));
    await wait('action '+re, () => !App.animating && get());
    const b = get(), r = b.getBoundingClientRect();
    expect(b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)), 'blocked control '+re);
    b.click();
  }
  function boardHash() {
    const cv = id('world');
    expect(visible(cv) && cv.width>250 && cv.height>200, 'missing city');
    const ctx = cv.getContext('2d'), colors = new Set();
    let h = 1;
    for(let y=1;y<=8;y++) {
      const d = ctx.getImageData(0,Math.floor(cv.height*y/9),cv.width,1).data;
      for(let x=0;x<d.length;x+=52) {
        const rgb = d[x]<<16 | d[x+1]<<8 | d[x+2];
        colors.add(rgb); h=(h*33+rgb)|0;
      }
    }
    expect(colors.size>20, 'blank board '+colors.size);
    return h;
  }
  async function connect() {
    App.mouth.setMuted(true);
    id('name').value = host ? 'Host' : challenger ? 'Challenger' : 'Owner';
    id('name').dispatchEvent(new Event('input',{bubbles:true}));
    if (host) {
      id('btnCreate').click();
      await wait('creation', () => game()?.phase==='lobby' && App.code?.length===4);
      expect(App.net instanceof LocalTransport,'unexpected transport');
      tell('invite owner',App.code);
      await wait('owner join', () => player('Owner'));
      tell('invite challenger',App.code);
      await wait('challenger join', () => player('Challenger'));
      expect(new Set(game().players.map(p=>p.id)).size===3,'duplicate seats');
      // Only set the initial order and dice. All decisions go through the normal UI.
      // Host, owner, challenger shuffles to owner, challenger, host.
      const roll = App.game._roll;
      App.game._roll = function(...args) {
        // Two 2+3 rolls reach Grønland, then 1+3 hits Toll Ring on host timeout.
        const save = Math.random, dice = this.s.rollSeq<2 ? [.20,.36] : [.01,.36];
        Math.random = () => dice.length ? dice.shift() : save();
        try { return roll.apply(this,args) } finally { Math.random=save }
      };
      const save = Math.random;
      try { Math.random=()=>.01; id('btnStart').click() } finally { Math.random=save }
    } else {
      expect(id('joinCode').value===query.get('room'),'invite did not fill code');
      id('btnJoin').click();
    }
    await wait('start', () => game()?.phase==='playing');
    expect(game().players.length===3,'seat count');
  }
  async function exercise() {
    await connect();
    const owns = () => game().props[5]?.owner===player('Owner').id;
    if (role==='rejoin') {
      expect(App.myId===player('Owner').id && owns() && player('Owner').money===BALANCE.startMoney-750,'lost rejoined seat');
      tell('rejoined'); window.slowFrames=true;
      return;
    }
    expect(active().name==='Owner','wrong order');
    expect(game().deadline>Date.now() && game().decision==='roll','missing turn deadline');
    if (owner) {
      for(let i=0;i<12;i++) id('world').dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:120}));
      await pause(900);
      expect(Director.isMap, 'wheel failed to reach map');
      expect(visible(id('seconds')) && /\d/.test(id('seconds').textContent),'no map countdown');
      expect(visible(id('turnInfo')) && /your turn/i.test(id('turnInfo').textContent), 'turn hidden in map');
      const current = document.querySelector('#heads .head.active');
      expect(visible(current) && /Owner/.test(current.textContent), 'missing active player on map');
      const hits = new Set();
      for (let x=8;x<innerWidth;x+=18) for (let y=8;y<innerHeight;y+=18) {
        const tile = OsloCity.hit(x,y);
        if (tile>=0 && document.elementFromPoint(x,y)===id('world')) hits.add(tile);
      }
      expect(hits.size===SQUARES.length,'map reachable tile count '+hits.size);
      await act(/roll/i);
      tell('all map tiles reachable and roll available');
    }
    await wait('roll 1', () => game().rollSeq===1);
    expect(player('Owner').pos===5 && game().offer===5, 'did not reach Grønland');
    await pause(220);
    expect(App.animating,'no movement');
    expect(visible(id('dice'))===owner,'dice overlay on the wrong client');
    const home = OsloCity.project(0);
    if(host) inspectSquare(27);
    const hash = boardHash();
    await pause(1120);
    expect(boardHash()!==hash,'static board');
    await wait('Grønland caption', () => /Owner/i.test(id('line').textContent) && /Grønland/i.test(id('line').textContent));
    tell('arrival',id('line').textContent);
    if (!owner) {
      const after = OsloCity.project(0);
      expect(Math.hypot(after[0]-home[0],after[1]-home[1])<1,'spectator camera chased a roll');
    }
    if(host) {
      expect(visible(id('inspect')) && /Barcode/.test(id('lotInfo').textContent),'remote arrival closed the inspector');
      id('dismissLot').click();
    }
    if (owner) {
      await pause(600);
      expect(Director.isMap,'map zoom lost on travel');
      await act(/buy/i);
    }
    await wait('purchase',owns);
    expect(player('Owner').money===BALANCE.startMoney-1000,'wrong price');
    inspectSquare(5);
    expect(/Owner.*250/.test(id('lotInfo').textContent),'owner/rent missing after purchase');
    id('dismissLot').click();
    expect(!buttons().some(b => /end turn|done/i.test(b.textContent)),'unnecessary finish button');
    await wait('auto-end after purchase', () => active().name==='Challenger', 4000);
    tell('auto-end');
    if (challenger) await act(/roll/i);
    await wait('challenge', () => game().rollSeq===2 && game().challenge?.idx===5);
    expect(game().challenge.rent===250 && game().challenge.game==='mash','invalid challenge');
    if(owner) {
      id('showDeeds').click();
      expect(visible(id('deedShelf')),'spectator hand locked while challenger rolls');
    }
    await wait('rent caption',()=>/Challenger.*Grønland.*Owner.*250/.test(id('line').textContent));
    await wait('cutscene', () => document.querySelector((challenger?'#stage':'#rentWatch')+' .cutscene'));
    if (challenger) {
      expect(visible(id('stage'))&&!visible(id('rentWatch')),'challenger lost the full-screen game');
      await wait('minigame',()=>document.querySelector('#stage .mg canvas') && !document.querySelector('.mg-intro'),16000);
      await pause(700);
      for(let i=0;i<6;i++) {
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true}));
        await pause(150);
      }
      tell('pressed six times');
    } else {
      const pane=id('rentWatch');
      if(owner) {
        expect(visible(id('deedShelf'))&&!visible(pane),'challenge took over the deed hand');
        id('showDeeds').click();
      }
      expect(!visible(id('stage')) && visible(pane),'spectator board was blocked');
      expect(pane.querySelector('.watchName').textContent==='Challenger','wrong player preview');
      expect(pane.querySelector('.watchStake').textContent==='250 kr to '+(owner?'you':'Owner'),'wrong rent recipient');
      const width=pane.offsetWidth;
      pane.querySelector('.watchSize').click();
      expect(pane.offsetWidth>width,'preview did not expand');
      pane.querySelector('.watchFold').click();
      expect(!visible(id('watchFrame')),'preview did not fold');
      pane.querySelector('.watchFold').click();
      expect(visible(id('watchFrame')) && pane.offsetWidth===width,'preview did not return');
      expect(!visible(id('stage')) && visible(id('world')),'preview hid the city');
      // At 6 presses, the partially filled bar is orange at x=145, still dark at x=400.
      // This cannot pass with a static preview or a new game running on the spectator.
      const live = () => document.querySelector('#rentWatch .mg canvas[data-live]');
      await wait('observer canvas',()=>visible(live()),16000);
      const orange = x => {
        if (!live()) return false;
        const [r,g,b] = live().getContext('2d').getImageData(x,465,1,1).data;
        return r>170 && g>90 && g<205 && b<100;
      };
      expect(!orange(145),'unexpected initial score');
      await wait('observer score',()=>orange(145) && !orange(400),8500);
      tell('observed live input');
    }
    await wait('rent',()=>player('Owner').money===BALANCE.startMoney-750,14000);
    const cast=[...document.querySelectorAll('.rentCast')];
    expect(cast.length===2 && /Challenger.*−250/.test(cast[0].textContent) &&
      /Owner.*\+250/.test(cast[1].textContent), 'rent outcome failed to identify both players');
    expect(player('Challenger').money===BALANCE.startMoney-250 && owns(),'rent desync');
    tell('rent synchronized');
    await wait('host next',()=>active().name==='Host');
    const due = game().deadline;
    if (owner) {
      App.net.close(); tell('left'); return;
    }
    if (host) {
      await wait('disconnect',()=>!player('Owner').connected);
      tell('disconnected',App.code);
      await wait('return',()=>player('Owner').connected);
      expect(game().players.length===3 && owns() && player('Owner').money===BALANCE.startMoney-750,'host desync after rejoin');
      expect(game().deadline===due,'arrival changed decision deadline');
      tell('restored');
    }
    window.slowFrames=true;
    await wait('idle auto-roll',()=>game().rollSeq===3,44000);
    expect(Date.now()>=due-100 && Date.now()<due+800,'idle auto-roll missed deadline');
    expect(player('Host').pos===4 && player('Host').money===BALANCE.startMoney-1000,'timeout debit incorrect');
    window.slowFrames=false;
    await wait('tax auto-end',()=>active().name==='Owner',8000);
    tell('timeout and tax passed');
  }
  exercise().catch(e => tell('error',e.stack||String(e)));
}

function orchestrate() {
  const log = document.querySelector('pre'), frames = {}, captions = new Set();
  let done=false, results=0, joins=0, guests=0;
  function child(role,room='') {
    const f = document.createElement('iframe');
    frames[role]=f;
    f.src='index.html?local=1&qa='+role+(room?'&room='+room:'');
    f.style='position:absolute;top:0;left:0;border:0';
    f.width=role==='host'?1280:1120; f.height=role==='host'?720:680;
    document.body.append(f);
  }
  function finish(status) {
    done=true; log.textContent+='\n'+status;
    Object.values(frames).forEach(f=>f.remove());
  }
  window.onmessage=e=>{
    if(done)return;
    const {role,what,value}=e.data||{};
    if(frames[role]?.contentWindow!==e.source)return;
    const detail=(what==='error'||what==='arrival') ? ' '+value : '';
    log.textContent+='\n'+Math.round(performance.now())+' '+role+' '+what+detail;
    if(what==='error')return finish('QA_FAILED');
    if(what==='invite owner')child('owner',value);
    if(what==='invite challenger')child('challenger',value);
    if(what==='arrival')captions.add(value);
    if(what==='observed live input')guests++;
    if(what==='disconnected') { frames.owner.remove(); child('rejoin',value) }
    if(what==='rejoined' || what==='restored')joins++;
    if(what==='timeout and tax passed' && ++results===2) {
      finish(captions.size===1 && joins===2 && guests===2 ? 'QA_PASSED' : 'QA_FAILED: missing events or mismatched captions');
    }
  };
  setTimeout(()=>{if(!done)finish('QA_TIMEOUT')},102000);
  child('host');
}
const script = fn => '<script>('+fn.toString()+')();</script>';
try {
  for(const entry of ['js','css','assets/backgrounds','assets/characters',...fs.readdirSync(source).filter(name=>name.endsWith('.css'))]) {
    const file=path.join(source,entry);
    if(fs.existsSync(file))fs.cpSync(file,path.join(dir,entry),{recursive:true});
  }
  let html=fs.readFileSync(path.join(source,'index.html'),'utf8')
    .replace(/<body[^>]*>/i,m=>m+script(setup)).replace(/<\/body>/i,()=>script(play)+'</body>');
  // file:// may redact cross-script exceptions as "Script error". Opt in to
  // inline copies for diagnostic line numbers, never for normal regression runs.
  if (process.env.QA_INLINE) html=html.replace(/<script src="(js\/[\w.-]+\.js)[^"]*"><\/script>/g,(tag,file)=>{
    const src=path.join(dir,file);
    if (!fs.existsSync(src) || file.endsWith('.min.js')) return tag;
    return '<script>'+fs.readFileSync(src,'utf8').replace(/<\/script/gi,'<\\/script')+'\n//# sourceURL='+file+'\n</script>';
  });
  fs.writeFileSync(path.join(dir,'index.html'),html);
  const qa=path.join(dir,'qa.html');
  fs.writeFileSync(qa,'<!doctype html><meta charset="utf-8"><body><pre id="qa">QA</pre>'+script(orchestrate));
  const proc=spawnSync(chrome,['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking',
    '--disable-gpu','--mute-audio','--window-size=1440,940','--virtual-time-budget=103000','--dump-dom',
    '--user-data-dir='+path.join(dir,'profile'),pathToFileURL(qa).href],{windowsHide:true,encoding:'utf8',timeout:130000,maxBuffer:4194304});
  const report=proc.stdout?.match(/<pre id="qa">([\s\S]*?)<\/pre>/)?.[1];
  console.log(report||proc.stderr||proc.error||'No browser output');
  if(!report?.includes('QA_PASSED'))process.exitCode=1;
} finally {
  if(path.dirname(dir)===root && path.basename(dir).startsWith('oslo-regression-')) {
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100});
  }
}
