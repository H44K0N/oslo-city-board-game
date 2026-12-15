// Drive the production mouth, clip catalogue and playback engine without a browser.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const script = ['data','dag-stories','dag-lines','dag-voice','narrator']
  .map(file => fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8')).join('\n');
const tick = () => new Promise(resolve => setImmediate(resolve));
const requests = [], sources = [], workers = [], captions = [], talking = [], robots = [];
const timers = new Map();
let now = 0, getClip = url => ({ok:true, arrayBuffer: async () => ({url})});
async function advance(ms) {
  now += ms;
  for (const [cb, due] of timers) if (due <= now) { timers.delete(cb); cb(); }
  await tick();
}
class AudioContext {
  state = 'running';
  destination = {};
  createGain() { return {gain:{},connect(to){this.to=to;}}; }
  async decodeAudioData({url}) { return {url,duration:3}; }
  createBuffer(channels,length,rate) {
    const samples = new Float32Array(length);
    return {channels,rate,duration:length/rate,getChannelData:()=>samples};
  }
  createBufferSource() {
    return {
      connect(to) { this.to = to; },
      start() { sources.push(this); },
      stop() { this.stopped = true; },
      disconnect() { this.to = null; }
    };
  }
}
class Worker {
  constructor(url,opts) { workers.push(this); this.url=url; this.opts=opts; this.sent=[]; }
  postMessage(msg) { this.sent.push(msg); }
  terminate() { this.closed=true; }
  emit(type,id) {
    const audio = type === 'audio' ? new Float32Array(24000).fill(.5) : null;
    this.onmessage({data:{type,id,audio,rate:24000}});
  }
}
const speechSynthesis = {speak:msg=>robots.push(msg)};
const ctx = vm.createContext({
  window:{AudioContext,addEventListener(){},speechSynthesis}, Worker, speechSynthesis,
  SpeechSynthesisUtterance:class { constructor(msg){ robots.push(msg); } },
  Date:{now:()=>now}, setTimeout(cb,ms){timers.set(cb,now+ms);return cb;},
  clearTimeout:cb=>timers.delete(cb),
  fetch(url,...args) { requests.push([url,...args]); return getClip(url); }
});
const {NarratorMouth,DagTape,DAG_SAMPLES,DAG_CUTS} = vm.runInContext(
  script + '\n({NarratorMouth,DagTape,DAG_SAMPLES,DAG_CUTS})',ctx);
const mouth = new NarratorMouth(text=>captions.push(text));
mouth.onTalking = value=>talking.push(value);
const voice = mouth.backend, [primary,other,preview] = DAG_SAMPLES, cut = DAG_CUTS.paid[0];
const url = text => 'assets/dag/'+DagTape.clips.get(text)+'.mp3';
const named = 'Haakon paid Nima 4000 kr.', cue = {speech:named,cut,plainCaption:'Rent paid. '+cut};
const last = () => sources.at(-1);
async function finish() {
  assert.ok(mouth.talking);
  last().onended();
  await tick();
}

(async()=>{
  mouth.volume=.4;
  mouth.push(primary,1,{speech:primary,cut,plainCaption:cut});
  await tick();
  assert.deepEqual(requests,[[url(primary)]]);
  assert.deepEqual(captions,[primary]);
  assert.equal(last().buffer.url,url(primary));
  assert.equal(last().to.gain.value,.4);
  assert.equal(last().to.to,voice.context().destination);
  assert.equal(workers.length,0);
  await finish();
  assert.deepEqual(talking,[true,false]);
  assert.equal(last().to,null);
  mouth.push(primary);
  await tick();
  assert.equal(requests.length,1,'decoded clips are reused');
  await finish();

  // No opt-in. Dynamic speech must use the scripted cut or stay silent.
  mouth.push(named,1,cue);
  await tick();
  assert.equal(last().buffer.url,url(cut));
  assert.deepEqual(captions.slice(2),[cue.plainCaption]);
  await finish();
  mouth.push(named,1,{speech:named,cut:'untrusted-cut.mp3'});
  await tick();
  assert.equal(mouth.busy,false);
  assert.deepEqual(requests,[[url(primary)],[url(cut)]]);
  const normal = getClip;
  getClip = () => ({ok:false});
  mouth.push(other);
  await tick();
  assert.equal(mouth.busy,false);
  assert.equal(captions.at(-1),other);
  assert.equal(sources.length,3);
  let release;
  getClip = () => new Promise(resolve=>{release=resolve;});
  mouth.push(other);
  mouth.handoff();
  release(normal(url(other)));
  await tick();
  assert.equal(sources.length,3,'late fetch cannot resume an old turn');
  getClip=normal;
  mouth.push(other);
  mouth.push(preview);
  await tick();
  await advance(2400);
  await finish();
  assert.equal(sources.length,4,'stale queued commentary is skipped');
  assert.equal(mouth.busy,false);

  voice.enableNames(true);
  const worker=workers[0];
  assert.equal(worker.opts.type,'module');
  assert.equal(worker.sent[0].type,'init');
  worker.emit('ready');
  mouth.push(primary);
  await tick();
  assert.equal(worker.sent.length,1,'a recording takes precedence over inference');
  await finish();
  const speakName=()=>{
    mouth.push(named,1,cue);
    const msg=worker.sent.at(-1);
    assert.equal(msg.type,'speak');
    assert.equal(msg.text,'Hawkon paid Neema 4,000 kroner.');
    return msg.id;
  };
  const id=speakName();
  worker.emit('audio',id);
  await tick();
  assert.equal(last().buffer.rate,24000);
  assert.equal(last().buffer.channels,1);
  assert.ok(Math.abs(last().buffer.getChannelData(0)[0]-.115)<.001);
  assert.equal(captions.at(-1),named);
  await finish();
  worker.emit('error',speakName());
  await tick();
  assert.equal(last().buffer.url,url(cut));
  assert.equal(captions.at(-1),cue.plainCaption);
  await finish();
  const expired=speakName();
  await advance(1800);
  assert.equal(worker.sent.at(-1).type,'cancel');
  assert.equal(last().buffer.url,url(cut));
  await finish();
  const stopped=speakName();
  mouth.stop();
  assert.equal(worker.sent.at(-1).id,stopped);
  assert.equal(worker.sent.at(-1).type,'cancel');
  const count=sources.length;
  worker.emit('audio',expired);
  worker.emit('audio',stopped);
  await tick();
  assert.equal(sources.length,count,'discard late answers after cancellation');
  worker.emit('error');
  assert.ok(worker.closed && !voice.ready);

  mouth.push(primary);
  await tick();
  mouth.setMuted(true);
  assert.ok(last().stopped && !mouth.busy && !mouth.talking);
  mouth.push(other);
  await tick();
  assert.equal(captions.at(-1),other);
  assert.equal(sources.length,count+1);
  mouth.volume=0;
  mouth.preview(preview);
  mouth.push(primary,3);
  await tick();
  assert.equal(last().buffer.url,url(preview));
  assert.ok(last().to.gain.value>0);
  await finish();
  assert.ok(mouth.muted && !mouth.previewing && !mouth.busy);
  assert.equal(mouth.volume,0);
  assert.deepEqual(requests,[[url(primary)],[url(cut)],[url(other)],[url(other)],[url(preview)]],
    'only known static clips are fetched, with no names or payloads');
  assert.equal(timers.size,0);
  assert.deepEqual(robots,[]);
  console.log('Due-Dag playback, captions, local names, privacy, cancellation and preview passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
