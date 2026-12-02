// KO slow-motion: scales the client render accumulator (render-only) so the
// final hit lingers. Never affects the network tick rate.

export class KoSlowmo {
  constructor() {
    this.scale = 1;
    this.timer = 0;
  }

  trigger() {
    this.timer = 70; // render-frames of slow-mo
    this.scale = 0.3;
  }

  // Called once per rendered frame (not per sim tick).
  update() {
    if (this.timer > 0) {
      this.timer--;
      // ramp back to normal toward the end
      if (this.timer < 20) this.scale = 0.3 + (1 - 0.3) * (1 - this.timer / 20);
    } else {
      this.scale = 1;
    }
    return this.scale;
  }

  reset() {
    this.scale = 1;
    this.timer = 0;
  }
}