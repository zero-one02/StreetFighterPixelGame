// Limited pixel-art palettes. Each fighter gets a base palette plus a per-slot
// swap so P1/P2 read distinctly. Rendering only ever uses colors from here so the
// whole game stays visually cohesive.

// A palette maps semantic slot -> hex color.
export const SLOTS = ['skin', 'skinShadow', 'gi', 'giShadow', 'giHighlight', 'belt', 'hair', 'eye', 'outline'];

export const PALETTES = {
  ryu: {
    skin: '#e8b088', skinShadow: '#c48a64',
    gi: '#e8e8e0', giShadow: '#b8b8b0', giHighlight: '#ffffff',
    belt: '#c0281e', hair: '#2a1a10', eye: '#1a1410', outline: '#1a1014',
  },
  ken: {
    skin: '#e8b088', skinShadow: '#c48a64',
    gi: '#d8302a', giShadow: '#9c1e1a', giHighlight: '#ff6a5a',
    belt: '#2a1a10', hair: '#e8c040', eye: '#1a1410', outline: '#1a1014',
  },
  chun: {
    skin: '#eab894', skinShadow: '#c48e6a',
    gi: '#3a6ad8', giShadow: '#26479a', giHighlight: '#6a96ff',
    belt: '#e8c040', hair: '#3a2410', eye: '#1a1410', outline: '#1a1014',
  },
  // A darker "shadow" variant used for the AI on hard, purely cosmetic.
  shadow: {
    skin: '#b89a88', skinShadow: '#8a6e60',
    gi: '#3a3444', giShadow: '#241f2c', giHighlight: '#5a5266',
    belt: '#c0281e', hair: '#141014', eye: '#ff3030', outline: '#0a080c',
  },
};

// Character roster for the lite character select.
export const CHARACTERS = [
  { id: 'ryu', name: 'RYU', palette: 'ryu' },
  { id: 'ken', name: 'KEN', palette: 'ken' },
  { id: 'chun', name: 'CHUN', palette: 'chun' },
];

export const WHITE = {
  skin: '#ffffff', skinShadow: '#ffffff', gi: '#ffffff', giShadow: '#ffffff',
  giHighlight: '#ffffff', belt: '#ffffff', hair: '#ffffff', eye: '#ffffff', outline: '#ffffff',
};

export function getPalette(charId, flash) {
  if (flash) return WHITE;
  return PALETTES[charId] || PALETTES.ryu;
}