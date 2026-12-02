// A Room holds up to two players and runs the AUTHORITATIVE simulation at a
// fixed 60 Hz with drift correction. Clients send per-tick input masks; the room
// steps the shared FightSim and broadcasts a compact snapshot each tick.

import { FightSim } from '../shared/sim.js';
import { Msg } from '../shared/protocol.js';
import { TICK_RATE, DT } from '../shared/constants.js';

const SNAPSHOT_EVERY = 1; // broadcast every tick (LAN is cheap; keeps interp smooth)

export class Room {
  constructor(code) {
    this.code = code;
    this.clients = [null, null]; // { socket, name, seq, lastInput, tick }
    this.spectators = new Set();
    this.sim = null;
    this.running = false;
    this.inputs = [0, 0];
    this.seq = [0, 0];
    this.lastAck = [0, 0];
    this.started = false;
    this.charSelect = [null, null];
    this.ready = [false, false];
    this.roundEnding = false;
  }

  addClient(socket, name) {
    const slot = this.clients[0] ? (this.clients[1] ? -1 : 1) : 0;
    if (slot === -1) {
      this.spectators.add(socket);
      return { slot: -1 };
    }
    const client = { socket, name, slot };
    this.clients[slot] = client;
    socket.roomSlot = slot;
    socket.room = this;
    return { slot };
  }

  removeClient(socket) {
    const slot = socket.roomSlot;
    if (slot === 0 || slot === 1) {
      this.clients[slot] = null;
      this.inputs[slot] = 0;
    }
    this.spectators.delete(socket);
    if (this.clients[0] === null && this.clients[1] === null) return true; // empty -> close
    this.broadcast({ type: Msg.ROOM_CLOSED, reason: 'peer_left' });
    this.running = false;
    return false;
  }

  bothReady() {
    return this.clients[0] && this.clients[1] && this.ready[0] && this.ready[1];
  }

  start(seed) {
    this.sim = new FightSim(seed);
    this.started = true;
    this.roundEnding = false;
    for (const c of this.clients) {
      if (c) c.socket.send(JSON.stringify({
        type: Msg.START,
        seed,
        charP1: this.charSelect[0] || 'ryu',
        charP2: this.charSelect[1] || 'ken',
        round: this.sim.rules.round,
        tick: this.sim.tick,
      }));
    }
    this.running = true;
    this.loop();
  }

  loop() {
    if (!this.running) return;
    let next = Date.now();
    const step = () => {
      if (!this.running) return;
      next += DT * 1000;
      this.tickOnce();
      const now = Date.now();
      const wait = next - now;
      if (wait > 0) setTimeout(step, wait);
      else setTimeout(step, 0); // fell behind; catch up without sleeping
    };
    step();
  }

  tickOnce() {
    if (!this.sim) return;
    const events = this.sim.step(this.inputs);

    // Ack the highest applied seq back to each client via the snapshot.
    const snap = this.sim.snapshotState();
    if (SNAPSHOT_EVERY && this.sim.tick % SNAPSHOT_EVERY === 0) {
      const payload = {
        type: Msg.SNAPSHOT,
        ...snap,
        ack: [...this.seq],
        hits: events.filter((e) => e.kind), // hitEvents carry a `kind`
      };
      this.broadcast(payload);
    }

    // Handle round end / match end notifications.
    for (const ev of events) {
      if (ev.type === 'roundEnd') {
        this.broadcast({ type: Msg.ROUND_END, winner: ev.winner, pips: ev.pips, reason: ev.reason, matchOver: ev.matchOver });
        if (!ev.matchOver) {
          // pause, reset for next round, then continue the loop
          this.roundEnding = true;
          setTimeout(() => {
            if (!this.running) return;
            this.sim.startNextRound();
            this.roundEnding = false;
          }, 1500);
        } else {
          this.running = false;
          this.broadcast({ type: Msg.MATCH_END, winner: ev.winner });
        }
      }
    }
  }

  applyInput(slot, seq, mask) {
    if (slot !== 0 && slot !== 1) return;
    // Only accept newer seqs (drop stale/duplicate).
    if (seq >= (this.seq[slot] ?? 0)) {
      this.seq[slot] = seq;
      this.inputs[slot] = mask;
    }
  }

  broadcast(obj) {
    const data = JSON.stringify(obj);
    for (const c of this.clients) if (c) c.socket.send(data);
    for (const s of this.spectators) s.send(data);
  }
}