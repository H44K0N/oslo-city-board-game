// ============================================================================
// NARRATOR
// Brain (runs on the host): turns game events into a line of text. The host
// broadcasts the line, so every player hears the same thing.
// Mouth (runs on every client): speaks the line through a swappable voice backend.
// Both active backends are local. Captions remain available with audio muted.
// ============================================================================
'use strict';

const LINES = {
  join: ['{p} has joined. Lock up your wallets.', '{p} is here. Somebody open a window.', 'Oh great, {p} showed up. The average IQ just dropped.'],
  start: ["I'm Due-Dag. You roll, I take commission.", 'Welcome to Oslo. Mind the rent.', 'Let the gentrification begin. Roll the dice.'],
  passStart: ['{p} passes Oslo S and collects 2000 kroner from NAV. Taxpayer money well spent.', '{p} gets paid. Try not to snort it all at once.'],
  buyCheap: ["{p} bought {s}. Lovely flat above a kebab shop. We share the bathroom.", '{p} buys {s}. Congratulations, you now own a crime scene.', '{p} bought {s} for {a} kroner. The needles are included for free.', '{p} is now a slumlord on {s}. Proud of you.'],
  buyMid: ["{p} gets {s}. I get my commission. Keep the crumbs coming.", '{p} buys {s} for {a}. Very hip. Very gentrified.', '{p} grabs {s}. Somewhere, a local artist is being evicted.', '{s} now belongs to {p}. Rent is about to go up, motherfuckers.'],
  buyRich: ["{s} goes to {p}. Floor-to-ceiling glass. I flew into it twice.", '{p} drops {a} kroner on {s}. Look at Mister Big Dick Energy over here.', '{p} buys {s}. Time to start wearing a fleece vest and saying synergy.', '{p} now owns {s}. Somebody check where that money came from.'],
  skipBuy: ['{p} passes on {s}. Too poor or too chicken? Both.', '{p} says no thanks to {s}. Scared of commitment, just like in real life.'],
  upgrade: ["{p} put spikes on {s}. There goes my bloody balcony.", '{p} upgrades {s}. Rent goes up, quality stays the same. Classic Oslo.', '{p} builds on {s}. I call dibs on the roof.', '{s} gets an upgrade. {p} is a real piece of shit landlord now.'],
  monopoly: ['{p} now owns the entire {g}. Everybody else, get ready to bend over.', 'Full set! {p} controls {g}. The rent here is going to hurt.'],
  mgWin: ['Holy shit, {p} actually did it! No rent for {o}!', '{p} escapes without paying. {o} is fuming.', 'Somehow {p} pulled it off. {o} gets nothing. Absolutely nothing.'],
  mgFail: ['{p} failed miserably and pays {o} {a} kroner.', 'Pathetic. {p} hands {a} kroner to {o}.', '{p} choked. {o} collects {a}. Daddy needs new shoes.'],
  mgFailStreak: ['{p} has now failed {n} challenges in a row. Have you considered being better?', '{n} fails in a row for {p}. My grandma plays better and she has been dead for ten years.'],
  mgWinStreak: ['{p} has escaped {n} times in a row. Somebody check this guy for performance enhancing snus.'],
  payBig: ['{a} kroner! {p} just paid {o}\'s mortgage for the year.', 'That is {a} kroner from {p} to {o}. Ouch. That one went straight up the ass.'],
  jailOut: ['{p} gets out of the drunk tank. Smells like it too.', '{p} is free! Free and hungover.'],
  broke: ['{p} is down to {a} kroner. Start selling your organs, mate.', '{p} has {a} kroner left. Grim. Truly grim.'],
  bankrupt: ["{p} is bankrupt. There's room on my ledge. First month's rent up front.", '{p} is BANKRUPT! Rest in piss, you will not be missed.', '{p} is out. Broke, beaten and probably crying. Good riddance.', 'And {p} goes bankrupt. Off to NAV with you.'],
  leader: ['{p} is now the richest player. Everyone, hate them accordingly.', 'New money leader: {p}. Somebody humble this prick.'],
  idle: ['{p}, it is a dice game, not a fucking mortgage application. Hurry up.', 'Hello? {p}? Are you taking a shit? It is your turn.', '{p} is thinking. Do not strain yourself.'],
  timeLow: ['Five minutes left. Whoever is poorest, start crying now.'],
  win: ["{p} owns Oslo. I own every windowsill. Pleasure doing business.", 'Game over! {p} wins with {a} kroner. Everybody else, you are all losers. Literally.', '{p} is the winner! Buy them a beer, you broke peasants.'],
  sellOff: ['{p} is selling property to pay the bills. Fire sale!', '{p} has to sell stuff. Times are tough in the ghetto.'],
};

// Only deterministic game facts carry player names, street names and amounts.
// AI contributes a single optional aside. It never determines a game outcome.
const DAG_ASIDES = {
  sale: ['Lovely view of the bins.', 'Even the rats have a lease.', 'Cash only. The roof is extra.', 'The mould is original.', 'Great bones. Probably human.'],
  rich: ['The lift has a dress code.', 'Even the seagulls wear fleece.', 'Someone laminated the grass.', 'The lobby smells like inheritance.'],
  short: ['Try the bus shelter.', 'I can lend you a crumb.', 'My nest is cheaper.', 'Mortgage declined. Again.'],
  owned: ['Rent free for once.', 'Your tenants look thrilled.', 'My deposit is long gone.', 'Look busy. The tenants are watching.'],
  rival: ['Time to dodge the bill.', 'Try looking insolvent.', 'Better get moving.', 'Make that landlord cry.'],
  repeat: ['You again?', 'Did you leave your keys?', 'Still smells the same.', 'Practically a local.'],
  tax: ['They got you too?', 'Another bench for my mates.', 'City Hall sends its love.', 'I fly for free.'],
  park: ['That was my lunch.', 'Mind the wet bench.', 'The pigeons run this place.', 'Keep your hands off my bread.'],
  visit: ['Just visiting.', 'Free to leave, for now.', 'No charges this time.'],
  jail: ['Enjoy the free bed.', 'Sober up, champ.', 'Five stars on TripAdvisor.'],
  start: ['Payday!', 'Spend it irresponsibly.', 'Straight into the rent fund.'],
};

// First visits get a local joke even when the model is unavailable.
const DAG_STREETS = {
  brugata: 'The bins have better locks.',
  vaterland: 'The taxi costs more than the flat.',
  gronland: 'Your deposit comes with garlic sauce.',
  toyen: 'The scaffolding has heritage status.',
  storgata: 'Mind the football fans. And the puddles.',
  torggata: 'The coffee needs a mortgage.',
  'thorvald-meyers': 'The scooters breed at night.',
  markveien: 'Even the mould is vintage.',
  'st-hanshaugen': 'Uphill both ways, somehow.',
  bislett: 'Running from landlords counts as cardio.',
  majorstuen: 'Someone ironed the poodles.',
  frogner: 'The prams have private parking.',
  'karl-johan': 'Lovely view of everybody’s suitcase.',
  'aker-brygge': 'The gulls steal oysters here.',
  tjuvholmen: 'My droppings made the gallery.',
  barcode: 'I hit that window twice today.'
};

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
    if (!LINES[key]) return;
    const template = this.pick(key, LINES[key]);
    const text = template.replace(/\{(\w)\}/g, (_, k) => vars[k] ?? '');
    this.say(text, key === 'win' ? 4 : prio);
  }

  cancel() {
    clearTimeout(this.arrival);
    this.request?.abort();
    this.request = null;
  }

  // Called on each host commit. Extra snapshots from joining, buying and
  // rebuilding during one roll must not trigger another line or API call.
  landing(game) {
    const {s} = game, t = s.travel;
    if (s.phase !== 'playing' || !t || t.id !== game.cur?.id) return this.cancel();
    if (t.seq === this.notedRoll) return;
    this.cancel();
    this.notedRoll = t.seq;
    const p = game.cur, i = p.pos, sq = SQUARES[i], deed = s.props[i];
    const kind = p.bankrupt ? 'bankrupt' :
      sq.type === 'street' ? (
        deed ? (deed.owner === p.id ? 'owned' : 'rival') :
          p.money < sq.price ? 'short' : 'sale'
      ) : sq.type === 'jail' && !p.jail ? 'visit' : sq.type;
    const facts = {
      event: 'landing', square: sq.name, kind, price: sq.price || sq.amount || 0,
      rent: deed ? game.rentFor(i) : sq.baseRent || 0, level: deed?.level || 0,
      visits: s.lastLand[p.id + ':' + i] || 1, roll: s.dice[0] + s.dice[1],
      doubles: s.dice[0] === s.dice[1], cash: p.money,
      streak: p.winStreak || -(p.failStreak || 0), recent: this.recent.slice(-4)
    };
    const route = sq.type === 'street' ? this.pick('arrive', [
      ' lands on ', ' arrives at ', ' is on ', ' reaches '
    ]) : ' lands on ';
    let intro = p.name + route + sq.name + '.';
    let detail = '';
    switch (kind) {
      case 'rival': detail = game.P(deed.owner).name + ' wants ' + facts.rent + ' kr.'; break;
      case 'sale': detail = 'For sale, ' + sq.price + ' kr.'; break;
      case 'short': detail = (sq.price - p.money) + ' kr short.'; break;
      case 'owned': detail = 'Already yours.'; break;
      case 'tax': detail = 'Paid ' + sq.amount + ' kr.'; break;
      case 'visit': detail = this.pick('visit', DAG_ASIDES.visit); break;
      case 'jail':
        intro = p.name + (t.legs.length ? ' goes to the ' : ' stays in the ') + sq.name + '.';
        if (SQUARES[t.legs[0]?.to]?.type === 'gotojail') intro = 'Arrested! ' + intro;
        else if (t.legs.length === 1 && facts.doubles) intro = 'Three doubles! ' + intro;
        break;
      case 'tip': case 'booze': detail = cardEffect(s.card?.text); break;
      case 'start': detail = 'Collect ' + BALANCE.passStart + ' kr.'; break;
      case 'bankrupt': detail = 'Bankrupt.'; break;
    }
    if (s.card?.kind === 'tip' && t.legs.length > 1)
      intro = 'An anonymous tip sends ' + p.name + ' to ' + sq.name + '.';
    if (facts.doubles && !s.noExtra && !p.jail && !p.bankrupt) detail += ' Doubles!';
    const base = (intro + ' ' + detail).trim();

    // Run the request during movement only. No network latency reaches the
    // game loop. Abort at the arrival cue even if the model is still loading.
    const delay = Math.max(0, t.startedAt + t.duration - 350 - Date.now());
    const ai = globalThis.window?.DagAI;
    let aside = '';
    if (ai?.react && delay > 200 && kind !== 'bankrupt') {
      const {signal} = this.request = new AbortController();
      Promise.resolve().then(() => ai.react(facts, signal)).then(result => {
        if (signal.aborted || typeof result?.line !== 'string') return;
        const line = result.line.replace(/\s+/g, ' ').trim();
        if (!line || line.length > 60 || /[0-9<>\[\]{}]/.test(line)) return;
        if (!this.recent.some(x => x.toLowerCase() === line.toLowerCase())) aside = line;
      }).catch(() => {}); // Offline, blocked or unconfigured. Use a local aside.
    }
    const announce = () => {
      this.cancel();
      if (s.phase !== 'playing' || s.travel?.seq !== t.seq || game.cur?.id !== t.id) return;
      if (!aside && kind === 'sale' && facts.visits === 1 && !this.recent.includes(DAG_STREETS[sq.slug])) {
        aside = DAG_STREETS[sq.slug];
      }
      if (!aside && kind !== 'bankrupt') {
        const key = facts.visits > 1 && kind !== 'rival' ? 'repeat' :
          kind === 'sale' && sq.group >= 6 ? 'rich' : kind;
        if (DAG_ASIDES[key] && key !== 'visit') aside = this.pick('aside-' + key, DAG_ASIDES[key]);
      }
      if (aside) {
        this.recent.push(aside);
        if (this.recent.length > 16) this.recent.shift();
      }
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
  'Bislett': 'Biss lett', 'Majorstuen': 'Mah yoor stoo en', 'Frogner': 'Frog ner',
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
    if (line.prio < 2 && Date.now() - line.at > 5500) return this.next();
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
