// node tests/cash.cjs — cash presentation must reconcile to the real host ledger.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const load=name=>fs.readFileSync(path.join(__dirname,'../js/'+name+'.js'),'utf8');
const env=vm.createContext({
  NarratorBrain:class {line(){} landing(){} cancel(){}},setTimeout(){},clearTimeout(){},
  Math:Object.assign(Object.create(Math),{random:()=>.999}),Date:{now:()=>100000}
});
for(const name of ['data','engine','cash'])vm.runInContext(load(name),env);
const {Game,Cash}=vm.runInContext('({Game,Cash})',env);
const plain=value=>JSON.parse(JSON.stringify(value));
const game=()=>{
  const g=new Game({onChange(){},onSay(){}});
  for(const id of ['a','b','c'])g.addPlayer({id,name:id});
  g.start({minutes:0});return g;
};
for(let amount=0;amount<=30000;amount++) {
  const pack=Cash.notes(amount);
  assert.ok(pack.length<=6);
  assert.equal(pack.reduce((sum,n)=>sum+n.value*n.count,0),amount);
}
assert.deepEqual(Array.from(Cash.notes(750),n=>n.value),[500,200,50]);
assert.deepEqual(Array.from(Cash.notes(3000),n=>n.value),[1000,1000,1000]);

function settlement(g,action){
  const before=g.snapshot().s;
  action();
  const s=g.snapshot().s,legs=plain(Cash.plan(s,before));
  for(const p of s.players){
    const delta=legs.reduce((n,t)=>n+t.amount*((t.to===p.id)-(t.from===p.id)),0);
    assert.equal(delta,p.money-before.players.find(old=>old.id===p.id).money);
  }
  assert.equal(Cash.plan(s,s).length,0);
  return {before,s,legs};
}
function rent(cash,win=false){
  const g=game(),p=g.cur;
  p.pos=22;p.money=cash;g.s.props[22]={owner:'b',level:0,paid:3000};g._land(p);
  return {g,...settlement(g,()=>g._mgResult(p.id,{id:g.s.challenge.id,success:win}))};
}
const regular=rent(900);
assert.deepEqual(regular.legs,[{from:'a',to:'b',amount:750,lot:22}]);
assert.equal(regular.g.cur.money,150);
assert.equal(rent(900,true).legs.length,0);
{
  const {g,legs}=rent(200);
  assert.equal(legs.length,0,'a pending bill moves no money');
  const rescue=settlement(g,()=>{g._loan(g.cur);g._resolveDebt()});
  assert.equal(rescue.legs.find(t=>t.lot===22).amount,750);
  assert.equal(rescue.legs.find(t=>t.to==='a').amount,1500);
}
{
  const {g}=rent(33);
  const partial=settlement(g,()=>g._autoCover(true));
  assert.deepEqual(partial.legs,[{from:'a',to:'b',amount:33,lot:22}]);
}
{
  const g=game();g.cur.pos=22;g._land(g.cur);
  const bought=settlement(g,()=>g._buy(g.cur));
  assert.deepEqual(bought.legs,[{from:'a',to:null,amount:3000,lot:null}]);
  g.cur.pos=20;
  const turn=settlement(g,()=>g._roll(g.cur)); // Cross Oslo S and land at the toll ring.
  assert.deepEqual(turn.legs.map(t=>t.amount),[2000,1000]);
}
for(const kind of ['payEach','collectEach']){
  const g=game();
  const deal=settlement(g,()=>g._applyCard(g.cur,{kind,amount:300},'tip'));
  assert.deepEqual(deal.legs.map(t=>t.amount),[300,300]);
}

// Rehearse the same snapshot on payer, owner and unrelated clients.
function run(myId,{reduced=false,market=false,animating=false}={}){
  const sound=[],received=[],notes=[],frames=[],nodes={},stage=myId==='a';
  const draw=new Proxy({},{get:()=>()=>{}});
  function el(left=200){
    return {dataset:{},style:{setProperty(){}},children:[],isConnected:true,
      getBoundingClientRect:()=>({left,top:20,width:80,height:40}),
      animate(){return {}},getContext:()=>draw,append(child){this.children.push(child)},
      querySelector(sel){return this[sel]??=el(left)},querySelectorAll(){return stage?[el(),el(600)]:[]},
      setAttribute(){},classList:{contains(){return true},add(){}}};
  }
  const $=id=>nodes[id]??=el(),body=el();body.append=e=>notes.push(e);
  $('stage').classList.contains=()=>!stage;
  Object.assign(env,{$,document:{createElement:()=>el(),body},App:{myId,S:regular.s,animating},
    innerWidth:1280,innerHeight:720,matchMedia:()=>({matches:reduced}),performance:{now:()=>0},
    Path2D:class{},requestAnimationFrame:cb=>frames.push(cb),queueMicrotask:cb=>cb(),
    drawDag(){},OsloCity:{project:()=>[-500,400,-1]},Market:{isOpen:market},Ending:{active:false},
    Director:{background:()=>myId!=='a'},fx:(event,param)=>sound.push(param),
    StreetCards:{rentReceipt(...params){received.push(params);return {x:980,y:560}}}});
  for(const [i,p] of regular.s.players.entries()){
    const box=el(20+i*150);box.dataset.id=p.id;Cash.stack(p,box);$('heads').append(box);
  }
  Cash.transfers(regular.s,regular.before);
  for(const frame of frames)frame(1000);
  if(frames.length)assert.equal($('heads').children[0].querySelector('.balance b').textContent,'150 kr');
  return {sound,received,notes};
}
const payer=run('a'),owner=run('b');
assert.equal(payer.sound[0].kind,'rent');
assert.ok(payer.notes.every(n=>n.className==='osloNote'));
assert.equal(payer.received.length,0);
assert.equal(owner.sound[0].kind,'receive');
assert.deepEqual(owner.notes.map(n=>n.dataset.amount),[500,200,50]);
assert.deepEqual(owner.received[0].slice(0,2),[22,750]);
assert.equal(run('b',{market:true}).notes.length,0);
assert.equal(run('b',{reduced:true}).notes.length,0);
assert.equal(run('b',{animating:true}).sound.length,0);
assert.equal(run('c').sound.length,0);
console.log('Cash passed. Exact denominations, rent, debt, bank, cards and three seat perspectives.');
