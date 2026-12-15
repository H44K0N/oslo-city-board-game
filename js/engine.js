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

class Game {
  constructor({ onChange, onSay }) {
    this.onChange = onChange;   // () => void, host broadcasts state
    this.brain = new NarratorBrain((text, prio) => onSay(text, prio));
    this.s = {
      phase: 'lobby', seq: 0, players: [], props: {}, turn: 0, turnPhase: 'roll',
      dice: [1, 1], rollSeq: 0, doubles: 0, challenge: null, card: null, log: [], travel: null,
      settings: { minutes: 45, startMoney: BALANCE.startMoney }, endsAt: null, winner: null,
      lastLand: {}, landing: null, decision: null, readyAt: 0, deadline: 0,
    };
    this.tipDeck = shuffle(TIPS.map((_, i) => i));
    this.botTimer = null; this.clockTimer = null; this.timeLowSaid = false;
  }

  // A host save includes the shuffled deck. Only s is sent to other players.
  snapshot() {
    return { s: JSON.parse(JSON.stringify(this.s)), tipDeck: this.tipDeck.slice(), at: Date.now() };
  }

  dispose() {
    clearTimeout(this.botTimer);
    clearTimeout(this.clockTimer);
    this.botTimer = this.clockTimer = null;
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
    if (Array.isArray(saved.tipDeck)) this.tipDeck = saved.tipDeck.slice();
    for (const p of s.players) {
      p.connected = p.bot || p.id === this.hostId;
      p.look = p.bot ? null : cleanPlayerLook(p.look);
    }
    const paused = Number.isFinite(saved.at) ? Math.max(0, Date.now() - saved.at) : 0;
    if (s.endsAt) s.endsAt += paused;
    if (s.deadline) {
      s.deadline += paused;
      s.readyAt += paused;
      // A snapshot can land in the middle of the walk. Resume at the square.
      s.deadline -= Math.max(0, s.readyAt - Date.now());
      s.readyAt = Math.min(s.readyAt, Date.now());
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
    this._syncClock();
    s.seq++;
    this.brain.landing(this);
    this.onChange();
    this._scheduleBot();
  }
  owned(pid) { return Object.entries(this.s.props).filter(([, v]) => v.owner === pid).map(([k]) => +k); }
  ownsGroup(pid, g) { return SQUARES.filter(q => q.group === g).every(q => this.s.props[q.idx] && this.s.props[q.idx].owner === pid); }
  upgradeCost(idx) { return Math.round(SQUARES[idx].price * BALANCE.upgradeCostFactor / 10) * 10; }
  rentFor(idx) {
    const pr = this.s.props[idx]; const sq = SQUARES[idx];
    let r = sq.baseRent * BALANCE.rentMult[pr.level];
    if (pr.level === 0 && this.ownsGroup(pr.owner, sq.group)) r *= 2;
    return r;
  }
  netWorth(p) {
    return p.money + this.owned(p.id).reduce((a, i) => a + SQUARES[i].price + this.s.props[i].level * this.upgradeCost(i), 0);
  }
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
    this.s.players.forEach(p => { p.money = this.s.settings.startMoney; });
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
        typeof pid !== 'string' || !this.P(pid) || Date.now() < s.readyAt) return;
    // A delayed timeout (e.g. the host's tab was suspended) cannot allow a late action.
    if (Date.now() >= s.deadline) return this._timeUp();
    if (a.type === 'mgResult') {
      if (typeof a.id !== 'string' || typeof a.success !== 'boolean') return;
      return this._mgResult(pid, { id: a.id, success: a.success });
    }
    if (a.type === 'forceEnd') return this._forceEnd(pid);
    const p = this.cur;
    if (!p || p.id !== pid || p.bankrupt) return;
    switch (a.type) {
      case 'roll': if (s.turnPhase === 'roll') this._roll(p); break;
      case 'buy': if (s.turnPhase === 'action' && s.offer === p.pos) this._buy(p); break;
      case 'skip': if (s.turnPhase === 'action' && s.offer != null) { this.brain.line('skipBuy', { p: p.name, s: SQUARES[s.offer].name }); s.offer = null; this.commit(); } break;
      case 'upgrade': if ((s.decision === 'build' || s.decision === 'roll') && Number.isInteger(a.idx) &&
        SQUARES[a.idx]?.type === 'street' && this.canUpgrade(p.id, a.idx)) this._upgrade(p, a.idx); break;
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
    const ms = kind === 'jump' ? 800 : 300 * steps;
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
      duration: 850 + 250, // Dice first, then each leg, then the arrival shot.
    };
    const sum = d[0] + d[1];
    if (p.jail) {
      if (dbl) { p.jail = 0; this.log(p.name + ' rolled doubles and walked out of the drunk tank.'); this.brain.line('jailOut', { p: p.name }); s.doubles = 0; s.noExtra = true; }
      else if (p.jail >= 3) { this._charge(p, BALANCE.jailFine, null); p.jail = 0; this.log(p.name + ' served the time and paid ' + kr(BALANCE.jailFine) + '.'); s.noExtra = true; if (p.bankrupt) return this._after(); }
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
    if (steps > 0 && to < from) { p.money += BALANCE.passStart; this.log(p.name + ' passed Oslo S: +' + kr(BALANCE.passStart)); if (Math.random() < 0.4) this.brain.line('passStart', { p: p.name }, 0); }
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
        if (!pr && p.money >= sq.price) s.offer = p.pos;
        if (pr && pr.owner !== p.id) return this._startChallenge(p, this.P(pr.owner), p.pos);
        break;
      }
      case 'tax': this._charge(p, sq.amount, null); this.log(p.name + ' paid ' + kr(sq.amount) + ' at ' + sq.name + '.'); break;
      case 'gotojail': this._toJail(p); break;
      case 'tip': this._drawTip(p); return;
      case 'booze': this._applyCard(p, BOOZE[rnd(BOOZE.length)], 'booze'); return;
    }
    this._after();
  }

  _toJail(p) {
    this._step(p, JAIL_IDX, 'jump'); p.jail = 1; this.s.doubles = 0; this.s.noExtra = true;
    this.log(p.name + ' was thrown in the drunk tank.');
  }

  _drawTip(p) {
    if (!this.tipDeck.length) this.tipDeck = shuffle(TIPS.map((_, i) => i));
    this._applyCard(p, TIPS[this.tipDeck.pop()], 'tip');
  }

  _applyCard(p, c, kind) {
    const s = this.s;
    s.card = { kind, text: c.text, seq: s.rollSeq };
    this.log((kind === 'tip' ? 'Tip: ' : 'Liquor store: ') + c.text);
    const others = this.alive().filter(o => o.id !== p.id);
    switch (c.kind) {
      case 'gain': p.money += c.amount; break;
      case 'pay': this._charge(p, c.amount, null); break;
      case 'payPct': this._charge(p, Math.round(p.money * c.pct / 100 / 10) * 10, null); break;
      case 'payEach': others.forEach(o => { if (!p.bankrupt) this._charge(p, c.amount, o); }); break;
      case 'collectEach': others.forEach(o => this._charge(o, c.amount, p)); break;
      case 'perLevel': this._charge(p, c.amount * this.owned(p.id).reduce((a, i) => a + s.props[i].level, 0), null); break;
      case 'jail': this._toJail(p); break;
      case 'jailCard': p.jailCards++; break;
      case 'moveTo': return this._moveTo(p, c.to);
      case 'back': this._step(p, (p.pos - c.steps + SQUARES.length) % SQUARES.length, 'back'); return this._land(p);
    }
    this._after();
  }

  _buy(p) {
    const s = this.s; const sq = SQUARES[p.pos];
    if (s.props[p.pos] || p.money < sq.price) return;
    p.money -= sq.price;
    s.props[p.pos] = { owner: p.id, level: 0 };
    s.offer = null;
    this.log(p.name + ' bought ' + sq.name + ' for ' + kr(sq.price) + '.');
    const key = sq.tier <= 2 ? 'buyCheap' : sq.tier <= 5 ? 'buyMid' : 'buyRich';
    if (this.ownsGroup(p.id, sq.group)) this.brain.line('monopoly', { p: p.name, g: GROUPS[sq.group - 1].name }, 2);
    else this.brain.line(key, { p: p.name, s: sq.name, a: sq.price });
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
    const difficulty = Math.min(1, 0.15 + (sq.tier - 1) * 0.06 + level * 0.08);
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
      p.winStreak++; p.failStreak = 0;
      this.log(p.name + ' beat the challenge on ' + sq.name + ' and paid nothing!');
      if (p.winStreak >= 2) this.brain.line('mgWinStreak', { p: p.name, n: p.winStreak }, 2);
      else this.brain.line('mgWin', { p: p.name, o: o.name }, 2);
    } else {
      p.failStreak++; p.winStreak = 0;
      const paid = this._charge(p, c.rent, o);
      c.paid = paid;
      this.log(p.name + ' failed' + (a.timeout ? ' (timed out)' : '') + ' and paid ' + kr(paid) + ' to ' + o.name + '.');
      if (p.failStreak >= 3) this.brain.line('mgFailStreak', { p: p.name, n: p.failStreak }, 2);
      else if (paid >= 3000) this.brain.line('payBig', { p: p.name, o: o.name, a: paid }, 2);
      else this.brain.line('mgFail', { p: p.name, o: o.name, a: paid }, 2);
    }
    s.turnPhase = 'action';
    this._checkLeader();
    this._after();
  }

  // ---------- money ----------
  // Charges p. If p can't pay, auto-sells upgrades then streets; else bankrupt. Returns amount actually paid.
  _charge(p, amount, to) {
    if (amount <= 0) return 0;
    p.money -= amount;
    if (p.money < 0) this._liquidate(p);
    let paid = amount;
    if (p.money < 0) { paid = amount + p.money; this._bankrupt(p); }
    if (to) to.money += paid;
    if (!p.bankrupt && p.money < 1500 && p.money + paid >= 1500) this.brain.line('broke', { p: p.name, a: p.money }, 1);
    return paid;
  }
  _liquidate(p) {
    const mine = () => this.owned(p.id);
    let sold = false;
    while (p.money < 0) {
      const up = mine().filter(i => this.s.props[i].level > 0).sort((a, b) => this.s.props[b].level - this.s.props[a].level)[0];
      if (up === undefined) break;
      this.s.props[up].level--; p.money += Math.round(this.upgradeCost(up) * BALANCE.sellBackFactor); sold = true;
    }
    while (p.money < 0) {
      const st = mine().sort((a, b) => SQUARES[a].price - SQUARES[b].price)[0];
      if (st === undefined) break;
      delete this.s.props[st]; p.money += Math.round(SQUARES[st].price * BALANCE.sellBackFactor); sold = true;
      this.log(p.name + ' sold ' + SQUARES[st].name + ' to the bank.');
    }
    if (sold && p.money >= 0) this.brain.line('sellOff', { p: p.name });
  }
  _bankrupt(p) {
    p.bankrupt = true; p.money = 0; p.jail = 0;
    this.owned(p.id).forEach(i => delete this.s.props[i]);
    this.log(p.name + ' went BANKRUPT.');
    this.brain.line('bankrupt', { p: p.name }, 3);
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
    if (s.decision === 'auto') return;
    if (s.turnPhase === 'challenge' && s.challenge) return this._mgResult(s.challenge.victim, { type: 'mgResult', id: s.challenge.id, success: false, timeout: true });
    s.noExtra = true; s.turnPhase = 'action'; this._endTurn();
  }
  _gameOver() {
    const s = this.s;
    this.dispose();
    s.phase = 'over'; s.challenge = null; s.offer = null; s.card = null;
    const ranked = s.players.slice().sort((a, b) => (a.bankrupt - b.bankrupt) || (this.netWorth(b) - this.netWorth(a)));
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
      if (s.offer != null && p.money < SQUARES[s.offer].price) s.offer = null;
      const canBuild = !p.bankrupt && this.alive().length > 1 && this.owned(p.id).some(i => this.canUpgrade(p.id, i));
      next = s.offer != null ? 'buy' : canBuild ? 'build' : 'auto';
    }
    if (s.decision !== next || !s.deadline) {
      const previous = s.decision;
      const travel = this._travelLeft();
      const result = !!s.challenge?.result && previous === 'challenge';
      const resolved = previous === 'buy' || previous === 'build';
      const hold = result ? 2500 : resolved ? 1600 : s.card ? 4200 : 2600;
      const durations = { roll: 25000, buy: 20000, build: 15000, challenge: BALANCE.challengeTimeoutMs, auto: hold };
      s.decision = next;
      s.readyAt = Date.now() + travel + (result && next === 'build' ? 2200 : 0);
      s.deadline = s.readyAt + durations[next];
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
        return this._endTurn();
      case 'build':
      case 'auto':
        return this._endTurn();
    }
  }

  // ---------- bots (host-side) ----------
  _scheduleBot() {
    clearTimeout(this.botTimer);
    this.botTimer = null;
    const s = this.s; if (s.phase !== 'playing' || s.decision === 'auto') return;
    if (s.turnPhase === 'challenge' && s.challenge && !s.challenge.result) {
      const v = this.P(s.challenge.victim);
      if (v.bot) {
        const c = s.challenge;
        const remaining = Math.max(0, c.startedAt + 9000 - Date.now());
        const timer = this.botTimer = setTimeout(() => {
          if (this.botTimer === timer) this.act(v.id, { type: 'mgResult', id: c.id, success: Math.random() < 0.45 - c.difficulty * 0.3 });
        }, remaining);
      }
      return;
    }
    const p = this.cur; if (!p || !p.bot || p.bankrupt) return;
    const timer = this.botTimer = setTimeout(() => {
      if (this.botTimer === timer) this._botStep(p);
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
