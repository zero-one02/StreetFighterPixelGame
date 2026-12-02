// Pooled pixel particles for hit-sparks, block-sparks and landing dust.
// Rendering draws 1-3px rects snapped to the low-res grid.

const MAX = 512;

export class Particles {
  constructor() {
    this.list = [];
    for (let i = 0; i < MAX; i++) {
      this.list.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, size: 1, color: '#fff', grav: 0, fade: true });
    }
    this.cursor = 0;
  }

  spawn(o) {
    const p = this.list[this.cursor];
    this.cursor = (this.cursor + 1) % MAX;
    Object.assign(p, { alive: true, grav: 0, fade: true, size: 1 }, o);
    p.maxLife = p.life;
  }

  // Hit-spark: a bright burst at the impact point.
  hitSpark(x, y, facing, strength = 1) {
    const n = Math.round(10 + 8 * strength);
    for (let i = 0; i < n; i++) {
      const a = (Math.random() * Math.PI) - Math.PI / 2; // mostly forward/up
      const sp = 1.5 + Math.random() * 3.5 * strength;
      const vx = Math.cos(a) * sp * (facing || 1) + (Math.random() - 0.5) * 2;
      const vy = Math.sin(a) * sp - 1;
      this.spawn({
        x, y, vx, vy,
        life: 10 + Math.random() * 10,
        size: Math.random() < 0.4 ? 2 : 1,
        color: pick(['#ffffff', '#fff3a0', '#ffd24a', '#ff9a2a']),
        grav: 0.12,
      });
    }
    // a couple of slower "embers"
    for (let i = 0; i < 4; i++) {
      this.spawn({
        x, y, vx: (Math.random() - 0.5) * 1.5, vy: -Math.random() * 2,
        life: 18 + Math.random() * 12, size: 1,
        color: pick(['#ff6a2a', '#ff3a1a']), grav: 0.06,
      });
    }
  }

  // Block spark: smaller, cooler colored.
  blockSpark(x, y, facing) {
    for (let i = 0; i < 7; i++) {
      const a = (Math.random() * Math.PI) - Math.PI / 2;
      const sp = 1 + Math.random() * 2.5;
      this.spawn({
        x, y, vx: Math.cos(a) * sp * (facing || 1), vy: Math.sin(a) * sp - 0.5,
        life: 10 + Math.random() * 6, size: 1,
        color: pick(['#ffffff', '#a0d8ff', '#5ab0ff']),
        grav: 0.05,
      });
    }
  }

  // Landing dust: grey puffs spreading horizontally at the feet.
  dust(x, y) {
    for (let i = 0; i < 6; i++) {
      const dir = i < 3 ? -1 : 1;
      this.spawn({
        x: x + dir * (2 + Math.random() * 4), y: y - Math.random() * 2,
        vx: dir * (0.5 + Math.random()), vy: -Math.random() * 0.8,
        life: 14 + Math.random() * 10, size: Math.random() < 0.5 ? 2 : 1,
        color: pick(['#cfcfcf', '#b0b0b0', '#e8e8e8']),
        grav: -0.01, fade: true,
      });
    }
  }

  update(dt = 1) {
    for (const p of this.list) {
      if (!p.alive) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.grav * dt;
      p.vx *= 0.96;
      p.life -= dt;
      if (p.life <= 0) p.alive = false;
    }
  }

  draw(ctx, ox = 0, oy = 0) {
    for (const p of this.list) {
      if (!p.alive) continue;
      const alpha = p.fade ? Math.max(0, Math.min(1, p.life / p.maxLife)) : 1;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x + ox), Math.round(p.y + oy), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}

function pick(arr) {
  return arr[(Math.random() * arr.length) | 0];
}