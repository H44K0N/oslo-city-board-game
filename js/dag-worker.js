// One local speaker, matched to the recordings built by tools/dag-record.mjs.
// Only the runtime, voice weights and model are fetched. Dialogue stays here.
'use strict';
let speaker, loading = false, active = null, pending = null;
const settings = {voice:'bm_george', speed:1.035};

async function render(model, text) {
  const result = await model.generate(text, settings);
  const audio = result.audio, rate = result.sampling_rate ?? 24000;
  if (rate !== 24000 || !(audio instanceof Float32Array) || audio.length < rate * .1 ||
      !audio.every(Number.isFinite) || !audio.some(v => Math.abs(v) > .001)) {
    throw new Error('Invalid voice output');
  }
  return audio;
}

async function init() {
  if (loading || speaker) return;
  loading = true;
  let progress = -1;
  try {
    const {KokoroTTS} = await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js')
      .catch(() => import('https://unpkg.com/kokoro-js@1.2.1/dist/kokoro.web.js'));
    const model = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
      dtype:'q8', device:'wasm',
      progress_callback(p) {
        if (p.status !== 'progress' || !p.file?.endsWith('.onnx')) return;
        const percent = Math.min(100, Math.max(0, Math.floor(p.progress ?? 100 * p.loaded / p.total)));
        if (Number.isFinite(percent) && percent > progress) {
          progress = percent;
          self.postMessage({type:'progress', percent});
        }
      }
    });
    // The first inference also loads the particular speaker's voice data.
    await render(model, 'Good evening.');
    speaker = model;
    self.postMessage({type:'ready'});
  } catch {
    pending = null;
    self.postMessage({type:'error'});
  } finally {
    loading = false;
  }
  pump();
}

async function pump() {
  if (!speaker || active) return;
  while (pending) {
    active = pending;
    pending = null;
    const {id, text} = active;
    try {
      const rendered = await render(speaker, text);
      // WASM can hold the worker thread until inference finishes. Let any
      // cancellation received during that time run before transferring PCM.
      await new Promise(done => setTimeout(done, 0));
      if (!active.cancelled) {
        const audio = rendered.slice();
        self.postMessage({type:'audio', id, audio, rate:24000}, [audio.buffer]);
      }
    } catch {
      if (!active.cancelled) self.postMessage({type:'error', id});
    }
    active = null;
  }
}

self.onmessage = ({data}) => {
  const {type, id, text} = data || {};
  if (type === 'init') return init();
  if (type === 'cancel') {
    if (pending && pending.id === id) pending = null;
    if (active && active.id === id) active.cancelled = true;
  }
  if (type !== 'speak') return;
  if (typeof text !== 'string' || !text.trim() || text.length > 400) {
    self.postMessage({type:'error', id});
    return;
  }
  // Never race two inferences or play a backlog after a long turn.
  if (active) active.cancelled = true;
  pending = {id, text};
  if (speaker) pump();
  else init();
};
