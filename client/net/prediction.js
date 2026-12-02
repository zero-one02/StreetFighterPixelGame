// Client-side prediction for the LOCAL fighter. We step the local fighter ahead
// using unacked inputs, then reconcile against each server snapshot by hard-setting
// to server state and replaying the still-pending inputs. Small corrections are
// smoothed; large ones snap. Hit/block are never predicted visually (sparks come
// only from server hitEvents).

import { createFighter, stepFighter } from '../../shared/fighter.js';
import { STAGE } from '../../shared/constants.js';

const SNAP_THRESHOLD_PX = 5;

export class Prediction {
  constructor(slot) {
    this.slot = slot; // 0 or 1
    this.local = null;
    this.pending = []; // [{seq, mask}]
    this.seq = 0;
    this.lastInput = 0;
    this.prevInput = 0;
    this.oppX = STAGE.right / 2;
    this.snapError = 0; // remaining smoothing frames
    this.snapFrom = null;
  }

  init(state) {
    this.local = createFighter({ x: state.x, facing: state.facing, index: this.slot });
    this.applyServerState(state);
    this.pending = [];
  }

  // Record this tick's input and advance the local prediction.
  step(mask) {
    this.prevInput = this.lastInput;
    this.lastInput = mask;
    const seq = ++this.seq;
    this.pending.push({ seq, mask });
    if (this.pending.length > 30) this.pending.shift(); // safety
    stepFighter(this.local, mask, this.oppX, []);
  }

  // Reconcile against the authoritative snapshot for my fighter.
  reconcile(serverState, ack) {
    // drop acked inputs
    this.pending = this.pending.filter((p) => p.seq > ack);

    const before = this.local ? { x: this.local.x, y: this.local.y, state: this.local.state } : null;

    // hard-set to server truth
    this.applyServerState(serverState);
    // replay pending inputs to re-derive the predicted pose
    for (const p of this.pending) {
      stepFighter(this.local, p.mask, this.oppX, []);
    }

    // decide snap vs smooth
    if (before) {
      const dx = Math.abs(before.x - this.local.x);
      const stateChanged = before.state !== this.local.state;
      if (dx > SNAP_THRESHOLD_PX || stateChanged) {
        // snap (the correction is the correction)
      } else if (dx > 0.5) {
        // smooth a touch: nudge toward server without a hard jump
        this.local.x = before.x + (this.local.x - before.x) * 0.5;
      }
    }
  }

  applyServerState(s) {
    if (!this.local) {
      this.local = createFighter({ x: s.x, facing: s.facing, index: this.slot });
    }
    const L = this.local;
    L.x = s.x; L.y = s.y; L.vx = s.vx; L.vy = s.vy;
    L.facing = s.facing; L.state = s.state; L.move = s.move; L.moveFrame = s.moveFrame;
    L.health = s.health; L.stun = s.stun; L.combo = s.combo; L.onGround = s.onGround;
    L.hitFlashTimer = s.hitFlashTimer;
  }
}