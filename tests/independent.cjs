// node tests/independent.cjs
// One host clock, three seats. Exercise the race between managing a deed
// and another person's roll, including a suspended bot trade and a debt.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
let now = 1700000000000, timer = 0;
const tasks = new Map();
const math = Object.create(Math); math.random = () => .999;
const context = vm.createContext({
  Math: math, Date: { now: () => now },
  setTimeout(fn, ms) {
    assert.ok(Number.isFinite(ms) && ms >= 0);
    tasks.set(++timer, { at: now + ms, fn });
    return timer;
  },
  clearTimeout(id) { tasks.delete(id); },
  NarratorBrain: class { cancel() {} line() {} landing() {} }
});
for (const file of ['data', 'engine']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', file + '.js'), 'utf8'), context);
}
const { Game, Finance } = vm.runInContext('({Game,Finance})', context);
function advance(ms) {
  const end = now + ms;
  assert.ok(ms >= 0);
  for (let n = 0; n < 1000; n++) {
    const next = [...tasks].sort((a,b) => a[1].at - b[1].at)[0];
    if (!next || next[1].at > end) { now = end; return; }
    now = next[1].at;
    tasks.delete(next[0]); next[1].fn();
  }
  assert.fail('A timer was rescheduled indefinitely');
}
function game(bot = '') {
  tasks.clear();
  const g = new Game({ onChange(){}, onSay(){} });
  for (const id of ['a','b','c']) g.addPlayer({id, name:id, bot:id===bot});
  g.start({ minutes:0, startMoney:15000 }); // fixture bankroll
  const s = g.s;
  for (const [i,owner] of [[1,'b'],[3,'b'],[8,'c'],[9,'c']]) s.props[i] = {owner,level:0};
  assert.equal(g.cur.id,'a');
  return g;
}
function roll(g, first, second) {
  const dice = [first,second];
  math.random = () => dice.length ? (dice.shift()-.5)/6 : .999;
  try { g.act(g.cur.id,{type:'roll'}); } finally { math.random = () => .999; }
}
const quote = (s, type, idx) => ({ type, idx, rollSeq:s.rollSeq, level:s.props[idx].level });
const offer = { type:'offerTrade', to:'c', give:[3], take:[], takeCash:100 };

{
  const g=game(), s=g.s, due=s.deadline;
  assert.ok(Finance.canBuild(s,'b',3));
  const upgrade=quote(s,'upgrade',3);
  g.act('c',upgrade);
  assert.equal(s.props[3].level,0,'only the owner may improve the street');
  g.act('b',upgrade); g.act('b',upgrade);
  assert.equal(s.props[3].level,1,'duplicate improvement was applied');
  assert.equal(g.P('b').money,15000-Finance.upgrade(3));
  g.act('c',quote(s,'mortgage',8));
  assert.equal(Finance.canBuild(s,'c',9),false);
  g.act('c',quote(s,'redeem',8));
  assert.ok(Finance.canBuild(s,'c',9));
  g.act('b',{type:'roll'});g.act('b',{type:'end'});
  assert.equal(s.turn,0); assert.equal(s.rollSeq,0);
  assert.equal(s.deadline,due,'managing deeds must leave the roll deadline intact');
  const stale=quote(s,'sellStreet',1);
  roll(g,1,2);
  const locked=s.challenge.rent;
  assert.equal(locked,540);
  const challengeEnd=s.deadline;
  for (const when of ['flight','arrival']) {
    if (when==='arrival') advance(s.readyAt-now);
    assert.equal(Finance.canManage(s,'b'),false);
    for (const type of ['upgrade','mortgage','sellStreet']) g.act('b',quote(s,type,1));
    g.act('b',quote(s,'sellLevel',3));
    assert.ok(s.props[1] && !s.props[1].level && !s.props[1].mortgaged);
    assert.equal(s.props[3].level,1);
    assert.equal(s.challenge.rent,locked);assert.equal(s.deadline,challengeEnd);
  }
  g.act('a',{type:'mgResult',id:s.challenge.id,success:false});
  assert.equal(g.P('a').money,15000-locked);
  assert.equal(s.props[3].collected,locked);
  advance(s.deadline-now);
  assert.equal(g.cur.id,'b');
  g.act('b',stale);assert.ok(s.props[1],'stale confirmation crossed turns');
  g.act('b',quote(s,'sellStreet',1));assert.equal(s.props[1],undefined);
}

{
  const g=game(), s=g.s;
  roll(g,2,3);
  const due=s.deadline;
  g.act('b',offer);
  const accept={type:'acceptTrade',id:s.trades[0].id};
  g.act('c',accept);assert.equal(s.props[3].owner,'b');
  assert.equal(s.trades.length,1,'proposal persists during flight');
  advance(s.readyAt-now);
  g.act('c',accept);assert.equal(s.props[3].owner,'c');
  assert.equal(s.deadline,due,'a side trade displaced a purchase decision');
  g.act('b',{type:'skip'});assert.equal(s.offer,5);
  g.act('a',{type:'skip'});
  const bidEnd=s.deadline;
  g.act('c',{type:'offerTrade',to:'b',take:[1],give:[],giveCash:600});
  g.act('b',{type:'acceptTrade',id:s.trades[0].id});
  assert.equal(s.props[1].owner,'b');
  g.act('b',quote(s,'sellStreet',1));assert.ok(s.props[1]);
  assert.equal(s.deadline,bidEnd);
  g.act('c',{type:'cancelTrade',id:s.trades[0].id});assert.ok(!s.trades.length);
}

{
  const g=game(),s=g.s;
  g.P('a').money=1100;
  g.act('a',{type:'offerTrade',to:'b',take:[1],give:[],giveCash:600});
  const accept={type:'acceptTrade',id:s.trades[0].id};
  roll(g,2,3);advance(s.readyAt-now);
  const due=s.deadline;
  g.act('b',accept);
  assert.equal(g.P('a').money,1100);
  assert.equal(s.decision,'buy','a pending offer consumed the purchase budget');
  assert.equal(s.deadline,due);
  g.act('a',{type:'buy'});
  assert.equal(s.props[5].owner,'a');
  assert.equal(s.trades.length,0,'unfunded offer survived purchase');
}

{
  const g=game(),s=g.s;
  g.P('a').money=100;
  roll(g,1,3);advance(s.readyAt-now);
  const due=s.deadline;
  assert.equal(s.debt.pid,'a');
  g.act('b',offer);
  g.act('c',{type:'acceptTrade',id:s.trades[0].id});
  g.act('b',{type:'loan',id:s.debt.id});
  assert.equal(g.P('a').money,100);assert.equal(s.deadline,due);
  assert.equal(s.props[3].owner,'b');
  g.act('a',{type:'loan',id:s.debt.id});
  assert.equal(s.debt,null);
  g.act('c',{type:'acceptTrade',id:s.trades[0].id});
  assert.equal(s.props[3].owner,'c');
}

{
  const g=game('c'),s=g.s;
  g.act('b',offer);roll(g,2,3);
  advance(s.readyAt-now-1);
  assert.equal(s.trades.length,1,'bot traded before arrival');
  advance(1);assert.equal(s.props[3].owner,'c');
}

{
  const g=game('a'),s=g.s;
  advance(900);g.act('b',quote(s,'upgrade',3));
  advance(200);assert.equal(s.rollSeq,1,'background actions postponed the bot’s throw');
}
console.log('PASS: independent deeds, rent and trade locks, stale inputs, personal debt, auctions and bot timers.');
