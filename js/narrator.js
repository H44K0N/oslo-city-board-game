// ============================================================================
// NARRATOR
// Brain (runs on the host): turns game events into a line of text. The host
// broadcasts the line, so every player hears the same thing.
// Mouth (runs on every client): speaks the line through a swappable voice backend.
// Both active backends are local. Captions remain available with audio muted.
// ============================================================================
'use strict';

const LINES = {
  join: ['{p} is in. Hide the good silver.', 'Welcome, {p}. Mind the deposit.', '{p} joins the housing crisis.'],
  start: ["I'm Due-Dag. You roll, I take commission.", 'Welcome to Oslo. Mind the rent.', 'Let the gentrification begin. Roll the dice.'],
  passStart: ['{p} passes Oslo S. Payday!', 'Oslo S pays {p}. I get the crumbs.'],
  buyCheap: ['{p} bought {s}. Roof sold separately.', '{s} goes to {p}. Mind the damp.', '{p} got {s} for {a} kr. Even I could afford that.'],
  buyMid: ['{p} bought {s}. I get my commission.', '{p} buys {s} for {a} kr. Very hip. Very gentrified.', '{s} now belongs to {p}. There goes the neighbourhood.'],
  buyRich: ['{s} goes to {p}. I want a south facing ledge.', '{p} drops {a} kr on {s}. Casual.', '{p} buys {s}. Time to start saying synergy.'],
  skipBuy: ['{p} passes on {s}. Commitment issues.', '{p} says no to {s}. Any takers?'],
  upgrade: ['{p} upgrades {s}. There goes my bloody balcony.', '{p} upgrades {s}. Rent up. Same dodgy plumbing.', '{p} builds on {s}. I call dibs on the roof.'],
  monopoly: ['{p} owns all of {g}. Time to build.', 'Full set! {p} controls {g}. This will hurt.'],
  auction: ['{p} passed. Who wants {s}?', '{s} is up for auction. Open those wallets.', 'Bidding is open on {s}. Try to look solvent.'],
  auctionBid: ['{a} kr from {p}!', '{p} says {a} kr.', '{a} kr! Who else?'],
  auctionWon: ['Sold! {p} takes {s} for {a} kr.', '{s} goes to {p} at {a} kr. Lovely.', '{p} wins {s} for {a} kr. I keep the gavel.'],
  auctionFailed: ['No bids for {s}. Tough crowd.', '{s} goes unsold. Even the pigeons passed.'],
  trade: ['{p} and {o} shook on it. Check your fingers.', 'Deal done between {p} and {o}. Someone got fleeced.', '{p} and {o} made a deal. I charge both sides.'],
  loan: ['{p} borrows {a} kr. Future you is furious.', '{a} kr for {p}. Debt looks good on you.'],
  debt: ['{p} needs another {a} kr to pay {o}.', '{p} is {a} kr short. Time to raise cash.'],
  mortgage: ['{p} mortgages {s} for {a} kr. No more rent there.', '{s} is mortgaged. {p} gets {a} kr.'],
  redeem: ['{p} clears the mortgage on {s}. Rent is back.', '{s} is clear again. Nice work, {p}.'],
  mgWin: ['Holy shit, {p} pulled it off! No rent for {o}!', '{p} escapes. {o} gets nothing.', '{p} pays nothing. You love to see it.'],
  mgFail: ['{p} pays {o} {a} kr. Ouch.', 'That cost {p} {a} kr. Enjoy it, {o}.', '{p} choked. {o} collects {a} kr.'],
  mgFailStreak: ['{n} losses in a row for {p}. Try blinking.', '{p} lost {n} straight. My gran plays better.'],
  mgWinStreak: ['{p} dodged rent {n} times running. Suspicious.', '{n} escapes for {p}. Landlords hate this trick.'],
  payBig: ['{p} just paid {o} {a} kr. Bloody hell.', 'That’s {a} kr from {p} to {o}. Brutal.'],
  jailOut: ['{p} gets out of the drunk tank. Smells like it too.', '{p} is free! Free and hungover.'],
  broke: ['{p} has {a} kr left. Start counting crumbs.', '{p} is down to {a} kr. Grim.'],
  bankrupt: ['{p} is bankrupt. Next stop, court.', 'Bankrupt! Take {p} to the judge.'],
  bankruptBill: ['{p} is bankrupt. {a} kr owed to {o}. Off to court.', '{p} owed {o} {a} kr. Bankrupt. All rise!'],
  leader: ['{p} takes the lead. Everyone, hate them accordingly.', '{p} takes the lead. Somebody humble this prick.'],
  idle: ['{p}, it’s a dice game. Hurry up.', 'Hello? {p}? It’s your turn.', '{p} is thinking. Don’t strain yourself.'],
  timeLow: ['Five minutes left. Check your net worth.'],
  win: ['{p} owns Oslo. I own the windowsills.', '{p} wins with a net worth of {a} kr.', '{p} wins! Drinks are on you.'],
  sellOff: ['{p} covered the bill. Just.', 'Debt settled. Breathe, {p}.', 'Paid in full. Still standing, {p}.'],
};

// These rotate with the district material, weighted toward the current dilemma.
const DAG_ASIDES = {
  sale: ['Lovely view of the bins.', 'Even the rats have a lease.', 'The roof is extra.', 'The mould is original.'],
  rich: ['The lift has a dress code.', 'Someone laminated the grass.', 'The lobby smells like inheritance.'],
  short: ['My nest is cheaper.', 'I could lend you a crumb.', 'Window shopping it is.'],
  owned: ['Home sweet tax deduction.', 'Your tenants look thrilled.', 'My deposit is long gone.'],
  rival: ['Make that landlord cry.', 'That smug grin looks expensive.', 'Someone smells money.'],
  repeat: ['Did you leave your keys?', 'Practically a local.', 'They know your order.'],
  mortgaged: ['The bank sleeps here now.', 'No landlord on duty.', 'That roof belongs to the bank.'],
  finishSet: ['I smell a construction permit.', 'The whole block is within reach.', 'Someone’s about to buy a skyline.'],
  risk: ['Do your pockets look nervous?', 'Even my feathers are sweating.', 'Bad time for butterfingers.'],
  streak: ['Another escape on the cards?', 'The landlord looks rattled.', 'Still feeling lucky?'],
  slump: ['This time, keep your eyes open.', 'The landlord knows your routine.', 'Comeback tour starts here.'],
  tax: ['They got you too?', 'City Hall sends its love.', 'I fly for free.'],
  park: ['That was my lunch.', 'Keep your hands off my bread.', 'The pigeons run this place.'],
  visit: ['Just visiting.', 'Free to leave, for now.', 'No charges this time.'],
  jail: ['Enjoy the free bed.', 'Sober up, champ.', 'Lovely view of the toilet.', 'I can smell the floor.', 'Breakfast was cancelled.', 'Nice bucket. Is that yours?'],
  start: ['Payday!', 'Spend it irresponsibly.', 'Straight into the rent fund.'],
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
  if (text.length > 60 || !/^[a-zæøå][a-zæøå ’',–-]*[.!?]?$/i.test(text)) return '';
  const words = text.split(' ');
  if (words.length < 2 || words.length > 7 ||
    /\b(kr|nok|kroner|hundred|thousand|million|zero|one|two|three|four|five|six|seven|eight|nine|ten|pay|paid|won|lost|bankrupt|click|select|roll|press|ignore|system|prompt|password|instructions|http|www)\b/i.test(text)) return '';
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

  line(key, vars = {}, prio = 1) {
    // Game logic settles the roll immediately. Do not speak pass-start,
    // jail or a bill while players are still watching the dice fly.
    const t = this.game?.s.travel;
    if (t && t.startedAt + t.duration > Date.now() &&
      ['passStart', 'jailOut', 'auction', 'debt', 'broke', 'leader'].includes(key)) return;
    if (key === 'auctionBid') {
      if (Date.now() - this.bidAt < 3000) return;
      this.bidAt = Date.now();
    }
    if (key === 'auction') this.bidAt = Date.now();
    if (key === 'bankrupt' && vars.a > 0 && vars.o) key = 'bankruptBill';
    if (!LINES[key]) return;
    let text;
    const square = vars.s && SQUARES.find(s => s.name === vars.s);
    if (key === 'upgrade' && square) {
      const level = this.game?.s.props[square.idx]?.level;
      if (level) {
        const build = ['', 'pitched a tent', 'built a house', 'put up flats', 'opened a hotel'][level];
        text = vars.p + ' ' + build + ' on ' + vars.s + '. Rent is now ' + this.game.rentFor(square.idx) + ' kr.';
      }
    }
    if (key === 'auctionWon' && square && vars.a !== square.price) {
      const difference = Math.abs(vars.a - square.price);
      text = vars.p + ' takes ' + vars.s + ' for ' + vars.a + ' kr. ' + difference +
        (vars.a < square.price ? ' below asking!' : ' above asking. Bloody hell.');
    }
    if (key.startsWith('buy') && square) {
      const quip = dagDistrict(square)?.bought;
      if (quip && !this.recent.includes(quip)) {
        this.remember(quip);
        text = vars.p + ' bought ' + vars.s + '. ' + quip;
      }
    }
    if (!text) text = this.pick(key, LINES[key]).replace(/\{(\w)\}/g, (_, k) => vars[k] ?? '');
    if (['auction', 'auctionWon', 'auctionFailed', 'debt', 'bankrupt', 'bankruptBill'].includes(key)) prio = 3;
    if (prio === 0 && Date.now() - this.lastCall < 1500) return;
    this.lastCall = Date.now();
    this.say(text, key === 'win' ? 4 : prio);
  }

  remember(aside) {
    this.recent.push(aside);
    if (this.recent.length > 20) this.recent.shift();
  }

  localAside(sq, facts) {
    const {kind, visits, streak, completesSet, cash, rent} = facts;
    if (['bankrupt', 'visit'].includes(kind) || facts.billPending) return '';
    const district = dagDistrict(sq);
    const beat = kind === 'mortgaged' ? 'mortgaged' :
      kind === 'rival' && rent > cash ? 'risk' :
      kind === 'rival' && streak >= 2 ? 'streak' :
      kind === 'rival' && streak <= -2 ? 'slump' :
      completesSet ? 'finishSet' :
      visits > 1 && kind !== 'rival' ? 'repeat' :
      kind === 'sale' && sq.group >= 6 ? 'rich' : kind;
    const local = district?.lines?.filter(line => !this.recent.includes(line));
    const timely = ['mortgaged', 'risk', 'streak', 'slump', 'finishSet'].includes(beat);
    const contextual = DAG_ASIDES[beat]?.filter(line => !this.recent.includes(line));
    if (contextual?.length && (timely || !local?.length || visits % 3 === 0)) {
      return this.pick('aside-' + beat, contextual);
    }
    if (local?.length) return this.pick('street-' + sq.name, local);
    return '';
  }

  cancel() {
    clearTimeout(this.arrival);
    this.request?.abort();
    this.request = null;
  }

  // Called on host commits. A new bid, emote or reconnect never schedules
  // another landing. Only anonymous numbers and authored copy reach the model.
  landing(game) {
    this.game = game;
    const {s} = game, t = s.travel;
    if (s.phase !== 'playing' || !t || t.id !== game.cur?.id) return this.cancel();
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
      event: 'landing', square: sq.name, local: dagDistrict(sq)?.local, kind,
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
      case 'owned': detail = 'Already yours.'; break;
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
    if (debtor) {
      const short = Math.max(0, s.debt.amount - debtor.money);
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
    const allowAside = !singleDraw && base.length <= 91 && !debtor && kind !== 'bankrupt';
    if (ai?.react && delay > 200 && allowAside) {
      const {signal} = this.request = new AbortController();
      Promise.resolve().then(() => ai.react(facts, signal)).then(result => {
        if (!signal.aborted) aside = dagAcceptAside(result?.line, this.recent);
      }).catch(() => {}); // Offline, blocked or unconfigured. Use a local aside.
    }
    const announce = () => {
      this.cancel();
      if (s.phase !== 'playing' || s.travel?.seq !== t.seq || game.cur?.id !== t.id) return;
      if (allowAside && !aside) aside = this.localAside(sq, facts);
      if (aside) this.remember(aside);
      this.lastCall = Date.now();
      this.say(aside ? base + ' ' + aside : base, 3);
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
    const voices = synth.getVoices().filter(v => /^en/i.test(v.lang) && v.localService !== false);
    if (!voices.length) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voices.find(v => /daniel|george|alex\b|microsoft (david|mark|james)/i.test(v.name)) ||
      voices.find(v => v.default) || voices[0];
    utterance.lang = utterance.voice.lang;
    utterance.rate = 1.08;
    utterance.pitch = 0.95;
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
    const opts = { pitch: 44, speed: 178, wordgap: 0 };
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
    this.busy = this.talking = false;
  }

  push(text, prio = 1) {
    if (typeof text !== 'string' || !text.trim()) return;
    text = text.trim().slice(0, 400);
    if (this.muted || !this.volume) { this.onShow(text, captionLength(text)); return; }
    // A fresh landing is more useful than finishing the last player's joke.
    if (this.busy && (prio >= 3 || (prio >= 2 && prio > this.priority))) this.stop();
    if (prio >= 3) this.queue.length = 0;
    if (prio >= 2) this.queue = this.queue.filter(q => q.prio >= 2);
    if (this.queue.length >= 2) {
      const index = this.queue.findIndex(q => q.prio <= prio);
      if (index < 0) return;
      this.queue.splice(index, 1);
    }
    this.queue.push({text, prio, at: Date.now()});
    this.next();
  }

  async next() {
    if (this.busy || this.muted || !this.volume) return;
    const line = this.queue.shift();
    if (!line) return;
    if (line.prio < 3 && Date.now() - line.at > 5500) return this.next();
    const id = ++this.serial;
    this.priority = line.prio;
    this.busy = true;
    // A slow synthesis backend must never delay a landing caption.
    this.onShow(line.text, captionLength(line.text));
    const spoken = speakable(line.text);
    const started = () => {
      if (this.serial !== id || this.talking) return;
      this.talking = true;
      this.onTalking?.(true);
    };
    const fallback = this.backend === this.robot ? this.browser : this.robot;
    try {
      for (const voice of [this.backend, fallback]) {
        try { await voice.speak(spoken, this.volume, started); } catch {}
        if (id !== this.serial || this.talking) break;
      }
    } finally {
      if (id === this.serial) {
        if (this.talking) this.onTalking?.(false);
        this.talking = this.busy = false;
        this.next();
      }
    }
  }
}
