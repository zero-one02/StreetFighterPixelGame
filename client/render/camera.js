// Camera: frames both fighters, clamps to stage bounds, adds shake offset.
import { VIEW_W, VIEW_H, STAGE } from '../../shared/constants.js';
import { Shake } from '../effects/shake.js';

export class Camera {
  constructor() {
    this.x = 0; // left edge of the view in world pixels
    this.y = 0;
    this.shake = new Shake();
  }

  update(f1, f2) {
    const mid = (f1.x + f2.x) / 2;
    const target = mid - VIEW_W / 2;
    // ease toward target
    this.x += (target - this.x) * 0.12;
    const maxX = STAGE.right - VIEW_W;
    this.x = Math.max(0, Math.min(maxX, this.x));
    this.y = 0;
  }

  // world -> screen
  toScreen(wx, wy) {
    return [Math.round(wx - this.x), Math.round(wy - this.y)];
  }

  offset() {
    const o = this.shake.offset();
    return { x: Math.round(o.x), y: Math.round(o.y) };
  }
}