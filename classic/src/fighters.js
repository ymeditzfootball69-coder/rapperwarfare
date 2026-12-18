'use strict';
// Fighter roster, poses and procedural drawing.
// Everything is drawn in code: black bodies, pale rim outline, blood-red accents.

const D2R = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const ROSTER = [
  {
    id: 'NOCTURNE', name: 'NOCTURNE', seed: 11,
    speed: 6.4, power: 0.85, hp: 85, airJumps: 2, kbTaken: 1,
    stats: { spd: 9, pow: 4, hp: 4 },
    body: { leg: 58, torso: 44, head: 12, limb: 7, sh: 10 },
    finisher: 'BLOOD MOON',
    blurb: 'Goth vampire punk. Triple jump. Hold UP + dash to fly.',
  },
  {
    id: 'RIOT', name: 'RIOT', seed: 22,
    speed: 4.3, power: 1.25, hp: 120, airJumps: 1, kbTaken: 0.85,
    stats: { spd: 3, pow: 9, hp: 9 },
    body: { leg: 46, torso: 46, head: 13, limb: 12, sh: 15 },
    finisher: 'MOSH PIT',
    blurb: 'Punk rager. Heavy = armored shoulder charge.',
  },
  {
    id: 'STATIC', name: 'STATIC', seed: 33,
    speed: 5.7, power: 1.0, hp: 90, airJumps: 1, kbTaken: 1,
    stats: { spd: 7, pow: 6, hp: 5 },
    body: { leg: 52, torso: 44, head: 13, limb: 10, sh: 12 },
    finisher: 'SIGNAL LOST',
    blurb: 'Glitch phantom. Teleport dash. Every 3rd hit scrambles controls.',
  },
  {
    id: '808', name: '808', seed: 44,
    speed: 5.0, power: 1.0, hp: 100, airJumps: 1, kbTaken: 1,
    stats: { spd: 5, pow: 6, hp: 7 },
    body: { leg: 48, torso: 46, head: 13, limb: 11, sh: 15 },
    finisher: 'BASS DROP',
    blurb: 'Boombox brawler. Heavy = bass wave that eats bullets.',
  },
];

// Angles are degrees measured from straight DOWN, positive = toward facing direction.
// Make everyone ~30% bigger on screen (all proportions scale together).
const BODY_SCALE = 1.3;
for (const d of ROSTER) for (const k in d.body) d.body[k] = Math.round(d.body[k] * BODY_SCALE * 10) / 10;

function basePose() {
  return { lean: 0, bob: 0, fa: [45, 150], ba: [30, 140], fl: [12, 4], bl: [-12, -6], head: 0, drop: 0, rot: 0 };
}

function computePose(f) {
  const p = basePose();
  const t = f.t || 0;
  p.bob = Math.sin(t * 0.09) * 1.5;
  const a = f.atk;
  let anim = f.anim;
  if (!a && (anim === 'l1' || anim === 'l2' || anim === 'l3' || anim === 'heavy' || anim === 'charge' || anim === 'bass')) anim = f.onGround === false ? 'air' : 'idle';
  switch (anim) {
    case 'walk': {
      const s = Math.sin(f.walkPhase), c = Math.cos(f.walkPhase);
      p.fl = [s * 30, s * 30 - Math.max(0, c) * 28];
      p.bl = [-s * 30, -s * 30 - Math.max(0, -c) * 28];
      p.lean = 7; p.fa = [45 + s * 12, 150]; p.ba = [30 - s * 12, 140]; p.bob = -Math.abs(c) * 2;
      break;
    }
    case 'air':
      p.fl = [55, -5]; p.bl = [-5, -45]; p.fa = [70, 160]; p.ba = [-20, 60]; p.lean = 4;
      break;
    case 'dash': {
      const back = (f.dashDir || f.facing) !== f.facing;
      p.lean = back ? -22 : 30; p.fl = [50, 10]; p.bl = [-45, -30]; p.fa = [-55, -35]; p.ba = [-70, -50];
      break;
    }
    case 'block':
      p.fa = [75, 172]; p.ba = [88, 165]; p.lean = -5; p.drop = 5; p.fl = [18, 2]; p.bl = [-20, -5];
      break;
    case 'hit':
      p.lean = -20; p.fa = [-35, 15]; p.ba = [-55, 0]; p.head = -15; p.fl = [25, 10]; p.bl = [-5, -10];
      break;
    case 'ko':
      p.lean = -20; p.fa = [-80, -60]; p.ba = [-100, -80]; p.head = -20; p.fl = [20, 10]; p.bl = [0, 0];
      p.rot = Math.min(1, (f.koT || 0) / 18) * 82;
      break;
    case 'victory':
      p.fa = [165, 178]; p.ba = [30, 120]; p.lean = -4; p.head = -8;
      break;
    case 'slam':
      p.fa = [170, 175]; p.ba = [160, 170]; p.lean = -10; p.drop = -4; p.head = -10;
      break;
    case 'slamDown':
      p.fa = [60, 20]; p.ba = [50, 10]; p.lean = 25; p.drop = 16; p.fl = [35, 0]; p.bl = [-35, -10];
      break;
    case 'l1': case 'l2': {
      const m = a.m, k = a.t, front = anim === 'l1';
      let arm;
      if (k <= m.start) arm = [60, 165];
      else if (k <= m.start + m.active) arm = [90, 90];
      else { const r = Math.min(1, (k - m.start - m.active) / m.rec); arm = [lerp(90, front ? 45 : 30, r), lerp(90, front ? 150 : 140, r)]; }
      if (front) p.fa = arm; else { p.ba = arm; p.fa = [50, 165]; }
      p.lean = (k > m.start && k <= m.start + m.active + 3) ? 10 : 4;
      break;
    }
    case 'l3': {
      const m = a.m, k = a.t;
      if (k <= m.start) { p.drop = 10; p.fa = [30, 120]; p.lean = 12; }
      else if (k <= m.start + m.active + 4) { p.fa = [150, 172]; p.lean = -6; p.fl = [5, 0]; p.bl = [-10, -5]; }
      else { p.fa = [120, 165]; }
      break;
    }
    case 'heavy': {
      const m = a.m, k = a.t;
      if (k <= m.start) {
        const r = k / m.start;
        p.lean = -12 * r; p.fa = [lerp(45, -50, r), lerp(150, -20, r)]; p.drop = 6 * r; p.fl = [25, 10]; p.bl = [-25, -10];
      } else if (k <= m.start + m.active + 3) {
        p.lean = 20; p.fa = [95, 95]; p.ba = [-30, 20]; p.fl = [35, 15]; p.bl = [-35, -20];
      } else { p.lean = 12; p.fa = [80, 110]; }
      break;
    }
    case 'charge': {
      const m = a.m, k = a.t;
      if (k <= m.start) { p.lean = -8; p.drop = 8; p.fa = [20, 100]; p.ba = [10, 90]; }
      else { p.lean = 32; const s = Math.sin(k * 0.8); p.fl = [s * 35, s * 35 - 20]; p.bl = [-s * 35, -s * 35 - 20]; p.fa = [40, 130]; p.ba = [30, 120]; }
      break;
    }
    case 'bass': {
      const m = a.m, k = a.t;
      if (k <= m.start) { p.lean = -6; p.fa = [20, 80]; p.ba = [40, 120]; p.drop = 4; }
      else { p.lean = 10; p.fa = [90, 90]; p.ba = [85, 95]; }
      break;
    }
  }
  if (f.gun && (f.anim === 'idle' || f.anim === 'walk' || f.anim === 'air')) {
    p.fa = [88 + (f.shootT > 0 ? -f.shootT * 2 : 0), 92 + (f.shootT > 0 ? -f.shootT * 3 : 0)];
  }
  return p;
}

function drawFighter(c, def, x, y, facing, pose, o = {}) {
  const b = def.body, s = o.scale || 1, t = o.t || 0;
  const OUT = o.outline || (o.flash ? '#ff2b2b' : '#d4d2cc');
  const FILL = o.fill || (o.flash ? '#2a0303' : '#0b0b0b');
  const RED = '#b3121b';
  const thigh = b.leg * 0.52, shin = b.leg * 0.5;
  const ua = b.torso * 0.5 + 4, fa = b.torso * 0.48 + 2;
  const R = v => v * D2R;

  c.save();
  c.translate(x, y);
  c.scale(facing * s, s);
  if (pose.rot) c.rotate(-R(pose.rot));
  c.lineCap = 'round'; c.lineJoin = 'round';

  const legH = l => thigh * Math.cos(R(l[0])) + shin * Math.cos(R(l[1]));
  const hip = { x: 0, y: -Math.max(legH(pose.fl), legH(pose.bl)) + pose.drop + pose.bob };
  const L = R(pose.lean);
  const sh = { x: hip.x + Math.sin(L) * b.torso, y: hip.y - Math.cos(L) * b.torso };
  const HA = L + R(pose.head);
  const head = { x: sh.x + Math.sin(HA) * (b.head + 3), y: sh.y - Math.cos(HA) * (b.head + 3) };
  const fsh = { x: sh.x + b.sh * 0.25, y: sh.y + 4 }, bsh = { x: sh.x - b.sh * 0.25, y: sh.y + 4 };
  const limbPts = (o0, ang, l1, l2) => {
    const a1 = R(ang[0]), a2 = R(ang[1]);
    const j = { x: o0.x + Math.sin(a1) * l1, y: o0.y + Math.cos(a1) * l1 };
    const e = { x: j.x + Math.sin(a2) * l2, y: j.y + Math.cos(a2) * l2 };
    return [o0, j, e];
  };
  const fArm = limbPts(fsh, pose.fa, ua, fa), bArm = limbPts(bsh, pose.ba, ua, fa);
  const fLeg = limbPts({ x: hip.x + 3, y: hip.y }, pose.fl, thigh, shin);
  const bLeg = limbPts({ x: hip.x - 3, y: hip.y }, pose.bl, thigh, shin);
  const boot = def.id === 'RIOT' ? 11 : 8;
  fLeg.push({ x: fLeg[2].x + boot, y: fLeg[2].y });
  bLeg.push({ x: bLeg[2].x + boot, y: bLeg[2].y });

  const jit = mulberry32(((t / 5) | 0) * 7919 + def.seed);
  const line = (pts, w, col) => {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.stroke();
  };
  const limb = (pts, w) => { line(pts, w + 5, OUT); line(pts, w, FILL); };
  const sketch = pts => {
    if (o.noSketch) return;
    c.strokeStyle = o.flash ? 'rgba(255,70,70,0.55)' : 'rgba(255,255,255,0.3)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(pts[0].x + (jit() - 0.5) * 5, pts[0].y + (jit() - 0.5) * 5);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x + (jit() - 0.5) * 5, pts[i].y + (jit() - 0.5) * 5);
    c.stroke();
  };
  const circle = (cx, cy, r, fill, stroke, lw = 2.5) => {
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  };
  // point around head: phi 0 = up, -90 = back, +90 = forward
  const hp = (phi, r) => ({ x: head.x + Math.sin(R(phi)) * r, y: head.y - Math.cos(R(phi)) * r });

  // ---- back limbs ----
  limb(bArm, b.limb * 0.9);
  limb(bLeg, b.limb * 1.05);

  // ---- 808's boombox on his back ----
  if (def.id === '808') {
    c.save();
    c.translate((sh.x + hip.x) / 2 - b.sh * 1.05, (sh.y + hip.y) / 2 - 6);
    c.rotate(L);
    c.fillStyle = '#141414'; c.strokeStyle = OUT; c.lineWidth = 2.5;
    c.beginPath(); c.rect(-13, -24, 26, 46); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-8, -24); c.lineTo(-8, -31); c.lineTo(8, -31); c.lineTo(8, -24); c.stroke();
    const beat = o.beat == null ? 0.4 : o.beat;
    for (const sy of [-11, 10]) {
      c.shadowColor = '#ff1010'; c.shadowBlur = 6 + beat * 14;
      circle(0, sy, 8, `rgba(${120 + beat * 100},15,18,${0.5 + beat * 0.5})`, OUT, 1.5);
      c.shadowBlur = 0;
      circle(0, sy, 3, '#050505', null);
    }
    c.fillStyle = 'rgba(150,150,150,0.75)';
    c.save(); c.rotate(0.5); c.fillRect(-16, -3, 32, 6); c.restore();
    c.restore();
  }

  // ---- torso ----
  const px = Math.cos(L), py = Math.sin(L);
  const hw = b.sh * 0.62, sw = b.sh * (def.id === '808' ? 1.18 : 1);
  c.beginPath();
  c.moveTo(hip.x - px * hw, hip.y - py * hw);
  c.lineTo(hip.x + px * hw, hip.y + py * hw);
  c.lineTo(sh.x + px * sw, sh.y + py * sw);
  c.lineTo(sh.x - px * sw, sh.y - py * sw);
  c.closePath();
  c.fillStyle = FILL; c.fill(); c.strokeStyle = OUT; c.lineWidth = 3; c.stroke();
  if (!o.noSketch) {
    c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(hip.x + (jit() - 0.5) * 6, hip.y); c.lineTo(sh.x + (jit() - 0.5) * 6, sh.y); c.stroke();
  }
  const onTorso = (u, v) => ({ x: lerp(hip.x, sh.x, u) + px * v, y: lerp(hip.y, sh.y, u) + py * v });

  if (def.id === '808') { // puffer quilting
    c.strokeStyle = 'rgba(210,210,210,0.35)'; c.lineWidth = 1.5;
    for (const u of [0.28, 0.52, 0.76]) { const a = onTorso(u, -sw * 0.9), z = onTorso(u, sw * 0.9); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(z.x, z.y); c.stroke(); }
  }
  if (def.id === 'RIOT') { // studs
    c.fillStyle = '#e6e6e6';
    for (const [u, v] of [[0.35, 6], [0.55, -5], [0.72, 7], [0.85, -4]]) { const q = onTorso(u, v); c.fillRect(q.x - 1.5, q.y - 1.5, 3, 3); }
  }
  if (def.id === 'NOCTURNE') { // jacket zipper + collar
    c.strokeStyle = 'rgba(220,220,220,0.5)'; c.lineWidth = 1;
    const a = onTorso(0.05, 3), z = onTorso(0.95, 3); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(z.x, z.y); c.stroke();
    c.fillStyle = FILL; c.strokeStyle = OUT; c.lineWidth = 2;
    c.beginPath(); c.moveTo(sh.x - 7, sh.y + 2); c.lineTo(sh.x - 1, sh.y - 10); c.lineTo(sh.x + 6, sh.y + 3); c.closePath(); c.fill(); c.stroke();
  }
  if (def.id === 'STATIC') { // hoodie strings + pocket
    c.strokeStyle = 'rgba(220,220,220,0.6)'; c.lineWidth = 1.2;
    const n = onTorso(0.95, 4);
    c.beginPath(); c.moveTo(n.x, n.y); c.lineTo(n.x + 1, n.y + 14); c.moveTo(n.x + 4, n.y); c.lineTo(n.x + 5, n.y + 12); c.stroke();
  }

  // ---- front leg ----
  limb(fLeg, b.limb * 1.05);
  sketch(fLeg);
  if (def.id === 'NOCTURNE') { // ripped jeans
    const m = { x: lerp(fLeg[0].x, fLeg[1].x, 0.6), y: lerp(fLeg[0].y, fLeg[1].y, 0.6) };
    c.strokeStyle = '#cfcfcf'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(m.x - 3, m.y - 2); c.lineTo(m.x + 3, m.y); c.moveTo(m.x - 2, m.y + 4); c.lineTo(m.x + 3, m.y + 5); c.stroke();
  }

  // ---- head + character features ----
  const hr = b.head;
  if (def.id === 'STATIC') {
    // hood
    c.beginPath();
    c.arc(head.x - 2, head.y, hr * 1.22, 0, Math.PI * 2);
    c.fillStyle = FILL; c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke();
    const peak = hp(-60, hr * 1.7);
    c.beginPath(); c.moveTo(hp(-95, hr * 1.1).x, hp(-95, hr * 1.1).y); c.lineTo(peak.x, peak.y); c.lineTo(hp(-15, hr * 1.15).x, hp(-15, hr * 1.15).y);
    c.fillStyle = FILL; c.fill(); c.stroke();
    // face void
    const fx = head.x + hr * 0.38, fy = head.y + 1;
    c.beginPath(); c.ellipse(fx, fy, hr * 0.55, hr * 0.78, 0, 0, Math.PI * 2); c.fillStyle = '#000'; c.fill();
    // glitch smile
    const g = jit();
    const off = g < 0.2 ? (jit() - 0.5) * 7 : 0;
    c.strokeStyle = g < 0.12 ? RED : '#f0f0f0'; c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(fx - 5 + off, fy + 2);
    for (let i = 1; i <= 5; i++) c.lineTo(fx - 5 + i * 2.4 + off, fy + 2 + (i % 2 ? 2.5 : 0) + (i === 5 ? -2 : 0));
    c.stroke();
    if (jit() < 0.5) { c.fillStyle = '#f0f0f0'; c.fillRect(fx - 2 + off, fy - 5, 2, 2); c.fillRect(fx + 3 + off, fy - 5, 2, 2); }
  } else {
    circle(head.x, head.y, hr, FILL, OUT, 2.5);
    if (!o.noSketch) { c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1; c.beginPath(); c.arc(head.x + (jit() - 0.5) * 3, head.y + (jit() - 0.5) * 3, hr + 1.5, 0, Math.PI * 2); c.stroke(); }
  }

  if (def.id === 'NOCTURNE') {
    // swept-back spiky hair
    c.beginPath();
    const spikes = [-125, -100, -75, -50, -25, 0, 20];
    c.moveTo(hp(spikes[0] - 15, hr * 0.85).x, hp(spikes[0] - 15, hr * 0.85).y);
    spikes.forEach((phi, i) => {
      const tip = hp(phi - 22, hr * (1.65 + (i % 2) * 0.35));
      const base = hp(phi + 12, hr * 0.95);
      c.lineTo(tip.x, tip.y); c.lineTo(base.x, base.y);
    });
    c.lineTo(hp(40, hr * 0.8).x, hp(40, hr * 0.8).y);
    c.lineTo(head.x - hr * 0.2, head.y);
    c.closePath();
    c.fillStyle = FILL; c.fill(); c.strokeStyle = OUT; c.lineWidth = 2; c.stroke();
    // glowing red eye
    c.shadowColor = '#ff0000'; c.shadowBlur = 12;
    circle(head.x + hr * 0.5, head.y + 1, 2.4, '#ff2020', null);
    c.shadowBlur = 0;
    // spiked choker
    const n = { x: lerp(sh.x, head.x, 0.35), y: lerp(sh.y, head.y, 0.35) };
    c.strokeStyle = '#e0e0e0'; c.lineWidth = 2; c.beginPath(); c.moveTo(n.x - 6, n.y + 1); c.lineTo(n.x + 6, n.y - 1); c.stroke();
    c.fillStyle = '#e0e0e0';
    for (const dx of [-3, 1, 5]) { c.beginPath(); c.moveTo(n.x + dx - 1.5, n.y); c.lineTo(n.x + dx, n.y + 4); c.lineTo(n.x + dx + 1.5, n.y); c.fill(); }
  }

  if (def.id === 'RIOT') {
    // red mohawk
    c.beginPath();
    const ph = [10, -15, -40, -65, -90, -115, -140];
    c.moveTo(hp(22, hr * 0.9).x, hp(22, hr * 0.9).y);
    ph.forEach(phi => {
      const tip = hp(phi - 6, hr * 2.15);
      const base = hp(phi - 14, hr * 0.95);
      c.lineTo(tip.x, tip.y); c.lineTo(base.x, base.y);
    });
    c.closePath();
    c.fillStyle = o.flash ? '#ff3030' : RED; c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.6; c.stroke();
    // eye slit + smeared makeup
    c.fillStyle = '#efefef'; c.fillRect(head.x + hr * 0.3, head.y - 2, 6, 2);
    c.strokeStyle = '#6e0a0e'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(head.x + hr * 0.45, head.y + 1); c.lineTo(head.x + hr * 0.4, head.y + 8); c.stroke();
    // heavy chains
    c.strokeStyle = '#9c9c9c'; c.lineWidth = 1.8;
    for (let i = 0; i < 7; i++) {
      const a = -1.0 + i * 0.33;
      const cx = sh.x + 2 + Math.sin(a) * b.sh * 0.85, cy = sh.y + 4 + Math.cos(a) * 9;
      c.beginPath(); c.ellipse(cx, cy, 3.2, 2.2, a, 0, Math.PI * 2); c.stroke();
    }
  }

  if (def.id === '808') {
    // ski mask holes
    c.fillStyle = '#cfcfcf';
    c.beginPath(); c.ellipse(head.x + hr * 0.45, head.y - 2, 3.6, 2.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#050505'; c.beginPath(); c.arc(head.x + hr * 0.55, head.y - 2, 1.3, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(207,207,207,0.75)';
    c.beginPath(); c.ellipse(head.x + hr * 0.5, head.y + 5, 2.8, 1.8, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(210,210,210,0.3)'; c.lineWidth = 1;
    c.beginPath(); c.arc(head.x, head.y, hr * 0.65, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
  }

  // ---- gun in hand ----
  if (o.gun) {
    const j = fArm[1], e = fArm[2];
    const ang = Math.atan2(e.y - j.y, e.x - j.x);
    c.save(); c.translate(e.x, e.y); c.rotate(ang);
    c.fillStyle = '#151515'; c.strokeStyle = OUT; c.lineWidth = 1.5;
    const rr = (x0, y0, w, h) => { c.beginPath(); c.rect(x0, y0, w, h); c.fill(); c.stroke(); };
    if (o.gun === 'pistol') { rr(-3, -6, 19, 6); rr(-2, -1, 5, 9); }
    else if (o.gun === 'shotgun') { rr(-18, -5, 10, 8); rr(-9, -6, 46, 6); rr(6, 0, 13, 4); }
    else { rr(-12, -6, 8, 6); rr(-5, -7, 29, 8); rr(5, 1, 5, 11); }
    c.restore();
  }

  // ---- front arm ----
  limb(fArm, b.limb * 0.95);
  sketch(fArm);

  c.restore();
}

function makePortrait(def) {
  const c = document.createElement('canvas'); c.width = 200; c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#060606'; g.fillRect(0, 0, 200, 200);
  const gr = g.createRadialGradient(140, 50, 5, 110, 90, 170);
  gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 200, 200);
  const pose = basePose(); pose.lean = 4;
  const hgt = def.body.leg + def.body.torso + def.body.head * 2;
  const sc = 2.5 / BODY_SCALE;
  drawFighter(g, def, 88, 40 + hgt * sc, 1, pose, { scale: sc, t: 0, beat: 0.7 });
  const r = mulberry32(def.seed * 97);
  const id = g.getImageData(0, 0, 200, 200), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 46;
    for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, (d[i + k] - 110) * 1.35 + 110 + n));
  }
  g.putImageData(id, 0, 0);
  g.strokeStyle = 'rgba(190,15,22,0.8)';
  for (let i = 0; i < 8; i++) {
    g.lineWidth = 0.6 + r() * 2;
    const x = r() * 200, y = r() * 200;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 170, y + (r() - 0.5) * 70); g.stroke();
  }
  return c;
}
