// Screen shake with exponential decay. The camera adds a random offset each
// render frame proportional to the current amplitude.

export class Shake {
  constructor() {
    this.amp = 0;
  }

  trigger(strength) {
    this.amp = Math.min(12, this.amp + strength);
  }

  update(dt = 1) {
    this.amp *= Math.pow(0.86, dt);
    if (this.amp < 0.05) this.amp = 0;
  }

  // Random offset for this frame.
  offset() {
    if (this.amp <= 0) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * 2 * this.amp,
      y: (Math.random() - 0.5) * 2 * this.amp,
    };
  }

  reset() {
    this.amp = 0;
  }
}