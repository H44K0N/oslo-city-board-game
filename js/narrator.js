// ============================================================================
// NARRATOR
// Brain (runs on the host): turns game events into a line of text. The host
// broadcasts the line, so every player hears the same thing.
// Mouth (runs on every client): speaks the line through a swappable voice backend.
// To use ElevenLabs later: implement ElevenLabsVoice.speak() and set VOICE_BACKEND.
// ============================================================================
'use strict';

const LINES = {
  join: ['{p} has joined. Lock up your wallets.', '{p} is here. Somebody open a window.', 'Oh great, {p} showed up. The average IQ just dropped.'],
  start: ['Welcome to Oslo, you broke bastards. From the crack corners of Brugata to the glass dicks of Barcode. Roll the dice.', 'Let the gentrification begin. May the greediest asshole win.'],
  roll: ['{p} rolls a {n}.', '{n}. Riveting.', '{p} shakes those dice like they owe him money. {n}.'],
  doubles: ['Doubles! {p} goes again, the lucky prick.', 'Doubles. {p} gets another go. Life is not fair.'],
  tripleDoubles: ['Three doubles in a row? Nobody is that lucky. {p} is going to the drunk tank for cheating.'],
  passStart: ['{p} passes Oslo S and collects 2000 kroner from NAV. Taxpayer money well spent.', '{p} gets paid. Try not to snort it all at once.'],
  buyCheap: ['{p} buys {s}. Congratulations, you now own a crime scene.', '{p} bought {s} for {a} kroner. The needles are included for free.', '{p} is now a slumlord on {s}. Proud of you.'],
  buyMid: ['{p} buys {s} for {a}. Very hip. Very gentrified.', '{p} grabs {s}. Somewhere, a local artist is being evicted.', '{s} now belongs to {p}. Rent is about to go up, motherfuckers.'],
  buyRich: ['{p} drops {a} kroner on {s}. Look at Mister Big Dick Energy over here.', '{p} buys {s}. Time to start wearing a fleece vest and saying synergy.', '{p} now owns {s}. Somebody check where that money came from.'],
  skipBuy: ['{p} passes on {s}. Too poor or too chicken? Both.', '{p} says no thanks to {s}. Scared of commitment, just like in real life.'],
  cantAfford: ['{p} cannot afford {s}. Broke. Absolutely broke.', '{p} checks the bank app. {s} is not happening, champ.'],
  upgrade: ['{p} upgrades {s}. Rent goes up, quality stays the same. Classic Oslo.', '{p} puts a new coat of paint on {s} and doubles the rent. Landlord of the year.', '{s} gets an upgrade. {p} is a real piece of shit landlord now.'],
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
  park: ['{p} rests in Sofienberg Park. Watch where you sit.', '{p} sits down in the park. That was not mud.'],
  broke: ['{p} is down to {a} kroner. Start selling your organs, mate.', '{p} has {a} kroner left. Grim. Truly grim.'],
  bankrupt: ['{p} is BANKRUPT! Rest in piss, you will not be missed.', '{p} is out. Broke, beaten and probably crying. Good riddance.', 'And {p} goes bankrupt. Off to NAV with you.'],
  leader: ['{p} is now the richest player. Everyone, hate them accordingly.', 'New money leader: {p}. Somebody humble this prick.'],
  idle: ['{p}, it is a dice game, not a fucking mortgage application. Hurry up.', 'Hello? {p}? Are you taking a shit? It is your turn.', '{p} is thinking. Do not strain yourself.'],
  timeLow: ['Five minutes left. Whoever is poorest, start crying now.'],
  win: ['Game over! {p} wins with {a} kroner. Everybody else, you are all losers. Literally.', '{p} is the winner! Buy them a beer, you broke peasants.'],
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
    const tpl = opts[Math.floor(Math.random() * opts.length)];
    this.recent[key] = tpl;
    const text = tpl.replace(/\{(\w)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
    this.say(text, prio);
  }
  raw(text, prio = 1) { this.say(text, prio); }
}

// ---------------- Voice backends (client side) ----------------
class WebSpeechVoice {
  constructor() {
    this.ok = 'speechSynthesis' in window;
    this.voice = null;
    if (this.ok) {
      const pick = () => {
        const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
        // Deliberately prefer the crappiest robot voices.
        const bad = vs.find(v => /espeak|fred|zarvox|albert|microsoft david/i.test(v.name));
        this.voice = bad || vs[0] || null;
      };
      pick();
      speechSynthesis.onvoiceschanged = pick;
    }
  }
  speak(text, volume) {
    return new Promise((resolve) => {
      if (!this.ok) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      if (this.voice) u.voice = this.voice;
      u.lang = 'en-US'; u.rate = 1.08; u.pitch = 0.7; u.volume = volume;
      u.onend = u.onerror = () => resolve();
      speechSynthesis.speak(u);
      setTimeout(resolve, 12000); // safety: never block the queue forever
    });
  }
  stop() { if (this.ok) speechSynthesis.cancel(); }
}

// Deliberately awful robot voice (eSpeak compiled to JS). Works in every browser and OS,
// including Firefox on Linux where the browser often has no speech voices at all.
class RobotVoice {
  constructor() {
    this.ctx = null; this.src = null; this.gain = null; this.pending = new Map(); this.n = 0; this.worker = null; this.inline = null;
    try {
      this.worker = new Worker('js/tts-worker.js');
      this.worker.onmessage = (e) => { const r = this.pending.get(e.data.id); if (r) { this.pending.delete(e.data.id); r(e.data.buf); } };
      this.worker.onerror = () => { this.worker = null; };
    } catch (e) { this.worker = null; }
    // Browsers only allow audio after a click/keypress, so unlock on the first one.
    const unlock = () => { this._ctx(); if (this.ctx.state === 'suspended') this.ctx.resume(); };
    window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
  }
  _ctx() {
    if (!this.ctx) { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.gain = this.ctx.createGain(); this.gain.connect(this.ctx.destination); }
    return this.ctx;
  }
  _loadInline() {
    if (!this.inline) this.inline = new Promise((res) => { const s = document.createElement('script'); s.src = 'js/mespeak.bundle.js'; s.onload = () => res(window.meSpeak); s.onerror = () => res(null); document.head.appendChild(s); });
    return this.inline;
  }
  async _render(text) {
    const opts = { pitch: 25 + Math.floor(Math.random() * 30), speed: 165, wordgap: 1, variant: 'm3' };
    if (this.worker) {
      const buf = await new Promise((res) => { const id = ++this.n; this.pending.set(id, res); this.worker.postMessage({ id, text, opts }); setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); res(undefined); } }, 4000); });
      if (buf !== undefined) return buf;
      this.worker = null; // worker not usable (e.g. opened as a local file): fall back to the main thread
    }
    const ms = await this._loadInline(); if (!ms) return null;
    const a = ms.speak(text, Object.assign({ rawdata: 'array' }, opts));
    return a ? new Uint8Array(a).buffer : null;
  }
  async speak(text, volume) {
    const buf = await this._render(text); if (!buf) return;
    const ctx = this._ctx(); if (ctx.state === 'suspended') { try { await ctx.resume(); } catch (e) {} }
    let audio; try { audio = await ctx.decodeAudioData(buf); } catch (e) { return; }
    return new Promise((resolve) => {
      this.gain.gain.value = volume;
      const src = ctx.createBufferSource(); src.buffer = audio; src.connect(this.gain); this.src = src;
      src.onended = resolve; src.start();
      setTimeout(resolve, audio.duration * 1000 + 500);
    });
  }
  stop() { try { if (this.src) this.src.stop(); } catch (e) {} }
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
    // 'robot' = bundled eSpeak (default, works everywhere), 'browser' = the OS/browser speech voices.
    // ElevenLabs later: add a case here, e.g. new ElevenLabsVoice({ endpoint: '/tts' }).
    this.queue = []; this.busy = false; this.volume = 1; this.muted = false; this.onShow = onShow;
    this.setEngine(localStorage.getItem('slumlord-voice') || 'robot');
  }
  setEngine(name) {
    if (this.backend) this.backend.stop();
    this.engine = name; localStorage.setItem('slumlord-voice', name);
    this.backend = name === 'browser' ? new WebSpeechVoice() : (this.robot = this.robot || new RobotVoice());
  }
  push(text, prio) {
    if (!text) return;
    this.onShow(text);
    if (this.muted) return;
    // High priority lines push out queued low priority chatter so narration stays "live".
    if (prio >= 2) this.queue = this.queue.filter(q => q.prio >= 2);
    if (this.queue.length >= 2) this.queue.shift();
    this.queue.push({ text, prio });
    this._next();
  }
  async _next() {
    if (this.busy || !this.queue.length) return;
    this.busy = true;
    const { text } = this.queue.shift();
    try { await this.backend.speak(text, this.volume); } catch (e) {}
    this.busy = false;
    this._next();
  }
  setMuted(m) { this.muted = m; if (m) { this.queue = []; this.backend.stop(); } }
}
