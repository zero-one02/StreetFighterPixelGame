// FightView owns everything that is rendered but not simulated: the camera, the
// effect systems, the HUD, and the draw pipeline. Both the local (solo/2P) and the
// online scene feed it fighter states + hit events and it draws the same way.

import { drawStage } from '../render/stage.js';
import { drawShadow, drawFighter } from '../render/fighterRenderer.js';
import { Camera } from '../render/camera.js';
import { Particles } from '../effects/particles.js';
import { HitStop } from '../effects/hitstop.js';
import { Shake } from '../effects/shake.js';
import { Flash } from '../effects/flash.js';
import { KoSlowmo } from '../effects/koSlowmo.js';
import { Hud } from '../ui/hud.js';
import { MOVES } from '../../shared/moves.js';
import { VIEW_W, VIEW_H } from '../../shared/constants.js';

export class FightView {
  constructor() {
    this.camera = new Camera();
    this.particles = new Particles();
    this.hitstop = new HitStop();
    this.flash = new Flash();
    this.slowmo = new KoSlowmo();
    this.hud = new Hud();
    this.roundOverFired = false;
    this.prevOnGround = [true, true];
    this.debug = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');
  }

  reset() {
    this.camera.shake.reset();
    this.hitstop.reset();
    this.flash.reset();
    this.slowmo.reset();
    this.particles = new Particles();
    this.roundOverFired = false;
    this.prevOnGround = [true, true];
  }

  // Consume a hitEvent and fire the matching effects.
  applyHitEvent(ev, fighters) {
    const victim = fighters[ev.victim];
    const attacker = fighters[ev.attacker];
    const facing = attacker ? attacker.facing : 1;
    if (ev.kind === 'hit') {
      this.hitstop.trigger(ev.hitstop);
      this.camera.shake.trigger(ev.shake);
      this.particles.hitSpark(ev.x, ev.y, facing, ev.damage / 12);
      if (victim) victim.hitFlashTimer = Math.max(victim.hitFlashTimer, 4);
      if (ev.damage >= 11) this.flash.trigger(ev.shake);
    } else if (ev.kind === 'block') {
      this.hitstop.trigger(ev.hitstop);
      this.camera.shake.trigger(ev.shake);
      this.particles.blockSpark(ev.x, ev.y, facing);
    }
  }

  // Called when a round ends to trigger KO slow-mo.
  onRoundEnd(reason) {
    if (reason === 'ko' || reason === 'double_ko') this.slowmo.trigger();
    this.hud.showCenter(reason === 'timeup' ? 'TIME UP' : 'K.O.', 110);
  }

  // Advance effect timers. `dt` in ticks. `frozen` = hit-stop active.
  update(dt, fighters) {
    this.camera.shake.update(dt);
    this.flash.update(dt);
    this.particles.update(dt);
    for (const f of fighters) {
      if (f.hitFlashTimer > 0) f.hitFlashTimer -= dt;
      // landing dust (rising edge of onGround)
      const idx = f.index ?? 0;
      if (f.onGround && !this.prevOnGround[idx] && this.prevOnGround[idx] !== undefined) {
        this.particles.dust(f.x, f.y);
      }
      this.prevOnGround[idx] = f.onGround;
    }
    this.camera.update(fighters[0], fighters[1]);
    this.hud.update(dt, fighters);
  }

  // Draw a full frame. `fighters` are render-ready states (local prediction /
  // interpolation / local sim), charIds = [id0, id1].
  draw(ctx, fighters, rules, charIds, names) {
    const off = this.camera.offset();

    ctx.save();
    ctx.translate(off.x, off.y);

    drawStage(ctx, this.camera.x);

    // shadows + fighters (draw remote/second first so local renders on top)
    const order = [1, 0];
    for (const i of order) {
      const f = fighters[i];
      if (!f) continue;
      const [sx, sy] = this.camera.toScreen(f.x, f.y);
      drawShadow(ctx, f, sx, sy);
    }
    for (const i of order) {
      const f = fighters[i];
      if (!f) continue;
      const [sx, sy] = this.camera.toScreen(f.x, f.y);
      drawFighter(ctx, f, sx, sy, charIds[i]);
    }

    // debug hitboxes
    if (this.debug) this.drawDebug(ctx, fighters);

    this.particles.draw(ctx, 0, 0);

    ctx.restore();

    // HUD (screen space, not shaken)
    this.hud.draw(ctx, fighters, rules, names);
    this.flash.draw(ctx, VIEW_W, VIEW_H);
  }

  drawDebug(ctx, fighters) {
    for (const f of fighters) {
      if (!f) continue;
      const [sx, sy] = this.camera.toScreen(f.x, f.y);
      // hurtbox approx from stance
      const h = f.state === 'crouch' || f.state === 'crouch_block' ? 36 : f.onGround ? 56 : 48;
      ctx.strokeStyle = 'rgba(0,255,0,0.6)';
      ctx.strokeRect(sx - 11, sy - h, 22, h);
      // active hitbox
      if (f.move && MOVES[f.move]) {
        const mv = MOVES[f.move];
        if (f.moveFrame >= mv.startup && f.moveFrame < mv.startup + mv.active) {
          const hb = mv.hitbox;
          const hx = f.facing === 1 ? sx + hb.x : sx - hb.x - hb.w;
          ctx.strokeStyle = 'rgba(255,0,0,0.8)';
          ctx.strokeRect(hx, sy + hb.y, hb.w, hb.h);
        }
      }
    }
  }
}