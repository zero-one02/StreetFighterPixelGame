// The AI produces an INPUT bitmask each tick via the SAME getInput() interface a
// human uses, so it plugs into one unified fight loop. It runs on the client for
// the single-player mode. It observes only the public fight state (no privileged
// info beyond what's on screen).

import { INPUT } from '../../shared/input.js';
import { STATE } from '../../shared/moves.js';
import { AI_PROFILES } from './aiProfiles.js';

export class AiController {
  constructor(difficulty, rng) {
    this.prof = AI_PROFILES[difficulty] || AI_PROFILES.normal;
    this.rng = rng || Math.random;
    this.decisionTimer = 0;
    this.plan = { move: 0, attack: null }; // current intent
    this.reactionQueue = []; // delayed reactions
  }

  reset() {
    this.decisionTimer = 0;
    this.plan = { move: 0, attack: null };
  }

  // me, opp: fighter state objects. Returns a bitmask for this tick.
  getInput(me, opp) {
    const prof = this.prof;
    const dist = Math.abs(opp.x - me.x);
    const toward = opp.x > me.x ? INPUT.RIGHT : INPUT.LEFT;
    const away = toward === INPUT.RIGHT ? INPUT.LEFT : INPUT.RIGHT;

    // Reactive blocking: if the opponent is attacking within range, maybe block.
    if (opp.state === STATE.ATTACK && dist < 70) {
      if (this.rng() < prof.blockChance * 0.5) {
        // hold back to block
        return away | (this.rng() < 0.5 ? INPUT.DOWN : 0);
      }
    }

    // Periodic decision making.
    if (this.decisionTimer <= 0) {
      this.decisionTimer = prof.decisionEvery;
      this.decide(me, opp, dist, toward, away);
    }
    this.decisionTimer--;

    let mask = this.plan.move;

    // Attack now if the plan says so and we're in range.
    if (this.plan.attack && dist < 60) {
      const atk = this.plan.attack;
      mask |= atk;
      // chain a light attack into a follow-up sometimes (simple combo)
      if (this.rng() < prof.comboChance * 0.3 && (atk === INPUT.LP || atk === INPUT.LK)) {
        // queue a second press next ticks by keeping it simple here
      }
      this.plan.attack = null;
      this.plan.move = 0;
    }

    // Occasional jump-in approach.
    if (this.plan.jump) {
      mask |= INPUT.UP | toward;
      this.plan.jump = false;
    }

    return mask;
  }

  decide(me, opp, dist, toward, away) {
    const prof = this.prof;
    const r = this.rng();

    // If we're in hitstun or attacking, do nothing this window.
    if (me.state === STATE.HIT || me.state === STATE.KNOCKDOWN || me.state === STATE.ATTACK) {
      this.plan = { move: 0, attack: null };
      return;
    }

    // Too far: approach (or jump-in).
    if (dist > prof.spacingTarget + 40) {
      if (r < prof.jumpChance) {
        this.plan = { move: toward, attack: null, jump: true };
      } else {
        this.plan = { move: toward, attack: null };
      }
      return;
    }

    // In range: choose to attack, block, or reposition.
    if (dist < 70) {
      if (r < prof.aggression) {
        // pick an attack
        const pool = r < 0.4
          ? [INPUT.LP, INPUT.LK]
          : r < 0.7 ? [INPUT.HP, INPUT.HK]
          : r < 0.85 ? [INPUT.DOWN, INPUT.LK] // crouch light
          : [INPUT.SP];
        this.plan = { move: 0, attack: pool[(this.rng() * pool.length) | 0] };
      } else if (r < prof.aggression + prof.blockChance * 0.3) {
        this.plan = { move: away, attack: null };
      } else {
        // space out
        this.plan = { move: this.rng() < 0.5 ? away : 0, attack: null };
      }
      return;
    }

    // Mid-range: drift toward, occasional fireball (special) at range.
    if (dist > 140 && r < prof.aggression * 0.4) {
      this.plan = { move: 0, attack: INPUT.SP };
    } else {
      this.plan = { move: toward, attack: null };
    }
  }
}