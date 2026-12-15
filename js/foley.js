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
      case 'paper':
        voice(0, 1400, .2, .17, 'noise', 4200);
        voice(.11, 2900, .19, .09, 'noise', 870);
        voice(.23, 154, .09, .17, 'triangle', 60);
        break;
      case 'stamp':
        voice(0, 196, .105, .27, 'triangle', 56);
        voice(.015, 860, .088, .23, 'noise');
        bell(.124, 831, .092, .3);
        break;
      case 'roll':
        // The animation supplies impacts to match each die's flight.
        [0,.042,.081,.19,.24,.28].forEach((t,i) => {
          const f = 510 + Math.random() * 340;
          voice(t, f, .066, .105, 'triangle', f * .78);
          voice(t + .002, f * 3, .056, .165, 'noise');
        });
        [0,1,2,3].forEach(i=>voice(.31+.032*i,550+360*i,.095,.12+.05*i,'noise'));
        break;
      case 'diceTap': {
        const a = Math.min(1,Math.max(.1,Number(parameter)||.65)), f = 440 + Math.random()*180;
        voice(0,f,.092,.28*a,'triangle',f*.69);
        voice(.002,3.2*f,.049,.56*a,'noise');
        voice(.003,196,.132,.22*a,'sine',128);
        break;
      }
      case 'diceTotal':
        bell(0,440,.12,.4);
        bell(.087,659,.14,.62);
        break;
      case 'cash': {
        // One cue per settlement. Match the papery flicks to the departures
        // and the drawer to the last incoming note. The deed has its own stamp.
        const {kind,ms=740,count=1,gap=100,amount=0}=parameter;
        const t=ms/1000,weight=Math.min(1,Math.sqrt(amount/4000));
        if(kind==='rent')voice(0,1035,.12,.115);
        const flicks=Math.min(5,count);
        for(let i=0;i<flicks;i++){
          const at=.015+i*gap/1000;
          voice(at,2300+i*260,.12,.145,'noise');
          voice(at+.04,590,.078,.08,'noise');
        }
        if(kind==='receive'){
          voice(t-.08,330,.11,.16,'noise');
          voice(t,185,.14,.24,'triangle',73);
          bell(t+.02,1175,.13,.39);
          bell(t+.095,1568,.078,.45);
        }else if(kind!=='buy'){
          voice(t-.08,198,.16,.21,'triangle',84);
          voice(t,126,.22+weight*.1,.10+weight*.11,'sine',61);
          voice(t+.02,764,.115,.09+weight*.07,'noise');
        }
        break;
      }
      case 'siren':
        voice(0,550,.38,.13,'triangle',855);
        voice(.22,855,.36,.14,'triangle',550);
        voice(.44,550,.43,.12,'triangle',866);
        break;
      case 'gavel':
        [0,.077].forEach((t,i)=>{
          const a = i ? .3 : 1;
          voice(t,760,.074,.66*a,'noise');
          voice(t,293,.146,.32*a,'triangle',158);
          voice(t,112,.35,.46*a,'sine',73);
        });
        break;
      case 'cell':
        voice(0,138,.31,.43,'sine',69);
        voice(0,622,.193,.46,'noise');
        [436,690,980].forEach((f,i)=>bell(.018*i,f,.108,.58));
        [.12,.19,.225,.33].forEach((t,i)=>voice(t,2420-i*87,.083,.39-i*.077,'noise'));
        break;
      case 'tally':
        voice(0,470,.095,.37,'noise');
        voice(.006,188,.185,.24,'triangle',82);
        voice(.057,1115,.096,.14,'noise');
        break;
      case 'step': {
        const f = (foot++ % 2 ? 183 : 158) + Math.random() * 15;
        voice(0, f, .13, .17, 'sine', 75);
        voice(.012, f * 7, .095, .105, 'noise');
        break;
      }
      case 'myTurn':
        bell(0, 659, .13, .21);
        bell(.132, 988, .14, .36);
        break;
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
