// The authoritative fight simulation. Used by BOTH the networked server room and
// the client's single-player / local-sim mode, so gameplay is identical offline
// and online. One instance owns two fighters and the round rules.

import { createFighter, stepFighter } from './fighter.js';
import { resolveHits, resolvePushbox } from './hitdetect.js';
import { createRules, stepRules, nextRound, PHASE } from './rules.js';
import { STAGE } from './constants.js';

export class FightSim {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.tick = 0;
    this.fighters = [
      createFighter({ x: STAGE.right / 2 - 70, facing: 1, index: 0 }),
      createFighter({ x: STAGE.right / 2 + 70, facing: -1, index: 1 }),
    ];
    this.rules = createRules();
    // events produced this tick (hitEvents + phase notifications)
    this.events = [];
    this.lastRoundResult = null; // {winner, pips, matchOver}
  }

  // Advance one tick. `inputs` = [p1Mask, p2Mask] (the current, most recent masks).
  step(inputs) {
    this.events.length = 0;
    const [f1, f2] = this.fighters;

    // Freeze fighters during intro / post-KO freeze, but keep stepping rules.
    const canAct = this.rules.phase === PHASE.FIGHT;
    const in1 = canAct ? inputs[0] : 0;
    const in2 = canAct ? inputs[1] : 0;

    stepFighter(f1, in1, f2.x, this.events);
    stepFighter(f2, in2, f1.x, this.events);
    resolvePushbox(this.fighters);
    resolveHits(this.fighters, [in1, in2], this.events, this.tick);

    const res = stepRules(this.rules, this.fighters);
    if (res.roundOver) {
      this.lastRoundResult = {
        winner: this.rules.winner,
        pips: [...this.rules.pips],
        matchOver: res.matchOver,
      };
      this.events.push({ type: 'roundEnd', ...this.lastRoundResult, reason: this.rules.freezeReason });
    }

    this.tick++;
    return this.events;
  }

  // Begin the next round after a round ended (not a match end).
  startNextRound() {
    nextRound(this.rules);
    const mid = STAGE.right / 2;
    Object.assign(this.fighters[0], {
      x: mid - 70, y: STAGE.floorY, vx: 0, vy: 0, facing: 1, state: 'idle',
      health: 100, move: null, moveFrame: 0, hasHit: false, stun: 0, combo: 0,
      onGround: true, hitFlashTimer: 0,
    });
    Object.assign(this.fighters[1], {
      x: mid + 70, y: STAGE.floorY, vx: 0, vy: 0, facing: -1, state: 'idle',
      health: 100, move: null, moveFrame: 0, hasHit: false, stun: 0, combo: 0,
      onGround: true, hitFlashTimer: 0,
    });
    this.lastRoundResult = null;
  }

  // Compact per-fighter state for the wire / for rendering.
  snapshotState() {
    return {
      tick: this.tick,
      p: this.fighters.map((f) => ({
        x: Math.round(f.x * 100) / 100,
        y: Math.round(f.y * 100) / 100,
        vx: Math.round(f.vx * 100) / 100,
        vy: Math.round(f.vy * 100) / 100,
        facing: f.facing,
        state: f.state,
        move: f.move,
        moveFrame: f.moveFrame,
        health: f.health,
        stun: f.stun,
        combo: f.combo,
        onGround: f.onGround,
        hitFlashTimer: f.hitFlashTimer,
      })),
      timer: Math.ceil(this.rules.timer / 60),
      round: this.rules.round,
      phase: this.rules.phase,
      phaseTimer: this.rules.phaseTimer,
      pips: [...this.rules.pips],
    };
  }
}