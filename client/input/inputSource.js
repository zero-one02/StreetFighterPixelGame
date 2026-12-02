// An InputSource produces the current input bitmask for one fighter each tick.
// Human (keyboard), AI, and a networked remote all implement the same shape so
// the fight loop treats them identically.

export class HumanSource {
  constructor(keyboard, sampler) {
    this.keyboard = keyboard;
    this.sampler = sampler; // () => mask
  }
  getInput() {
    return this.sampler();
  }
}

export class ConstantSource {
  constructor(mask = 0) { this.mask = mask; }
  getInput() { return this.mask; }
}