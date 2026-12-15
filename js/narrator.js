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
  start: ["I'm Due-Dag, Oslo's shadiest estate agent. You roll, I take commission.", 'Welcome to Oslo, you broke bastards. From the crack corners of Brugata to the glass dicks of Barcode. Roll the dice.', 'Let the gentrification begin. May the greediest asshole win.'],
  roll: ['{p} rolls a {n}.', '{n}. Riveting.', '{p} shakes those dice like they owe him money. {n}.'],
  doubles: ['Doubles! {p} goes again, the lucky prick.', 'Doubles. {p} gets another go. Life is not fair.'],
  tripleDoubles: ['Three doubles in a row? Nobody is that lucky. {p} is going to the drunk tank for cheating.'],
  passStart: ['{p} passes Oslo S and collects 2000 kroner from NAV. Taxpayer money well spent.', '{p} gets paid. Try not to snort it all at once.'],
  buyCheap: ["{p} bought {s}. Lovely flat above a kebab shop. We share the bathroom.", '{p} buys {s}. Congratulations, you now own a crime scene.', '{p} bought {s} for {a} kroner. The needles are included for free.', '{p} is now a slumlord on {s}. Proud of you.'],
  buyMid: ["{p} gets {s}. I get my commission. Keep the crumbs coming.", '{p} buys {s} for {a}. Very hip. Very gentrified.', '{p} grabs {s}. Somewhere, a local artist is being evicted.', '{s} now belongs to {p}. Rent is about to go up, motherfuckers.'],
  buyRich: ["{s} goes to {p}. Floor-to-ceiling glass. I flew into it twice.", '{p} drops {a} kroner on {s}. Look at Mister Big Dick Energy over here.', '{p} buys {s}. Time to start wearing a fleece vest and saying synergy.', '{p} now owns {s}. Somebody check where that money came from.'],
  skipBuy: ['{p} passes on {s}. Too poor or too chicken? Both.', '{p} says no thanks to {s}. Scared of commitment, just like in real life.'],
  cantAfford: ['{p} cannot afford {s}. Broke. Absolutely broke.', '{p} checks the bank app. {s} is not happening, champ.'],
  upgrade: ["{p} put spikes on {s}. There goes my bloody balcony.", '{p} upgrades {s}. Rent goes up, quality stays the same. Classic Oslo.', '{p} puts a new coat of paint on {s} and doubles the rent. Landlord of the year.', '{s} gets an upgrade. {p} is a real piece of shit landlord now.'],
  monopoly: ['{p} now owns the entire {g}. Everybody else, get ready to bend over.', 'Full set! {p} controls {g}. The rent here is going to hurt.'],
  landOwn: ['{p} lands on their own {s}. Home sweet hellhole.', '{p} visits {s}. Their own property. Wow. Exciting.'],
  landOther: ['{p} lands on {s}. That belongs to {o}. Uh oh.', 'Oh no. {p} wanders onto {o}\'s turf at {s}.', '{p} is on {s}. {o} is rubbing their greasy hands together.'],
  landAgain: ['{p} lands on {s} again? Do you live here now?', 'Back at {s}, {p}? Seek help.'],
  mgWin: ['Holy shit, {p} actually did it! No rent for {o}!', '{p} escapes without paying. {o} is fuming.', 'Somehow {p} pulled it off. {o} gets nothing. Absolutely nothing.'],
  mgFail: ['{p} failed miserably and pays {o} {a} kroner.', 'Pathetic. {p} hands {a} kroner to {o}.', '{p} choked. {o} collects {a}. Daddy needs new shoes.'],
  mgFailStreak: ['{p} has now failed {n} challenges in a row. Have you considered being better?', '{n} fails in a row for {p}. My grandma plays better and she has been dead for ten years.'],
  mgWinStreak: ['{p} has escaped {n} times in a row. Somebody check this guy for performance enhancing snus.'],
  payBig: ['{a} kroner! {p} just paid {o}\'s mortgage for the year.', 'That is {a} kroner from {p} to {o}. Ouch. That one went straight up the ass.'],
  tax: ['{p} pays {a} kroner at {s}. Thanks for funding the oil fund.', '{s} takes {a} from {p}. The state always wins.'],
  jail: ['{p} goes to the drunk tank. Enjoy the piss smell.', '{p} gets thrown in the drunk tank. Somebody hold his hair back.'],
  jailOut: ['{p} gets out of the drunk tank. Smells like it too.', '{p} is free! Free and hungover.'],
  jailStay: ['{p} stays in the drunk tank. The cellmate is getting friendly.', 'No doubles. {p} stays locked up with Kjell, who keeps showing everyone his tattoos.'],
  tip: ['Anonymous tip for {p}.', '{p} gets a tip. Let\'s see how bad this is.'],
  booze: ['{p} is at the liquor store.', '{p} goes to the liquor store, as is tradition.'],
  park: ["{p}, meet the lads. The one eating a cigarette is my accountant.", '{p} rests in Sofienberg Park. Watch where you sit.', '{p} sits down in the park. That was not mud.'],
  broke: ['{p} is down to {a} kroner. Start selling your organs, mate.', '{p} has {a} kroner left. Grim. Truly grim.'],
  bankrupt: ["{p} is bankrupt. There's room on my ledge. First month's rent up front.", '{p} is BANKRUPT! Rest in piss, you will not be missed.', '{p} is out. Broke, beaten and probably crying. Good riddance.', 'And {p} goes bankrupt. Off to NAV with you.'],
  leader: ['{p} is now the richest player. Everyone, hate them accordingly.', 'New money leader: {p}. Somebody humble this prick.'],
  idle: ['{p}, it is a dice game, not a fucking mortgage application. Hurry up.', 'Hello? {p}? Are you taking a shit? It is your turn.', '{p} is thinking. Do not strain yourself.'],
  timeLow: ['Five minutes left. Whoever is poorest, start crying now.'],
  win: ["{p} owns Oslo. I own every windowsill. Pleasure doing business.", 'Game over! {p} wins with {a} kroner. Everybody else, you are all losers. Literally.', '{p} is the winner! Buy them a beer, you broke peasants.'],
  sellOff: ['{p} is selling property to pay the bills. Fire sale!', '{p} has to sell stuff. Times are tough in the ghetto.'],
};

class NarratorBrain {
  constructor(sayFn) {
    this.say = sayFn;           // (text, prio) => void
    this.recent = {};           // last line used per key, to avoid repeats
    this.leaderId = null;
  }
  line(key, vars = {}, prio = 1) {
    const pool = LINES[key];
    if (!pool) return;
    let opts = pool.filter(l => l !== this.recent[key]);
    if (!opts.length) opts = pool;
    const tpl = key === 'start' && !this.recent.start ? pool[0] : opts[Math.floor(Math.random() * opts.length)];
    this.recent[key] = tpl;
    const text = tpl.replace(/\{(\w)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
    this.say(text, prio);
  }
  raw(text, prio = 1) { this.say(text, prio); }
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

class WebSpeechVoice {
  speak(text, volume, started) {
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) return;
    // Some browsers list cloud voices too. Keep the party's names local.
    const voices = synth.getVoices().filter(v => /^en/i.test(v.lang) && v.localService !== false);
    if (!voices.length) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voices.find(v => /espeak|fred|zarvox|albert|microsoft david/i.test(v.name)) || voices[0];
    utterance.lang = utterance.voice.lang;
    utterance.rate = 1.08;
    utterance.pitch = 0.72;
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
      timer = setTimeout(() => finish(true), 2500);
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
    const opts = { pitch: 37, speed: 165, wordgap: 1, variant: 'm3' };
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

// Placeholder for later. Do not ship an API key in the client; call a tiny proxy instead.
class ElevenLabsVoice {
  constructor(opts) { this.endpoint = opts.endpoint; this.audio = null; }
  async speak(text, volume) {
    const res = await fetch(this.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
    const blob = await res.blob();
    return new Promise((resolve) => {
      this.audio = new Audio(URL.createObjectURL(blob));
      this.audio.volume = volume; this.audio.onended = this.audio.onerror = resolve; this.audio.play().catch(resolve);
    });
  }
  stop() { if (this.audio) this.audio.pause(); }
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
    try { choice = localStorage.getItem('slumlord-voice'); } catch {}
    this.setEngine(choice);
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
    try { localStorage.setItem('slumlord-voice', this.engine); } catch {}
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
    // A bankruptcy or a new match should cut past lobby and dice chatter.
    if (prio >= 2 && this.busy && prio > this.priority) this.stop();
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
    const started = ms => {
      if (this.serial !== id || this.talking) return;
      this.talking = true;
      this.onShow(line.text, ms);
      this.onTalking?.(true);
    };
    const fallback = this.backend === this.robot ? this.browser : this.robot;
    try {
      for (const voice of [this.backend, fallback]) {
        try { await voice.speak(line.text, this.volume, started); } catch {}
        if (id !== this.serial || this.talking) break;
      }
      if (id === this.serial && !this.talking) this.onShow(line.text, captionLength(line.text));
    } finally {
      if (id === this.serial) {
        if (this.talking) this.onTalking?.(false);
        this.talking = this.busy = false;
        this.next();
      }
    }
  }
}
