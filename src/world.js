import * as THREE from 'three';
import { rng } from './assets.js';

// ----------------------------------------------------------------- procedural textures
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function noiseFill(g, w, h, base, amt, r) {
  const id = g.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amt; d[i] = base[0] + n; d[i + 1] = base[1] + n; d[i + 2] = base[2] + n; d[i + 3] = 255; }
  g.putImageData(id, 0, 0);
}
function tex(c, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function concrete() {
  const c = canvas(1024), g = c.getContext('2d'), r = rng(5);
  noiseFill(g, 1024, 1024, [70, 70, 68], 26, r);
  for (let i = 0; i < 140; i++) { const x = r() * 1024, y = r() * 1024, rad = 20 + r() * 140; const gr = g.createRadialGradient(x, y, 0, x, y, rad); const a = r() * 0.22; gr.addColorStop(0, `rgba(${r() < 0.2 ? '30,22,14' : '15,15,15'},${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 60; i++) { const x = r() * 1024, y = r() * 1024, rad = 10 + r() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(160,160,155,${r() * 0.12})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  g.strokeStyle = 'rgba(12,12,12,0.7)'; g.lineWidth = 1.5;
  for (let i = 0; i < 26; i++) { let x = r() * 1024, y = r() * 1024; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3; g.strokeRect(0, 0, 1024, 1024); g.beginPath(); g.moveTo(512, 0); g.lineTo(512, 1024); g.moveTo(0, 512); g.lineTo(1024, 512); g.stroke();
  return c;
}
function brick(paint) {
  const c = canvas(512), g = c.getContext('2d'), r = rng(paint ? 8 : 7);
  g.fillStyle = paint ? '#5d646c' : '#2b2522'; g.fillRect(0, 0, 512, 512);
  const bw = paint ? 128 : 64, bh = paint ? 64 : 26;
  for (let y = 0, row = 0; y < 512; y += bh, row++) for (let x = (row % 2) * -bw / 2; x < 512; x += bw) {
    const v = (r() - 0.5) * (paint ? 10 : 34);
    const base = paint ? [92 + v, 100 + v, 110 + v] : [70 + v + r() * 18, 52 + v, 44 + v];
    g.fillStyle = `rgb(${base.map(Math.round).join(',')})`;
    g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    if (!paint) for (let k = 0; k < 12; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.2})`; g.fillRect(x + r() * bw, y + r() * bh, 3 + r() * 8, 2 + r() * 5); }
  }
  if (paint) { g.fillStyle = 'rgba(150,154,158,0.92)'; g.fillRect(0, 0, 512, 256); for (let y = 0; y < 256; y += 64) { g.fillStyle = 'rgba(120,120,120,0.35)'; g.fillRect(0, y, 512, 3); } g.fillStyle = 'rgba(40,46,54,0.9)'; g.fillRect(0, 250, 512, 8); }
  for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.15})`; g.fillRect(r() * 512, r() * 300, 1 + r() * 4, 40 + r() * 200); }
  const gr = g.createLinearGradient(0, 300, 0, 512); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  return c;
}
function plain(color, amt = 18, size = 256, seed = 3) { const c = canvas(size), g = c.getContext('2d'); noiseFill(g, size, size, color, amt, rng(seed)); return c; }
function planks() {
  const c = canvas(256), g = c.getContext('2d'), r = rng(4);
  for (let y = 0; y < 256; y += 32) { const v = (r() - 0.5) * 30; g.fillStyle = `rgb(${120 + v},${88 + v},${56 + v})`; g.fillRect(0, y, 256, 32); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, y, 256, 2); for (let k = 0; k < 20; k++) { g.fillStyle = `rgba(40,25,10,${r() * 0.25})`; g.fillRect(r() * 256, y + r() * 30, 30 + r() * 80, 1); } }
  return c;
}
function ribs() {
  const c = canvas(256), g = c.getContext('2d'); noiseFill(g, 256, 256, [62, 64, 66], 14, rng(6));
  for (let y = 0; y < 256; y += 16) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, y, 256, 3); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, y + 3, 256, 2); }
  g.fillStyle = 'rgba(90,40,20,0.25)'; for (let i = 0; i < 30; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 4, 20);
  return c;
}
function rugTex() {
  const c = canvas(512), g = c.getContext('2d'), r = rng(12);
  g.fillStyle = '#4a0d10'; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#7a1a1c'; g.lineWidth = 10; g.strokeRect(20, 20, 472, 472);
  g.strokeStyle = '#2a0608'; g.lineWidth = 4; g.strokeRect(46, 46, 420, 420);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { g.fillStyle = (i + j) % 2 ? '#5c1214' : '#3a0a0c'; g.beginPath(); const x = 80 + i * 44, y = 80 + j * 44; g.moveTo(x, y - 16); g.lineTo(x + 16, y); g.lineTo(x, y + 16); g.lineTo(x - 16, y); g.fill(); }
  const id = g.getImageData(0, 0, 512, 512), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 30; d[i] += n; d[i + 1] += n * 0.5; d[i + 2] += n * 0.5; } g.putImageData(id, 0, 0);
  return c;
}

// ----------------------------------------------------------------- world
export class World {
  constructor(gfxHigh) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040404);
    this.scene.fog = new THREE.FogExp2(0x070708, 0.032);
    this.colliders = []; // {x0,x1,z0,z1,h}
    this.solids = [];    // meshes for raycasts
    this.walkRects = [];
    this.flicker = [];
    this.gfxHigh = gfxHigh;
    this.T = {
      concrete: concrete(), brick: brick(false), paint: brick(true), ceiling: plain([22, 22, 22], 10), metal: plain([52, 54, 56], 18, 256, 2),
      planks: planks(), ribs: ribs(), rug: rugTex(), card: plain([140, 108, 70], 22, 128, 9), dark: plain([30, 30, 32], 10, 64, 1),
    };
    this.build();
    this.buildNav();
  }

  m(texKey, rx, ry, o = {}) {
    const t = tex(this.T[texKey], rx, ry);
    return new THREE.MeshStandardMaterial(Object.assign({ map: t, roughness: 0.92, metalness: 0 }, o));
  }
  box(x0, x1, z0, z1, y0, y1, mat, collide = true, solid = true) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.castShadow = this.gfxHigh && h < 4; mesh.receiveShadow = true;
    this.scene.add(mesh);
    if (solid) this.solids.push(mesh);
    if (collide && y0 < 1.2) this.colliders.push({ x0, x1, z0, z1, h: y1 });
    return mesh;
  }
  wall(x0, x1, z0, z1, h, key = 'brick') {
    const len = Math.max(x1 - x0, z1 - z0);
    return this.box(x0, x1, z0, z1, 0, h, this.m(key, len / 4, h / (key === 'paint' ? 2.4 : 4)));
  }

  build() {
    const S = this.scene;
    // floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), this.m('concrete', 7, 5, { roughness: 0.8 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(4, 0, 2); floor.receiveShadow = true; S.add(floor); this.solids.push(floor);
    // ceilings
    const ceil = (x0, x1, z0, z1, y) => { const c = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), this.m('ceiling', 4, 4)); c.rotation.x = Math.PI / 2; c.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); S.add(c); };
    ceil(-16.3, 16.3, -12.3, 12.3, 7); ceil(-16.3, 16.3, 12, 15.8, 3.4); ceil(16, 24.3, -5.3, 5.3, 3.4);
    this.walkRects = [[-15.7, 15.7, -11.7, 11.7], [-15.7, 15.7, 12.6, 15.2], [16.6, 23.7, -4.7, 4.7], [-11, -8.8, 11.6, 12.7], [8.8, 11, 11.6, 12.7], [15.6, 16.7, 0.5, 2.7]];

    // ---- main hall walls
    this.wall(-16.3, 16.3, -12.3, -12, 7);          // south
    this.wall(-16.3, -16, -12.3, 12.3, 7);          // west
    this.wall(16, 16.3, -12.3, 0.5, 7); this.wall(16, 16.3, 2.7, 12.3, 7); this.box(16, 16.3, 0.5, 2.7, 2.6, 7, this.m('brick', 0.5, 1)); // east w/ office door
    this.wall(-16.3, -11, 12, 12.3, 7); this.wall(-8.8, 8.8, 12, 12.3, 7); this.wall(11, 16.3, 12, 12.3, 7); // north w/ 2 doors
    this.box(-11, -8.8, 12, 12.3, 2.6, 7, this.m('brick', 0.5, 1)); this.box(8.8, 11, 12, 12.3, 2.6, 7, this.m('brick', 0.5, 1));
    // roll-up garage door (west, decorative)
    const door = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.6), this.m('ribs', 1, 1.8, { metalness: 0.4, roughness: 0.7 }));
    door.position.set(-15.98, 2.3, -4); door.rotation.y = Math.PI / 2; S.add(door);
    // ---- hallway
    this.wall(-16.3, 16.3, 15.5, 15.8, 3.4, 'paint');
    this.wall(-16.3, -16, 12, 15.8, 3.4, 'paint'); this.wall(16, 16.3, 12, 15.8, 3.4, 'paint');
    const hp = new THREE.Mesh(new THREE.PlaneGeometry(32, 3.4), this.m('paint', 8, 1.4)); hp.position.set(0, 1.7, 12.31); S.add(hp); // paint hallway side of shared wall
    // ---- office
    this.wall(16, 24.3, -5.3, -5, 3.4, 'paint'); this.wall(16, 24.3, 5, 5.3, 3.4, 'paint'); this.wall(24, 24.3, -5.3, 5.3, 3.4, 'paint');

    const crateM = this.m('planks', 1, 1), cardM = this.m('card', 1, 1), metalM = this.m('metal', 1, 1, { metalness: 0.5, roughness: 0.6 }), darkM = this.m('dark', 1, 1);
    const crate = (x, z, s = 1.1, h = s, y = 0) => this.box(x - s / 2, x + s / 2, z - s / 2, z + s / 2, y, y + h, crateM, y < 0.5);
    // pillars
    for (const [x, z] of [[-4, -6], [4, -6], [-4, 6], [4, 6]]) this.box(x - 0.3, x + 0.3, z - 0.3, z + 0.3, 0, 7, this.m('concrete', 0.3, 2));
    // car
    this.buildCar(-9, -4);
    // workbench + tool board
    this.box(-15.7, -12.5, -11.95, -11.15, 0, 0.92, this.m('planks', 2, 0.5));
    this.box(-15.4, -12.8, -11.99, -11.95, 1.3, 2.6, this.m('card', 2, 1), false);
    // shelving racks with boxes
    for (const z of [-9, -5]) {
      const rx0 = 6, rx1 = 12;
      for (const x of [rx0, rx1]) for (const zz of [z - 0.5, z + 0.5]) this.box(x - 0.05, x + 0.05, zz - 0.05, zz + 0.05, 0, 2.7, metalM, false);
      for (const y of [0.15, 1.1, 2.05]) this.box(rx0, rx1, z - 0.5, z + 0.5, y, y + 0.06, metalM, false);
      this.colliders.push({ x0: rx0, x1: rx1, z0: z - 0.5, z1: z + 0.5, h: 2.7 });
      const r = rng(z * 7 + 100);
      for (const y of [0.21, 1.16, 2.11]) for (let x = rx0 + 0.4; x < rx1 - 0.4; x += 0.75) if (r() < 0.75) { const s = 0.4 + r() * 0.3; this.box(x - s / 2, x + s / 2, z - s / 2, z + s / 2, y, y + s * 0.9, cardM, false); }
    }
    // crate stacks
    crate(0, -9.5); crate(1.15, -9.5); crate(0.5, -9.5, 1.05, 1.05, 1.1);
    crate(-1.8, 9.6, 1.2); crate(-0.5, 10.4, 1, 1); crate(13.5, 4, 1.2); crate(13.5, 5.3, 1.1); crate(13.5, 4.6, 1, 1, 1.2);
    // pallets + cardboard
    this.box(11.6, 13.4, 8, 9.2, 0, 0.15, crateM); this.box(11.8, 13.2, 8.1, 9.1, 0.15, 1.1, cardM);
    // oil drums
    const drumM = new THREE.MeshStandardMaterial({ color: 0x3a1210, roughness: 0.6, metalness: 0.5 });
    for (const [x, z] of [[-13.2, 7], [-12.5, 7.6], [-13.4, 7.9], [-12.6, 6.6]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14), drumM); c.position.set(x, 0.45, z); c.castShadow = true; S.add(c); this.solids.push(c); }
    this.colliders.push({ x0: -13.8, x1: -12.1, z0: 6.2, z1: 8.3, h: 0.9 });
    // dumpster
    this.box(12.6, 15.6, -11.8, -10.4, 0, 1.4, new THREE.MeshStandardMaterial({ color: 0x1f2a22, roughness: 0.7, metalness: 0.4 }));
    // jersey barrier (cover)
    this.box(-3.2, -0.8, -1.3, -0.7, 0, 0.85, this.m('concrete', 1, 0.3));
    this.box(2, 2.6, 1.2, 3.6, 0, 0.85, this.m('concrete', 0.3, 1));
    // rug (menu spot)
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3), new THREE.MeshStandardMaterial({ map: tex(this.T.rug), roughness: 1 }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(-1, 0.012, 4); rug.receiveShadow = true; S.add(rug);
    // hallway props
    for (let x = -14; x <= 14; x += 7) this.box(x - 0.35, x + 0.35, 15.25, 15.5, 1.2, 2.1, new THREE.MeshStandardMaterial({ color: 0x55595c, roughness: 0.5, metalness: 0.5 }), false);
    const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0xa01010, roughness: 0.4 })); ext.position.set(-6, 0.7, 15.35); S.add(ext);
    const pipeM = new THREE.MeshStandardMaterial({ color: 0x2c2c2c, roughness: 0.5, metalness: 0.6 });
    for (const [y, z, r] of [[3.15, 15.1, 0.09], [3.0, 14.7, 0.06], [3.2, 13.2, 0.12]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 32, 8), pipeM); p.rotation.z = Math.PI / 2; p.position.set(0, y, z); S.add(p); }
    // office props
    this.box(19.2, 21.2, 1.2, 2.1, 0, 0.76, this.m('planks', 1, 0.4)); // desk
    this.box(23.3, 23.9, -4.8, -3.6, 0, 1.3, metalM); // cabinets
    this.box(17, 19.2, -4.8, -4, 0, 0.8, new THREE.MeshStandardMaterial({ color: 0x2a1c18, roughness: 0.95 })); // couch
    const wb = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 0.4 })); wb.position.set(20, 1.6, 4.98); wb.rotation.y = Math.PI; S.add(wb);
    // papers on floor
    const paperM = new THREE.MeshStandardMaterial({ color: 0xbdbdb5, roughness: 1, side: THREE.DoubleSide });
    const r = rng(42);
    for (let i = 0; i < 70; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), paperM);
      const room = r() < 0.75 ? [-15, 15, -11, 11] : r() < 0.5 ? [-15, 15, 12.8, 15] : [17, 23, -4, 4];
      p.position.set(room[0] + r() * (room[1] - room[0]), 0.006 + i * 0.0001, room[2] + r() * (room[3] - room[2]));
      p.rotation.set(-Math.PI / 2, 0, r() * 6.3); p.receiveShadow = true; S.add(p);
    }
    // ---- lights
    this.scene.add(new THREE.HemisphereLight(0x7a8590, 0x1a1410, 0.35));
    const tubeM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f6ff, emissiveIntensity: 2.2 });
    const fixture = (x, y, z, rot = 0, intensity = 30, dist = 16, flick = false) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.16), tubeM.clone()); f.position.set(x, y, z); f.rotation.y = rot; S.add(f);
      const l = new THREE.PointLight(0xe8eeff, intensity, dist, 1.6); l.position.set(x, y - 0.25, z); S.add(l);
      if (flick) this.flicker.push({ light: l, mesh: f, base: intensity, t: 0 });
      return l;
    };
    for (const [x, z] of [[-10, -6], [0, -6], [10, -6], [-10, 6], [0, 6], [10, 6]]) fixture(x, 6.3, z, 0, 55, 20, x === 10 && z === 6);
    for (const x of [-11, 0, 11]) fixture(x, 3.25, 13.9, 0, 9, 9, x === 0);
    fixture(20, 3.25, 0, Math.PI / 2, 18, 10);
    // warm work lamp over car
    const spot = new THREE.SpotLight(0xffd9b0, 140, 18, 0.75, 0.6, 1.4);
    spot.position.set(-9, 6.4, -4); spot.target.position.set(-9, 0, -4);
    if (this.gfxHigh) { spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0005; }
    S.add(spot, spot.target);
    // dim red exit light
    const red = new THREE.PointLight(0xff2020, 6, 7, 1.5); red.position.set(15.5, 3, 11); S.add(red);
    const exitSign = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.06), new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 1.5 })); exitSign.position.set(15.9, 3.1, 11); exitSign.rotation.y = Math.PI / 2; S.add(exitSign);
    // dust motes
    const n = 600, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = -15 + r() * 30; pos[i * 3 + 1] = r() * 6; pos[i * 3 + 2] = -11 + r() * 22; }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xcccccc, size: 0.025, transparent: true, opacity: 0.55, depthWrite: false }));
    S.add(this.dust);

    this.decor();
    this.spawns = [[[-13, 9], [13, -9]], [[-12, -9], [12, 9]], [[-6, 14], [20, -2]], [[-2.6, -10.9], [2.6, 10.9]], [[-14, -1], [14.5, 1.5]]];
    this.gunSpots = [[-6, -8.5], [6, 0], [0, 4.6], [-11, 3], [10, 10.6], [-5, 14], [7, 14], [21, -1], [-14, -6], [14.6, -3], [-6.5, 9], [8.5, -7]];
  }

  // graffiti tags, wheatpasted flyers, cash in the office
  decor() {
    const S = this.scene, r = rng(77);
    const FONT = '"Oswald", Impact, "Arial Narrow", sans-serif';
    const plane = (c, w, h, x, y, z, ry, opacity = 1) => {
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.position.set(x, y, z); m.rotation.y = ry; S.add(m); return m;
    };
    const tag = (txt, color, outline, w, h, x, y, z, ry, tilt = 0) => {
      const c = canvas(1024, 512), g = c.getContext('2d');
      g.translate(512, 270); g.rotate(tilt);
      g.font = `600 ${txt.length > 6 ? 170 : 250}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = outline; g.strokeText(txt, 0, 0);
      g.fillStyle = color; g.fillText(txt, 0, 0);
      g.globalAlpha = 0.85; g.fillStyle = color;
      for (let i = 0; i < 14; i++) { const dx = (r() - 0.5) * g.measureText(txt).width; g.fillRect(dx, 60 + r() * 40, 4 + r() * 4, 30 + r() * 120); }
      g.globalAlpha = 0.35; g.fillStyle = '#000'; for (let i = 0; i < 400; i++) g.fillRect((r() - 0.5) * 1000, (r() - 0.5) * 500, 2 + r() * 6, 2 + r() * 6);
      return plane(c, w, h, x, y, z, ry, 0.9);
    };
    const flyer = (lines, bg, fg, w, h, x, y, z, ry) => {
      const c = canvas(256, 360), g = c.getContext('2d');
      g.fillStyle = bg; g.fillRect(0, 0, 256, 360);
      g.fillStyle = fg; g.textAlign = 'center';
      lines.forEach((l, i) => { g.font = `${i === 0 ? 600 : 400} ${i === 0 ? 58 : 24}px ${FONT}`; g.fillText(l, 128, 80 + i * (i === 0 ? 0 : 34) + (i ? 60 : 0)); });
      g.fillRect(28, 300, 200, 3);
      const id = g.getImageData(0, 0, 256, 360), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 60; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(id, 0, 0);
      g.globalAlpha = 0.5; g.fillStyle = '#000'; g.fillRect(0, 330 + r() * 20, 256, 40); g.fillRect(r() * 200, 0, 30, 25);
      return plane(c, w, h, x, y, z, ry);
    };
    // tags
    tag('OPPS', '#e8e6df', '#111', 3.6, 1.8, -4, 2.2, -11.97, 0, -0.06);
    tag('YN SZN', '#b3121b', '#0a0a0a', 4.2, 2.1, 0.5, 3.4, 11.97, Math.PI, 0.04);
    tag('SLIDE', '#0f0f0f', '#cfcfcf', 3.4, 1.7, -15.97, 2.4, 4.5, Math.PI / 2, -0.05);
    tag('RW', '#e8e6df', '#b3121b', 2.4, 1.2, 15.97, 4.2, -7, -Math.PI / 2, 0.08);
    tag('YN', '#b3121b', '#0a0a0a', 1.8, 0.9, -3, 1.6, 15.47, Math.PI, 0.1);
    tag('BAG', '#e8e6df', '#111', 2, 1, 9, 1.7, 15.47, Math.PI, -0.06);
    tag('NO OPPS', '#e8e6df', '#111', 2.4, 1.2, 23.97, 2, 1, -Math.PI / 2);
    // wheatpasted flyer walls
    const FL = [['RW', 'ARCHIVE', 'AW 03', 'NO PHONES'], ['NO OPPS', 'LIVE', 'THE WAREHOUSE', 'B.Y.O.B'], ['YN', 'WORLD TOUR', 'SOLD OUT'], ['STAY', 'SOLID', 'EST. 2026'], ['BAG', 'TALK', 'VOL. 2']];
    const cols = [['#e9e5da', '#111'], ['#111', '#e9e5da'], ['#a3121a', '#f2efe8'], ['#d9d4c6', '#a3121a']];
    for (let i = 0; i < 12; i++) { const [bg, fg] = cols[i % cols.length]; flyer(FL[i % FL.length], bg, fg, 0.62, 0.87, 5.2 + (i % 6) * 0.66, 1.9 + Math.floor(i / 6) * 0.9 + (r() - 0.5) * 0.06, -11.97, 0); }
    for (let i = 0; i < 6; i++) { const [bg, fg] = cols[(i + 1) % cols.length]; flyer(FL[(i + 2) % FL.length], bg, fg, 0.62, 0.87, 15.97, 1.9 + Math.floor(i / 3) * 0.9, 6 + (i % 3) * 0.66, -Math.PI / 2); }
    // cash stacks + duffel on the office desk
    const cash = new THREE.MeshStandardMaterial({ color: 0x5f7a52, roughness: 0.9 }), band = new THREE.MeshStandardMaterial({ color: 0xd8cfa8, roughness: 0.8 });
    for (let i = 0; i < 9; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.07), cash); st.position.set(19.5 + (i % 3) * 0.18, 0.79 + Math.floor(i / 3) * 0.05, 1.45 + (i % 2) * 0.09); st.rotation.y = (r() - 0.5) * 0.3; S.add(st);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.052, 0.072), band); b.position.copy(st.position); b.rotation.copy(st.rotation); S.add(b);
    }
    const duffel = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 4, 10), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.5 }));
    duffel.rotation.z = Math.PI / 2; duffel.position.set(20.6, 0.96, 1.7); S.add(duffel);
  }

  buildCar(cx, cz) {
    const S = this.scene;
    const paint = new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.45, metalness: 0.55 });
    const rust = new THREE.MeshStandardMaterial({ color: 0x3c2016, roughness: 0.9 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x0b1014, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.75 });
    const g = new THREE.Group(); g.position.set(cx, 0, cz);
    const part = (w, h, d, m, x, y, z, rz = 0, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.z = rz; b.rotation.x = rx; b.castShadow = this.gfxHigh; b.receiveShadow = true; g.add(b); return b; };
    part(4.5, 0.55, 1.85, paint, 0, 0.6, 0);
    part(2.1, 0.5, 1.6, paint, -0.35, 1.12, 0);
    part(0.05, 0.5, 1.55, glass, 0.78, 1.1, 0, 0.75);
    part(1.3, 0.04, 1.75, paint, 1.55, 1.4, 0, 1.0); // popped hood
    part(4.52, 0.12, 1.87, rust, 0, 0.36, 0);
    const wheelM = new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: 0.9 });
    for (const [x, z] of [[1.4, 0.85], [1.4, -0.85], [-1.45, 0.85], [-1.45, -0.85]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 16), wheelM); w.rotation.x = Math.PI / 2; w.position.set(x, 0.36, z); g.add(w); }
    S.add(g);
    g.updateMatrixWorld(true);
    g.traverse(o => { if (o.isMesh) this.solids.push(o); });
    this.colliders.push({ x0: cx - 2.3, x1: cx + 2.3, z0: cz - 1, z1: cz + 1, h: 1.4 });
  }

  // ---------------- collision
  collide(p, r = 0.35) {
    for (const c of this.colliders) {
      if (p.y > c.h - 0.05) continue;
      const nx = Math.max(c.x0, Math.min(p.x, c.x1)), nz = Math.max(c.z0, Math.min(p.z, c.z1));
      const dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
        else { // center inside box: push out along smallest axis
          const pen = [p.x - c.x0 + r, c.x1 - p.x + r, p.z - c.z0 + r, c.z1 - p.z + r], i = pen.indexOf(Math.min(...pen));
          if (i === 0) p.x = c.x0 - r; else if (i === 1) p.x = c.x1 + r; else if (i === 2) p.z = c.z0 - r; else p.z = c.z1 + r;
        }
      }
    }
    // keep inside walkable rects (nearest rect)
    let inside = false;
    for (const w of this.walkRects) if (p.x >= w[0] && p.x <= w[1] && p.z >= w[2] && p.z <= w[3]) { inside = true; break; }
    if (!inside) {
      let best = null, bd = 1e9;
      for (const w of this.walkRects) { const x = Math.max(w[0], Math.min(p.x, w[1])), z = Math.max(w[2], Math.min(p.z, w[3])); const d = (x - p.x) ** 2 + (z - p.z) ** 2; if (d < bd) { bd = d; best = [x, z]; } }
      p.x = best[0]; p.z = best[1];
    }
  }
  standHeight(x, z) { // standing on low boxes (crates/barriers) when jumping
    let h = 0;
    for (const c of this.colliders) if (c.h < 1.6 && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) h = Math.max(h, c.h);
    return h;
  }

  // ---------------- navigation grid for the CPU
  buildNav() {
    const cs = 0.5; this.nav = { cs, x0: -16, z0: -12, w: Math.ceil(40.5 / cs), h: Math.ceil(28 / cs) };
    const N = this.nav; N.block = new Uint8Array(N.w * N.h);
    for (let j = 0; j < N.h; j++) for (let i = 0; i < N.w; i++) {
      const x = N.x0 + (i + 0.5) * cs, z = N.z0 + (j + 0.5) * cs;
      let ok = false;
      for (const w of this.walkRects) if (x >= w[0] - 0.05 && x <= w[1] + 0.05 && z >= w[2] - 0.05 && z <= w[3] + 0.05) ok = true;
      if (ok) for (const c of this.colliders) if (x > c.x0 - 0.42 && x < c.x1 + 0.42 && z > c.z0 - 0.42 && z < c.z1 + 0.42) { ok = false; break; }
      N.block[j * N.w + i] = ok ? 0 : 1;
    }
  }
  cell(x, z) { const N = this.nav; return [Math.floor((x - N.x0) / N.cs), Math.floor((z - N.z0) / N.cs)]; }
  free(i, j) { const N = this.nav; return i >= 0 && j >= 0 && i < N.w && j < N.h && !N.block[j * N.w + i]; }
  nearestFree(i, j) {
    if (this.free(i, j)) return [i, j];
    for (let r = 1; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (this.free(i + di, j + dj)) return [i + di, j + dj];
    return [i, j];
  }
  path(ax, az, bx, bz) {
    const N = this.nav;
    let [si, sj] = this.nearestFree(...this.cell(ax, az)); let [ti, tj] = this.nearestFree(...this.cell(bx, bz));
    const W = N.w, start = sj * W + si, goal = tj * W + ti;
    const g = new Float32Array(W * N.h).fill(1e9), came = new Int32Array(W * N.h).fill(-1), closed = new Uint8Array(W * N.h);
    const heap = []; const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
    g[start] = 0; push(start, 0);
    let iter = 0;
    while (heap.length && iter++ < 6000) {
      const k = pop(); if (closed[k]) continue; closed[k] = 1;
      if (k === goal) break;
      const ci = k % W, cj = (k / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (!this.free(ni, nj)) continue;
        if (di && dj && (!this.free(ci + di, cj) || !this.free(ci, cj + dj))) continue;
        const nk = nj * W + ni, cost = g[k] + (di && dj ? 1.414 : 1);
        if (cost < g[nk]) { g[nk] = cost; came[nk] = k; push(nk, cost + Math.hypot(ni - ti, nj - tj)); }
      }
    }
    if (came[goal] < 0 && goal !== start) return null;
    const pts = []; for (let k = goal; k !== -1 && k !== start; k = came[k]) pts.push([N.x0 + (k % W + 0.5) * N.cs, N.z0 + (((k / W) | 0) + 0.5) * N.cs]);
    pts.reverse();
    // string-pull: drop points visible on the grid
    const out = []; let from = [ax, az];
    for (let i = 0; i < pts.length; i++) {
      const nxt = pts[i + 1];
      if (nxt && this.gridLOS(from, nxt)) continue;
      out.push(pts[i]); from = pts[i];
    }
    return out;
  }
  gridLOS(a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 0.25);
    for (let s = 1; s <= n; s++) { const t = s / n; const [i, j] = this.cell(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); if (!this.free(i, j)) return false; }
    return true;
  }

  update(dt, t) {
    for (const f of this.flicker) {
      f.t -= dt;
      if (f.t <= 0) { f.t = Math.random() < 0.15 ? 0.05 + Math.random() * 0.1 : 0.3 + Math.random() * 2; f.on = Math.random() > 0.25; }
      const k = f.on === false ? 0.08 : 1;
      f.light.intensity = f.base * k; f.mesh.material.emissiveIntensity = 2.2 * k;
    }
    const p = this.dust.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * 0.05; if (y > 6) y = 0; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t * 0.3 + i) * dt * 0.03); }
    p.needsUpdate = true;
  }
}
