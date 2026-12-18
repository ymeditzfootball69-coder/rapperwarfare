'use strict';
// RAPPER WARFARE: core game. (lerp, mulberry32, ROSTER, computePose, drawFighter, makePortrait come from fighters.js)

const W = 1280, H = 720, GROUND = 612;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const scene = mk(W, H), sctx = scene.getContext('2d');
const tmp = mk(W, H), tctx = tmp.getContext('2d');
const snap = mk(W, H), snapCtx = snap.getContext('2d');
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const FONT = 'Anton, Impact, Haettenschweiler, "Arial Narrow Bold", "Franklin Gothic Bold", sans-serif';
const WALL_L = 40, WALL_R = W - 40;

const PLATFORMS = [{ x0: 110, x1: 390, y: 440 }, { x0: 890, x1: 1170, y: 440 }];
const SURFACES = [{ x0: 0, x1: W, y: GROUND }, ...PLATFORMS];
const BULBS = [{ x: 250, y: 172, f: 1 }, { x: 640, y: 150, f: 1 }, { x: 1030, y: 172, f: 1 }];
const RED_LIGHT = { x: 1200, y: 96 };

// ------------------------------------------------------------------ input
const keys = {}, keyHit = {};
const BIND = {
  p1: { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], light: ['KeyF'], heavy: ['KeyG'], block: ['KeyH'], dash: ['ShiftLeft', 'KeyE'] },
  p2: { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], light: ['KeyK', 'Numpad1', 'Comma'], heavy: ['KeyL', 'Numpad2', 'Period'], block: ['Semicolon', 'Numpad3', 'Slash'], dash: ['ShiftRight', 'Numpad0', 'KeyO'] },
};
const MERGED = {};
for (const k in BIND.p1) MERGED[k] = [...BIND.p1[k], ...BIND.p2[k]];
const BLOCK_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash', 'Quote']);

addEventListener('keydown', e => {
  if (!keys[e.code]) keyHit[e.code] = true;
  keys[e.code] = true;
  Snd.init();
  if (BLOCK_KEYS.has(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
addEventListener('pointerdown', () => { Snd.init(); canvas.focus(); });

let PADS = [], padCur = [null, null], padPrev = [null, null];
function readPad(i) {
  const p = PADS[i]; if (!p) return null;
  const b = k => !!(p.buttons[k] && p.buttons[k].pressed);
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
  return {
    left: ax < -0.45 || b(14), right: ax > 0.45 || b(15), up: b(0) || b(12), down: ay > 0.6 || b(13),
    light: b(2), heavy: b(3), block: b(4) || b(5) || b(7), dash: b(1) || b(6),
    mUp: ay < -0.6 || b(12), mDown: ay > 0.6 || b(13), mLeft: ax < -0.6 || b(14), mRight: ax > 0.6 || b(15),
    ok: b(0) || b(9), back: b(1), start: b(9),
  };
}
const padHit = (i, k) => !!(padCur[i] && padCur[i][k] && !(padPrev[i] && padPrev[i][k]));
const hitAny = codes => codes.some(c => keyHit[c]);
const NAV = {
  up: () => hitAny(['ArrowUp', 'KeyW']) || padHit(0, 'mUp') || padHit(1, 'mUp'),
  down: () => hitAny(['ArrowDown', 'KeyS']) || padHit(0, 'mDown') || padHit(1, 'mDown'),
  ok: () => hitAny(['Enter', 'Space', 'KeyF', 'KeyK', 'NumpadEnter']) || padHit(0, 'ok') || padHit(1, 'ok'),
  back: () => hitAny(['Escape', 'Backspace']) || padHit(0, 'back') || padHit(1, 'back'),
};

function heldInput(i) {
  const bind = (i === 0 && G.vsCPU) ? MERGED : (i === 0 ? BIND.p1 : BIND.p2);
  const s = {};
  for (const k in bind) s[k] = bind[k].some(c => keys[c]);
  const p = padCur[i];
  if (p) for (const k in s) s[k] = s[k] || !!p[k];
  return s;
}
function feed(f, held) {
  const prev = f.held || {};
  f.held = held;
  for (const k of ['up', 'down', 'light', 'heavy', 'dash']) if (held[k] && !prev[k]) f.pend[k] = true;
}

// ------------------------------------------------------------------ game state
const G = {
  state: 'menu', menuIdx: 0, vsCPU: true, frame: 0,
  sel: [{ idx: 0, locked: false }, { idx: 1, locked: false }], selT: 0,
  fighters: [], round: 1, wins: [0, 0], timer: 0, introT: 0, endT: 0,
  crate: null, crateTimer: 0, bullets: [], waves: [], particles: [], ghosts: [], popups: [], rings: [], bats: [],
  hitstop: 0, shake: 0, aberr: 0, gray: false, flash: 0, flashColor: '#fff', glitchT: 0,
  fin: null, result: null, lightsOut: false, pauseIdx: 0, matchIdx: 0, needSnap: false, winner: null,
};

const MOVES = {
  l1: { start: 4, active: 3, rec: 10, dmg: 5, kbx: 4, kby: 0, range: 70, top: 0.82, bot: 0.45, stun: 16, hs: 3, next: 'l2' },
  l2: { start: 4, active: 3, rec: 10, dmg: 5, kbx: 4, kby: 0, range: 70, top: 0.82, bot: 0.45, stun: 16, hs: 3, next: 'l3' },
  l3: { start: 6, active: 4, rec: 22, dmg: 8, kbx: 3, kby: -13, range: 64, top: 1.05, bot: 0.35, stun: 34, hs: 5 },
  heavy: { start: 36, active: 5, rec: 22, dmg: 12, kbx: 13, kby: -5, range: 92, top: 0.85, bot: 0.4, stun: 28, hs: 7, heavy: true },
  charge: { start: 24, active: 16, rec: 22, dmg: 12, kbx: 15, kby: -6, range: 40, top: 0.92, bot: 0.15, stun: 30, hs: 8, heavy: true },
  bass: { start: 28, active: 4, rec: 24, heavy: true },
};

const GUNS = {
  pistol: { ammo: 8, rate: 16, dmg: 6, speed: 24, pellets: 1, spread: 0, range: 1000, kb: 2.5, stun: 10, label: 'PISTOL' },
  shotgun: { ammo: 4, rate: 42, dmg: 4, speed: 21, pellets: 5, spread: 0.16, range: 330, kb: 3, stun: 16, falloff: true, label: 'SHOTGUN' },
  smg: { ammo: 25, rate: 5, dmg: 3, speed: 26, pellets: 1, spread: 0.06, range: 850, kb: 1.2, stun: 6, label: 'SMG' },
};

function makeFighter(def, side) {
  const b = def.body;
  return {
    def, side, x: side === 0 ? 340 : 940, y: GROUND, vx: 0, vy: 0, facing: side === 0 ? 1 : -1,
    hp: def.hp, chip: def.hp, chipDelay: 0, onGround: true, wasGround: true, jumps: def.airJumps,
    dashCD: 0, dashT: 0, dashUp: false, dashDir: 1, atk: null, hitstun: 0, blockstun: 0, blocking: false, armor: false,
    flash: 0, flipT: 0, hits: 0, combo: 0, comboT: 0, comboShow: 0, gun: null, ammo: 0, fireCD: 0, shootT: 0, dropT: 0,
    t: 0, walkPhase: 0, anim: 'idle', ko: false, koT: 0, noWall: false,
    held: {}, pend: {}, inp: {}, ai: { t: 0, blockT: 0, combo: 0, fire: 0, jumpT: 0 },
    w: b.sh * 2 + 14, h: b.leg + b.torso + b.head * 2 + 6,
  };
}

// ------------------------------------------------------------------ pre-rendered layers
function buildBG() {
  const c = mk(W, H), g = c.getContext('2d'), r = mulberry32(1337);
  let gr = g.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#050505'); gr.addColorStop(1, '#151515');
  g.fillStyle = gr; g.fillRect(0, 0, W, GROUND);
  for (let x = 0; x < W; x += 8) { g.fillStyle = `rgba(255,255,255,${0.01 + r() * 0.018})`; g.fillRect(x, 42, 3, GROUND - 42); }
  for (let x = 0; x < W; x += 160) { g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(x, 42, 3, GROUND - 42); }
  // ceiling + trusses
  g.fillStyle = '#030303'; g.fillRect(0, 0, W, 42);
  g.strokeStyle = '#1c1c1c'; g.lineWidth = 3;
  for (let x = 0; x < W; x += 80) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x + 40, 38); g.lineTo(x + 80, 4); g.stroke(); }
  g.fillStyle = '#202020'; g.fillRect(0, 38, W, 5);
  // high windows (some broken)
  for (let i = 0; i < 5; i++) {
    const x = 105 + i * 250, y = 80;
    g.fillStyle = '#1b1b1e'; g.fillRect(x, y, 120, 62);
    for (let px = 0; px < 4; px++) for (let py = 0; py < 2; py++) {
      const broken = r() < 0.3;
      g.fillStyle = broken ? '#040404' : `rgba(170,170,180,${0.05 + r() * 0.06})`;
      g.fillRect(x + 3 + px * 29, y + 3 + py * 29, 26, 26);
      if (broken) { g.strokeStyle = 'rgba(200,200,200,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 3 + px * 29, y + 3 + py * 29 + r() * 26); g.lineTo(x + 3 + px * 29 + 26, y + 3 + py * 29 + r() * 26); g.stroke(); }
    }
  }
  // drips & stains
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.35})`; g.fillRect(r() * W, 150 + r() * 330, 1 + r() * 3, 20 + r() * 140); }
  // graffiti
  const tag = (txt, x, y, size, rot, col, a) => {
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = a;
    g.font = `${size}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = col; g.fillText(txt, 0, 0);
    g.strokeStyle = col; g.lineWidth = 2;
    const w = g.measureText(txt).width;
    for (let i = 0; i < 6; i++) { const dx = -w / 2 + r() * w; g.beginPath(); g.moveTo(dx, 4); g.lineTo(dx + r() * 2, 8 + r() * 50); g.stroke(); }
    g.restore();
  };
  tag('RAGE', 330, 320, 96, -0.08, '#7a0b10', 0.6);
  tag('RW', 1020, 300, 120, 0.06, '#0a0a0a', 0.85);
  tag('RW', 1024, 296, 120, 0.06, '#6a0a0e', 0.35);
  tag('NO LIGHT', 700, 228, 40, -0.03, '#8a8a8a', 0.18);
  tag('VAMP', 150, 520, 56, 0.05, '#6a0a0e', 0.45);
  tag('666', 1170, 520, 44, -0.1, '#0a0a0a', 0.7);
  g.strokeStyle = 'rgba(120,10,14,0.5)'; g.lineWidth = 3;
  for (let i = 0; i < 5; i++) { g.beginPath(); let x = r() * W, y = 220 + r() * 280; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
  // scratches over everything on wall
  g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1;
  for (let i = 0; i < 120; i++) { const x = r() * W, y = 60 + r() * 520; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 12); g.stroke(); }
  // chain-link fence
  g.save(); g.beginPath(); g.rect(470, 360, 350, GROUND - 360); g.clip();
  g.strokeStyle = 'rgba(160,160,160,0.17)'; g.lineWidth = 1;
  for (let k = -300; k < 400; k += 14) {
    g.beginPath(); g.moveTo(470 + k, 360); g.lineTo(470 + k + 252, GROUND); g.stroke();
    g.beginPath(); g.moveTo(470 + k + 252, 360); g.lineTo(470 + k, GROUND); g.stroke();
  }
  g.restore();
  g.fillStyle = '#262626'; g.fillRect(466, 352, 6, GROUND - 352); g.fillRect(818, 352, 6, GROUND - 352); g.fillRect(466, 352, 358, 4);
  // background crates
  const crate = (x, y, w, h) => {
    g.fillStyle = '#0e0e0e'; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(200,200,200,0.22)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h); g.moveTo(x + w, y); g.lineTo(x, y + h); g.stroke();
  };
  crate(20, GROUND - 70, 70, 70); crate(20, GROUND - 130, 60, 60); crate(1190, GROUND - 80, 80, 80); crate(1120, GROUND - 60, 60, 60); crate(1205, GROUND - 140, 55, 60);
  crate(880, GROUND - 50, 50, 50); crate(410, GROUND - 46, 46, 46);
  // floor
  gr = g.createLinearGradient(0, GROUND, 0, H);
  gr.addColorStop(0, '#1d1d1d'); gr.addColorStop(1, '#060606');
  g.fillStyle = gr; g.fillRect(0, GROUND, W, H - GROUND);
  g.fillStyle = '#3c3c3c'; g.fillRect(0, GROUND, W, 2);
  for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * W, GROUND + 20 + r() * 80, 30 + r() * 90, 5 + r() * 10, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(70,0,4,0.35)'; g.beginPath(); g.ellipse(700, GROUND + 50, 70, 9, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#050505'; g.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) { let x = r() * W, y = GROUND + 6 + r() * 90; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.3) * 30; y += (r() - 0.5) * 8; g.lineTo(x, y); } g.stroke(); }
  // catwalks
  for (const p of PLATFORMS) {
    g.strokeStyle = '#242424'; g.lineWidth = 3;
    for (const x of [p.x0 + 20, p.x1 - 20]) { g.beginPath(); g.moveTo(x, 42); g.lineTo(x, p.y - 34); g.stroke(); }
    g.fillStyle = '#171717'; g.fillRect(p.x0, p.y, p.x1 - p.x0, 14);
    g.strokeStyle = '#5c5c5c'; g.lineWidth = 2; g.strokeRect(p.x0, p.y, p.x1 - p.x0, 14);
    g.strokeStyle = 'rgba(140,140,140,0.35)'; g.lineWidth = 1;
    for (let x = p.x0 + 4; x < p.x1; x += 7) { g.beginPath(); g.moveTo(x, p.y + 2); g.lineTo(x + 5, p.y + 12); g.stroke(); }
    g.strokeStyle = '#3d3d3d'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(p.x0, p.y - 34); g.lineTo(p.x1, p.y - 34); g.stroke();
    g.lineWidth = 2;
    for (let x = p.x0; x <= p.x1; x += 40) { g.beginPath(); g.moveTo(x, p.y); g.lineTo(x, p.y - 34); g.stroke(); }
    g.fillStyle = 'rgba(80,8,10,0.45)';
    for (let i = 0; i < 5; i++) g.fillRect(p.x0 + r() * (p.x1 - p.x0), p.y + r() * 10, 4 + r() * 12, 3);
  }
  // emergency light housing + bulb cords
  g.fillStyle = '#222'; g.fillRect(RED_LIGHT.x - 14, RED_LIGHT.y - 9, 28, 18);
  for (const b of BULBS) { g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x, 42); g.lineTo(b.x, b.y - 10); g.stroke(); g.fillStyle = '#1e1e1e'; g.fillRect(b.x - 5, b.y - 12, 10, 8); }
  return c;
}

function buildFog() {
  const c = mk(1600, 240), g = c.getContext('2d'), r = mulberry32(77);
  for (let i = 0; i < 90; i++) {
    const x = r() * 1600, y = 60 + r() * 160, rad = 60 + r() * 140;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(110,110,115,0.07)'); gr.addColorStop(1, 'rgba(110,110,115,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return c;
}

function buildNoise(n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const c = mk(640, 360), g = c.getContext('2d');
    const id = g.createImageData(640, 360), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = Math.random() * 30; }
    g.putImageData(id, 0, 0); out.push(c);
  }
  return out;
}

function buildVignette() {
  const c = mk(W, H), g = c.getContext('2d');
  const gr = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.95);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.88)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,0.13)';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  return c;
}

let BG = buildBG();
const FOG = buildFog(), NOISE = buildNoise(6), VIGNETTE = buildVignette();
const PORTRAITS = {};
for (const d of ROSTER) PORTRAITS[d.id] = makePortrait(d);
const JAG = Array.from({ length: 64 }, () => (Math.random() - 0.5) * 5);

// ------------------------------------------------------------------ helpers
function hurtbox(f) { return { x0: f.x - f.w / 2, x1: f.x + f.w / 2, y0: f.y - f.h, y1: f.y }; }
function hitbox(f, m) {
  const front = f.x + f.facing * f.w * 0.35;
  return { x0: f.facing > 0 ? front : front - m.range, x1: f.facing > 0 ? front + m.range : front, y0: f.y - f.h * m.top, y1: f.y - f.h * m.bot };
}
const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
function surfaceBelow(x, y) {
  let best = null;
  for (const s of SURFACES) if (x >= s.x0 && x <= s.x1 && s.y >= y - 1 && (best === null || s.y < best)) best = s.y;
  return best;
}

function particle(p) { G.particles.push(Object.assign({ vx: 0, vy: 0, grav: 0, life: 30, size: 3, color: '#ddd', type: 'dot', red: false, rot: 0, vr: 0 }, p, { max: p.life || 30 })); }
function blood(x, y, n, dir = 0, power = 1) {
  for (let i = 0; i < n; i++) particle({ x, y, vx: dir * rand(1, 7) * power + rand(-2.5, 2.5), vy: rand(-7, 1) * power, grav: 0.4, life: rand(25, 55), size: rand(2, 5), color: Math.random() < 0.3 ? '#5e0207' : '#b8101a', type: 'blood', red: true });
}
function sparks(x, y, n, color = '#f2f2f2') {
  for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), s = rand(3, 10); particle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(8, 16), size: rand(1, 2.5), color, type: 'spark' }); }
}
function dust(x, y, n, spread = 1) {
  for (let i = 0; i < n; i++) particle({ x: x + rand(-10, 10) * spread, y: y - rand(0, 6), vx: rand(-2, 2) * spread, vy: rand(-1.6, -0.2), life: rand(20, 40), size: rand(6, 14), color: '#555', type: 'dust' });
}
function glitchPixels(x, y, n, w = 50, h = 80) {
  for (let i = 0; i < n; i++) particle({ x: x + rand(-w, w), y: y - rand(0, h), vx: rand(-3, 3), vy: 0, life: rand(6, 18), size: rand(3, 12), color: Math.random() < 0.5 ? '#e8e8e8' : '#c0141c', type: 'pixel', red: false });
}
function popup(text, x, y, color = '#eee', size = 26) { G.popups.push({ text, x, y, t: 0, color, size }); }

// ------------------------------------------------------------------ round flow
function startMatch() {
  G.fighters = [makeFighter(ROSTER[G.sel[0].idx], 0), makeFighter(ROSTER[G.sel[1].idx], 1)];
  G.wins = [0, 0]; G.round = 1;
  resetRound();
  Snd.setMode('fight');
}

function resetRound() {
  const defs = G.fighters.map(f => f.def);
  G.fighters = [makeFighter(defs[0], 0), makeFighter(defs[1], 1)];
  G.bullets = []; G.waves = []; G.particles = []; G.ghosts = []; G.popups = []; G.rings = []; G.bats = [];
  G.crate = null; G.crateTimer = 15 * 60; G.timer = 99 * 60;
  G.hitstop = 0; G.shake = 0; G.aberr = 0; G.gray = false; G.flash = 0; G.glitchT = 0;
  G.lightsOut = false; G.fin = null; G.result = null;
  G.state = 'intro'; G.introT = 0;
}

function KO(a, d, h) {
  if (G.state !== 'fight') return;
  d.ko = true; d.koT = 0; d.atk = null; d.hitstun = 0; d.dashT = 0; d.anim = 'ko';
  const dir = h.dir || Math.sign(d.x - a.x) || 1;
  d.vx = dir * 9; d.vy = -9; d.onGround = false;
  G.wins[a.side]++;
  Snd.fx.ko();
  blood(d.x, d.y - d.h * 0.6, 30, dir, 1.4);
  if (G.wins[a.side] >= 2) startFinisher(a, d);
  else startRoundEnd(a.side, 'K.O.');
}

function startRoundEnd(wi, kind) {
  G.state = 'roundEnd'; G.endT = 0; G.result = { wi, kind };
}

function timeUp() {
  const [p, q] = G.fighters;
  const rp = p.hp / p.def.hp, rq = q.hp / q.def.hp;
  const wi = rp > rq ? 0 : rq > rp ? 1 : -1;
  if (wi >= 0) G.wins[wi]++;
  Snd.fx.ko();
  startRoundEnd(wi, 'TIME');
}

function startFinisher(a, d) {
  G.state = 'finisher';
  G.fin = { type: a.def.id, a, d, t: 0, dir: Math.sign(d.x - a.x) || a.facing };
  a.atk = null; a.hitstun = 0; a.dashT = 0; a.vx = 0;
  G.winner = a;
  G.bullets = []; G.waves = [];
  if (a.def.id === 'NOCTURNE') {
    Snd.fx.screech();
    const dir = G.fin.dir;
    for (let i = 0; i < 46; i++) G.bats.push({ x: a.x - dir * rand(80, 520), y: rand(170, 590), vx: dir * rand(8, 15), vy: rand(-0.8, 0.8), delay: rand(25, 85), ph: rand(0, 6), s: rand(1.3, 2.4) });
  }
  if (a.def.id === '808') Snd.silence(0.6);
}

function endMatch() {
  G.state = 'matchEnd'; G.matchIdx = 0; G.needSnap = true; G.endT = 0;
}

// ------------------------------------------------------------------ fighter logic
function startAttack(f, name) {
  const m = MOVES[name];
  f.atk = { name, m, t: 0, hit: false, buffer: false };
  f.armor = name === 'charge';
  if (m.heavy) Snd.fx.swing();
  if (f.onGround) f.vx *= 0.3;
}

function startDash(f, dir, up) {
  const d = dir || f.facing;
  f.dashCD = 90; f.dashDir = d;
  Snd.fx.whoosh();
  if (f.def.id === 'STATIC') {
    glitchPixels(f.x, f.y, 14, 25, f.h);
    f.x = clamp(f.x + d * 165, WALL_L, WALL_R);
    glitchPixels(f.x, f.y, 14, 25, f.h);
    Snd.fx.glitch();
    f.dashT = 6; f.vx = d * 2; f.vy = Math.min(f.vy, 0); f.dashUp = false;
    return;
  }
  f.dashT = 9;
  if (f.def.id === 'NOCTURNE' && up) { f.vx = d * 12; f.vy = -13; f.dashUp = true; f.onGround = false; }
  else { f.vx = d * 16; f.vy = 0; f.dashUp = false; }
  if (f.onGround) dust(f.x, f.y, 5);
}

function fire(f) {
  if (f.fireCD > 0 || !f.gun) return;
  const g = GUNS[f.gun];
  f.fireCD = g.rate; f.ammo--; f.shootT = 6;
  const mx = f.x + f.facing * (f.w / 2 + 34), my = f.y - f.def.body.leg - f.def.body.torso * 0.78;
  for (let i = 0; i < g.pellets; i++) {
    const a = (Math.random() - 0.5) * 2 * g.spread;
    G.bullets.push({ x: mx, y: my, vx: Math.cos(a) * g.speed * f.facing, vy: Math.sin(a) * g.speed, owner: f, g, dist: 0 });
  }
  particle({ x: mx, y: my, life: 4, size: f.gun === 'shotgun' ? 26 : 16, color: '#fff3e6', type: 'flash' });
  sparks(mx, my, 3, '#ffd9cf');
  Snd.fx.shot(f.gun);
  f.vx -= f.facing * (f.gun === 'shotgun' ? 5 : 0.6);
  G.shake = Math.max(G.shake, f.gun === 'shotgun' ? 6 : 2);
  if (f.ammo <= 0) {
    particle({ x: mx, y: my, vx: -f.facing * rand(3, 6), vy: -7, grav: 0.45, life: 60, type: 'gun', gun: f.gun, vr: rand(-0.3, 0.3), size: 1 });
    f.gun = null;
  }
}

function spawnWave(f) {
  G.waves.push({ x: f.x + f.facing * 40, y: f.y - f.h * 0.55, dir: f.facing, owner: f, t: 0, hit: false });
  Snd.fx.punch(true);
  G.shake = Math.max(G.shake, 5);
}

function applyHit(a, d, h) {
  if (d.ko || G.state !== 'fight') return;
  const dir = h.dir || Math.sign(d.x - a.x) || a.facing;
  const blocked = d.blocking && d.facing === -dir;
  const hy = d.y - d.h * 0.6;
  if (blocked) {
    d.hp -= h.dmg * 0.2; d.chipDelay = 30; d.blockstun = 10;
    d.vx = dir * Math.abs(h.kbx) * 0.35;
    sparks(d.x - dir * d.w * 0.4, hy, 6);
    Snd.fx.block();
    G.hitstop = Math.max(G.hitstop, 2);
    if (d.hp <= 0) { d.hp = 0; KO(a, d, h); }
    return;
  }
  d.hp -= h.dmg; d.chipDelay = 35; d.flash = 7;
  if (!d.armor) {
    d.atk = null; d.dashT = 0; d.hitstun = h.stun;
    d.vx = dir * Math.abs(h.kbx) * d.def.kbTaken;
    if (h.kby) { d.vy = h.kby * d.def.kbTaken; d.onGround = false; }
  }
  G.hitstop = Math.max(G.hitstop, h.hs);
  G.shake = Math.max(G.shake, h.heavy ? 11 : 3);
  if (h.heavy) { G.aberr = 10; G.flash = 3; G.flashColor = 'rgba(150,0,8,0.35)'; }
  blood(d.x - dir * 6, hy, h.heavy ? 16 : 6, dir, h.heavy ? 1.3 : 0.8);
  sparks(d.x - dir * d.w * 0.3, hy, h.heavy ? 8 : 4);
  if (!h.bullet) Snd.fx.punch(h.heavy);
  a.combo = a.comboT > 0 ? a.combo + 1 : 1; a.comboT = 55;
  if (a.combo >= 2) a.comboShow = 50;
  if (a.def.id === 'STATIC' && !h.bullet) {
    a.hits++;
    if (a.hits % 3 === 0) { d.flipT = 60; glitchPixels(d.x, d.y, 16, 30, d.h); Snd.fx.glitch(); popup('SCRAMBLED', d.x, d.y - d.h - 30, '#c0141c', 24); }
  }
  if (d.hp <= 0) { d.hp = 0; KO(a, d, h); }
}

function updateAttack(f, o) {
  const a = f.atk, m = a.m;
  a.t++;
  const ph = a.t <= m.start ? 'start' : a.t <= m.start + m.active ? 'active' : 'rec';
  f.anim = a.name;
  if (f.inp.lightP && (a.name === 'l1' || a.name === 'l2')) a.buffer = true;
  if (f.onGround && a.name !== 'charge') f.vx *= 0.8;
  if (a.name === 'charge') {
    if (ph === 'start') { f.armor = true; f.vx *= 0.5; }
    else if (ph === 'active') { f.armor = true; f.vx = f.facing * 13; if (a.t % 2 === 0) addGhost(f); if (a.t % 3 === 0 && f.onGround) dust(f.x, f.y, 1); }
    else f.armor = false;
  }
  if (a.name === 'heavy' && a.t === m.start + 1) f.vx = f.facing * 5;
  if (a.name === 'bass' && a.t === m.start + 1) spawnWave(f);
  if (a.name === 'l3' && a.t === m.start + 1 && f.onGround) f.vy = -4;
  if (ph === 'active' && !a.hit && m.dmg && !o.ko && overlap(hitbox(f, m), hurtbox(o))) {
    a.hit = true;
    applyHit(f, o, { dmg: m.dmg * f.def.power, kbx: m.kbx, kby: m.kby, stun: m.stun, hs: m.hs, heavy: !!m.heavy, dir: f.facing });
    if (a.name === 'charge') { f.vx = -f.facing * 3; a.t = m.start + m.active; f.armor = false; }
  }
  if (a.buffer && m.next && a.t >= m.start + m.active + 2) { startAttack(f, m.next); return; }
  if (a.t >= m.start + m.active + m.rec) { f.atk = null; f.armor = false; }
}

function addGhost(f) { G.ghosts.push({ x: f.x, y: f.y, facing: f.facing, def: f.def, pose: computePose(f), life: 14, max: 14 }); }

function updateFighter(f, o) {
  f.t++;
  const inp = Object.assign({}, f.held || {});
  for (const k of ['up', 'down', 'light', 'heavy', 'dash']) inp[k + 'P'] = !!f.pend[k];
  f.pend = {};
  f.inp = inp;
  if (f.ko) { f.koT++; f.anim = 'ko'; physics(f); return; }
  let L = inp.left, R = inp.right;
  if (f.flipT > 0) { f.flipT--; const t = L; L = R; R = t; if (f.t % 4 === 0) glitchPixels(f.x, f.y, 1, 20, f.h); }
  if (f.dashCD > 0) f.dashCD--;
  if (f.flash > 0) f.flash--;
  if (f.fireCD > 0) f.fireCD--;
  if (f.shootT > 0) f.shootT--;
  if (f.dropT > 0) f.dropT--;
  if (f.comboT > 0) f.comboT--; else f.combo = 0;
  if (f.comboShow > 0) f.comboShow--;
  if (f.chipDelay > 0) f.chipDelay--; else if (f.chip > f.hp) f.chip = Math.max(f.hp, f.chip - 0.7);
  f.blocking = false;
  if (!f.atk && f.dashT <= 0 && f.hitstun <= 0) f.facing = o.x >= f.x ? 1 : -1;

  if (f.hitstun > 0) { f.hitstun--; f.anim = 'hit'; }
  else if (f.blockstun > 0) { f.blockstun--; f.anim = 'block'; f.blocking = true; }
  else if (f.dashT > 0) {
    f.dashT--; f.anim = 'dash';
    if (!f.dashUp && f.def.id !== 'STATIC') { f.vy = 0; f.vx = f.dashDir * 16; }
    if (f.t % 2 === 0 && f.def.id !== 'STATIC') addGhost(f);
  }
  else if (f.atk) updateAttack(f, o);
  else if (inp.block && f.onGround) { f.blocking = true; f.vx *= 0.6; f.anim = 'block'; }
  else {
    const dir = (R ? 1 : 0) - (L ? 1 : 0);
    f.vx += (dir * f.def.speed - f.vx) * (f.onGround ? 0.35 : 0.15);
    if (inp.upP) {
      if (f.onGround) { f.vy = -14.5; f.onGround = false; dust(f.x, f.y, 4); }
      else if (f.jumps > 0) { f.jumps--; f.vy = -12.5; dust(f.x, f.y, 3, 0.6); }
    }
    if (inp.down && !f.onGround && f.vy > -2) f.vy = Math.max(f.vy, 13);
    if (inp.downP && f.onGround && f.y < GROUND - 1) { f.dropT = 14; f.onGround = false; f.y += 2; }
    if (inp.dashP && f.dashCD <= 0) startDash(f, dir, inp.up);
    else if (f.gun && (inp.lightP || (f.gun === 'smg' && inp.light))) fire(f);
    else if (inp.lightP) startAttack(f, 'l1');
    else if (inp.heavyP) startAttack(f, f.def.id === 'RIOT' ? 'charge' : f.def.id === '808' ? 'bass' : 'heavy');
    if (!f.atk && f.dashT <= 0) {
      f.anim = !f.onGround ? 'air' : Math.abs(f.vx) > 0.8 ? 'walk' : 'idle';
      if (f.anim === 'walk') f.walkPhase += Math.abs(f.vx) * 0.045;
    }
  }
  physics(f);
}

function physics(f) {
  const grav = (f.dashT > 0 && !f.dashUp) ? 0 : 0.72;
  f.vy = Math.min(f.vy + grav, 17);
  if (f.hitstun > 0 || f.ko) f.vx *= f.onGround ? 0.85 : 0.985;
  const prevY = f.y;
  f.x += f.vx; f.y += f.vy;
  if (!f.noWall) {
    if (f.x < WALL_L) { if ((f.hitstun > 0 || f.ko) && f.vx < -9) wallSplat(f, -1); f.x = WALL_L; f.vx = 0; }
    if (f.x > WALL_R) { if ((f.hitstun > 0 || f.ko) && f.vx > 9) wallSplat(f, 1); f.x = WALL_R; f.vx = 0; }
  }
  const wasGround = f.onGround;
  const impact = f.vy;
  f.onGround = false;
  if (f.vy >= 0) {
    for (const s of SURFACES) {
      if (s.y < GROUND && (f.dropT > 0 || f.ko && f.noWall)) continue;
      if (f.x >= s.x0 && f.x <= s.x1 && prevY <= s.y + 0.5 && f.y >= s.y) {
        f.y = s.y; f.vy = 0; f.onGround = true;
        if (!wasGround && impact > 6) dust(f.x, f.y, f.ko ? 10 : 4);
        if (f.ko && !wasGround && impact > 6) { G.shake = Math.max(G.shake, 6); Snd.fx.thud(); }
        break;
      }
    }
  }
  if (f.y > H + 300) { f.y = H + 300; f.vy = 0; }
  if (f.onGround) { f.jumps = f.def.airJumps; f.dashUp = false; }
}

function wallSplat(f, side) {
  dust(f.x + side * 10, f.y - f.h * 0.5, 14, 1.5);
  blood(f.x + side * 6, f.y - f.h * 0.6, 12, -side, 1);
  G.shake = Math.max(G.shake, 14);
  Snd.fx.thud();
  f.vx = -side * 3;
}

function pushApart(p, q) {
  if (p.ko || q.ko) return;
  const minD = (p.w + q.w) * 0.42;
  const dx = q.x - p.x;
  if (Math.abs(dx) < minD && Math.abs(p.y - q.y) < Math.min(p.h, q.h) * 0.8) {
    const push = (minD - Math.abs(dx)) / 2, s = Math.sign(dx) || (p.side === 0 ? 1 : -1);
    p.x = clamp(p.x - s * push, WALL_L, WALL_R); q.x = clamp(q.x + s * push, WALL_L, WALL_R);
  }
}

// ------------------------------------------------------------------ CPU opponent
function cpuInput(me, opp) {
  const ai = me.ai;
  const inp = { left: false, right: false, up: false, down: false, light: false, heavy: false, block: false, dash: false };
  if (me.ko || opp.ko || G.state !== 'fight') return inp;
  if (ai.t > 0) ai.t--;
  if (ai.fire > 0) ai.fire--;
  const dx = opp.x - me.x, adx = Math.abs(dx), dir = Math.sign(dx) || 1, dy = opp.y - me.y;
  const move = d => { if (d > 0) inp.right = true; else inp.left = true; };
  if (ai.blockT > 0) { ai.blockT--; inp.block = true; return inp; }
  const threat = opp.atk && opp.atk.t <= opp.atk.m.start + opp.atk.m.active && adx < 150 && Math.abs(dy) < 60;
  if (threat && !me.atk && Math.random() < 0.09) { ai.blockT = 16; inp.block = true; return inp; }
  for (const b of G.bullets) {
    if (b.owner !== me && Math.sign(b.vx) === Math.sign(me.x - b.x) && Math.abs(b.x - me.x) < 200 && Math.abs(b.y - (me.y - me.h / 2)) < 60 && me.onGround && Math.random() < 0.08) { inp.up = true; break; }
  }
  if (G.crate && G.crate.landed && !me.gun) {
    const cdx = G.crate.x - me.x;
    if (Math.abs(cdx) < adx + 200) {
      if (Math.abs(cdx) > 10) move(cdx);
      if (G.crate.y < me.y - 40 && me.onGround && Math.abs(cdx) < 160 && G.frame % 2 === 0) inp.up = true;
      if (adx < 70 && Math.random() < 0.3) inp.light = G.frame % 2 === 0;
      return inp;
    }
  }
  if (me.gun) {
    if (adx < 230) { if ((dir > 0 && me.x < WALL_L + 80) || (dir < 0 && me.x > WALL_R - 80)) { if (me.onGround && G.frame % 30 === 0) inp.up = true; move(dir); } else move(-dir); }
    else if (adx > 520) move(dir);
    if (Math.abs(dy) < 70 && ai.fire <= 0) {
      if (me.gun === 'smg') inp.light = true;
      else if (G.frame % 2 === 0) { inp.light = true; ai.fire = Math.floor(rand(12, 30)); }
    }
    return inp;
  }
  if (adx > 85) {
    move(dir);
    if (adx > 360 && me.dashCD <= 0 && Math.random() < 0.02) inp.dash = true;
    if (dy < -70 && me.onGround && Math.random() < 0.05) inp.up = true;
  } else if (ai.t <= 0 && !me.atk) {
    const r = Math.random();
    if (r < 0.55) ai.combo = 3;
    else if (r < 0.8) inp.heavy = true;
    else { move(-dir); ai.t = 10; }
    ai.t = Math.floor(rand(22, 50));
  }
  if (ai.combo > 0 && G.frame % 6 === 0) { inp.light = true; ai.combo--; }
  if (dy < -70 && adx < 120 && me.onGround && Math.random() < 0.05) inp.up = true;
  if (Math.random() < 0.003) inp.up = true;
  return inp;
}

// ------------------------------------------------------------------ world updates
function updateBullets() {
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.x += b.vx; b.y += b.vy; b.dist += Math.hypot(b.vx, b.vy);
    let dead = b.dist > b.g.range || b.x < -50 || b.x > W + 50;
    if (!dead) for (const f of G.fighters) {
      if (f === b.owner || f.ko) continue;
      const hb = hurtbox(f);
      if (b.x > hb.x0 && b.x < hb.x1 && b.y > hb.y0 && b.y < hb.y1) {
        const k = b.g.falloff ? Math.max(0.35, 1 - b.dist / b.g.range) : 1;
        applyHit(b.owner, f, { dmg: b.g.dmg * k, kbx: b.g.kb, kby: b.g === GUNS.shotgun ? -2 : 0, stun: b.g.stun, hs: 2, bullet: true, dir: Math.sign(b.vx) });
        dead = true; break;
      }
    }
    if (!dead) for (const p of PLATFORMS) if (b.x > p.x0 && b.x < p.x1 && b.y > p.y && b.y < p.y + 14) { sparks(b.x, b.y, 3); dead = true; }
    if (dead) G.bullets.splice(i, 1);
  }
}

function updateWaves() {
  for (let i = G.waves.length - 1; i >= 0; i--) {
    const w = G.waves[i];
    w.t++; w.x += w.dir * 9;
    const r = 20 + w.t * 1.6;
    for (let j = G.bullets.length - 1; j >= 0; j--) {
      const b = G.bullets[j];
      if (b.owner !== w.owner && Math.abs(b.x - w.x) < r && Math.abs(b.y - w.y) < r * 1.3) { sparks(b.x, b.y, 4, '#ff5050'); G.bullets.splice(j, 1); }
    }
    for (const f of G.fighters) {
      if (f === w.owner || w.hit || f.ko) continue;
      if (Math.abs(f.x - w.x) < r && f.y - f.h < w.y + r && f.y > w.y - r) {
        w.hit = true;
        applyHit(w.owner, f, { dmg: 10, kbx: 15, kby: -4, stun: 26, hs: 6, heavy: true, dir: w.dir });
      }
    }
    if (w.t > 30) G.waves.splice(i, 1);
  }
}

function updateCrate() {
  if (!G.crate) {
    if (--G.crateTimer <= 0) {
      const s = SURFACES[Math.floor(Math.random() * SURFACES.length)];
      const x0 = Math.max(s.x0, WALL_L) + 40, x1 = Math.min(s.x1, WALL_R) - 40;
      G.crate = { x: rand(x0, x1), y: -60, ty: s.y, warn: 60, vy: 0, landed: false };
    }
    return;
  }
  const c = G.crate;
  if (c.warn > 0) { c.warn--; return; }
  if (!c.landed) {
    c.vy += 0.9; c.y += c.vy;
    if (c.y >= c.ty) { c.y = c.ty; c.landed = true; Snd.fx.thud(); dust(c.x, c.y, 10, 1.5); G.shake = Math.max(G.shake, 5); }
    return;
  }
  for (const f of G.fighters) {
    if (f.ko) continue;
    if (Math.abs(f.x - c.x) < 40 && Math.abs(f.y - c.y) < 30) {
      const kinds = Object.keys(GUNS);
      f.gun = kinds[Math.floor(Math.random() * kinds.length)];
      f.ammo = GUNS[f.gun].ammo; f.fireCD = 10;
      Snd.fx.pickup();
      popup(GUNS[f.gun].label, c.x, c.y - 70, '#f0f0f0', 28);
      sparks(c.x, c.y - 20, 10);
      G.crate = null; G.crateTimer = 15 * 60;
      break;
    }
  }
}

function updateParticles() {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.life--; p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.rot += p.vr;
    if (p.type === 'dust') { p.vx *= 0.92; p.size += 0.35; }
    if (p.type === 'blood' && p.y > GROUND) { p.y = GROUND; p.vx *= 0.5; p.vy = 0; p.grav = 0; }
    if (p.life <= 0) G.particles.splice(i, 1);
  }
  for (let i = G.ghosts.length - 1; i >= 0; i--) if (--G.ghosts[i].life <= 0) G.ghosts.splice(i, 1);
  for (let i = G.popups.length - 1; i >= 0; i--) { const p = G.popups[i]; p.t++; p.y -= 0.6; if (p.t > 55) G.popups.splice(i, 1); }
  for (let i = G.rings.length - 1; i >= 0; i--) { const r = G.rings[i]; r.t++; if (r.t > r.max) G.rings.splice(i, 1); }
}

function updateLights() {
  for (const b of BULBS) {
    if (Math.random() < 0.012) b.f = rand(0.1, 0.55);
    else b.f += (1 - b.f) * 0.18;
  }
}

// ------------------------------------------------------------------ state ticks
function tick() {
  G.frame++;
  PADS = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
  padCur = [readPad(0), readPad(1)];
  if (keyHit.KeyM) Snd.toggleMute();
  updateLights();
  if (G.shake > 0) G.shake *= 0.86;
  if (G.shake < 0.3) G.shake = 0;
  if (G.aberr > 0) G.aberr--;
  if (G.flash > 0) G.flash--;
  if (G.glitchT > 0) G.glitchT--;

  switch (G.state) {
    case 'menu': tickMenu(); break;
    case 'controls': if (NAV.ok() || NAV.back()) { G.state = 'menu'; Snd.fx.select(); } break;
    case 'select': tickSelect(); break;
    case 'intro': tickIntro(); break;
    case 'fight': tickFight(); break;
    case 'pause': tickPause(); break;
    case 'roundEnd': tickRoundEnd(); break;
    case 'finisher': tickFinisher(); break;
    case 'matchEnd': tickMatchEnd(); break;
  }
  for (const k in keyHit) delete keyHit[k];
  padPrev = padCur;
}

const MENU_ITEMS = ['VS CPU', 'VS PLAYER', 'CONTROLS'];
function tickMenu() {
  if (NAV.up()) { G.menuIdx = (G.menuIdx + MENU_ITEMS.length - 1) % MENU_ITEMS.length; Snd.fx.select(); }
  if (NAV.down()) { G.menuIdx = (G.menuIdx + 1) % MENU_ITEMS.length; Snd.fx.select(); }
  if (NAV.ok()) {
    Snd.fx.confirm();
    if (G.menuIdx === 2) { G.state = 'controls'; return; }
    G.vsCPU = G.menuIdx === 0;
    G.sel = [{ idx: G.sel[0].idx, locked: false }, { idx: G.sel[1].idx, locked: false, roll: 0 }];
    G.state = 'select'; G.selT = 0;
  }
}

function tickSelect() {
  G.selT++;
  const N = ROSTER.length;
  const [s1, s2] = G.sel;
  const p1L = hitAny(['KeyA']) || padHit(0, 'mLeft') || (G.vsCPU && hitAny(['ArrowLeft']));
  const p1R = hitAny(['KeyD']) || padHit(0, 'mRight') || (G.vsCPU && hitAny(['ArrowRight']));
  const p1OK = hitAny(['KeyF', 'Space']) || padHit(0, 'ok') || hitAny(['Enter']) || (G.vsCPU && hitAny(['KeyK']));
  const p2L = !G.vsCPU && (hitAny(['ArrowLeft']) || padHit(1, 'mLeft'));
  const p2R = !G.vsCPU && (hitAny(['ArrowRight']) || padHit(1, 'mRight'));
  const p2OK = !G.vsCPU && (hitAny(['KeyK', 'Numpad1', 'NumpadEnter', 'Comma']) || padHit(1, 'ok'));
  if (hitAny(['Escape', 'Backspace']) || padHit(0, 'back') && !s1.locked) {
    if (s1.locked || s2.locked) { s1.locked = false; s2.locked = false; s2.goT = null; s2.roll = 0; }
    else { G.state = 'menu'; }
    Snd.fx.select(); return;
  }
  if (!s1.locked) {
    if (p1L) { s1.idx = (s1.idx + N - 1) % N; Snd.fx.select(); }
    if (p1R) { s1.idx = (s1.idx + 1) % N; Snd.fx.select(); }
    if (p1OK) { s1.locked = true; Snd.fx.confirm(); if (G.vsCPU) { s2.roll = 50; } }
  }
  if (G.vsCPU) {
    if (s1.locked && !s2.locked && s2.roll > 0) {
      s2.roll--;
      if (s2.roll % 5 === 0) { s2.idx = Math.floor(Math.random() * N); Snd.fx.select(); }
      if (s2.roll === 0) { if (s2.idx === s1.idx) s2.idx = (s2.idx + 1 + Math.floor(Math.random() * (N - 1))) % N; s2.locked = true; Snd.fx.confirm(); s2.lockT = G.selT; }
    }
  } else if (!s2.locked) {
    if (p2L) { s2.idx = (s2.idx + N - 1) % N; Snd.fx.select(); }
    if (p2R) { s2.idx = (s2.idx + 1) % N; Snd.fx.select(); }
    if (p2OK) { s2.locked = true; Snd.fx.confirm(); s2.lockT = G.selT; }
  }
  if (s1.locked && s2.locked) {
    if (s2.goT == null) s2.goT = G.selT;
    if (G.selT - s2.goT > 40) { s2.goT = null; Snd.fx.staticBurst(0.3); startMatch(); }
  }
}

function feedBoth() {
  const [p, q] = G.fighters;
  feed(p, heldInput(0));
  feed(q, G.vsCPU ? cpuInput(q, p) : heldInput(1));
}

function tickIntro() {
  G.introT++;
  feedBoth();
  for (const f of G.fighters) { f.pend = {}; f.t++; f.anim = 'idle'; }
  if (G.introT === 2) Snd.fx.staticBurst(0.25);
  if (G.introT === 75) { Snd.fx.fight(); G.flash = 8; G.flashColor = 'rgba(180,0,10,0.5)'; G.glitchT = 10; G.shake = 8; }
  if (G.introT >= 110) G.state = 'fight';
  updateParticles();
}

function tickFight() {
  if (hitAny(['Escape', 'KeyP']) || padHit(0, 'start') || padHit(1, 'start')) { G.state = 'pause'; G.pauseIdx = 0; Snd.fx.select(); return; }
  feedBoth();
  if (G.hitstop > 0) { G.hitstop--; return; }
  const [p, q] = G.fighters;
  G.timer--;
  updateFighter(p, q);
  updateFighter(q, p);
  pushApart(p, q);
  updateBullets(); updateWaves(); updateCrate(); updateParticles();
  if (G.state === 'fight' && G.timer <= 0) timeUp();
}

const PAUSE_ITEMS = ['RESUME', 'CHARACTER SELECT', 'MAIN MENU'];
function tickPause() {
  if (NAV.up()) { G.pauseIdx = (G.pauseIdx + 2) % 3; Snd.fx.select(); }
  if (NAV.down()) { G.pauseIdx = (G.pauseIdx + 1) % 3; Snd.fx.select(); }
  if (hitAny(['Escape', 'KeyP']) || padHit(0, 'start')) { G.state = 'fight'; return; }
  if (NAV.ok()) {
    Snd.fx.confirm();
    if (G.pauseIdx === 0) G.state = 'fight';
    else if (G.pauseIdx === 1) { G.state = 'select'; G.sel[0].locked = false; G.sel[1].locked = false; Snd.setMode('menu'); }
    else { G.state = 'menu'; Snd.setMode('menu'); }
  }
}

function tickRoundEnd() {
  G.endT++;
  const slow = G.endT < 45;
  if (slow && G.endT % 3 === 0) {
    for (const f of G.fighters) { f.pend = {}; f.held = {}; if (f.atk && f.atk.t > 200) f.atk = null; physicsStep(f); }
    updateParticles();
  }
  if (G.endT === 45) { G.gray = true; Snd.fx.staticBurst(0.3); G.glitchT = 8; }
  if (G.endT === 200) {
    G.gray = false;
    if (G.wins[0] >= 2 || G.wins[1] >= 2) { G.winner = G.fighters[G.wins[0] >= 2 ? 0 : 1]; endMatch(); }
    else { G.round++; resetRound(); }
  }
}

function physicsStep(f) {
  f.t++;
  if (f.ko) { f.koT++; f.anim = 'ko'; }
  else if (f.hitstun > 0) { f.hitstun--; f.anim = 'hit'; }
  else if (f.atk) { f.atk.t++; if (f.atk.t > f.atk.m.start + f.atk.m.active + f.atk.m.rec) f.atk = null; }
  else if (f.onGround) { f.anim = 'idle'; f.vx *= 0.7; }
  if (f.chipDelay > 0) f.chipDelay--; else if (f.chip > f.hp) f.chip = Math.max(f.hp, f.chip - 1.2);
  physics(f);
}

function tickFinisher() {
  const F = G.fin; F.t++;
  const { a, d, dir } = F;
  let step = false, aAnim = null;
  a.facing = dir;
  switch (F.type) {
    case 'NOCTURNE':
      step = F.t % 4 === 0;
      if (F.t > 20) aAnim = 'victory';
      for (const b of G.bats) {
        if (F.t < b.delay) continue;
        b.x += b.vx; b.y += b.vy + Math.sin((F.t + b.ph * 10) * 0.2) * 1.2;
        if (Math.abs(b.x - d.x) < 30 && Math.abs(b.y - (d.y - d.h / 2)) < 90 && Math.random() < 0.3) { blood(d.x, d.y - d.h * 0.5, 2, dir, 0.8); d.flash = 3; }
      }
      if (F.t === 70) Snd.fx.punch(true);
      if (F.t >= 240) endMatch();
      break;
    case 'RIOT':
      step = F.t < 24 ? F.t % 4 === 0 : true;
      aAnim = F.t < 24 ? 'slam' : F.t < 70 ? 'slamDown' : 'victory';
      if (F.t === 24) {
        Snd.fx.mosh(); G.shake = 24; G.aberr = 16; G.flash = 5; G.flashColor = 'rgba(255,255,255,0.5)';
        for (let i = 0; i < 4; i++) G.rings.push({ x: a.x, y: a.y, t: -i * 5, max: 45, red: i % 2 === 1 });
        dust(a.x, a.y, 30, 3);
        d.vx = dir * 24; d.vy = -11; d.onGround = false;
      }
      if (F.t >= 200) endMatch();
      break;
    case 'STATIC':
      step = F.t < 40 && F.t % 4 === 0;
      if (F.t === 40) { Snd.fx.glitch(); Snd.fx.staticBurst(0.8); G.glitchT = 70; }
      if (F.t > 40 && F.t < 110) { G.aberr = Math.max(G.aberr, 6); if (F.t % 5 === 0) glitchPixels(d.x, d.y, 8, 40, d.h); if (F.t % 9 === 0) Snd.fx.glitch(); }
      if (F.t === 112) { Snd.fx.staticBurst(1.4); Snd.silence(1.6); }
      if (F.t >= 230) endMatch();
      break;
    case '808':
      step = F.t >= 34;
      aAnim = F.t < 34 ? 'bass' : 'victory';
      a.atk = aAnim === 'bass' ? { name: 'bass', m: MOVES.bass, t: F.t < 20 ? 5 : 40 } : null;
      if (F.t === 34) {
        Snd.fx.bassDrop(); G.shake = 30; G.aberr = 18; G.flash = 6; G.flashColor = 'rgba(255,255,255,0.55)';
        G.lightsOut = true;
        for (const b of BULBS) { sparks(b.x, b.y, 14, '#fff6e0'); for (let i = 0; i < 6; i++) particle({ x: b.x, y: b.y, vx: rand(-3, 3), vy: rand(-2, 2), grav: 0.4, life: 60, size: 2, color: '#bbb', type: 'dot' }); }
        for (let i = 0; i < 5; i++) G.rings.push({ x: a.x + dir * 40, y: a.y - a.h * 0.55, t: -i * 4, max: 50, red: i % 2 === 0, big: true });
        d.vx = dir * 34; d.vy = -12; d.noWall = true; d.onGround = false;
      }
      if (F.t >= 210) endMatch();
      break;
  }
  if (step) {
    for (const f of [a, d]) { f.pend = {}; physicsStep(f); }
    updateParticles();
  } else {
    for (let i = G.rings.length - 1; i >= 0; i--) { const r = G.rings[i]; r.t++; if (r.t > r.max) G.rings.splice(i, 1); }
  }
  if (aAnim) a.anim = aAnim;
}

const END_ITEMS = ['REMATCH', 'CHARACTER SELECT'];
function tickMatchEnd() {
  G.endT++;
  if (G.endT < 40) return;
  if (NAV.up() || NAV.down()) { G.matchIdx = 1 - G.matchIdx; Snd.fx.select(); }
  if (NAV.ok()) {
    Snd.fx.confirm();
    if (G.matchIdx === 0) startMatch();
    else { G.state = 'select'; G.sel[0].locked = false; G.sel[1].locked = false; Snd.setMode('menu'); }
  }
}

// ------------------------------------------------------------------ rendering
function gtext(c, txt, x, y, size, o = {}) {
  const { color = '#ececec', align = 'center', glitch = 0, red = true, alpha = 1, scratch = false } = o;
  c.save();
  c.globalAlpha = clamp(alpha, 0, 1);
  c.font = `${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle';
  if (red) { c.fillStyle = 'rgba(190,14,24,0.9)'; c.fillText(txt, x + size * 0.04 + (glitch ? rand(-glitch, glitch) : 0), y + size * 0.02); }
  c.fillStyle = color;
  if (glitch > 0 && Math.random() < 0.45) {
    const top = y - size * 0.6, h = size * 1.2, n = 5;
    for (let i = 0; i < n; i++) {
      c.save(); c.beginPath(); c.rect(x - 3000, top + i * h / n, 6000, h / n + 1); c.clip();
      c.fillText(txt, x + (Math.random() < 0.4 ? rand(-glitch, glitch) : 0), y); c.restore();
    }
  } else c.fillText(txt, x, y);
  if (scratch) {
    const w = c.measureText(txt).width;
    const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    let seed = 0; for (const ch of txt) seed = seed * 31 + ch.charCodeAt(0);
    const r = mulberry32(seed);
    c.strokeStyle = 'rgba(0,0,0,0.85)';
    for (let i = 0; i < Math.max(3, w / 18); i++) {
      c.lineWidth = 0.8 + r() * size * 0.03;
      const sx = x0 + r() * w, sy = y - size * 0.45 + r() * size * 0.9;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + (r() - 0.5) * size * 0.9, sy + (r() - 0.5) * size * 0.25); c.stroke();
    }
  }
  c.restore();
}

function strobe() { const ph = G.frame % 72; return ph < 6 ? 1 : ph < 12 ? 0.25 : ph < 16 ? 0.7 : 0.06; }

function drawLights(g) {
  g.save();
  g.globalCompositeOperation = 'screen';
  for (const b of BULBS) {
    const k = G.lightsOut ? 0 : b.f;
    if (k < 0.02) continue;
    let gr = g.createLinearGradient(0, b.y, 0, GROUND + 40);
    gr.addColorStop(0, `rgba(235,235,230,${0.16 * k})`); gr.addColorStop(1, `rgba(235,235,230,${0.04 * k})`);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(b.x - 10, b.y); g.lineTo(b.x - 250, GROUND + 40); g.lineTo(b.x + 250, GROUND + 40); g.lineTo(b.x + 10, b.y); g.fill();
    gr = g.createRadialGradient(b.x, b.y, 2, b.x, b.y, 130);
    gr.addColorStop(0, `rgba(255,255,250,${0.35 * k})`); gr.addColorStop(1, 'rgba(255,255,250,0)');
    g.fillStyle = gr; g.fillRect(b.x - 130, b.y - 130, 260, 260);
    g.fillStyle = `rgba(255,255,255,${0.07 * k})`;
    g.beginPath(); g.ellipse(b.x, GROUND + 10, 250, 26, 0, 0, Math.PI * 2); g.fill();
  }
  const s = strobe();
  const gr = g.createRadialGradient(RED_LIGHT.x, RED_LIGHT.y, 4, RED_LIGHT.x, RED_LIGHT.y, 420);
  gr.addColorStop(0, `rgba(210,10,16,${0.45 * s})`); gr.addColorStop(1, 'rgba(210,10,16,0)');
  g.fillStyle = gr; g.fillRect(RED_LIGHT.x - 420, RED_LIGHT.y - 420, 840, 840);
  g.fillStyle = `rgba(200,10,16,${0.12 * s})`;
  g.beginPath(); g.ellipse(1080, GROUND + 14, 260, 24, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  for (const b of BULBS) {
    const k = G.lightsOut ? 0 : b.f;
    g.save();
    if (k > 0.05) { g.shadowColor = '#fff'; g.shadowBlur = 25 * k; }
    g.fillStyle = k > 0.05 ? `rgba(255,255,245,${0.35 + 0.65 * k})` : '#1a1a1a';
    g.beginPath(); g.arc(b.x, b.y, 6, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  g.fillStyle = `rgba(230,20,25,${0.25 + 0.75 * s})`;
  g.fillRect(RED_LIGHT.x - 10, RED_LIGHT.y - 6, 20, 12);
}

function drawFog(g) {
  const o1 = (G.frame * 0.35) % 1600, o2 = (G.frame * 0.7) % 1600;
  g.save(); g.globalAlpha = 0.9;
  g.drawImage(FOG, -o1, GROUND - 170); g.drawImage(FOG, 1600 - o1, GROUND - 170);
  g.globalAlpha = 0.6;
  g.drawImage(FOG, -o2, GROUND - 120, 1600, 200); g.drawImage(FOG, 1600 - o2, GROUND - 120, 1600, 200);
  g.restore();
}

function drawCrate(g) {
  const c = G.crate; if (!c) return;
  const prog = c.warn > 0 ? 1 - c.warn / 60 : 1;
  if (!c.landed) {
    g.fillStyle = `rgba(0,0,0,${0.3 + 0.4 * prog})`;
    g.beginPath(); g.ellipse(c.x, c.ty + 2, 10 + 22 * prog, 5, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = `rgba(200,20,25,${0.4 + 0.4 * Math.sin(G.frame * 0.5)})`; g.lineWidth = 2;
    g.beginPath(); g.ellipse(c.x, c.ty + 2, 10 + 22 * prog, 5, 0, 0, Math.PI * 2); g.stroke();
  }
  if (c.warn > 0) return;
  const x = c.x - 22, y = c.y - 40;
  g.fillStyle = '#191919'; g.fillRect(x, y, 44, 40);
  g.strokeStyle = '#bdbdbd'; g.lineWidth = 2; g.strokeRect(x, y, 44, 40);
  g.strokeStyle = '#666'; g.beginPath(); g.moveTo(x, y + 13); g.lineTo(x + 44, y + 13); g.moveTo(x, y + 27); g.lineTo(x + 44, y + 27); g.stroke();
  g.fillStyle = '#b3121b'; g.fillRect(x + 4, y + 16, 36, 8);
  g.font = `9px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8e8e8'; g.fillText('AMMO', c.x, y + 20.5);
  g.fillStyle = '#999';
  for (const [rx, ry] of [[3, 3], [41, 3], [3, 37], [41, 37]]) g.fillRect(x + rx - 1, y + ry - 1, 2, 2);
  if (c.landed && G.frame % 40 < 20) { g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 1; g.strokeRect(x - 4, y - 4, 52, 48); }
}

function drawFighterEntity(g, f) {
  const sy = surfaceBelow(f.x, f.y);
  if (sy !== null && !(f.ko && f.noWall)) {
    const dist = sy - f.y;
    g.fillStyle = `rgba(0,0,0,${0.6 * Math.max(0.15, 1 - dist / 300)})`;
    g.beginPath(); g.ellipse(f.x, sy + 2, Math.max(8, f.w * 0.9 * (1 - Math.min(dist, 250) / 400)), 6, 0, 0, Math.PI * 2); g.fill();
  }
  const pose = computePose(f);
  const o = { t: f.t, flash: f.flash > 0, gun: f.gun, beat: Snd.beat() };
  if (f.def.id === 'STATIC' && !f.ko && Math.random() < 0.18) {
    drawFighter(g, f.def, f.x + rand(-9, 9), f.y, f.facing, pose, Object.assign({}, o, { outline: 'rgba(200,18,26,0.45)', fill: 'rgba(0,0,0,0)', noSketch: true }));
  }
  drawFighter(g, f.def, f.x, f.y, f.facing, pose, o);
  if (f.def.id === 'STATIC' && !f.ko) {
    for (let i = 0; i < 3; i++) if (Math.random() < 0.4) {
      g.fillStyle = Math.random() < 0.5 ? '#dedede' : '#c0141c';
      g.fillRect(f.x + rand(-26, 26), f.y - rand(0, f.h), rand(2, 11), rand(1.5, 4));
    }
  }
  if (f.flipT > 0 && f.t % 6 < 3) gtext(g, '?!', f.x, f.y - f.h - 22, 22, { color: '#c0141c', red: false });
}

function drawParticle(g, p) {
  const a = Math.max(0, p.life / p.max);
  switch (p.type) {
    case 'blood': g.fillStyle = p.color; g.globalAlpha = Math.min(1, a * 1.5); g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); break;
    case 'spark': g.strokeStyle = p.color; g.globalAlpha = a; g.lineWidth = p.size; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 1.8, p.y - p.vy * 1.8); g.stroke(); break;
    case 'dust': g.fillStyle = p.color; g.globalAlpha = a * 0.35; g.beginPath(); g.arc(p.x, p.y, p.size, 0, Math.PI * 2); g.fill(); break;
    case 'pixel': g.fillStyle = p.color; g.globalAlpha = a; g.fillRect(p.x, p.y, p.size, p.size * 0.35); break;
    case 'flash': {
      g.globalAlpha = a; const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
      gr.addColorStop(0, 'rgba(255,250,240,1)'); gr.addColorStop(0.4, 'rgba(255,120,110,0.6)'); gr.addColorStop(1, 'rgba(255,40,40,0)');
      g.fillStyle = gr; g.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2); break;
    }
    case 'gun': g.globalAlpha = Math.min(1, a * 2); g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = '#151515'; g.strokeStyle = '#ccc'; g.lineWidth = 1.5; g.fillRect(-12, -3, 24, 6); g.strokeRect(-12, -3, 24, 6); g.restore(); break;
    default: g.fillStyle = p.color; g.globalAlpha = a; g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  g.globalAlpha = 1;
}

function drawBat(g, b, t) {
  const flap = Math.sin(t * 0.7 + b.ph) * 7 * b.s;
  g.save(); g.translate(b.x, b.y); g.scale(b.s * Math.sign(b.vx || 1), b.s);
  g.fillStyle = '#040404'; g.strokeStyle = '#7a0a0e'; g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(-6, -4 - flap); g.lineTo(-14, -2 - flap * 1.4); g.lineTo(-10, 3); g.lineTo(-5, 1);
  g.lineTo(0, 4); g.lineTo(5, 1); g.lineTo(10, 3); g.lineTo(14, -2 - flap * 1.4); g.lineTo(6, -4 - flap); g.closePath();
  g.fill(); g.stroke();
  g.fillStyle = '#ff2020'; g.fillRect(2, -1, 1.5, 1.5);
  g.restore();
}

function renderScene(g, opts = {}) {
  g.drawImage(BG, 0, 0);
  drawLights(g);
  const F = G.fin;
  if (F && F.type === 'NOCTURNE') {
    const k = Math.min(1, F.t / 30);
    g.fillStyle = `rgba(0,0,0,${0.8 * k})`; g.fillRect(0, 0, W, H);
    const r = 160 * Math.min(1, F.t / 45);
    g.save(); g.shadowColor = '#ff0000'; g.shadowBlur = 80;
    const gr = g.createRadialGradient(F.a.x - 30, 220, r * 0.1, F.a.x, 230, r);
    gr.addColorStop(0, '#d01820'); gr.addColorStop(0.8, '#8a0a10'); gr.addColorStop(1, '#4a0006');
    g.fillStyle = gr; g.beginPath(); g.arc(F.a.x, 230, r, 0, Math.PI * 2); g.fill();
    g.restore();
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(F.a.x + r * 0.3, 210, r * 0.25, 0, Math.PI * 2); g.fill();
  }
  if (opts.noFighters !== true) {
    drawCrate(g);
    for (const gh of G.ghosts) drawFighter(g, gh.def, gh.x, gh.y, gh.facing, gh.pose, { outline: `rgba(200,20,28,${0.5 * gh.life / gh.max})`, fill: `rgba(8,8,8,${0.5 * gh.life / gh.max})`, noSketch: true });
    const order = G.fighters.slice().sort((a, b) => (b.ko ? 1 : 0) - (a.ko ? 1 : 0));
    for (const f of order) drawFighterEntity(g, f);
    for (const w of G.waves) {
      const r = 20 + w.t * 1.6, a = 1 - w.t / 30;
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = i === 1 ? `rgba(240,240,240,${a * 0.7})` : `rgba(200,16,24,${a})`; g.lineWidth = 4 - i;
        g.beginPath(); g.arc(w.x - w.dir * i * 10, w.y, r - i * 8, -Math.PI / 2.4, Math.PI / 2.4, w.dir < 0); g.stroke();
      }
    }
    g.lineCap = 'round';
    for (const b of G.bullets) {
      g.strokeStyle = 'rgba(200,20,28,0.5)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(b.x - b.vx * 1.2, b.y - b.vy * 1.2); g.lineTo(b.x, b.y); g.stroke();
      g.strokeStyle = '#f4ecdf'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(b.x - b.vx * 0.9, b.y - b.vy * 0.9); g.lineTo(b.x, b.y); g.stroke();
    }
    for (const r of G.rings) {
      if (r.t < 0) continue;
      const k = r.t / r.max, rad = (r.big ? 40 : 20) + k * (r.big ? 700 : 520);
      g.strokeStyle = r.red ? `rgba(200,16,24,${1 - k})` : `rgba(235,235,235,${1 - k})`; g.lineWidth = 6 * (1 - k) + 1;
      g.beginPath(); g.ellipse(r.x, r.y, rad, r.big ? rad : rad * 0.22, 0, 0, Math.PI * 2); g.stroke();
    }
    for (const p of G.particles) if (!(opts.skipRed && p.red)) drawParticle(g, p);
    if (F && F.type === 'NOCTURNE') for (const b of G.bats) if (F.t >= b.delay) drawBat(g, b, F.t);
  }
  drawFog(g);
}

function drawRedOnly(g) { for (const p of G.particles) if (p.red) drawParticle(g, p); }

function post(g) {
  // film grain
  g.drawImage(NOISE[(G.frame >> 1) % NOISE.length], 0, 0, W, H);
  g.drawImage(VIGNETTE, 0, 0);
  if (Math.random() < 0.04) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 0, W, H); }
  // VHS tearing
  const tears = G.glitchT > 0 ? 6 : Math.random() < 0.015 ? 1 : 0;
  for (let i = 0; i < tears; i++) {
    const y = rand(0, H - 40), h = rand(4, G.glitchT > 0 ? 50 : 14), dx = rand(-30, 30) * (G.glitchT > 0 ? 2 : 1);
    g.drawImage(canvas, 0, y, W, h, dx, y, W, h);
  }
  if (G.flash > 0) { g.fillStyle = G.flashColor; g.fillRect(0, 0, W, H); }
}

function aberration(g, amount) {
  tctx.globalCompositeOperation = 'copy'; tctx.drawImage(canvas, 0, 0);
  tctx.globalCompositeOperation = 'multiply'; tctx.fillStyle = '#ff0000'; tctx.fillRect(0, 0, W, H);
  tctx.globalCompositeOperation = 'source-over';
  g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.55;
  g.drawImage(tmp, amount, 0);
  g.restore();
  tctx.globalCompositeOperation = 'copy'; tctx.drawImage(canvas, 0, 0);
  tctx.globalCompositeOperation = 'multiply'; tctx.fillStyle = '#00ffff'; tctx.fillRect(0, 0, W, H);
  tctx.globalCompositeOperation = 'source-over';
  g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.35;
  g.drawImage(tmp, -amount, 0);
  g.restore();
}

function jaggedBar(g, x0, y, w, h, color, seedOff) {
  if (w <= 0) return;
  const n = Math.max(2, Math.ceil(w / 12));
  g.fillStyle = color;
  g.beginPath(); g.moveTo(x0, y + JAG[seedOff % 64] * 0.5);
  for (let i = 1; i <= n; i++) g.lineTo(x0 + w * i / n, y + JAG[(seedOff + i) % 64] * 0.5);
  for (let i = n; i >= 0; i--) g.lineTo(x0 + w * i / n, y + h + JAG[(seedOff + i + 20) % 64] * 0.5);
  g.closePath(); g.fill();
}

function drawHUD(g) {
  const bw = 470, bh = 20, by = 40;
  G.fighters.forEach((f, i) => {
    const left = i === 0;
    const x0 = left ? 92 : W - 92 - bw;
    const px = left ? 16 : W - 16 - 66;
    g.drawImage(PORTRAITS[f.def.id], px, 16, 66, 66);
    g.strokeStyle = left ? '#c0141c' : '#e0e0e0'; g.lineWidth = 2; g.strokeRect(px, 16, 66, 66);
    jaggedBar(g, x0 - 3, by - 3, bw + 6, bh + 6, '#000', i * 30);
    jaggedBar(g, x0, by, bw, bh, '#1a1a1a', i * 30 + 3);
    const r = Math.max(0, f.hp) / f.def.hp, cr = Math.max(0, f.chip) / f.def.hp;
    if (left) { jaggedBar(g, x0, by, bw * cr, bh, '#f0f0f0', 7); jaggedBar(g, x0, by, bw * r, bh, '#b8121b', 9); }
    else { jaggedBar(g, x0 + bw * (1 - cr), by, bw * cr, bh, '#f0f0f0', 11); jaggedBar(g, x0 + bw * (1 - r), by, bw * r, bh, '#b8121b', 13); }
    if (r < 0.25 && G.frame % 20 < 10) jaggedBar(g, left ? x0 : x0 + bw * (1 - r), by, bw * r, bh, 'rgba(255,255,255,0.35)', 17);
    gtext(g, f.def.name, left ? x0 : x0 + bw, by + 38, 24, { align: left ? 'left' : 'right', scratch: true });
    if (G.vsCPU && !left) gtext(g, 'CPU', x0 + bw, by + 62, 14, { align: 'right', color: '#777', red: false });
    for (let k = 0; k < 2; k++) {
      const mx = left ? x0 + bw - 18 - k * 26 : x0 + 18 + k * 26, my = by + 38;
      g.strokeStyle = '#555'; g.lineWidth = 2; g.strokeRect(mx - 9, my - 9, 18, 18);
      if (G.wins[i] > k) {
        g.strokeStyle = '#d0141e'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(mx - 8, my - 8); g.lineTo(mx + 8, my + 8); g.moveTo(mx + 8, my - 8); g.lineTo(mx - 8, my + 8); g.stroke();
      }
    }
    if (f.comboShow > 0 && f.combo >= 2) gtext(g, `${f.combo} HIT`, left ? 170 : W - 170, 160, 40 + Math.min(20, f.combo * 2), { glitch: 3, alpha: Math.min(1, f.comboShow / 15), scratch: true });
    if (f.gun && !f.ko) gtext(g, `${GUNS[f.gun].label} ${f.ammo}`, f.x, f.y - f.h - 26, 16, { color: '#ddd', red: false });
  });
  const secs = Math.max(0, Math.ceil(G.timer / 60));
  gtext(g, String(secs), W / 2, 52, 56, { color: secs <= 10 ? '#d0141e' : '#eee', red: secs > 10, glitch: secs <= 10 ? 4 : 0, scratch: true });
  for (const p of G.popups) gtext(g, p.text, p.x, p.y, p.size, { color: p.color, alpha: Math.min(1, (55 - p.t) / 15), red: p.color !== '#c0141c' });
  gtext(g, `ROUND ${G.round}`, W / 2, 92, 16, { color: '#777', red: false });
}

function drawOverlayText() {
  const g = ctx;
  if (G.state === 'intro') {
    if (G.introT < 72) {
      const k = Math.min(1, G.introT / 10);
      gtext(g, `ROUND ${G.round}`, W / 2, H / 2 - 40, 120 * (1.3 - 0.3 * k), { glitch: G.introT < 14 ? 30 : 3, alpha: k, scratch: true });
      if (G.round === 3 || (G.wins[0] === 1 && G.wins[1] === 1)) gtext(g, 'FINAL ROUND', W / 2, H / 2 + 50, 34, { color: '#c0141c', red: false, alpha: k });
    } else if (G.introT < 110) {
      gtext(g, 'FIGHT', W / 2, H / 2 - 20, 170, { glitch: 12, scratch: true });
    }
  }
  if (G.state === 'roundEnd') {
    const R = G.result;
    if (G.endT < 120) gtext(g, R.kind, W / 2, H / 2 - 50, 150, { glitch: G.endT < 50 ? 14 : 4, scratch: true, color: '#f2f2f2' });
    if (G.endT >= 80) {
      const msg = R.wi < 0 ? 'DRAW' : `${G.fighters[R.wi].def.name} TAKES ROUND ${G.round}`;
      gtext(g, msg, W / 2, H / 2 + 70, 44, { glitch: 2, scratch: true });
    }
  }
  if (G.state === 'finisher') {
    const F = G.fin;
    if (F.t > 15 && !(F.type === 'STATIC' && F.t > 112)) gtext(g, F.a.def.finisher, W / 2, 150, 64, { glitch: 6, scratch: true, color: '#f2f2f2', alpha: Math.min(1, (F.t - 15) / 10) });
  }
  if (G.state === 'pause') {
    g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(0, 0, W, H);
    gtext(g, 'PAUSED', W / 2, 220, 90, { glitch: 3, scratch: true });
    PAUSE_ITEMS.forEach((t, i) => gtext(g, (i === G.pauseIdx ? '> ' : '') + t + (i === G.pauseIdx ? ' <' : ''), W / 2, 350 + i * 60, i === G.pauseIdx ? 40 : 32, { color: i === G.pauseIdx ? '#fff' : '#666', red: i === G.pauseIdx, glitch: i === G.pauseIdx ? 2 : 0 }));
  }
}

function drawFinisherPost() {
  const F = G.fin; if (!F) return;
  if (F.type === 'STATIC' && F.t > 40 && F.t < 112) {
    for (let i = 0; i < 10; i++) {
      const y = rand(0, H), h = rand(4, 40), dx = rand(-80, 80);
      ctx.drawImage(canvas, 0, y, W, h, dx, y, W, h);
    }
    if (F.t > 80) { ctx.fillStyle = `rgba(255,255,255,${rand(0, 0.12)})`; ctx.fillRect(0, 0, W, H); }
  }
  if (F.type === 'STATIC' && F.t >= 112) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.5; ctx.drawImage(NOISE[(G.frame) % NOISE.length], 0, 0, W, H); ctx.drawImage(NOISE[(G.frame + 3) % NOISE.length], 0, 0, W, H); ctx.globalAlpha = 1;
    gtext(ctx, 'NO SIGNAL', W / 2, H / 2, 110, { color: '#f4f4f4', red: false, glitch: F.t < 130 ? 20 : 2 });
    gtext(ctx, `${F.a.def.name} WINS`, W / 2, H / 2 + 90, 30, { color: '#c0141c', red: false, alpha: Math.min(1, (F.t - 140) / 20) });
  }
  if (F.type === '808' && F.t < 34) { ctx.fillStyle = `rgba(0,0,0,${0.35 + F.t / 80})`; ctx.fillRect(0, 0, W, H); }
}

function renderWorld() {
  const sx = G.shake ? rand(-G.shake, G.shake) : 0, sy = G.shake ? rand(-G.shake, G.shake) : 0;
  const grayNow = G.gray || (G.fin && G.fin.type === '808' && G.fin.t < 34);
  renderScene(sctx, { skipRed: grayNow });
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (grayNow) ctx.filter = 'grayscale(1) contrast(1.35)';
  ctx.drawImage(scene, sx, sy);
  ctx.restore();
  if (grayNow) { ctx.save(); ctx.translate(sx, sy); drawRedOnly(ctx); ctx.restore(); }
  if (G.aberr > 0) aberration(ctx, 3 + G.aberr * 0.6);
}

function renderMenuBG(dim = 0.55) {
  sctx.drawImage(BG, 0, 0); drawLights(sctx); drawFog(sctx);
  ctx.drawImage(scene, 0, 0);
  ctx.fillStyle = `rgba(0,0,0,${dim})`; ctx.fillRect(0, 0, W, H);
}

function renderMenu() {
  renderMenuBG(0.45);
  const p = { t: G.frame, beat: Snd.beat() };
  const pose = { lean: 4, bob: Math.sin(G.frame * 0.05) * 2, fa: [45, 150], ba: [30, 140], fl: [12, 4], bl: [-12, -6], head: 0, drop: 0, rot: 0 };
  drawFighter(ctx, ROSTER[1], 230, GROUND + 60, 1, pose, Object.assign({ scale: 1.55 }, p));
  drawFighter(ctx, ROSTER[0], 1050, GROUND + 60, -1, pose, Object.assign({ scale: 1.55 }, p));
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
  gtext(ctx, 'RAPPER', W / 2, 160, 120, { glitch: 4, scratch: true });
  gtext(ctx, 'WARFARE', W / 2, 270, 140, { glitch: 4, scratch: true, color: '#f2f2f2' });
  gtext(ctx, 'UNDERGROUND RAGE FIGHTER', W / 2, 345, 22, { color: '#999', red: false });
  MENU_ITEMS.forEach((t, i) => {
    const sel = i === G.menuIdx;
    gtext(ctx, sel ? `> ${t} <` : t, W / 2, 430 + i * 62, sel ? 46 : 34, { color: sel ? '#fff' : '#5c5c5c', red: sel, glitch: sel ? 3 : 0 });
  });
  gtext(ctx, 'W/S or ARROWS to move   ENTER / F / (A) to pick   M = mute', W / 2, H - 34, 18, { color: '#6a6a6a', red: false });
  if (!Snd.muted && G.frame < 400) gtext(ctx, 'press any key for sound', W / 2, H - 64, 15, { color: '#555', red: false });
}

function renderControls() {
  renderMenuBG(0.8);
  gtext(ctx, 'CONTROLS', W / 2, 90, 80, { glitch: 3, scratch: true });
  const rows = [
    ['', 'PLAYER 1', 'PLAYER 2', 'GAMEPAD'],
    ['MOVE', 'A / D', 'ARROW L / R', 'STICK / D-PAD'],
    ['JUMP (x2)', 'W', 'ARROW UP', 'A'],
    ['FAST FALL / DROP', 'S', 'ARROW DOWN', 'DOWN'],
    ['LIGHT (x3 = COMBO) / SHOOT', 'F', 'K  or  NUM1', 'X'],
    ['HEAVY', 'G', 'L  or  NUM2', 'Y'],
    ['BLOCK (HOLD)', 'H', ';  or  NUM3', 'LB / RB'],
    ['DASH', 'L-SHIFT / E', 'R-SHIFT / NUM0 / O', 'B'],
    ['PAUSE', 'ESC', 'ESC', 'START'],
  ];
  const cols = [300, 560, 800, 1040];
  rows.forEach((r, i) => r.forEach((c, j) => gtext(ctx, c, cols[j], 190 + i * 46, i === 0 ? 24 : 22, { color: i === 0 ? '#c0141c' : j === 0 ? '#999' : '#eee', red: false })));
  gtext(ctx, 'VS CPU: player 1 can use either set of keys.  Crates drop every 15s: walk into one for a gun.', W / 2, 640, 18, { color: '#777', red: false });
  gtext(ctx, 'ENTER / ESC to go back', W / 2, 680, 18, { color: '#555', red: false });
}

function renderSelect() {
  ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, W, H);
  gtext(ctx, 'CHOOSE YOUR FIGHTER', W / 2, 70, 64, { glitch: 3, scratch: true });
  const cw = 250, chh = 420, gap = 30, x0 = (W - (cw * 4 + gap * 3)) / 2, y0 = 150;
  ROSTER.forEach((d, i) => {
    const x = x0 + i * (cw + gap);
    ctx.fillStyle = '#0b0b0b'; ctx.fillRect(x, y0, cw, chh);
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 2; ctx.strokeRect(x, y0, cw, chh);
    ctx.drawImage(PORTRAITS[d.id], x + 10, y0 + 10, cw - 20, cw - 20);
    gtext(ctx, d.name, x + cw / 2, y0 + 270, 40, { scratch: true });
    const stats = [['SPD', d.stats.spd], ['POW', d.stats.pow], ['HP', d.stats.hp]];
    stats.forEach(([lab, v], k) => {
      const yy = y0 + 305 + k * 22;
      gtext(ctx, lab, x + 20, yy, 15, { align: 'left', color: '#888', red: false });
      for (let s = 0; s < 10; s++) { ctx.fillStyle = s < v ? '#b8121b' : '#222'; ctx.fillRect(x + 64 + s * 17, yy - 6, 14, 12); }
    });
    gtext(ctx, d.finisher, x + cw / 2, y0 + 382, 18, { color: '#c0141c', red: false });
    gtext(ctx, `HP ${d.hp}`, x + cw - 14, y0 + 24, 14, { color: '#bbb', red: false, align: 'right' });
  });
  const [s1, s2] = G.sel;
  const cursor = (s, label, col, off) => {
    const x = x0 + s.idx * (cw + gap);
    ctx.strokeStyle = col; ctx.lineWidth = 4;
    if (label !== 'P1') ctx.setLineDash([10, 6]);
    ctx.strokeRect(x - 6 - off, y0 - 6 - off, cw + 12 + off * 2, chh + 12 + off * 2);
    ctx.setLineDash([]);
    gtext(ctx, label, label === 'P1' ? x + 16 : x + cw - 16, y0 - 22 - off, 24, { color: col, red: false, align: label === 'P1' ? 'left' : 'right' });
    if (s.locked) {
      ctx.save(); ctx.translate(x + cw / 2, y0 + 140); ctx.rotate(-0.18);
      gtext(ctx, 'READY', 0, 0, 64, { color: col === '#fff' ? '#f2f2f2' : '#d0141e', red: col === '#fff', scratch: true });
      ctx.restore();
    }
  };
  cursor(s2, G.vsCPU ? 'CPU' : 'P2', '#fff', s1.idx === s2.idx ? 8 : 0);
  cursor(s1, 'P1', '#d0141e', 0);
  const d1 = ROSTER[s1.idx];
  gtext(ctx, d1.blurb, W / 2, 618, 20, { color: '#aaa', red: false });
  const hint = G.vsCPU ? 'A/D or ARROWS to choose   F / ENTER to lock in   ESC back'
    : 'P1: A/D + F      P2: ARROWS + K      ESC back';
  gtext(ctx, hint, W / 2, 672, 18, { color: '#666', red: false });
  ctx.drawImage(NOISE[(G.frame >> 1) % NOISE.length], 0, 0, W, H);
  ctx.drawImage(VIGNETTE, 0, 0);
  if (s1.locked && s2.locked && s2.goT != null && G.selT - s2.goT > 25) {
    ctx.globalAlpha = 0.8; ctx.drawImage(NOISE[G.frame % NOISE.length], 0, 0, W, H); ctx.drawImage(NOISE[(G.frame + 2) % NOISE.length], 0, 0, W, H); ctx.globalAlpha = 1;
  }
}

function renderMatchEnd() {
  ctx.drawImage(snap, 0, 0);
  ctx.fillStyle = `rgba(0,0,0,${Math.min(0.6, G.endT / 60)})`; ctx.fillRect(0, 0, W, H);
  const w = G.winner;
  const k = Math.min(1, G.endT / 20);
  if (w) {
    gtext(ctx, w.def.name, W / 2, 250, 140, { glitch: G.endT < 20 ? 20 : 3, scratch: true, alpha: k });
    gtext(ctx, 'WINS', W / 2, 360, 80, { color: '#d0141e', red: false, alpha: k, scratch: true });
    const p = G.wins;
    gtext(ctx, `${p[0]} - ${p[1]}`, W / 2, 430, 30, { color: '#999', red: false, alpha: k });
  }
  if (G.endT >= 40) END_ITEMS.forEach((t, i) => {
    const sel = i === G.matchIdx;
    gtext(ctx, sel ? `> ${t} <` : t, W / 2, 520 + i * 58, sel ? 42 : 32, { color: sel ? '#fff' : '#5c5c5c', red: sel, glitch: sel ? 2 : 0 });
  });
  ctx.drawImage(NOISE[(G.frame >> 1) % NOISE.length], 0, 0, W, H);
  ctx.drawImage(VIGNETTE, 0, 0);
}

function render() {
  switch (G.state) {
    case 'menu': renderMenu(); post(ctx); return;
    case 'controls': renderControls(); post(ctx); return;
    case 'select': renderSelect(); return;
    case 'matchEnd':
      if (G.needSnap) {
        G.needSnap = false;
        renderWorld();
        snapCtx.save(); snapCtx.filter = 'grayscale(1) contrast(1.4) brightness(0.8)'; snapCtx.drawImage(canvas, 0, 0); snapCtx.restore();
      }
      renderMatchEnd(); return;
  }
  renderWorld();
  drawFinisherPost();
  if (!(G.fin && G.fin.type === 'STATIC' && G.fin.t >= 112)) drawHUD(ctx);
  drawOverlayText();
  post(ctx);
}

// ------------------------------------------------------------------ boot
function resize() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = Math.floor(W * s) + 'px';
  canvas.style.height = Math.floor(H * s) + 'px';
}
addEventListener('resize', resize);
resize();

let last = performance.now(), acc = 0;
const STEP = 1000 / 60;
function loop(now) {
  acc += Math.min(100, now - last); last = now;
  try {
    while (acc >= STEP) { tick(); acc -= STEP; }
    render();
  } catch (e) { console.error(e); acc = 0; }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
canvas.focus();

// Debug/testing hook
window.__RW = { G, tick, render, startMatch, ROSTER, KO, startFinisher, applyHit };

// Grungy display font (falls back to Impact if offline). Rebuild the graffiti wall once it loads.
if (document.fonts && document.fonts.load) document.fonts.load('40px Anton').then(() => { BG = buildBG(); }).catch(() => {});
