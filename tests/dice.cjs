'use strict';
// A real browser checks the number of pips on the two *rendered* top faces.
// Run from the game root with node tests/dice.cjs. No screenshots are saved.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const browser=[process.env.CHROME_BIN,
 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
 'C:/Program Files/Google/Chrome/Application/chrome.exe',
 '/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(f=>f&&fs.existsSync(f));
if(!browser)throw Error('Set CHROME_BIN to a local Chromium browser');

function check(){
 const log=document.createElement('pre');log.id='testReport';document.body.append(log);
 const expect=(ok,msg)=>{if(!ok)throw Error(msg)};
 function countFaces(){
  const cv=document.querySelector('#dice canvas'),scale=.151*cv.height;
  const w=Math.floor(3.4*scale),h=Math.floor(1.2*scale);
  // Only count contiguous central pip ink above the horizon of the near side.
  const {data}=cv.getContext('2d').getImageData((cv.width-w)/2,.46*cv.height-h,w,h);
  const mask=new Uint8Array(w*h);
  for(let i=0;i<mask.length;i++){
   const r=data[i*4],g=data[i*4+1],b=data[i*4+2];
   mask[i]=+(data[i*4+3]===255&&((r===27&&g===24&&b===40)||(r===178&&g===32&&b===45)))
  }
  const count=[0,0];
  for(let i=0;i<mask.length;i++){
   if(!mask[i])continue;
   let size=0;
   const stack=[i];mask[i]=0;
   while(stack.length){
    const p=stack.pop();size++;
    for(const q of [p+1,p-1,p+w,p-w]){
     if(mask[q]){stack.push(q);mask[q]=0}
    }
   }
   if(size>.014*scale*scale)count[Number(i%w>w/2)]++;
  }
  return count
 }
 try{
  App.myId='a';App.solo=true;prefs.fx=false;
    const s={phase:'playing',turn:0,rollSeq:0,dice:[1,1],log:[],decision:'roll',readyAt:Date.now(),deadline:Date.now()+37500,
   props:{27:{owner:'b',level:4},25:{owner:'b',level:0,mortgaged:true},23:{owner:'a',level:0}},
   players:['a','b'].map((id,i)=>({id,name:id,color:PLAYER_COLORS[i],money:15000,connected:true,pos:19}))};
  applyState(s);
  const chips=[...document.querySelectorAll('#throwGuide button')];
  expect(chips.length===11,'roll total range');
  for(const chip of chips){
   const b=chip.getBoundingClientRect();
   expect(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===chip,'covered risk button '+chip.textContent)
  }
  const label=n=>chips[n-2].getAttribute('aria-label');
  expect(label(8).includes('Barcode')&&label(8).includes(kr(15000)),'incorrect hotel rent');
  expect(label(4).includes('Own street')&&label(6).includes('Mortgaged'),'false rent risk');
  expect(label(2).includes('Drunk tank')&&label(5).includes(kr(2000)),'arrest/fine missing');
  expect(label(9).includes('Oslo S')&&label(9).includes(kr(BALANCE.passStart)),'start wrap');
  chips[6].click();
  expect(!$('inspect').hidden&&$('lotInfo').innerText.includes('Barcode'),'risk inspection');
  $('dismissLot').click();
  DiceThrow.preview({...s,players:[{...s.players[0],loan:1800,money:100},s.players[1]]});
  const forecast=[...document.querySelectorAll('#throwGuide button')];
  expect(forecast[7].getAttribute('aria-label').includes(kr(BALANCE.passStart-1800)),'loan repayment');
  expect(forecast[1].getAttribute('aria-label').includes('Auction'),'forced auction');
  DiceThrow.preview({...s,doubles:2});
  expect(document.querySelector('#throwGuide button').getAttribute('aria-label').includes('Three doubles'),'third doubles');
  let seq=0;
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){
   const from=a===1&&b===1?0:19,to=(from+a+b)%28;
   const state={...s,rollSeq:++seq,dice:[a,b],travel:{seq,from,legs:[{to},{to:27,kind:'jump'}]}};
   DiceThrow.start(state,0);
   DiceThrow.paint(730);
   expect(!$('diceTotal').textContent,'premature reveal');
   DiceThrow.paint(2440);
   const faces=countFaces();
   expect(faces[0]===a&&faces[1]===b,'rolled '+[a,b]+' but counted '+faces);
   expect($('diceTotal').querySelector('b').textContent===String(a+b),'wrong sum');
   expect($('diceTotal').textContent.includes(SQUARES[to].name),'wrong destination');
   if(a===1&&b===1)expect(!$('diceTotal').textContent.includes('Barcode'),'spoiled card');
   DiceThrow.clear()
  }
  DiceThrow.start({...s,travel:{seq:40,from:7,legs:[]},dice:[2,3]},2450);
  expect($('diceTotal').textContent.includes('Still locked'),'failed doubles');
  DiceThrow.clear();
  log.textContent='PASS · 36 live dice pairs, total and first landing, jail, hotel risk, mortgages, roll inspection'
 }catch(err){log.textContent=err.stack||err.message}
}

const root=path.resolve(__dirname,'..'),temp=path.resolve(os.tmpdir()),dir=fs.mkdtempSync(path.join(temp,'oslo-throw-'));
try{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8')
  .replace('<head>','<head><base href="'+pathToFileURL(root+path.sep).href+'">')
  .replace('</body>',()=>'<script>('+check.toString()+')()</script></body>');
 const page=path.join(dir,'test.html');
 fs.writeFileSync(page,html);
 const result=spawnSync(browser,['--headless=new','--no-first-run','--no-default-browser-check',
  '--disable-background-networking','--disable-gpu','--mute-audio','--window-size=1120,680','--dump-dom',
  '--user-data-dir='+path.join(dir,'profile'),pathToFileURL(page).href+'?local=1'],{encoding:'utf8',windowsHide:true,timeout:30000});
 const report=result.stdout?.match(/<pre id="testReport">([\s\S]*?)<\/pre>/)?.[1];
 console.log(report||result.error||result.stderr||'No browser output');
 if(!report?.startsWith('PASS'))process.exitCode=1
}finally{
 if(path.dirname(dir)===temp&&path.basename(dir).startsWith('oslo-throw-'))
  fs.rmSync(dir,{recursive:true,force:true,maxRetries:4,retryDelay:100})
}
