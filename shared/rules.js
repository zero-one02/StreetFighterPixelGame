// Round / match state machine. Stepped once per tick by the authoritative sim.
// Phases: intro (ROUND N / FIGHT) -> fighting -> ko/timesup freeze -> roundEnd.

import { RULES } from './constants.js';
import { STATE } from './moves.js';

export const PHASE = {
  INTRO: 'intro',
  FIGHT: 'fight',
  FREEZE: 'freeze', // KO / time-up pause
  ROUND_END: 'round_end',
  MATCH_END: 'match_end',
};

export function createRules() {
  return {
    phase: PHASE.INTRO,
    phaseTimer: RULES.roundStartFreezeTicks,
    timer: RULES.roundSeconds * 60, // in ticks
    round: 1,
    pips: [0, 0], // rounds won by each fighter
    freezeReason: null, // 'ko' | 'timeup' | 'double_ko'
    winner: null, // round winner index, or -1 draw
    matchWinner: null,
  };
}

// Returns { roundOver, matchOver } for the caller to act on.
export function stepRules(rules, fighters) {
  const out = { roundOver: false, matchOver: false };
  switch (rules.phase) {
    case PHASE.INTRO:
      rules.phaseTimer--;
      if (rules.phaseTimer <= 0) {
        rules.phase = PHASE.FIGHT;
      }
      break;
    case PHASE.FIGHT: {
      rules.timer = Math.max(0, rules.timer - 1);
      const [a, b] = fighters;
      const aDead = a.health <= 0;
      const bDead = b.health <= 0;
      if (aDead || bDead) {
        rules.freezeReason = aDead && bDead ? 'double_ko' : 'ko';
        rules.winner = aDead && bDead ? -1 : aDead ? 1 : 0;
        enterFreeze(rules);
      } else if (rules.timer <= 0) {
        rules.freezeReason = 'timeup';
        rules.winner = a.health === b.health ? -1 : a.health > b.health ? 0 : 1;
        enterFreeze(rules);
      }
      break;
    }
    case PHASE.FREEZE:
      rules.phaseTimer--;
      if (rules.phaseTimer <= 0) {
        finishRound(rules, fighters, out);
      }
      break;
    default:
      break;
  }
  return out;
}

function enterFreeze(rules) {
  rules.phase = PHASE.FREEZE;
  rules.phaseTimer = RULES.koFreezeTicks;
}

function finishRound(rules, fighters, out) {
  if (rules.winner >= 0) rules.pips[rules.winner]++;
  out.roundOver = true;

  for (const f of fighters) {
    if (f.health <= 0) f.state = STATE.KO;
  }

  if (rules.pips[0] >= RULES.roundsToWin || rules.pips[1] >= RULES.roundsToWin) {
    rules.phase = PHASE.MATCH_END;
    rules.matchWinner = rules.pips[0] > rules.pips[1] ? 0 : 1;
    out.matchOver = true;
  } else {
    rules.phase = PHASE.ROUND_END;
  }
}

// Reset per-round state for the next round. Fighters re-created by the caller.
export function nextRound(rules) {
  rules.round++;
  rules.phase = PHASE.INTRO;
  rules.phaseTimer = RULES.roundStartFreezeTicks;
  rules.timer = RULES.roundSeconds * 60;
  rules.freezeReason = null;
  rules.winner = null;
}