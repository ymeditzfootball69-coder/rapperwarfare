import * as THREE from 'three';
import { A, loadAssets, createFighterModel } from './assets.js';
import { World } from './world.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { ROSTER } from './roster.js';
import { load as loadSave, S as SAVE } from './save.js';
import { initAudio, setVolumes } from './audio.js';

const ui = new UI();
window.addEventListener('error', e => { const t = document.getElementById('loadTxt'); if (t && ui.screen === 'loading') t.textContent = 'ERROR: ' + e.message; });

async function boot() {
  loadSave();
  setVolumes(SAVE.settings.vol, SAVE.settings.mus);
  const high = SAVE.settings.gfx >= 1;
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: high, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 1.5 : 1));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = high; renderer.shadowMap.type = THREE.PCFShadowMap;

  ui.loading(0.05, 'PULLING UP');
  await loadAssets(p => ui.loading(0.05 + p * 0.55));
  ui.loading(0.62, 'TAGGING THE WAREHOUSE');
  try { await document.fonts.load('600 80px Oswald'); } catch (e) { /* fallback font */ }
  await frame();
  const world = new World(high);
  ui.loading(0.7, 'DRESSING THE GANG');
  await frame();
  await makePortraits(renderer, p => ui.loading(0.7 + p * 0.28));

  const game = new Game(renderer, world, ui);
  ui.attach(game);
  window.__RW = { game, ui, world, A, SAVE };

  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); game.camera.aspect = innerWidth / innerHeight; game.camera.updateProjectionMatrix(); });
  addEventListener('pointerdown', () => initAudio(), { once: false });
  addEventListener('keydown', () => initAudio());

  ui.openMenu();
  // compile shaders up front so the first frames don't hitch
  renderer.compile(world.scene, game.camera);

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    try { game.update(dt); } catch (e) { console.error(e); }
    renderer.render(world.scene, game.camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

const frame = () => new Promise(r => requestAnimationFrame(() => r()));

async function makePortraits(renderer, progress) {
  const W = 240, H = 270;
  const rt = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace });
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0c0c0c);
  scene.add(new THREE.HemisphereLight(0xbfc6d0, 0x201810, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.6); key.position.set(1.5, 3, 2.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xaabbff, 1.5); rim.position.set(-2, 2, -2); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.05, 20);
  const head = A.head.c;
  cam.position.set(0.32, head.y - 0.05, 1.55); cam.lookAt(0, head.y - 0.2, 0);
  const buf = new Uint8Array(W * H * 4);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  for (let i = 0; i < ROSTER.length; i++) {
    const def = ROSTER[i];
    const m = createFighterModel(def);
    const mixer = new THREE.AnimationMixer(m.inner);
    mixer.clipAction(A.full['Idle_FoldArms_Loop'] || A.full['Idle_Loop']).play(); mixer.update(0.6 + i * 0.1);
    m.root.rotation.y = 0.25;
    scene.add(m.root);
    renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
    const id = g.createImageData(W, H);
    for (let y = 0; y < H; y++) id.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    g.putImageData(id, 0, 0);
    // grain + vignette for the photo look
    const gr = g.createRadialGradient(W / 2, H * 0.4, H * 0.2, W / 2, H / 2, H * 0.75); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.7)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    ui.portraits[def.id] = c.toDataURL('image/jpeg', 0.86);
    scene.remove(m.root);
    progress((i + 1) / ROSTER.length);
    await frame();
  }
  rt.dispose();
}

boot().catch(e => { console.error(e); document.getElementById('loadTxt').textContent = 'COULD NOT LOAD: ' + e.message; });
