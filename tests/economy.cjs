// Run with node tests/economy.cjs. Host rules exercised against a virtual
// clock so an actual timeout goes through the same timer as an online room.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
let now = 1700000000000, key = 0, seed = 8864;
const alarms = new Map(), random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
const randomMath = Object.create(Math);
randomMath.random = random;
const scope = vm.createContext({
  Math: randomMath, Date: { now: () => now },
  setTimeout(fn, delay) {
    assert.ok(Number.isFinite(delay) && delay >= 0, 'bad timer');
    alarms.set(++key, { when: now + delay, fn });
    return key;
  },
  clearTimeout(id) { alarms.delete(id); },
  NarratorBrain: class { cancel() {} line() {} landing() {} },
});
for (const script of ['data', 'engine']) {
  const file = path.join(__dirname, '..', 'js', script + '.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), scope, { filename: file });
}
const { Game, Finance, ROLL_MS, SQUARES } = vm.runInContext('({Game,Finance,ROLL_MS,SQUARES})', scope);
function advance(delay) {
  const end = now + delay;
  assert.ok(delay >= 0);
  for (let guard = 0; guard < 50000; guard++) {
    const next = [...alarms].sort((a, b) => a[1].when - b[1].when)[0];
    if (!next || next[1].when > end) { now = end; return; }
    now = next[1].when;
    alarms.delete(next[0]); next[1].fn();
  }
  throw Error('stuck clock');
}
const land = (g, idx) => { g.cur.pos = idx; g._land(g.cur); };
const own = (s, i, p, level = 0) => { s.props[i] = { owner: p.id, level }; };
const cmd = (g, p, type, data = {}) => g.act(p.id, { type, ...data });
function game(n = 3, bots = false, minutes = 0) {
  alarms.clear();
  const g = new Game({ onChange() {}, onSay() {} });
  for (let i = 0; i < n; i++) g.addPlayer({ id: 'p' + i, name: 'N' + i, bot: bots });
  g.start({ minutes, startMoney: 15000 }); // The checks below use a 15 000 kr bankroll.
  g.hostId = g.cur.id;
  const { s } = g;
  return { g, s, players: s.players };
}
function roll(g, d1, d2) {
  const seq = [d1, d2];
  randomMath.random = () => seq.length ? (seq.shift() - .5) / 6 : random();
  try { cmd(g, g.cur, 'roll'); }
  finally { randomMath.random = random; }
}

{
  const { g, s, players: [p, q, r] } = game();
  roll(g, 2, 3);
  assert.equal(s.readyAt, now + ROLL_MS + 500 + 5 * 390);
  cmd(g, p, 'skip');
  assert.equal(s.offer, 5, 'actions blocked during roll');
  advance(s.readyAt - now); cmd(g, p, 'skip');
  const { id } = s.auction;
  assert.equal(s.deadline, now + 18000);
  for (const amount of [50, 350.4, null, '500', Infinity, -60, 20000]) cmd(g, r, 'bid', { id, amount });
  assert.equal(s.auction.bid, 0);
  cmd(g, q, 'bid', { id, amount: 600 });
  cmd(g, q, 'bid', { id, amount: 900 });
  assert.equal(s.auction.bid, 600, 'cannot bid against oneself');
  advance(16500);
  cmd(g, r, 'bid', { id: 'stale', amount: 900 });
  assert.equal(s.deadline - now, 1500);
  cmd(g, r, 'bid', { id, amount: 1250 });
  assert.equal(s.deadline - now, 6000);
  cmd(g, p, 'forceEnd');
  assert.ok(s.auction);
  advance(6000);
  assert.equal(s.props[5].owner, r.id);
  assert.equal(r.money, 13750);
  assert.equal(r.stats.overpaid, 250);
  assert.equal(r.stats.auctionWins, 1);
  assert.equal(q.money, 15000);
  assert.equal(s.decision, 'auto');
}
{
  const { g, s, players: [p, q] } = game();
  land(g, 27); advance(30000);
  assert.equal(s.decision, 'auction', 'timeout auctions a skipped property');
  const saved = g.snapshot(); g.dispose();
  advance(8000); g.restore(saved);
  assert.equal(g.s.deadline - now, 18000);
  advance(18000);
  assert.equal(g.s.props[27], undefined);
  assert.equal(g.s.decision, 'auto');
}
{
  const { g, s, players: [p] } = game();
  p.money = 0;
  roll(g, 2, 3);
  assert.ok(s.auction && s.readyAt > now, 'auction scheduled after travel');
  const saved = g.snapshot(); g.dispose();
  advance(9999); g.restore(saved);
  assert.equal(g.s.deadline - now, 18000);
  assert.equal(g.s.auction.limitAt - now, 54000, 'resume skips travel without extending the cap');
}
{
  const { g, s, players: [p, q] } = game();
  p.money = 500;
  land(g, 27);
  assert.equal(s.decision, 'auction', 'unaffordable street enters auction');
  const { id, limitAt } = s.auction;
  let bidder = p, amount = 100;
  q.money = p.money = 5000;
  while (s.auction && amount < 2000) {
    advance(s.deadline - now - 1000);
    cmd(g, bidder, 'bid', { id, amount });
    bidder = bidder === p ? q : p;
    amount += 100;
    if (s.deadline === limitAt) break;
  }
  assert.equal(s.deadline, limitAt, 'extension cap reached');
  advance(limitAt - now);
  assert.ok(s.props[27]);
}
{
  const { g, s, players: [p, q] } = game();
  own(s, 1, p); own(s, 3, p); own(s, 5, q);
  assert.equal(g.rentFor(3), 360);
  assert.ok(g.canUpgrade(p.id, 3));
  cmd(g, q, 'mortgage', { idx: 5 }); // out of turn
  assert.equal(q.money, 15000);
  cmd(g, p, 'mortgage', { idx: 1 });
  assert.equal(p.money, 15300);
  assert.equal(g.rentFor(1), 0);
  assert.equal(g.rentFor(3), 180);
  assert.equal(g.netWorth(p), 16270);
  assert.ok(!g.canUpgrade(p.id, 3));
  cmd(g, p, 'mortgage', { idx: 1 });
  assert.equal(Finance.sale(s, 1), 60, 'mortgaged resale quote is net of full redemption');
  assert.equal(p.money, 15300);
  cmd(g, p, 'redeem', { idx: 1 });
  assert.equal(p.money, 14970);
  assert.ok(g.canUpgrade(p.id, 3));
  cmd(g, p, 'upgrade', { idx: 3 });
  cmd(g, p, 'mortgage', { idx: 3 });
  assert.equal(g.rentFor(3), 540);
  cmd(g, p, 'sellLevel', { idx: 3 });
  assert.equal(s.props[3].level, 0);
  assert.equal(p.money, 14760);
  cmd(g, p, 'mortgage', { idx: 3 });
  s.turn = 1;
  land(g, 3);
  assert.equal(s.challenge, null, 'no escape minigame on a mortgaged deed');
}
for (const timedOut of [false, true]) {
  const { g, s, players: [p] } = game();
  own(s, 27, p);
  cmd(g, p, 'mortgage', { idx: 27 });
  p.money = 650;
  assert.equal(g.netWorth(p), 2450);
  land(g, 4);
  if (timedOut) advance(60000);
  else cmd(g, p, 'sellStreet', { idx: 27 });
  assert.equal(s.debt, null);
  assert.equal(p.money, 50, '400 net proceeds rescue this bill without borrowing');
  assert.ok(!s.props[27] && !p.loan);
  assert.equal(g.netWorth(p), 50);
}
{
  const { g, s, players: [p, q, r] } = game();
  p.money = 100;
  own(s, 1, p); own(s, 3, p, 1); own(s, 23, p); own(s, 27, q);
  land(g, 27);
  cmd(g, p, 'mgResult', { id: s.challenge.id, success: false });
  assert.equal(s.decision, 'debt');
  assert.equal(s.challenge.due, 1000);
  assert.equal(q.money, 15000, 'rent held until covered');
  const deadline = s.deadline;
  advance(s.readyAt - now);
  cmd(g, p, 'forceEnd'); cmd(g, r, 'sellStreet', { idx: 23 });
  assert.equal(p.money, 100);
  cmd(g, p, 'sellLevel', { idx: 3 });
  assert.equal(s.props[3].level, 0);
  assert.equal(s.deadline, deadline);
  assert.equal(p.money, 310);
  cmd(g, p, 'sellStreet', { idx: 23 });
  assert.ok(!s.props[23] && s.props[1] && s.props[3], 'sold exactly the selected property');
  assert.equal(s.debt, null);
  assert.equal(q.money, 16000);
  assert.equal(p.money, 1390);
  assert.equal(s.challenge.paid, 1000);
  assert.equal(p.stats.rentPaid, 1000);
  assert.equal(q.stats.rentEarned, 1000);
  assert.equal(p.stats.biggestAt, 27);
}
{
  const { g, s, players: [p, q, r] } = game();
  p.money = 0; own(s, 1, p);
  g._applyCard(p, { text: 'Round', kind: 'payEach', amount: 200 }, 'tip');
  assert.equal(s.debt.amount, 400);
  cmd(g, p, 'loan', { id: 'stale' });
  assert.equal(p.loan, 0);
  cmd(g, p, 'loan', { id: s.debt.id });
  assert.equal(p.money, 1100); assert.equal(p.loan, 1800);
  assert.equal(q.money, 15200); assert.equal(r.money, 15200);
  s.decision = s.turnPhase = 'roll'; s.readyAt = now;
  p.pos = 26;
  roll(g, 1, 1);
  assert.equal(p.money, 1300); assert.equal(p.loan, 0);
}
{
  const { g, s, players: [p, q, r] } = game();
  q.money = r.money = 0; own(s, 1, r);
  g._applyCard(p, { text: 'Pool', kind: 'collectEach', amount: 300 }, 'tip');
  assert.equal(s.debt.pid, q.id); assert.equal(s.bills.length, 1);
  cmd(g, p, 'loan', { id: s.debt.id });
  assert.equal(q.money, 0);
  cmd(g, q, 'bankrupt', { id: s.debt.id });
  assert.equal(s.decision, 'bankruptcy');
  assert.equal(s.bankruptcy.pid, q.id);
  assert.equal(s.deadline, now + 11000);
  const saved = g.snapshot(); g.dispose(); advance(8000);
  g.restore(saved);
  assert.equal(g.s.bankruptcy.startedAt, now);
  advance(11000);
  assert.equal(g.s.debt.pid, r.id);
  assert.equal(g.s.deadline, now + 60000);
  advance(60000);
  assert.ok(g.s.props[1].mortgaged, 'timeout retains deed');
  assert.equal(g.P(p.id).money, 15300);
  assert.equal(g.P(r.id).money, 0);
  assert.equal(g.P(r.id).loan, 0);
  assert.equal(g.s.decision, 'auto');
}
{
  const { g, s, players: [p, q] } = game(2);
  p.money = 100; own(s, 1, p); own(s, 27, q, 4);
  land(g, 27);
  advance(s.deadline - now); // minigame lost by timeout
  assert.equal(s.decision, 'debt');
  advance(s.deadline - now);
  assert.equal(s.decision, 'bankruptcy');
  assert.equal(q.money, 15490);
  assert.equal(s.challenge.paid, 490);
  assert.equal(s.bankruptcy.amount, 15000);
  assert.equal(s.bankruptcy.short, 14510);
  assert.equal(s.bankruptcy.to, q.id);
  assert.equal(s.bankruptcy.idx, 27);
  assert.ok(!s.props[1]);
  assert.equal(p.stats.eliminated, 1);
  advance(11450);
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, q.id);
  assert.equal(alarms.size, 0);
}
{
  const { g, s, players: [p] } = game();
  p.pos = 7; p.money = 100; p.jail = 3; own(s, 27, p);
  roll(g, 2, 3);
  assert.equal(s.debt.amount, 1000);
  advance(s.readyAt - now);
  cmd(g, p, 'mortgage', { idx: 27 });
  assert.equal(p.pos, 12);
  assert.equal(p.jail, 0);
  assert.equal(s.debt.amount, 1150);
  assert.equal(s.readyAt - now, 500 + 5 * 390);
  assert.equal(s.deadline - s.readyAt, 60000);
  advance(s.readyAt - now);
  cmd(g, p, 'loan', { id: s.debt.id });
  assert.equal(s.debt, null);
  assert.equal(p.money, 1450);
}
{
  const { g, s, players: [p, q, r] } = game();
  own(s, 1, q, 2); own(s, 3, r);
  const send = data => cmd(g, q, 'offerTrade', { to: r.id, give: [1], take: [3], takeCash: 100, ...data });
  for (const bad of [{ give: [1, 1] }, { to: q.id }, { takeCash: -1 }, { takeCash: 16000 },
      { takeCash: 12.5 }, { giveCash: 100 }, { take: [5] }, { give: [null] }, { give: ['1'] }]) send(bad);
  assert.equal(s.trades.length, 0);
  send();
  const id = s.trades[0].id;
  cmd(g, p, 'acceptTrade', { id });
  assert.equal(s.trades.length, 1);
  cmd(g, r, 'offerTrade', { to: q.id, give: [3], take: [1], giveCash: 50, counter: id });
  assert.equal(s.trades.length, 1);
  assert.notEqual(s.trades[0].id, id);
  cmd(g, r, 'acceptTrade', { id });
  assert.equal(q.money, 15000);
  cmd(g, q, 'acceptTrade', { id: s.trades[0].id });
  assert.equal(q.money, 15050);
  assert.equal(r.money, 14950);
  assert.equal(s.props[1].owner, r.id);
  assert.equal(s.props[1].level, 2);
  assert.equal(s.props[3].owner, q.id);
  assert.equal(r.stats.trades, 1);
  assert.equal(s.deadline, now + 37500);
}
{
  const { g, s, players: [p, q] } = game();
  own(s, 1, p);
  cmd(g, q, 'offerTrade', { to: p.id, give: [], take: [1], giveCash: 700 });
  const id = s.trades[0].id;
  cmd(g, p, 'mortgage', { idx: 1 });
  assert.equal(s.trades.length, 0);
  cmd(g, p, 'acceptTrade', { id });
  assert.equal(q.money, 15000);
  cmd(g, p, 'redeem', { idx: 1 });
  q.bot = true;
  cmd(g, p, 'offerTrade', { to: q.id, give: [1], take: [], takeCash: 900 });
  advance(1700);
  assert.equal(s.trades[0].takeCash, 0);
  assert.equal(s.trades[0].giveCash, 600);
  cmd(g, p, 'acceptTrade', { id: s.trades[0].id });
  assert.equal(s.props[1].owner, q.id);
  cmd(g, p, 'offerTrade', { to: q.id, give: [], take: [1], giveCash: 700 });
  advance(1700);
  assert.equal(s.props[1].owner, p.id);
  q.bot = false;
  cmd(g, p, 'offerTrade', { to: q.id, give: [1], take: [] });
  advance(89999);
  assert.equal(s.trades.length, 1, 'offers survive until the last millisecond');
  advance(1);
  assert.equal(s.trades.length, 0, 'expired offers removed');
}
{
  const { g } = game();
  const old = g.snapshot();
  for (const p of old.s.players) { delete p.stats; delete p.loan; }
  delete old.s.bills; delete old.s.trades;
  g.restore(old);
  assert.equal(g.s.players[0].stats.rentPaid, 0);
  assert.equal(g.s.trades.length, 0);
}
const runs = Number(process.argv[2] || 10);
let turns = 0, sales = 0, bankruptcies = 0;
for (let i = 0; i < runs; i++) {
  const { g, s } = game(2 + (i % 7), true, 35);
  g.onChange = () => {
    assert.ok(s.turn >= 0 && s.turn < s.players.length);
    for (const p of s.players) {
      assert.ok(Number.isSafeInteger(p.money) && p.money >= 0);
      assert.ok(Number.isSafeInteger(Finance.worth(s, p)));
    }
    for (const [k, pr] of Object.entries(s.props)) {
      assert.equal(SQUARES[k].type, 'street');
      assert.ok(!g.P(pr.owner).bankrupt && pr.level >= 0 && pr.level <= 4);
      assert.ok(!(pr.mortgaged && pr.level));
    }
    assert.ok([s.auction, s.debt, s.bankruptcy].filter(Boolean).length <= 1);
    if (s.phase === 'playing') assert.ok(s.deadline >= now);
  };
  advance(40 * 60000);
  assert.equal(s.phase, 'over');
  assert.ok(!g.P(s.winner).bankrupt);
  assert.equal(alarms.size, 0);
  turns += s.rollSeq;
  sales += s.players.reduce((n, p) => n + p.stats.auctionWins, 0);
  bankruptcies += s.players.filter(p => p.bankrupt).length;
}
console.log('Economy checks passed, ' + runs + ' simulated matches, ' + turns + ' rolls, ' +
  sales + ' auction sales, ' + bankruptcies + ' bankruptcies.');
