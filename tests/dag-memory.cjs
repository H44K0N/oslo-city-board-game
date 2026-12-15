// node tests/dag-memory.cjs
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const scripts = ['data', 'dag-memory'].map(f =>
  fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
const {DagMemory, JAIL_IDX} = vm.runInNewContext(scripts + '\n({DagMemory, JAIL_IDX})');
const json = value => JSON.parse(JSON.stringify(value)); // Cross the VM boundary like a room save.
const [a, b, c] = ['private-A', 'private-B', 'private-C'];
const players = [a, b, c].map(id => ({id, name:'name-' + id, stats:{jail:0}, worth:100}));
const s = {phase:'lobby', players, turn:0, props:{}, rollSeq:0, code:'secret-code'};
const game = {s, netWorth:p => p.worth};
const memory = new DagMemory();
memory.observe(game);
s.phase = 'playing';
s.props[1] = {owner:a};
s.props[3] = {owner:b};
memory.observe(game);
assert.equal(memory.comeback(), null, 'no winner at start');

// A direct trade, then a sale to the bank and a later purchase.
s.props[1].owner = b;
delete s.props[3];
memory.observe(game);
s.props[3] = {owner:c};
memory.observe(game);
assert.deepEqual(json(memory.payment(a,b,1)), {repeatRent:1,revenge:false,soldThenHit:true});
assert.deepEqual(json(memory.payment(b,c,3)), {repeatRent:1,revenge:false,soldThenHit:true});
assert.deepEqual(json(memory.payment(a,b,1)), {repeatRent:2,revenge:false,soldThenHit:true});
s.props[5] = {owner:a};
memory.observe(game);
assert.deepEqual(json(memory.payment(b,a,5)), {repeatRent:1,revenge:true,soldThenHit:false});
assert.equal(memory.payment(b,a,5).revenge, false, 'only the first reversal');
assert.equal(memory.escape(a,b).serialEscape, 1);
assert.equal(memory.escape(a,c).serialEscape, 1);
assert.equal(memory.escape(a,b).serialEscape, 2);

const saved = json(memory.snapshot());
assert.doesNotMatch(JSON.stringify(saved), /private|secret-code|name-/);
const resumed = new DagMemory();
resumed.restore(saved);
resumed.observe(game);
assert.equal(resumed.escape(a,b).serialEscape, 3);
assert.deepEqual(json(resumed.payment(a,b,1)), {repeatRent:3,revenge:true,soldThenHit:true});
assert.equal(resumed.escape(a,b).serialEscape, 1, 'payment resets this rivalry');
assert.equal(resumed.escape(a,c).serialEscape, 2, 'other rivalry is unaffected');
assert.equal(resumed.payment(c,b,1).repeatRent, 1, 'another tenant');
assert.equal(resumed.payment(a,b,3).repeatRent, 1, 'another street');
assert.equal(resumed.payment(a,c,1).repeatRent, 1, 'another landlord');

// Only a new detention counts. A visit, staying in, reconnect or repeat
// observation of the same roll cannot produce another announcement.
const p = players[0];
p.pos = JAIL_IDX;
function jail(jail, count) {
  p.jail = jail; p.stats.jail = count;
  s.travel = {id:p.id, seq:++s.rollSeq};
  return resumed.landing(game).thirdJail;
}
assert.equal(jail(1,2), false);
assert.equal(jail(1,3), true);
assert.equal(resumed.landing(game).thirdJail, false);
resumed.restore(json(resumed.snapshot())); resumed.observe(game);
assert.equal(resumed.landing(game).thirdJail, false);
assert.equal(jail(2,3), false);
assert.equal(jail(0,3), false);
assert.equal(jail(1,4), true);

// Start tied, rule out tied last and tied first, then consume a comeback.
function standings(...worth) {
  s.rollSeq++;
  players.forEach((p,i) => p.worth = worth[i]);
  memory.observe(game);
}
standings(100,100,200);
standings(300,100,200);
assert.equal(memory.comeback(), null);
standings(300,300,200);
assert.equal(memory.comeback(), null);
memory.restore(json(memory.snapshot()));
standings(300,400,200);
assert.equal(memory.comeback(), b);
assert.equal(memory.comeback(), null);
standings(300,100,200);
standings(300,400,200);
assert.equal(memory.comeback(), null, 'once per player');
standings(300,400,500);
standings(300,400,500);
assert.equal(memory.comeback(), null, 'unconsumed announcement expired');
memory.restore(undefined);
memory.observe(game);
assert.equal(memory.escape(a,b).serialEscape,1);
assert.equal(memory.payment(a,b,1).soldThenHit,false,'older saves invent no history');
memory.restore({version:1, last:[null, ['private', 99]], owned:['secret-code'], escapes:{}});
assert.doesNotMatch(JSON.stringify(memory.snapshot()), /private|secret-code/);
console.log('Dag memory passed sales, trades, repeat payments, reversals, escapes, jail, standings, saves and privacy.');
