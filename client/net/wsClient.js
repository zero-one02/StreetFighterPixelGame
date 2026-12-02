// WebSocket client. Connects through the Vite proxy (same origin /ws), sends a
// per-tick input, receives snapshots + hit events, and measures RTT.

import { Msg } from '../../shared/protocol.js';

export class WsClient {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.handlers = new Map();
    this.slot = 0;
    this.pingTimer = null;
  }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
  }

  off(type, fn) {
    const set = this.handlers.get(type);
    if (set) set.delete(fn);
  }

  connect() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${location.host}/ws`;
    this.ws = new WebSocket(url);
    this.ws.onopen = () => {
      this.connected = true;
      this.emit('open', {});
      this.pingTimer = setInterval(() => this.send({ type: Msg.PING, t: performance.now() }), 1000);
    };
    this.ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.type === Msg.PONG) {
        this.emit('rtt', { rtt: performance.now() - msg.t });
        return;
      }
      this.emit(msg.type, msg);
    };
    this.ws.onclose = () => {
      this.connected = false;
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.emit('close', {});
    };
    this.ws.onerror = () => {};
  }

  send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  sendInput(seq, mask) {
    this.send({ type: Msg.INPUT, seq, mask });
  }

  emit(type, data) {
    const set = this.handlers.get(type);
    if (set) for (const fn of set) fn(data);
  }

  close() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.ws) this.ws.close();
  }
}