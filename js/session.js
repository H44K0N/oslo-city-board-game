// Room identity, authorisation and host saves. Only Game.s is public.
'use strict';

const roomSession = {
  keys: new Map(),
  saveKey() { return LOCAL ? 'oslo-local-save-v2' : 'oslo-host-save-v2'; },
  read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  },
  write(key, value) {
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch { return false; }
  },
  random(bytes) {
    return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), n => n.toString(16).padStart(2, '0')).join('');
  },
  code() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    return Array.from(crypto.getRandomValues(new Uint8Array(4)), b => letters[b % letters.length]).join('');
  },
  controls(pending, text = '') {
    for (const id of ['btnCreate', 'btnJoin', 'btnResume', 'btnSolo', 'editLook', 'roomLook']) {
      const button = $(id);
      if (button) button.disabled = pending;
    }
    $('err').textContent = text;
  },
  name(value) {
    return typeof value === 'string' ? value.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 16) : '';
  },
  // Bind the reconnect key to a room and a name, not to the device alone.
  // Opening a guest tab alongside the host never reuses the host's identity.
  seat(code, name) {
    const ref = 'oslo-seat-v2-' + (LOCAL ? 'local-' : '') + code + '-' + name.toLowerCase();
    const seat = this.read(ref);
    if (seat && Date.now() - seat.at < 24 * 3600e3) return { ref, id: seat.id, key: seat.key };
    return { ref, id: 'p' + this.random(12), key: this.random(24) };
  },
  packet(game) {
    // The engine mutates its state in place. Freeze each update in time for
    // host-side animation comparisons and asynchronous remote delivery.
    return { t: 'state', s: JSON.parse(JSON.stringify(game.s)), sentAt: Date.now() };
  },
  display(m) {
    const age = m.s.travel ? Math.max(0, m.sentAt - m.s.travel.startedAt) : 0;
    m.s.hostNow = m.sentAt;
    applyState(m.s, Number.isFinite(age) ? age : 0);
  },
  // A live preview never mutates the game, advances a turn or reports a result.
  // Only accept the current victim's own data, and rebuild every outbound packet.
  relayChallenge(pid, id, data) {
    const s = App.game?.s, c = s?.challenge;
    if (!App.isHost || s?.phase !== 'playing' || s.turnPhase !== 'challenge' ||
        !c || c.result || c.id !== id || c.victim !== pid) return;
    const now = performance.now();
    if (this.previewId === id && now - this.previewAt < 24) return;
    if (!validChallengeFrame(c.game, data)) return;
    this.previewId = id;
    this.previewAt = now;
    const preview = { t: 'mgFrame', id, data: Array.from(data) };
    if (pid !== App.myId) Stage.watchFrame(id, preview.data);
    for (const [conn, player] of App.conn2player) {
      if (player !== pid) App.net.send(conn, preview);
    }
  },
  showAttempt(id, data) {
    if (!App.net || App.solo || !App.S) return;
    if (App.isHost) this.relayChallenge(App.myId, id, data);
    else App.net.sendHost({ t: 'act', rollSeq: App.S.rollSeq, a: { type: 'mgFrame', id, data } });
  },
  save(game) {
    const key = this.saveKey();
    if (game.s.phase === 'over') {
      if (this.read(key)?.hostId === game.hostId) this.write(key, null);
    } else if (game.s.phase === 'playing') {
      const save = { ...game.snapshot(), code: App.code, solo: App.solo,
        hostId: game.hostId, keys: Object.fromEntries(this.keys) };
      if (!this.write(key, save)) setNetStatus('Browser storage is unavailable. Keep this room open.');
    }
  },
  close() {
    const net = App.net;
    App.mouth?.stop();
    App.net = null;
    net?.close();
    App.game?.dispose();
    App.game = null;
    App.conn2player.clear();
    this.keys.clear();
    App.isHost = false;
    App.solo = false;
  },
  fail(net, message) {
    if (App.net !== net) return;
    this.close();
    this.controls(false, message);
    if (App.S) setNetStatus(message + ' Leave the room to return to the lobby.');
  },
  reject(cid, msg) {
    App.conn2player.delete(cid);
    App.net.send(cid, { t: 'error', msg });
    App.net.drop(cid);
  },
  receive(cid, m) {
    const g = App.game;
    if (!g || !m || typeof m !== 'object') return;
    if (m.t === 'act') {
      const pid = App.conn2player.get(cid);
      // No identity or administrative privilege is accepted from the packet.
      if (!pid || pid === g.hostId || g.P(pid)?.bot || !m.a || typeof m.a !== 'object') return;
      const a = m.a;
      // Offers are independently identified and can span another player's roll.
      if (['offerTrade','acceptTrade','declineTrade','cancelTrade'].includes(a.type)) {
        g.act(pid, a);
        return;
      }
      if (a.type === 'emote') return Social.relay(pid, a.gesture);
      if (m.rollSeq !== g.s.rollSeq) return;
      if (['mortgage','redeem','sellLevel','sellStreet','loan','bankrupt','bid'].includes(a.type)) {
        g.act(pid, a);
        return;
      }
      if (a.type === 'look') {
        g.setLook(pid, a.look);
      } else if (a.type === 'mgFrame') {
        this.relayChallenge(pid, a.id, a.data);
      } else if (a.type === 'mgResult') {
        if (typeof a.id === 'string' && typeof a.success === 'boolean') {
          g.act(pid, { type: a.type, id: a.id, success: a.success, report: a.report });
        }
      } else if (a.type === 'upgrade') {
        if (Number.isInteger(a.idx) && SQUARES[a.idx]?.type === 'street')
          g.act(pid, { type: a.type, idx: a.idx, level: a.level, rollSeq: a.rollSeq });
      } else if (['roll', 'end', 'buy', 'skip', 'jailCard', 'payJail'].includes(a.type)) {
        g.act(pid, { type: a.type });
      }
      return;
    }
    if (m.t !== 'hello' || App.conn2player.has(cid)) return;
    const { id, key } = m;
    const name = this.name(m.name);
    if (!name || typeof id !== 'string' || !/^p[a-f0-9]{24}$/.test(id) ||
        typeof key !== 'string' || !/^[a-f0-9]{48}$/.test(key) || id === g.hostId) {
      return this.reject(cid, 'Invalid player details. Refresh and try again.');
    }
    const player = g.P(id);
    if (player && (player.bot || this.keys.get(id) !== key)) return this.reject(cid, 'That seat is already taken.');
    if (!player && g.s.phase !== 'lobby') return this.reject(cid, 'This game has started. Rejoin with your original browser and name.');
    if (!player && g.s.players.length >= 8) return this.reject(cid, 'This room is full.');
    for (const [old, pid] of App.conn2player) {
      if (pid === id) this.reject(old, 'Your seat was reopened in another tab.');
    }
    this.keys.set(id, key);
    App.conn2player.set(cid, id);
    App.net.approve(cid);
    // The first state must precede the guest's own welcome line.
    g.addPlayer({ id, name: player?.name || name, look: m.look });
  },
  disconnected(cid) {
    const id = App.conn2player.get(cid);
    if (!id) return;
    App.conn2player.delete(cid);
    if (App.game.s.phase === 'lobby') {
      this.keys.delete(id);
      App.game.removePlayer(id);
    } else if (App.game.s.phase === 'playing') App.game.setConnected(id, false);
  }
};

// Cache one choice per tab so local guests can dress differently even when
// their browser shares localStorage. Editing a draft never mutates a seat.
const LOOK_KEY = 'oslo-look-v1';
let myLook;
function getMyLook() {
  if (myLook === undefined) myLook = cleanPlayerLook(roomSession.read(LOOK_KEY));
  return myLook && { ...myLook };
}

function saveMyLook(look) {
  if (App.S && App.S.phase !== 'lobby') return false;
  const next = cleanPlayerLook(look);
  if (!next && look !== null) return false;
  myLook = next;
  const saved = roomSession.write(LOOK_KEY, next);
  if (App.S?.phase === 'lobby' && App.net) {
    if (App.isHost) App.game.setLook(App.myId, next);
    else {
      // RoomTransport reuses this greeting on a dropped connection.
      if (App.net.hello) App.net.hello.look = next;
      App.net.sendHost({ t: 'act', rollSeq: App.S.rollSeq, a: { type: 'look', look: next } });
    }
  }
  return saved;
}

function initSession() {
  App.myId = 'p' + roomSession.random(12);
  App.solo = false;
  try { $('name').value = localStorage.getItem('slumlord-name') || ''; } catch {}
  const code = (params.get('room') || '').toUpperCase();
  if (/^[A-Z]{4}$/.test(code)) $('joinCode').value = code;
}

function getName() {
  const name = roomSession.name($('name').value);
  if (!name) { $('err').textContent = 'Enter your name first.'; $('name').focus(); return null; }
  try { localStorage.setItem('slumlord-name', name); } catch {}
  return name;
}

function inviteLink() {
  if (!App.code || App.solo) return '';
  return location.origin + location.pathname + '?room=' + App.code + '&v=45' + (LOCAL ? '&local=1' : '');
}

function loadSaved() {
  const v = roomSession.read(roomSession.saveKey());
  return v && v.s?.phase === 'playing' && v.s.players?.some(p => p.id === v.hostId && !p.bot) &&
    Date.now() - v.at < 6 * 3600e3 ? v : null;
}

async function createRoom(saved = null, solo = false) {
  if (App.net || App.S) return false;
  solo = !!(saved ? saved.solo : solo);
  const name = saved?.s.players.find(p => p.id === saved.hostId)?.name ||
    (solo && !$('name').value.trim() ? 'Player' : getName());
  if (!name) return false;
  const net = App.net = solo ? { broadcast() {}, close() {} } : makeTransport();
  App.isHost = true;
  App.solo = solo;
  App.code = saved?.code || (solo ? 'SOLO' : roomSession.code());
  App.myId = saved?.hostId || 'p' + roomSession.random(12);
  roomSession.keys = new Map(Object.entries(saved?.keys || {}));
  roomSession.controls(true, 'Creating room…');
  setNetStatus('');
  const game = App.game = new Game({
    onChange() {
      if (net !== App.net) return;
      const frame = roomSession.packet(game);
      net.broadcast(frame);
      roomSession.save(game);
      roomSession.display(frame);
    },
    onSay(text, prio, cue) {
      if (net !== App.net) return;
      net.broadcast({ t: 'say', text, prio, cue });
      hearTable(text, prio, cue);
    }
  });
  game.hostId = App.myId;
  try {
    if (!solo) await net.host(App.code, {
      onMessage(cid, m) { if (net === App.net) roomSession.receive(cid, m); },
      onDisconnect(cid) { if (net === App.net) roomSession.disconnected(cid); }
    });
    if (App.net !== net) return false;
    roomSession.controls(false);
    if (saved) game.restore(saved);
    else game.addPlayer({ id: App.myId, name, look: getMyLook() });
    return true;
  } catch (e) {
    roomSession.fail(net, e.message || 'Could not open the room. Try again.');
    return false;
  }
}

async function joinRoom() {
  if (App.net || App.S) return false;
  const name = getName();
  if (!name) return false;
  const code = $('joinCode').value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) { $('err').textContent = 'Enter a four-letter room code.'; return false; }
  const seat = roomSession.seat(code, name);
  App.myId = seat.id;
  App.code = code;
  App.isHost = App.solo = false;
  const net = App.net = makeTransport();
  roomSession.controls(true, 'Joining room…');
  setNetStatus('');
  try {
    await net.join(code, {
      onMessage(m) {
        if (net !== App.net || !m) return;
        if (m.t === 'error') return roomSession.fail(net, String(m.msg));
        if (m.t === 'say' && typeof m.text === 'string') { hearTable(m.text, m.prio, m.cue); return; }
        if (m.t === 'emote') return Social.play(m.pid, m.gesture);
        if (m.t === 'mgFrame') {
          const c = App.S?.challenge;
          if (c && !c.result && c.id === m.id && c.victim !== App.myId && validChallengeFrame(c.game, m.data)) {
            Stage.watchFrame(m.id, m.data);
          }
          return;
        }
        if (m.t !== 'state') return;
        const s = m.s;
        if (!Array.isArray(s?.players) || s.players.length > 8 || !s.players.some(p => p?.id === App.myId && !p.bot)) {
          return roomSession.fail(net, 'This seat is no longer available.');
        }
        // Tokens are used in cutscene markup. Only accept the shipped palette.
        if (!s.players.every(p => p && typeof p.name === 'string' && typeof p.id === 'string' &&
            /^[a-zA-Z0-9_-]{1,64}$/.test(p.id) && PLAYER_TOKENS.includes(p.token) && PLAYER_COLORS.includes(p.color))) {
          return roomSession.fail(net, 'Room version mismatch. Refresh the game on both devices.');
        }
        if (App.S?.seq > s.seq) return;
        for (const p of s.players) p.look = p.bot ? null : cleanPlayerLook(p.look);
        if (!App.S) {
          roomSession.write(seat.ref, { id: seat.id, key: seat.key, at: Date.now() });
          roomSession.controls(false);
        }
        setNetStatus('');
        roomSession.display(m);
      },
      onReconnecting() {
        if (net !== App.net) return;
        if (App.S) setNetStatus('Connection lost. Rejoining the host…');
        else roomSession.controls(true, 'Reconnecting…');
      },
      onDisconnect() { roomSession.fail(net, 'Host unavailable. Reopen the invite when the host resumes.'); }
    });
    if (App.net !== net) return false;
    return net.sendHost({ t: 'hello', id: seat.id, name, key: seat.key, look: getMyLook() });
  } catch (e) {
    roomSession.fail(net, e.message || 'Could not join the room.');
    return false;
  }
}

function send(a) {
  if (!App.net || !App.S || App.S.phase !== 'playing') return;
  if (App.isHost) App.game.act(App.myId, a);
  else App.net.sendHost({ t: 'act', a, rollSeq: App.S.rollSeq });
}

function kickPlayer(id) {
  if (!App.isHost || App.game.s.phase !== 'lobby' || id === App.myId) return;
  for (const [cid, pid] of App.conn2player) {
    if (pid === id) roomSession.reject(cid, 'The host removed you from this room.');
  }
  roomSession.keys.delete(id);
  App.game.removePlayer(id);
}

function leaveRoom() {
  roomSession.close();
  location.href = location.pathname + (LOCAL ? '?local=1' : '');
}
