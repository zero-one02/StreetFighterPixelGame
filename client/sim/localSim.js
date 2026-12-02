// Local authoritative simulation for single-player (vs AI) and local-2P modes.
// Runs the SAME shared FightSim the networked server runs, so offline and online
// play identically. It owns both fighters directly (no prediction needed).

import { FightSim } from '../../shared/sim.js';

export class LocalSim {
  constructor(seed) {
    this.sim = new FightSim(seed);
    this.finished = false; // match over
    this.roundResult = null;
  }

  // inputs: [p1Mask, p2Mask]. Returns hitEvents produced this tick.
  step(inputs) {
    if (this.finished) return [];
    const events = this.sim.step(inputs);
    for (const ev of events) {
      if (ev.type === 'roundEnd') {
        this.roundResult = ev;
        if (ev.matchOver) this.finished = true;
      }
    }
    return events;
  }

  nextRound() {
    this.sim.startNextRound();
    this.roundResult = null;
  }

  get fighters() { return this.sim.fighters; }
  get rules() { return this.sim.rules; }
}