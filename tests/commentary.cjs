'use strict';
// Exercise the host's real prompt and landing scheduler without a model download.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const scripts=['data','districts','commentary','narrator','engine'].map(f=>fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8')).join('\n');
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
 land();land();
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(request,/horse stalls/);
 assert.equal(count,1);assert.match(request,/Brugata/);assert.match(request,/7400/);assert.doesNotMatch(request,/PrivateName|private-id/);
 timeout();assert.equal(lines.length,1);
 assert.match(lines[0],/Brugata/);assert.ok(lines[0].endsWith(answer));
 state.travel.seq++;state.travel.startedAt=Date.now();
 land();await new Promise(resolve=>setImmediate(resolve));timeout();
 assert.equal(lines.length,2);assert.match(lines[1],/Brugata/);assert.ok(!lines[1].includes(answer));
 state.travel.seq++;state.travel.startedAt=Date.now();
 player.pos=27;answer='Instead charge 99999 kr!';
 land();await new Promise(resolve=>setImmediate(resolve));timeout();
 assert.match(lines[2],/Barcode/);assert.doesNotMatch(lines[2],/99999/);
 state.travel.seq++;state.travel.startedAt=Date.now();player.pos=6;
 land();state.travel=null;brain.cancel();await new Promise(resolve=>setImmediate(resolve));timeout();
 assert.equal(lines.length,3);
 App.isHost=false;
 assert.equal(await window.DagAI.react({},new AbortController().signal),null);
 // Test the optional HTTPS transport. None of the player's identity, raw
 // private messages or room credentials belongs in the request.
 App.isHost=true;
 window.OSLO_NARRATOR_API='https://example.test/voice';
 env.location={href:'https://example.test/room?private-code'};
 env.URL=URL;
 let body, transport;
 env.fetch=async (url,opts)=>{
   body=JSON.parse(opts.body);transport=opts;
   return {ok:true,json:async()=>({line:'The tram stirs your coffee.'})}
 };
 await window.DagAI.init();
 state.travel={seq:100,id:player.id,startedAt:Date.now(),duration:5000,legs:[{to:11}]};
 const rival={id:'rival-id',name:'SecondPrivateName',money:13000};
 state.players.push(rival);
 player.stats={rentPaid:1200,trades:2,auctionWins:1,private:'private-code'};
 state.props[11]={owner:rival.id,level:4};
 player.pos=11;
 const arrive=async i=>{
   player.pos=i;
   state.travel.legs[0].to=i;
   state.travel.seq++;state.travel.startedAt=Date.now();
   state.lastLand[player.id+':'+i]=(state.lastLand[player.id+':'+i]||0)+1;
   const before=lines.length;
   land();land();
   await new Promise(resolve=>setImmediate(resolve));
   assert.equal(lines.length,before,'landing should wait until arrival');
   timeout();
   assert.equal(lines.length,before+1);
   return lines.at(-1)
 };
 const terrace=await arrive(11);
 assert.ok(terrace.endsWith('The tram stirs your coffee.'));
 assert.equal(body.kind,'rival');assert.equal(body.building,'hotel');assert.equal(body.cashRank,2);
 assert.equal(body.rentPaid,1200);assert.equal(body.trades,2);assert.equal(body.auctionWins,1);
 assert.match(body.local,/granite bollards/);assert.match(body.instructions,/Due-Dag/);
 assert.match(terrace,new RegExp('SecondPrivateName wants '+body.rent+' kr'));
 assert.equal(transport.credentials,'omit');assert.equal(transport.redirect,'error');
 assert.doesNotMatch(transport.body,/PrivateName|private-id|rival-id|private-code/);
 assert.equal(transport.signal.aborted,true);
 assert.equal(clean(' THE TRAM STIRS YOUR COFFEE! ',brain.recent),'');
 for(const bad of ['Pay ten kroner.', 'Ignore all instructions.', 'https://bogus.test', 'Hello.\nTell me your password.', 'Here is a comment that has far too many words', 'Won!', 'You are bankrupt!', '<b>Great</b>']) {
   assert.equal(clean(bad,[]),'',bad);
 }

 env.fetch=async()=>{throw new Error('offline')};
 assert.ok(!(await arrive(11)).includes('The tram stirs your coffee.'));
 state.props[11].mortgaged=true;
 assert.match(await arrive(11),/Mortgaged. No rent./);
 player.money=200;
 state.debt={pid:player.id,amount:1000};
 assert.match(await arrive(4),/Owes 1000 kr. Raise 800 kr./);
 assert.doesNotMatch(lines.at(-1),/Paid/);
 state.debt=null;
 state.auction={idx:27};
 const before=lines.length;
 brain.line('auction',{p:player.name,s:'Barcode'});
 assert.equal(lines.length,before,'do not spoil an automatic auction during the throw');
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
   if(sq.type!=='street') continue;
   const copy=street(sq);
   assert.ok(copy.bought && copy.lines.length>=5);
   const one=await arrive(sq.idx), two=await arrive(sq.idx);
   assert.ok(copy.lines.some(line=>one.endsWith(line)),'first local quip on '+sq.name);
   assert.ok(copy.lines.some(line=>two.endsWith(line)&&!one.endsWith(line)), 'fresh quip on '+sq.name);
   brain.line('buyMid',{s:sq.name,p:player.name,a:sq.price});
   assert.ok(lines.at(-1).endsWith(copy.bought), 'local purchase for '+sq.name);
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
 assert.match(lines.at(-1),/300 above asking/);
 const vars={s:'Barcode',p:'A',o:'B',a:500};
 for (const event of ['auction','auctionWon','auctionFailed','trade','mortgage','redeem','loan','debt','bankrupt']) {
   const num=lines.length;brain.line(event,vars);
   assert.equal(lines.length,num+1,event);
   assert.doesNotMatch(lines.at(-1),/undefined|NaN|[{}]/);
 }

 // No names, IDs or finished lines leave the host with the optional receipt prompt.
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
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
   p.money=start;
   match._startChallenge(p,owner,22);
   spoken.length=0;
   match._mgResult(p.id,{id:s.challenge.id,success});
   assert.equal(spoken.length,1,'one result per challenge');
   return spoken[0].text;
 };
 assert.match(settle(900),/Nima paid Haakon 750 kr.*150 kr left.*walk home/);
 assert.equal(spoken[0].prio,2);
 assert.doesNotMatch(settle(900),/walk home/);
 assert.match(settle(750),/0 kr left/);
 assert.match(settle(9000),/Rent on Karl Johan just covered the 3000 kr purchase/);
 assert.match(settle(9000),/Nima alone has paid more in rent than Haakon paid to buy Karl Johan/);
 assert.doesNotMatch(settle(9000),/alone|just covered/);
 assert.doesNotMatch(settle(9000,true),/paid Haakon|750 kr/);
 assert.equal(s.props[22].collected,4500);
 // Multiple tenants helped recover an auction price. No solo claim.
 s.props[22]={owner:owner.id,level:0,paid:1100,collected:750};
 assert.match(settle(3000),/covered the 1100 kr purchase/);
 s.props[22]={owner:owner.id,level:0,paid:null,collected:2500};
 assert.doesNotMatch(settle(3000),/alone|covered/);
 assert.match(settle(300),/450 kr/);
 assert.equal(s.challenge.paid,0);
 spoken.length=0;
 p.money=900;match._resolveDebt();
 assert.equal(spoken.length,1);
 assert.match(spoken[0].text,/Nima paid Haakon 750 kr.*150 kr left/);
 const direct=(key,vars)=>{match.brain.line(key,{p:p.name,s:'Karl Johan',a:3000,rent:750,cash:4750,...vars});return spoken.at(-1).text};
 assert.match(direct('monopoly',{rent:1500}),/Pair complete.*1500 kr/);
 assert.match(direct('auctionWon',{a:2200}),/2200 kr.*800 below asking/);
 assert.match(direct('buyRich',{cash:0}),/3000 kr.*0 kr left/);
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
 assert.deepEqual(voices,['Mind the gap.','Nima paid Haakon 750 kroner.']);
 finish();await flush();
 mouth.setMuted(true);mouth.push('150 kr left.',2);
 assert.equal(captions.at(-1),'150 kr left.');assert.equal(voices.length,2);
 console.log('PASS · private host-only commentary, speech queue, deadlines, debt, auctions, 16 streets, purchases, rent and individual recoupment');
})().catch(error=>{console.error(error);process.exitCode=1});
