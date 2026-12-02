// Remote fighter interpolation. We keep a buffer of server snapshots and render
// the remote fighter slightly in the past (INTERP_DELAY ms) so jitter smooths out.
// Positions lerp; discrete fields (state, move frame) come from the older snapshot.

const INTERP_DELAY = 80; // ms
const BUFFER_MS = 400;

export class Interpolation {
  constructor() {
    this.buffer = []; // [{recvTime, state}]
  }

  push(state, recvTime) {
    this.buffer.push({ recvTime, state });
    // trim old entries
    const cutoff = recvTime - BUFFER_MS;
    while (this.buffer.length > 2 && this.buffer[0].recvTime < cutoff) this.buffer.shift();
  }

  // Returns an interpolated fighter-like state for rendering.
  sample(now) {
    const buf = this.buffer;
    if (buf.length === 0) return null;
    if (buf.length === 1) return buf[0].state;

    const target = now - INTERP_DELAY;
    // find two snapshots bracketing target
    let a = buf[0], b = buf[buf.length - 1];
    for (let i = 0; i < buf.length - 1; i++) {
      if (buf[i].recvTime <= target && buf[i + 1].recvTime >= target) {
        a = buf[i]; b = buf[i + 1];
        break;
      }
    }
    if (target >= b.recvTime) {
      // extrapolate one step using velocity, then hold
      const s = { ...b.state };
      const over = (now - b.recvTime) / 16.7;
      s.x = b.state.x + b.state.vx * Math.min(over, 3);
      return s;
    }
    const span = b.recvTime - a.recvTime;
    const t = span > 0 ? (target - a.recvTime) / span : 0;
    const s = { ...a.state };
    s.x = a.state.x + (b.state.x - a.state.x) * t;
    s.y = a.state.y + (b.state.y - a.state.y) * t;
    return s;
  }

  reset() {
    this.buffer = [];
  }
}