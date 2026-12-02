// Difficulty profiles for the single-player AI. Reaction time and aggression are
// the main levers. Times are in ticks (60 ticks = 1s).

export const AI_PROFILES = {
  easy: {
    name: '简单',
    reaction: 16, // ticks of delay before reacting to a change
    aggression: 0.25, // chance per decision window to approach/attack
    blockChance: 0.15,
    jumpChance: 0.05,
    comboChance: 0.1,
    spacingTarget: 120, // preferred distance to keep
    decisionEvery: 18,
  },
  normal: {
    name: '普通',
    reaction: 9,
    aggression: 0.5,
    blockChance: 0.4,
    jumpChance: 0.1,
    comboChance: 0.3,
    spacingTarget: 95,
    decisionEvery: 12,
  },
  hard: {
    name: '困难',
    reaction: 4,
    aggression: 0.75,
    blockChance: 0.7,
    jumpChance: 0.12,
    comboChance: 0.55,
    spacingTarget: 78,
    decisionEvery: 8,
  },
};