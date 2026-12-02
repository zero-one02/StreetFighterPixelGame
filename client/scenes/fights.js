// Fight scenes. A scene owns the simulation/prediction, the input sources, and the
// FightView, and exposes step(dt) + render(ctx). Both solo (vs AI / local-2P) and
// online reuse the same FightView draw pipeline.

import { FightView } from '../sim/fightView.js';
import { LocalSim } from '../sim/localSim.js';
import { Prediction } from '../net/prediction.js';
import { Interpolation } from '../net/interpolation.js';
import { AiController } from '../ai/aiController.js';
import { makeRng } from '../../shared/rng.js';
import { RULES } from '../../shared/constants.js';
import { Msg } from '../../shared/protocol.js';

// ---------- Local (vs AI, or local 2P) ----------
export class LocalFightScene {
  constructor({ mode, difficulty, charP1, charP2, onExit }) {
    this.mode = mode; // 'ai' | '2p'
    this.onExit = onExit;
    const seed = (Math.random() * 0xffffffff) >>> 0;
    this.sim = new LocalSim(seed);
    this.view = new FightView();
    this.charIds = [charP1 || 'ryu', charP2 || 'ken'];
    this.names = ['P1', this.mode === 'ai' ? 'CPU' : 'P2'];
    this.ai = null;
    this.p2 = null; // second human sampler (local 2P)
    this.pendingRoundEnd = 0;
    if (mode === 'ai') {
      this.ai = new AiController(difficulty, makeRng(seed ^ 0x9e3779b9));
      this.view.hud.showCenter(`ROUND 1`, 90);
    }
  }

  // samplers: { p1: () => mask, p2: () => mask } for local 2P.
  setInputSources({ p1, p2 }) {
    this.p1Sampler = p1;
    this.p2Sampler = p2;
  }

  step(dt) {
    if (this.sim.finished) return;
    const in1 = this.p1Sampler ? this.p1Sampler() : 0;
    let in2;
    if (this.mode === 'ai') in2 = this.ai.getInput(this.sim.fighters[1], this.sim.fighters[0]);
    else in2 = this.p2Sampler ? this.p2Sampler() : 0;

    // Simple hit-stop in solo: while frozen, feed neutral inputs so fighters pause.
    const frozen = this.view.hitstop.tick();
    const events = this.sim.step(frozen ? [0, 0] : [in1, in2]);

    for (const ev of events) {
      if (ev.kind) this.view.applyHitEvent(ev, this.sim.fighters);
      if (ev.type === 'roundEnd') {
        this.view.onRoundEnd(ev.reason);
        if (!ev.matchOver) this.pendingRoundEnd = 140; // ticks before next round
      }
    }
    if (this.pendingRoundEnd > 0) {
      this.pendingRoundEnd -= dt;
      if (this.pendingRoundEnd <= 0) {
        this.sim.nextRound();
        this.view.reset();
        this.view.hud.showCenter(`ROUND ${this.sim.rules.round}`, 90);
      }
    }
    this.view.update(dt, this.sim.fighters);
    this._dt = dt;
  }

  render(ctx) {
    this.view.draw(ctx, this.sim.fighters, this.sim.rules, this.charIds, this.names);
  }

  isMatchOver() {
    return this.sim.finished;
  }

  result() {
    const r = this.sim.rules;
    return { pips: r.pips, matchWinner: r.matchWinner };
  }
}

// ---------- Online ----------
export class OnlineFightScene {
  constructor({ ws, slot, charP1, charP2, names, onExit }) {
    this.ws = ws;
    this.slot = slot; // 0 or 1
    this.charIds = [charP1 || 'ryu', charP2 || 'ken'];
    this.names = names || ['P1', 'P2'];
    this.onExit = onExit;
    this.view = new FightView();
    this.pred = new Prediction(slot);
    this.interp = new Interpolation();
    this.initialized = false;
    this.prevInput = 0;
    this.roundResult = null;
    this.matchOver = false;
    this.remoteCombo = [0, 0];
    // a render-side stand-in for the remote fighter + a local mirror
    this.remote = null;
    this.localMirror = null;
    this.lastServerState = [null, null];
    this.rtt = 0;

    // Wire server messages -> scene. Without these the scene never receives
    // snapshots, so no fighter ever renders (only the stage would show).
    this._onSnapshot = (msg) => this.handleSnapshot(msg);
    this._onRoundEnd = (msg) => this.handleRoundEnd(msg);
    this.ws.on(Msg.SNAPSHOT, this._onSnapshot);
    this.ws.on(Msg.ROUND_END, this._onRoundEnd);
  }

  // Remove listeners when leaving the scene so a rematch/second session
  // doesn't stack duplicate handlers on the same socket.
  dispose() {
    this.ws.off(Msg.SNAPSHOT, this._onSnapshot);
    this.ws.off(Msg.ROUND_END, this._onRoundEnd);
  }

  handleRoundEnd(msg) {
    this.view.onRoundEnd(msg.reason);
    if (msg.matchOver) {
      this.matchOver = true;
      this.matchWinner = msg.winner;
    }
  }

  handleSnapshot(msg) {
    const [s0, s1] = msg.p;
    const myState = this.slot === 0 ? s0 : s1;
    const oppState = this.slot === 0 ? s1 : s0;

    if (!this.initialized) {
      this.pred.init(myState);
      this.initialized = true;
    } else {
      this.pred.reconcile(myState, msg.ack[this.slot]);
    }
    this.pred.oppX = oppState.x;
    this.lastServerState = [s0, s1];
    this.interp.push(oppState, performance.now());

    // fire effects from authoritative hitEvents
    for (const ev of msg.hits || []) {
      const fighters = this.currentFighters();
      this.view.applyHitEvent(ev, fighters);
    }

    // keep a lightweight rules mirror from the snapshot
    this.rules = {
      timer: msg.timer, round: msg.round, phase: msg.phase,
      phaseTimer: msg.phaseTimer, pips: msg.pips,
    };
  }

  currentFighters() {
    // local (predicted) is index slot; remote (interpolated) is the other
    const local = this.pred.local || this.lastServerState[this.slot];
    const remote = this.interp.sample(performance.now()) || this.lastServerState[1 - this.slot];
    const fighters = [null, null];
    fighters[this.slot] = local;
    fighters[1 - this.slot] = remote;
    return fighters;
  }

  step(dt, myInput) {
    if (!this.initialized) return;
    // advance local prediction and send input
    this.pred.step(myInput);
    this.ws.sendInput(this.pred.seq, myInput);

    // hitFlash decay on the predicted local (server also sends it, but smooth)
    const fighters = this.currentFighters();
    this.view.update(dt, fighters.filter(Boolean));
  }

  render(ctx) {
    const fighters = this.currentFighters();
    const rules = this.rules || { timer: 99, round: 1, phase: 'fight', pips: [0, 0] };
    this.view.draw(ctx, fighters, rules, this.charIds, this.names);
  }

  isMatchOver() {
    return this.matchOver;
  }
}