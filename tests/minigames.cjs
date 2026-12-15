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

// Rent games run at full speed (MG_RULES in js/data.js); only decision windows use RESPONSE_SCALE.
const needle = play('timing');
const [x] = needle.until(25);
assert.ok(Math.abs(x - 0.025*1.5*(1+0.55*Math.sin(0.025*3.3)*Math.sin(0.025*1.7+1))) < 1e-9);
needle.until(4025); assert.equal(needle.label(),'4.0s');
needle.until(8100); assert.ok(Math.abs(needle.done().at-8000)<=25);

// A fixed off-centre spawn never reaches the player, so the full 10 seconds run out.
const dodge = play('dodge',0);
assert.ok(dodge.until(325).length>4,'hazards spawn at full speed');
dodge.until(7025); assert.equal(dodge.label(),'3.0s');
dodge.until(10100);
const escaped = dodge.done();
assert.ok(escaped.won && Math.abs(escaped.at-10000)<=25);

// Mash: Space only, 18 + 22 x difficulty presses in 4 seconds, and presses
// closer than 45 ms apart do not count.
const mash = play('mash');
mash.until(3025); assert.equal(mash.label(),'1.0s');
for (let i=0;i<29;i++) mash.press(60);
assert.equal(mash.done().won,true,'29 steady presses win at half difficulty');
const drum = play('mash');
drum.until(100);
for (let i=0;i<29;i++) drum.press(10);
drum.until(4600);
assert.equal(drum.done().won,false,'inhumanly fast presses are ignored');
const idle = play('mash');
idle.until(4100); assert.ok(Math.abs(idle.done().at-4000)<=25);

// At half difficulty the limit is 258 ms. Press right at it and one millisecond late.
for (const delay of [258,259]) {
  const reaction = play('reaction');
  for (let ms=25;ms<=4000 && !reaction.go();ms+=25) reaction.until(ms);
  assert.ok(reaction.go());
  assert.equal(reaction.label(),'Limit 258 ms');
  reaction.press(delay);
  assert.equal(reaction.done().won,delay===258);
}
console.log('Rent games passed for timed input, hazard speed and spectator clocks.');
