'use strict';
// node tests/ending.cjs. Local Chromium, fresh profile, no online room or API.
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const browser=[process.env.CHROME_BIN,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(f=>f&&fs.existsSync(f));
if(!browser)throw Error('Set CHROME_BIN to a local Chromium browser.');

function initChecks(){
  window.report=message=>document.querySelector('pre').textContent+=message+'\n';
  window.addEventListener('error',e=>report('ERROR '+(e.error?.stack||e.message)));
  window.addEventListener('unhandledrejection',e=>report('ERROR '+(e.reason?.stack||e.reason)));
  // Allow the browser's virtual clock to run a whole match ending in one pass.
  window.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),80);
  window.cancelAnimationFrame=clearTimeout;
}

async function checks(){
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const query=selector=>document.querySelector(selector);
  const see=el=>{
    const r=el.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1
  };
  function click(el,label){
    assert(el&&see(el)&&!el.disabled,'Missing target '+(label||el?.textContent));
    const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    assert(el.contains(hit),'Blocked '+el.textContent+' by '+hit?.id);
    el.click()
  }
  App.mouth.setMuted(true);
  $('name').value='Ada';
  assert(await createRoom()&&App.net instanceof LocalTransport,'No local room');
  const game=App.game;
  game.addPlayer({id:'bo',name:'Bo'});
  const random=Math.random;
  Math.random=()=>.99;
  try{game.start({minutes:0})}finally{Math.random=random}
  assert(game.cur.id===App.myId,'Unexpected opening player');
  game.cur.look={...OsloLooks.preset(1),head:8};
  game.cur.money=100;game.cur.pos=27;
  const cues=[],play=fx;
  fx=event=>{cues.push(event);play(event)};
  // A real outstanding bill leads to a real debtor choice, then a public movie.
  game.s.props[27]={owner:'bo',level:4};
  game._land(game.cur);
  await wait(300);
  assert(game.s.decision==='challenge'&&game.s.challenge.rent===15000,'Challenge did not start');
  game.act(App.myId,{type:'mgResult',id:game.s.challenge.id,success:false});
  await wait(540);
  assert(query('#stage .result')?.innerText.includes('owes'),'Result did not show unpaid rent');
  await wait(1350);
  assert(App.S.decision==='debt','Missing debt decision');
  click(query('[data-do="bankrupt"]'),'Declare bankruptcy');
  assert(!Ending.active&&!game.cur.bankrupt,'Unconfirmed concession');
  click(query('[data-do="confirm"]'),'Confirm bankruptcy with no assets');
  assert(Ending.active&&App.S.decision==='bankruptcy','Concession did not open the movie');
  const reel=$('caseReel');
  assert(reel.textContent.includes('Barcode')&&reel.textContent.includes(kr(14900)),'Missing cause or shortfall');
  assert(see(reel)&&see(reel.querySelector('canvas'))&&see(reel.querySelector('.caseStrip')),'Film outside viewport');
  assert(!Market.isOpen&&$('stage').classList.contains('hidden'),'Another overlay hid the film');
  await wait(3150);
  assert(reel.innerText.includes('payment plan'),'Court caption missing');
  game.commit();
  assert($('caseReel')===reel,'Same host state restarted the animation');
  await wait(3300);
  const saved=game.snapshot();
  Ending.render({});
  game.restore(saved);
  assert(Ending.active&&$('caseReel').innerText.includes('no deposit'),'Mid-film restore restarted at arrest');
  await wait(3780);
  assert(Ending.active&&$('caseReel').innerText.includes('standings'),'No closing case file');
  assert(['siren','gavel','cell','tally'].every(c=>cues.includes(c)),'Missing sound cues '+cues);
  assert(cues.filter(c=>c==='siren').length===1,'Siren replayed on restore');
  await wait(1650);
  assert(!Ending.active&&!$('caseReel')&&App.S.phase==='over','Movie did not close on game over');
  assert(query('.lastEdition h2').textContent==='Bo wins!','Wrong winning player');
  assert(query('.standings li.out').textContent.includes('Ada'),'Elimination not shown');
  assert(game.P('bo').stats.rentEarned===100&&game.P(App.myId).stats.rentPaid===100,'Missing partial rent attribution');
  report('Challenge loss, debt, confirmation, court, reconnect, cues, closing file and winner passed');

  // Sample the host offsets of the three possible outcomes as a spectator.
  const signatures=new Set();
  Ending.render({phase:'playing',decision:'bankruptcy',players:App.S.players,
    bankruptcy:{id:'remote',pid:'bo',variant:1,startedAt:Date.now()}});
  assert(!Ending.active,'An off-screen bankruptcy interrupted the board');
  Director.watch(true);
  for(let variant=0;variant<3;variant++){
    const b={id:'test'+variant,pid:'bo',variant,startedAt:Date.now()-8550};
    Ending.render({phase:'playing',decision:'bankruptcy',players:App.S.players,bankruptcy:b});
    const clue=['point to make','welcoming committee','one soul'][variant];
    assert($('caseReel').innerText.includes(clue),'Wrong branch '+variant);
    signatures.add(query('#caseReel canvas').toDataURL());
    Ending.render({})
  }
  assert(signatures.size===3,'Identical branch renders');
  Director.watch(false);
  report('All three outcomes produced different frames');

  const players=['Ola','<b>Haakon</b>','Cy','Phil','Lou','Toby','Hans','Guri'].map((name,i)=>({
    id:'id'+i,name,color:PLAYER_COLORS[i],money:20000-i*3100,bankrupt:i>5,look:OsloLooks.preset(i),
    stats:{rentEarned:i*400,biggestBill:i*2000,biggestAt:27,dodges:i,jail:i,comeback:i*1000,
      auctionWins:i,overpaid:i*900,trades:i,emotes:i}
  }));
  const ranking=players.map(p=>({id:p.id,name:p.name,worth:p.bankrupt?0:p.money}));
  Ending.awards({ranking,players});
  await wait(700);
  const rows=[...document.querySelectorAll('.standings li')];
  assert(rows.length===8&&rows.every(see),'Missing final standings');
  assert(rows[1].innerText.includes('<b>Haakon</b>'),'Player name treated as HTML');
  const tiles=[...document.querySelectorAll('.trophyGrid button')];
  assert(tiles.length===9&&tiles.every(see),'Incomplete award set');
  for(const tile of tiles){
    click(tile);
    assert(query('.afterword p').textContent.includes(tile.title),'Roast was not switched');
    assert($('line').textContent===tile.title&&!App.mouth.talking,'Muted readout did not respect preferences');
    assert(tile.getAttribute('aria-pressed')==='true','Inactive selection')
  }
  assert(tiles[1].title.includes('Barcode')&&tiles[1].title.includes('Guri'),'Missing bill details');
  assert(see(query('.lastEdition footer button')),'Exit off screen');
  Ending.awards({players:players.map(p=>({...p,stats:null})),ranking});
  assert(query('.trophyGrid button').innerText.toLowerCase().includes('deepest pockets'),'Old save awards failed');
  report('Eight-player standings, escaping, nine awards, muted readout and old-save fallback passed');
  report('ENDING_PASSED')
}

const tmp=path.resolve(os.tmpdir()),dir=fs.mkdtempSync(path.join(tmp,'oslo-ending-'));
const script=fn=>'<script>('+fn.toString()+')()</script>';
try{
  for(const entry of fs.readdirSync(root).filter(n=>n==='js'||n.endsWith('.css')))
    fs.cpSync(path.join(root,entry),path.join(dir,entry),{recursive:true});
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8')
    .replace(/<body[^>]*>/,m=>m+'<pre hidden></pre>'+script(initChecks))
    .replace('</body>',()=>script(checks)+'</body>');
  const page=path.join(dir,'index.html');
  fs.writeFileSync(page,html);
  const result=spawnSync(browser,['--headless=new','--disable-gpu','--disable-background-networking','--no-first-run',
    '--no-default-browser-check','--mute-audio','--window-size=1120,680','--dump-dom','--virtual-time-budget=18400',
    '--user-data-dir='+path.join(dir,'profile'),pathToFileURL(page).href+'?local=1'],{encoding:'utf8',windowsHide:true,timeout:75000});
  const report=result.stdout?.match(/<pre hidden[^>]*>([\s\S]*?)<\/pre>/)?.[1];
  console.log(report||result.stderr?.slice(-1000)||result.error||'No browser output');
  if(!report?.includes('ENDING_PASSED')||report.includes('ERROR'))process.exitCode=1;
}finally{
  if(path.dirname(dir)===tmp&&path.basename(dir).startsWith('oslo-ending-'))
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100})
}
