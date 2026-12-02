// Full-screen flash overlay (1 frame low-alpha white on heavy hits / KO).

export class Flash {
  constructor() {
    this.alpha = 0;
  }

  trigger(strength) {
    this.alpha = Math.max(this.alpha, Math.min(0.6, strength * 0.06));
  }

  update(dt = 1) {
    this.alpha *= Math.pow(0.7, dt);
    if (this.alpha < 0.01) this.alpha = 0;
  }

  draw(ctx, w, h) {
    if (this.alpha > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.alpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  reset() {
    this.alpha = 0;
  }
}