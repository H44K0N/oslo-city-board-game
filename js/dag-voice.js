'use strict';
// A single speaker. Use the studio takes first. For an optional line with
// names, race local inference against a short deadline with a matching take.
class DagVoice {
  constructor() {
    this.serial = this.job = 0;
    this.volume = 1;
    this.cache = new Map();
    this.ready = false;
    const unlock = () => {
      try {
        const ctx = this.context();
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
      } catch { /* Captions remain available without Web Audio. */ }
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

  enableNames(enabled) {
    if (!enabled) {
      this.endWorker();
      return;
    }
    if (this.worker) return;
    this.onStatus?.('Preparing the local voice…');
    try {
      const worker = this.worker = new Worker('js/dag-worker.js?v=45', {type:'module'});
      worker.onmessage = ({data}) => {
        if (this.worker !== worker || !data) return;
        if (data.type === 'progress') {
          this.onStatus?.(data.percent === 100 ? 'Warming up…' : 'Loading voice · ' + data.percent + '%');
        } else if (data.type === 'ready') {
          clearTimeout(this.loading);
          this.ready = true;
          this.onStatus?.('Ready · names stay on this device');
        } else if (data.type === 'error' && data.id == null) this.endWorker(true);
        else if (this.pending && data.id === this.pending.id)
          this.pending.finish(data.type === 'audio' ? data : null);
      };
      worker.onerror = worker.onmessageerror = () => {
        if (this.worker === worker) this.endWorker(true);
      };
      this.loading = setTimeout(() => this.endWorker(true), 180000);
      worker.postMessage({type:'init'});
    } catch { this.endWorker(true); }
  }
  endWorker(failed = false) {
    clearTimeout(this.loading);
    this.ready = false;
    this.worker?.terminate();
    this.worker = null;
    this.pending?.finish(null);
    if (failed) this.onStatus?.('Names unavailable · using the recorded lines');
  }

  clip(line) {
    const id = DagTape.clips.get(line);
    if (!id) return null; // Only identifiers from our shipped script can be fetched.
    if (this.cache.has(id)) return this.cache.get(id);
    const load = async () => {
      const response = await fetch('assets/dag/' + id + '.mp3');
      if (!response.ok) return null;
      return this.context().decodeAudioData(await response.arrayBuffer());
    };
    const task = speechWait(load(), 3200).then(audio => {
      if (!audio?.duration && this.cache.get(id) === task) this.cache.delete(id);
      return audio;
    });
    this.cache.set(id, task);
    if (this.cache.size > 24) this.cache.delete(this.cache.keys().next().value);
    return task;
  }

  async generate(text, deadline) {
    const id = ++this.job;
    const result = await new Promise(resolve => {
      const finish = data => {
        if (this.pending?.id !== id) return;
        clearTimeout(timer);
        this.pending = null;
        if (!data) this.worker?.postMessage({type:'cancel', id});
        resolve(data);
      };
      const timer = setTimeout(() => finish(null), deadline);
      this.pending = {id, finish};
      try { this.worker.postMessage({type:'speak', id, text:DagTape.spoken(text)}); }
      catch { this.endWorker(true); }
    });
    if (!result?.audio?.length || result.rate !== 24000) return null;
    const samples = result.audio;
    const audio = this.context().createBuffer(1, samples.length, result.rate);
    let peak = 0, energy = 0;
    for (const v of samples) {
      peak = Math.max(peak, Math.abs(v));
      energy += v * v;
    }
    if (!(peak > .001)) return null;
    const scale = Math.min(.91 / peak, .115 / Math.sqrt(energy / samples.length));
    const out = audio.getChannelData(0);
    for (let i=0; i<samples.length; i++) out[i] = samples[i] * scale;
    return audio;
  }

  async speak(text, volume, started, cut) {
    const id = ++this.serial;
    const ctx = this.context();
    this.setVolume(volume);
    if (ctx.state !== 'running') await speechWait(ctx.resume(), 1000);
    if (id !== this.serial || ctx.state !== 'running') return;
    // The model is optional. Slow or blocked inference never postpones play.
    const fixed = DagTape.clips.has(text);
    const tape = this.clip(fixed ? text : cut);
    let audio = fixed || !this.ready ? await tape : await this.generate(text, 1800);
    if (id !== this.serial) return;
    let usedCut = false;
    if (!fixed && (!audio || !this.ready)) {
      audio = await tape;
      usedCut = true;
    } else if (fixed && !audio && this.ready) audio = await this.generate(text, 2000);
    if (id !== this.serial || !audio?.duration || ctx.state !== 'running') return;
    const duration = Math.ceil(audio.duration * 1000);
    const source = ctx.createBufferSource();
    source.buffer = audio;
    source.connect(this.gain);
    return new Promise(resolve => {
      const finish = () => {
        if (this.finish !== finish) return;
        this.finish = source.onended = null;
        clearTimeout(timer);
        try { source.stop(); } catch {}
        source.disconnect();
        resolve();
      };
      this.finish = source.onended = finish;
      const timer = setTimeout(finish, duration + 750);
      try { source.start(); } catch { finish(); return; }
      started(duration, usedCut);
    });
  }

  stop() {
    ++this.serial;
    this.pending?.finish(null);
    this.finish?.();
  }
}
