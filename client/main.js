// Client entry: canvas setup, the fixed-timestep render loop, scene switching,
// and the DOM menu flow (title -> mode -> [difficulty/char] / [online room]).

import { Keyboard } from './input/keyboard.js';
import { WsClient } from './net/wsClient.js';
import { LocalFightScene, OnlineFightScene } from './scenes/fights.js';
import { CHARACTERS } from './render/palette.js';
import { Msg } from '../shared/protocol.js';
import { VIEW_W, VIEW_H } from '../shared/constants.js';

// ---------- canvas setup ----------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
ctx.imageSmoothingEnabled = false;

function resize() {
  const scale = Math.max(1, Math.floor(Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H)));
  canvas.style.width = `${VIEW_W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
}
window.addEventListener('resize', resize);
resize();

const keyboard = new Keyboard();
const menuEl = document.getElementById('menu');
const uiEl = document.getElementById('ui');

// ---------- app state ----------
let scene = null;          // active fight scene (or null on menus)
let menuBgTick = 0;
let ws = null;
let net = null;            // online session state
let resultShown = false;

// Swap the active scene, disposing the previous one (releases ws listeners).
function setScene(next) {
  if (scene && typeof scene.dispose === 'function') scene.dispose();
  scene = next;
}

// ---------- fixed timestep loop ----------
const DT_MS = 1000 / 60;
let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = now - last;
  last = now;
  if (dt > 100) dt = 100; // avoid spiral of death when tabbed out

  if (scene) {
    acc += dt;
    let steps = 0;
    while (acc >= DT_MS && steps < 5) {
      const input = scene instanceof OnlineFightScene
        ? keyboard.sampleP1()
        : 0;
      if (scene instanceof OnlineFightScene) scene.step(1, input);
      else scene.step(1);
      acc -= DT_MS;
      steps++;
    }
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    scene.render(ctx);
    maybeShowResult();
  } else {
    // menu: render an attract backdrop (animated gradient + title handled by DOM)
    menuBgTick++;
    ctx.fillStyle = '#0a0810';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawMenuBackdrop(ctx, menuBgTick);
  }
}
requestAnimationFrame(frame);

// For local scenes we set input samplers right after construction.
function wireLocalInputs(sc) {
  sc.setInputSources({
    p1: () => keyboard.sampleP1(),
    p2: () => keyboard.sampleP2(),
  });
}

// ---------- result overlay ----------
function maybeShowResult() {
  if (resultShown || !scene) return;
  if (scene instanceof LocalFightScene && scene.isMatchOver()) {
    resultShown = true;
    const r = scene.result();
    const youWin = r.matchWinner === 0;
    showResult(youWin ? 'YOU WIN' : 'YOU LOSE', r.pips, startLocalRematch);
  } else if (scene instanceof OnlineFightScene && scene.matchOver) {
    resultShown = true;
    showResult(scene.matchWinner === scene.slot ? 'YOU WIN' : 'YOU LOSE', scene.rules?.pips || [0, 0], () => showTitle());
  }
}

function startLocalRematch() {
  const prev = scene;
  const sc = new LocalFightScene({
    mode: prev.mode, difficulty: prev.difficulty,
    charP1: prev.charIds[0], charP2: prev.charIds[1], onExit: showTitle,
  });
  wireLocalInputs(sc);
  setScene(sc);
  resultShown = false;
  hideMenu();
}

// ---------- menus ----------
function showMenu(html) {
  menuEl.innerHTML = html;
  uiEl.classList.remove('hidden');
}
function hideMenu() {
  uiEl.classList.add('hidden');
}

export function showTitle() {
  setScene(null);
  resultShown = false;
  if (ws) { ws.close(); ws = null; }
  net = null;
  showMenu(`
    <div class="panel">
      <div class="title">像素拳皇</div>
      <div class="sub">PIXEL FIGHTER DEMO</div>
      <button class="btn" id="m-solo">单机对战</button>
      <button class="btn" id="m-online">联机对战</button>
      <div class="hint">P1 移动 WASD · J轻拳 K重拳 U轻踢 I重踢 L必杀<br/>本地双人：P2 方向键 + 小键盘 1/2/4/5/6</div>
    </div>`);
  document.getElementById('m-solo').onclick = showSolo;
  document.getElementById('m-online').onclick = showOnline;
}

function showSolo() {
  showMenu(`
    <div class="panel">
      <div class="title">单机对战</div>
      <div class="sub">选择难度</div>
      <button class="btn" data-d="easy">简单</button>
      <button class="btn" data-d="normal">普通</button>
      <button class="btn" data-d="hard">困难</button>
      <button class="btn small" id="back">返回</button>
    </div>`);
  menuEl.querySelectorAll('[data-d]').forEach((b) => {
    b.onclick = () => showCharSelect(b.dataset.d);
  });
  document.getElementById('back').onclick = showTitle;
}

function showCharSelect(difficulty) {
  const btns = CHARACTERS.map((c) => `<button class="btn" data-c="${c.id}">${c.name}</button>`).join('');
  showMenu(`
    <div class="panel">
      <div class="title">选择角色</div>
      <div class="row">${btns}</div>
      <button class="btn small" data-c="random">随机</button>
      <button class="btn small" id="back">返回</button>
    </div>`);
  menuEl.querySelectorAll('[data-c]').forEach((b) => {
    b.onclick = () => {
      const pick = b.dataset.c === 'random'
        ? CHARACTERS[(Math.random() * CHARACTERS.length) | 0].id
        : b.dataset.c;
      startSolo(difficulty, pick);
    };
  });
  document.getElementById('back').onclick = showSolo;
}

function startSolo(difficulty, charId) {
  const sc = new LocalFightScene({
    mode: 'ai', difficulty, charP1: charId,
    charP2: CHARACTERS[(Math.random() * CHARACTERS.length) | 0].id,
    onExit: showTitle,
  });
  wireLocalInputs(sc);
  setScene(sc);
  resultShown = false;
  hideMenu();
}

// ---------- online ----------
function ensureWs() {
  if (ws && ws.connected) return ws;
  ws = new WsClient();
  ws.connect();
  return ws;
}

let onlineHandlersSocket = null; // the socket these handlers are attached to

function showOnline() {
  showMenu(`
    <div class="panel">
      <div class="title">联机对战</div>
      <div class="sub">创建房间或加入好友</div>
      <button class="btn" id="o-create">创建房间</button>
      <div class="row" style="margin-top:10px">
        <input id="o-code" maxlength="4" placeholder="房间码" />
      </div>
      <button class="btn" id="o-join">加入房间</button>
      <button class="btn small" id="back">返回</button>
      <div class="hint" id="o-status"></div>
    </div>`);
  document.getElementById('o-create').onclick = doCreate;
  document.getElementById('o-join').onclick = doJoin;
  document.getElementById('back').onclick = showTitle;
  wireOnlineHandlers();
}

// Attach the persistent online handlers to the current socket. Guarded per-socket
// so re-entering the menu doesn't stack duplicates (which would spawn several
// overlapping scenes on START), but a fresh socket after showTitle() still gets them.
function wireOnlineHandlers() {
  const w = ensureWs();
  if (onlineHandlersSocket === w) return;
  onlineHandlersSocket = w;

  w.on(Msg.CREATED, (m) => {
    net = { slot: m.slot, code: m.code, names: ['P1', 'P2'], char: ['ryu', 'ken'], ready: false };
    showRoomWaiting(m.code);
  });
  w.on(Msg.JOINED, (m) => {
    net = { slot: m.slot, code: m.code, names: ['P1', 'P2'], char: ['ryu', 'ken'], ready: false, spectator: m.spectator };
    showRoomWaiting(m.code);
  });
  w.on(Msg.ERROR, (m) => {
    const st = document.getElementById('o-status');
    if (st) st.textContent = m.message || '错误';
  });
  w.on(Msg.START, (m) => startOnlineMatch(m));
  w.on(Msg.MATCH_END, (m) => {
    if (scene instanceof OnlineFightScene) {
      scene.matchOver = true;
      scene.matchWinner = m.winner;
    }
  });
}

function doCreate() {
  const w = ensureWs();
  w.send({ type: Msg.CREATE, name: 'P1' });
}

function doJoin() {
  const code = document.getElementById('o-code').value.trim().toUpperCase();
  if (!code) return;
  const w = ensureWs();
  w.send({ type: Msg.JOIN, code, name: 'P2' });
}

function showRoomWaiting(code) {
  showMenu(`
    <div class="panel">
      <div class="title">房间就绪</div>
      <div class="sub">把房间码告诉好友</div>
      <div class="code">${code}</div>
      <div class="url">${location.origin}</div>
      <div class="hint">好友打开上面的地址 → 联机对战 → 加入房间 → 输入房间码</div>
      <button class="btn" id="ready">准备</button>
      <button class="btn small" id="back">离开</button>
      <div class="hint" id="status">等待玩家...</div>
    </div>`);
  document.getElementById('ready').onclick = () => {
    if (ws && net) {
      ws.send({ type: Msg.SELECT, charId: 'ryu' });
      ws.send({ type: Msg.READY });
      document.getElementById('status').textContent = '已准备，等待对方...';
    }
  };
  document.getElementById('back').onclick = showTitle;
}

function startOnlineMatch(msg) {
  // slot tells us which side we are; names default
  const names = ['P1', 'P2'];
  setScene(new OnlineFightScene({
    ws, slot: net ? net.slot : 0,
    charP1: msg.charP1, charP2: msg.charP2, names, onExit: showTitle,
  }));
  resultShown = false;
  hideMenu();
}

function showResult(title, pips, onRematch) {
  showMenu(`
    <div class="panel">
      <div class="title">${title}</div>
      <div class="sub">${pips[0]} - ${pips[1]}</div>
      <button class="btn" id="again">再战</button>
      <button class="btn small" id="menu">回主菜单</button>
    </div>`);
  document.getElementById('again').onclick = () => { hideMenu(); onRematch(); };
  document.getElementById('menu').onclick = () => showTitle();
}

// ---------- menu backdrop (simple animated pixel scene) ----------
function drawMenuBackdrop(ctx, t) {
  // scrolling ground + silhouette skyline
  ctx.fillStyle = '#1a1430';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#241a3a';
  for (let i = 0; i < 12; i++) {
    const x = ((i * 70 - t * 0.4) % (VIEW_W + 70) + VIEW_W + 70) % (VIEW_W + 70) - 70;
    const h = 40 + ((i * 37) % 40);
    ctx.fillRect(x, 150 - h, 44, h);
  }
  ctx.fillStyle = '#5a4a3a';
  ctx.fillRect(0, 150, VIEW_W, VIEW_H - 150);
  ctx.fillStyle = '#4a3c2e';
  for (let i = 0; i < 14; i++) {
    const x = ((i * 32 - t * 1.2) % (VIEW_W + 32) + VIEW_W + 32) % (VIEW_W + 32) - 32;
    ctx.fillRect(x, 150, 1, VIEW_H - 150);
  }
}

// boot to title
showTitle();