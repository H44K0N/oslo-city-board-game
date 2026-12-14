// Runs the meSpeak robot voice off the main thread so speech never stutters the game.
importScripts('mespeak.bundle.js');
self.onmessage = (e) => {
  const { id, text, opts } = e.data;
  let buf = null;
  try { const a = meSpeak.speak(text, Object.assign({ rawdata: 'array' }, opts)); if (a) buf = new Uint8Array(a).buffer; } catch (err) {}
  self.postMessage({ id, buf }, buf ? [buf] : []);
};
