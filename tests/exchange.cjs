'use strict';
// Three independent desktop clients connected by the game's local room transport.
// Run node tests/exchange.cjs. Uses an isolated profile and no npm dependencies.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');
const browser = [
  process.env.CHROME_BIN, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(p => p && fs.existsSync(p));
if (!browser) throw Error('Set CHROME_BIN to an installed Chromium, Chrome or Edge executable');
const source = path.resolve(__dirname, '..');
const temp = path.resolve(os.tmpdir());
const dir = fs.mkdtempSync(path.join(temp, 'oslo-exchange-'));

function setup() {
  const role = new URLSearchParams(location.search).get('role');
  window.tell = (event, value) => parent.postMessage({ role, event, value }, '*');
  window.addEventListener('error', e => tell('error', e.error?.stack || e.message));
  window.addEventListener('unhandledrejection', e => tell('error', String(e.reason)));
  window.requestAnimationFrame = fn => setTimeout(() => fn(performance.now()), 80);
  window.cancelAnimationFrame = clearTimeout;
}

function play() {
  const role = new URLSearchParams(location.search).get('role');
  const host = role === 'Host', first = role === 'Nora', second = role === 'Vilde';
  const query = sel => document.querySelector(sel);
  const pause = ms => new Promise(done => setTimeout(done, ms));
  const check = (ok, msg) => { if (!ok) throw Error(msg); };
  const s = () => App.S, seat = name => s()?.players.find(p => p.name === name);
  const actor = () => s().players[s().turn];
  // Do not let a faster guest change the turn or auction while a slower
  // observer is still checking the preceding snapshot.
  function checkpoint(event) {
    return new Promise(resolve => {
      const release = e => {
        if (e.source !== parent || e.data?.release !== event) return;
        window.removeEventListener('message', release);
        resolve();
      };
      window.addEventListener('message', release);
      tell(event, 'checkpoint');
    });
  }
  async function wait(label, test, max = 9000) {
    const start = Date.now();
    while (!test()) {
      if (Date.now() - start > max) {
        const state = s() || {};
        throw Error(label + ' timeout ' + JSON.stringify([state.phase, state.seq, state.decision,
          state.rollSeq, App.animating, query('#err')?.textContent, query('#marketTitle')?.textContent]));
      }
      await pause(45);
    }
  }
  function click(control) {
    const b = typeof control === 'string' ? query(control) : control;
    check(b && !b.disabled && b.getClientRects().length, 'missing control ' + control);
    const r = b.getBoundingClientRect();
    check(b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), 'blocked ' + b.textContent);
    b.click();
  }
  async function connect() {
    App.mouth.setMuted(true);
    query('#name').value = role;
    if (!host) query('#btnJoin').click();
    else {
      query('#btnCreate').click();
      await wait('lobby', () => s()?.phase === 'lobby');
      tell('invite one', App.code);
      await wait('first guest', () => seat('Nora'));
      tell('invite two', App.code);
      await wait('second guest', () => seat('Vilde'));
      const game = App.game;
      // Fix only the opening positions, holdings, cash and dice, leaving the
      // host rules, traffic, timers, debt choices and auction controls live.
      const commit = game.commit;
      game.commit = function() {
        game.commit = commit;
        const [nora, vilde] = game.s.players;
        nora.money = 300; vilde.money = 7000;
        game.s.props = { 1: { owner: nora.id, level: 0 }, 16: { owner: nora.id, level: 0 },
          3: { owner: vilde.id, level: 0 } };
        commit.call(game);
      };
      const roll = game._roll;
      game._roll = function(...args) {
        const prev = Math.random, dice = game.s.rollSeq === 0 ? [.01, .36] : [.20, .36];
        Math.random = () => dice.length ? dice.shift() : prev();
        try { return roll.apply(game, args); } finally { Math.random = prev; }
      };
      const prev = Math.random;
      try { Math.random = () => .01; query('#btnStart').click(); } finally { Math.random = prev; }
    }
    await wait('start', () => s()?.phase === 'playing');
    check(actor().name === 'Nora' && App.net instanceof LocalTransport, 'incorrect room fixture');
    check(document.querySelectorAll('#heads .head').length === 3, 'missing seats');
  }

  async function exercise() {
    await connect();
    const nora = seat('Nora').id, vilde = seat('Vilde').id;
    if (first) click('#actions button');
    await wait('tax', () => !App.animating && s().debt?.pid === nora);
    check(query('#market').hidden===!first, 'debt modal visible to the wrong player');
    check(s().debt.amount === 1000 && seat('Nora').money === 300 && s().props[1], 'premature liquidation');
    if (second) {
      send({ type: 'sellStreet', idx: 1, pid: nora });
      send({ type: 'bankrupt', id: s().debt.id, pid: nora });
    }
    if (first) {
      await pause(400);
      check(s().props[1] && !s().bankruptcy, 'unauthorized guest action');
      click('[data-do="lot-16"]'); click('[data-do="sellStreet"]'); click('[data-do="confirm"]');
    }
    await wait('sale', () => !s().debt && !s().props[16]);
    check(seat('Nora').money === 795 && s().props[1]?.owner === nora, 'wrong deed or cash');
    tell('verified selected sale');
    await wait('handoff', () => actor().id === vilde && s().decision === 'roll');
    const deadline = s().deadline;
    if (first) {
      click('#reactButton');
      click([...document.querySelectorAll('#reactions button')].find(b => /dance/i.test(b.textContent)));
      send({ type: 'emote', gesture: 'slipper' }); // host ignores the duplicate
    }
    await wait('dance', () => Social.pose({ p: seat('Nora') })?.gesture === 'dance');
    check(query('#heads [data-id="' + nora + '"] .reacting')?.title === 'Dance', 'no reaction on seat');
    await checkpoint('observed guest emote');
    if (second) {
      send({ type: 'offerTrade', to: nora, give: [3], take: [1], giveCash: 100, takeCash: 0 });
    }
    await wait('trade', () => s().trades[0]?.from === vilde);
    const original = s().trades[0].id;
    if (host) send({ type: 'acceptTrade', id: original });
    await checkpoint('received original terms');
    if (first) {
      send({ type: 'offerTrade', to: vilde, give: [1], take: [3], takeCash: 200, counter: original });
    }
    await wait('counteroffer', () => s().trades[0]?.from === nora);
    await checkpoint('received counteroffer');
    if (second) {
      send({ type: 'acceptTrade', id: original });
      send({ type: 'acceptTrade', id: s().trades[0].id });
    }
    await wait('agreement', () => !s().trades.length && s().props[1]?.owner === vilde);
    check(s().props[3]?.owner === nora && seat('Nora').money === 995 && seat('Vilde').money === 6800,
      'trade terms diverged');
    check(seat('Nora').stats.emotes === 1, 'unexpected reaction count');
    check(s().deadline === deadline, 'counteroffer changed the roll deadline');
    await checkpoint('verified counteroffer');
    if (second) click('#actions button');
    await wait('purchase decision', () => s().offer === 5 && !App.animating);
    await checkpoint('observed purchase decision');
    if (second) {
      click([...document.querySelectorAll('#actions button')].find(b => /pass/i.test(b.textContent)));
    }
    await wait('bidding opens', () => s().auction?.idx === 5);
    await wait('automatic auction for each seat', () => !query('#market').hidden &&
      query('#market').dataset.mode === 'auction' && !!query('[data-do="bid-100"]'));
    await checkpoint('all players can bid');
    if (host) click('[data-do="bid-100"]');
    await wait('host bid', () => s().auction?.bid === 100);
    const id = s().auction.id, closes = s().deadline;
    await checkpoint('saw opening bid');
    if (first) {
      send({ type: 'bid', amount: 1000, id }); // over budget
      send({ type: 'bid', amount: 390, id: 'stale' });
      click('[data-do="bid-200"]');
    }
    await wait('guest bid', () => s().auction?.leader === nora);
    check(s().auction.bid === 200 && s().deadline === closes, 'invalid bid accepted');
    if (second) {
      await pause(Math.max(0, closes - (Date.now() + App.skew) - 1700));
      click('[data-do="bid-1200"]');
    }
    await wait('late bid', () => s().auction?.leader === vilde, 14000);
    check(s().deadline === closes + 3000, 'late extension desync');
    await wait('auction sale', () => !s().auction && s().props[5]?.owner === vilde);
    check(seat('Vilde').money === 5600 && seat('Nora').money === 995 && seat('Host').money === BALANCE.startMoney,
      'incorrect deductions');
    check(query('#market').hidden, 'auction remained open');
    tell('complete', JSON.stringify([s().players, s().props, s().seq, s().deadline]));
  }
  exercise().catch(e => tell('error', e.stack || String(e)));
}

function orchestrate() {
  const report = document.querySelector('pre'), windows = {}, snapshots = [];
  const waiting = new Map();
  let done = false;
  function join(role, room = '') {
    const f = windows[role] = document.createElement('iframe');
    f.width = role === 'Host' ? 1280 : 1120; f.height = role === 'Host' ? 720 : 680;
    f.style = 'position:absolute;inset:0;border:0';
    f.src = 'index.html?local=1&role=' + role + '&room=' + room;
    document.body.append(f);
  }
  function finish(result) {
    if (done) return;
    done = true;
    report.textContent += '\n' + result;
    Object.values(windows).forEach(f => f.remove());
  }
  window.onmessage = e => {
    const { role, event, value } = e.data || {};
    if (done || windows[role]?.contentWindow !== e.source) return;
    report.textContent += '\n' + Math.floor(performance.now()) + ' ' + role + ' ' + event;
    if (event === 'error') finish('FAILED ' + value);
    if (event === 'invite one') join('Nora', value);
    if (event === 'invite two') join('Vilde', value);
    if (value === 'checkpoint') {
      if (!waiting.has(event)) waiting.set(event, new Set());
      if (waiting.get(event).add(role).size === 3)
        for (const f of Object.values(windows)) f.contentWindow.postMessage({ release: event }, '*');
    }
    if (event === 'complete' && snapshots.push(value) === 3)
      finish(new Set(snapshots).size === 1 ? 'EXCHANGE_PASSED' : 'FAILED divergent client snapshots');
  };
  setTimeout(() => finish('FAILED timeout'), 53000);
  join('Host');
}

const script = fn => '<script>(' + fn.toString() + ')();</script>';
try {
  for (const file of ['js', 'css', ...fs.readdirSync(source).filter(f => f.endsWith('.css'))]) {
    const target = path.join(source, file);
    if (fs.existsSync(target)) fs.cpSync(target, path.join(dir, file), { recursive: true });
  }
  const html = fs.readFileSync(path.join(source, 'index.html'), 'utf8')
    .replace(/<body[^>]*>/i, tag => tag + script(setup)).replace(/<\/body>/i, () => script(play) + '</body>');
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  const page = path.join(dir, 'room.html');
  fs.writeFileSync(page, '<!doctype html><meta charset="utf-8"><body><pre>Exchange</pre>' + script(orchestrate));
  const run = spawnSync(browser, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-gpu',
    '--disable-background-networking', '--mute-audio', '--window-size=1440,940', '--virtual-time-budget=55000',
    '--user-data-dir=' + path.join(dir, 'profile'), '--dump-dom', pathToFileURL(page).href],
    { windowsHide: true, encoding: 'utf8', timeout: 95000, maxBuffer: 4194304 });
  const report = run.stdout?.match(/<pre>([\s\S]*?)<\/pre>/)?.[1];
  console.log(report || run.error || run.stderr || 'No browser output');
  if (!report?.includes('EXCHANGE_PASSED')) process.exitCode = 1;
} finally {
  if (path.dirname(dir) === temp && path.basename(dir).startsWith('oslo-exchange-'))
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 120 });
}
