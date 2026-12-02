// Draws a fighter from its pose: pixel limbs (Bresenham lines snapped to the
// low-res grid), a filled torso, a pixel head, and palette swap / hit-flash.

import { getPalette } from './palette.js';
import { computePose, LIMB } from './skeleton.js';
import { MOVES, STATE } from '../../shared/moves.js';

// --- pixel drawing helpers (all coordinates are backbuffer pixels) ---

function px(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, 1, 1);
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

// Thick Bresenham line: draws a 2px-wide line (thick=true) between two points.
function line(ctx, x0, y0, x1, y1, color, thick) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    if (thick) {
      px(ctx, x0, y0, color);
      px(ctx, x0 + 1, y0, color);
      px(ctx, x0, y0 + 1, color);
      px(ctx, x0 + 1, y0 + 1, color);
    } else {
      px(ctx, x0, y0, color);
    }
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

export function drawShadow(ctx, f, ox, oy) {
  const w = f.onGround ? 22 : 14;
  rect(ctx, ox - w / 2, oy - 1, w, 3, 'rgba(0,0,0,0.35)');
}

// Draw one fighter. `ox, oy` = screen position of the feet-center (already
// camera-transformed). `charId` selects the palette; `flash` forces white.
export function drawFighter(ctx, f, ox, oy, charId, opts = {}) {
  const flash = opts.flash || f.hitFlashTimer > 0;
  const pal = getPalette(charId, flash);
  const fc = f.facing === 1 ? 1 : -1;
  // inject move timing for the pose
  if (f.move && MOVES[f.move]) f._moveData = MOVES[f.move];
  const P = computePose(f);

  // local -> screen (mirror x by facing)
  const W = (lx, ly) => [ox + lx * fc, oy + ly];

  const outline = pal.outline;
  const [hx, hy] = W(...P.hip);
  const [nx, ny] = W(...P.neck);
  const [hdx, hdy] = W(...P.head);

  // legs (back leg first)
  const [ffx, ffy] = W(...P.footF);
  const [bfx, bfy] = W(...P.footB);
  // knees (simple midpoints with a forward bend)
  const kneeF = W((P.footF[0] + P.hip[0]) / 2 + 2, (P.footF[1] + P.hip[1]) / 2);
  const kneeB = W((P.footB[0] + P.hip[0]) / 2 + 1, (P.footB[1] + P.hip[1]) / 2);
  line(ctx, hx, hy, kneeB[0], kneeB[1], pal.giShadow, true);
  line(ctx, kneeB[0], kneeB[1], bfx, bfy, pal.skinShadow, true);
  line(ctx, hx, hy, kneeF[0], kneeF[1], pal.gi, true);
  line(ctx, kneeF[0], kneeF[1], ffx, ffy, pal.skin, true);
  // feet
  rect(ctx, ffx - 2, ffy - 1, 4, 2, pal.outline);
  rect(ctx, bfx - 2, bfy - 1, 4, 2, pal.outline);

  // torso (a tapered block from hip to neck)
  const tw = 8;
  for (let i = 0; i <= LIMB.torso; i++) {
    const t = i / LIMB.torso;
    const x = hx + (nx - hx) * t;
    const y = hy + (ny - hy) * t;
    const w = tw - Math.round(t * 2);
    rect(ctx, x - w / 2, y - 1, w, 2, i < LIMB.torso * 0.3 ? pal.giShadow : pal.gi);
  }
  // belt
  rect(ctx, hx - tw / 2 + 1, hy - 1, tw - 1, 2, pal.belt);

  // arms (back arm first)
  const [hfx, hfy] = W(...P.handF);
  const [hbx, hby] = W(...P.handB);
  const elbF = W((P.handF[0] + P.neck[0]) / 2 - 1, (P.handF[1] + P.neck[1]) / 2 + 1);
  const elbB = W((P.handB[0] + P.neck[0]) / 2 - 2, (P.handB[1] + P.neck[1]) / 2 + 1);
  line(ctx, nx, ny, elbB[0], elbB[1], pal.giShadow, true);
  line(ctx, elbB[0], elbB[1], hbx, hby, pal.skinShadow, true);
  rect(ctx, hbx - 1, hby - 1, 3, 3, pal.skinShadow); // back hand
  line(ctx, nx, ny, elbF[0], elbF[1], pal.gi, true);
  line(ctx, elbF[0], elbF[1], hfx, hfy, pal.skin, true);
  rect(ctx, hfx - 1, hfy - 1, 3, 3, pal.skin); // front hand

  // head
  const r = LIMB.headR;
  rect(ctx, hdx - r, hdy - r, r * 2, r * 2 - 1, pal.skin);
  rect(ctx, hdx - r, hdy - r, r * 2, 3, pal.hair); // hair cap
  rect(ctx, hdx - r, hdy - r + 2, 1, r - 3, pal.hair); // back hair
  // eye (front-facing)
  px(ctx, hdx + fc * 2, hdy, pal.eye);
  px(ctx, hdx + fc * 3, hdy, pal.eye);
  // headband for a little character
  rect(ctx, hdx - r + 1, hdy - 2, r * 2 - 2, 1, pal.belt);
}