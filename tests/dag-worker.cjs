// Exercise the speech worker protocol without installing a model in Node.
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname,'../js/dag-worker.js'),'utf8');
const packets = [], imports = [], calls = [], jobs = [], self = {
  postMessage(data, transfer = []) {
    packets.push(structuredClone(data, {transfer}));
  }
};
const emit = (type, id, text) => self.onmessage({data:{type,id,text}});
const tick = () => new Promise(resolve => setImmediate(resolve));
const pcm = () => ({audio:new Float32Array(7000).fill(.23), sampling_rate:24000});
let loadCount = 0;
const model = {
  generate(text, options) {
    assert.equal(options.voice,'bm_george');
    assert.equal(options.speed,1.035);
    calls.push(text);
    if (text === 'Good evening.') return loadCount === 1 ? {audio:new Float32Array(7000)} : pcm();
    return new Promise(resolve => jobs.push(resolve));
  }
};
const KokoroTTS = {
  from_pretrained(name, {dtype, device, progress_callback:progress}) {
    loadCount++;
    assert.equal(name,'onnx-community/Kokoro-82M-v1.0-ONNX');
    assert.equal(dtype,'q8');assert.equal(device,'wasm');
    progress({status:'progress',file:'tokenizer.json',progress:95});
    for (const n of [21,21.1,99.8,100]) progress({status:'progress',file:'onnx/model_quantized.onnx',progress:n});
    return model;
  }
};
const getModule = async url => {
  imports.push(url);
  if (url.startsWith('https://cdn.jsdelivr.net/')) throw Error('Mirror unavailable');
  return {KokoroTTS};
};
vm.runInNewContext(source.replaceAll('import(', 'getModule('), {self,getModule,Float32Array,setTimeout:setImmediate});

(async()=>{
  await emit('init');
  assert.deepEqual(packets.map(p=>p.percent??p.type),[21,99,100,'error'],'silent warmup must not unlock speech');
  const retry = emit('init');
  emit('init');
  emit('speak',1,'Drop this.');
  emit('speak',2,'Keep this.');
  await retry;
  assert.equal(loadCount,2);
  assert.equal(imports.length,4);
  assert.ok(imports.every(url=>url.endsWith('/kokoro-js@1.2.1/dist/kokoro.web.js')));
  assert.equal(packets.at(-1).type,'ready');
  assert.deepEqual(calls,['Good evening.','Good evening.','Keep this.']);
  emit('speak',3,'Stale.');
  emit('speak',4,'Final.');
  assert.equal(jobs.length,1);
  jobs.shift()(pcm());
  await tick();await tick();
  assert.equal(calls.at(-1),'Final.');
  assert.equal(jobs.length,1);
  const output=pcm();
  jobs.shift()(output);
  await tick();await tick();
  const result = packets.at(-1);
  assert.equal(result.id,4);
  assert.equal(result.rate,24000);
  assert.deepEqual(result.audio,output.audio);
  assert.equal(output.audio.length,7000,'keep the model buffer intact');
  emit('speak',5,'Cancelled.');
  emit('cancel',5);
  emit('speak',6,'Cancelled too.');
  emit('cancel',6);
  jobs.shift()(pcm());
  await tick();await tick();
  assert.equal(jobs.length,0);
  assert.deepEqual(packets.filter(p=>p.type==='audio').map(p=>p.id),[4]);
  emit('speak',7,'Invalid audio.');
  const bad=pcm();bad.audio[20]=NaN;
  jobs.shift()(bad);await tick();
  assert.deepEqual(packets.at(-1),{type:'error',id:7});
  assert.ok(packets.every(p=>!('text' in p)));
  console.log('Due-Dag worker passed warmup, retry, progress filtering, latest-only synthesis, cancellation, PCM and error checks.');
})().catch(e=>{console.error(e);process.exitCode=1});
