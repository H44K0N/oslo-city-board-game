// Synthesized locally. Only enable(true), called from a user gesture, can start audio.
function makeSound() {
  let ctx, bus, noise, foot = 0;
  function enable(on) {
    if (!on) {
      // A fresh bus on unmute keeps old queued cues silent.
      if (bus) bus.gain.setTargetAtTime(0, ctx.currentTime, .005);
      bus = null;
      return false;
    }
    try {
      if (!ctx || ctx.state === 'closed') {
        bus = null;
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return false;
        ctx = new Audio();
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (!bus) {
        bus = ctx.createGain();
        bus.gain.value = .4;
        bus.connect(ctx.destination);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      return true;
    } catch (_) { bus = null; return false; }
  }

  function play(event, parameter = 0) {
    if (!bus || ctx.state === 'closed') return;
    const now = ctx.currentTime + .004;
    // Tap the noise buffer at a different offset for each little impact.
    function voice(at, hz, duration, level, type = 'sine', end = hz) {
      const t = now + at, gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(level, t + .003);
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
      gain.connect(bus);
      let src;
      if (type === 'noise') {
        src = ctx.createBufferSource();
        src.buffer = noise;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = hz;
        filter.Q.value = 1.2;
        src.connect(filter).connect(gain);
        src.start(t, Math.random() * .7);
      } else {
        src = ctx.createOscillator();
        src.type = type;
        src.frequency.setValueAtTime(hz, t);
        if (end !== hz) src.frequency.exponentialRampToValueAtTime(end, t + duration * .55);
        src.connect(gain);
        src.start(t);
      }
      src.stop(t + duration + .004);
    }
    function bell(t, hz, amp, length) {
      voice(t, hz, length, amp);
      voice(t, hz * 2.71, length * .45, amp * .33);
      voice(t, hz * 1.006, length * .85, amp * .4);
    }
    switch (event) {
      case 'roll':
        [0,.056,.113,.19,.285,.36,.42,.49,.548,.59,.624,.65].forEach((t,i) => {
          const f = 480 + Math.random() * 370, a = .27 - i * .013;
          voice(t, f, .084, a, 'triangle', f * .78);
          voice(t + .002, f * 3, .05, a * 1.65, 'noise');
        });
        break;
      case 'step': {
        const f = (foot++ % 2 ? 183 : 158) + Math.random() * 15;
        voice(0, f, .13, .17, 'sine', 75);
        voice(.012, f * 7, .095, .105, 'noise');
        break;
      }
      case 'land':
        voice(0, 392, .19, .26, 'triangle');
        bell(.084, 587, .19, .32);
        break;
      case 'buy':
        voice(0, 1150, .12, .29, 'noise');
        voice(.056, 250, .11, .21, 'triangle', 105);
        bell(.09, 1320, .22, .57);
        bell(.187, 1760, .13, .43);
        bell(.264, 2093, .083, .32);
        break;
      case 'rent':
        [349,262].forEach((f,i) => {
          voice(i * .23, f, .43 + i * .2, .32, 'triangle', f * (i ? .65 : .83));
          voice(i * .23, f * 2, .22, .067, 'sine', f * 1.78);
        });
        break;
      case 'lap':
      case 'win': {
        const notes = event === 'lap' ? [523,659,784,1047] : [392,523,659,784,1047,988,1319];
        notes.forEach((f,i) => bell(i * .097, f, .14, i === notes.length - 1 ? .91 : .32));
        break;
      }
      case 'tram':
        bell(0, 758, .075, .95);
        bell(.25, 761, .061, .98);
        break;
      case 'click':
        voice(0, 645, .06, .18, 'triangle', 385);
        voice(0, 2330, .035, .12, 'noise');
        break;
    }
  }
  return { enable, play };
}
