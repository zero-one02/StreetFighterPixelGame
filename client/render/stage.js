// Procedural pixel-art stage with parallax layers. Drawn each frame from rects,
// palette-limited. Layers scroll at different rates based on camera x.

import { VIEW_W, VIEW_H, STAGE } from '../../shared/constants.js';

const SKY = ['#1a1430', '#2a1e46', '#3a2a5a'];
const FAR = '#241a3a';
const MID = ['#2f2448', '#3a2c56', '#453364'];
const FENCE = '#4a3866';
const FLOOR = ['#5a4a3a', '#6a5844', '#4a3c2e'];
const TORCH = ['#ff8a2a', '#ffd24a'];

// Static background layers are cheap to redraw each frame.
export function drawStage(ctx, camX) {
  // sky bands
  const skyH = STAGE.floorY;
  const band = Math.ceil(skyH / SKY.length);
  for (let i = 0; i < SKY.length; i++) {
    ctx.fillStyle = SKY[i];
    ctx.fillRect(0, i * band, VIEW_W, band);
  }

  // stars
  ctx.fillStyle = '#6a5a8a';
  for (let i = 0; i < 40; i++) {
    const x = (i * 97 + 13) % VIEW_W;
    const y = (i * 53) % (skyH * 0.5);
    ctx.fillRect(x, y, 1, 1);
  }

  drawFar(ctx, camX, skyH);
  drawMid(ctx, camX, skyH);
  drawFence(ctx, camX, skyH);
  drawFloor(ctx, camX, skyH);
}

function drawFar(ctx, camX, skyH) {
  const scroll = camX * 0.2;
  ctx.fillStyle = FAR;
  // distant towers/pagodas
  for (let i = -1; i < 10; i++) {
    const bx = i * 90 - (scroll % 90);
    const w = 50 + (i % 3) * 18;
    const h = 50 + ((i * 37) % 40);
    ctx.fillRect(Math.round(bx), skyH - h, w, h);
    // roof tier
    ctx.fillRect(Math.round(bx) - 4, skyH - h - 6, w + 8, 6);
  }
}

function drawMid(ctx, camX, skyH) {
  const scroll = camX * 0.5;
  for (let i = -1; i < 12; i++) {
    const bx = i * 70 - (scroll % 70);
    const w = 40 + (i % 2) * 16;
    const h = 34 + ((i * 29) % 24);
    ctx.fillStyle = MID[i % MID.length];
    ctx.fillRect(Math.round(bx), skyH - h, w, h);
    // lit windows
    ctx.fillStyle = '#6a5a3a';
    for (let wy = 0; wy < h - 6; wy += 7) {
      for (let wx = 4; wx < w - 4; wx += 7) {
        if ((i + wx + wy) % 4 === 0) ctx.fillRect(Math.round(bx) + wx, skyH - h + wy, 3, 3);
      }
    }
    // torches
    if (i % 2 === 0) {
      const tx = Math.round(bx) + w + 2;
      const ty = skyH - h + 8;
      ctx.fillStyle = '#3a2a1a';
      ctx.fillRect(tx, ty, 2, 10);
      ctx.fillStyle = TORCH[(Math.floor(Date.now() / 120) + i) % 2];
      ctx.fillRect(tx - 1, ty - 3, 4, 4);
    }
  }
}

function drawFence(ctx, camX, skyH) {
  const scroll = camX * 0.8;
  ctx.fillStyle = FENCE;
  const top = skyH - 16;
  ctx.fillRect(0, top, VIEW_W, 3);
  for (let i = -1; i < 40; i++) {
    const x = i * 18 - (scroll % 18);
    ctx.fillRect(Math.round(x), top + 3, 2, 13);
  }
  // crowd silhouettes (bobbing)
  ctx.fillStyle = '#3a2a4a';
  for (let i = -1; i < 26; i++) {
    const x = i * 28 - (scroll % 28);
    const bob = Math.sin((Date.now() / 300) + i) > 0 ? 0 : 1;
    ctx.fillRect(Math.round(x), top - 6 + bob, 8, 6);
    ctx.fillRect(Math.round(x) + 2, top - 9 + bob, 4, 3);
  }
}

function drawFloor(ctx, camX, skyH) {
  const scroll = camX;
  ctx.fillStyle = FLOOR[0];
  ctx.fillRect(0, skyH, VIEW_W, VIEW_H - skyH);
  // tile lines
  ctx.fillStyle = FLOOR[2];
  for (let i = -1; i < 30; i++) {
    const x = i * 32 - (scroll % 32);
    ctx.fillRect(Math.round(x), skyH, 1, VIEW_H - skyH);
  }
  // horizontal seams
  ctx.fillStyle = FLOOR[1];
  ctx.fillRect(0, skyH + 8, VIEW_W, 1);
  ctx.fillRect(0, skyH + 20, VIEW_W, 1);
  // front railing
  ctx.fillStyle = '#2a1e30';
  ctx.fillRect(0, VIEW_H - 8, VIEW_W, 8);
}