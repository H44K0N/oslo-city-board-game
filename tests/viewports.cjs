'use strict';
// node tests/viewports.cjs. Three desktop clients on one local room channel.
// No WebRTC, credentials, external server or npm dependencies.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const browser = [process.env.CHROME_BIN,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(file => file && fs.existsSync(file));
if (!browser) throw Error('Set CHROME_BIN to your installed Chromium, Chrome or Edge executable');

function setup() {
  const role = new URLSearchParams(location.search).get('role');
  window.report = (event, value) => parent.postMessage({ role, event, value }, '*');
  addEventListener('error', e => report('error', e.error?.stack || e.message));
  addEventListener('unhandledrejection', e => report('error', String(e.reason)));
  // Give each tab regular render ticks on Chromium's virtual clock.
  window.requestAnimationFrame = fn => setTimeout(() => fn(performance.now()), 70);
  window.cancelAnimationFrame = clearTimeout;
}

function exercise() {
  const name = new URLSearchParams(location.search).get('role');
  const host = name === 'Ada', guest = name === 'Bo', independent = name === 'Cy';
  const query = selector => document.querySelector(selector);
  const seat = who => App.S?.players.find(p => p.name === who);
  const visible = el => !!(el?.getClientRects().length && el.offsetHeight && getComputedStyle(el).visibility === 'visible');
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const key = k => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: 'Key' + k.toUpperCase() }));
  const action = re => [...document.querySelectorAll('#actions button')].find(el => re.test(el.textContent));
  function expect(ok, message) {
    if (!ok) throw Error(message + ' ' + JSON.stringify([App.S?.rollSeq, App.S?.decision, App.animating,
      query('#controls')?.innerText, query('#err')?.textContent]));
  }
  async function wait(label, test, max = 8500) {
    const start = Date.now();
    while (!test()) {
      expect(Date.now() - start < max, 'Timeout waiting for ' + label);
      await pause(40);
    }
  }
  function click(el) {
    expect(visible(el) && !el.disabled, 'Missing control ' + (el?.id || el?.textContent));
    const r = el.getBoundingClientRect(), target = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    expect(el.contains(target), 'Blocked control ' + el.id + ' by ' + target?.id);
    el.click();
  }
  // Do not let a faster tab start the next decision before all clients are ready.
  function sync(label) {
    return new Promise(resolve => {
      function release(e) {
        if (e.source !== parent || e.data?.release !== label) return;
        removeEventListener('message', release);
        resolve();
      }
      addEventListener('message', release);
      report('ready', label);
    });
  }
  async function connect() {
    App.mouth.setMuted(true);
    query('#name').value = name;
    if (!host) query('#btnJoin').click();
    else {
      query('#btnCreate').click();
      await wait('local lobby', () => App.S?.phase === 'lobby');
      report('Bo', App.code);
      await wait('Bo joining', () => seat('Bo'));
      report('Cy', App.code);
      await wait('Cy joining', () => seat('Cy'));
      // Seed positions, titles and the next two rolls only. Purchases, card
      // effects, timers and guest commands go through the real host.
      const game = App.game, roll = game._roll;
      game.P(seat('Bo').id).pos = 5;
      game.P(seat('Cy').id).pos = 20;
      game.s.props[1] = { owner: seat('Bo').id, level: 0 };
      game.s.props[3] = { owner: seat('Cy').id, level: 0 };
      game.tipDeck = [TIPS.findIndex(c => c.title === 'Liquid assets')];
      game._roll = function(...args) {
        const random = Math.random, dice = this.s.rollSeq ? [2, 3] : [2, 4];
        Math.random = () => dice.length ? (dice.shift() - .5) / 6 : random();
        try { return roll.apply(this, args); } finally { Math.random = random; }
      };
      const random = Math.random;
      try { Math.random = () => .999; query('#btnStart').click(); } finally { Math.random = random; }
    }
    await wait('match', () => App.S?.phase === 'playing');
    expect(App.net instanceof LocalTransport && seat(name).id === App.myId, 'Wrong transport or seat');
    expect(App.S.players.map(p => p.name).join() === 'Ada,Bo,Cy', 'Unexpected player order');
  }

  function checkRoll(who) {
    const local = who === name;
    expect(Director.isLocal() === local && !Director.watching, 'Camera mode leaked between players');
    expect(query('#controls').dataset.view === (local ? 'mine' : 'remote'), 'Wrong turn mode');
    expect(query('#heads .head.active')?.dataset.id === seat(who).id, 'Wrong active portrait');
    expect(visible(action(/roll/i)) === local && visible(query('#throwGuide')) === local, 'Wrong dice controls');
    if (!local) {
      expect(visible(query('#watch')) && visible(query('#turnInfo')) && query('#turnInfo').textContent.includes(who), 'Missing remote player or watch control');
    }
  }

  // Compare fixed world landmarks, not pixels. Trams, pedestrians and dice
  // should keep moving without altering any other player's camera projection.
  const landmarks = () => [-1, 0, 1].flatMap(offset => OsloCity.project(seat(name).pos + offset).slice(0, 2));
  const drift = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  const seenWalking = new Set();
  let fixed, peak = 0;
  const render = OsloCity.render;
  OsloCity.render = (s, view) => {
    render(s, view);
    if (fixed) peak = Math.max(peak, drift(fixed, landmarks()));
    if (view.walk && App.S.travel) {
      const t = App.S.travel, u = view.positions?.[t.id];
      if (u > t.from && u < t.legs[0].to) seenWalking.add(t.seq);
    }
  };
  async function play() {
    await connect();
    checkRoll('Ada');
    if (independent) {
      // A private intermediate zoom should remain private even as control moves.
      query('#zoom').value = '73';
      query('#zoom').dispatchEvent(new Event('input', { bubbles: true }));
      key('h');
      click(query('#deedBook .selectDeed'));
      expect(visible(query('#inspect')) && App.inspectIdx === 3, 'Failed to inspect own deed');
    }
    await pause(2800);
    if (!host) fixed = landmarks();
    await sync('first turn');
    if (host) click(action(/roll/i));
    await wait('host throw', () => App.S.rollSeq === 1 && App.animating);
    await pause(330);
    expect(visible(query('#dice')) === host, 'Full dice on the wrong screen');
    if (!host) {
      expect(visible(query('#turnInfo')) && query('#turnInfo').textContent.includes('Ada'), 'Unidentified remote throw');
      expect(!visible(query('#smallRoll')), 'Remote result leaked before dice landed');
    }
    if (guest) {
      key('h');
      expect(visible(query('#deedShelf')) && /Brugata/.test(query('#deedBook').textContent), 'Hand locked during remote throw');
    }
    if (independent) {
      await wait('compact dice', () => visible(query('#smallRoll')), ROLL_MS);
      expect(query('#smallRoll').getAttribute('aria-label') === '2 + 4 = 6', 'Remote dice differ from host');
      expect(query('#context').textContent.includes('Tøyen'), 'Remote destination missing');
    }
    await wait('first arrival', () => !App.animating && App.S.offer === 6);
    expect(seenWalking.has(1), 'Remote pawn did not walk');
    if (guest) expect(visible(query('#deedShelf')), 'Movement closed the guest hand');
    await sync('offer');
    if (host) click(action(/buy/i));
    await wait('purchase', () => App.S.props[6]?.owner === seat('Ada').id);
    if (guest) {
      expect(visible(query('#deedShelf')) && !/Tøyen/.test(query('#deedBook').textContent), 'Purchase changed the wrong hand');
      key('h');
    }
    await wait('second turn', () => App.S.turn === 1);
    checkRoll('Bo');
    expect(peak < 1, 'Remote roll or purchase moved the camera by ' + peak + 'px');
    if (guest) fixed = null;
    if (independent) expect(visible(query('#inspect')) && App.inspectIdx === 3, 'Handoff closed the inspected deed');
    if (host) {
      const deadline = App.S.deadline;
      await pause(1100);
      const home = landmarks();
      click(query('#watch'));
      await pause(1100);
      expect(Director.watching && query('#controls').dataset.view === 'watch', 'Watch did not opt in');
      expect(drift(home, landmarks()) > 20 && App.S.deadline === deadline, 'Watch did not reframe locally');
    }
    await sync('opt in');
    if (guest) click(action(/roll/i));
    await wait('guest throw', () => App.S.rollSeq === 2 && App.animating);
    await pause(360);
    expect(visible(query('#dice')) === !independent && Director.watching === host, 'Opt-in affected another screen');
    if (independent) expect(visible(query('#inspect')) && App.inspectIdx === 3, 'Second roll stole the inspected deed');
    await wait('card reveal', () => visible(query(independent ? '#remoteDraw' : '#cityDraw')));
    expect(seenWalking.has(2), 'Guest pawn did not walk');
    if (independent) expect(!visible(query('#cityDraw')) && visible(query('#inspect')), 'Draw stole the screen');
    if (host) {
      key('c');
      expect(!Director.watching && Director.background() && !visible(query('#cityDraw')), 'C did not exit Watch');
      await wait('compact draw', () => visible(query('#remoteDraw')), 1600);
    }
    if (!guest) expect(query('#remoteDraw').textContent.includes('Bo drew Liquid assets'), 'Wrong card in compact display');
    await wait('collection', () => !App.animating && seat('Bo').money === BALANCE.startMoney + 500);
    await wait('third turn', () => App.S.turn === 2);
    checkRoll('Cy');
    if (independent) {
      expect(peak < 1 && query('#zoom').value === '73', 'Camera drifted across a turn change or a draw');
    } else expect(query('#zoom').value === '100', 'Remote zoom leaked between clients');
    expect(seat('Ada').pos === 6 && seat('Bo').pos === 10 && seat('Cy').pos === 20, 'Divergent pawn positions');
    report('done', JSON.stringify([App.S.players, App.S.props, App.S.rollSeq, App.S.turn, App.S.deadline]));
  }
  play().catch(e => report('error', e.stack || String(e)));
}

function room() {
  const log = document.querySelector('pre'), clients = {}, gates = new Map(), results = [];
  let finished = false;
  function join(role, code = '') {
    const frame = clients[role] = document.createElement('iframe');
    frame.width = role === 'Bo' ? 1120 : 1280;
    frame.height = role === 'Bo' ? 680 : 720;
    frame.style = 'position:absolute;inset:0;border:0';
    frame.src = 'index.html?local=1&role=' + role + '&room=' + code;
    document.body.append(frame);
  }
  function finish(status) {
    if (finished) return;
    finished = true;
    log.textContent += '\n' + status;
    Object.values(clients).forEach(frame => frame.remove());
  }
  onmessage = e => {
    const { role, event, value } = e.data || {};
    if (finished || clients[role]?.contentWindow !== e.source) return;
    log.textContent += '\n' + role + ' ' + (event === 'ready' ? value : event);
    if (event === 'error') return finish('FAILED ' + value);
    if (event === 'Bo' || event === 'Cy') join(event, value);
    if (event === 'ready') {
      if (!gates.has(value)) gates.set(value, new Set());
      if (gates.get(value).add(role).size === 3)
        for (const frame of Object.values(clients)) frame.contentWindow.postMessage({ release: value }, '*');
    }
    if (event === 'done' && results.push(value) === 3)
      finish(new Set(results).size === 1 ? 'VIEWPORTS_PASSED' : 'FAILED mismatched room states');
  };
  setTimeout(() => finish('FAILED timeout'), 42000);
  join('Ada');
}

const source = path.resolve(__dirname, '..'), temp = path.resolve(os.tmpdir());
const dir = fs.mkdtempSync(path.join(temp, 'oslo-viewports-'));
const script = fn => '<script>(' + fn.toString() + ')();</script>';
try {
  for (const entry of fs.readdirSync(source).filter(n => n === 'js' || n.endsWith('.css')))
    fs.cpSync(path.join(source, entry), path.join(dir, entry), { recursive: true });
  const html = fs.readFileSync(path.join(source, 'index.html'), 'utf8')
    .replace(/<body[^>]*>/i, m => m + script(setup)).replace(/<\/body>/i, () => script(exercise) + '</body>');
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  const page = path.join(dir, 'room.html');
  fs.writeFileSync(page, '<!doctype html><meta charset="utf-8"><body><pre>Views</pre>' + script(room));
  const result = spawnSync(browser, ['--headless=new', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-gpu', '--mute-audio', '--window-size=1440,940',
    '--virtual-time-budget=44000', '--dump-dom', '--user-data-dir=' + path.join(dir, 'profile'), pathToFileURL(page).href],
    { windowsHide: true, encoding: 'utf8', timeout: 95000, maxBuffer: 4194304 });
  const log = result.stdout?.match(/<pre>([\s\S]*?)<\/pre>/)?.[1];
  console.log(log || result.stderr || result.error || 'No browser output');
  if (!log?.includes('VIEWPORTS_PASSED')) process.exitCode = 1;
} finally {
  if (path.dirname(dir) === temp && path.basename(dir).startsWith('oslo-viewports-'))
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
}
