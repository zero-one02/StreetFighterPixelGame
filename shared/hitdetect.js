// Authoritative hit detection and fighter separation. Runs on the server sim
// (and in localSim) after both fighters have stepped, once per tick.

import { MOVES, STATE } from './moves.js';
import { getHurtbox, isAttacking, isInHitstun, applyHit } from './fighter.js';
import { PHYS } from './constants.js';
import { INPUT, isDown } from './input.js';

function aabb(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// World-space hitbox for an attacker mid-move, mirrored by facing.
export function getActiveHitbox(f) {
  if (!isAttacking(f)) return null;
  const mv = MOVES[f.move];
  if (f.hasHit) return null;
  const t = f.moveFrame;
  if (t < mv.startup || t >= mv.startup + mv.active) return null;
  const hb = mv.hitbox;
  const x = f.facing === 1 ? f.x + hb.x : f.x - hb.x - hb.w;
  return { x, y: f.y + hb.y, w: hb.w, h: hb.h };
}

// Should the victim be considered blocking this attack?
function isBlocking(victim, attacker, mv) {
  if (victim.onGround === false) return false; // can't block in the air
  if (isInHitstun(victim)) return false;
  if (victim.state !== STATE.BLOCK && victim.state !== STATE.CROUCH_BLOCK) return false;
  // must be facing the attacker
  const facingAttacker = (attacker.x >= victim.x && victim.facing === 1) ||
    (attacker.x < victim.x && victim.facing === -1);
  if (!facingAttacker) return false;
  // low attacks must be blocked crouching; overheads must be blocked standing
  if (mv.guard === 'low') return victim.state === STATE.CROUCH_BLOCK;
  if (mv.guard === 'overhead') return victim.state === STATE.BLOCK;
  return true; // high is blocked by either grounded block
}

// Resolve attacks for this tick. `events` collects hitEvents.
export function resolveHits(fighters, inputMasks, events, tick) {
  const [a, b] = fighters;
  tryHit(a, b, inputMasks[1], events, tick);
  tryHit(b, a, inputMasks[0], events, tick);
}

function tryHit(attacker, victim, victimInput, events, tick) {
  const hb = getActiveHitbox(attacker);
  if (!hb) return;
  const mv = MOVES[attacker.move];
  const hurt = getHurtbox(victim);
  if (!aabb(hb, hurt)) return;

  const blocked = isBlocking(victim, attacker, mv);
  attacker.hasHit = true;
  applyHit(victim, attacker, mv, events, tick, blocked);
}

// Keep the two fighters from overlapping (a simple pushbox).
export function resolvePushbox(fighters) {
  const [a, b] = fighters;
  if (a.onGround !== b.onGround) {
    // allow some overlap when one is airborne and crossing up; still nudge ground one
  }
  const minGap = PHYS.pushboxWidth;
  const dx = b.x - a.x;
  const dist = Math.abs(dx);
  if (dist < minGap && dist > 0.0001) {
    const push = (minGap - dist) / 2;
    const sign = dx > 0 ? 1 : -1;
    a.x -= sign * push;
    b.x += sign * push;
    clampBoth(a, b);
  } else if (dist === 0) {
    a.x -= minGap / 2;
    b.x += minGap / 2;
    clampBoth(a, b);
  }
}

function clampBoth(a, b) {
  const lo = PHYS.pushboxWidth / 2 + 12;
  const hi = 768 - lo;
  a.x = Math.max(lo, Math.min(hi, a.x));
  b.x = Math.max(lo, Math.min(hi, b.x));
}