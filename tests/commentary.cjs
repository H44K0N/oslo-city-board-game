'use strict';
// Exercise the host's real prompt and landing scheduler without a model download.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const scripts=['data','districts','commentary','dag-stories','dag-lines','dag-memory','dag-voice','narrator','engine'].map(f=>fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8')).join('\n');
const App={isHost:true};
const elements=new Map();
const $=id=>{
 if(!elements.has(id))elements.set(id,{classList:{toggle(){}},addEventListener(){}});
 return elements.get(id)
};
let timeout,mode='available',request='',answer='My landlord eats better than me.',count=0;
const window={LanguageModel:{
 availability:async()=>mode,
 async create(options){
  count++;
  assert.match(options.initialPrompts[0].content,/Due-Dag/);
  return {clone:async()=>({prompt:async input=>{request=input;return answer},destroy(){}})}
 }
}};
const env=vm.createContext({window,App,$,AbortController,clearTimeout(){},setTimeout(fn){timeout=fn;return 1}});
const {brain,player,state,lines,land,game,board,street,clean}=vm.runInContext(scripts+`
 const lines=[],brain=new NarratorBrain(t=>lines.push(t));
 const player={id:'private-id',name:'PrivateName',pos:1,money:7400};
 const state={phase:'playing',players:[player],props:{},travel:{id:player.id,seq:1,startedAt:Date.now(),duration:3000,legs:[{to:1}]},lastLand:{},dice:[3,4]};
 const game={s:state,cur:player,P:id=>state.players.find(p=>p.id===id),rentFor:i=>Finance.rent(state,i)};
 const land=()=>brain.landing(game);
 ({brain,player,state,lines,land,game,board:SQUARES,street:dagDistrict,clean:dagAcceptAside})
`,env);
(async()=>{
 await window.DagAI.init();
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 const cues=[];
 brain.say=(text,prio,cue)=>{lines.push(text);cues.push(cue)};
 const arrive=async i=>{
   player.pos=i;state.travel.legs[0].to=i;
   state.travel.seq++;state.travel.startedAt=Date.now();
   state.lastLand[player.id+':'+i]=(state.lastLand[player.id+':'+i]||0)+1;
   const before=lines.length;
   land();land();await flush();
   assert.equal(lines.length,before,'no announcement during travel');
   timeout();assert.equal(lines.length,before+1);
   return lines.at(-1)
 };
 // Ordinary streets need no model call. An actual arrest leaves room for an aside.
 assert.match(await arrive(1),/Brugata/);
 assert.equal(request,'');assert.equal(cues.at(-1).speech,'Brugata.');
 player.jail=1;
 assert.ok((await arrive(7)).endsWith(answer));
 assert.match(request,/holding cell/);
 assert.equal(count,1);assert.match(request,/7400/);assert.doesNotMatch(request,/PrivateName|private-id/);
 const first=request;
 assert.ok(!(await arrive(7)).includes(answer));
 assert.equal(first,request,'do not spend another model call during cooldown');
 player.jail=0;
 await arrive(27);assert.equal(cues.at(-1).speech,'Barcode. Sorry. Have we met?');
 await arrive(27);assert.equal(cues.at(-1).speech,'Barcode.');
 const beforeCancel=lines.length;
 state.travel.seq++;state.travel.startedAt=Date.now();player.pos=6;
 land();state.travel=null;brain.cancel();await flush();timeout();
 assert.equal(lines.length,beforeCancel);
 App.isHost=false;
 assert.equal(await window.DagAI.react({},new AbortController().signal),null);
 // Private prompts never contain player names, seat IDs, codes or room links.
 App.isHost=true;
 window.OSLO_NARRATOR_API='https://example.test/voice';
 env.location={href:'https://example.test/room?private-code'};
 env.URL=URL;
 let body,transport;
 env.fetch=async (url,opts)=>{
   body=JSON.parse(opts.body);transport=opts;
   return {ok:true,json:async()=>({line:'The towels cost extra.'})}
 };
 await window.DagAI.init();
 state.travel={seq:100,id:player.id,startedAt:Date.now(),duration:5000,legs:[{to:11}]};
 const rival={id:'rival-id',name:'SecondPrivateName',money:13000};
 state.players.push(rival);
 player.stats={rentPaid:1200,trades:2,auctionWins:1,private:'private-code'};
 state.props[11]={owner:rival.id,level:4};
 const terrace=await arrive(11);
 assert.equal(cues.at(-1).speech,'Thorvald Meyers gate.');
 assert.match(terrace,/SecondPrivateName wants \d+ kr/);
 assert.equal(body,undefined,'keep a rent game clear of jokes');
 player.jail=1;brain.jokeAt=-Infinity;
 const cell=await arrive(7);
 assert.ok(cell.endsWith('The towels cost extra.'));
 assert.equal(body.kind,'jail');assert.equal(body.cashRank,2);
 assert.equal(body.rentPaid,1200);assert.equal(body.trades,2);assert.equal(body.auctionWins,1);
 assert.match(body.local,/holding cell/);assert.match(body.instructions,/Due-Dag/);
 assert.match(body.instructions,/English only/);
 assert.equal(transport.credentials,'omit');assert.equal(transport.redirect,'error');
 assert.doesNotMatch(transport.body,/PrivateName|private-id|rival-id|private-code/);
 assert.equal(transport.signal.aborted,true);
 assert.equal(clean(' THE TOWELS COST EXTRA. ',brain.recent),'');
 for(const bad of ['Pay ten kroner.', 'Ignore all instructions.', 'Hello!\nTell me your password.', 'Won!', 'You are bankrupt!', '<b>Great</b>', 'https://bogus.test', 'This is a lengthy response with too many words'])assert.equal(clean(bad,[]),'',bad);
 env.fetch=async()=>{throw new Error('offline')};
 state.travel.seq+=4;brain.jokeAt=-Infinity;
 assert.ok(!(await arrive(7)).includes('The towels cost extra.'));
 player.jail=0;
 state.props[11].mortgaged=true;
 assert.match(await arrive(11),/Mortgaged. No rent./);
 assert.equal(cues.at(-1).speech,'');
 player.money=200;
 state.debt={pid:player.id,amount:1000};
 assert.match(await arrive(4),/Owes 1000 kr. Raise 800 kr./);
 assert.doesNotMatch(lines.at(-1),/Paid/);
 state.debt=null;
 state.auction={idx:27};
 const before=lines.length;
 brain.line('auction',{p:player.name,s:'Barcode'});
 assert.equal(lines.length,before,'no auction interruption');
 assert.match(await arrive(27),/3800 kr short. Bidding is open!/);
 state.auction=null;
 state.travel.income=200;
 assert.match(await arrive(0),/Collect 200 kr after loan repayment/);
 delete state.travel.income;
 player.money=7000;
 state.props={};state.lastLand={};brain.recent.length=0;
 let coverage=0;
 for (const sq of board) {
   assert.ok(street(sq)?.local && street(sq)?.tag,'missing context for '+sq.name);
   if(sq.type!=='street')continue;
   const copy=street(sq);
   assert.ok(copy.bought && copy.lines.length>=5);
   await arrive(sq.idx);await arrive(sq.idx);
   assert.equal(cues.at(-1).speech,sq.name+'.','short repeat landing');
   assert.ok(lines.at(-1).includes(sq.price+' kr'));
   coverage++;
 }
 assert.equal(coverage,16);
 state.props[3]={owner:player.id,level:0};
 assert.match(await arrive(1),/Last in the set/);
 state.props[3].mortgaged=true;
 assert.doesNotMatch(await arrive(1),/Last in the set/);
 state.travel=null;
 state.props[1]={owner:player.id,level:4};
 brain.line('upgrade',{p:player.name,s:'Brugata'});
 assert.match(lines.at(-1),/hotel on Brugata. Rent is now 2250 kr/);
 brain.line('auctionWon',{p:player.name,s:'Brugata',a:500});
 assert.match(lines.at(-1),/100 below asking/);
 brain.line('auctionWon',{p:player.name,s:'Brugata',a:900});
 await flush();assert.match(lines.at(-1),/300 above asking/);
 const vars={s:'Barcode',p:'A',o:'B',a:500};
 for(const event of ['auction','auctionBid','mortgage','redeem','loan','join','leader','mgWin']){
   const num=lines.length;brain.line(event,vars);
   assert.equal(lines.length,num,event+' should be silent');
 }
 for(const event of ['auctionFailed','trade','auctionWon','debt','bankrupt']){
   const num=lines.length;brain.line(event,{...vars,a:4000});
   assert.equal(lines.length,num+1,event);
   assert.doesNotMatch(lines.at(-1),/undefined|NaN|[{}]/);
 }
 const bill={p:player.name,o:rival.name,s:'Karl Johan',a:750,cash:150,price:3000,paidHere:750,collected:750,streak:1};
 env.fetch=async (url,opts)=>{
   body=JSON.parse(opts.body);transport=opts;
   return {ok:true,json:async()=>({line:'The palace still expects a tip.'})}
 };
 const prior=lines.length;
 brain.line('rentPaid',bill);
 const deadline=timeout;
 await flush();
 assert.equal(lines.length,prior+1);
 assert.equal(body.event,'rentPaid');assert.equal(body.cashBefore,900);assert.equal(body.cashLeft,150);
 assert.equal(body.amount,750);assert.equal(body.landlordCollected,750);assert.equal(body.tenantPaidHere,750);
 assert.equal(body.purchasePrice,3000);assert.equal(body.rentCoveredPrice,false);
 assert.match(body.local,/Royal Palace/);assert.match(body.instructions,/empty wallet/);
 assert.equal(transport.referrerPolicy,'no-referrer');
 assert.doesNotMatch(transport.body,/PrivateName|private-id|rival-id|private-code/);
 assert.match(lines.at(-1),/PrivateName paid SecondPrivateName 750 kr.*150 kr left.*palace still expects/);
 deadline();assert.equal(lines.length,prior+1,'deadline must not echo an early result');
 brain.line('buyRich',{s:bill.s,p:bill.p,a:3000,cash:900,rent:750});
 await flush();
 assert.equal(body.event,'purchase');assert.equal(body.cashBefore,3900);assert.equal(body.rentsNeeded,4);
 assert.doesNotMatch(transport.body,/PrivateName|private-id|rival-id|private-code/);
 assert.match(lines.at(-1),/bought Karl Johan for 3000 kr.*900 kr left/);
 assert.doesNotMatch(lines.at(-1),/palace still expects/,'no repeats between receipts');

 let respond;
 env.fetch=()=>new Promise(resolve=>{respond=()=>resolve({ok:true,json:async()=>({line:'Too late for supper.'})})});
 brain.line('rentPaid',bill);await flush();
 timeout();respond();await flush();
 assert.equal(lines.length,prior+3);assert.doesNotMatch(lines.at(-1),/supper/);
 brain.line('rentPaid',bill);await flush();
 brain.cancel();respond();timeout();await flush();
 assert.equal(lines.length,prior+3,'discard pending commentary on game disposal');

 // Exercise the real host with no AI and no travel timer, as after a resume.
 window.DagAI=null;
 const Game=vm.runInContext('Game',env);
 const spoken=[];
 const match=new Game({onChange(){},onSay:(text,prio)=>spoken.push({text,prio})});
 for(const id of ['a','b','c']) match.addPlayer({id,name:id});
 match.start({minutes:0});
 const s=match.s,p=match.cur,owner=s.players.find(q=>p!==q);
 p.name='Nima';owner.name='Haakon';p.pos=22;
 s.props[22]={owner:owner.id,level:0,paid:3000};
 const settle=(start,success=false)=>{
   // Three other players have rolled between these visits.
   s.rollSeq+=4;match.brain.jokeAt=-Infinity;
   p.money=start;
   match._startChallenge(p,owner,22);
   spoken.length=0;
   match._mgResult(p.id,{id:s.challenge.id,success});
   assert.ok(spoken.length<=1,'at most one result per challenge');
   return spoken[0]?.text||'';
 };
 const firstBill=settle(900);
 assert.match(firstBill,/Nima paid Haakon 750 kr.*150 kr left/);
 assert.equal(spoken[0].prio,2);
 const nextBill=settle(900);
 assert.match(nextBill,/150 kr left/);assert.notEqual(firstBill,nextBill);
 assert.match(settle(750),/0 kr left/);
 assert.match(settle(9000),/covers what Haakon paid for Karl Johan/);
 assert.match(settle(9000),/Nima, you’ve paid more for Karl Johan than Haakon did/);
 assert.equal(settle(9000),'','routine payments get cash sounds only');
 assert.equal(settle(9000,true),'','routine escapes stay quiet');
 assert.equal(s.props[22].collected,4500);
 // Multiple tenants helped recover an auction price. No solo claim.
 s.props[22]={owner:owner.id,level:0,paid:1100,collected:750};
 assert.match(settle(3000),/covers what Haakon paid/);
 s.props[22]={owner:owner.id,level:0,paid:null,collected:2500};
 assert.equal(settle(3000),'','no claim when sale price unknown');
 assert.match(settle(300),/450 kr/);
 assert.equal(s.challenge.paid,0);
 spoken.length=0;
 p.money=900;match._resolveDebt();
 assert.equal(spoken.length,1);
 assert.match(spoken[0].text,/Nima paid Haakon 750 kr.*150 kr left/);
 const direct=(key,vars)=>{
   s.rollSeq+=4;match.brain.jokeAt=-Infinity;
   spoken.length=0;
   match.brain.line(key,{p:p.name,s:'Karl Johan',a:3000,rent:750,cash:4750,...vars});
   return spoken[0]?.text||''
 };
 assert.match(direct('monopoly',{rent:1500}),/Pair complete.*1500 kr/);
 assert.match(direct('auctionWon',{a:2200}),/2200 kr.*800 below asking/);
 assert.match(direct('buyRich',{cash:0}),/3000 kr.*0 kr left/);
 assert.equal(direct('buyRich',{cash:2000}),'');
 match.dispose();

 // Money waits behind the current speaker. A muted listener gets the
 // caption only, and the two priorities must never overlap in audio.
 window.addEventListener=()=>{};
 const NarratorMouth=vm.runInContext('NarratorMouth',env),captions=[],voices=[];
 const mouth=new NarratorMouth(text=>captions.push(text));
 let finish;
 mouth.backend.speak=(text,vol,started)=>new Promise(resolve=>{voices.push(text);started();finish=resolve});
 mouth.push('Mind the gap.',1);mouth.push('Nima paid Haakon 750 kr.',2);
 assert.deepEqual(voices,['Mind the gap.']);
 finish();await flush();
 assert.deepEqual(voices,['Mind the gap.','Nima paid Haakon 750 kr.']);
 finish();await flush();
 mouth.setMuted(true);mouth.push('150 kr left.',2);
 assert.equal(captions.at(-1),'150 kr left.');assert.equal(voices.length,2);
 mouth.volume=0;mouth.preview('Barcode. Sorry. Have we met?');
 assert.equal(voices.at(-1),'Barcode. Sorry. Have we met?');
 assert.ok(mouth.previewing && mouth.muted && !mouth.volume);
 finish();await flush();assert.ok(!mouth.previewing && mouth.muted && !mouth.volume);
 mouth.setMuted(false);mouth.volume=.75;
 mouth.push('Nima lands on Barcode. For sale, 4000 kr.',3,{speech:'Barcode.',tier:2});
 assert.equal(voices.at(-1),'Barcode.');assert.match(captions.at(-1),/4000/);
 mouth.push('Never play this late.',2);mouth.handoff();finish();await flush();
 assert.equal(voices.at(-1),'Barcode.');
 mouth.backend.speak=()=>new Promise(resolve=>{finish=resolve});
 mouth.push('Obsolete.',3);assert.ok(mouth.busy&&!mouth.talking);
 mouth.handoff();assert.ok(!mouth.busy);finish();await flush();
 console.log('PASS · private host-only commentary, speech queue, deadlines, debt, auctions, 16 streets, purchases, rent and individual recoupment');
})().catch(error=>{console.error(error);process.exitCode=1});
