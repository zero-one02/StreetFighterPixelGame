// The Fighter is a plain state object; all behavior is pure functions so the
// authoritative server and the client's prediction/localSim run identical code.
// Origin (x, y) is the fighter's feet-center on the floor plane. facing is +1
// (right) or -1 (left).

import { PHYS, BODY, STAGE } from './constants.js';
import { INPUT, isDown, pressed, DIRECTIONS } from './input.js';
import { STATE, MOVES, pickMove } from './moves.js';

// Create a fresh fighter state.
export function createFighter({ x, facing, index }) {
  return {
    index, // 0 or 1
    x,
    y: STAGE.floorY,
    vx: 0,
    vy: 0,
    facing, // +1 / -1
    state: STATE.IDLE,
    health: 100,
    // attack state
    move: null, // MOVES key while in ATTACK
    moveFrame: 0, // ticks elapsed in the move
    hasHit: false, // one hit per move
    // stun / stun frames remaining
    stun: 0,
    combo: 0, // consecutive hits landed on the opponent (attacker's counter)
    onGround: true,
    // block detection needs the previous tick's input for edges
    prevInput: 0,
    // bookkeeping for effects (attacker-side combo display)
    comboDisplay: 0,
    comboDisplayTimer: 0,
    justLanded: false, // rising edge consumed by the renderer for dust
    hitFlashTimer: 0, // white silhouette frames after being hit
  };
}

export function isAttacking(f) {
  return f.state === STATE.ATTACK && f.move != null;
}

export function isAirborne(f) {
  return !f.onGround;
}

export function isCrouching(f) {
  return f.state === STATE.CROUCH || f.state === STATE.CROUCH_BLOCK;
}

export function isInHitstun(f) {
  return f.state === STATE.HIT || f.state === STATE.KNOCKDOWN || f.state === STATE.KO;
}

// Current hurtbox in world space. Height depends on stance.
export function getHurtbox(f) {
  const h = f.state === STATE.KO ? BODY.crouchH
    : isCrouching(f) ? BODY.crouchH
    : isAirborne(f) ? BODY.airH
    : BODY.standH;
  const w = BODY.standW;
  return { x: f.x - w / 2, y: f.y - h, w, h };
}

// Advance one fighter by one tick given its input mask and the previous mask.
// `opponentX` is used to auto-face when grounded and neutral.
export function stepFighter(f, input, oppX, events) {
  f.prevInput = f._lastInput ?? 0;
  f._lastInput = input;

  f.justLanded = false;

  // --- facing: auto-face the opponent when grounded and not committed ---
  if (f.onGround && !isAttacking(f) && !isInHitstun(f)) {
    f.facing = oppX >= f.x ? 1 : -1;
  }

  // --- hitstun countdown ---
  if (f.state === STATE.HIT || f.state === STATE.KNOCKDOWN) {
    if (f.stun > 0) f.stun--;
    if (f.stun <= 0 && f.onGround) {
      f.state = STATE.IDLE;
      f.combo = 0;
    }
  }

  switch (f.state) {
    case STATE.KO:
      stepPhysics(f, 0);
      return;
    case STATE.HIT:
    case STATE.KNOCKDOWN:
      stepPhysics(f, 0);
      return;
    case STATE.ATTACK:
      stepAttack(f, input, events);
      return;
    default:
      break;
  }

  // --- free states: idle / walk / crouch / jump / block ---
  const crouching = isDown(input, INPUT.DOWN) && f.onGround;
  const holdingBack = isDown(input, f.facing === 1 ? INPUT.LEFT : INPUT.RIGHT);
  const canBlock = f.onGround && !crouching ? holdingBack : crouching && holdingBack;

  // Start a move?
  const mvKey = pickMove(input, f.prevInput, crouching, !f.onGround);
  if (mvKey) {
    startMove(f, mvKey);
    return;
  }

  if (f.onGround) {
    if (holdingBack && !crouching) {
      f.state = STATE.BLOCK;
      f.vx = 0;
    } else if (crouching && holdingBack) {
      f.state = STATE.CROUCH_BLOCK;
      f.vx = 0;
    } else if (crouching) {
      f.state = STATE.CROUCH;
      f.vx = 0;
    } else if (isDown(input, INPUT.LEFT) || isDown(input, INPUT.RIGHT)) {
      const dir = isDown(input, INPUT.RIGHT) ? 1 : -1;
      f.state = STATE.WALK;
      f.vx = dir * (dir === f.facing ? PHYS.walkSpeed : PHYS.walkBackSpeed);
    } else {
      f.state = STATE.IDLE;
      f.vx = 0;
    }

    // Jump
    if (pressed(input, f.prevInput, INPUT.UP) && f.state !== STATE.CROUCH && f.state !== STATE.CROUCH_BLOCK) {
      f.vy = PHYS.jumpVelocity;
      f.onGround = false;
      f.vx = (isDown(input, INPUT.RIGHT) ? 1 : isDown(input, INPUT.LEFT) ? -1 : 0) * PHYS.jumpForward;
      f.state = STATE.JUMP;
    } else {
      f.vx = f.state === STATE.WALK ? f.vx : 0;
    }
  } else {
    // airborne, non-attack
    f.state = STATE.JUMP;
  }

  stepPhysics(f, f.vx);
}

function startMove(f, key) {
  f.state = STATE.ATTACK;
  f.move = key;
  f.moveFrame = 0;
  f.hasHit = false;
  const mv = MOVES[key];
  // slight forward step-in for grounded normals/special
  if (f.onGround) {
    f.vx = f.facing * (mv.id === 'special' ? 1.2 : 0.8);
  }
}

function stepAttack(f, input, events) {
  const mv = MOVES[f.move];
  const total = mv.startup + mv.active + mv.recovery;
  f.moveFrame++;

  // Apply attack momentum then friction
  if (f.onGround) f.vx *= 0.82;

  // Allow cancel into a cancelable follow-up after the move connected
  if (f.hasHit && mv.cancelable.length && f.moveFrame > mv.startup + mv.active) {
    const next = pickMove(input, f.prevInput, isDown(input, INPUT.DOWN) && f.onGround, !f.onGround);
    if (next && mv.cancelable.includes(next)) {
      startMove(f, next);
      return;
    }
  }

  if (f.moveFrame >= total) {
    f.state = f.onGround ? STATE.IDLE : STATE.JUMP;
    f.move = null;
    f.moveFrame = 0;
  }
  stepPhysics(f, f.vx);
}

// Integrate velocity + gravity + floor + bounds.
function stepPhysics(f, intendedVx) {
  f.x += intendedVx;
  if (!f.onGround) {
    f.vy += PHYS.gravity;
    if (f.vy > PHYS.maxFallSpeed) f.vy = PHYS.maxFallSpeed;
    f.y += f.vy;
    f.x += f.vx * 0.4; // air momentum decays
    if (f.y >= STAGE.floorY) {
      f.y = STAGE.floorY;
      f.vy = 0;
      f.onGround = true;
      f.justLanded = true;
      if (f.state === STATE.ATTACK && f.move && MOVES[f.move].id.startsWith('jump')) {
        // landing cancels an air move
        f.state = STATE.IDLE;
        f.move = null;
        f.moveFrame = 0;
      } else if (f.state === STATE.JUMP || f.state === STATE.HIT) {
        if (f.state === STATE.HIT) f.state = STATE.KNOCKDOWN;
        else f.state = STATE.IDLE;
      }
    }
  } else {
    f.y = STAGE.floorY;
    f.vx *= PHYS.groundFriction;
  }
  // clamp to stage
  if (f.x < STAGE.left + 12) f.x = STAGE.left + 12;
  if (f.x > STAGE.right - 12) f.x = STAGE.right - 12;
}

// Apply a hit to `victim` (called from hitdetect on the authoritative sim).
// Mutates victim + attacker, and pushes a hitEvent onto `events`.
export function applyHit(victim, attacker, mv, events, tick, blocked) {
  if (blocked) {
    victim.state = victim.state === STATE.CROUCH_BLOCK ? STATE.CROUCH_BLOCK : STATE.BLOCK;
    victim.stun = mv.blockstun;
    victim.x -= attacker.facing * 1.2; // pushback
    events.push(makeHitEvent(tick, attacker, victim, mv, 'block'));
    return;
  }
  const wasCombo = victim.combo > 0;
  victim.combo = wasCombo ? victim.combo + 1 : 1;
  attacker.comboDisplay = victim.combo;
  attacker.comboDisplayTimer = 60;

  // damage scaling by combo
  const scale = Math.max(0.3, 1 - 0.1 * (victim.combo - 1));
  const dmg = Math.max(1, Math.round(mv.damage * scale));
  victim.health = Math.max(0, victim.health - dmg);

  victim.state = STATE.HIT;
  victim.stun = mv.hitstun;
  victim.hitFlashTimer = 4;
  victim.vx = attacker.facing * mv.knockback.vx;
  victim.vy = mv.knockback.vy;
  if (mv.knockback.vy < 0) victim.onGround = false; // launcher pops them up

  if (victim.health <= 0) {
    victim.state = STATE.KO;
    victim.onGround = false;
    victim.vy = -4;
  }
  events.push(makeHitEvent(tick, attacker, victim, mv, 'hit', dmg));
}

function makeHitEvent(tick, attacker, victim, mv, kind, dmg = 0) {
  // impact point: roughly where the hitbox meets the victim
  const hx = victim.x - attacker.facing * 8;
  const hy = victim.y - (isCrouching(victim) ? 20 : 36);
  return {
    tick,
    attacker: attacker.index,
    victim: victim.index,
    x: Math.round(hx),
    y: Math.round(hy),
    damage: dmg,
    kind,
    hitstun: mv.hitstun,
    hitstop: kind === 'hit' ? mv.hitstop : Math.max(2, mv.hitstop - 2),
    shake: kind === 'hit' ? mv.shake : Math.max(1, mv.shake - 2),
    combo: victim.combo,
  };
}