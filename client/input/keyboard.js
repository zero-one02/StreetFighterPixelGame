// Samples the keyboard into INPUT bitmasks. Supports two local players (for the
// local-2P test mode) and buffers pressed edges so a tap just before you can act
// still registers.

import { INPUT } from '../../shared/input.js';

// KOF-like layout. P1 on WASD + J/K/U/I/L, P2 on arrows + numpad.
export const P1_KEYS = {
  KeyA: INPUT.LEFT, KeyD: INPUT.RIGHT, KeyW: INPUT.UP, KeyS: INPUT.DOWN,
  KeyJ: INPUT.LP, KeyK: INPUT.HP, KeyU: INPUT.LK, KeyI: INPUT.HK, KeyL: INPUT.SP,
};
export const P2_KEYS = {
  ArrowLeft: INPUT.LEFT, ArrowRight: INPUT.RIGHT, ArrowUp: INPUT.UP, ArrowDown: INPUT.DOWN,
  Numpad1: INPUT.LP, Numpad2: INPUT.HP, Numpad4: INPUT.LK, Numpad5: INPUT.HK, Numpad6: INPUT.SP,
};

// Also accept these as P1 attack keys for laptops without easy access to all:
const P1_ALT = { KeyN: INPUT.LK, KeyM: INPUT.HK };

export class Keyboard {
  constructor() {
    this.down = new Set();
    window.addEventListener('keydown', (e) => {
      // prevent page scroll on arrows/space
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  isDown(code) {
    return this.down.has(code);
  }

  // Build a bitmask from a key map.
  maskFor(map, useAlt = false) {
    let m = 0;
    for (const code of this.down) {
      if (map[code]) m |= map[code];
      else if (useAlt && P1_ALT[code]) m |= P1_ALT[code];
    }
    return m;
  }

  sampleP1() {
    return this.maskFor(P1_KEYS, true);
  }

  sampleP2() {
    return this.maskFor(P2_KEYS, false);
  }
}