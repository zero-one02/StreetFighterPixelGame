// In-canvas HUD drawn on the low-res backbuffer: health bars (with trailing
// chip-damage segment), round timer, round-win pips, combo counters, and
// center-screen ROUND/KO text. Uses the bitmap pixel font.

import { drawText, textWidth } from '../render/pixelFont.js';
import { RULES, VIEW_W } from '../../shared/constants.js';

const BAR_X = 12;
const BAR_W = 148;
const BAR_Y = 12;
const BAR_H = 10;

export class Hud {
  constructor() {
    this.displayHealth = [RULES.maxHealth, RULES.maxHealth]; // smoothed (chip drain)
    this.centerText = '';
    this.centerTimer = 0;
    this.pips = [0, 0];
  }

  showCenter(text, frames) {
    this.centerText = text;
    this.centerTimer = frames;
  }

  update(dt, fighters) {
    for (let i = 0; i < 2; i++) {
      const target = fighters[i].health;
      const cur = this.displayHealth[i];
      if (cur > target) {
        this.displayHealth[i] = Math.max(target, cur - 0.8 * dt); // drain toward target
      } else {
        this.displayHealth[i] = target;
      }
      if (fighters[i].comboDisplayTimer > 0) fighters[i].comboDisplayTimer -= dt;
    }
    if (this.centerTimer > 0) this.centerTimer -= dt;
  }

  draw(ctx, fighters, rules, names = ['P1', 'P2']) {
    this.drawBar(ctx, 0, fighters[0], BAR_X, names[0], rules);
    this.drawBar(ctx, 1, fighters[1], VIEW_W - BAR_X - BAR_W, names[1], rules, true);

    // round timer
    const secs = Math.ceil(rules.timer / 60);
    drawText(ctx, String(secs).padStart(2, '0'), VIEW_W / 2, BAR_Y - 2, '#ffe08a', 'center');

    // round pips
    this.drawPips(ctx, rules);

    // combo counters
    this.drawCombo(ctx, fighters[0], BAR_X + BAR_W, BAR_Y + BAR_H + 6, 'right');
    this.drawCombo(ctx, fighters[1], VIEW_W - BAR_X - BAR_W, BAR_Y + BAR_H + 6, 'left');

    // center text (ROUND N / FIGHT / KO / TIME UP)
    if (this.centerTimer > 0) {
      const tw = textWidth(this.centerText);
      // drop shadow
      drawText(ctx, this.centerText, VIEW_W / 2 + 1, 92 + 1, '#000000', 'center');
      drawText(ctx, this.centerText, VIEW_W / 2, 92, '#ffffff', 'center');
    }
  }

  drawBar(ctx, idx, f, x, name, rules, mirror = false) {
    // frame
    ctx.fillStyle = '#000000';
    ctx.fillRect(x - 1, BAR_Y - 1, BAR_W + 2, BAR_H + 2);
    ctx.fillStyle = '#2a2030';
    ctx.fillRect(x, BAR_Y, BAR_W, BAR_H);

    const pct = f.health / RULES.maxHealth;
    const chipPct = this.displayHealth[idx] / RULES.maxHealth;
    const w = Math.round(BAR_W * pct);
    const chipW = Math.round(BAR_W * chipPct);

    // chip (yellow) then current (gradient-ish two-tone)
    ctx.fillStyle = '#c8a020';
    ctx.fillRect(mirror ? x + BAR_W - chipW : x, BAR_Y, chipW, BAR_H);
    const color = pct > 0.5 ? '#38c858' : pct > 0.25 ? '#d8c020' : '#d83030';
    ctx.fillStyle = color;
    ctx.fillRect(mirror ? x + BAR_W - w : x, BAR_Y, w, BAR_H);
    // highlight line
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(mirror ? x + BAR_W - w : x, BAR_Y, w, 2);

    // name
    drawText(ctx, name, mirror ? x + BAR_W : x, BAR_Y + BAR_H + 2, '#e8e8e8', mirror ? 'right' : 'left');
  }

  drawPips(ctx, rules) {
    const cx = VIEW_W / 2;
    for (let i = 0; i < RULES.roundsToWin; i++) {
      const on0 = i < rules.pips[0];
      const on1 = i < rules.pips[1];
      // P1 pips left of timer, P2 right
      const p1x = cx - 16 - i * 8;
      const p2x = cx + 16 + i * 8;
      ctx.fillStyle = on0 ? '#ffd24a' : '#4a3a2a';
      ctx.fillRect(p1x, BAR_Y + 2, 5, 5);
      ctx.fillStyle = on1 ? '#ffd24a' : '#4a3a2a';
      ctx.fillRect(p2x, BAR_Y + 2, 5, 5);
    }
  }

  drawCombo(ctx, f, x, y, align) {
    if (f.comboDisplayTimer > 0 && f.comboDisplay > 1) {
      const label = `${f.comboDisplay} HITS`;
      drawText(ctx, label, x, y, '#ffd24a', align);
    }
  }
}