// Simulation tuning constants shared by the authoritative server and the client.
// Everything the sim reads lives here so both sides stay in agreement.
// Positions are plain numbers in "world pixels"; we avoid wall-clock and
// Math.random() inside the sim to keep server and client aligned.

export const TICK_RATE = 60; // fixed simulation Hz
export const DT = 1 / TICK_RATE; // seconds per tick (for render interpolation only)

// Internal render resolution (16:9). The display canvas scales this up.
export const VIEW_W = 384;
export const VIEW_H = 216;

// Stage bounds in world pixels. Fighters are clamped to [LEFT, RIGHT].
export const STAGE = {
  left: 0,
  right: 768,
  floorY: 176, // y of the floor line; fighter origin sits here when grounded
};

// Physics (world pixels per tick, or per tick^2 for gravity).
export const PHYS = {
  gravity: 0.5,
  walkSpeed: 2.2,
  walkBackSpeed: 1.8,
  jumpVelocity: -9.2,
  jumpForward: 2.4,
  airFriction: 0.02,
  groundFriction: 0.6,
  pushboxWidth: 20, // min horizontal gap between the two fighters
  maxFallSpeed: 12,
};

// Round / match rules.
export const RULES = {
  roundSeconds: 60,
  maxHealth: 100,
  roundsToWin: 2, // best of 3
  roundStartFreezeTicks: 90, // "ROUND 1 / FIGHT" pause
  koFreezeTicks: 120, // slow-mo / pause after a KO before results
  maxCombo: 12,
};

// Fighter body dimensions (world pixels), used for hurtboxes and rendering.
export const BODY = {
  standW: 22,
  standH: 56,
  crouchH: 36,
  airH: 48,
};