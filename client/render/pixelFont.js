// A tiny built-in 5x5 bitmap font for digits, Latin capitals and a few symbols.
// Used for the in-canvas HUD (timer, combo count, "KO", round pips). CJK menu
// text uses DOM overlays instead.

// Each glyph is 5 rows of 5 bits (1 = pixel on), top to bottom.
const GLYPHS = {
  '0': [0b01110, 0b10001, 0b10001, 0b10001, 0b01110],
  '1': [0b00100, 0b01100, 0b00100, 0b00100, 0b01110],
  '2': [0b01110, 0b10001, 0b00110, 0b01000, 0b11111],
  '3': [0b11110, 0b00001, 0b01110, 0b00001, 0b11110],
  '4': [0b10010, 0b10010, 0b11111, 0b00010, 0b00010],
  '5': [0b11111, 0b10000, 0b01110, 0b00001, 0b11110],
  '6': [0b01110, 0b10000, 0b11110, 0b10001, 0b01110],
  '7': [0b11111, 0b00001, 0b00010, 0b00100, 0b00100],
  '8': [0b01110, 0b10001, 0b01110, 0b10001, 0b01110],
  '9': [0b01110, 0b10001, 0b01111, 0b00001, 0b01110],
  'A': [0b01110, 0b10001, 0b11111, 0b10001, 0b10001],
  'B': [0b11110, 0b10001, 0b11110, 0b10001, 0b11110],
  'C': [0b01110, 0b10001, 0b10000, 0b10001, 0b01110],
  'D': [0b11110, 0b10001, 0b10001, 0b10001, 0b11110],
  'E': [0b11111, 0b10000, 0b11110, 0b10000, 0b11111],
  'F': [0b11111, 0b10000, 0b11110, 0b10000, 0b10000],
  'G': [0b01110, 0b10000, 0b10011, 0b10001, 0b01110],
  'H': [0b10001, 0b10001, 0b11111, 0b10001, 0b10001],
  'I': [0b01110, 0b00100, 0b00100, 0b00100, 0b01110],
  'J': [0b00111, 0b00010, 0b00010, 0b10010, 0b01100],
  'K': [0b10001, 0b10010, 0b11100, 0b10010, 0b10001],
  'L': [0b10000, 0b10000, 0b10000, 0b10000, 0b11111],
  'M': [0b10001, 0b11011, 0b10101, 0b10001, 0b10001],
  'N': [0b10001, 0b11001, 0b10101, 0b10011, 0b10001],
  'O': [0b01110, 0b10001, 0b10001, 0b10001, 0b01110],
  'P': [0b11110, 0b10001, 0b11110, 0b10000, 0b10000],
  'Q': [0b01110, 0b10001, 0b10001, 0b10010, 0b01101],
  'R': [0b11110, 0b10001, 0b11110, 0b10010, 0b10001],
  'S': [0b01111, 0b10000, 0b01110, 0b00001, 0b11110],
  'T': [0b11111, 0b00100, 0b00100, 0b00100, 0b00100],
  'U': [0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  'V': [0b10001, 0b10001, 0b10001, 0b01010, 0b00100],
  'W': [0b10001, 0b10001, 0b10101, 0b11011, 0b10001],
  'X': [0b10001, 0b01010, 0b00100, 0b01010, 0b10001],
  'Y': [0b10001, 0b01010, 0b00100, 0b00100, 0b00100],
  'Z': [0b11111, 0b00010, 0b00100, 0b01000, 0b11111],
  ' ': [0, 0, 0, 0, 0],
  '-': [0, 0, 0b01110, 0, 0],
  '.': [0, 0, 0, 0, 0b00100],
  '!': [0b00100, 0b00100, 0b00100, 0, 0b00100],
  ':': [0, 0b00100, 0, 0b00100, 0],
};

const SCALE = 1;
const ADVANCE = 6 * SCALE;

// Draw a string at (x, y) with the given color. Returns the pixel width drawn.
export function drawText(ctx, str, x, y, color = '#ffffff', align = 'left') {
  const chars = String(str).toUpperCase().split('');
  const width = chars.length * ADVANCE - SCALE;
  let cx = x;
  if (align === 'center') cx = Math.round(x - width / 2);
  else if (align === 'right') cx = Math.round(x - width);
  ctx.fillStyle = color;
  for (const ch of chars) {
    const g = GLYPHS[ch];
    if (g) {
      for (let row = 0; row < 5; row++) {
        const bits = g[row];
        for (let col = 0; col < 5; col++) {
          if (bits & (1 << (4 - col))) {
            ctx.fillRect(cx + col * SCALE, y + row * SCALE, SCALE, SCALE);
          }
        }
      }
    }
    cx += ADVANCE;
  }
  return width;
}

export function textWidth(str) {
  return String(str).length * ADVANCE - SCALE;
}