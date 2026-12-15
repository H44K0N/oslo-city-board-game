// Run with node tests/rent-checks.cjs. Rent-escape difficulty and the host's
// check of reported wins.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
let now = 1700000000000;
const scope = vm.createContext({
  Math, Date: { now: () => now },
  setTimeout() { return 0; }, clearTimeout() {},
  NarratorBrain: class { cancel() {} line() {} landing() {} },
});
for (const script of ['data', 'engine']) {
  const file = path.join(__dirname, '..', 'js', script + '.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), scope, { filename: file });
}
const { Game, SQUARES, BALANCE, MG_RULES, mgWinReport } =
  vm.runInContext('({Game,SQUARES,BALANCE,MG_RULES,mgWinReport})', scope);

assert.equal(BALANCE.startMoney, 10000);

// Difficulty starts at 0.35 on the cheapest street and stays within 0..1.
function challenge(idx, level = 0) {
  const g = new Game({ onChange() {}, onSay() {} });
  g.addPlayer({ id: 'a', name: 'A' }); g.addPlayer({ id: 'b', name: 'B' });
  g.start({ minutes: 0 }); g.hostId = g.cur.id;
  const victim = g.cur, owner = g.s.players.find(p => p !== victim);
  g.s.props[idx] = { owner: owner.id, level };
  victim.pos = idx; g._land(victim);
  return { g, victim, owner, c: g.s.challenge };
}
const brugata = SQUARES.findIndex(q => q.slug === 'brugata');
const barcode = SQUARES.findIndex(q => q.slug === 'barcode');
assert.equal(challenge(brugata).c.difficulty, 0.35);
const top = challenge(barcode, 4).c.difficulty;
assert.ok(top > 0.9 && top <= 1, 'hotel on Barcode should be near maximum difficulty');

// Reaction never asks for less than about 230 ms.
assert.ok(MG_RULES.reaction(1).limit >= 225);
// Mash on the cheapest street is reachable with one finger (under 7 presses a second).
assert.ok(MG_RULES.mash(0.35).need / MG_RULES.mash(0.35).dur < 7);

// Report checks.
const d = 0.5, late = 60000;
assert.equal(mgWinReport('dodge', d, { survived: 10.01 }, late), true);
assert.equal(mgWinReport('dodge', d, { survived: 6 }, late), false);
assert.equal(mgWinReport('dodge', d, { survived: 10.01 }, 3000), false, 'too fast to have played');
assert.equal(mgWinReport('reaction', d, { rt: 210 }, late), true);
assert.equal(mgWinReport('reaction', d, { rt: 40 }, late), false, 'faster than a human');
assert.equal(mgWinReport('reaction', d, { rt: 400 }, late), false);
const need = MG_RULES.mash(d).need;
const steady = Array.from({ length: need }, (_, i) => i * 100);
assert.equal(mgWinReport('mash', d, { presses: steady }, late), true);
assert.equal(mgWinReport('mash', d, { presses: steady.slice(1) }, late), false);
assert.equal(mgWinReport('mash', d, { presses: steady.map(ms => ms / 10) }, late), false, 'inhuman rate');
assert.equal(mgWinReport('timing', d, { hits: [2.1, 4.5] }, late), true);
assert.equal(mgWinReport('timing', d, { hits: [4.5, 2.1] }, late), false);
assert.equal(mgWinReport('timing', d, { hits: [2.1] }, late), false);
assert.equal(mgWinReport('timing', d, null, late), false);

// A bare "I won" from a human counts as a fail and the rent is charged.
{
  const { g, victim, owner, c } = challenge(barcode);
  now += 20000; // played the whole game, inside the 45 s deadline
  const before = victim.money;
  g.act(victim.id, { type: 'mgResult', id: c.id, success: true });
  assert.equal(c.result, 'fail');
  assert.ok(g.s.log.some(l => /did not add up/.test(l)), "no explanation in the log");
  assert.equal(victim.money, before - c.rent);
  assert.equal(owner.money, BALANCE.startMoney + c.rent);
}
// A win with a plausible report is accepted.
{
  const { g, victim, c } = challenge(barcode);
  now += 20000; // played the whole game, inside the 45 s deadline
  const before = victim.money;
  const report = { dodge: { survived: 10.02 }, timing: { hits: [2, 3] }, reaction: { rt: 200 },
    mash: { presses: Array.from({ length: MG_RULES.mash(c.difficulty).need }, (_, i) => i * 60) } }[c.game];
  g.act(victim.id, { type: 'mgResult', id: c.id, success: true, report });
  assert.equal(c.result, 'win');
  assert.equal(victim.money, before);
}
console.log('minigames ok');
