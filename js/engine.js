// ============================================================================
// ENGINE — authoritative game rules. Runs only on the host's browser.
// Clients send actions; the host validates, mutates state, and broadcasts it.
// ============================================================================
'use strict';

const rnd = (n) => Math.floor(Math.random() * n);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const kr = (n) => n.toLocaleString('nb-NO').replace(/ /g, ' ') + ' kr';
// Older saves and seats without a custom look use the original character.
const cleanPlayerLook = look => globalThis.window?.OsloLooks?.clean(look) ?? null;

// Read-only rules shared by the bank, desktop market, board and standings.
// A mortgage locks a deed's rent and suspends that set's building rights.
const Finance = {
  lowCash: 1500,
  // Value this specific street at the rent that would apply immediately after
  // acquisition. A partner under mortgage cannot activate the pair.
  quote(s, p, i, price = SQUARES[i].price) {
    const q = SQUARES[i];
    const pair = SQUARES.find(other => other.group === q.group && other.idx !== i);
    const partner = s.props[pair.idx];
    const completes = partner?.owner === p.id && !partner.mortgaged;
    const rent = Finance.rate(s, i, 0, completes);
    return { price, left: p.money - price, pair, completes, rent,
      visits: rent > 0 ? Math.ceil(price / rent) : null };
  },
  full(s, pid, group) {
    return !!pid && !!group && SQUARES.filter(q => q.group === group)
      .every(q => s.props[q.idx]?.owner === pid && !s.props[q.idx].mortgaged);
  },
  rate(s, i, level = 0, pair = false) {
    const sq = SQUARES[i], event = s.cityEvent;
    const price = sq.baseRent * BALANCE.rentMult[level] * (!level && pair ? 2 : 1);
    return event?.group === sq.group ? Math.round(price * (100 + event.percent) / 100) : price;
  },
  rent(s, i) {
    const pr = s.props[i], sq = SQUARES[i];
    if (pr?.mortgaged || !sq?.baseRent) return 0;
    const level = pr?.level || 0;
    return Finance.rate(s, i, level, Finance.full(s, pr?.owner, sq.group));
  },
  upgrade(i) { return Math.round(SQUARES[i].price * BALANCE.upgradeCostFactor / 10) * 10; },
  levelSale(i) { return Math.round(Finance.upgrade(i) * BALANCE.sellBackFactor); },
  mortgage(i) { return Math.round(SQUARES[i].price * BALANCE.sellBackFactor); },
  redeem(i) { return Math.round(Finance.mortgage(i) * 1.1); },
  // Giving up title brings in more immediate cash than a reversible
  // mortgage. Buildings always redeem at half of their construction cost.
  sale(s, i) {
    const pr = s.props[i];
    if (!pr) return 0;
    return Math.round(SQUARES[i].price * BALANCE.streetSaleFactor) + pr.level * Finance.levelSale(i)
      - (pr.mortgaged ? Finance.redeem(i) : 0);
  },
  worth(s, p) {
    if (p.bankrupt) return 0;
    return Object.entries(s.props).reduce((value, [i, pr]) => pr.owner === p.id ?
      value + SQUARES[i].price + pr.level * Finance.upgrade(i) - (pr.mortgaged ? Finance.redeem(i) : 0)
      : value, p.money - (p.loan || 0));
  },
  advance: 1500, repayment: 1800,
  tradePhases: ['roll', 'buy', 'build', 'auto'],
  // A roll takes an immediate snapshot of the board. No other seat may
  // change a rent, owner or building until that roll has settled.
  canManage(s, pid, at = Date.now()) {
    if (s.phase !== 'playing' || at < s.readyAt || at >= s.deadline ||
        s.auction || s.debt || s.bankruptcy || !s.players.some(p => p.id === pid && !p.bankrupt)) return false;
    return (s.decision === 'roll' && s.turnPhase === 'roll' && !s.travel) ||
      (s.decision === 'build' && s.players[s.turn].id === pid);
  },
  canBuild(s, pid, idx, at = Date.now()) {
    if (!Number.isInteger(idx) || !SQUARES[idx]?.group || !Finance.canManage(s, pid, at)) return false;
    const pr = s.props[idx], p = s.players.find(x => x.id === pid);
    return pr?.owner === pid && pr.level < BALANCE.maxLevel &&
      Finance.full(s, pid, SQUARES[idx].group) && p.money >= Finance.upgrade(idx);
  },
  canSettle(s, at = Date.now(), offer) {
    const mover = s.players[s.turn]?.id;
    // A pending trade cannot remove the mover's purchase money or open and
    // close a build decision while they're making a choice. Other seats may
    // still exchange unrelated deeds once the roll has reached its destination.
    if (s.decision !== 'roll' && offer && [offer.from, offer.to].includes(mover)) return false;
    return s.phase === 'playing' && Finance.tradePhases.includes(s.decision) &&
      at >= s.readyAt && at < s.deadline && !s.debt && !s.auction && !s.bankruptcy;
  },
};

function matchStats(money) {
  return { rentEarned: 0, rentPaid: 0, biggestBill: 0, biggestAt: null, dodges: 0, jail: 0,
    comeback: 0, auctionWins: 0, overpaid: 0, trades: 0, emotes: 0, lowCash: money,
    lowWorth: money, eliminated: 0 };
}

class Game {
  constructor({ onChange, onSay }) {
    this.onChange = onChange;   // () => void, host broadcasts state
    this.brain = new NarratorBrain(onSay);
    this.s = {
      phase: 'lobby', seq: 0, players: [], props: {}, turn: 0, turnPhase: 'roll',
      dice: [1, 1], rollSeq: 0, doubles: 0, challenge: null, card: null, log: [], travel: null,
      settings: { minutes: 45, startMoney: BALANCE.startMoney }, endsAt: null, winner: null,
      auction: null, debt: null, bills: [], trades: [], bankruptcy: null,
      cityEvent: null, lastLand: {}, landing: null, decision: null, readyAt: 0, deadline: 0,
    };
    this.tipDeck = shuffle(TIPS.map((_, i) => i));
    this.boozeDeck = shuffle(BOOZE.map((_, i) => i));
    this.tradeTimer = null; this.botTimer = null; this.clockTimer = null; this.timeLowSaid = false;
  }

  // A host save includes the shuffled deck. Only s is sent to other players.
  snapshot() {
    return { s: JSON.parse(JSON.stringify(this.s)), tipDeck: this.tipDeck.slice(), boozeDeck: this.boozeDeck.slice(),
      dagSpecials: Array.from(this.brain.specials || []),
      dagMemory: this.brain.memory?.snapshot(),
      at: Date.now(), responseScale: RESPONSE_SCALE };
  }

  dispose() {
    clearTimeout(this.botTimer);
    clearTimeout(this.clockTimer);
    clearTimeout(this.tradeTimer);
    this.botTimer = this.clockTimer = this.tradeTimer = null;
    this.brain.cancel();
  }

  // Set hostId before restoring. One commit refreshes all UI and bot timers.
  restore(saved) {
    const s = JSON.parse(JSON.stringify(saved.s));
    if (s.phase !== 'playing' || !s.players[s.turn] || !s.players.some(p => !p.bot && p.id === this.hostId)) {
      throw new Error('This save does not belong to this host.');
    }
    this.dispose();
    this.s = s;
    this.brain.specials = new Set(Array.isArray(saved.dagSpecials) ? saved.dagSpecials : []);
    // The commit below reconnects the saved seat numbers to this room's players.
    this.brain.memory?.restore(saved.dagMemory);
    s.bills ??= []; s.trades ??= [];
    if (Array.isArray(saved.tipDeck)) this.tipDeck = saved.tipDeck.filter(i => Number.isInteger(i) && TIPS[i]);
    if (Array.isArray(saved.boozeDeck)) this.boozeDeck = saved.boozeDeck.filter(i => Number.isInteger(i) && BOOZE[i]);
    for (const p of s.players) {
      p.connected = p.bot || p.id === this.hostId;
      p.loan ??= 0;
      p.stats = { ...matchStats(p.money), ...p.stats };
      p.look = p.bot ? null : cleanPlayerLook(p.look);
    }
    const now = Date.now();
    const paused = Number.isFinite(saved.at) ? Math.max(0, now - saved.at) : 0;
    // Older saves used the original pace. Preserve the fraction left on
    // each active decision and offer without giving extra time on rejoin.
    const ratio = RESPONSE_SCALE / (saved.responseScale || 1);
    const retime = timestamp => now + Math.round((timestamp - now) * ratio);
    if (s.endsAt) s.endsAt += paused;
    if (s.bankruptcy) s.bankruptcy.startedAt += paused;
    if (s.auction) s.auction.limitAt += paused;
    for (const t of s.trades) {
      t.expiresAt = retime(t.expiresAt + paused);
      if (t.botAt) t.botAt += paused;
    }
    if (s.deadline) {
      s.deadline += paused;
      s.readyAt += paused;
      // A snapshot can land in the middle of the walk. Resume at the square.
      const skipped = Math.max(0, s.readyAt - now);
      s.deadline -= skipped;
      if (s.auction) s.auction.limitAt -= skipped;
      s.readyAt = Math.min(s.readyAt, now);
      if (ratio !== 1 && RESPONSE_MS[s.decision]) {
        s.readyAt = retime(s.readyAt);
        s.deadline = retime(s.deadline);
        if (s.auction) s.auction.limitAt = retime(s.auction.limitAt);
      }
    }
    // Position and payments already reflect the last landing. Don't replay them.
    s.travel = null;
    if (s.turnPhase === 'challenge' && s.challenge && !s.challenge.result) {
      s.challenge.startedAt = Date.now();
      s.deadline = 0; // A restarted challenge needs its full playing time.
    }
    this.commit();
  }

  // ---------- helpers ----------
  get cur() { return this.s.players[this.s.turn]; }
  P(id) { return this.s.players.find(p => p.id === id); }
  alive() { return this.s.players.filter(p => !p.bankrupt); }
  log(t) { this.s.log.push(t); if (this.s.log.length > 60) this.s.log.shift(); }
  commit() {
    const s = this.s;
    if (s.travel && !s.landing) {
      const p = this.cur, sq = SQUARES[p.pos];
      s.landing = { id: p.id, idx: p.pos, from: s.travel.from, amount: p.money - this.beforeRoll,
        reason: p.jail ? 'jail' : sq.type };
      this.log(p.name + ' landed on ' + sq.name + '.');
    }
    if (s.phase === 'playing') {
      for (const p of this.alive()) {
        const worth = this.netWorth(p), stats = p.stats ??= matchStats(p.money);
        stats.lowCash = Math.min(p.money, stats.lowCash);
        stats.lowWorth = Math.min(worth, stats.lowWorth);
        stats.comeback = Math.max(stats.comeback, worth - stats.lowWorth);
      }
      s.trades = s.trades.filter(t => this._validTrade(t));
    }
    this._syncClock();
    s.seq++;
    this.brain.landing(this);
    this.onChange();
    this._scheduleBot();
    this._scheduleTrade();
  }
  owned(pid) { return Object.entries(this.s.props).filter(([, v]) => v.owner === pid).map(([k]) => +k); }
  ownsGroup(pid, g) { return Finance.full(this.s, pid, g); }
  upgradeCost(idx) { return Finance.upgrade(idx); }
  rentFor(idx) { return Finance.rent(this.s, idx); }
  netWorth(p) { return Finance.worth(this.s, p); }
  canUpgrade(pid, idx) {
    const pr = this.s.props[idx];
    return pr && pr.owner === pid && pr.level < BALANCE.maxLevel && this.ownsGroup(pid, SQUARES[idx].group)
      && this.P(pid).money >= this.upgradeCost(idx);
  }

  // ---------- lobby ----------
  addPlayer({ id, name, bot, look }) {
    if (typeof id !== 'string' || !id || this.s.phase === 'over') return null;
    name = typeof name === 'string' ? name.trim().slice(0, 16) : '';
    let p = this.P(id);
    if (p) {
      if (p.bot !== !!bot) return null;
      // An interrupted lobby edit may arrive in a reconnect greeting.
      // During a match the saved player always keeps their original outfit.
      if (this.s.phase === 'lobby' && !p.bot) {
        const clean = cleanPlayerLook(look);
        if (clean || look === null) p.look = clean;
      }
      p.connected = true;
      if (name) p.name = name;
      this.commit(); return p;
    }
    if (this.s.phase !== 'lobby' || this.s.players.length >= 8) return null;
    const n = this.s.players.length;
    p = { id, name: name || 'Anon', color: PLAYER_COLORS[n], token: PLAYER_TOKENS[n], look: bot ? null : cleanPlayerLook(look), money: 0, pos: 0,
      jail: 0, jailCards: 0, bankrupt: false, connected: true, bot: !!bot, failStreak: 0, winStreak: 0 };
    this.s.players.push(p);
    this.commit();
    this.brain.line('join', { p: p.name });
    return p;
  }
  setLook(id, look) {
    if (this.s.phase !== 'lobby') return false;
    const p = this.P(id);
    if (!p || p.bot || !p.connected) return false;
    const next = cleanPlayerLook(look);
    if (!next && look !== null) return false;
    if (JSON.stringify(p.look) !== JSON.stringify(next)) {
      p.look = next;
      this.commit();
    }
    return true;
  }
  removePlayer(id) {
    if (this.s.phase !== 'lobby') return;
    this.s.players = this.s.players.filter(p => p.id !== id);
    this.s.players.forEach((p, i) => { p.color = PLAYER_COLORS[i]; p.token = PLAYER_TOKENS[i]; });
    this.commit();
  }
  setConnected(id, c) { const p = this.P(id); if (p && p.connected !== c) { p.connected = c; this.commit(); } }

  start(settings) {
    if (this.s.phase !== 'lobby' || this.s.players.length < 2) return;
    Object.assign(this.s.settings, settings || {});
    this.s.players.forEach(p => { p.money = this.s.settings.startMoney; p.loan = 0; p.stats = matchStats(p.money); });
    shuffle(this.s.players);
    this.s.phase = 'playing'; this.s.turn = 0; this.s.turnPhase = 'roll';
    this.s.endsAt = this.s.settings.minutes ? Date.now() + this.s.settings.minutes * 60000 : null;
    this.log('Game started. ' + this.cur.name + ' goes first.');
    this.brain.line('start', {}, 2);
    this.commit();
  }

  // ---------- actions ----------
  act(pid, a) {
    const s = this.s;
    if (s.phase !== 'playing' || !a || typeof a !== 'object' || Array.isArray(a) ||
        typeof pid !== 'string' || !this.P(pid)) return;
    // A delayed timeout (e.g. the host's tab was suspended) cannot allow a late action.
    if (Date.now() >= s.deadline) return this._timeUp();
    if (['offerTrade', 'acceptTrade', 'declineTrade', 'cancelTrade'].includes(a.type)) {
      // An offer is only a proposal. Changing the actual title and cash
      // must wait for the landing, rent escape and any pending bills.
      this._trade(this.P(pid), a);
      return;
    }
    if (Date.now() < s.readyAt) return;
    if (a.type === 'forceEnd') return this._forceEnd(pid);
    if (s.auction) {
      if (a.type === 'bid' && a.id === s.auction.id) this._bid(this.P(pid), a.amount);
      return;
    }
    if (s.bankruptcy) return;
    if (s.debt && pid !== s.debt.pid) return;
    if (a.type === 'mgResult') {
      if (typeof a.id !== 'string' || typeof a.success !== 'boolean') return;
      const c = s.challenge;
      // Bots are run by this host. A human's win must carry a plausible score.
      if (a.success && c && c.id === a.id && !this.P(pid)?.bot &&
          !mgWinReport(c.game, c.difficulty, a.report, Date.now() - c.startedAt)) {
        this.log(this.P(pid)?.name + '’s win on ' + SQUARES[c.idx].name + ' did not add up. Counted as a fail.');
        return this._mgResult(pid, { id: a.id, success: false });
      }
      return this._mgResult(pid, { id: a.id, success: a.success });
    }
    const p = this.P(pid);
    if (['mortgage', 'redeem', 'sellLevel', 'sellStreet', 'upgrade'].includes(a.type)) {
      if (!Number.isInteger(a.idx) || !SQUARES[a.idx]?.group || p.bankrupt) return;
      // Off-turn edits must identify the roll window and the level displayed
      // on the deed. A late confirmation cannot act on a newer improvement.
      const verify = !s.debt && p !== this.cur;
      if ((verify || a.rollSeq !== undefined) && a.rollSeq !== s.rollSeq) return;
      if ((verify || a.level !== undefined) && a.level !== s.props[a.idx]?.level) return;
      if (a.type === 'upgrade') {
        if (Finance.canBuild(s, pid, a.idx)) this._upgrade(p, a.idx);
      } else if (s.debt || Finance.canManage(s, pid)) this._asset(p, a.type, a.idx);
      return;
    }
    if (s.debt) {
      if (a.id !== s.debt.id) return;
      if (a.type === 'loan' && !p.loan) { this._loan(p); this._resolveDebt(); }
      if (a.type === 'bankrupt') this._autoCover(true);
      return;
    }
    if (p !== this.cur || p.bankrupt) return;
    switch (a.type) {
      case 'roll': if (s.turnPhase === 'roll') this._roll(p); break;
      case 'buy': if (s.turnPhase === 'action' && s.offer === p.pos) this._buy(p); break;
      case 'skip': if (s.decision === 'buy') this._pass(p.id); break;
      case 'payJail': if (s.turnPhase === 'roll' && p.jail && p.money >= BALANCE.jailFine) { p.money -= BALANCE.jailFine; p.jail = 0; this.log(p.name + ' paid bail.'); this.brain.line('jailOut', { p: p.name }); this.commit(); } break;
      case 'jailCard': if (s.turnPhase === 'roll' && p.jail && p.jailCards) { p.jailCards--; p.jail = 0; this.log(p.name + ' called their cop cousin.'); this.brain.line('jailOut', { p: p.name }); this.commit(); } break;
      case 'end': if (s.decision === 'build') this._endTurn(); break;
    }
  }

  // Rules resolve synchronously. Everyone receives the exact path in that same
  // state update, so a card or arrest cannot be mistaken for a long forward roll.
  _travelLeft() {
    const t = this.s.travel;
    return t ? Math.max(0, t.startedAt + t.duration - Date.now()) : 0;
  }
  _step(p, to, kind) {
    const t = this.s.travel;
    const steps = ((kind === 'back' ? p.pos - to : to - p.pos) + SQUARES.length) % SQUARES.length;
    const ms = kind === 'jump' ? 1150 : 390 * steps;
    if (ms > 0) {
      t.legs.push({ to, kind, ms });
      t.duration += ms;
    }
    p.pos = to;
  }

  _roll(p) {
    const s = this.s;
    const d = [1 + rnd(6), 1 + rnd(6)];
    const dbl = d[0] === d[1];
    this.beforeRoll = p.money;
    s.landing = null;
    s.dice = d; s.rollSeq++; s.card = null; s.offer = null; s.challenge = null;
    s.travel = {
      seq: s.rollSeq, id: p.id, from: p.pos, legs: [], startedAt: Date.now(),
      duration: ROLL_MS + 500, // Dice first, then each leg, then the arrival shot.
    };
    const sum = d[0] + d[1];
    if (p.jail) {
      if (dbl) { p.jail = 0; this.log(p.name + ' rolled doubles and walked out of the drunk tank.'); this.brain.line('jailOut', { p: p.name }); s.doubles = 0; s.noExtra = true; }
      else if (p.jail >= 3) {
        s.noExtra = true;
        this._charge(p, BALANCE.jailFine, null, 'Drunk tank bail');
        if (s.debt) {
          // The original roll must still move this player once bail clears.
          s.bailSteps = sum;
          return this._after();
        }
        p.jail = 0;
      }
      else { p.jail++; this.log(p.name + ' stays in the drunk tank.'); s.turnPhase = 'action'; s.noExtra = true; return this.commit(); }
    } else {
      s.noExtra = !dbl;
      if (dbl) {
        s.doubles++;
        if (s.doubles >= 3) { this._toJail(p); s.turnPhase = 'action'; return this.commit(); }
      } else s.doubles = 0;
    }
    this.log(p.name + ' rolled ' + d[0] + '+' + d[1] + '.');
    this._moveBy(p, sum);
  }

  _moveBy(p, steps, kind = 'walk') {
    const from = p.pos;
    const to = (from + steps + SQUARES.length) % SQUARES.length;
    if (steps > 0 && to < from) {
      const income = BALANCE.passStart - (p.loan || 0);
      this.s.travel.income = (this.s.travel.income || 0) + income;
      p.money += income;
      this.log(p.name + ' passed Oslo S: +' + kr(income) + (p.loan ? ' after loan repayment.' : '.'));
      p.loan = 0;
      if (Math.random() < 0.4) this.brain.line('passStart', { p: p.name, a: income }, 0);
    }
    this._step(p, to, kind);
    this._land(p);
  }
  _moveTo(p, to) { const steps = (to - p.pos + SQUARES.length) % SQUARES.length; this._moveBy(p, steps, 'jump'); }

  _land(p) {
    const s = this.s; const sq = SQUARES[p.pos];
    s.turnPhase = 'action';
    const key = p.id + ':' + p.pos;
    s.lastLand[key] = (s.lastLand[key] || 0) + 1;
    switch (sq.type) {
      case 'street': {
        const pr = s.props[p.pos];
        if (!pr) {
          if (p.money >= sq.price) s.offer = p.pos;
          else this._openAuction(p.pos);
        }
        if (pr && !pr.mortgaged && pr.owner !== p.id) return this._startChallenge(p, this.P(pr.owner), p.pos);
        break;
      }
      case 'tax': this._charge(p, sq.amount, null, sq.name); break;
      case 'gotojail': this._toJail(p); break;
      case 'tip': this._drawTip(p); return;
      case 'booze':
        if (!this.boozeDeck.length) this.boozeDeck = shuffle(BOOZE.map((_, i) => i));
        this._applyCard(p, BOOZE[this.boozeDeck.pop()], 'booze'); return;
    }
    this._after();
  }

  _toJail(p) {
    this._step(p, JAIL_IDX, 'jump'); p.jail = 1; p.stats.jail++; this.s.doubles = 0; this.s.noExtra = true;
    this.log(p.name + ' was thrown in the drunk tank.');
  }

  _drawTip(p) {
    if (!this.tipDeck.length) this.tipDeck = shuffle(TIPS.map((_, i) => i));
    this._applyCard(p, TIPS[this.tipDeck.pop()], 'tip');
  }

  _applyCard(p, c, kind) {
    const s = this.s;
    const pack = kind === 'tip' ? 'Anonymous Tip' : 'Liquor Store';
    const t = s.travel;
    if (t && t.legs.length) {
      // Start the reveal on the draw square. Hold the pawn there before any
      // second leg. All clients and the decision clock use this same interval.
      t.drawAt = t.duration - 500;
      t.drawMs = DRAW_MS;
      t.duration += DRAW_MS;
    }
    const others = this.alive().filter(o => o.id !== p.id);
    const levels = this.owned(p.id).reduce((n,i) => n+s.props[i].level,0);
    const total = c.kind === 'payPct' ? Math.round(p.money * c.pct / 100 / 10) * 10 :
      c.kind === 'perLevel' ? levels * c.amount :
      ['payEach','collectEach'].includes(c.kind) ? others.length * c.amount : c.amount || 0;
    const to = c.kind === 'back' ? (p.pos - c.steps + SQUARES.length) % SQUARES.length : c.to;
    const reason = c.title || pack;
    const income = c.kind === 'moveTo' && to < p.pos ? BALANCE.passStart - (p.loan || 0) : 0;
    const streets = c.group ? SQUARES.filter(q=>q.group===c.group).map(q=>q.name).join(' + ') : '';
    const result = {
      gain: 'Collect ' + kr(total),
      pay: 'Pay ' + kr(total),
      payPct: c.pct + '% of cash · Pay ' + kr(total),
      perLevel: levels ? kr(c.amount || 0) + ' × ' + levels + ' · Pay ' + kr(total) : 'No upgrades · No bill',
      payEach: 'Pay ' + kr(c.amount || 0) + ' each · ' + kr(total) + ' total',
      collectEach: 'Each rival owes you ' + kr(c.amount || 0),
      jail: 'Straight to the Drunk Tank',
      jailCard: 'Keep this · One free release',
      back: 'Back ' + c.steps + ' → ' + SQUARES[to]?.name,
      moveTo: 'Go to ' + SQUARES[to]?.name + (income ? ' · +' + kr(income) : ''),
      city: streets + ' · Rent ' + (c.percent>0?'+':'') + c.percent + '% for 4 rolls'
    }[c.kind];
    s.card = { kind, text:c.text, title:reason, art:c.art || 'cash', action:c.kind,
      idx:p.pos, result, total, seq:s.rollSeq };
    this.log(p.name + ' drew ' + reason + '. ' + result);
    switch (c.kind) {
      case 'gain': p.money += total; break;
      case 'pay': case 'payPct': case 'perLevel': this._charge(p, total, null, reason); break;
      case 'payEach': this._charge(p, total, null, reason, others.map(o=>o.id)); break;
      case 'collectEach': others.forEach(o => this._charge(o, c.amount, p, reason)); break;
      case 'jail': this._toJail(p); break;
      case 'jailCard': p.jailCards++; break;
      case 'moveTo': return this._moveTo(p, to);
      case 'back': this._step(p, to, 'back'); return this._land(p);
      case 'city':
        if (s.cityEvent) this.log(s.cityEvent.title + ' ended.');
        s.cityEvent = { group:c.group, percent:c.percent, title:c.title, art:c.art, rolls:4, seq:s.rollSeq };
        break;
    }
    this._after();
  }

  _buy(p) {
    const s = this.s; const sq = SQUARES[p.pos];
    if (s.props[p.pos] || p.money < sq.price) return;
    p.money -= sq.price;
    s.props[p.pos] = { owner: p.id, level: 0, paid: sq.price };
    s.offer = null;
    this.log(p.name + ' bought ' + sq.name + ' for ' + kr(sq.price) + '.');
    const key = sq.tier <= 2 ? 'buyCheap' : sq.tier <= 5 ? 'buyMid' : 'buyRich';
    const purchase = { p: p.name, s: sq.name, a: sq.price, cash: p.money, rent: this.rentFor(p.pos) };
    if (this.ownsGroup(p.id, sq.group)) this.brain.line('monopoly', { ...purchase, g: GROUPS[sq.group - 1].name }, 2);
    else this.brain.line(key, purchase);
    this._checkLeader();
    this.commit();
  }

  _upgrade(p, idx) {
    const cost = this.upgradeCost(idx);
    p.money -= cost; this.s.props[idx].level++;
    this.log(p.name + ' upgraded ' + SQUARES[idx].name + ' to level ' + this.s.props[idx].level + '.');
    this.brain.line('upgrade', { p: p.name, s: SQUARES[idx].name });
    this.commit();
  }

  // ---------- the rent escape ----------
  _startChallenge(p, owner, idx) {
    const s = this.s; const sq = SQUARES[idx]; const scene = SCENES[sq.slug];
    const level = s.props[idx].level;
    // difficulty 0..1: tier sets the base, upgrades crank it up.
    const difficulty = Math.min(1, MG_DIFFICULTY.floor + (sq.tier - 1) * MG_DIFFICULTY.perTier + level * MG_DIFFICULTY.perLevel);
    s.challenge = { id: s.seq + '-' + rnd(1e6), victim: p.id, owner: owner.id, idx, rent: this.rentFor(idx), game: scene.game,
      difficulty, seed: rnd(1e9), startedAt: Date.now() + this._travelLeft(), result: null };
    s.turnPhase = 'challenge';
    this.commit();
  }

  _mgResult(pid, a) {
    const s = this.s; const c = s.challenge;
    if (s.phase !== 'playing' || s.turnPhase !== 'challenge' ||
        !c || c.id !== a.id || c.victim !== pid || c.result) return;
    const p = this.P(c.victim); const o = this.P(c.owner); const sq = SQUARES[c.idx];
    c.result = a.success ? 'win' : 'fail';
    c.paid = 0;
    if (a.success) {
      p.winStreak++; p.stats.dodges++; p.failStreak = 0;
      this.log(p.name + ' beat the challenge on ' + sq.name + ' and paid nothing!');
      this.brain.line(p.winStreak >= 2 ? 'mgWinStreak' : 'mgWin', {
        p: p.name, o: o.name, s: sq.name, a: c.rent, n: p.winStreak,
        payerId: p.id, ownerId: o.id
      }, 2);
    } else {
      p.failStreak++; p.winStreak = 0;
      this.log(p.name + ' failed the challenge on ' + sq.name + (a.timeout ? ' (timed out).' : '.'));
      this._charge(p, c.rent, o, 'Rent on ' + sq.name, null, c.id);
      if (s.debt) c.due = c.rent;
    }
    s.turnPhase = 'action';
    this._checkLeader();
    this._after();
  }

  // ---------- peer offers ----------
  // Revalidate both sides against current balances and the exact deeds offered.
  // A title change, new building or mortgage cancels any affected offer.
  _validTrade(t) {
    const from = this.P(t.from), to = this.P(t.to);
    if (!from || !to || from === to || from.bankrupt || to.bankrupt || t.expiresAt <= Date.now()) return false;
    const valid = (p, deeds, cash) => Number.isSafeInteger(cash) && cash >= 0 && cash <= p.money &&
      new Set(deeds).size === deeds.length && deeds.every(i => {
        const pr = this.s.props[i];
        return Number.isInteger(i) && pr?.owner === p.id && !pr.mortgaged && t.levels[i] === pr.level;
      });
    return t.give.length + t.take.length > 0 && !(t.giveCash && t.takeCash) &&
      valid(from, t.give, t.giveCash) && valid(to, t.take, t.takeCash);
  }

  _trade(p, a) {
    const s = this.s;
    if (p.bankrupt) return;
    if (a.type === 'offerTrade') {
      const to = this.P(a.to);
      if (!to || !Array.isArray(a.give) || !Array.isArray(a.take) ||
          a.give.length + a.take.length > SQUARES.length ||
          ![...a.give, ...a.take].every(Number.isInteger)) return;
      const prior = s.trades.find(t => t.expiresAt > Date.now() && (
        (t.to === p.id && t.from === to.id) || (t.to === to.id && t.from === p.id)));
      if (prior ? (prior.id !== a.counter || prior.to !== p.id) : a.counter != null) return;
      const levels = {};
      for (const i of [...a.give, ...a.take]) levels[i] = s.props[i]?.level;
      const t = { id: 't' + s.seq, from: p.id, to: to.id, levels,
        give: a.give.slice(), take: a.take.slice(), giveCash: a.giveCash ?? 0, takeCash: a.takeCash ?? 0,
        expiresAt: Date.now() + RESPONSE_MS.trade, botAt: to.bot ? Date.now() + 1700 : 0 };
      if (!this._validTrade(t)) return;
      if (prior) s.trades.splice(s.trades.indexOf(prior), 1);
      s.trades.push(t);
      this.log(p.name + (prior ? ' sent a counteroffer to ' : ' offered a trade to ') + to.name + '.');
    } else {
      const t = s.trades.find(t => t.id === a.id);
      if (!t || (a.type === 'cancelTrade' ? t.from : t.to) !== p.id) return;
      if (a.type === 'acceptTrade') {
        if (!this._validTrade(t) || !Finance.canSettle(s, Date.now(), t)) return;
        const from = this.P(t.from);
        p.money += t.giveCash - t.takeCash;
        from.money += t.takeCash - t.giveCash;
        // Start a fresh ledger for the new owner. Only a single deed bought
        // outright for cash has an unambiguous price in a negotiated trade.
        const transfer = (lots, owner, cash) => {
          for (const i of lots) {
            const deed = s.props[i];
            deed.owner = owner;
            deed.paid = t.give.length + t.take.length === 1 && cash > 0 ? cash : null;
            delete deed.collected;
            delete deed.byTenant;
          }
        };
        transfer(t.give, p.id, t.takeCash);
        transfer(t.take, from.id, t.giveCash);
        p.stats.trades++; from.stats.trades++;
        const summary = (deeds, cash) => [...deeds.map(i => SQUARES[i].name),
          ...(cash ? [kr(cash)] : [])].join(' + ') || 'a favor';
        this.log(from.name + ' traded ' + summary(t.give, t.giveCash) + ' to ' +
          p.name + ' for ' + summary(t.take, t.takeCash) + '.');
        this.brain.line('trade', { p: p.name, o: from.name }, 2);
        this._checkLeader();
      } else this.log(p.name + (a.type === 'cancelTrade' ? ' withdrew the offer.' : ' declined the offer.'));
      s.trades.splice(s.trades.indexOf(t), 1);
    }
    this.commit();
  }

  _scheduleTrade() {
    clearTimeout(this.tradeTimer);
    const s = this.s;
    if (!s.trades.length || s.phase !== 'playing') return;
    const due = Math.min(...s.trades.map(t => t.botAt && Finance.canSettle(s, s.readyAt, t) ?
      Math.min(t.expiresAt, Math.max(t.botAt, s.readyAt)) : t.expiresAt));
    const timer = this.tradeTimer = setTimeout(() => {
      if (timer !== this.tradeTimer || this.s !== s) return;
      if (Date.now() >= s.deadline) return this._timeUp();
      const t = s.trades.find(t => t.botAt && t.botAt <= Date.now() && Finance.canSettle(s, Date.now(), t) && this._validTrade(t));
      if (!t) return this.commit();
      const bot = this.P(t.to);
      const value = (deeds, cash) => deeds.reduce((sum, i) => {
        const sq = SQUARES[i];
        const addsPair = this.owned(bot.id).some(j => j !== i && SQUARES[j].group === sq.group && !t.take.includes(j));
        return sum + sq.price * (addsPair || this.ownsGroup(bot.id, sq.group) ? 1.3 : 1) +
          s.props[i].level * Finance.upgrade(i);
      }, cash);
      const missing = Math.round(value(t.take, t.takeCash) - value(t.give, t.giveCash));
      if (missing <= 0 && bot.money >= t.takeCash)
        return this._trade(bot, { type: 'acceptTrade', id: t.id });
      const ask = missing + t.giveCash - t.takeCash;
      if (missing <= 1500 && ask <= this.P(t.from).money)
        return this._trade(bot, { type: 'offerTrade', to: t.from, counter: t.id,
          give: t.take, take: t.give, giveCash: Math.max(0, -ask), takeCash: Math.max(0, ask) });
      this._trade(bot, { type: 'declineTrade', id: t.id });
    }, Math.max(0, due - Date.now()));
  }

  // ---------- open bidding ----------
  _pass(passedBy = null) {
    this._openAuction(this.s.offer, passedBy);
    this.commit();
  }

  _openAuction(idx, passedBy = null) {
    const s = this.s;
    s.offer = null;
    s.auction = { id: 'a' + s.seq, idx, passedBy, bid: 0, leader: null, min: 100,
      limitAt: Date.now() + this._travelLeft() + RESPONSE_MS.auctionCap };
    this.log(this.cur.name + (this.cur.money < SQUARES[idx].price ? ' is short of cash. ' : ' passed. ') +
      SQUARES[idx].name + ' goes to auction.');
    this.brain.line('auction', { p: this.cur.name, s: SQUARES[idx].name }, 2);
  }

  _bid(p, amount) {
    const s = this.s, a = s.auction;
    if (p.bankrupt || p.id === a.leader || !Number.isSafeInteger(amount) ||
        amount < a.min || amount > p.money) return;
    a.bid = amount; a.min = amount + 100; a.leader = p.id;
    if (s.deadline - Date.now() < RESPONSE_MS.extension) {
      s.deadline = Math.min(s.deadline + RESPONSE_MS.extension, a.limitAt);
    }
    this.log(p.name + ' bid ' + kr(amount) + ' for ' + SQUARES[a.idx].name + '.');
    this.brain.line('auctionBid', { p: p.name, s: SQUARES[a.idx].name, a: amount });
    this.commit();
  }

  _closeAuction() {
    const s = this.s, a = s.auction, sq = SQUARES[a.idx], p = this.P(a.leader);
    s.auction = null;
    if (p && !p.bankrupt && p.money >= a.bid && !s.props[a.idx]) {
      p.money -= a.bid;
      p.stats.auctionWins++;
      p.stats.overpaid = Math.max(p.stats.overpaid, a.bid - sq.price);
      s.props[a.idx] = { owner: p.id, level: 0, paid: a.bid };
      this.log(p.name + ' won ' + sq.name + ' for ' + kr(a.bid) + '.');
      this.brain.line('auctionWon', { p: p.name, s: sq.name, a: a.bid, cash: p.money,
        passed: a.passedBy === p.id, pair: this.ownsGroup(p.id, sq.group), rent: this.rentFor(a.idx) }, 2);
      this._checkLeader();
    } else {
      this.log(sq.name + ' received no bids.');
      this.brain.line('auctionFailed', { s: sq.name });
    }
    this.commit();
  }

  _botBid() {
    const s = this.s, a = s.auction;
    if (!a) return;
    if (Date.now() >= s.deadline) return this._timeUp();
    const sq = SQUARES[a.idx];
    for (const p of shuffle(this.alive().filter(p => p.bot && a.leader !== p.id))) {
      const pair = this.owned(p.id).some(i => SQUARES[i].group === sq.group);
      const cap = Math.min(p.money - 1000, sq.price * (pair ? 1.3 : .9));
      if (cap >= a.min) return this._bid(p, Math.min(Math.floor(cap),
        Math.max(a.min, Math.round((a.bid + (cap - a.bid) * .55) / 100) * 100)));
    }
  }

  // ---------- bills, bank and insolvency ----------
  // Keep balances unmodified until a whole bill can settle. A collect-each
  // card can create several independent debtors, even outside their own turn.
  _charge(p, amount, to, reason = 'Payment', recipients = null, challengeId = null) {
    if (amount <= 0 || p.bankrupt) return;
    const s = this.s;
    const bill = { id: 'd' + s.seq + '-' + p.id, pid: p.id, amount, reason, to: to?.id || null,
      recipients, challengeId, idx: this.cur.pos };
    if (p.money >= amount) this._pay(bill);
    else if (s.debt) s.bills.push(bill);
    else this._presentDebt(bill);
  }

  _presentDebt(bill) {
    const s = this.s, p = this.P(bill.pid);
    s.debt = bill;
    this.log(p.name + ' needs ' + kr(bill.amount - p.money) + ' for ' + bill.reason + '.');
    this.brain.line('debt', { p: p.name, o: this.P(bill.to)?.name || (bill.recipients ? 'everyone' : 'the bank'),
      a: bill.amount - p.money, s: SQUARES[bill.idx].name }, 2);
  }

  _pay(bill) {
    const s = this.s, p = this.P(bill.pid), creditor = this.P(bill.to);
    const paid = Math.min(bill.amount, p.money);
    p.money -= paid;
    if (creditor) creditor.money += paid;
    if (bill.recipients) {
      // Divide an insolvent player's proceeds evenly. No money is invented.
      const each = Math.floor(paid / bill.recipients.length), extra = paid % bill.recipients.length;
      bill.recipients.forEach((id, i) => { this.P(id).money += each + Number(i < extra); });
    }
    if (bill.challengeId && s.challenge?.id === bill.challengeId) {
      s.challenge.paid = paid; s.challenge.due = 0;
      p.stats.rentPaid += paid; creditor.stats.rentEarned += paid;
      const deed = s.props[s.challenge.idx];
      if (deed?.owner === creditor.id && paid > 0) {
        const sq = SQUARES[s.challenge.idx];
        deed.collected = (deed.collected || 0) + paid;
        // Seat numbers are stable for a match and never come from the client.
        const seat = s.players.indexOf(p);
        deed.byTenant ??= {};
        const paidHere = deed.byTenant[seat] = (deed.byTenant[seat] || 0) + paid;
        if (paid === bill.amount) this.brain.line('rentPaid', {
          p: p.name, o: creditor.name, s: sq.name, a: paid, cash: p.money,
          payerId: p.id, ownerId: creditor.id,
          price: deed.paid ?? null,
          collected: deed.collected, paidHere, streak: p.failStreak
        }, 2);
      }
    }
    if (paid > p.stats.biggestBill) {
      p.stats.biggestBill = paid;
      p.stats.biggestAt = bill.idx;
    }
    this.log(p.name + ' paid ' + kr(paid) + (creditor ? ' to ' + creditor.name : '') + ' · ' + bill.reason + '.');
    if (!bill.challengeId && paid === bill.amount && p.money < Finance.lowCash && p.money + paid >= Finance.lowCash)
      this.brain.line('broke', { p: p.name, a: p.money }, 1);
    return paid;
  }

  _asset(p, type, i) {
    const s = this.s, pr = s.props[i];
    if (p.bankrupt || !Number.isInteger(i) || !pr || pr.owner !== p.id) return;
    const sq = SQUARES[i];
    let amount, label;
    if (type === 'redeem') {
      if (s.debt || !pr.mortgaged || p.money < Finance.redeem(i)) return;
      amount = -Finance.redeem(i); label = 'redeemed ';
      pr.mortgaged = false;
    } else if (pr.mortgaged && type !== 'sellStreet') return;
    else if (type === 'mortgage' && !pr.level) {
      amount = Finance.mortgage(i); label = 'mortgaged ';
      pr.mortgaged = true;
    } else if (type === 'sellLevel' && pr.level > 0) {
      amount = Finance.levelSale(i); label = 'sold a building on ';
      pr.level--;
    } else if (type === 'sellStreet') {
      amount = Finance.sale(s, i); label = 'sold ';
      delete s.props[i];
    } else return;
    p.money += amount;
    this.log(p.name + ' ' + label + sq.name + ' for ' + kr(Math.abs(amount)) + '.');
    if (type === 'mortgage' || type === 'redeem') this.brain.line(type, { p: p.name, s: sq.name, a: Math.abs(amount) });
    if (s.debt) this._resolveDebt();
    else this.commit();
  }

  _loan(p) {
    p.money += Finance.advance;
    p.loan = Finance.repayment;
    this.log(p.name + ' borrowed ' + kr(Finance.advance) + '. ' + kr(p.loan) + ' due next time past Oslo S.');
    this.brain.line('loan', { p: p.name, a: Finance.advance });
  }

  // Only the timeout, a bot or an explicit concession chooses assets for a
  // player. Preserve title where possible, starting with smaller buildings.
  _autoCover(concede = false) {
    const s = this.s, p = this.P(s.debt.pid), due = s.debt.amount;
    const owned = this.owned(p.id)
      .sort((a, b) => SQUARES[a].price - SQUARES[b].price);
    if (!concede && p.bot && !p.loan && p.money + Finance.advance >= due) this._loan(p);
    for (const i of owned) {
      while (p.money < due && s.props[i].level > 0) {
        p.money += Finance.levelSale(i);
        s.props[i].level--;
        this.log(p.name + ' sold a building on ' + SQUARES[i].name + '.');
      }
    }
    const advance = i => s.props[i].mortgaged ? 0 : Finance.mortgage(i);
    let mortgageBudget = p.money + owned.reduce((total, i) => total + advance(i), 0);
    for (const i of owned) {
      if (p.money >= due) break;
      if (concede || mortgageBudget < due) {
        const proceeds = Finance.sale(s, i);
        mortgageBudget += proceeds - advance(i);
        delete s.props[i];
        p.money += proceeds;
        this.log(p.name + ' sold ' + SQUARES[i].name + ' for ' + kr(proceeds) + '.');
      } else if (!s.props[i].mortgaged) {
        s.props[i].mortgaged = true;
        p.money += Finance.mortgage(i);
        this.log(p.name + ' mortgaged ' + SQUARES[i].name + '.');
      }
    }
    if (!concede && p.bot && !p.loan && p.money < due && p.money + Finance.advance >= due) this._loan(p);
    this._resolveDebt(concede || p.money < due);
  }

  _resolveDebt(bankrupt = false) {
    const s = this.s, bill = s.debt, p = this.P(bill.pid);
    if (!bankrupt && p.money < bill.amount) return this.commit();
    const paid = this._pay(bill);
    s.debt = null;
    if (bankrupt) {
      p.bankrupt = true; p.money = p.jail = p.loan = 0;
      p.stats.eliminated = s.players.length - this.alive().length;
      this.owned(p.id).forEach(i => delete s.props[i]);
      s.bailSteps = 0;
      s.bankruptcy = { id: 'b' + s.seq, pid: p.id, variant: rnd(3), startedAt: Date.now(),
        amount: bill.amount, short: bill.amount - paid, reason: bill.reason, to: bill.to, idx: bill.idx };
      this.log(p.name + ' went BANKRUPT.');
      this.brain.line('bankrupt', { p: p.name, a: bill.amount,
        o: this.P(bill.to)?.name || (bill.recipients ? 'everyone' : 'the bank') }, 3);
      return this.commit();
    }
    if (!bill.challengeId) this.brain.line('sellOff', { p: p.name });
    if (s.bailSteps) {
      const steps = s.bailSteps;
      // Landing on a second bill must start a new clock after the walk.
      s.bailSteps = 0; s.decision = null; p.jail = 0;
      this.beforeRoll = p.money;
      s.landing = null;
      s.travel = { seq: ++s.rollSeq, id: p.id, from: p.pos, legs: [],
        startedAt: Date.now() - ROLL_MS, duration: ROLL_MS + 500 };
      return this._moveBy(p, steps);
    }
    this._nextBill();
  }

  _nextBill() {
    const s = this.s;
    s.bankruptcy = null;
    if (s.bills.length) {
      s.decision = null; // next debtor gets a fresh personal clock
      this._presentDebt(s.bills.shift());
    }
    this._checkLeader();
    this.commit();
  }

  _checkLeader() {
    const a = this.alive(); if (a.length < 2) return;
    const top = a.reduce((m, p) => (this.netWorth(p) > this.netWorth(m) ? p : m));
    if (this.leaderId && top.id !== this.leaderId && Math.random() < 0.6) this.brain.line('leader', { p: top.name }, 0);
    this.leaderId = top.id;
  }

  // ---------- turn flow ----------
  _after() {
    // Keep the mover and result visible even after a bankruptcy. The same
    // short clock that normally hands off the turn will settle the match.
    this.s.turnPhase = 'action';
    this.commit();
  }
  _endTurn() {
    const s = this.s;
    this.brain.cancelReceipt?.();
    // A restored game has already resolved the landing and has no travel animation.
    // Count that roll once, and never count a skipped turn or the initial draw.
    if (s.cityEvent && s.cityEvent.seq !== s.rollSeq) {
      s.cityEvent.seq = s.rollSeq;
      if (--s.cityEvent.rolls <= 0) {
        this.log(s.cityEvent.title + ' ended. Rent is back to normal.');
        s.cityEvent = null;
      }
    }
    s.offer = s.challenge = s.card = s.travel = s.landing = s.decision = null;
    if (this.alive().length <= 1) return this._gameOver();
    if (s.endsAt && Date.now() >= s.endsAt) return this._gameOver();
    if (s.endsAt && !this.timeLowSaid && s.endsAt - Date.now() < 5 * 60000) { this.timeLowSaid = true; this.brain.line('timeLow', {}, 2); }
    if (!this.cur.bankrupt && !s.noExtra && !this.cur.jail) { s.turnPhase = 'roll'; return this.commit(); }
    s.doubles = 0; s.noExtra = false;
    do { s.turn = (s.turn + 1) % s.players.length; } while (s.players[s.turn].bankrupt);
    s.turnPhase = 'roll';
    this.commit();
  }
  _forceEnd(pid) {
    // Host-only escape hatch for an AFK / disconnected player.
    if (pid !== this.hostId) return;
    const s = this.s;
    if (['auction', 'debt', 'bankruptcy', 'auto'].includes(s.decision)) return;
    if (s.decision === 'buy') return this._pass();
    if (s.turnPhase === 'challenge' && s.challenge) return this._mgResult(s.challenge.victim, { type: 'mgResult', id: s.challenge.id, success: false, timeout: true });
    s.noExtra = true; s.turnPhase = 'action'; this._endTurn();
  }
  _gameOver() {
    const s = this.s;
    this.dispose();
    s.phase = 'over'; s.trades = []; s.challenge = null; s.offer = null; s.card = null;
    const ranked = s.players.slice().sort((a, b) => (a.bankrupt - b.bankrupt) || (this.netWorth(b) - this.netWorth(a)) ||
      (b.stats.eliminated - a.stats.eliminated));
    s.ranking = ranked.map(p => ({ id: p.id, name: p.name, worth: p.bankrupt ? 0 : this.netWorth(p) }));
    s.winner = ranked[0].id;
    this.log('GAME OVER. ' + ranked[0].name + ' wins.');
    this.brain.line('win', { p: ranked[0].name, a: s.ranking[0].worth }, 3);
    this.commit();
  }

  // One authoritative deadline per decision. Reconnecting, paying bail or
  // buying more levels cannot extend the current decision's time budget.
  _syncClock() {
    clearTimeout(this.clockTimer);
    this.clockTimer = null;
    const s = this.s;
    if (s.phase !== 'playing') {
      s.decision = null;
      s.deadline = s.readyAt = 0;
      return;
    }
    const p = this.cur;
    let next = s.turnPhase;
    if (next === 'action') {
      if (s.offer != null && p.money < SQUARES[s.offer].price) this._openAuction(s.offer);
      const canBuild = !p.bankrupt && this.alive().length > 1 && this.owned(p.id).some(i => this.canUpgrade(p.id, i));
      next = s.bankruptcy ? 'bankruptcy' : s.debt ? 'debt' : s.auction ? 'auction' :
        s.offer != null ? 'buy' : canBuild ? 'build' : 'auto';
    }
    if (s.decision !== next || !s.deadline) {
      const previous = s.decision;
      const travel = this._travelLeft();
      const result = !!s.challenge?.result && previous === 'challenge';
      const resolved = previous === 'buy' || previous === 'build';
      const hold = previous === 'bankruptcy' ? 450 : previous === 'debt' || previous === 'auction' ? 2300 :
        result ? 2500 : resolved ? 1600 : s.travel?.drawMs ? 1800 : s.card ? 4200 : 2600;
      const duration = next === 'auto' ? hold : next === 'bankruptcy' ? 11000 : RESPONSE_MS[next];
      s.decision = next;
      s.readyAt = Date.now() + travel + (result && next === 'build' ? 2200 : result && next === 'debt' ? 1600 : 0);
      s.deadline = s.readyAt + duration;
    }
    const timer = this.clockTimer = setTimeout(() => {
      if (this.clockTimer !== timer || this.s !== s) return;
      if (Date.now() < s.deadline) return this._syncClock();
      this._timeUp();
    }, Math.max(0, s.deadline - Date.now()));
  }

  _timeUp() {
    const s = this.s;
    if (s.phase !== 'playing') return;
    switch (s.decision) {
      case 'roll':
        this.log(this.cur.name + ' ran out of time. Automatic roll.');
        return this._roll(this.cur);
      case 'challenge':
        return this._mgResult(s.challenge.victim, { id: s.challenge.id, success: false, timeout: true });
      case 'buy':
        this.log(this.cur.name + ' ran out of time to buy ' + SQUARES[s.offer].name + '.');
        return this._pass();
      case 'auction': return this._closeAuction();
      case 'debt': return this._autoCover();
      case 'bankruptcy': return this._nextBill();
      case 'build':
      case 'auto':
        return this._endTurn();
    }
  }

  // ---------- bots (host-side) ----------
  _scheduleBot() {
    // A human updating a bank or a trade must not reset a bot's thinking
    // time. Retain the scheduled action only for this exact decision.
    const s = this.s;
    const key = [s.phase, s.turn, s.rollSeq, s.decision, s.deadline,
      s.debt?.id, s.auction?.id, s.challenge?.id].join('/');
    if (this.botTimer != null && this.botWindow === key) return;
    clearTimeout(this.botTimer);
    this.botTimer = null;
    this.botWindow = key;
    if (s.phase !== 'playing' || s.decision === 'auto') return;
    if (s.bankruptcy) return;
    if (s.auction || s.debt) {
      if (s.debt && !this.P(s.debt.pid).bot) return;
      const timer = this.botTimer = setTimeout(() => {
        if (this.botTimer !== timer) return;
        this.botTimer = null;
        if (s.debt) this._autoCover();
        else this._botBid();
      }, Math.max(0, s.readyAt - Date.now()) + 1150 + rnd(650));
      return;
    }
    if (s.turnPhase === 'challenge' && s.challenge && !s.challenge.result) {
      const v = this.P(s.challenge.victim);
      if (v.bot) {
        const c = s.challenge;
        const remaining = Math.max(0, c.startedAt + 9000 - Date.now());
        const timer = this.botTimer = setTimeout(() => {
          if (this.botTimer !== timer) return;
          this.botTimer = null;
          this.act(v.id, { type: 'mgResult', id: c.id, success: Math.random() < 0.45 - c.difficulty * 0.3 });
        }, remaining);
      }
      return;
    }
    const p = this.cur; if (!p || !p.bot || p.bankrupt) return;
    const timer = this.botTimer = setTimeout(() => {
      if (this.botTimer !== timer) return;
      this.botTimer = null;
      this._botStep(p);
    }, Math.max(0, s.readyAt - Date.now()) + 1100);
  }
  _botStep(p) {
    const s = this.s; if (this.cur !== p) return;
    if (s.turnPhase === 'roll') {
      if (p.jail && p.jailCards) return this.act(p.id, { type: 'jailCard' });
      if (p.jail && p.money > 6000) return this.act(p.id, { type: 'payJail' });
      return this.act(p.id, { type: 'roll' });
    }
    if (s.turnPhase === 'action') {
      if (s.offer != null) {
        const price = SQUARES[s.offer].price;
        return this.act(p.id, { type: p.money - price > 2500 ? 'buy' : 'skip' });
      }
      const up = this.owned(p.id).find(i => this.canUpgrade(p.id, i) && p.money - this.upgradeCost(i) > 4000);
      if (up !== undefined) return this.act(p.id, { type: 'upgrade', idx: up });
      return this.act(p.id, { type: 'end' });
    }
  }
}
