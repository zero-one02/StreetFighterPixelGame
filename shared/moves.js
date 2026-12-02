// Frame data for every move. All timing is in ticks (60 ticks = 1 second).
// hitbox is facing-relative: positive x is "forward" from the fighter origin,
// and the renderer/fighter mirrors it by `facing`.
// A move's total duration is startup + active + recovery.

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  CROUCH: 'crouch',
  JUMP: 'jump',
  BLOCK: 'block',
  CROUCH_BLOCK: 'crouch_block',
  ATTACK: 'attack',
  HIT: 'hit', // in hitstun
  KNOCKDOWN: 'knockdown',
  KO: 'ko',
};

// Each move:
//  id, startup, active, recovery
//  hitbox: {x, y, w, h} relative to origin (y up-negative), facing-relative x
//  damage, hitstun, blockstun, knockback {vx, vy}, launcher
//  hitstop, shake  -> drive the hit effects
//  cancelable: which own moves can cancel this one's recovery (basic combo links)
//  guard: 'high' | 'low' | 'overhead' (low must be blocked crouching, overhead standing)

export const MOVES = {
  lightPunch: {
    id: 'lightPunch', name: 'Light Punch',
    startup: 3, active: 3, recovery: 6,
    hitbox: { x: 12, y: -42, w: 22, h: 8 },
    damage: 5, hitstun: 14, blockstun: 8,
    knockback: { vx: 2.0, vy: 0 },
    hitstop: 5, shake: 2,
    guard: 'high', cancelable: ['lightKick', 'heavyPunch'],
  },
  heavyPunch: {
    id: 'heavyPunch', name: 'Heavy Punch',
    startup: 7, active: 4, recovery: 14,
    hitbox: { x: 14, y: -44, w: 26, h: 12 },
    damage: 11, hitstun: 22, blockstun: 12,
    knockback: { vx: 4.5, vy: -2 },
    hitstop: 9, shake: 5,
    guard: 'high', cancelable: [],
  },
  lightKick: {
    id: 'lightKick', name: 'Light Kick',
    startup: 4, active: 3, recovery: 8,
    hitbox: { x: 14, y: -30, w: 24, h: 8 },
    damage: 5, hitstun: 13, blockstun: 8,
    knockback: { vx: 2.4, vy: 0 },
    hitstop: 5, shake: 2,
    guard: 'high', cancelable: ['heavyKick'],
  },
  heavyKick: {
    id: 'heavyKick', name: 'Heavy Kick',
    startup: 9, active: 4, recovery: 18,
    hitbox: { x: 16, y: -36, w: 30, h: 10 },
    damage: 13, hitstun: 26, blockstun: 14,
    knockback: { vx: 6.0, vy: -3 },
    hitstop: 11, shake: 6,
    guard: 'high', cancelable: [],
  },
  crouchLight: {
    id: 'crouchLight', name: 'Crouch Light',
    startup: 3, active: 3, recovery: 7,
    hitbox: { x: 12, y: -18, w: 22, h: 8 },
    damage: 4, hitstun: 12, blockstun: 7,
    knockback: { vx: 1.6, vy: 0 },
    hitstop: 4, shake: 2,
    guard: 'low', cancelable: ['crouchHeavy'],
  },
  crouchHeavy: {
    id: 'crouchHeavy', name: 'Sweep',
    startup: 7, active: 4, recovery: 18,
    hitbox: { x: 12, y: -10, w: 30, h: 10 },
    damage: 10, hitstun: 24, blockstun: 12,
    knockback: { vx: 5.0, vy: -4 },
    hitstop: 9, shake: 5,
    guard: 'low', cancelable: [],
  },
  jumpLight: {
    id: 'jumpLight', name: 'Jump Light',
    startup: 3, active: 6, recovery: 6,
    hitbox: { x: 8, y: -46, w: 20, h: 10 },
    damage: 5, hitstun: 14, blockstun: 8,
    knockback: { vx: 2.0, vy: 1 },
    hitstop: 5, shake: 2,
    guard: 'overhead', cancelable: ['jumpHeavy'],
  },
  jumpHeavy: {
    id: 'jumpHeavy', name: 'Jump Heavy',
    startup: 6, active: 8, recovery: 8,
    hitbox: { x: 10, y: -44, w: 24, h: 14 },
    damage: 11, hitstun: 22, blockstun: 12,
    knockback: { vx: 4.0, vy: 1 },
    hitstop: 9, shake: 5,
    guard: 'overhead', cancelable: [],
  },
  // Special: a rising uppercut (DP-style). Grounded only, invincible-ish startup.
  special: {
    id: 'special', name: 'Rising Fist',
    startup: 5, active: 8, recovery: 22,
    hitbox: { x: 6, y: -60, w: 22, h: 34 },
    damage: 16, hitstun: 30, blockstun: 14,
    knockback: { vx: 3.0, vy: -7 }, // launcher
    launcher: true,
    hitstop: 12, shake: 8,
    guard: 'high', cancelable: [],
  },
};

// Resolve which move a button+direction should start. Returns a MOVES key or null.
// `crouching` and `airborne` select the appropriate move variants.
export function pickMove(mask, prevMask, crouching, airborne) {
  const P = (bit) => (mask & bit) && !(prevMask & bit); // pressed edge
  const { LP, HP, LK, HK, SP } = { LP: 1 << 4, HP: 1 << 5, LK: 1 << 6, HK: 1 << 7, SP: 1 << 8 };

  if (airborne) {
    if (P(LP)) return 'jumpLight';
    if (P(LK)) return 'jumpLight';
    if (P(HP) || P(HK)) return 'jumpHeavy';
    return null;
  }
  if (P(SP)) return 'special';
  if (crouching) {
    if (P(LP) || P(LK)) return 'crouchLight';
    if (P(HP) || P(HK)) return 'crouchHeavy';
    return null;
  }
  if (P(LP)) return 'lightPunch';
  if (P(HP)) return 'heavyPunch';
  if (P(LK)) return 'lightKick';
  if (P(HK)) return 'heavyKick';
  return null;
}