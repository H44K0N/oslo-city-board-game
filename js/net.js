// Host-authoritative rooms. PeerJS/WebRTC is the default. ?local=1 explicitly
// selects BroadcastChannel so multiple local tabs can exercise the same protocol.
'use strict';

const ROOM_PREFIX = 'oslo-rent-v3-';
const connectionId = () => 'guest-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2,'0')).join('');
const roomTaken = () => new Error('This room is already hosted. Check the other tab or try another code.');

class RoomTransport {
  constructor() {
    this.links = new Map();
    this.closed = false;
    this.retries = 0;
    this.onLeave = e => { if (!e.persisted) this.close(); };
  }

  host(code, handlers) { return this.start(code, handlers, true); }
  join(code, handlers) { return this.start(code, handlers, false); }

  async start(code, handlers, hosting) {
    if (this.closed || this.handlers) throw new Error('Room already opened.');
    if (!/^[A-Z]{4}$/.test(code)) throw new Error('Enter a four-letter room code.');
    this.room = ROOM_PREFIX + code;
    this.hosting = hosting;
    this.handlers = handlers;
    window.addEventListener('pagehide', this.onLeave);
    try { return await this.connect(); }
    catch (e) { this.close(); throw e; }
  }

  connect() {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.finish?.(new Error(this.hosting
        ? 'Cannot reach the room server. Check your internet connection.'
        : 'Host unreachable. Check the room code or try a different network.')), 16000);
      this.finish = (error) => {
        clearTimeout(timer);
        this.finish = null;
        if (error) reject(error); else resolve(this.id);
      };
      this.openChannel();
    });
  }

  // Give each data channel its own id. Late "close" events from the old
  // connection must never disconnect a player who just rejoined.
  register(id, send, close) {
    if (this.links.has(id) || this.closed || this.links.size >= 16) { close(); return; }
    const timer = setTimeout(() => this.drop(id), 12000);
    this.links.set(id, { send, close, timer, approved: false });
    this.handlers.onConnect?.(id);
  }

  receive(id, msg) {
    const link = this.links.get(id);
    if (!link || !msg || typeof msg !== 'object') return;
    if (link.approved ? msg.t === 'act' : msg.t === 'hello') this.handlers.onMessage(id, msg);
  }

  approve(id) {
    const link = this.links.get(id);
    if (link) { clearTimeout(link.timer); link.approved = true; }
  }

  drop(id, lost = false) {
    const link = this.links.get(id);
    if (!link) return;
    this.links.delete(id);
    clearTimeout(link.timer);
    link.close();
    if (lost && !this.closed) this.handlers.onDisconnect?.(id);
  }

  send(id, msg) {
    try { this.links.get(id)?.send(msg); }
    catch { queueMicrotask(() => this.drop(id, true)); }
  }

  broadcast(msg) {
    for (const [id, link] of this.links) if (link.approved) this.send(id, msg);
  }

  sendHost(msg) {
    if (this.closed || this.hosting || !this.write) return false;
    if (msg.t === 'hello') {
      this.hello = msg;
      clearTimeout(this.greetingTimer);
      this.greetingTimer = setTimeout(() => this.lost(), 12000);
    } else if (!this.ready) return false;
    try { this.write(msg); return true; }
    catch { this.lost(); return false; }
  }

  fromHost(msg) {
    if (this.closed || !this.hello || !msg || typeof msg !== 'object') return;
    if (msg.t === 'error') { this.close(); this.handlers.onMessage(msg); return; }
    if (msg.t === 'state' && !this.ready) {
      clearTimeout(this.greetingTimer);
      this.ready = true;
      if (this.retries) this.handlers.onReconnected?.();
      this.retries = 0;
    }
    if (this.ready) this.handlers.onMessage(msg);
  }

  // Rejoin the same seat after a transport break. Never replay rolls,
  // purchases or other actions: the next host snapshot is authoritative.
  lost(err = new Error('Lost the connection to the host.')) {
    if (this.closed) return;
    if (this.finish) { this.finish(err); return; }
    this.resetChannel();
    if (!this.hello || this.retries >= 8) {
      this.close(); this.handlers.onDisconnect?.(); return;
    }
    if (!this.retries) this.handlers.onReconnecting?.();
    const delay = Math.min(8000, 750 * 2 ** this.retries++);
    this.retryTimer = setTimeout(async () => {
      try { await this.connect(); }
      catch (e) { this.lost(e); return; }
      if (!this.closed) this.sendHost(this.hello);
    }, delay);
  }

  resetChannel() {
    clearTimeout(this.greetingTimer);
    clearTimeout(this.retryTimer);
    this.write = null;
    this.ready = false;
    this.dispose();
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    window.removeEventListener('pagehide', this.onLeave);
    this.finish?.(new Error('Connection cancelled.'));
    for (const id of this.links.keys()) this.drop(id);
    this.resetChannel();
  }
}

class PeerTransport extends RoomTransport {
  openChannel() {
    if (typeof Peer === 'undefined') throw new Error('Could not load multiplayer. Refresh the page.');
    this.id = this.hosting ? this.room : connectionId();
    const peer = this.peer = new Peer(this.id, { debug: 1 });
    const current = () => this.peer === peer && !this.closed;
    let retry = 0;
    peer.on('open', () => {
      if (!current()) return;
      retry = 0;
      clearTimeout(this.signalTimer);
      if (this.hosting) { this.finish?.(); return; }
      // PeerJS binary supports chunking for long game logs. The JSON
      // serializer would reject snapshots above a single message's MTU.
      const conn = peer.connect(this.room, { reliable: true, serialization: 'binary' });
      if (!conn) { this.lost(); return; }
      conn.on('open', () => {
        if (!current() || !this.finish) return;
        this.write = msg => conn.send(msg);
        this.finish();
      });
      conn.on('data', msg => { if (current()) this.fromHost(msg); });
      conn.on('close', () => { if (current()) this.lost(); });
      conn.on('error', () => { if (current()) this.lost(); });
    });
    peer.on('connection', conn => {
      if (!this.hosting || !current()) { conn.close(); return; }
      const id = connectionId();
      conn.on('open', () => {
        if (!current()) { conn.close(); return; }
        this.register(id, msg => conn.send(msg), () => conn.close());
      });
      conn.on('data', msg => { if (current()) this.receive(id, msg); });
      conn.on('close', () => this.drop(id, true));
      conn.on('error', () => this.drop(id, true));
    });
    peer.on('error', e => {
      if (!current() || !this.finish) return;
      if (e.type === 'unavailable-id') this.finish(roomTaken());
      else if (e.type === 'peer-unavailable') this.finish(new Error('No room with that code.'));
      else this.finish(new Error(e.message || 'Cannot connect to the room server.'));
    });
    // A broker outage need not interrupt existing peer-to-peer links. The
    // host restores signalling in the background to accept future guests.
    const reconnect = () => {
      if (!current() || !this.hosting || !peer.disconnected || peer.destroyed) return;
      clearTimeout(this.signalTimer);
      this.signalTimer = setTimeout(() => {
        if (!current() || !peer.disconnected) return;
        try { peer.reconnect(); } catch { reconnect(); }
      }, Math.min(15000, 1000 * 2 ** retry++));
    };
    peer.on('disconnected', reconnect);
    peer.on('close', () => { if (current() && !this.hosting) this.lost(); });
  }

  dispose() {
    clearTimeout(this.signalTimer);
    const peer = this.peer;
    this.peer = null;
    peer?.destroy();
  }
}

class LocalTransport extends RoomTransport {
  openChannel() {
    const ch = this.ch = new BroadcastChannel(this.room);
    const id = this.id = connectionId();
    const post = (to, kind, msg) => ch.postMessage({ from: id, to, kind, msg });
    ch.onmessage = ({data: m}) => {
      if (this.ch !== ch || !m || typeof m.from !== 'string') return;
      if (this.hosting) {
        if (m.kind === 'taken' && m.to === id) { this.finish?.(roomTaken()); return; }
        if (m.kind === 'probe') {
          if (!this.finish || id < m.from) post(m.from, 'taken');
          else this.finish(roomTaken());
          return;
        }
        if (m.kind === 'connect' && !this.finish) {
          if (!this.links.has(m.from)) this.register(m.from, msg => post(m.from, 'data', msg), () => post(m.from, 'bye'));
          if (this.links.has(m.from)) post(m.from, 'welcome');
          return;
        }
        if (m.to !== id) return;
        if (m.kind === 'bye') this.drop(m.from, true);
        if (m.kind === 'data') this.receive(m.from, m.msg);
      } else if (m.to === id) {
        if (m.kind === 'welcome' && this.finish) {
          this.hostId = m.from;
          this.write = msg => post(m.from, 'data', msg);
          this.finish(); return;
        }
        if (m.from !== this.hostId) return;
        if (m.kind === 'bye') this.lost();
        if (m.kind === 'data') this.fromHost(m.msg);
      }
    };
    if (this.hosting) {
      // Simultaneous attempts are resolved by sorting the random tab IDs.
      post('*', 'probe');
      this.localTimer = setTimeout(() => this.finish?.(), 150);
    } else {
      post('*', 'connect');
      this.localTimer = setTimeout(() => this.finish?.(new Error('No local host found in this browser.')), 3000);
    }
  }

  dispose() {
    clearTimeout(this.localTimer);
    if (this.ch && this.hostId) this.ch.postMessage({ from: this.id, to: this.hostId, kind: 'bye' });
    this.hostId = null;
    this.ch?.close();
    this.ch = null;
  }
}

function makeTransport() {
  return new URLSearchParams(location.search).get('local') === '1' ? new LocalTransport() : new PeerTransport();
}
