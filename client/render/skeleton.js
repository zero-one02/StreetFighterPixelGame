// Parametric pixel skeleton. A "pose" is a set of joint offsets (in pixels,
// character-local: +x = forward/facing direction, y up-negative from the feet).
// The pose is derived purely from the fighter's state + frame counters, so the
// server (for hitbox timing) and the client (for drawing) agree on proportions.

import { STATE } from '../../shared/moves.js';

export const LIMB = {
  torso: 18, // hip -> neck
  headR: 6,
  upperArm: 9,
  forearm: 9,
  thigh: 12,
  shin: 12,
};

// Build a pose for a fighter state. Returns joint positions in local px.
export function computePose(f) {
  const t = f._animTime || 0; // render-only animation clock (ticks)
  const base = { hipX: 0, hipY: -26, lean: 0 };
  const P = {
    hip: [base.hipX, base.hipY],
    neck: [0, base.hipY - LIMB.torso],
    head: [0, base.hipY - LIMB.torso - LIMB.headR],
    // hands/feet default (overwritten per state)
    handF: [3, base.hipY - LIMB.torso + 4],
    handB: [-3, base.hipY - LIMB.torso + 4],
    footF: [3, 0],
    footB: [-3, 0],
  };
  const s = f.state;

  switch (s) {
    case STATE.IDLE: {
      const bob = Math.sin(t * 0.09) * 1.2;
      P.hip[1] += bob * 0.4;
      P.neck[1] += bob;
      P.head[1] += bob;
      P.handF = [4, base.hipY - LIMB.torso + 6 + bob];
      P.handB = [-4, base.hipY - LIMB.torso + 7 + bob];
      P.footF = [5, 0];
      P.footB = [-5, 0];
      break;
    }
    case STATE.WALK: {
      const ph = t * 0.22;
      const swing = Math.sin(ph) * 6;
      P.footF = [swing, -Math.max(0, Math.sin(ph)) * 3];
      P.footB = [-swing, -Math.max(0, -Math.sin(ph)) * 3];
      const bob = Math.abs(Math.sin(ph)) * 1.2;
      P.hip[1] -= bob;
      P.neck[1] -= bob;
      P.head[1] -= bob;
      P.handF = [3, base.hipY - LIMB.torso + 6 - bob];
      P.handB = [-3, base.hipY - LIMB.torso + 7 - bob];
      break;
    }
    case STATE.CROUCH:
    case STATE.CROUCH_BLOCK: {
      P.hip = [0, -14];
      P.neck = [2, -30];
      P.head = [3, -35];
      P.handF = [6, -18];
      P.handB = [-4, -18];
      P.footF = [7, 0];
      P.footB = [-7, 0];
      break;
    }
    case STATE.BLOCK: {
      P.hip = [-1, -25];
      P.neck = [-2, -43];
      P.head = [-2, -48];
      // guard up: both hands in front of the face/chest
      P.handF = [7, -44];
      P.handB = [5, -38];
      P.footF = [4, 0];
      P.footB = [-6, 0];
      break;
    }
    case STATE.JUMP: {
      P.hip = [0, -28];
      P.neck = [0, -46];
      P.head = [0, -51];
      P.handF = [5, -40];
      P.handB = [-5, -38];
      P.footF = [4, -8];
      P.footB = [-4, -6];
      break;
    }
    case STATE.ATTACK:
      applyAttackPose(P, f);
      break;
    case STATE.HIT: {
      P.hip = [-2, -25];
      P.neck = [-5, -43];
      P.head = [-7, -48];
      P.handF = [-6, -46];
      P.handB = [-9, -40];
      P.footF = [4, 0];
      P.footB = [-6, 0];
      break;
    }
    case STATE.KNOCKDOWN:
    case STATE.KO: {
      // lying / slumped
      P.hip = [-4, -10];
      P.neck = [-12, -12];
      P.head = [-18, -12];
      P.handF = [-16, -2];
      P.handB = [-10, -2];
      P.footF = [8, 0];
      P.footB = [2, 0];
      break;
    }
    default:
      break;
  }
  return P;
}

function applyAttackPose(P, f) {
  const mf = f.moveFrame || 0;
  const mv = f._moveData; // {startup, active, recovery} injected by renderer
  if (!mv) return;
  const total = mv.startup + mv.active + mv.recovery;
  // phase: 0..1 across startup, active, recovery
  let phase;
  if (mf < mv.startup) phase = (mf / Math.max(1, mv.startup)) * 0.5;
  else if (mf < mv.startup + mv.active) phase = 0.5 + 0.5 * ((mf - mv.startup) / Math.max(1, mv.active));
  else phase = 1;

  switch (f.move) {
    case 'lightPunch': {
      const ext = ease(phase);
      P.handF = [8 + ext * 14, -46];
      P.handB = [-5, -40];
      P.hip = [ext * 2, -26];
      P.neck = [ext * 2, -44];
      P.head = [ext * 2, -49];
      P.footF = [5 + ext * 3, 0];
      P.footB = [-5, 0];
      break;
    }
    case 'heavyPunch': {
      const wind = Math.min(1, mf / Math.max(1, mv.startup));
      const ext = mf < mv.startup ? 0 : ease(Math.min(1, (mf - mv.startup) / 2));
      P.handF = [mf < mv.startup ? 4 - wind * 6 : 6 + ext * 18, -46];
      P.handB = [-6, -38];
      P.hip = [ext * 3, -26];
      P.neck = [ext * 3, -44];
      P.head = [ext * 2, -49];
      P.footF = [6 + ext * 4, 0];
      P.footB = [-6, 0];
      break;
    }
    case 'lightKick': {
      const ext = ease(phase);
      P.footF = [8 + ext * 16, -34];
      P.footB = [-4, 0];
      P.hip = [ext * 2, -26];
      P.neck = [0, -44];
      P.head = [0, -49];
      P.handF = [4, -40];
      P.handB = [-5, -40];
      break;
    }
    case 'heavyKick': {
      const ext = mf < mv.startup ? 0 : ease(Math.min(1, (mf - mv.startup) / 2));
      P.footF = [6 + ext * 22, -38];
      P.footB = [-5, 0];
      P.hip = [ext * 3, -27];
      P.neck = [-ext * 2, -44];
      P.head = [-ext * 3, -49];
      P.handF = [-2, -42];
      P.handB = [-7, -40];
      break;
    }
    case 'crouchLight': {
      const ext = ease(phase);
      P.hip = [0, -14];
      P.neck = [2, -30];
      P.head = [3, -35];
      P.handF = [8 + ext * 12, -22];
      P.handB = [-4, -20];
      P.footF = [7, 0];
      P.footB = [-7, 0];
      break;
    }
    case 'crouchHeavy': {
      const ext = ease(phase);
      P.hip = [-ext * 4, -12];
      P.neck = [-ext * 4, -28];
      P.head = [-ext * 3, -33];
      P.footF = [8 + ext * 18, -6];
      P.footB = [-8, 0];
      P.handF = [-6, -22];
      P.handB = [-8, -20];
      break;
    }
    case 'jumpLight':
    case 'jumpHeavy': {
      const ext = ease(phase);
      const heavy = f.move === 'jumpHeavy';
      if (heavy) {
        P.footF = [8 + ext * 16, -40];
        P.footB = [-4, -30];
      } else {
        P.handF = [8 + ext * 12, -44];
        P.handB = [-5, -38];
      }
      P.hip = [0, -28];
      P.neck = [0, -46];
      P.head = [0, -51];
      break;
    }
    case 'special': {
      // rising uppercut: crouch then launch upward with leading fist high
      const rise = mf < mv.startup ? 0 : Math.min(1, (mf - mv.startup) / Math.max(1, mv.active));
      const up = Math.sin(rise * Math.PI) ;
      P.hip = [rise * 2, -26 - up * 8];
      P.neck = [rise * 2, -44 - up * 8];
      P.head = [rise * 2, -49 - up * 8];
      P.handF = [4 + rise * 10, -48 - up * 22];
      P.handB = [-6, -38];
      P.footF = [4, -up * 6];
      P.footB = [-4, -up * 4];
      break;
    }
    default:
      break;
  }
}

function ease(x) {
  // fast out: extends quickly then holds
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
}