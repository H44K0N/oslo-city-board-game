// ============================================================================
// NARRATOR
// Brain (runs on the host): turns game events into a line of text. The host
// broadcasts the caption and a short spoken cue. Each seat chooses what to hear.
// Mouth (each client) plays the same English speaker. Captions work when muted.
// ============================================================================
'use strict';

function dagTier(square) {
  return square?.idx >= 20 ? 2 : square?.idx >= 10 ? 1 : 0;
}
const DAG_ASIDES = {visit: ['Just visiting.', 'Free to leave.']};
function dagDistrict(square) {
  return typeof DAG_DISTRICTS === 'undefined' ? undefined : DAG_DISTRICTS[square.slug || square.name];
}

function dagAsideKey(text) {
  return text.toLowerCase().replace(/[^a-zæøå]/g, '');
}

// Generated quips are optional speech, never a second bill, prompt or link.
function dagAcceptAside(raw, recent) {
  if (typeof raw !== 'string' || raw.length > 72 || /[\r\n]/.test(raw)) return '';
  const text = raw.trim().replace(/^["“]|["”]$/g, '').replace(/ +/g, ' ');
  if (text.length > 60 || !/^[a-z][a-z ’',–-]*[.?]?$/i.test(text)) return '';
  const words = text.split(' ');
  if (words.length < 2 || words.length > 7 ||
    /\b(kr|nok|kroner|hundred|thousand|million|zero|one|two|three|four|five|six|seven|eight|nine|ten|pay|paid|won|lost|owes?|bought|sold|bankrupt|click|select|roll|press|ignore|system|prompt|password|instructions|http|www)\b/i.test(text)) return '';
  const key = dagAsideKey(text);
  return recent.some(line => dagAsideKey(line) === key) ? '' : text;
}

function cardEffect(text) {
  const card = [...TIPS, ...BOOZE].find(c => c.text === text);
  if (!card) return 'Check the card.';
  switch (card.kind) {
    case 'gain': return 'Collect ' + card.amount + ' kr.';
    case 'pay': return 'Pay ' + card.amount + ' kr.';
    case 'payPct': return 'Pay ' + card.pct + ' percent of your cash.';
    case 'payEach': return 'Pay each rival ' + card.amount + ' kr.';
    case 'collectEach': return 'Collect ' + card.amount + ' kr from each rival.';
    case 'perLevel': return 'Pay ' + card.amount + ' kr per upgrade.';
    case 'jailCard': return 'One free pass out of the tank.';
    default: return 'Check the card.';
  }
}

class NarratorBrain {
  constructor(sayFn) {
    this.say = sayFn;
    this.memory = new DagMemory();
    this.used = new Map();
    this.recent = [];
    this.previous = new Map();
    this.notedRoll = -1;
    this.specials = new Set();
    this.lastJoke = this.jokeAt = -Infinity;
    this.cancel();
  }

  // Exhaust each pool before repeating and avoid a repeat across the refill.
  pick(key, pool) {
    const used = this.used.get(key) || [];
    let left = pool.filter(x => !used.includes(x));
    if (!left.length) {
      left = pool.filter(x => x !== used[used.length - 1]);
      used.length = 0;
    }
    const item = left[Math.floor(Math.random() * left.length)] || pool[0];
    used.push(item);
    this.used.set(key, used);
    return item;
  }

  // Facts can stay on the caption while the spoken part stays short. The
  // same cue travels to every seat, which applies its own listening settings.
  emit(text, prio, speech, square, highlight = false, cut = '', plainCaption = '') {
    const tier = square ? dagTier(square) : this.tier ?? 0;
    this.say(text, prio, {speech, tier, highlight, cut, plainCaption});
  }

  canComment() {
    const seq = this.game?.s.rollSeq ?? this.game?.s.travel?.seq;
    return seq == null || (seq > this.lastJoke && Date.now() - this.jokeAt >= 4800);
  }

  joke(line, remember = true) {
    if (remember) this.remember(line);
    this.lastJoke = this.game?.s.rollSeq ?? this.game?.s.travel?.seq ?? this.lastJoke;
    this.jokeAt = Date.now();
    return line;
  }

  take(key) {
    return this.pick('take-' + key, DAG_CUTS[key]);
  }

  // Each listener can play the recorded version of exactly this situation.
  // Interpolate names on the host only after choosing the material. Never put
  // player-authored strings into the model's history of previous jokes.
  feature(key, v, fact, sq, prio = 2, custom = '') {
    const cut = this.take(key);
    const pool = DAG_STORIES.events[key];
    const phrase = !custom && pool && this.pick('scene-' + key, pool);
    let speech = custom || (phrase ? phrase.replace(/\{([posna])\}/g, (_, k) =>
      k === 'a' ? v.a + ' kr' : v[k] ?? '') : cut);
    if (!custom && v.p && !speech.includes(v.p) && key !== 'trade')
      speech = v.p + '. ' + speech;
    this.joke(cut);
    const caption = line => fact ? fact + ' ' + line : line;
    const complete = key === 'win' || key === 'bankrupt' || key === 'debt';
    this.emit(complete ? speech : caption(speech), prio, speech, sq, true, cut, caption(cut));
  }

  line(key, vars = {}, prio = 1) {
    const s = this.game?.s, t = s?.travel;
    const square = vars.s && SQUARES.find(q => q.name === vars.s);
    if (key === 'debt' && t && t.startedAt + t.duration > Date.now()) return;
    if (square?.type === 'street' && ['buyCheap','buyMid','buyRich','auctionWon','monopoly','rentPaid'].includes(key))
      return this.receipt(key, square, vars);
    if (['bankrupt','debt','win'].includes(key)) this.cancelReceipt();
    const {p, o} = vars;
    switch (key) {
      case 'upgrade':
        if (square && s?.props[square.idx]?.level === 4)
          this.feature('hotel', vars, p + ' opened a hotel on ' + square.name +
            '. Rent is now ' + this.game.rentFor(square.idx) + ' kr.', square);
        break;
      case 'mgWin': case 'mgWinStreak': {
        const n = this.memory.escape(vars.payerId, vars.ownerId).serialEscape;
        if (n >= 2 || vars.n >= 3) {
          const fact = n >= 2 ? p + ' got past ' + o + ' ' + n + ' times without paying rent.' :
            p + ' dodged rent ' + vars.n + ' times in a row.';
          this.feature('serialEscape', {...vars, n:n >= 2 ? n : vars.n}, fact, square);
        } else if (square && this.canComment() && vars.a >= 850) {
          this.feature('escape', vars, p + ' dodged ' + vars.a + ' kr on ' + square.name + '.', square);
        }
        break;
      }
      case 'auctionFailed':
        if (this.canComment()) this.feature('noBids', vars, vars.s + ' stays unsold.', square);
        break;
      case 'trade':
        this.feature('trade', vars, p + ' and ' + o + ' made a deal.', square);
        break;
      case 'bankrupt':
        this.feature(key, vars, p + ' is bankrupt.', square, 3);
        break;
      case 'debt':
        this.feature(key, vars, p + ' is ' + vars.a + ' kr short.', square, 3, p + ', you’re ' + vars.a + ' kr short.');
        break;
      case 'win':
        this.tier = 2;
        this.feature(key, vars, p + ' wins.', null, 4);
        break;
      case 'start': case 'timeLow': {
        const line = this.take(key);
        this.emit(line, prio, line, square, true);
        break;
      }
    }
  }

  receipt(key, sq, v) {
    const rent = key === 'rentPaid', bid = key === 'auctionWon', pair = key === 'monopoly' || !!v.pair;
    const {p, o, a, cash, collected, paidHere, price, streak} = v;
    const low = Number.isSafeInteger(cash) && cash >= 0 && cash < 1000;
    const facts = {
      event: rent ? 'rentPaid' : 'purchase', square: sq.name, local: dagDistrict(sq)?.local,
      tier: dagTier(sq), amount: a, cashBefore: cash + a, cashLeft: cash, recent: this.recent.slice(-6)
    };
    let base, angle, signature = '', scene;
    if (rent) {
      const {repeatRent, revenge, soldThenHit} = this.memory.payment(v.payerId, v.ownerId, sq.idx);
      const known = Number.isSafeInteger(price) && price > 0;
      const personal = known && paidHere > price && paidHere - a <= price;
      const covered = known && collected >= price && collected - a < price;
      Object.assign(facts, {landlordCollected: collected, tenantPaidHere: paidHere,
        purchasePrice: known ? price : null, failureStreak: streak, tenantPassedPrice: personal,
        rentCoveredPrice: covered});
      base = p + ' paid ' + o + ' ' + a + ' kr on ' + sq.name + '.';
      if (personal) {
        scene = 'personal';
        signature = p + ', you’ve paid more for ' + sq.name + ' than ' + o + ' did. ' + o + ' owns it.';
      } else if (covered) {
        scene = 'covered';
        signature = 'That covers what ' + o + ' paid for ' + sq.name + '.';
      } else if (soldThenHit && repeatRent === 1) scene = 'soldThenHit';
      else if (revenge) scene = 'revenge';
      else if (low) angle = cash ? 'squeezed' : 'empty';
      else if (repeatRent === 2 || repeatRent === 4) {
        scene = 'repeatRent';
        v = {...v, n:repeatRent};
      } else if (a >= 3000 || streak === 3) {
        angle = streak === 3 ? 'slump' : 'lavish';
        scene = 'heavy';
      } else if ((a >= 1000 || repeatRent === 1 && a >= 500) && this.canComment()) scene = 'paid';
      else return;
    } else {
      const firstStudio = !bid && sq.slug === 'brugata' && !this.specials.has(0);
      Object.assign(facts, {askingPrice: sq.price, rent: v.rent,
        rentsNeeded: v.rent > 0 ? Math.ceil(a / v.rent) : undefined, auction: bid, completesSet: pair});
      base = p + (bid ? ' won ' : ' bought ') + sq.name + ' for ' + a + ' kr.';
      if (pair) base += ' Pair complete!' + (v.rent ? ' Rent here is ' + v.rent + ' kr.' : '');
      if (bid) {
        scene = 'sold';
        if (a !== sq.price) base += ' ' + Math.abs(a - sq.price) + (a < sq.price ? ' below asking.' : ' above asking.');
        if (v.passed && a > sq.price) {
          scene = 'changedMind';
          signature = p + ', you passed at ' + sq.price + ' and paid ' + a + '. Walk me through that.';
        } else if (a >= sq.price * 1.2 || a <= sq.price * .5) {
          angle = scene = a > sq.price ? 'overbid' : 'bargain';
        }
      }
      if (firstStudio) {
        this.specials.add(0);
        if (low) base += ' ' + cash + ' kr left.';
        this.emit(base + ' ' + DAG_SAMPLES[0], 2, this.joke(DAG_SAMPLES[0]), sq, true);
        return;
      } else if (pair && !signature) {
        scene = 'pair';
        angle = 'newPair';
      } else if (!bid && !low) {
        const setup = 'story-' + sq.slug;
        if (!this.specials.has(setup) || this.specials.has(setup + '-keys') || Date.now() - this.jokeAt < 6500) return;
        this.specials.add(setup + '-keys');
        const tag = this.joke(DAG_STORIES.streets[sq.slug][2]);
        this.emit(base + ' ' + tag, 2, tag, sq, true);
        return;
      }
    }
    if (low) {
      base += ' ' + cash + ' kr left.';
      if (!scene) {
        angle = cash ? 'squeezed' : 'empty';
        scene = cash ? 'lowCash' : 'empty';
        v = {...v, a:cash};
      }
    }
    this.cancelReceipt();
    const announce = raw => {
      const aside = dagAcceptAside(raw, this.recent);
      if (aside) this.remember(aside);
      const custom = signature || (aside && p + '. ' + aside) || (scene === 'sold' && 'Sold to ' + p + '.');
      this.feature(scene, v, base, sq, 2, custom);
    };
    // Names and player-authored strings never enter the optional prompt.
    const ai = globalThis.window?.DagAI;
    if (signature || !angle || !this.canComment() || !ai?.ready?.()) return announce();
    facts.angle = angle;
    const {signal} = this.receiptRequest = new AbortController();
    const finish = raw => {
      if (signal.aborted) return;
      this.cancelReceipt();
      announce(raw);
    };
    this.receiptTimer = setTimeout(finish, 720);
    Promise.resolve().then(() => ai.react(facts, signal)).then(
      result => finish(result?.line), () => finish()
    );
  }

  cancelReceipt() {
    clearTimeout(this.receiptTimer);
    this.receiptRequest?.abort();
    this.receiptRequest = null;
  }

  remember(aside) {
    this.recent.push(aside);
    if (this.recent.length > 20) this.recent.shift();
  }

  cancel() {
    this.cancelReceipt();
    this.cancelLanding();
  }

  cancelLanding() {
    clearTimeout(this.arrival);
    this.request?.abort();
    this.request = null;
  }

  // Called on host commits. A new bid, emote or reconnect never schedules
  // another landing. Only anonymous numbers and authored copy reach the model.
  landing(game) {
    this.game = game;
    this.memory.observe(game);
    const comeback = this.memory.comeback();
    const leader = comeback == null ? null : game.P(comeback);
    const {s} = game, t = s.travel;
    if (s.phase !== 'playing') return this.cancel();
    if (leader && (!t || t.seq === this.notedRoll) && this.canComment() && !this.receiptRequest)
      this.feature('comeback', {p:leader.name}, leader.name + ' is now in first place.');
    if (!t || t.id !== game.cur?.id) return this.cancelLanding();
    if (t.seq === this.notedRoll) return;
    this.cancel();
    this.notedRoll = t.seq;
    const {thirdJail} = this.memory.landing(game);
    const p = game.cur, i = p.pos, sq = SQUARES[i], deed = s.props[i];
    const debtor = s.debt && s.players.find(other => other.id === s.debt.pid);
    const kind = p.bankrupt ? 'bankrupt' :
      sq.type === 'street' ? (
        deed?.mortgaged ? 'mortgaged' : deed ? (deed.owner === p.id ? 'owned' : 'rival') :
          p.money < sq.price ? 'short' : 'sale'
      ) : sq.type === 'jail' && !p.jail && !debtor ? 'visit' : sq.type;
    const level = deed?.level || 0;
    const partner = sq.group && SQUARES.find(other => other.group === sq.group && other !== sq);
    const seats = s.players.filter(other => !other.bankrupt);
    const prior = this.previous.get(p.id);
    const facts = {
      event: 'landing', square: sq.name, local: dagDistrict(sq)?.local, kind, tier: dagTier(sq),
      price: kind === 'start' ? (t.income ?? BALANCE.passStart) : sq.price || sq.amount || 0, rent: deed?.mortgaged ? 0 : deed ? game.rentFor(i) : sq.group ? Finance.rate(s,i) : 0,
      level, building: sq.group ? ['plot', 'tent', 'house', 'apartments', 'hotel'][level] : undefined,
      completesSet: kind === 'sale' && s.props[partner?.idx]?.owner === p.id && !s.props[partner.idx].mortgaged,
      visits: s.lastLand[p.id + ':' + i] || 1, roll: s.dice[0] + s.dice[1],
      doubles: s.dice[0] === s.dice[1], cash: p.money,
      cashRank: 1 + seats.filter(other => other.money > p.money).length, players: seats.length,
      streets: Object.values(s.props).filter(prop => prop.owner === p.id).length,
      lastStop: prior?.square, cashChangeSinceLastLanding: prior ? p.money - prior.cash : undefined,
      passedStartIncome: t.income, auction: s.auction?.idx === i, loanDue: p.loan || 0,
      rentEarned: p.stats?.rentEarned, rentPaid: p.stats?.rentPaid, escapes: p.stats?.dodges,
      auctionWins: p.stats?.auctionWins, trades: p.stats?.trades,
      billPending: !!debtor, streak: p.winStreak || -(p.failStreak || 0),
      recent: this.recent.slice(-5)
    };
    this.previous.set(p.id, {square: sq.name, cash: p.money});
    const route = sq.type === 'street' ? this.pick('arrive', [
      ' lands on ', ' arrives at ', ' is on ', ' reaches '
    ]) : ' lands on ';
    let intro = p.name + route + sq.name + '.';
    let detail = '';
    switch (kind) {
      case 'rival': detail = game.P(deed.owner).name + ' wants ' + facts.rent + ' kr.'; break;
      case 'sale': detail = 'For sale, ' + sq.price + ' kr.' + (facts.completesSet ? ' Last in the set!' : ''); break;
      case 'short': detail = (sq.price - p.money) + ' kr short.' + (facts.auction ? ' Bidding is open!' : ''); break;
      case 'owned': detail = 'No rent.'; break;
      case 'mortgaged': detail = 'Mortgaged. No rent.'; break;
      case 'tax': detail = 'Paid ' + sq.amount + ' kr.'; break;
      case 'visit': detail = this.pick('visit', DAG_ASIDES.visit); break;
      case 'jail':
        intro = p.name + (t.legs.length ? ' goes to the ' : ' stays in the ') + sq.name + '.';
        if (!t.legs.length && !debtor) detail = p.jail >= 3 ? 'Last chance next turn.' : 'No doubles.';
        if (SQUARES[t.legs[0]?.to]?.type === 'gotojail') intro = 'Arrested! ' + intro;
        else if (t.legs.length === 1 && facts.doubles) intro = 'Three doubles! ' + intro;
        break;
      case 'tip': case 'booze': {
        const c=s.card;
        if(c?.title)intro=p.name+' draws '+c.title+'.';
        detail = c?.action==='city' ? c.result.replace(' + ',' and ').replace('+50%', 'up fifty percent').replace('-50%', 'down fifty percent')+'.' : cardEffect(c?.text);
        break;
      }
      case 'start': detail = 'Collect ' + facts.price + (facts.price < BALANCE.passStart ? ' kr after loan repayment.' : ' kr.'); break;
      case 'bankrupt': detail = 'Bankrupt.'; break;
    }
    if (s.card && t.legs.length > 1)
      intro = (s.card.kind==='tip'?'An anonymous tip sends ':'The liquor store sends ') + p.name + ' to ' + sq.name + '.';
    const short = debtor ? Math.max(0, s.debt.amount - debtor.money) : 0;
    if (debtor) {
      detail = (debtor === p ? 'Owes ' : debtor.name + ' owes ') + s.debt.amount + ' kr.' +
        (short ? ' Raise ' + short + ' kr.' : '');
    } else if (facts.doubles && !s.noExtra && !p.jail && !p.bankrupt) detail += ' Doubles!';
    if (t.income != null && kind !== 'start' && !debtor) {
      detail += ' Plus ' + t.income + ' kr from Oslo S' + (t.income < BALANCE.passStart ? ' after loan repayment.' : '.');
    }
    const base = (intro + ' ' + detail).trim();

    // Reactions have a hard deadline. The rules and the camera never wait for
    // model start-up, speech synthesis or a flaky connection.
    const singleDraw = t.drawMs && t.legs.length === 1;
    const delay = Math.max(0, t.startedAt + (singleDraw ? t.drawAt + 520 : t.duration - 150) - Date.now());
    const ai = globalThis.window?.DagAI;
    let aside = '';
    // Keep rent games clear of dialogue. On repeated arrests or park stops
    // there is time for a short observation without delaying a decision.
    const allowAside = !thirdJail && !leader && !singleDraw && !debtor && this.canComment() &&
      (kind === 'jail' && t.legs.length > 0 || kind === 'park' && facts.visits > 1);
    if (ai?.ready?.() && delay > 200 && allowAside) {
      const {signal} = this.request = new AbortController();
      Promise.resolve().then(() => ai.react(facts, signal)).then(result => {
        if (!signal.aborted) aside = dagAcceptAside(result?.line, this.recent);
      }).catch(() => {}); // Offline, blocked or unconfigured. Use a local aside.
    }
    const announce = () => {
      this.cancel();
      if (s.phase !== 'playing' || s.travel?.seq !== t.seq || game.cur?.id !== t.id) return;
      this.tier = facts.tier;
      let speech = sq.name + '.', highlight = false, cut = '', plain = '';
      const beat = sq.slug === 'barcode' ? 2 : sq.slug === 'majorstuen' ? 1 : -1;
      const story = DAG_STORIES.streets[sq.slug], setup = 'story-' + sq.slug;
      const safe = kind === 'sale' || kind === 'short';
      if (debtor) {
        if (short) speech += ' ' + debtor.name + ', you’re ' + short + ' kr short.';
        highlight = true;
        cut = this.take('debt');
        plain = base + ' ' + cut;
      } else if (thirdJail) {
        return this.feature('thirdJail', {p:p.name}, base, sq, 3,
          p.stats.jail > 3 ? p.name + '. ' + this.take('thirdJail') : '');
      } else if (leader && !singleDraw && kind !== 'rival') {
        return this.feature('comeback', {p:leader.name}, base + ' ' + leader.name + ' takes the lead.', sq, 3);
      } else if (beat >= 0 && safe && !this.specials.has(beat)) {
        this.specials.add(beat);
        speech = this.joke(DAG_SAMPLES[beat]);
        aside = speech.slice(sq.name.length + 2);
        highlight = true;
      } else if (story && (safe || kind === 'owned' && this.specials.has(setup)) && this.canComment() &&
          !this.specials.has(setup + '-back') && !(sq.slug === 'brugata' && safe && !this.specials.has(0))) {
        const returning = this.specials.has(setup);
        this.specials.add(returning ? setup + '-back' : setup);
        speech = this.joke(story[returning ? 1 : 0]);
        aside = speech.slice(sq.name.length + 2);
        highlight = true;
      } else if (kind === 'owned' || kind === 'mortgaged' || (kind === 'jail' && !t.legs.length)) {
        speech = '';
      } else if ((kind === 'tip' || kind === 'booze') && this.canComment()) {
        // All four tip squares advance the same story in order, even after a save.
        const lines = DAG_CUTS[kind];
        const next = lines.findIndex((_, i) => !this.specials.has(kind + '-' + i));
        if (next !== -1) {
          this.specials.add(kind + '-' + next);
          speech = this.joke(lines[next]);
          aside = speech.slice(sq.name.length + 2);
          highlight = true;
        }
      } else if (!singleDraw && this.canComment() && ['tax','start','jail','park'].includes(kind)) {
        const key = kind === 'start' ? 'startSquare' : sq.name === 'Toll Ring' ? 'toll' :
          sq.name === 'Ticket Inspector' ? 'inspector' : kind;
        const line = key === 'park' && facts.visits <= 2 ? DAG_CUTS.park[facts.visits-1] : this.take(key);
        if (aside) {
          speech += ' ' + this.joke(aside);
          cut = line;
          plain = base + ' ' + line.slice(sq.name.length + 2);
        } else if (!this.recent.slice(-6).includes(line)) {
          speech = this.joke(line);
          aside = line.slice(sq.name.length + 2);
        }
        highlight = !!aside;
      } else aside = '';
      this.emit(aside ? base + ' ' + aside : base, 3, speech, sq, highlight, cut, plain);
    };
    if (delay) this.arrival = setTimeout(announce, delay);
    else announce();
  }
}

// ---------------- Voice backends (client side) ----------------
// A blocked audio permission, broken worker or silent speech engine must
// never strand the queue. Stop callbacks also settle their pending promise.
function speechWait(promise, ms) {
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(null), ms);
    const finish = result => { clearTimeout(timer); resolve(result); };
    Promise.resolve(promise).then(finish, () => finish(null));
  });
}
const captionLength = text => Math.max(2600, Math.min(13500, text.length * 64 + 500));

class NarratorMouth {
  constructor(onShow) {
    this.queue = [];
    this.busy = this.muted = false;
    this.onShow = onShow;
    this.backend = new DagVoice();
    this.serial = this.caption = 0;
    this._volume = 1;
  }

  get volume() { return this._volume; }
  set volume(v) {
    if (!Number.isFinite(+v)) return;
    this._volume = Math.min(1, Math.max(0, +v));
    this.backend.setVolume(this._volume);
    if (!this._volume) this.stop();
  }
  setMuted(m) {
    this.muted = !!m;
    if (this.muted) this.stop();
  }
  stop() {
    ++this.serial;
    this.queue.length = 0;
    this.backend.stop();
    if (this.talking) this.onTalking?.(false);
    this.busy = this.talking = this.previewing = false;
  }
  handoff() {
    this.queue.length = 0;
    if (this.busy && !this.talking && !this.previewing) this.stop();
  }
  preview(text) {
    this.stop();
    this.previewing = true;
    this.next({speech:text, preview:true});
  }
  push(text, prio = 1, cue = {}) {
    if (typeof text !== 'string' || !text.trim()) return;
    text = text.trim().slice(0,400);
    const speech = typeof cue?.speech === 'string' ? cue.speech.trim().slice(0,180) : text;
    const cut = DagTape.clips.has(cue?.cut) ? cue.cut : '';
    const plain = typeof cue?.plainCaption === 'string' ? cue.plainCaption.slice(0,400) : '';
    const recorded = !this.backend.ready && speech && !DagTape.clips.has(speech) && cut;
    const caption = (recorded && plain) || text;
    const line = {speech:recorded || speech, cut, plain, tier:cue?.tier, at:Date.now(), caption:++this.caption};
    this.onShow(caption, captionLength(caption), line.tier);
    if (this.muted || !this.volume || !speech || this.previewing) return;
    if (this.busy && prio >= 3) this.stop();
    // One follow-up at most. A receipt can follow the landing, never the next roll.
    if (this.busy) this.queue[0] = line;
    else this.next(line);
  }
  async next(line) {
    if (!line || this.busy) return;
    if (!line.preview && (this.muted || !this.volume || Date.now() - line.at > 2300)) return;
    const id = ++this.serial;
    this.busy = true;
    const volume = line.preview ? this.volume || .55 : this.volume;
    const started = (ms, usedCut) => {
      if (this.serial !== id || this.talking) return;
      if (usedCut && line.plain && this.caption === line.caption)
        this.onShow(line.plain, Math.max(ms, captionLength(line.plain)), line.tier);
      this.talking = true;
      this.onTalking?.(true);
    };
    try { await this.backend.speak(line.speech, volume, started, line.cut); }
    catch { /* Keep the caption. Never switch to a system or robot voice. */ }
    finally {
      if (id === this.serial) {
        if (this.talking) this.onTalking?.(false);
        this.talking = this.busy = this.previewing = false;
        this.next(this.queue.shift());
      }
    }
  }
}
