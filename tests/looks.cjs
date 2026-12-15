'use strict';
// node tests/looks.cjs. Uses a temporary profile and two local Chromium frames.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {spawnSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const root = path.resolve(__dirname,'..');
const browser = [process.env.CHROME_BIN,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(f => f && fs.existsSync(f));
if (!browser) throw Error('Set CHROME_BIN to your local Chromium or Edge browser');

function setup() {
  const role = new URLSearchParams(location.search).get('qa');
  window.tell = (event, data) => parent.postMessage({role,event,data},'*');
  addEventListener('error', e => tell('error',e.error?.stack || e.message+' '+e.lineno));
  addEventListener('unhandledrejection', e => tell('error',String(e.reason)));
  // Chromium's virtual clock normally advances only a single compositor frame.
  window.requestAnimationFrame = fn => setTimeout(()=>fn(performance.now()),50);
  window.cancelAnimationFrame = clearTimeout;
  if (role==='host') localStorage.setItem('oslo-look-v1','{"skin":-1}');
}

function exercise() {
  const role = new URLSearchParams(location.search).get('qa');
  const id = key => document.getElementById(key);
  const player = name => App.S?.players.find(p=>p.name===name);
  const pause = n => new Promise(resolve=>setTimeout(resolve,n));
  const expect = (ok,message) => {if(!ok) throw Error(message)};
  const same = (a,b) => JSON.stringify(OsloLooks.clean(a))===JSON.stringify(OsloLooks.clean(b));
  async function wait(label,test,ms=5500) {
    const start=Date.now();
    while(!test()) {
      if(Date.now()-start>ms) throw Error(label+' timeout. '+id('err').textContent+' '+JSON.stringify(App.S?.players));
      await pause(40);
    }
  }
  async function click(selector) {
    const el=document.querySelector(selector);
    expect(el && !el.disabled,'missing or disabled '+selector);
    el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    await pause(60);
    const r=el.getBoundingClientRect();
    expect(r.width && r.height && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),'blocked '+selector);
    el.click();
  }
  function pixels(canvas) {
    const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let hash=0,colors=new Set();
    for(let i=0;i<data.length;i+=28) {
      const rgb=data[i]*65536+data[i+1]*256+data[i+2];
      hash=(hash*33+rgb)|0;colors.add(rgb);
    }
    expect(colors.size>12,'blank character canvas');
    return hash;
  }
  async function open(button) {
    await click(button);
    await wait('studio open',()=>Studio.isOpen);
    await pause(350);
  }
  async function finish(button) {
    await click(button);
    await wait('studio close',()=>!Studio.isOpen);
    await pause(100);
  }
  async function edit(button,head,skin) {
    await open(button);
    const style={head,skin,hair:3,facial:2,eyes:3,outfit:4,dye:9,accent:7};
    const select=key=>click('#studio [data-field="'+key+'"][data-index="'+style[key]+'"]');
    await select('head');await select('hair');
    await click('#studio [data-tab="face"]');
    await select('skin');await select('eyes');await select('facial');
    await click('#studio [data-tab="outfit"]');
    await select('outfit');await select('dye');await select('accent');
    await finish('#studioSave');
    const look=getMyLook();
    expect(same(look,style),'selected options not saved');
    expect(same(look, JSON.parse(localStorage.getItem('oslo-look-v1'))),'stored look mismatch');
    return look;
  }
  async function png() {
    // Intercept the download in this disposable document, keeping it in memory.
    let link;
    const trap=e=>{
      if(e.target.matches('a[download]')) {e.preventDefault();link=e.target}
    };
    document.addEventListener('click',trap,true);
    await click('#studioDownload');
    await wait('PNG creation',()=>link);
    document.removeEventListener('click',trap,true);
    expect(link.download==='Host.png' && link.href.startsWith('blob:'),'wrong character filename or blob');
    const file=await (await fetch(link.href)).blob();
    expect(file.type==='image/png','not a PNG');
    const bitmap=await createImageBitmap(file);
    expect(bitmap.width===1024 && bitmap.height===1536,'unexpected output resolution');
    const copy=document.createElement('canvas');
    copy.width=bitmap.width;copy.height=bitmap.height;
    const ctx=copy.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
    pixels(copy);
    expect(ctx.getImageData(0,0,1,1).data[3]===0,'background is opaque');
    tell('transparent named PNG verified');
  }
  function seats() {
    const host=player('Host'),guest=player('Guest');
    expect(host?.look?.head===1 && host.look.skin===4,'host look replaced');
    expect(guest?.look?.head===8 && guest.look.skin===6,'guest look replaced');
    expect(host.color===PLAYER_COLORS[0] && guest.color===PLAYER_COLORS[1],'seat colors lost');
    expect(host.id!==guest.id && App.S.players.length===2,'bad seat assignments');
  }
  async function action(label) {
    const selector='#actions button.primary';
    await wait('action '+label,()=>label.test(document.querySelector(selector)?.textContent),8000);
    await click(selector);
  }
  async function challenge() {
    // Both the owner and the returning guest must see the guest's original
    // match outfit, even though the personal preference has been reset.
    if(role==='host') {
      await action(/roll/i);
      await action(/buy/i);
    } else await action(/roll/i);
    const victim=()=>document.querySelector((role==='host'?'#rentWatch':'#stage')+' .cut-victim canvas');
    await wait('customized rent cutscene',victim,10000);
    expect(id('stage').classList.contains('hidden')===(role==='host'),'only the rent debtor should get the full-screen challenge');
    expect(App.S.props[3]?.owner===player('Host').id,'wrong street owner');
    const p=player('Guest');
    expect(App.S.challenge?.victim===p.id,'wrong player facing rent');
    const reference=document.createElement('canvas');
    reference.width=320;reference.height=400;
    const g=reference.getContext('2d');g.translate(160,390);g.scale(1.85,1.85);
    drawActor(g,1,{look:p.look,color:p.color,mood:'sad',view:'right3',time:1});
    expect(pixels(victim())===pixels(reference),'character changed during rent scene');
    tell('cutscene verified');
  }
  async function host() {
    expect(!getMyLook(),'accepted malformed stored character');
    const look=await edit('#editLook',1,4);
    for(const bad of [{...look,head:-1},{...look,skin:1.25},{...look,eyes:'2'},{...look,dye:1e6},{...look,id:'other'}])
      expect(!OsloLooks.clean(bad),'malformed look accepted');
    await open('#editLook');
    const preview=id('studioPreview'), start=pixels(preview),view=Studio.view;
    await png();
    await click('#studioRight');await pause(200);
    expect(Studio.view!==view && pixels(preview)!==start,'rotation did not render');
    const walking=id('studioWalk').getAttribute('aria-pressed');
    await click('#studioWalk');
    expect(walking!==id('studioWalk').getAttribute('aria-pressed'),'walk toggle did not change');
    await click('#studioShuffle');
    await finish('#studioCancel');
    expect(same(look,getMyLook()),'cancel changed saved look');
    tell('preview, cancel and validation passed');
    await click('#btnCreate');
    await wait('host room',()=>player('Host'));
    expect(same(look,player('Host').look),'host creation ignored customization');
    tell('invite',App.code);
    await wait('guest appearance',()=>player('Guest')?.look?.head===5);
    const guestId=player('Guest').id;
    await wait('waiting room edit',()=>player('Guest')?.look?.head===8);
    seats();
    // Fix the initial shuffle and make both players roll 1+2 onto Vaterland.
    const random=Math.random,roll=App.game._roll;
    App.game._roll=function(...args) {
      const dice=[.03,.25];
      Math.random=()=>dice.length?dice.shift():random();
      try {return roll.apply(this,args)} finally {Math.random=random}
    };
    Math.random=()=>.9;
    try {await click('#btnStart')} finally {Math.random=random}
    await wait('match',()=>App.S?.phase==='playing');
    seats();
    const deadline=App.S.deadline;
    await wait('disconnect',()=>!player('Guest').connected);
    tell('rejoin',App.code);
    await wait('connection restored',()=>player('Guest').connected);
    seats();
    expect(player('Guest').id===guestId && App.S.deadline===deadline,'rejoin changed identity or clock');
    const saved=loadSaved();
    expect(saved.s.players.every(p=>same(p.look, player(p.name).look)),'match save missing characters');
    await challenge();
    tell('host verified');
  }
  async function guest() {
    // The two test tabs share a profile. A new personal preference must never
    // change an existing match seat, including when that player reconnects.
    if(role==='return') {
      expect(getMyLook()?.head===8,'appearance not saved across reload');
      await open('#editLook');await click('#studioReset');await finish('#studioSave');
      expect(!getMyLook(),'reset did not restore seat default');
      await click('#btnJoin');
      await wait('restored seat',()=>App.S?.phase==='playing');
      seats();
      expect(App.myId===player('Guest').id,'wrong player restored');
      await challenge();
      tell('guest verified');return;
    }
    await edit('#editLook',5,2);
    await click('#btnJoin');
    await wait('guest joined',()=>player('Guest')?.look?.head===5);
    const sendLook=look=>App.net.sendHost({t:'act',rollSeq:App.S.rollSeq,a:{type:'look',look}});
    sendLook({...getMyLook(),head:-1});
    await pause(250);
    expect(player('Guest').look?.head===5,'malformed edit changed appearance');
    await edit('#roomLook',8,6);
    await wait('playing',()=>App.S?.phase==='playing');
    seats();
    sendLook(OsloLooks.preset(3));
    await pause(200);
    seats();
    // Record the actual looks passed to the canvas renderer on both zoom levels.
    const paint=window.drawActor, drawn=new Set();
    window.drawActor=(ctx,seat,pose)=>{
      if(ctx.canvas===id('world') && pose.look) drawn.add(pose.look.head);
      return paint(ctx,seat,pose);
    };
    await wait('street characters',()=>drawn.has(1)&&drawn.has(8));
    await click('#map');await pause(1000);drawn.clear();
    await wait('map characters',()=>drawn.has(1)&&drawn.has(8));
    window.drawActor=paint;
    tell('lobby edits, match lock and rendering passed');
    App.net.close();
  }
  App.mouth.setMuted(true);
  id('name').value=role==='host'?'Host':'Guest';
  (role==='host'?host():guest()).catch(e=>tell('error',e.stack||String(e)));
}

function orchestrate() {
  const log=document.querySelector('pre'), frames={};
  let finished=false,checks=0;
  function add(role,code='') {
    const f=frames[role]=document.createElement('iframe');
    f.width=role==='host'?1440:1120; f.height=role==='host'?900:680;
    f.style='position:absolute;inset:0;border:none';
    f.src='index.html?local=1&qa='+role+(code?'&room='+code:'');
    document.body.appendChild(f);
  }
  function end(status) {
    finished=true;log.textContent+='\n'+status;
    Object.values(frames).forEach(f=>f.remove());
  }
  window.onmessage=e=>{
    const {role,event,data}=e.data||{};
    if(finished || frames[role]?.contentWindow!==e.source)return;
    log.textContent+='\n'+role+' '+event;
    if(event==='error')return end('FAILED '+data);
    if(event==='invite')add('guest',data);
    if(event==='rejoin'){frames.guest.remove();add('return',data)}
    if((event==='host verified'||event==='guest verified')&&++checks===2)end('LOOKS_PASSED');
  };
  setTimeout(()=>{if(!finished)end('TIMEOUT')},31000);
  add('host');
}
const tmp=path.resolve(os.tmpdir()),dir=fs.mkdtempSync(path.join(tmp,'oslo-looks-'));
const script=fn=>'<script>('+fn.toString()+')();</script>';
try {
  for(const entry of fs.readdirSync(root).filter(n=>n==='js'||n.endsWith('.css')))
    fs.cpSync(path.join(root,entry),path.join(dir,entry),{recursive:true});
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8')
    .replace(/<body[^>]*>/,m=>m+script(setup)).replace('</body>',()=>script(exercise)+'</body>');
  fs.writeFileSync(path.join(dir,'index.html'),html);
  const test=path.join(dir,'test.html');
  fs.writeFileSync(test,'<!doctype html><meta charset="utf-8"><body><pre>Characters</pre>'+script(orchestrate));
  const proc=spawnSync(browser,['--headless=new','--disable-gpu','--disable-background-networking','--no-first-run',
    '--no-default-browser-check','--mute-audio','--window-size=1500,970','--dump-dom','--virtual-time-budget=32000',
    '--user-data-dir='+path.join(dir,'profile'),pathToFileURL(test).href],{encoding:'utf8',windowsHide:true,timeout:70000});
  const report=proc.stdout?.match(/<pre>([\s\S]*?)<\/pre>/)?.[1];
  console.log(report||proc.stderr||proc.error||'No browser output');
  if(!report?.includes('LOOKS_PASSED'))process.exitCode=1;
} finally {
  if(path.dirname(dir)===tmp && path.basename(dir).startsWith('oslo-looks-'))
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100});
}
