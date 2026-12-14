// ============================================================================
// NETWORK — host-authoritative star topology.
// PeerTransport: WebRTC via PeerJS (works across the internet, needs the free PeerJS broker).
// LocalTransport: BroadcastChannel between tabs of the same browser (?local=1), for testing.
// Both expose the same interface:
//   host(code, {onMessage(fromId,msg), onConnect(id), onDisconnect(id)}) -> Promise
//   join(code, {onMessage(msg), onDisconnect()}) -> Promise
//   send(toId,msg) / broadcast(msg) (host) ; sendHost(msg) (client)
// ============================================================================
'use strict';

const ROOM_PREFIX = 'oslo-rent-v1-';

class PeerTransport {
  constructor() { this.conns = new Map(); this.peer = null; this.hostConn = null; }

  _newPeer(id) {
    return new Promise((resolve, reject) => {
      const peer = id ? new Peer(id, { debug: 1 }) : new Peer({ debug: 1 });
      const t = setTimeout(() => reject(new Error('Could not reach the matchmaking server.')), 15000);
      peer.on('open', () => { clearTimeout(t); resolve(peer); });
      peer.on('error', (e) => { clearTimeout(t); reject(e); });
    });
  }

  async host(code, h) {
    this.peer = await this._newPeer(ROOM_PREFIX + code);
    this.peer.on('connection', (conn) => {
      conn.on('open', () => { this.conns.set(conn.peer, conn); h.onConnect(conn.peer); });
      conn.on('data', (d) => h.onMessage(conn.peer, d));
      conn.on('close', () => { this.conns.delete(conn.peer); h.onDisconnect(conn.peer); });
      conn.on('error', () => { this.conns.delete(conn.peer); h.onDisconnect(conn.peer); });
    });
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) {} });
    return this.peer.id;
  }

  async join(code, h) {
    this.peer = await this._newPeer(null);
    return new Promise((resolve, reject) => {
      const conn = this.peer.connect(ROOM_PREFIX + code, { reliable: true, serialization: 'json' });
      const t = setTimeout(() => reject(new Error('Room not found or host unreachable.')), 15000);
      this.peer.on('error', (e) => { clearTimeout(t); reject(e.type === 'peer-unavailable' ? new Error('No room with that code.') : e); });
      conn.on('open', () => { clearTimeout(t); this.hostConn = conn; resolve(this.peer.id); });
      conn.on('data', (d) => h.onMessage(d));
      conn.on('close', () => h.onDisconnect());
    });
  }

  send(id, msg) { const c = this.conns.get(id); if (c && c.open) c.send(msg); }
  broadcast(msg) { for (const c of this.conns.values()) if (c.open) c.send(msg); }
  sendHost(msg) { if (this.hostConn && this.hostConn.open) this.hostConn.send(msg); }
}

class LocalTransport {
  constructor() { this.id = 'tab-' + Math.random().toString(36).slice(2, 9); this.ch = null; }

  async host(code, h) {
    this.ch = new BroadcastChannel(ROOM_PREFIX + code);
    this.known = new Set();
    this.ch.onmessage = (e) => {
      const m = e.data;
      if (m.to !== 'host') return;
      if (m.kind === 'hello') { this.known.add(m.from); this.ch.postMessage({ to: m.from, kind: 'welcome' }); h.onConnect(m.from); return; }
      if (m.kind === 'bye') { this.known.delete(m.from); h.onDisconnect(m.from); return; }
      h.onMessage(m.from, m.msg);
    };
    return this.id;
  }

  async join(code, h) {
    this.ch = new BroadcastChannel(ROOM_PREFIX + code);
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('No room with that code (local mode: host must be a tab in this browser).')), 3000);
      this.ch.onmessage = (e) => {
        const m = e.data;
        if (m.to !== this.id && m.to !== '*') return;
        if (m.kind === 'welcome') { clearTimeout(t); resolve(this.id); return; }
        h.onMessage(m.msg);
      };
      window.addEventListener('beforeunload', () => this.ch.postMessage({ to: 'host', from: this.id, kind: 'bye' }));
      this.ch.postMessage({ to: 'host', from: this.id, kind: 'hello' });
    });
  }

  send(id, msg) { this.ch.postMessage({ to: id, kind: 'msg', msg }); }
  broadcast(msg) { this.ch.postMessage({ to: '*', kind: 'msg', msg }); }
  sendHost(msg) { this.ch.postMessage({ to: 'host', from: this.id, kind: 'msg', msg }); }
}

function makeTransport() {
  const local = new URLSearchParams(location.search).get('local') === '1';
  return local ? new LocalTransport() : new PeerTransport();
}
