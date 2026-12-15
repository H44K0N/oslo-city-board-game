// node tests/cards.cjs — authoritative draws, deed accounting and per-seat presentation.
'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname,'../js',f+'.js'),'utf8');
const now = 1000000;
const scope = vm.createContext({
  Math: Object.assign(Object.create(Math), {random: () => 0}), Date: { now: () => now },
  NarratorBrain: class { line(){} landing(){} cancel(){} }, clearTimeout(){}, setTimeout(){},
});
for (const script of ['data','engine','paper']) vm.runInContext(read(script),scope);
const {Game,Finance,SQUARES,GROUPS,TIPS,BOOZE,PaperArt,DRAW_MS,ROLL_MS} =
  vm.runInContext('({Game,Finance,SQUARES,GROUPS,TIPS,BOOZE,PaperArt,DRAW_MS,ROLL_MS})',scope);
function game(){
  const g = new Game({ onChange(){}, onSay(){} });
  for (const id of ['a','b','c']) g.addPlayer({id,name:id.toUpperCase(),bot:false});
  g.hostId='a'; g.start({minutes:0,startMoney:15000}); // fixture bankroll
  return g;
}
const own = (g,i,owner) => g.s.props[i]={owner,level:0};
assert.equal(new Set(GROUPS.map(g=>g.color)).size,8);
for (const {id} of GROUPS) {
  const pair=SQUARES.filter(q=>q.group===id);
  assert.equal(pair.length,2);
  for (const q of pair) {
    assert.ok(!SQUARES.some(other=>other.group<id&&other.price>=q.price));
    assert.match(PaperArt.block(q.idx), /<svg/);
  }
}
assert.equal(SQUARES.filter(q=>q.group===8).map(q=>q.name).join(','),'Frogner,Barcode');

for (const [deck,kind,square] of [[TIPS,'tip',10],[BOOZE,'booze',19]]) {
  const g=game(), order=g[kind+'Deck'];
  assert.equal(new Set(order).size,deck.length);
  const save=g.snapshot();
  assert.ok(!(kind+'Deck' in save.s));
  const resumed=game();resumed.restore(save);
  assert.deepEqual(resumed[kind+'Deck'],order);
  for (const [i,c] of deck.entries()) {
    const h=game(),p=h.cur,s=h.s;
    h[kind+'Deck']=[i];p.pos=square-2;
    own(h,1,p.id).level=2;
    h.act(p.id,{type:'roll'});
    assert.equal(s.card.title,c.title);assert.equal(s.card.idx,square);
    assert.match(s.card.result,/\w/);assert.doesNotMatch(s.card.result,/undefined|NaN/);
    assert.match(PaperArt.event(c.art),/paperProp/);
    assert.equal(s.travel.drawAt,ROLL_MS+s.travel.legs[0].ms);
    assert.equal(s.travel.drawMs,DRAW_MS);
    assert.equal(s.readyAt,now+s.travel.duration);
    assert.equal(s.travel.duration,ROLL_MS+500+DRAW_MS+s.travel.legs.reduce((sum,l)=>sum+l.ms,0));
    if(c.kind==='city') assert.equal(s.cityEvent.rolls,4);
    if(c.kind==='back') assert.equal(p.pos,square-c.steps);
    if(c.kind==='moveTo') assert.equal(p.pos,c.to);
    if(c.kind==='jail') assert.ok(p.jail);
    if(c.kind==='jailCard') assert.equal(p.jailCards,1);
    if(c.kind==='gain') assert.equal(p.money,15000+c.amount);
    if(c.kind==='pay') assert.equal(p.money,15000-c.amount);
    if(c.kind==='payPct') assert.equal(p.money,13500);
    if(c.kind==='payEach') assert.equal(p.money,15000-2*c.amount);
    if(c.kind==='collectEach') assert.equal(p.money,15000+2*c.amount);
    if(c.kind==='perLevel') assert.equal(p.money,15000-2*c.amount);
  }
}
{
  let g=game();g.tipDeck=[TIPS.findIndex(c=>c.title==='Fellesferie')];
  g._roll(g.cur);g._endTurn();
  assert.equal(g.s.cityEvent.rolls,4);
  for(let n=4;n;n--){
    g.cur.pos=12;g._roll(g.cur);
    assert.equal(g.s.cityEvent.rolls,n);
    assert.equal(Finance.rent(g.s,20),475);
    assert.equal(Finance.rent(g.s,27),500);
    assert.equal(Finance.rent(g.s,23),800);
    if(n===3){ const saved=g.snapshot();g=game();g.restore(saved); }
    g._endTurn();
  }
  assert.equal(g.s.cityEvent,null);
  assert.equal(Finance.rent(g.s,20),950);
}
{
  const g=game(),p=g.cur,s=g.s,owner=s.players.find(q=>q!==p);
  own(g,20,owner.id);own(g,27,owner.id);s.cityEvent={group:8,percent:-50,rolls:3,seq:0};
  s.props[27].mortgaged=true;
  assert.equal(Finance.rent(s,27),0);assert.equal(Finance.rent(s,20),475);
  s.props[27].mortgaged=false;
  p.pos=20;g._land(p);
  assert.equal(s.challenge.rent,950);
  const result={id:s.challenge.id,success:false};
  g._mgResult(p.id,result);g._mgResult(p.id,result);
  assert.equal(s.props[20].collected,950);assert.equal(owner.stats.rentEarned,950);
}
{
  const g=game(),s=g.s;
  own(g,1,'b').collected=1200;own(g,3,'c').collected=850;
  g.act('b',{type:'offerTrade',to:'c',give:[1],take:[3]});
  g.act('c',{type:'acceptTrade',id:s.trades[0].id});
  assert.equal(s.props[1].owner,'c');assert.equal(s.props[3].owner,'b');
  for(const i of [1,3]) assert.equal(s.props[i].collected,undefined);
}

// A small DOM adapter runs the actual hand controller for two seats.
function client(myId){
  function element(){
    return {set id(key){nodes[key]=this},hidden:true,dataset:{},style:{setProperty(k,v){this[k]=v}},children:[],scrollLeft:0,
      setAttribute(){},addEventListener(){},querySelector(k){return k.includes('aria-expanded')?null:this[k]??=element()},
      append(...els){this.children.push(...els)},replaceChildren(...els){this.children=els;this.innerHTML=''},
      getBoundingClientRect(){return {x:0,y:0,width:20,height:20}},getAnimations(){return []},
      cloneNode(){return {...this}}};
  }
  const nodes={}, $=id=>nodes[id]??=element(),sent=[];
  const env=vm.createContext({window:{},document:{createElement:element,addEventListener(){}},$,
    matchMedia:()=>({matches:true}),App:{myId},Market:{},Ending:{},Social:{play(){},hide(){}},
    Date:{now:()=>now},send:a=>sent.push({...a}),setTimeout(){},clearTimeout(){},fx(){},esc:String,
    button:(textContent,fn,className)=>Object.assign(element(),{textContent,className,onclick:fn}),kr:n=>n+' kr',
    BUILDINGS:['Lot','Tent','House','Apartments','Hotel'],SQUARES,GROUPS,Finance,PaperArt});
  vm.runInContext(read('cards'),env);
  const hand=env.window.StreetCards;hand.init();
  return {hand,$,sent,app:env.App,held:()=>$('deedBook').children.filter(e=>e.className!=='pairHint')
    .map(e=>e.className==='deedBuild'?e.children[0].children[0]:e.children[0]||e)};
}
{
  const g=game(),s=g.s,a=client('a'),b=client('b');
  own(g,20,'a');own(g,3,'b');
  for(const seat of [a,b])seat.hand.update(s);
  assert.deepEqual(a.held().map(c=>c.dataset.street),[20]);
  assert.deepEqual(b.held().map(c=>c.dataset.street),[3]);
  const hint=()=>a.$('deedBook').children.at(-1).innerHTML;
  assert.match(hint(),/Barcode.*4000 kr.*3900 kr/);
  own(g,27,'c');a.hand.update(s);assert.match(hint(),/Held by C/);
  s.cityEvent={title:'Fellesferie',group:8,percent:-50,rolls:4};
  a.hand.update(s);assert.match(hint(),/1950 kr/);
  delete s.props[27];s.cityEvent=null;
  const before=structuredClone(s);
  s.props[20].owner='b';s.props[20].collected=950;
  for(const seat of [a,b])seat.hand.update(s,before);
  assert.equal(a.held().length,0);assert.ok(a.$('deedReceived').hidden);
  assert.equal(b.$('deedReceived').hidden,false);
  assert.match(b.held()[1].innerHTML,/Collected 950 kr/);
  assert.equal(b.held()[1].style['--band'],GROUPS[7].color);
  s.props[20].mortgaged=true;g.P('a').jailCards=1;
  for(const seat of [a,b])seat.hand.update(s);
  assert.match(a.held()[0].innerHTML,/Free release/);
  assert.match(b.held()[1].innerHTML,/MORTGAGED/);
  s.card={...TIPS[0],kind:'tip',result:'Collect 500 kr'};
  for(const seat of [a,b]){
    seat.hand.draw(s,{seq:42,drawAt:1000,drawMs:DRAW_MS},1850);
    assert.match(seat.$('cityDraw').innerHTML,/Liquid assets/);
    assert.equal(seat.$('cityDraw').style['--age'],'-850ms');
    seat.hand.hideDraw();assert.ok(seat.$('cityDraw').hidden);
  }
  g.P('b').bankrupt=true;b.hand.update(s);assert.equal(b.held().length,0);
}
{
  const g=game(),s=g.s,pid=s.players.find(p=>p!==g.cur).id;
  own(g,1,pid);own(g,3,pid);
  const {app,hand,$,sent}=client(pid),book=$('deedBook');
  const first=()=>book.children[0],quote=()=>first().children[0],confirm=()=>quote().children.at(-1);
  app.S=structuredClone(s);hand.update(app.S);
  assert.equal($('showDeeds').dataset.build,'yes');hand.toggle();
  book.scrollLeft=60;
  first().children[1].onclick();
  assert.equal(sent.length,0,'reviewing a quote spends no cash');
  assert.match(quote().children[1].innerHTML,/Tent.*360 kr.*300 kr → 450 kr.*14640 kr left/);
  const oldButton=confirm();assert.equal(oldButton.disabled,false);
  // The controller sees a previous-state snapshot during a remote throw.
  const before=app.S;
  app.S={...before,decision:'buy',rollSeq:1,travel:{seq:1}};app.animating=true;hand.update(before);
  assert.ok(hand.open);assert.equal(book.scrollLeft,60);assert.ok(confirm().disabled);
  assert.equal($('showDeeds').dataset.build,'no');
  oldButton.onclick();assert.equal(sent.length,0,'an in-flight roll blocks a stale upgrade');
  hand.toggle();assert.ok(!hand.open);hand.toggle();assert.ok(hand.open);
  first().children[1].onclick();assert.ok(confirm().disabled,'can preview a build during a roll');
  app.animating=false;hand.update(app.S);assert.ok(confirm().disabled,'settlement also freezes rent');
  s.rollSeq=1;app.S=structuredClone(s);hand.update(app.S);assert.ok(hand.open);
  assert.equal(confirm().disabled,false);assert.equal(sent.length,0,'no queued upgrade');
  const active=confirm();app.S=structuredClone(s);hand.update(app.S);
  active.onclick();active.onclick();
  assert.deepEqual(sent,[{type:'upgrade',idx:1,level:0,rollSeq:1}]);
  const deadline=s.deadline,turn=s.turn;
  g.act(pid,sent[0]);assert.equal(s.props[1].level,1);
  assert.equal(s.deadline,deadline);assert.equal(s.turn,turn);
  app.S=structuredClone(s);hand.update(app.S);assert.ok(hand.open);
  first().children[1].onclick();
  assert.match(quote().children[1].innerHTML,/House.*450 kr → 900 kr/);
  const oldHouse=confirm();
  app.S.props[3].mortgaged=true;hand.update(app.S);
  assert.equal(first().className,'selectDeed','losing an eligible pair removes the quote');
  oldHouse.onclick();assert.equal(sent.length,1,'no upgrade sent after a mortgage');
  app.S.props[3].mortgaged=false;
  app.S.players.find(p=>p.id===pid).money=5;
  hand.update(app.S);first().children[1].onclick();
  assert.match(quote().children[1].innerHTML,/Short by 355 kr/);
  assert.equal(confirm().disabled,true);
  hand.toggle();hand.toggle();
  assert.equal(first().children[1].className,'planDeed','closing the hand disarms confirmation');
  app.S.turn=app.S.players.findIndex(p=>p.id===pid);app.animating=true;hand.update(app.S);
  assert.ok(!hand.open,'local roll gets its own full presentation');
}
console.log('PASS: '+(TIPS.length+BOOZE.length)+' draws, 8 price bands, restore, rent, trades, independent hands and off-turn building.');
