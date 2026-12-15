// node tests/dag.cjs — replay actual host gestures and listen to the spoken
// portion of the room packet independently of its longer on-screen caption.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const code = ['data', 'districts', 'dag-stories', 'dag-lines', 'dag-memory', 'dag-voice', 'narrator', 'engine'].map(name =>
  fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8')).join('\n');

function play(destination, test, owned = false) {
  let now = 1700000000000;
  const timers = new Set(), cues = [], dice = [];
  const context = vm.createContext({
    window: {}, Date: { now: () => now },
    Math: Object.assign(Object.create(Math), { random: () => dice.shift() ?? .999 }),
    setTimeout(fn, delay) {
      const task = { fn, at: now + delay };
      timers.add(task);
      return task;
    },
    clearTimeout(task) { timers.delete(task); }
  });
  const { Game, SQUARES } = vm.runInContext(code + '\n({Game,SQUARES})', context);
  function advance(ms) {
    assert(ms >= 0);
    const end = now + ms;
    for (let n = 0; n < 100; n++) {
      const next = [...timers].sort((a,b) => a.at - b.at)[0];
      if (!next || next.at > end) { now = end; return; }
      timers.delete(next);
      now = next.at;
      next.fn();
    }
    assert.fail('Host timer loop');
  }
  const game = new Game({
    onChange() {},
    onSay(caption, priority, cue) {
      // A missing cue means legacy clients would speak the entire caption.
      cues.push({ caption, speech: cue?.speech ?? caption, tier: cue?.tier, highlight: cue?.highlight });
    }
  });
  for (const id of ['Nima','Haakon']) game.addPlayer({ id, name: id });
  game.hostId = 'Nima';
  game.start({ minutes: 0 });
  assert.equal(game.cur.id,'Nima');
  cues.length = 0;
  const s = game.s, lot = SQUARES.find(q => q.name === destination);
  if (owned) s.props[lot.idx] = { owner: game.cur.id, level: 0, paid: lot.price };
  game.cur.pos = (lot.idx - 9 + SQUARES.length) % SQUARES.length;
  dice.push(.55, .75); // 4 + 5
  game.act('Nima', {type:'roll'});
  assert.equal(game.cur.pos, lot.idx);
  assert.equal(cues.length, 0, 'no spoilers during dice or travel');
  advance(s.readyAt - now + 500);
  const spoken = () => cues.filter(cue => cue.speech);
  test({ game, lot, advance, spoken, untilDeadline: () => advance(s.deadline - now) });
  game.dispose();
  assert.equal(timers.size, 0, 'no pending room narration');
}

play('Torggata', ({ game, lot, spoken, untilDeadline }) => {
  game.act('Nima', {type:'buy'});
  assert.equal(game.s.props[lot.idx].owner, 'Nima');
  untilDeadline();
  assert.equal(game.cur.id, 'Haakon');
  assert.deepEqual(spoken().map(cue => cue.speech), ['Torggata. I taught swimming here. Now I recommend the pork.']);
  assert.match(spoken()[0].caption, /1\s?500/);
  assert.equal(spoken()[0].highlight, true);
});

// A rival who wins above asking did not decline the original offer.
for (const [winner, premium] of [['Haakon',-500],['Haakon',500],['Nima',500]]) {
  play('Torggata', ({ game, lot, advance, spoken, untilDeadline }) => {
    game.act('Nima', {type:'skip'});
    const other = winner === 'Nima' ? 'Haakon' : 'Nima';
    const price = lot.price + premium;
    for (const [i, id] of [other,winner,other,winner].entries()) {
      // Space bids beyond the old voice throttle so it cannot mask a regression.
      advance(3200);
      const amount = price - (3-i)*200;
      game.act(id, {type:'bid', id:game.s.auction.id, amount});
      assert.equal(game.s.auction.bid, amount);
      assert.deepEqual(spoken().map(cue => cue.speech), ['Torggata. I taught swimming here. Now I recommend the pork.']);
    }
    untilDeadline();
    assert.equal(game.s.props[lot.idx].owner, winner);
    untilDeadline();
    assert.equal(spoken().length, 2, 'one landing and one auction result');
    const result = spoken()[1];
    assert(result.caption.includes(winner));
    assert.equal(result.highlight, true);
    if (winner === 'Nima') assert.match(result.speech, /passed at 1500.*paid 2000/i);
    else assert.doesNotMatch(result.speech, /passed at/i);
    // Recent jokes are eligible for inclusion in the next model prompt.
    assert.doesNotMatch(game.brain.recent.join(' '), /Nima|Haakon/i);
  });
}

play('Brugata', ({ game, spoken, untilDeadline }) => {
  game.act('Nima', {type:'buy'});
  untilDeadline();
  const joke = spoken().filter(cue => /bathroom/i.test(cue.speech));
  assert.equal(joke.length, 1);
  assert.match(joke[0].speech, /shar.*bathroom.*me/i);
  assert.equal(joke[0].tier, 0);
  const save=game.snapshot();
  assert.deepEqual([...save.dagSpecials],[0]);
  game.restore(save);
  assert.ok(game.brain.specials.has(0));
});
for (const [stop, tier, line] of [['Majorstuen',1,/own bathroom/i],['Barcode',2,/Have we met\?/i]]) {
  play(stop, ({ spoken }) => {
    assert.equal(spoken().length, 1);
    assert.match(spoken()[0].speech, line);
    assert.equal(spoken()[0].tier, tier);
  });
}
play('Torggata', ({ spoken, untilDeadline }) => {
  untilDeadline();
  assert.equal(spoken().length, 0, 'own street stays quiet');
}, true);
// Two people watching the same action can choose different speech. Camera
// following is deliberately independent of the listening preference.
const app=fs.readFileSync(path.join(__dirname,'../js/app.js'),'utf8').replace(/\ninit\(\);\s*$/,'');
for (const [legacy,mode] of [[undefined,'highlights'],[false,'mine'],[true,'all']]) {
  const voice=[],captions=[],dom=new Map();
  const node=id=>{
    if(!dom.has(id))dom.set(id,{id,children:[],classList:{toggle(){},remove(){}},setAttribute(k,v){this[k]=v}});
    return dom.get(id);
  };
  const buttons=node('voiceSamples').children=['testVoice','major','barcode'].map(node);
  const env=vm.createContext({
    URLSearchParams,clearTimeout,location:{search:''},document:{getElementById:node},
    makeSound:()=>({}),roomSession:{read:()=>({vol:.7,muted:false,subs:true,otherVoice:legacy}),write(){}},
    addEventListener(){},Director:{isLocal:s=>s.turn===0},window:{addEventListener(){}}
  });
  const {App,prefs,hearTable,soundOptions,DAG_SAMPLES}=vm.runInContext(code+'\n'+app+`
    App.S={phase:'playing',turn:1};
    App.mouth=new NarratorMouth(text=>record(text));
    ({App,prefs,hearTable,soundOptions,DAG_SAMPLES})`,env);
  env.record=text=>captions.push(text);
  App.mouth.backend.speak=(text,vol,started)=>{voice.push(text);started();return new Promise(()=>{})};
  soundOptions();assert.equal(prefs.narration,mode);
  hearTable('Nima lands on Barcode.',3,{speech:'Barcode.',tier:2,highlight:false});
  assert.equal(voice.length,mode==='all'?1:0);
  hearTable('A major result.',3,{speech:'Sold.',tier:2,highlight:true});
  assert.equal(voice.length,mode==='mine'?0:mode==='all'?2:1);
  assert.equal(captions.length,2);
  App.S.turn=0;
  hearTable('Your turn.',3,{speech:'Bislett.',tier:1,highlight:false});
  assert.equal(voice.at(-1),'Bislett.');
  node('btnMute').onclick();assert.ok(prefs.muted);
  const previous=voice.length;
  buttons.forEach((button,i)=>{
    button.onclick();
    assert.ok(node('voiceQuote').textContent.includes(DAG_SAMPLES[i]));
    assert.equal(button['aria-pressed'],'true');
    assert.ok(App.mouth.previewing && App.mouth.muted && prefs.muted);
  });
  assert.equal(voice.length,previous+3);assert.equal(captions.length,3);
  App.mouth.stop();
}
console.log('Due-Dag passed short landings, ownership, four-bid auctions, privacy, three tiers, voice previews and listener preferences.');
