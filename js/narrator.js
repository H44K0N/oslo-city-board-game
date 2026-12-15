// ============================================================================
// NARRATOR
// Brain (runs on the host): turns game events into a line of text. The host
// broadcasts the caption and a short spoken cue. Each seat chooses what to hear.
// Mouth (runs on every client): speaks the line through a swappable voice backend.
// Both active backends are local. Captions remain available with audio muted.
// ============================================================================
'use strict';

// The Sound panel auditions the same lines that play in a match.
const DAG_SAMPLES = [
  "Congratulations on the studio in Brugata. You'll be sharing the bathroom with me.",
  "Majorstuen. I've got my own bathroom now.",
  "Barcode. Sorry. Have we met?"
];
function dagTier(square) {
  return square?.idx >= 20 ? 2 : square?.idx >= 10 ? 1 : 0;
}
const LINES = {
  start: ["I'm Due-Dag. I'll be taking a small percentage."],
  debt: ['{p}, you’re {a} kr short.'],
  bankrupt: ['{p} is bankrupt. I’ll need those keys.', '{p} is bankrupt. I’ve already listed the flat.'],
  timeLow: ['Five minutes left.'],
  win: ['{p} owns Oslo. We’ve always been close.', '{p} wins. My oldest friend.']
};

const DAG_ASIDES = {
  visit: ['Just visiting.', 'Free to leave.'],
  jail: ['I see you kept the room.', 'Your usual suite.', 'I’ve left a towel.'],
  empty: ['You still own the receipt.', 'I’ll cover the bus.', 'Lunch is cancelled.'],
  squeezed: ['I’d walk home.', 'I’ll cancel the car.', 'You can smell lunch for free.'],
  lavish: ['I’ll have the receipt framed.', 'That was the nightly rate.', 'Breakfast wasn’t included.'],
  newPair: ['Same plumbing. Twice the rent.', 'I’ll have the locks changed.', 'One key opens both. Unfortunately.'],
  streak: ['I’ve stopped printing the invoices.', 'I’ll tell the landlord you’re dead.', 'Do send a postcard.'],
  slump: ['The card reader knows your PIN.', 'I’ll set up a direct debit.', 'I’ve kept your receipt open.'],
  overbid: ['Very generous of you.', 'I should’ve asked for more.', 'Nobody tell the valuer.'],
  bargain: ['I was hoping nobody noticed.', 'I’ll check for walls.', 'The seller’s asked to sit down.'],
  hotel: ['I’ve taken the penthouse.', 'The towels are counted.', 'I’ll be charging for the view.']
};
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
  emit(text, prio, speech, square, highlight = false) {
    const tier = square ? dagTier(square) : this.tier ?? 0;
    this.say(text, prio, { speech, tier, highlight });
  }

  canComment() {
    const seq = this.game?.s.rollSeq ?? this.game?.s.travel?.seq;
    return seq == null || (seq - this.lastJoke >= 3 && Date.now() - this.jokeAt >= 12000);
  }

  joke(line, remember = true) {
    if (remember) this.remember(line);
    this.lastJoke = this.game?.s.rollSeq ?? this.game?.s.travel?.seq ?? this.lastJoke;
    this.jokeAt = Date.now();
    return line;
  }

  fresh(key) {
    const pool = DAG_ASIDES[key].filter(text => !this.recent.includes(text));
    return pool.length ? this.pick(key, pool) : '';
  }

  line(key, vars = {}, prio = 1) {
    const s = this.game?.s, t = s?.travel;
    const square = vars.s && SQUARES.find(q => q.name === vars.s);
    if (key === 'debt' && t && t.startedAt + t.duration > Date.now()) return;
    if (square?.type === 'street' && ['buyCheap','buyMid','buyRich','auctionWon','monopoly','rentPaid'].includes(key)) {
      return this.receipt(key, square, vars);
    }
    if (key === 'upgrade' && square && s?.props[square.idx]?.level === 4 && this.canComment()) {
      const quip = this.fresh('hotel');
      if (!quip) return;
      const fact = vars.p + ' opened a hotel on ' + square.name + '. Rent is now ' + this.game.rentFor(square.idx) + ' kr.';
      this.emit(fact + ' ' + quip, 2, this.joke(quip), square, true);
      return;
    }
    if (key === 'mgWinStreak' && vars.n >= 3 && this.canComment()) {
      const quip = this.fresh('streak');
      if (quip) this.emit(vars.p + ' dodged rent ' + vars.n + ' times in a row. ' + quip,
        2, vars.p + '. ' + this.joke(quip), square, true);
      return;
    }
    // Venue names, money effects and the ledger already cover the rest,
    // including routine escapes, each individual bid and unsuccessful auctions.
    if (!LINES[key]) return;
    if (['bankrupt', 'debt', 'win'].includes(key)) this.cancelReceipt();
    const text = this.pick(key, LINES[key]).replace(/\{(\w)\}/g, (_, k) => vars[k] ?? '');
    if (key === 'win') this.tier = 2;
    this.emit(text, key === 'win' ? 4 : ['bankrupt','debt'].includes(key) ? 3 : prio, text, square, true);
  }

  // Speak about what changed, once. Normal purchases and small payments
  // already have a cash animation, a sound and a permanent ledger entry.
  receipt(key, sq, v) {
    const rent = key === 'rentPaid', bid = key === 'auctionWon', pair = key === 'monopoly' || !!v.pair;
    const {p, o, a, cash, collected, paidHere, price, streak} = v;
    const low = Number.isSafeInteger(cash) && cash >= 0 && cash < 1000;
    const facts = {
      event: rent ? 'rentPaid' : 'purchase', square: sq.name, local: dagDistrict(sq)?.local,
      tier: dagTier(sq), amount: a, cashBefore: cash + a, cashLeft: cash, recent: this.recent.slice(-6)
    };
    let base, speech = '', angle, prefix = '', signature = '';
    if (rent) {
      const known = Number.isSafeInteger(price) && price > 0;
      const personal = known && paidHere > price && paidHere - a <= price;
      const covered = known && collected >= price && collected - a < price;
      if (!personal && !covered && !low && a < 3000 && streak !== 3) return;
      Object.assign(facts, {landlordCollected: collected, tenantPaidHere: paidHere,
        purchasePrice: known ? price : null, failureStreak: streak, tenantPassedPrice: personal,
        rentCoveredPrice: covered});
      base = p + ' paid ' + o + ' ' + a + ' kr on ' + sq.name + '.';
      if (personal) {
        signature = p + ', you’ve paid more for ' + sq.name + ' than ' + o + ' did. ' + o + ' owns it.';
      } else if (covered) {
        signature = 'That covers what ' + o + ' paid for ' + sq.name + '.';
      } else if (streak === 3) {
        prefix = p + '. Three in a row. ';
        angle = 'slump';
      } else {
        prefix = p + '. ';
        angle = 'lavish';
      }
    } else {
      const firstStudio = !bid && sq.slug === 'brugata' && !this.specials.has(0);
      if (!firstStudio && !bid && !pair && !low) return;
      Object.assign(facts, {askingPrice: sq.price, rent: v.rent,
        rentsNeeded: v.rent > 0 ? Math.ceil(a / v.rent) : undefined, auction: bid, completesSet: pair});
      base = p + (bid ? ' won ' : ' bought ') + sq.name + ' for ' + a + ' kr.';
      if (pair) base += ' Pair complete!' + (v.rent ? ' Rent here is ' + v.rent + ' kr.' : '');
      if (bid) {
        speech = 'Sold to ' + p + '.';
        if (a !== sq.price) base += ' ' + Math.abs(a - sq.price) + (a < sq.price ? ' below asking.' : ' above asking.');
        if (v.passed && a > sq.price) {
          signature = p + ', you passed at ' + sq.price + ' and paid ' + a + '. Walk me through that.';
        } else if (a >= sq.price * 1.2 || a <= sq.price * .5) {
          angle = a > sq.price ? 'overbid' : 'bargain';
          prefix = speech + ' ';
        }
      }
      if (firstStudio) {
        this.specials.add(0);
        signature = DAG_SAMPLES[0];
      } else if (pair && !signature) {
        speech = p + ' completed the set.';
        prefix = speech + ' ';
        angle = 'newPair';
      }
    }
    if (low) {
      base += ' ' + cash + ' kr left.';
      if (!signature && !pair && !bid) {
        prefix = p + '. ' + cash + ' kr left. ';
        angle = cash ? 'squeezed' : 'empty';
      }
    }
    this.cancelReceipt();
    const announce = raw => {
      const local = angle === 'newPair' && dagDistrict(sq)?.bought;
      const aside = signature || (angle && this.canComment() &&
        (dagAcceptAside(raw, this.recent) || (local && !this.recent.includes(local) && local) || this.fresh(angle)));
      if (aside) {
        speech = signature || prefix + aside;
        base += ' ' + (signature || (angle === 'slump' ? 'Three in a row. ' : '') + aside);
        // Signatures can contain names and amounts. They count toward the
        // cooldown but never enter recent lines sent to a model.
        this.joke(aside, !signature);
      }
      if (speech) this.emit(base, 2, speech, sq, true);
    };
    // Never send a name, seat ID, player-authored string or caption to the model.
    // Fixed character beats and already-resolved facts don't need generation.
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

  localAside(sq, facts) {
    const pool = dagDistrict(sq)?.lines?.filter(line => !this.recent.includes(line));
    if (pool?.length) return this.pick('street-' + sq.name, pool);
    return facts.kind === 'jail' ? this.fresh('jail') : '';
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
    const {s} = game, t = s.travel;
    if (s.phase !== 'playing') return this.cancel();
    if (!t || t.id !== game.cur?.id) return this.cancelLanding();
    if (t.seq === this.notedRoll) return;
    this.cancel();
    this.notedRoll = t.seq;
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
    const allowAside = !singleDraw && !debtor && this.canComment() &&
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
      let speech = sq.name + '.', highlight = false;
      const beat = sq.slug === 'barcode' ? 2 : sq.slug === 'majorstuen' ? 1 : -1;
      if (debtor) {
        if (short) speech += ' ' + debtor.name + ', you’re ' + short + ' kr short.';
        highlight = true;
      } else if (kind === 'owned' || kind === 'mortgaged' || (kind === 'jail' && !t.legs.length)) {
        speech = '';
      } else if (beat >= 0 && (kind === 'sale' || kind === 'short') && !this.specials.has(beat)) {
        this.specials.add(beat);
        speech = this.joke(DAG_SAMPLES[beat]);
        aside = speech.slice(sq.name.length + 2);
        highlight = true;
      } else if (allowAside && this.canComment()) {
        if (!aside) aside = this.localAside(sq, facts);
        if (aside) {
          speech += ' ' + this.joke(aside);
          highlight = kind === 'jail';
        }
      } else aside = '';
      this.emit(aside ? base + ' ' + aside : base, 3, speech, sq, highlight);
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

// English speech engines tend to pronounce "gate" as an English gate and
// drop ø, å and Æ. Give those engines speech-only readings. Captions, AI
// context and network messages always use the original Norwegian spelling.
const DAG_READING = {
  'Due-Dag': 'Doo eh Dahg', 'Oslo S': 'Oos lo Ess', 'Brugata': 'Broo gah tah',
  'Vaterland': 'Vah ter lahn', 'Grønland': 'Grun lahn', 'Tøyen': 'Tuh yen',
  'Storgata': 'Stoor gah tah', 'Torggata': 'Torg gah tah',
  'Thorvald Meyers gate': 'Tor vahl My ers gah teh', 'Markveien': 'Mark vie en',
  'Sofienberg': 'Soo fee en bairg', 'St. Hanshaugen': 'Sahnct Hans how gen',
  'Bislett': 'Biss lett', 'Majorstuen': 'Mah yoor stoo en', 'Majorstua': 'Mah yoor stoo ah', 'Frogner': 'Frog ner', 'Gunerius': 'Goo nay ree us',
  'Karl Johan': 'Karl Yoo hahn', 'Aker Brygge': 'Ah ker Brigg eh', 'Tjuvholmen': 'Choo v hol men'
};
const dagNames = new RegExp('\\b(' + Object.keys(DAG_READING).join('|').replace(/\./g,'\\.') + ')\\b', 'g');
function speakable(text) {
  return text.replace(/[\[\]<>]/g, ' ').replace(dagNames, name => DAG_READING[name])
    .replace(/(\d)\s*kr\b/gi, '$1 kroner').replace(/\bNAV\b/g, 'Nav');
}

class WebSpeechVoice {
  constructor() {
    // Start loading installed voices before the lobby button is clicked.
    try { window.speechSynthesis?.getVoices(); } catch {}
  }
  speak(text, volume, started) {
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) return;
    // Some browsers list cloud voices too. Keep the party's names local.
    const voices = synth.getVoices().filter(v => /^en(?:[-_]|$)/i.test(v.lang) && v.localService !== false);
    if (!voices.length) return;
    const utterance = new SpeechSynthesisUtterance(text);
    // The browser exposes no gender or timbre field. Prefer familiar local
    // voices, then respect the system's English default on other machines.
    utterance.voice = voices.find(v => /\b(george|daniel|oliver)\b/i.test(v.name)) ||
      voices.find(v => /\b(david|mark|james|alex|nathan|evan|aaron|gordon|lee)\b/i.test(v.name)) ||
      voices.find(v => v.default) || voices[0];
    utterance.lang = utterance.voice.lang;
    utterance.rate = 0.97;
    utterance.pitch = 0.88;
    utterance.volume = volume;
    return new Promise(resolve => {
      let timer;
      const finish = (cancel = false) => {
        if (this.finish !== finish) return;
        this.finish = null;
        clearTimeout(timer);
        utterance.onstart = utterance.onend = utterance.onerror = null;
        if (cancel) synth.cancel();
        resolve();
      };
      this.finish = finish;
      utterance.onstart = () => {
        clearTimeout(timer);
        timer = setTimeout(() => finish(true), Math.max(15000, text.length * 120));
        started(captionLength(text));
      };
      utterance.onend = utterance.onerror = () => finish();
      timer = setTimeout(() => finish(true), 1250);
      try { synth.speak(utterance); } catch { finish(); }
    });
  }
  stop() { this.finish?.(true); }
}

class RobotVoice {
  constructor() {
    this.serial = 0;
    this.volume = 1;
    this.worker = null;
    // A click or keypress can unlock sound before async rendering completes.
    const unlock = () => {
      try {
        const ctx = this.context();
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
      } catch { /* Captions and the system voice work without Web Audio. */ }
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }
  context() {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.gain = this.ctx.createGain();
      this.gain.connect(this.ctx.destination);
      this.gain.gain.value = this.volume;
    }
    return this.ctx;
  }
  setVolume(v) {
    this.volume = v;
    if (this.gain) this.gain.gain.value = v;
  }
  workerRender(text, opts, id) {
    if (this.workerFailed) return null;
    if (!this.worker) {
      try { this.worker = new Worker('js/tts-worker.js'); }
      catch { this.workerFailed = true; return null; }
      this.worker.onmessage = ({data}) => {
        if (data?.id === this.pending?.id) this.pending?.finish(data.buf);
      };
      this.worker.onerror = this.worker.onmessageerror = () => this.disableWorker();
    }
    return new Promise(resolve => {
      const timer = setTimeout(() => this.disableWorker(), 4000);
      this.pending = { id, finish: buf => {
        clearTimeout(timer);
        this.pending = null;
        resolve(buf);
      }};
      try { this.worker.postMessage({ id, text, opts }); }
      catch { this.disableWorker(); }
    });
  }
  disableWorker() {
    this.worker?.terminate();
    this.worker = null;
    this.workerFailed = true;
    this.pending?.finish(null);
  }
  loadInline() {
    if (window.meSpeak) return window.meSpeak;
    if (!this.inline) this.inline = new Promise(resolve => {
      const script = document.createElement('script');
      script.src = 'js/mespeak.bundle.js';
      script.onload = () => resolve(window.meSpeak);
      script.onerror = () => resolve(null);
      document.head.appendChild(script);
    });
    return this.inline;
  }
  async speak(text, volume, started) {
    const id = ++this.serial;
    const ctx = this.context();
    this.setVolume(volume);
    if (ctx.state !== 'running') await speechWait(ctx.resume(), 1200);
    if (id !== this.serial || ctx.state !== 'running') return;
    // The bundled m1 profile adds slight roughness and softens the upper
    // formants. Leave pauses to the punctuation between setup and punchline.
    const opts = { variant: 'm1', pitch: 46, speed: 168, wordgap: 0 };
    let buf = await this.workerRender(text, opts, id);
    if (id !== this.serial) return;
    if (!buf?.byteLength) {
      // Workers may be unavailable when opening a local copy directly.
      const ms = await speechWait(this.loadInline(), 3000);
      if (!ms || id !== this.serial) return;
      const bytes = ms.speak(text, { ...opts, rawdata: 'array' });
      if (!bytes?.length) return;
      buf = new Uint8Array(bytes).buffer;
    }
    const audio = await speechWait(ctx.decodeAudioData(buf), 3000);
    if (id !== this.serial || !audio?.duration || ctx.state !== 'running') return;
    const duration = Math.ceil(audio.duration * 1000);
    const src = ctx.createBufferSource();
    src.buffer = audio;
    src.connect(this.gain);
    return new Promise(resolve => {
      const finish = () => {
        if (this.finish !== finish) return;
        this.finish = null;
        clearTimeout(timer);
        src.onended = null;
        try { src.stop(); } catch {}
        src.disconnect();
        resolve();
      };
      this.finish = src.onended = finish;
      const timer = setTimeout(finish, duration + 750);
      try { src.start(); } catch { finish(); return; }
      started(duration);
    });
  }
  stop() {
    ++this.serial;
    this.pending?.finish(null);
    this.finish?.();
  }
}

class NarratorMouth {
  constructor(onShow) {
    this.queue = [];
    this.busy = false;
    this.muted = false;
    this.onShow = onShow;
    this.onTalking = null;
    this.robot = new RobotVoice();
    this.browser = new WebSpeechVoice();
    this.serial = 0;
    this._volume = 1;
    let choice;
    // The first release wrote 'robot' even if the user never chose it.
    try { choice = localStorage.getItem('oslo-dag-voice'); } catch {}
    this.setEngine(choice || 'browser');
  }

  get volume() { return this._volume; }
  set volume(v) {
    if (!Number.isFinite(+v)) return;
    this._volume = Math.min(1, Math.max(0, +v));
    this.robot.setVolume(this._volume);
    if (!this._volume) this.stop();
  }
  setEngine(name) {
    this.stop();
    this.engine = name === 'browser' ? 'browser' : 'robot';
    this.backend = this[this.engine];
    try { localStorage.setItem('oslo-dag-voice', this.engine); } catch {}
  }
  setMuted(m) {
    this.muted = !!m;
    if (this.muted) this.stop();
  }
  stop() {
    ++this.serial;
    this.queue.length = 0;
    this.robot.stop();
    this.browser.stop();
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
    this.next({speech: text, preview: true});
  }

  push(text, prio = 1, cue = {}) {
    if (typeof text !== 'string' || !text.trim()) return;
    text = text.trim().slice(0, 400);
    const speech = typeof cue?.speech === 'string' ? cue.speech.trim().slice(0, 180) : text;
    // Captions never queue behind speech. They retain the prices and names
    // which need not be read aloud to the whole table.
    this.onShow(text, captionLength(text), cue?.tier);
    if (this.muted || !this.volume || !speech || this.previewing) return;
    if (this.busy && prio >= 3) this.stop();
    // Let a short street name finish before its payoff. Never accumulate a
    // backlog of previous turns or let a late voice read an obsolete receipt.
    const line = {speech, at: Date.now()};
    if (this.busy) this.queue[0] = line;
    else this.next(line);
  }

  async next(line) {
    if (!line || this.busy) return;
    if (!line.preview && (this.muted || !this.volume || Date.now() - line.at > 1600)) return;
    const id = ++this.serial;
    this.busy = true;
    const spoken = speakable(line.speech);
    const volume = line.preview ? this.volume || .55 : this.volume;
    const started = () => {
      if (this.serial !== id || this.talking) return;
      this.talking = true;
      this.onTalking?.(true);
    };
    const fallback = this.backend === this.robot ? this.browser : this.robot;
    try {
      for (const voice of [this.backend, fallback]) {
        try { await voice.speak(spoken, volume, started); } catch {}
        if (id !== this.serial || this.talking) break;
      }
    } finally {
      if (id === this.serial) {
        if (this.talking) this.onTalking?.(false);
        this.talking = this.busy = this.previewing = false;
        this.next(this.queue.shift());
      }
    }
  }
}
