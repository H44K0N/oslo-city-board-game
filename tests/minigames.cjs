// node tests/minigames.cjs — play all four rent games on a virtual animation clock.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8');

function play(name, difficulty = 0.5) {
  let now = 0, frame, end, packet, countdown;
  const inputs = {};
  const listen = { addEventListener(k,f){ inputs[k]=f; }, removeEventListener(k){ delete inputs[k]; } };
  const noop = () => {};
  const canvas = () => {
    const ctx = {
      addColorStop:noop, createLinearGradient(){ return ctx; },
      fillText(text){ ctx.label = text; if (text === 'NOW!') ctx.go = true; },
      drawImage:noop, fillRect:noop,
      save:noop, restore:noop, translate:noop, rotate:noop, scale:noop
    };
    return { ...listen, getContext:() => ctx };
  };
  const scope = vm.createContext({
    performance:{ now:() => now }, window:listen, document:{ createElement:canvas },
    requestAnimationFrame(fn){ frame=fn; return 1; }, cancelAnimationFrame:noop,
    setTimeout(fn,ms){ end={at:now,delay:ms}; fn(); }
  });
  const {MINIGAMES,validChallengeFrame} = vm.runInContext(
    read('data') + '\n' + read('scenes') + '\n({MINIGAMES,validChallengeFrame})', scope);
  const opt = {d:difficulty, bg:['#111','#777'], sprite:'x', rand:() => 0.83};
  const viewer = canvas(), player = canvas();
  const watch = MINIGAMES[name](viewer, {...opt,watch:true});
  const run = MINIGAMES[name](player, {...opt,emit(data) {
    assert.ok(validChallengeFrame(name,data));
    packet = data;
    watch(viewer.getContext(),data);
    countdown = viewer.getContext().label;
    assert.equal(countdown,player.getContext().label,'identical spectator clock');
  }}, ok => { end.won=ok; });
  return {
    until(ms) {
      while (now < ms && !end) frame(now += Math.min(25,ms-now));
      return packet;
    },
    label:() => countdown,
    go:() => player.getContext().go,
    press(ms = 0) { now += ms; inputs.keydown({code:'Space',preventDefault:noop}); },
    done() { run.stop(); return end; }
  };
}

// The target moves through the same wobble curve at two thirds speed.
const needle = play('timing');
const [x] = needle.until(25);
const phase = 0.025 / 1.5;
assert.ok(Math.abs(x - phase*1.5*(1+0.55*Math.sin(phase*3.3)*Math.sin(phase*1.7+1))) < 1e-9);
needle.until(8025); assert.equal(needle.label(),'4.0s');
needle.until(12100); assert.ok(Math.abs(needle.done().at-12000)<=25);

// A fixed off-centre spawn lets us see the full wave and the last countdown.
const dodge = play('dodge',0);
assert.equal(dodge.until(325).length,4,'stretch the gaps between hazards');
assert.ok(dodge.until(625)[5]<50,'slow the falling objects');
dodge.until(7525); assert.equal(dodge.label(),'3.0s');
dodge.until(10600);
const escaped = dodge.done();
assert.ok(escaped.won && Math.abs(escaped.at-10500)<=25);

const mash = play('mash');
mash.until(5025); assert.equal(mash.label(),'1.0s');
for (let i=0;i<37;i++) mash.press();
assert.equal(mash.done().won,true,'original tap target still wins in the extra time');
const idle = play('mash');
idle.until(6100); assert.ok(Math.abs(idle.done().at-6000)<=25);

// At half difficulty the old response window was 240ms. Press right at
// the new boundary and again one millisecond too late.
for (const delay of [360,361]) {
  const reaction = play('reaction');
  for (let ms=25;ms<=4000 && !reaction.go();ms+=25) reaction.until(ms);
  assert.ok(reaction.go());
  assert.equal(reaction.label(),'Limit 360 ms');
  reaction.press(delay);
  assert.equal(reaction.done().won,delay===360);
}
console.log('Rent games passed for timed input, hazard speed and spectator clocks.');
