// Host only. After the lobby shuffle, seats stay in the same order for the
// match. The save uses those seat numbers, never names, IDs or room data.
'use strict';
class DagMemory {
  constructor() { this.restore(); }

  observe(game) {
    const s = game.s;
    this.pending = null; // A comeback belongs to this commit alone.
    if (s.phase === 'lobby') { this.restore(); return; }
    if (s.phase !== 'playing') return;
    this.ids = s.players.map(p => p.id);
    for (const [lot, deed] of Object.entries(s.props)) {
      const seat = this.ids.indexOf(deed.owner);
      if (seat >= 0) this.owned.add(+lot * 8 + seat);
    }

    // A tie at either end doesn't establish a reversal. Ignore mid-payment
    // balances and bankrupt players, and tell this story once per player.
    if (s.debt || s.bankruptcy || typeof game.netWorth !== 'function') return;
    const ranked = [];
    s.players.forEach((p, seat) => {
      if (!p.bankrupt) ranked.push({seat, worth:game.netWorth(p)});
    });
    if (ranked.length < 2) return;
    ranked.sort((a, b) => a.worth - b.worth);
    const low = ranked[0], high = ranked.at(-1);
    if (low.worth < ranked[1].worth && !this.last.has(low.seat)) {
      this.last.set(low.seat, s.rollSeq);
    }
    if (high.worth > ranked.at(-2).worth && this.last.has(high.seat)) {
      const since = this.last.get(high.seat);
      this.last.delete(high.seat);
      if (since < s.rollSeq && !this.featured.has(high.seat)) {
        this.featured.add(high.seat);
        this.pending = high.seat;
      }
    }
  }

  comeback() {
    const id = this.pending === null ? null : this.ids[this.pending];
    this.pending = null;
    return id;
  }

  landing(game) {
    const {players, turn, travel} = game.s;
    const p = players[turn];
    // jail is 1 on entry, then 2 or 3 on subsequent failed rolls.
    const thirdJail = !!travel && travel.id === p?.id && travel.seq !== this.jailRoll &&
      p.jail === 1 && p.stats?.jail >= 3 && SQUARES[p.pos]?.type === 'jail';
    if (thirdJail) this.jailRoll = travel.seq;
    return {thirdJail};
  }

  // Each ordered pair has one of 8 × 8 keys. Escape streaks span streets
  // of the same landlord, whereas paid visits are specific to one street.
  payment(payerId, ownerId, idx) {
    const payer = this.ids.indexOf(payerId), owner = this.ids.indexOf(ownerId);
    if (payer < 0 || owner < 0 || payer === owner || SQUARES[idx]?.type !== 'street')
      return {repeatRent:0, revenge:false, soldThenHit:false};
    const pair = payer * 8 + owner, key = idx * 64 + pair;
    const repeatRent = (this.rents.get(key) || 0) + 1;
    this.rents.set(key, repeatRent);
    this.escapes.delete(pair);
    const revenge = this.directions.delete(owner * 8 + payer);
    this.directions.add(pair);
    // A full payment to another seat confirms the old owner lost title,
    // whether by trade or by selling to the bank before a later purchase.
    return {repeatRent, revenge, soldThenHit:this.owned.has(idx * 8 + payer)};
  }

  escape(payerId, ownerId) {
    const payer = this.ids.indexOf(payerId), owner = this.ids.indexOf(ownerId);
    if (payer < 0 || owner < 0 || payer === owner) return {serialEscape:0};
    const pair = payer * 8 + owner, serialEscape = (this.escapes.get(pair) || 0) + 1;
    this.escapes.set(pair, serialEscape);
    return {serialEscape};
  }

  snapshot() {
    return {version:1, owned:[...this.owned], rents:[...this.rents], escapes:[...this.escapes],
      directions:[...this.directions], last:[...this.last], featured:[...this.featured], jailRoll:this.jailRoll};
  }

  restore(value) {
    const v = value?.version === 1 ? value : {};
    const valid = (n, limit=Infinity) => Number.isSafeInteger(n) && n >= 0 && n < limit;
    const list = rows => Array.isArray(rows) ? rows : [];
    const set = (rows, limit) => new Set(list(rows).filter(n => valid(n,limit)));
    const map = (rows, limit) => new Map(list(rows).filter(row =>
      Array.isArray(row) && valid(row[0],limit) && valid(row[1])));
    this.ids = [];
    this.pending = null;
    this.owned = set(v.owned, SQUARES.length * 8);
    this.rents = map(v.rents, SQUARES.length * 64);
    this.escapes = map(v.escapes, 64);
    this.directions = set(v.directions, 64);
    this.last = map(v.last, 8);
    this.featured = set(v.featured, 8);
    this.jailRoll = valid(v.jailRoll) ? v.jailRoll : -1;
  }
}
