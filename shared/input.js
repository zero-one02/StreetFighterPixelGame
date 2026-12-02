// Input is a single integer bitmask sent every tick. Both a human keyboard and
// the AI produce the same mask, so one code path drives both.

export const INPUT = {
  LEFT: 1 << 0,
  RIGHT: 1 << 1,
  UP: 1 << 2,
  DOWN: 1 << 3,
  LP: 1 << 4, // light punch
  HP: 1 << 5, // heavy punch
  LK: 1 << 6, // light kick
  HK: 1 << 7, // heavy kick
  SP: 1 << 8, // special
};

export const NONE = 0;

export const isDown = (mask, bit) => (mask & bit) !== 0;

// A "pressed" edge: bit is down now but was not down last tick.
// `prev` is the previous tick's mask for the same player.
export const pressed = (mask, prev, bit) => isDown(mask, bit) && !isDown(prev, bit);

export const DIRECTIONS = INPUT.LEFT | INPUT.RIGHT | INPUT.UP | INPUT.DOWN;