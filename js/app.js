// ============================================================================
// APP — lobby, rendering, and wiring between network, engine, narrator, stage.
// ============================================================================
'use strict';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const LOCAL = params.get('local') === '1';
const store = LOCAL ? sessionStorage : localStorage;   // local mode: one identity per tab

const App = {
  net: null, isHost: false, game: null, code: null,
  myId: store.getItem('slumlord-id') || (() => { const id = 'p' + Math.random().toString(36).slice(2, 10); store.setItem('slumlord-id', id); return id; })(),
  S: null, conn2player: new Map(),
  shownTok: {}, animating: 0, shownChallenge: null, lastRollSeq: -1, lastLogLen: 0,
  mouth: null,
};

// ---------------- lobby ----------------
function initLobby() {
  Stage.init();
  App.mouth = new NarratorMouth(showSay);
  $('name').value = localStorage.getItem('slumlord-name') || '';
  const room = (params.get('room') || '').toUpperCase();
  if (room) { $('joinCode').value = room; $('btnJoin').classList.remove('ghost'); $('btnCreate').classList.add('ghost'); }
  const saved = loadSaved();
  if (saved) { $('btnResume').textContent = `Resume your last game (room ${saved.code})`; $('btnResume').classList.remove('hidden'); }

  $('btnCreate').onclick = () => createRoom(null);
  $('btnResume').onclick = () => createRoom(loadSaved());
  $('btnJoin').onclick = joinRoom;
  $('joinCode').onkeydown = (e) => { if (e.key === 'Enter') joinRoom(); };
  $('btnCopy').onclick = () => { navigator.clipboard.writeText(inviteLink()).then(() => { $('btnCopy').textContent = 'Copied!'; setTimeout(() => $('btnCopy').textContent = 'Copy invite link', 1500); }); };
  $('btnBot').onclick = () => { const n = App.game.s.players.length; App.game.addPlayer({ id: 'bot' + Math.random().toString(36).slice(2, 7), name: BOT_NAMES[n % BOT_NAMES.length], bot: true }); };
  $('btnStart').onclick = () => { App.game.start({ minutes: +$('minutes').value }); };
  $('btnMute').onclick = () => { App.mouth.setMuted(!App.mouth.muted); $('btnMute').textContent = App.mouth.muted ? '🔇 Narrator off' : '🔊 Narrator on'; };
  $('vol').oninput = (e) => { App.mouth.volume = +e.target.value; };
  $('voiceSel').value = App.mouth.engine;
  $('voiceSel').onchange = (e) => { App.mouth.setEngine(e.target.value); App.mouth.push('Testing, testing. Can you hear me, you useless prick?', 2); };
  window.addEventListener('keydown', hotkeys);
  window.addEventListener('resize', () => placeTokens(true));
}
const BOT_NAMES = ['Bot Kjell', 'Bot Trine', 'Bot Ola', 'Bot Svein', 'Bot Bjørn', 'Bot Petter', 'Bot Arne', 'Bot Geir'];

function getName() {
  const n = $('name').value.trim();
  if (!n) { $('err').textContent = 'Type a name first, genius.'; return null; }
  localStorage.setItem('slumlord-name', n); return n;
}
function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; return Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); }
function inviteLink() { return location.origin + location.pathname + '?room=' + App.code + (LOCAL ? '&local=1' : ''); }

async function createRoom(saved) {
  const name = getName(); if (!name) return;
  $('err').textContent = 'Creating room...';
  App.isHost = true; App.net = makeTransport();
  App.code = saved ? saved.code : newCode();
  App.game = new Game({
    onChange: () => { App.net.broadcast({ t: 'state', s: App.game.s }); applyState(App.game.s); saveGame(); },
    onSay: (text, prio) => { App.net.broadcast({ t: 'say', text, prio }); App.mouth.push(text, prio); },
  });
  App.game.hostId = App.myId;
  if (saved) { App.game.s = saved.s; App.game.s.players.forEach(p => { if (!p.bot) p.connected = p.id === App.myId; }); }
  try {
    await App.net.host(App.code, {
      onConnect: () => {},
      onMessage: hostOnMessage,
      onDisconnect: (cid) => { const pid = App.conn2player.get(cid); App.conn2player.delete(cid); if (pid) { if (App.game.s.phase === 'lobby') App.game.removePlayer(pid); else App.game.setConnected(pid, false); } },
    });
  } catch (e) {
    App.isHost = false; $('err').textContent = 'Could not create room: ' + (e.message || e.type || e) + (saved ? ' (the old code may still be held for a minute, try again shortly)' : ''); return;
  }
  $('err').textContent = '';
  if (saved) { App.game.addPlayer({ id: App.myId, name }); } else App.game.addPlayer({ id: App.myId, name });
}

function hostOnMessage(cid, m) {
  const g = App.game;
  if (m.t === 'hello') {
    const p = g.addPlayer({ id: m.id, name: m.name });
    if (!p) { App.net.send(cid, { t: 'error', msg: g.s.phase === 'lobby' ? 'Room is full.' : 'Game already started without you.' }); return; }
    App.conn2player.set(cid, m.id);
    App.net.send(cid, { t: 'state', s: g.s });
  } else if (m.t === 'act') {
    const pid = App.conn2player.get(cid); if (pid) g.act(pid, m.a);
  }
}

async function joinRoom() {
  const name = getName(); if (!name) return;
  const code = $('joinCode').value.trim().toUpperCase();
  if (code.length !== 4) { $('err').textContent = 'Room codes are 4 letters.'; return; }
  $('err').textContent = 'Joining...';
  App.net = makeTransport(); App.code = code;
  try {
    await App.net.join(code, {
      onMessage: (m) => {
        if (m.t === 'state') applyState(m.s);
        else if (m.t === 'say') App.mouth.push(m.text, m.prio);
        else if (m.t === 'error') { $('err').textContent = m.msg; }
      },
      onDisconnect: () => { showSay('Lost connection to the host. Reload the page to rejoin.'); },
    });
  } catch (e) { $('err').textContent = e.message || String(e); return; }
  $('err').textContent = '';
  App.net.sendHost({ t: 'hello', id: App.myId, name });
}

function send(a) {
  if (App.isHost) App.game.act(App.myId, a);
  else App.net.sendHost({ t: 'act', a });
}

// ---------------- persistence (host) ----------------
let saveT = 0;
function saveGame() {
  if (App.game.s.phase !== 'playing') { if (App.game.s.phase === 'over') localStorage.removeItem('slumlord-save'); return; }
  clearTimeout(saveT);
  saveT = setTimeout(() => localStorage.setItem('slumlord-save', JSON.stringify({ code: App.code, s: App.game.s, at: Date.now() })), 300);
}
function loadSaved() {
  try { const v = JSON.parse(localStorage.getItem('slumlord-save')); if (v && Date.now() - v.at < 6 * 3600e3) return v; } catch (e) {}
  return null;
}

// ---------------- state -> screen ----------------
function applyState(s) {
  const prev = App.S; App.S = s;
  if (s.phase === 'lobby') return renderLobby(s);
  $('lobby').classList.add('hidden'); $('game').classList.remove('hidden');
  if (!prev || prev.phase === 'lobby' || !$('board').querySelector('.cell')) buildBoard();
  renderBoard(s); renderPlayers(s); renderCenter(s); renderLog(s);
  if (s.rollSeq !== App.lastRollSeq) { App.lastRollSeq = s.rollSeq; animateDice(s.dice); }
  moveTokens(s);
  handleChallenge(s);
  if (s.phase === 'over') renderOver(s);
}

function renderLobby(s) {
  $('entry').classList.add('hidden'); $('room').classList.remove('hidden');
  $('roomCode').textContent = App.code;
  $('linkNote').textContent = location.protocol === 'file:'
    ? 'You opened the game as a local file, so the link only works for you. Friends need the game hosted online, or their own copy of the folder and this code.'
    : 'Send the link to your friends, or just the code.';
  $('plist').innerHTML = s.players.map(p => `<div><span>${p.token} <b style="color:${p.color}">${esc(p.name)}</b>${p.id === App.myId ? ' (you)' : ''}${p.bot ? ' 🤖' : ''}</span>
    ${App.isHost && p.id !== App.myId ? `<button class="ghost small" data-kick="${p.id}">Kick</button>` : ''}</div>`).join('');
  $('plist').querySelectorAll('[data-kick]').forEach(b => b.onclick = () => App.game.removePlayer(b.dataset.kick));
  $('hostCtl').classList.toggle('hidden', !App.isHost);
  $('waitHost').classList.toggle('hidden', App.isHost);
  if (App.isHost) $('btnStart').disabled = s.players.length < 2;
}

// Grid position of each square on the 8x8 board (row, col), starting bottom-right, going clockwise.
function gridPos(i) {
  if (i <= 7) return [8, 8 - i];
  if (i <= 14) return [8 - (i - 7), 1];
  if (i <= 21) return [1, 1 + (i - 14)];
  return [1 + (i - 21), 8];
}
const ICONS = { start: '🚉', tip: '🤫', tax: '💸', jail: '🚔', park: '🌳', booze: '🍾', gotojail: '👮' };

function buildBoard() {
  const b = $('board');
  b.querySelectorAll('.cell').forEach(c => c.remove());
  SQUARES.forEach((sq, i) => {
    const [r, c] = gridPos(i);
    const d = document.createElement('div');
    d.className = 'cell' + ([0, 7, 14, 21].includes(i) ? ' corner' : sq.type !== 'street' ? ' special' : '');
    d.style.gridRow = r; d.style.gridColumn = c; d.id = 'c' + i;
    if (sq.type === 'street') {
      const g = GROUPS[sq.group - 1];
      d.innerHTML = `<div class="bar" style="background:${g.color}"></div><div class="nm">${esc(sq.name)}</div><div class="pr">${kr(sq.price)}</div><div class="own hidden"></div>`;
      d.title = `${sq.name} (${g.name})\nPrice ${kr(sq.price)}\nRent: ${BALANCE.rentMult.map((m, l) => (l ? 'L' + l : 'base') + ' ' + kr(sq.baseRent * m)).join(', ')}\nFull set doubles base rent.\nUpgrade cost ${kr(Math.round(sq.price * BALANCE.upgradeCostFactor / 10) * 10)}`;
    } else {
      d.innerHTML = `<div class="ic">${ICONS[sq.type] || ''}</div><div class="nm">${esc(sq.name)}</div>${sq.sub ? `<div class="pr">${esc(sq.sub)}</div>` : ''}`;
    }
    b.insertBefore(d, $('center'));
  });
  App.shownTok = {}; $('tokens').innerHTML = '';
  [...$('dice').children].forEach((el, i) => el.innerHTML = dieHTML(App.S ? App.S.dice[i] : 1));
}

function renderBoard(s) {
  SQUARES.forEach((sq, i) => {
    if (sq.type !== 'street') return;
    const el = $('c' + i).querySelector('.own'); const pr = s.props[i];
    if (!pr) { el.classList.add('hidden'); return; }
    const o = s.players.find(p => p.id === pr.owner);
    el.classList.remove('hidden'); el.style.background = o.color;
    el.textContent = o.token + ' ' + '★'.repeat(pr.level);
  });
  document.querySelectorAll('.cell.hl').forEach(c => c.classList.remove('hl'));
  const cur = s.players[s.turn]; if (cur && s.phase === 'playing' && !App.animating) $('c' + cur.pos).classList.add('hl');
}

function netWorthC(s, p) {
  return p.money + Object.entries(s.props).filter(([, v]) => v.owner === p.id).reduce((a, [k, v]) => a + SQUARES[k].price + v.level * Math.round(SQUARES[k].price * BALANCE.upgradeCostFactor / 10) * 10, 0);
}

function renderPlayers(s) {
  $('codeSmall').textContent = 'Room ' + App.code;
  $('players').innerHTML = s.players.map((p, i) => {
    const props = Object.entries(s.props).filter(([, v]) => v.owner === p.id).map(([k, v]) => `<i title="${esc(SQUARES[k].name)} L${v.level}" style="background:${GROUPS[SQUARES[k].group - 1].color}"></i>`).join('');
    const flags = [p.jail ? '🚔 drunk tank' : '', p.jailCards ? '👮 cop cousin' : '', !p.connected && !p.bot ? '📴 offline' : '', p.bot ? '🤖' : ''].filter(Boolean).join(' · ');
    return `<div class="pl ${i === s.turn && s.phase === 'playing' ? 'turn' : ''} ${p.bankrupt ? 'dead' : ''}" style="border-color:${p.color}">
      <div class="top"><span>${p.token} ${esc(p.name)}${p.id === App.myId ? ' (you)' : ''}</span><span>${kr(p.money)}</span></div>
      <div class="sub">Worth ${kr(netWorthC(s, p))}${flags ? ' · ' + flags : ''}</div><div class="props">${props}</div></div>`;
  }).join('');
}

function renderCenter(s) {
  const cur = s.players[s.turn]; const mine = cur && cur.id === App.myId && s.phase === 'playing';
  const act = $('actions'), ups = $('upgrades');
  act.innerHTML = ''; ups.innerHTML = '';
  const btn = (label, a, cls) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = () => send(a); act.appendChild(b); return b; };

  if (s.card) { $('cardBox').classList.remove('hidden'); $('cardBox').textContent = (s.card.kind === 'tip' ? '🤫 ' : '🍾 ') + s.card.text; }
  else $('cardBox').classList.add('hidden');

  if (s.phase !== 'playing') { $('turnInfo').textContent = ''; return; }
  if (!mine) {
    $('turnInfo').innerHTML = s.turnPhase === 'challenge' ? `${esc(cur.name)} is trying to dodge rent...` : `Waiting for <span style="color:${cur.color}">${esc(cur.name)}</span>...`;
    if (App.isHost && !cur.bot) { const b = btn('Skip their turn', { type: 'forceEnd' }, 'ghost small'); b.title = 'Use if they went AFK or dropped out'; }
  } else {
    $('turnInfo').textContent = 'Your turn, ' + cur.name + '.';
    if (s.turnPhase === 'roll') {
      if (cur.jail) {
        $('turnInfo').textContent = 'You are in the drunk tank. Roll doubles, pay bail, or call your cousin.';
        btn('Try for doubles', { type: 'roll' });
        if (cur.money >= BALANCE.jailFine) btn('Pay bail ' + kr(BALANCE.jailFine), { type: 'payJail' }, 'ghost');
        if (cur.jailCards) btn('Call cop cousin', { type: 'jailCard' }, 'ghost');
      } else btn('🎲 Roll dice  [Space]', { type: 'roll' });
    } else if (s.turnPhase === 'action') {
      if (s.offer != null) {
        const sq = SQUARES[s.offer];
        const b = btn(`Buy ${sq.name} for ${kr(sq.price)}`, { type: 'buy' }); b.disabled = cur.money < sq.price;
        btn('Nah', { type: 'skip' }, 'ghost');
      }
      const again = !s.noExtra && !cur.jail;
      btn(again ? 'Doubles! Roll again  [Space]' : 'End turn  [Space]', { type: 'end' }, s.offer != null ? 'ghost' : '');
    }
    if (s.turnPhase === 'roll' || s.turnPhase === 'action') {
      Object.entries(s.props).filter(([, v]) => v.owner === cur.id).forEach(([k, v]) => {
        const idx = +k; const sq = SQUARES[idx]; const cost = Math.round(sq.price * BALANCE.upgradeCostFactor / 10) * 10;
        const full = SQUARES.filter(q => q.group === sq.group).every(q => s.props[q.idx] && s.props[q.idx].owner === cur.id);
        if (!full || v.level >= BALANCE.maxLevel) return;
        const b = document.createElement('button'); b.className = 'ghost small';
        b.textContent = `⬆ ${sq.name} (${kr(cost)})`; b.disabled = cur.money < cost;
        b.onclick = () => send({ type: 'upgrade', idx }); ups.appendChild(b);
      });
    }
  }
  if (s.endsAt) {
    const m = Math.max(0, Math.ceil((s.endsAt - Date.now()) / 60000));
    $('timer').textContent = m > 0 ? `${m} min left. Richest at the end wins.` : 'Time is up. Game ends after this turn.';
  } else $('timer').textContent = 'Last one standing wins.';
}

function renderLog(s) {
  if (s.log.length === App.lastLogLen && s.log.length < 60) return;
  App.lastLogLen = s.log.length;
  $('log').innerHTML = s.log.map(l => `<div>${esc(l)}</div>`).join('');
  $('log').scrollTop = 1e9;
}

// Pip positions on a 3x3 grid for each face.
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function dieHTML(n) { return Array.from({ length: 9 }, (_, k) => `<b${PIPS[n].includes(k) ? '' : ' class="off"'}></b>`).join(''); }
function animateDice(d) {
  const els = $('dice').children;
  [0, 1].forEach(i => { els[i].classList.remove('roll'); void els[i].offsetWidth; els[i].classList.add('roll'); els[i].innerHTML = dieHTML(d[i]); });
}

// ---------------- tokens ----------------
function cellCenter(i, slot, n) {
  const b = $('board').getBoundingClientRect(); const c = $('c' + i).getBoundingClientRect();
  const off = n > 1 ? ((slot % 4) - (Math.min(n, 4) - 1) / 2) * 14 : 0;
  return [c.left - b.left + c.width / 2 + off, c.top - b.top + c.height / 2 + 6 + (slot >= 4 ? 14 : 0)];
}
function tokEl(p) {
  let el = $('tok-' + p.id);
  if (!el) { el = document.createElement('div'); el.className = 'tok'; el.id = 'tok-' + p.id; el.textContent = p.token; el.style.borderColor = p.color; $('tokens').appendChild(el); }
  el.style.display = p.bankrupt ? 'none' : '';
  return el;
}
function placeTokens(instant) {
  const s = App.S; if (!s || s.phase === 'lobby') return;
  const byCell = {};
  s.players.forEach(p => { const at = App.shownTok[p.id]; (byCell[at] = byCell[at] || []).push(p); });
  Object.entries(byCell).forEach(([cell, ps]) => ps.forEach((p, k) => {
    const el = tokEl(p); const [x, y] = cellCenter(+cell, k, ps.length);
    if (instant) el.style.transition = 'none';
    el.style.left = x + 'px'; el.style.top = y + 'px';
    if (instant) { void el.offsetWidth; el.style.transition = ''; }
  }));
}
function moveTokens(s) {
  s.players.forEach(p => {
    if (App.shownTok[p.id] === undefined) { App.shownTok[p.id] = p.pos; return; }
    if (App.shownTok[p.id] === p.pos || p._anim) return;
    const from = App.shownTok[p.id]; const n = SQUARES.length;
    const fwd = (p.pos - from + n) % n;
    if (fwd === 0 || fwd > 12 || p.pos === JAIL_IDX && p.jail) { App.shownTok[p.id] = p.pos; placeTokens(false); return; }
    App.animating++;
    let k = 0;
    const step = () => {
      k++; App.shownTok[p.id] = (from + k) % n; placeTokens(false);
      const el = tokEl(p); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
      const target = App.S.players.find(q => q.id === p.id).pos;
      if (App.shownTok[p.id] !== target && k < 13) setTimeout(step, 150);
      else { App.shownTok[p.id] = target; placeTokens(false); App.animating--; renderBoard(App.S); handleChallenge(App.S); }
    };
    setTimeout(step, 450);
  });
  placeTokens(false);
}

// ---------------- challenge (cutscene + minigame) ----------------
function handleChallenge(s) {
  const c = s.challenge;
  if (!c) { if (App.shownChallenge && !App.resultShown) Stage.close(); App.shownChallenge = null; return; }
  const name = (id) => (s.players.find(p => p.id === id) || {}).name || '?';
  const ctx = { victimName: name(c.victim), ownerName: name(c.owner), victimToken: (s.players.find(p => p.id === c.victim) || {}).token, isVictim: c.victim === App.myId };
  if (App.shownChallenge !== c.id) {
    if (App.animating) return; // wait until the token arrives
    App.shownChallenge = c.id; App.resultShown = false;
    if (c.result) return;
    ctx.onResult = (ok) => send({ type: 'mgResult', id: c.id, success: ok });
    Stage.runChallenge(c, ctx);
    return;
  }
  if (c.result && !App.resultShown) { App.resultShown = true; Stage.showResult(c, ctx); }
}

// ---------------- misc ----------------
let sayT = 0;
function showSay(text) {
  if (!text) return;
  const el = $('sayBar'); el.textContent = text; el.style.opacity = 1;
  clearTimeout(sayT); sayT = setTimeout(() => el.style.opacity = 0, Math.max(3500, text.length * 70));
}

function hotkeys(e) {
  if (e.code !== 'Space' || !App.S || App.S.phase !== 'playing') return;
  if (!$('stage').classList.contains('hidden') || document.activeElement.tagName === 'INPUT') return;
  const s = App.S; const cur = s.players[s.turn]; if (!cur || cur.id !== App.myId) return;
  e.preventDefault();
  if (s.turnPhase === 'roll' && !cur.jail) send({ type: 'roll' });
  else if (s.turnPhase === 'action' && s.offer == null) send({ type: 'end' });
}

function renderOver(s) {
  Stage.close();
  $('over').classList.remove('hidden');
  $('over').innerHTML = `<div class="card"><h1 style="font-size:40px">GAME <span>OVER</span></h1>
    ${s.ranking.map((r, i) => `<div class="row" style="justify-content:space-between; font-size:${i ? 16 : 24}px; margin:8px 0"><b>${i === 0 ? '👑 ' : (i + 1) + '. '}${esc(r.name)}</b><span>${kr(r.worth)}</span></div>`).join('')}
    <button onclick="location.href=location.pathname + (${LOCAL} ? '?local=1' : '')" style="margin-top:14px">Back to lobby</button></div>`;
}

// Tick the timer text once a minute without a state change.
setInterval(() => { if (App.S && App.S.phase === 'playing') renderCenter(App.S); }, 30000);

initLobby();
