// Hit-stop: freeze the *render/prediction* for a few ticks so a hit feels
// weighty. The authoritative sim keeps ticking; this only pauses the client's
// visual stepping of the fighters (and the local sim, in solo mode).

export class HitStop {
  constructor() {
    this.frames = 0;
  }

  trigger(frames) {
    this.frames = Math.max(this.frames, frames);
  }

  // Returns true while frozen. Decrement once per simulation tick.
  tick() {
    if (this.frames > 0) {
      this.frames--;
      return true;
    }
    return false;
  }

  reset() {
    this.frames = 0;
  }
}