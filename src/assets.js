import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const A = { gltf: null, full: {}, up: {}, low: {}, yawFix: 0, head: null, texCache: {} };
const S = 1024;
const HAIRS = ['Hair_Long', 'Hair_Buzzed', 'Hair_SimpleParted', 'Hair_Beard', 'Hair_Buns'];
const UPPER = n => /^(spine|neck|Head|clavicle|upperarm|lowerarm|hand|index|middle|pinky|ring|thumb)/.test(n);

function mkCanvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
export function rng(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export async function loadAssets(progress) {
  const loader = new GLTFLoader();
  const url = window.RW_MODEL || 'assets/models/fighter.glb';
  A.gltf = await loader.loadAsync(url, e => progress && progress(Math.min(1, e.loaded / (e.total || 3200000))));
  for (const c of A.gltf.animations) {
    A.full[c.name] = c;
    A.up[c.name] = new THREE.AnimationClip(c.name + '_U', c.duration, c.tracks.filter(t => UPPER(t.name.split('.')[0])));
    A.low[c.name] = new THREE.AnimationClip(c.name + '_L', c.duration, c.tracks.filter(t => !UPPER(t.name.split('.')[0])));
  }
  // mask (R = region*20, G = height)
  const mimg = await loadImage('assets/models/bodymask.png');
  const mc = mkCanvas(S); const mg = mc.getContext('2d'); mg.drawImage(mimg, 0, 0, S, S);
  A.mask = mg.getImageData(0, 0, S, S).data;
  // base skin texture -> pixels + normalized shading
  const scene = A.gltf.scene;
  const body = scene.getObjectByName('SuperHero_Male');
  const img = body.material.map.image;
  const sc = mkCanvas(S); const sg = sc.getContext('2d'); sg.drawImage(img, 0, 0, S, S);
  A.skin = sg.getImageData(0, 0, S, S).data;
  A.lum = new Float32Array(S * S);
  let sum = 0;
  for (let i = 0; i < S * S; i++) { const l = (A.skin[i * 4] * 0.3 + A.skin[i * 4 + 1] * 0.59 + A.skin[i * 4 + 2] * 0.11) / 255; A.lum[i] = l; sum += l; }
  const avg = sum / (S * S);
  for (let i = 0; i < S * S; i++) A.lum[i] = Math.min(1.35, Math.max(0.35, A.lum[i] / avg));
  // blotch noise grid for rips / wear
  A.blot = new Float32Array(64 * 64); const r = rng(9); for (let i = 0; i < A.blot.length; i++) A.blot[i] = r();

  // measure bind pose: facing direction + head box (model space)
  scene.updateMatrixWorld(true);
  const headBone = scene.getObjectByName('Head');
  const eyes = scene.getObjectByName('Eyes');
  const hp = new THREE.Vector3().setFromMatrixPosition(headBone.matrixWorld);
  const eb = new THREE.Box3().setFromObject(eyes); const ec = eb.getCenter(new THREE.Vector3());
  A.yawFix = -Math.atan2(ec.x - hp.x, ec.z - hp.z);
  const fix = new THREE.Matrix4().makeRotationY(A.yawFix);
  const pos = body.geometry.attributes.position, si = body.geometry.attributes.skinIndex, sw = body.geometry.attributes.skinWeight;
  const hIdx = body.skeleton.bones.findIndex(b => b.name === 'Head');
  const box = new THREE.Box3(), v = new THREE.Vector3(), full = new THREE.Box3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); body.localToWorld(v); v.applyMatrix4(fix); full.expandByPoint(v);
    let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
    if (best === hIdx) box.expandByPoint(v);
  }
  A.head = { min: box.min.clone(), max: box.max.clone(), c: box.getCenter(new THREE.Vector3()), s: box.getSize(new THREE.Vector3()) };
  A.height = full.max.y;
}

// ----------------------------------------------------------------- outfit painter
function paintTexture(def) {
  if (A.texCache[def.id]) return A.texCache[def.id];
  const L = def.look, R = rng(hash(def.id));
  const out = new Uint8ClampedArray(A.skin);
  const M = A.mask, lum = A.lum, blot = A.blot;
  const col = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const skin = col(L.skin);
  // tattoos drawn on a canvas, read as alpha
  let tat = null;
  if (L.tats) {
    const tc = mkCanvas(S); const g = tc.getContext('2d');
    g.strokeStyle = '#000'; g.fillStyle = '#000'; g.lineCap = 'round';
    const n = L.tats === 2 ? 70 : 26;
    for (let i = 0; i < n; i++) {
      const x = R() * S, y = R() * S, kind = R();
      g.globalAlpha = 0.55 + R() * 0.4; g.lineWidth = 1 + R() * 3;
      g.beginPath();
      if (kind < 0.25) { const s = 8 + R() * 20; for (let k = 0; k < 5; k++) { const a = k * 2.513 - 1.57; g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); } g.closePath(); g.stroke(); }
      else if (kind < 0.45) { g.moveTo(x, y - 14); g.lineTo(x, y + 18); g.moveTo(x - 9, y - 4); g.lineTo(x + 9, y - 4); g.stroke(); }
      else if (kind < 0.65) { g.font = `${18 + R() * 26}px serif`; g.fillText(['RIP', '666', 'XX', 'VAMP', 'LOST', 'RAGE', '†', 'SLATT', 'NO LUV'][Math.floor(R() * 9)], x, y); }
      else if (kind < 0.8) { const s = 10 + R() * 25; for (let k = 0; k < 6; k++) { g.moveTo(x, y); g.lineTo(x + Math.cos(k) * s, y + Math.sin(k) * s); } g.stroke(); g.beginPath(); g.arc(x, y, s * 0.6, 0, 6.3); g.stroke(); }
      else { g.moveTo(x, y); for (let k = 0; k < 6; k++) g.lineTo(x + (R() - 0.5) * 60, y + (R() - 0.5) * 60); g.stroke(); }
    }
    tat = g.getImageData(0, 0, S, S).data;
  }
  const P = L.pants || {}, pc = P.color ? col(P.color) : null;
  const tc = L.topColor ? col(L.topColor) : null;
  const shoe = col(L.shoes || '#111111');
  const boxer = col(L.boxer || '#dcdcdc');
  const mask = L.acc && L.acc.includes('skimask');
  const top = L.top || 'none';
  const nz = i => ((i * 2654435761) >>> 0) / 4294967296;
  for (let i = 0, p = 0; i < S * S; i++, p += 4) {
    const reg = Math.round(M[p] / 20), h = M[p + 1];
    if (!reg) continue;
    const sh = lum[i];
    const x = i % S, y = (i / S) | 0;
    // skin tone
    let r = out[p] * skin[0] / 255, g = out[p + 1] * skin[1] / 255, b = out[p + 2] * skin[2] / 255;
    if (tat && tat[p + 3] && (reg === 3 || reg === 4 || reg === 5 || reg === 2 || (L.tats === 2 && reg === 6) || (L.tats === 2 && reg === 1 && h > 222 && h < 238))) {
      const a = tat[p + 3] / 255 * 0.85; r *= 1 - a * 0.85; g *= 1 - a * 0.85; b *= 1 - a * 0.8;
    }
    const cloth = (c, shade = 0.5, noise = 10) => { const k = (1 - shade) + shade * sh; const n = (nz(i) - 0.5) * noise; r = c[0] * k + n; g = c[1] * k + n; b = c[2] * k + n; };
    // underwear band
    if (reg === 7 || (reg === 3 && h < 143)) cloth(boxer, 0.6, 6);
    // pants
    const pantsZone = (reg === 7 && h < 137) || reg === 8 || (reg === 9 && h > 12);
    if (pc && pantsZone) {
      let rip = false;
      if (P.rips && (reg === 8 || (reg === 9 && h > 40))) {
        // smooth value noise -> organic tears; skin shows through, frayed white edge around
        const fx = x / 22, fy = y / 22, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy;
        const B = (u, v) => blot[(v & 63) * 64 + (u & 63)];
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const nv = (B(ix, iy) * (1 - sx) + B(ix + 1, iy) * sx) * (1 - sy) + (B(ix, iy + 1) * (1 - sx) + B(ix + 1, iy + 1) * sx) * sy;
        if (nv > 0.8) rip = true;
        else if (nv > 0.74) { rip = 'edge'; }
      }
      if (rip === 'edge') { const k = 0.75 + nz(i) * 0.25; r = 215 * k; g = 212 * k; b = 205 * k; }
      else if (!rip) {
        let c = pc, n = 12, sd = 0.55;
        if (P.type === 'jeans' || P.type === 'stack') { n = 22 + ((x + y) % 3) * 4; }
        if (P.type === 'stack' && (reg === 9 || (reg === 8 && h < 70))) { const band = h % 8; if (band < 2) c = c.map(v => v * 0.55); else if (band < 4) c = c.map(v => Math.min(255, v * 1.25 + 6)); }
        if (P.wash && reg === 8) { const bv = blot[((y >> 5) & 63) * 64 + ((x >> 5) & 63)]; if (bv > 0.5) c = c.map(v => Math.min(255, v + (bv - 0.5) * 70)); }
        if (P.type === 'sweats') { n = 6; sd = 0.7; if (reg === 9 && h < 26) c = c.map(v => v * 0.7); }
        if (P.type === 'cargo') { n = 14; const bv = blot[((y >> 5) & 63) * 64 + ((x >> 5) & 63)]; if (bv > 0.6) c = c.map(v => v * 0.82); }
        cloth(c, sd, n);
        if ((P.type === 'jeans' || P.type === 'stack') && reg === 7 && h > 131) { r *= 0.6; g *= 0.6; b *= 0.6; }
      }
    }
    // shoes
    if (reg === 10 || (reg === 9 && h <= 12)) { if (h < 4) cloth([225, 225, 225], 0.3, 4); else cloth(shoe, 0.55, 6); }
    // tops
    if (tc && top !== 'none') {
      const torso = reg === 3 || (reg === 7 && h >= 135);
      const up = reg === 4, low = reg === 5;
      let on = torso;
      if (top === 'tee') on = torso || up;
      if (top === 'hoodie' || top === 'puffer' || top === 'leather' || top === 'knit') on = torso || up || low;
      if (top === 'leather' && L.open && reg === 3 && Math.abs((x % 256) - 128) < 26 && h > 150) on = false;
      if (top === 'hoodie' && reg === 2 && h < 218) on = true;
      if (on) {
        let c = tc, sd = 0.45, n = 8;
        if (top === 'puffer') { sd = 0.35; if (h % 13 < 1.6 && torso) c = c.map(v => v * 0.5); else c = c.map(v => Math.min(255, v + 18)); }
        if (top === 'hoodie' && torso && h > 150 && h < 172 && Math.abs((x % 128) - 64) < 50) c = c.map(v => v * 0.85);
        if (top === 'knit') { sd = 0.3; n = 46; const bv = blot[((y >> 2) & 63) * 64 + ((x >> 2) & 63)]; c = c.map(v => v * (0.8 + bv * 0.4)); }
        cloth(c, sd, n);
        if (top === 'leather') { const hi = Math.max(0, sh - 1.02) * 260 + (blot[((y >> 3) & 63) * 64 + ((x >> 3) & 63)] > 0.93 ? 30 : 0); r += hi; g += hi; b += hi; }
      }
    }
    // ski mask
    if (mask && (reg === 1 || reg === 2)) cloth([16, 16, 18], 0.35, 14 + (y % 4 < 2 ? 6 : 0));
    out[p] = r; out[p + 1] = g; out[p + 2] = b;
  }
  const c = mkCanvas(S); c.getContext('2d').putImageData(new ImageData(out, S, S), 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  A.texCache[def.id] = tex;
  return tex;
}

// ----------------------------------------------------------------- accessories
function mat(color, rough = 0.8, metal = 0) { return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); }
function buildAccessories(def, root, bones) {
  const H = A.head, L = def.look, acc = L.acc || [];
  const hx = H.s.x / 2, hy = H.s.y / 2, hz = H.s.z / 2;
  const top = H.max.y, cz = H.c.z, cy = H.c.y;
  const attach = (obj, bone) => { root.add(obj); root.updateMatrixWorld(true); bone.attach(obj); obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.acc = true; } }); };
  const dome = (sx, sy, sz, thetaLen = Math.PI / 2) => new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, thetaLen).scale(sx, sy, sz);
  for (const a of acc) {
    if (a === 'cap') {
      const g = new THREE.Group();
      const color = L.capColor || '#151515';
      const d = new THREE.Mesh(dome(hx * 1.12, hy * 0.62, hz * 1.12), mat(color));
      d.position.set(0, hy * 0.28, -hz * 0.02);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(hx * 0.95, hx * 0.95, 0.012, 16, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.1), mat(color));
      brim.position.set(0, hy * 0.32, hz * 0.85); brim.rotation.x = 0.12;
      g.add(d, brim);
      g.position.set(H.c.x, cy, cz);
      if (L.capBack !== false) g.rotation.y = Math.PI;
      attach(g, bones.head);
    }
    if (a === 'beanie') {
      const d = new THREE.Mesh(dome(hx * 1.12, hy * 0.85, hz * 1.12), mat('#1a1a1a', 0.95));
      d.position.set(H.c.x, cy + hy * 0.08, cz - hz * 0.04);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(hx * 1.15, hx * 1.15, hy * 0.32, 20, 1, true).scale(1, 1, hz / hx), mat('#222', 0.95));
      band.material.side = THREE.DoubleSide;
      band.position.set(H.c.x, cy + hy * 0.18, cz - hz * 0.04);
      attach(d, bones.head); attach(band, bones.head);
    }
    if (a === 'durag') {
      const d = new THREE.Mesh(dome(hx * 1.06, hy * 0.7, hz * 1.08), mat('#0a0a0a', 0.35, 0.1));
      d.position.set(H.c.x, cy + hy * 0.18, cz - hz * 0.04);
      const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.28), mat('#0a0a0a', 0.35, 0.1));
      tail.material.side = THREE.DoubleSide; tail.position.set(H.c.x, cy - hy * 0.25, cz - hz * 1.05); tail.rotation.x = 0.25;
      attach(d, bones.head); attach(tail, bones.head);
    }
    if (a === 'hood') {
      const color = L.topColor || '#333';
      const front = Math.PI / 2; // +Z in three's sphere param
      const g = new THREE.SphereGeometry(1, 22, 14, front + 0.85, Math.PI * 2 - 1.7, 0, Math.PI * 0.74).scale(hx * 1.42, hy * 1.25, hz * 1.4);
      const m = new THREE.Mesh(g, mat(color, 0.95)); m.material.side = THREE.DoubleSide;
      m.position.set(H.c.x, cy + hy * 0.05, cz - hz * 0.12);
      attach(m, bones.head);
    }
    if (a === 'shades') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(hx * 2.05, hy * 0.2, 0.02), mat('#050505', 0.15, 0.6));
      m.position.set(H.c.x, cy + hy * 0.12, H.max.z + 0.005);
      attach(m, bones.head);
    }
    if (a === 'mohawk' || a === 'spikes') {
      const color = a === 'mohawk' ? '#a3121a' : (L.hairColor || '#111');
      const n = a === 'mohawk' ? 7 : 12, rr = rng(hash(def.id + a));
      const Y = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < n; i++) {
        const len = a === 'mohawk' ? 0.15 : 0.08 + rr() * 0.06;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(a === 'mohawk' ? 0.028 : 0.022, len, 5), mat(color, 0.7));
        const t = i / (n - 1);
        const ang = a === 'mohawk' ? (-0.45 + t * 1.6) : (-0.3 + t * 1.7);
        const side = a === 'spikes' ? (rr() - 0.5) * 1.6 : 0;
        const dir = new THREE.Vector3(Math.sin(side) * Math.cos(ang), Math.cos(ang) * Math.cos(side), -Math.sin(ang) * Math.cos(side)).normalize();
        cone.position.set(H.c.x + dir.x * hx * 0.92, cy + dir.y * hy * 0.92, cz + dir.z * hz * 0.92);
        const out = dir.clone(); out.z -= 0.35; out.y += 0.15; out.normalize();
        cone.quaternion.setFromUnitVectors(Y, out);
        cone.position.addScaledVector(out, len * 0.35);
        attach(cone, bones.head);
      }
    }
    if (a === 'chain') {
      const g = new THREE.Group();
      const tor = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.009, 6, 28), mat('#d1b56a', 0.25, 0.9));
      tor.scale.set(1, 1.35, 1);
      const pend = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.012), mat('#d9c27a', 0.2, 0.95));
      pend.position.set(0, -0.15, 0);
      g.add(tor, pend);
      const nb = new THREE.Vector3(); bones.neck.getWorldPosition(nb); root.worldToLocal(nb);
      g.position.set(nb.x, nb.y - 0.1, nb.z + 0.075);
      g.rotation.x = -1.25;
      attach(g, bones.spine3);
    }
    if (a === 'cross') {
      const g = new THREE.Group(), silver = mat('#c9cbd0', 0.2, 1);
      const tor = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.006, 6, 32), silver); tor.scale.set(1, 1.5, 1);
      const v1 = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.085, 0.01), silver); v1.position.set(0, -0.2, 0);
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.016, 0.01), silver); h1.position.set(0, -0.18, 0);
      g.add(tor, v1, h1);
      const nb = new THREE.Vector3(); bones.neck.getWorldPosition(nb); root.worldToLocal(nb);
      g.position.set(nb.x, nb.y - 0.11, nb.z + 0.07); g.rotation.x = -1.3;
      attach(g, bones.spine3);
    }
    if (a === 'bandana') {
      const sh = new THREE.Shape(); sh.moveTo(-hx * 1.05, 0); sh.lineTo(hx * 1.05, 0); sh.lineTo(0, -hy * 0.95); sh.closePath();
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat(L.bandanaColor || '#0d0d0d', 0.9)); m.material.side = THREE.DoubleSide;
      m.position.set(H.c.x, cy - hy * 0.05, H.max.z + 0.012); m.rotation.x = 0.18;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(hx * 1.05, hx * 1.05, 0.03, 20, 1, true).scale(1, 1, hz / hx), m.material);
      band.position.set(H.c.x, cy - hy * 0.05, cz);
      attach(m, bones.head); attach(band, bones.head);
    }
    if (a === 'boots') {
      for (const side of ['l', 'r']) {
        const foot = root.getObjectByName('foot_' + side), ball = root.getObjectByName('ball_' + side);
        if (!foot || !ball) continue;
        const fp = new THREE.Vector3(), bp = new THREE.Vector3(); foot.getWorldPosition(fp); ball.getWorldPosition(bp); root.worldToLocal(fp); root.worldToLocal(bp);
        const g = new THREE.Group();
        const len = fp.distanceTo(bp) + 0.13;
        const upperM = mat(L.bootColor || '#0e0e0e', 0.5, 0.05), soleM = mat(L.soleColor || '#e9e6dc', 0.85);
        const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, len - 0.1, 4, 10), upperM);
        toe.rotation.x = Math.PI / 2; toe.scale.set(1.05, 1, 0.8); toe.position.set(0, 0.045, 0.005);
        const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, len - 0.1, 2, 10), soleM);
        sole.rotation.x = Math.PI / 2; sole.scale.set(1, 1, 0.38); sole.position.set(0, -0.008, 0.005);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.07, 0.15, 12), upperM);
        shaft.position.set(0, 0.11, -len / 2 + 0.08);
        g.add(toe, sole, shaft);
        const mid = fp.clone().lerp(bp, 0.5); g.position.set(mid.x, 0.035, mid.z);
        g.rotation.y = Math.atan2(bp.x - fp.x, bp.z - fp.z);
        attach(g, foot);
      }
    }
    if (a === 'headphones') {
      const tor = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 8, 20, Math.PI), mat('#111', 0.4, 0.3));
      const nb = new THREE.Vector3(); bones.neck.getWorldPosition(nb); root.worldToLocal(nb);
      tor.position.set(nb.x, nb.y - 0.02, nb.z + 0.02); tor.rotation.set(-1.2, 0, 0);
      const cupG = new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12);
      for (const s of [-1, 1]) { const cup = new THREE.Mesh(cupG, mat('#151515', 0.5)); cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.1, 0, 0); tor.add(cup); }
      attach(tor, bones.spine3);
    }
  }
}

// ----------------------------------------------------------------- fighter model
export function createFighterModel(def) {
  const inner = SkeletonUtils.clone(A.gltf.scene);
  inner.rotation.y = A.yawFix;
  const root = new THREE.Group();
  root.add(inner);
  const meshes = [];
  inner.traverse(o => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; meshes.push(o); }
  });
  const g = n => inner.getObjectByName(n);
  const bones = {
    head: g('Head'), neck: g('neck_01'), spine3: g('spine_03'), spine2: g('spine_02'), spine1: g('spine_01'), pelvis: g('pelvis'),
    handR: g('hand_r'), handL: g('hand_l'), thighL: g('thigh_l'), thighR: g('thigh_r'), calfL: g('calf_l'), calfR: g('calf_r'), root: g('root'),
  };
  const body = g('SuperHero_Male');
  body.material = body.material.clone();
  body.material.map = paintTexture(def);
  body.material.roughness = 0.68;
  const L = def.look;
  for (const h of HAIRS) {
    const m = g(h); if (!m) continue;
    m.visible = L.hair === h;
    if (m.visible) { m.material = m.material.clone(); m.material.color.set(L.hairColor || '#111'); m.userData.acc = true; }
  }
  const brows = g('Eyebrows');
  if (brows && L.acc && L.acc.includes('skimask')) brows.visible = false;
  root.updateMatrixWorld(true);
  buildAccessories(def, root, bones);
  return { root, inner, bones, meshes, body };
}

export function cloneMixerTarget(model) { return model.inner; }

// ----------------------------------------------------------------- guns
export const GUN_MODELS = {};
export function gunModel(kind) {
  const g = new THREE.Group();
  const metal = mat('#1b1b1d', 0.45, 0.6), dark = mat('#0e0e0f', 0.6, 0.4), wood = mat('#5a3620', 0.75), tan = mat('#2a2a2a', 0.7, 0.2);
  const box = (w, h, d, m, x, y, z, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.x = rx; b.castShadow = true; g.add(b); return b; };
  const cyl = (r, l, m, x, y, z) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 8), m); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); g.add(c); return c; };
  let muzzle;
  const poly = mat('#151517', 0.75, 0.1), steel = mat('#2a2b2e', 0.35, 0.8);
  if (kind === 'gen5' || kind === 'switch') {
    // blocky polymer pistol; the switch version has a long stick mag + a little selector nub
    box(0.03, 0.036, 0.19, poly, 0, 0.022, 0.05); box(0.028, 0.012, 0.16, steel, 0, 0.044, 0.05);
    box(0.029, 0.105, 0.048, poly, 0, -0.045, -0.02, 0.22); box(0.022, 0.012, 0.05, poly, 0, -0.008, 0.035);
    if (kind === 'switch') { box(0.022, 0.2, 0.036, poly, 0, -0.15, -0.04, 0.22); box(0.012, 0.012, 0.014, steel, 0.018, 0.044, -0.03); }
    muzzle = new THREE.Vector3(0, 0.026, 0.15);
  } else if (kind === 'draco') {
    // stockless AK pistol: wood furniture, curved 30
    box(0.042, 0.06, 0.3, steel, 0, 0.02, 0.06); cyl(0.011, 0.16, steel, 0, 0.035, 0.28); box(0.046, 0.05, 0.13, wood, 0, 0.012, 0.2);
    box(0.04, 0.03, 0.12, wood, 0, 0.055, 0.19); box(0.03, 0.095, 0.04, wood, 0, -0.05, -0.06, 0.3);
    const m1 = box(0.028, 0.1, 0.045, dark, 0, -0.07, 0.1); m1.rotation.x = -0.2; const m2 = box(0.028, 0.09, 0.045, dark, 0, -0.15, 0.135); m2.rotation.x = -0.55;
    muzzle = new THREE.Vector3(0, 0.035, 0.37);
  } else if (kind === 'arp') {
    // short AR pistol: flat-top, buffer tube, handguard
    box(0.04, 0.06, 0.22, metal, 0, 0.02, 0.04); box(0.05, 0.05, 0.17, dark, 0, 0.025, 0.22); cyl(0.01, 0.08, steel, 0, 0.03, 0.34);
    box(0.012, 0.012, 0.3, dark, 0, 0.055, 0.12); cyl(0.016, 0.16, metal, 0, 0.03, -0.14);
    box(0.03, 0.12, 0.05, dark, 0, -0.07, 0.07, -0.15); box(0.028, 0.09, 0.035, poly, 0, -0.06, -0.03, 0.3);
    muzzle = new THREE.Vector3(0, 0.03, 0.39);
  } else {
    // sawed-off double barrel
    cyl(0.017, 0.3, steel, -0.017, 0.035, 0.2); cyl(0.017, 0.3, steel, 0.017, 0.035, 0.2);
    box(0.06, 0.05, 0.12, metal, 0, 0.02, 0.0); box(0.05, 0.1, 0.14, wood, 0, -0.04, -0.1, 0.5); box(0.06, 0.03, 0.12, wood, 0, 0.0, 0.14);
    muzzle = new THREE.Vector3(0, 0.035, 0.36);
  }
  g.userData.muzzle = muzzle;
  return g;
}
