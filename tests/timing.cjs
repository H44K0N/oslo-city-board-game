// node tests/timing.cjs
// Run actual host timeouts on a virtual clock, including the last playable ms.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
let now = 1700000000000;
const timers = new Set(), math = Object.create(Math);
math.random = () => .999;
const scope = vm.createContext({
  Math: math, Date: { now: () => now },
  setTimeout(fn, ms) {
    const task = { fn, at: now + ms };
    timers.add(task);
    return task;
  },
  clearTimeout(task) { timers.delete(task); },
  NarratorBrain: class { line() {} landing() {} cancel() {} }
});
for (const file of ['data','engine']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'),scope);
}
const {Game, ROLL_MS, DRAW_MS} = vm.runInContext('({Game, ROLL_MS, DRAW_MS})',scope);
function advance(ms) {
  const end = now + ms;
  assert.ok(ms >= 0);
  for (let n = 0; n < 100; n++) {
    const next = [...timers].sort((a,b) => a.at-b.at)[0];
    if (!next || next.at > end) { now=end; return; }
    now=next.at;
    timers.delete(next);
    next.fn();
  }
  assert.fail('timer loop');
}
function game() {
  assert.equal(timers.size,0);
  const g = new Game({onChange(){},onSay(){}});
  g.hostId = 'a';
  for (const id of ['a','b','c']) g.addPlayer({id,name:id});
  g.start({minutes:45});
  assert.equal(g.s.endsAt-now,45*60000);
  assert.equal(g.cur.id,'a');
  return g;
}
function check(s,decision,duration) {
  assert.equal(s.decision,decision);
  assert.equal(s.deadline-s.readyAt,duration,decision);
}

assert.equal(ROLL_MS,3400);
assert.equal(DRAW_MS,4200);
{
  const g=game(), s=g.s;
  check(s,'roll',37500);
  s.props[6]={owner:'a',level:0};
  s.props[1]={owner:'b',level:0};
  g.act('b',{type:'offerTrade',to:'c',give:[1],take:[],takeCash:100});
  assert.equal(s.trades[0].expiresAt-now,90000);
  advance(26000);
  g.setConnected('a',false);
  g.addPlayer({id:'a',name:'a'});
  assert.equal(s.deadline-now,11500,'reconnect keeps remaining time');
  advance(11499);
  assert.equal(s.rollSeq,0);
  const dice=[.20,.40]; // 2 + 3 lands on Grønland
  math.random=()=>dice.shift()??.999;
  advance(1);
  assert.equal(s.rollSeq,1);
  assert.equal(s.readyAt-now,3400+500+5*390,'unchanged dice, walk and arrival');
  check(s,'buy',30000);
  advance(s.deadline-now-1);
  g.act('a',{type:'buy'});
  check(s,'build',22500);
  advance(16000);
  assert.equal(s.trades.length,1);
  g.act('a',{type:'upgrade',idx:5});
  assert.equal(s.props[5].level,1);
  assert.equal(s.deadline-now,6500,'upgrade preserves remaining build time');
  advance(6499);
  assert.equal(s.trades.length,0);
  assert.equal(g.cur.id,'a');
  advance(1);
  assert.equal(g.cur.id,'b');
  check(s,'roll',37500);
  g.dispose();
}
{
  const g=game(), s=g.s;
  g.cur.pos=5; g._land(g.cur);
  advance(30000);
  check(s,'auction',18000);
  assert.equal(s.auction.limitAt-now,54000);
  const bid=(id, amount)=>g.act(id,{type:'bid',id:s.auction.id,amount});
  advance(13499); bid('b',100);
  assert.equal(s.deadline-now,4501);
  advance(2); bid('c',200);
  assert.equal(s.deadline-now,8999);
  advance(8999);
  assert.equal(s.props[5].owner,'c');
  check(s,'auto',2300);
  g.dispose();
}
{
  const g=game(), s=g.s;
  s.props[22]={owner:'b',level:0};
  g.cur.money=100; g.cur.pos=22; g._land(g.cur);
  check(s,'challenge',67500);
  advance(67499);
  assert.equal(s.challenge.result,null);
  advance(1);
  assert.equal(s.readyAt-now,1600,'result hold precedes the debt timer');
  check(s,'debt',60000);
  advance(s.deadline-now-1);
  g.act('a',{type:'loan',id:s.debt.id});
  assert.equal(s.debt,null);
  assert.equal(g.cur.money,850);
  check(s,'auto',2300);
  g.dispose();
}
{
  // A v41 room was saved four seconds into an auction with a pending trade.
  const g=game(), s=g.s;
  s.props[1]={owner:'b',level:0};
  g.act('b',{type:'offerTrade',to:'c',give:[1],take:[],takeCash:100});
  g.cur.pos=5; g._land(g.cur); g.act('a',{type:'skip'});
  advance(4000);
  const old=g.snapshot();
  delete old.responseScale;
  old.s.deadline=old.s.readyAt+12000;
  old.s.auction.limitAt=old.s.readyAt+36000;
  old.s.trades[0].expiresAt=old.s.readyAt+60000;
  g.dispose(); advance(100000); g.restore(old);
  for (let i=0;i<2;i++) {
    check(g.s,'auction',18000);
    assert.equal(g.s.deadline-now,12000);
    assert.equal(g.s.auction.limitAt-now,48000);
    assert.equal(g.s.trades[0].expiresAt-now,84000);
    assert.equal(g.s.endsAt-now,45*60000-4000,'unchanged match clock');
    if (!i) {
      const migrated=g.snapshot();
      assert.equal(migrated.responseScale,1.5);
      g.dispose(); advance(20000); g.restore(migrated);
    }
  }
  advance(12000);
  check(g.s,'auto',2300);
  const automatic=g.snapshot();
  delete automatic.responseScale;
  g.restore(automatic);
  check(g.s,'auto',2300);
  g.dispose();
}
console.log('Response deadlines, reconnect, auctions, offer expiry, save migration and auto handoffs passed.');
