import * as THREE from 'three';
import { A, createFighterModel, gunModel } from './assets.js';
import { sfxPlay } from './audio.js';

export const GUNS = {
  gen5:   { name: 'GEN 5', dmg: 24, mag: 15, reserve: 30, rate: 0.19, auto: false, spread: 0.012, reload: 1.3, pellets: 1, range: 60, knock: 0, sound: 'pistol', recoil: 0.012, long: false },
  switch: { name: 'GEN 5 SWITCH', dmg: 12, mag: 31, reserve: 62, rate: 0.05, auto: true, spread: 0.045, reload: 1.6, pellets: 1, range: 40, knock: 0, sound: 'smg', recoil: 0.006, long: false },
  draco:  { name: 'DRACO', dmg: 21, mag: 30, reserve: 60, rate: 0.1, auto: true, spread: 0.03, reload: 2.0, pellets: 1, range: 65, knock: 0, sound: 'rifle', recoil: 0.014, long: true },
  arp:    { name: 'ARP', dmg: 17, mag: 30, reserve: 60, rate: 0.085, auto: true, spread: 0.018, reload: 1.9, pellets: 1, range: 70, knock: 0, sound: 'rifle', recoil: 0.009, long: true },
  sawed:  { name: 'SAWED OFF', dmg: 12, mag: 2, reserve: 14, rate: 0.32, auto: false, spread: 0.09, reload: 1.7, pellets: 8, range: 18, knock: 5, sound: 'shotgun', recoil: 0.045, long: true },
};
export const PUNCHES = [
  { clip: 'Punch_Jab', dmg: 8, hit: 0.18, dur: 0.42, speed: 1.6, knock: 1.2 },
  { clip: 'Punch_Cross', dmg: 10, hit: 0.2, dur: 0.5, speed: 1.55, knock: 1.6 },
  { clip: 'Melee_Hook', dmg: 16, hit: 0.2, dur: 0.6, speed: 1.0, knock: 5 },
];

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

function rotateBoneWorld(bone, axis, angle) {
  bone.parent.getWorldQuaternion(_q2);
  bone.getWorldQuaternion(_q);
  const r = new THREE.Quaternion().setFromAxisAngle(axis, angle);
  _q.premultiply(r);
  bone.quaternion.copy(_q2.invert().multiply(_q));
}

export class Fighter {
  constructor(def, game, isBot = false) {
    this.def = def; this.game = game; this.isBot = isBot;
    const m = createFighterModel(def);
    this.model = m; this.root = m.root; this.bones = m.bones;
    m.bones.footL = m.inner.getObjectByName('foot_l'); m.bones.footR = m.inner.getObjectByName('foot_r');
    this.mixer = new THREE.AnimationMixer(m.inner);
    this.lowA = {}; this.upA = {}; this.fullA = {};
    this.maxHp = def.stats.hp;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.reset();
    this.mixer.addEventListener('finished', e => this.onFinished(e.action));
  }

  reset() {
    this.hp = this.maxHp; this.alive = true; this.yaw = 0; this.aimYaw = 0; this.aimPitch = 0;
    this.vel.set(0, 0, 0); this.onGround = true;
    this.state = 'normal'; this.stateT = 0;
    this.combo = 0; this.comboQueued = false; this.punchHitDone = true;
    this.fireCD = 0; this.weapon && this.dropWeaponModel();
    this.weapon = null;
    this.sig = 0; this.inv = 0; this.lastHitBy = null;
    this.input = {};
    this.stepT = 0;
    this.curLow = null; this.curUp = null; this.curFull = null; this.upOnce = null;
    this.mixer.stopAllAction();
    this.setLower('Idle_Loop', 1, 0); this.setUpper('loco', {}, 0);
    this.root.visible = true;
  }

  // ---------------------------------------------------------------- animation layers
  action(map, clips, name) { return map[name] || (map[name] = this.mixer.clipAction(clips[name])); }
  setLower(name, speed = 1, fade = 0.18) {
    if (this.curFull) return;
    const a = this.action(this.lowA, A.low, name);
    a.setEffectiveTimeScale(speed);
    if (this.curLow === name) return;
    if (this.curLow) this.lowA[this.curLow].fadeOut(fade);
    a.reset().setEffectiveWeight(1).fadeIn(fade).play();
    this.curLow = name;
  }
  setUpper(name, o = {}, fade = 0.15) {
    if (this.curFull) return;
    const clip = name === 'loco' ? this.curLow || 'Idle_Loop' : name;
    const key = name === 'loco' ? 'loco:' + clip : name;
    if (this.curUp === key && !o.once) return;
    const a = this.action(this.upA, A.up, clip);
    if (this.curUpAction && this.curUpAction !== a) this.curUpAction.fadeOut(fade);
    a.reset();
    a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = !!o.once;
    a.setEffectiveTimeScale(o.speed || 1).setEffectiveWeight(1);
    if (this.curUpAction !== a) a.fadeIn(fade);
    a.play();
    this.curUpAction = a; this.curUp = key; this.upOnce = o.once ? name : null;
  }
  playFull(name, o = {}) {
    const a = this.action(this.fullA, A.full, name);
    for (const k in this.lowA) this.lowA[k].fadeOut(0.15);
    for (const k in this.upA) this.upA[k].fadeOut(0.15);
    if (this.curFull && this.fullA[this.curFull] !== a) this.fullA[this.curFull].fadeOut(0.15);
    a.reset(); a.setLoop(o.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !o.loop;
    a.setEffectiveTimeScale(o.speed || 1).setEffectiveWeight(1).fadeIn(o.fade ?? 0.12).play();
    this.curFull = name; this.curLow = null; this.curUp = null; this.curUpAction = null;
  }
  clearFull() {
    if (!this.curFull) return;
    this.fullA[this.curFull].fadeOut(0.2);
    this.curFull = null;
    this.setLower('Idle_Loop'); this.setUpper('loco');
  }
  onFinished(action) {
    if (this.upOnce && action === this.curUpAction) { this.upOnce = null; this.curUp = null; this.pickUpperIdle(); }
  }
  pickUpperIdle() {
    if (this.curFull || this.upOnce) return;
    if (this.weapon && this.state !== 'reload') this.setUpper('Pistol_Idle_Loop');
    else this.setUpper('loco');
  }

  // ---------------------------------------------------------------- weapons
  giveWeapon(kind, mag, reserve) {
    if (this.weapon) this.dropWeaponModel();
    const g = GUNS[kind];
    const model = gunModel(kind);
    this.game.scene.add(model);
    this.weapon = { kind, g, mag: mag ?? g.mag, reserve: reserve ?? g.reserve, model };
    if (this.state === 'reload') this.state = 'normal';
    this.upOnce = null; this.curUp = null; this.pickUpperIdle();
  }
  dropWeaponModel() { if (this.weapon && this.weapon.model) this.weapon.model.removeFromParent(); }
  takeWeapon() { const w = this.weapon; if (!w) return null; this.dropWeaponModel(); this.weapon = null; this.upOnce = null; this.curUp = null; this.pickUpperIdle(); return w; }
  startReload() {
    const w = this.weapon; if (!w || w.mag >= w.g.mag || w.reserve <= 0 || this.state !== 'normal') return;
    this.state = 'reload'; this.stateT = w.g.reload;
    this.setUpper('Pistol_Reload', { once: true, speed: 1.67 / w.g.reload });
    if (!this.isBot || this.game.near(this)) sfxPlay.reload();
  }

  // ---------------------------------------------------------------- melee
  punch() {
    if (this.state === 'punch') { if (this.stateT < PUNCHES[this.combo].dur * 0.55) this.comboQueued = true; return; }
    if (this.state !== 'normal') return;
    this.combo = 0; this.startPunch();
  }
  startPunch() {
    const p = PUNCHES[this.combo];
    this.state = 'punch'; this.stateT = p.dur; this.punchHitDone = false; this.comboQueued = false;
    this.setUpper(p.clip, { once: true, speed: p.speed }, 0.06);
    sfxPlay.whiff();
  }

  // ---------------------------------------------------------------- damage
  hurt(amount, dir, heavy) {
    if (!this.alive) return;
    this.hp -= amount;
    if (this.hp <= 0) { this.hp = 0; return; }
    if (heavy) {
      this.state = 'stagger'; this.stateT = 0.6;
      this.vel.x += dir.x * 5; this.vel.z += dir.z * 5;
      this.playFull('Hit_Knockback', { speed: 1.3 });
    } else if (this.state === 'normal' || this.state === 'punch') {
      if (this.state === 'punch') { this.state = 'normal'; }
      this.setUpper(Math.random() < 0.5 ? 'Hit_Chest' : 'Hit_Head', { once: true, speed: 1.4 }, 0.05);
    }
  }
  die(dir, power = 3) {
    this.alive = false; this.state = 'dead';
    this.vel.x = dir.x * power; this.vel.z = dir.z * power; this.vel.y = power > 6 ? 4 : 1.5; this.onGround = false;
    this.playFull('Death01', { speed: 1.1, fade: 0.08 });
    if (this.weapon) this.game.dropGun(this, true);
  }

  // ---------------------------------------------------------------- per-frame
  update(dt) {
    const I = this.input, w = this.weapon;
    if (this.fireCD > 0) this.fireCD -= dt;
    if (this.inv > 0) this.inv -= dt;
    const alive = this.alive && this.state !== 'sig' && this.state !== 'sigVictim';
    // ---- states
    if (this.stateT > 0) this.stateT -= dt;
    if (this.state === 'punch') {
      const p = PUNCHES[this.combo];
      if (!this.punchHitDone && p.dur - this.stateT >= p.hit) { this.punchHitDone = true; this.game.meleeHit(this, p); }
      if (this.stateT <= 0) {
        if (this.comboQueued && this.combo < 2) { this.combo++; this.startPunch(); }
        else { this.state = 'normal'; this.combo = 0; this.upOnce = null; this.curUp = null; this.pickUpperIdle(); }
      }
    } else if (this.state === 'reload' && this.stateT <= 0) {
      if (w) { const need = w.g.mag - w.mag, take = Math.min(need, w.reserve); w.mag += take; w.reserve -= take; }
      this.state = 'normal'; this.upOnce = null; this.curUp = null; this.pickUpperIdle();
    } else if (this.state === 'stagger' && this.stateT <= 0) {
      this.state = 'normal'; this.clearFull();
    } else if (this.state === 'pickup' && this.stateT <= 0) { this.state = 'normal'; }

    // ---- movement
    let speed = 5.0 * this.def.stats.speed;
    if (I.sprint && !I.aim && this.state === 'normal') speed = 8.6 * this.def.stats.speed;
    if (I.aim) speed = 2.9;
    if (this.state === 'punch') speed *= 0.55;
    if (this.state === 'reload') speed *= 0.8;
    let mx = 0, mz = 0;
    if (alive && this.state !== 'stagger' && this.game.canMove) { mx = I.mx || 0; mz = I.mz || 0; }
    const len = Math.hypot(mx, mz); if (len > 1) { mx /= len; mz /= len; }
    const acc = this.onGround ? (I.sprint ? 12 : 18) : 4;
    this.vel.x += (mx * speed - this.vel.x) * Math.min(1, acc * dt);
    this.vel.z += (mz * speed - this.vel.z) * Math.min(1, acc * dt);
    if (alive && I.jump && this.onGround && this.state === 'normal' && this.game.canMove) { this.vel.y = 5.2; this.onGround = false; I.jump = false; }
    this.vel.y -= 15 * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.game.world.collide(this.pos, 0.33);
    const floor = this.alive ? this.game.world.standHeight(this.pos.x, this.pos.z) : 0;
    if (this.pos.y <= floor) { if (!this.onGround && this.vel.y < -4 && this.alive) sfxPlay.land(); this.pos.y = floor; this.vel.y = 0; this.onGround = true; }
    else if (this.pos.y > floor + 0.05) this.onGround = false;
    if (!this.alive && this.onGround) { this.vel.x *= 0.9; this.vel.z *= 0.9; }

    // ---- facing
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (alive) {
      const faceAim = w || I.aim || this.state === 'punch' || I.fireHeld;
      let target = this.yaw;
      if (faceAim) target = this.aimYaw;
      else if (hs > 0.4 && len > 0.1) target = Math.atan2(mx, mz);
      let d = target - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * (faceAim ? 18 : 11));
    }

    // ---- actions
    if (alive && this.game.canAct && this.state !== 'stagger') {
      if (I.punch) { I.punch = false; this.punch(); }
      if (I.reload) { I.reload = false; this.startReload(); }
      if (w && (I.fire || (I.fireHeld && w.g.auto)) && this.state === 'normal') {
        I.fire = false;
        if (w.mag <= 0) { if (this.fireCD <= 0) { sfxPlay.click(); this.fireCD = 0.3; } if (w.reserve > 0) this.startReload(); }
        else if (this.fireCD <= 0) {
          this.fireCD = w.g.rate; w.mag--;
          this.game.fireShot(this);
          this.setUpper('Pistol_Shoot', { once: true, speed: w.g.pellets > 1 ? 1.4 : 2.6 }, 0.03);
          if (w.mag <= 0 && w.reserve > 0) setTimeout(() => this.startReload(), 250);
        }
      } else if (!w && I.fire) { I.fire = false; this.punch(); }
    }
    I.fire = false;

    // ---- choose locomotion animation
    if (this.alive && !this.curFull) {
      if (!this.onGround) this.setLower('Jump_Loop');
      else if (hs < 0.35) this.setLower(w ? 'Pistol_Idle_Loop' : 'Idle_Loop');
      else {
        const f = this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw);
        const s = this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw);
        if (hs > 6.2) this.setLower('Sprint_Loop', Math.max(1, hs / 7.2));
        else if (Math.abs(f) >= Math.abs(s) * 0.8) this.setLower('Jog_Fwd_Loop', Math.sign(f || 1) * Math.max(0.6, hs / 4.6));
        else this.setLower('Walk_Loop', Math.max(0.8, hs / 1.9));
        this.stepT -= dt * hs;
        if (this.stepT <= 0) { this.stepT = 1.6; if (!this.isBot) sfxPlay.step(0.6); else if (this.game.near(this, 10)) sfxPlay.step(0.3); }
      }
      if (!this.upOnce) {
        if (w && this.state !== 'reload') this.setUpper('Pistol_Idle_Loop');
        else this.setUpper('loco');
      }
    }
    this.mixer.update(dt);
    // keep the upper "loco" layer in step with the legs
    if (this.curUp && this.curUp.startsWith('loco:') && this.curLow && this.lowA[this.curLow]) this.curUpAction.time = this.lowA[this.curLow].time;

    // ---- place model
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.root.updateMatrixWorld(true);
    // aim pitch bends the spine
    if (this.alive && !this.curFull && (w || I.aim)) {
      const right = _v.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const p = THREE.MathUtils.clamp(this.aimPitch, -1.1, 1.1);
      rotateBoneWorld(this.bones.spine2, right, -p * 0.45);
      this.bones.spine2.updateMatrixWorld(true);
      rotateBoneWorld(this.bones.spine3, right, -p * 0.45);
      this.root.updateMatrixWorld(true);
    }
    this.placeGun();
  }

  aimDir(out = new THREE.Vector3()) {
    const cp = Math.cos(this.aimPitch);
    return out.set(Math.sin(this.aimYaw) * cp, Math.sin(this.aimPitch), Math.cos(this.aimYaw) * cp);
  }
  placeGun() {
    const w = this.weapon; if (!w) return;
    const m = w.model;
    this.bones.handR.getWorldPosition(m.position);
    let dir = this.aimDir(_v2);
    if (!this.alive) { m.visible = false; return; }
    m.visible = this.root.visible;
    if (this.state === 'reload') dir.set(Math.sin(this.yaw), -0.5, Math.cos(this.yaw)).normalize();
    else if (this.input.sprint && !this.input.aim && Math.hypot(this.vel.x, this.vel.z) > 6) dir.set(Math.sin(this.yaw) * 0.6, -0.8, Math.cos(this.yaw) * 0.6);
    if (w.g.long) m.position.addScaledVector(dir, 0.08);
    m.lookAt(_v.copy(m.position).add(dir));
  }
  muzzle(out = new THREE.Vector3()) {
    const w = this.weapon; if (!w) return this.headPos(out);
    return w.model.localToWorld(out.copy(w.model.userData.muzzle));
  }
  headPos(out = new THREE.Vector3()) {
    this.bones.head.getWorldPosition(out); this.bones.neck.getWorldPosition(_v);
    const d = out.clone().sub(_v).normalize();
    return out.addScaledVector(d, 0.09);
  }
  chestPos(out = new THREE.Vector3()) { return this.bones.spine3.getWorldPosition(out); }

  // sphere hitboxes, returns {t, head}
  rayHit(o, d, max = 100) {
    if (!this.alive) return null;
    const S = this._spheres || (this._spheres = Array.from({ length: 9 }, () => ({ c: new THREE.Vector3(), r: 0 })));
    const b = this.bones, P = (bone, s, r) => { bone.getWorldPosition(s.c); s.r = r; };
    this.headPos(S[0].c); S[0].r = 0.14;
    P(b.spine3, S[1], 0.25); P(b.spine1, S[2], 0.23); P(b.pelvis, S[3], 0.21);
    const mid = (a, c, s, r) => { a.getWorldPosition(s.c); c.getWorldPosition(_v); s.c.add(_v).multiplyScalar(0.5); s.r = r; };
    mid(b.thighL, b.calfL, S[4], 0.13); mid(b.thighR, b.calfR, S[5], 0.13);
    mid(b.calfL, b.footL, S[6], 0.11); mid(b.calfR, b.footR, S[7], 0.11);
    S[8].c.copy(S[1].c).lerp(S[0].c, 0.5); S[8].r = 0.13;
    let best = null;
    for (let i = 0; i < S.length; i++) {
      const s = S[i]; _v.subVectors(o, s.c);
      const bq = _v.dot(d), c = _v.lengthSq() - s.r * s.r, disc = bq * bq - c;
      if (disc < 0) continue;
      const t = -bq - Math.sqrt(disc);
      if (t > 0 && t < max && (!best || t < best.t)) best = { t, head: i === 0 };
    }
    return best;
  }
}
