import * as THREE from 'three';
import { Fighter, GUNS } from './fighter.js';
import { Bot } from './bot.js';
import { gunModel } from './assets.js';
import { sfxPlay, setMusicMode, silence } from './audio.js';
import { S as SAVE, save, addMoney, bumpMission, per } from './save.js';
import { ROSTER } from './roster.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const KINDS = ['gen5', 'gen5', 'switch', 'draco', 'arp', 'sawed'];
const WIN_ROUNDS = 3, ROUND_TIME = 60;

export class Game {
  constructor(renderer, world, ui) {
    this.renderer = renderer; this.world = world; this.scene = world.scene; this.ui = ui;
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 220);
    this.mode = 'menu'; this.paused = false;
    this.fighters = []; this.pickups = []; this.fx = []; this.decals = []; this.targets = []; this.nums = []; this.shotId = 0;
    this.camYaw = 0; this.camPitch = 0; this.aimK = 0; this.shake = 0; this.fp = false; this.timeScale = 1; this.slowT = 0;
    this.keys = {}; this.mouse = { l: false, r: false }; this.locked = false; this.lockFailed = false;
    this.ray = new THREE.Raycaster();
    this.canMove = true; this.canAct = true;
    this.menuFighter = null;
    this.muzzleLight = new THREE.PointLight(0xffc890, 0, 7, 2); this.scene.add(this.muzzleLight);
    this.sigLight = new THREE.PointLight(0xff0000, 0, 14, 1.5); this.scene.add(this.sigLight);
    this.tracerMat = new THREE.LineBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: 0.9 });
    this.bindInput();
  }

  // ================================================================= input
  bindInput() {
    const cv = this.renderer.domElement;
    addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (!this.inPlay()) return;
      if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
      const I = this.player && this.player.input; if (!I) return;
      if (e.repeat) return;
      if (e.code === 'Space') I.jump = true;
      if (e.code === 'KeyF') I.punch = true;
      if (e.code === 'KeyE') I.interact = true;
      if (e.code === 'KeyR') I.reload = true;
      if (e.code === 'KeyB') I.drop = true;
      if (e.code === 'KeyQ') I.sig = true;
      if (e.code === 'KeyV') { this.fp = !this.fp; this.setFP(this.fp); }
      if (e.code === 'Escape' && !this.locked) this.togglePause(!this.paused);
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; this.mouse.l = this.mouse.r = false; });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('mousedown', e => {
      if (!this.inPlay() || this.paused) return;
      if (!this.locked && !this.lockFailed) { this.requestLock(); if (e.button === 0) return; }
      if (e.button === 0) { this.mouse.l = true; if (this.player) this.player.input.fire = true; }
      if (e.button === 2) this.mouse.r = true;
    });
    addEventListener('mouseup', e => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; });
    addEventListener('mousemove', e => {
      if (!this.inPlay() || this.paused) return;
      if (!this.locked && !this.lockFailed) return;
      const s = 0.0022 * SAVE.settings.sens * (this.aimK > 0.5 ? 0.6 : 1);
      this.camYaw -= e.movementX * s;
      this.camPitch -= e.movementY * s * (SAVE.settings.inv ? -1 : 1);
      this.camPitch = THREE.MathUtils.clamp(this.camPitch, -1.15, 1.2);
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === cv;
      this.ui.lockHint(!this.locked && this.inPlay() && !this.lockFailed);
      if (!this.locked && this.inPlay() && !this.paused && !this.lockFailed && this.roundState !== 'over') this.togglePause(true);
    });
    document.addEventListener('pointerlockerror', () => { this.lockFailed = true; this.ui.lockHint(false); });
  }
  requestLock() {
    try { const p = this.renderer.domElement.requestPointerLock(); if (p && p.catch) p.catch(() => { this.lockFailed = true; this.ui.lockHint(false); }); }
    catch (e) { this.lockFailed = true; this.ui.lockHint(false); }
  }
  inPlay() { return this.mode === 'match' || this.mode === 'range'; }
  togglePause(on) {
    if (!this.inPlay()) return;
    this.paused = on; this.ui.showPause(on); if (on) this.ui.lockHint(false);
    if (!on && !this.lockFailed) this.requestLock();
    if (on) { this.mouse.l = this.mouse.r = false; }
  }
  readPlayerInput() {
    const p = this.player; if (!p) return;
    const I = p.input, k = this.keys;
    const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const r = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    const y = this.camYaw;
    I.mx = Math.sin(y) * f - Math.cos(y) * r;
    I.mz = Math.cos(y) * f + Math.sin(y) * r;
    I.sprint = !!(k.ShiftLeft || k.ShiftRight) && f > 0;
    I.aim = this.mouse.r && !!p.weapon;
    I.fireHeld = this.mouse.l;
    p.aimYaw = this.camYaw; p.aimPitch = this.camPitch;
  }

  // ================================================================= menu / preview scene
  showMenuScene(def) {
    this.clearMatch();
    this.mode = 'menu';
    if (this.menuFighter) { this.menuFighter.root.removeFromParent(); this.menuFighter = null; }
    const f = new Fighter(def, this, false);
    f.pos.set(-1, 0, 4); f.yaw = Math.PI * 0.1; f.input = {};
    this.scene.add(f.root);
    this.menuFighter = f;
    setMusicMode('menu');
  }

  // ================================================================= match lifecycle
  clearMatch() {
    for (const f of this.fighters) { f.dropWeaponModel(); f.root.removeFromParent(); }
    this.fighters = []; this.player = null; this.bot = null;
    for (const p of this.pickups) p.model.removeFromParent(); this.pickups = [];
    for (const t of this.targets) t.group.removeFromParent(); this.targets = [];
    for (const e of this.fx) e.obj && e.obj.removeFromParent(); this.fx = [];
    for (const d of this.decals) d.removeFromParent(); this.decals = [];
    this.restoreLights();
    if (this.menuFighter) { this.menuFighter.root.removeFromParent(); this.menuFighter = null; }
    this.paused = false; this.ui.showPause(false);
    this.setFP(false); this.clearNums();
  }

  startMatch(def, botDef, diff) {
    this.clearMatch();
    this.mode = 'match'; this.lockFailed = this.lockFailed && true;
    this.player = new Fighter(def, this, false);
    this.botF = new Fighter(botDef, this, true);
    this.bot = new Bot(this.botF, this, diff);
    this.fighters = [this.player, this.botF];
    for (const f of this.fighters) this.scene.add(f.root);
    this.wins = [0, 0]; this.round = 0;
    this.M = { money: 0, kills: 0, deaths: 0, heads: 0, sigs: 0, dmg: 0, shots: 0, hits: 0, streak: 0, first: false, lines: [] };
    this.newRound();
    setMusicMode('fight');
    this.ui.showHud(true, false);
    if (!this.lockFailed) this.requestLock();
  }

  newRound() {
    this.round++;
    for (const p of this.pickups) p.model.removeFromParent(); this.pickups = [];
    for (const d of this.decals) d.removeFromParent(); this.decals = [];
    const pair = this.world.spawns[Math.floor(Math.random() * this.world.spawns.length)];
    const flip = Math.random() < 0.5;
    this.fighters.forEach((f, i) => {
      const sp = pair[(i + (flip ? 1 : 0)) % 2];
      const sig = f.sig; f.reset(); f.sig = Math.min(99, sig);
      f.pos.set(sp[0], 0, sp[1]);
    });
    const [p, b] = this.fighters;
    p.yaw = Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z); b.yaw = p.yaw + Math.PI;
    this.camYaw = p.yaw; this.camPitch = -0.08;
    this.bot.reset(); this.bot.aimYaw = b.yaw;
    const spots = this.world.gunSpots.slice().sort(() => Math.random() - 0.5).slice(0, 6);
    spots.forEach((s, i) => this.spawnPickup(KINDS[i % KINDS.length], _v.set(s[0], 0, s[1])));
    this.roundState = 'countdown'; this.stateT = 3.2; this.timer = ROUND_TIME;
    this.canMove = false; this.canAct = false;
    this.restoreLights();
    this.lastBeep = 4;
  }

  spawnPickup(kind, pos, mag, reserve) {
    const g = GUNS[kind];
    const model = gunModel(kind);
    const holder = new THREE.Group(); holder.add(model); model.rotation.set(0, 0, Math.PI / 2); model.scale.setScalar(1.25);
    holder.position.copy(pos); holder.position.y = 0.06;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.47, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = -0.05; holder.add(ring);
    this.scene.add(holder);
    const p = { kind, mag: mag ?? g.mag, reserve: reserve ?? g.reserve, pos: holder.position, model: holder, ring, t: Math.random() * 6 };
    this.pickups.push(p);
    return p;
  }
  nearestPickup(pos, max = 99) {
    let best = null, bd = max;
    for (const p of this.pickups) { const d = Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  interact(f) {
    const p = this.nearestPickup(f.pos, 1.4);
    if (!p || f.state !== 'normal') return;
    const old = f.weapon ? f.takeWeapon() : null;
    f.giveWeapon(p.kind, p.mag, p.reserve);
    p.model.removeFromParent(); this.pickups.splice(this.pickups.indexOf(p), 1);
    if (old) this.spawnPickup(old.kind, f.pos, old.mag, old.reserve);
    if (!f.isBot || this.near(f, 12)) sfxPlay.pickup();
  }
  dropGun(f, death = false) {
    const w = f.takeWeapon(); if (!w) return;
    if (w.mag + w.reserve > 0 || death) this.spawnPickup(w.kind, _v.copy(f.pos).add(_v2.set(Math.random() - 0.5, 0, Math.random() - 0.5)), w.mag, w.reserve);
  }
  opponentOf(f) { return this.fighters.find(o => o !== f) || null; }
  near(f, d = 14) { return this.camera.position.distanceTo(f.pos) < d; }
  lineClear(a, b) {
    _v3.subVectors(b, a); const d = _v3.length(); _v3.divideScalar(d);
    this.ray.set(a, _v3); this.ray.far = d;
    return this.ray.intersectObjects(this.world.solids, false).length === 0;
  }

  // ================================================================= combat
  fireShot(f) {
    const w = f.weapon, g = w.g, from = f.muzzle(new THREE.Vector3());
    this.shotId++;
    const target = f.aimPoint || _v.copy(from).add(f.aimDir(_v2).multiplyScalar(30));
    const base = _v2.subVectors(target, from).normalize().clone();
    const moving = Math.hypot(f.vel.x, f.vel.z) > 1;
    const spread = g.spread * (f.input.aim ? 0.45 : 1) * (moving ? 1.5 : 1) * (f.onGround ? 1 : 2);
    const opp = this.opponentOf(f);
    let hitAny = false, headAny = false;
    for (let i = 0; i < g.pellets; i++) {
      const d = base.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2 * spread, (Math.random() - 0.5) * 2 * spread, (Math.random() - 0.5) * 2 * spread)).normalize();
      this.ray.set(from, d); this.ray.far = g.range;
      const wh = this.ray.intersectObjects(this.world.solids, false)[0];
      let end = wh ? wh.point.clone() : from.clone().addScaledVector(d, g.range);
      let hitT = null;
      if (this.mode === 'range') {
        hitT = this.targetHit(from, d, wh ? wh.distance : g.range);
        if (hitT) { end = from.clone().addScaledVector(d, hitT.t); hitAny = true; headAny = headAny || hitT.head; if (!f.isBot) this.dmgNumber(end, g.dmg * (hitT.head ? 2 : 1), hitT.head ? 'head' : ''); }
      } else if (opp) {
        const oh = opp.rayHit(from, d, wh ? wh.distance : g.range);
        if (oh) {
          end = from.clone().addScaledVector(d, oh.t);
          const fall = g.pellets > 1 ? THREE.MathUtils.clamp(1.25 - oh.t / g.range, 0.3, 1) : 1;
          this.damage(opp, g.dmg * (oh.head ? 2 : 1) * fall, f, { head: oh.head, dir: d, knock: g.knock * fall, kind: w.kind, point: end });
          hitAny = true; headAny = headAny || oh.head;
          this.blood(end, d, oh.head ? 14 : 8);
        }
      }
      if (!hitT && end && wh && (!hitAny || g.pellets > 1)) { if (end.distanceTo(wh.point) < 0.01) { this.sparkFx(wh.point, wh.face ? wh.face.normal : null, wh.object); } }
      this.tracer(from, end);
    }
    // muzzle flash
    this.muzzleLight.position.copy(from); this.muzzleLight.intensity = 6; this.muzzleT = 0.05;
    this.flashFx(from);
    const vol = f.isBot ? Math.max(0.2, 1 - this.camera.position.distanceTo(from) / 40) : 1;
    sfxPlay.shot(g.sound, vol);
    if (!f.isBot) {
      this.shake = Math.max(this.shake, g.pellets > 1 ? 0.14 : g.auto ? 0.035 : 0.05);
      this.camPitch += g.recoil;
      this.camYaw += (Math.random() - 0.5) * 0.006;
      if (this.M) { this.M.shots++; if (hitAny) this.M.hits++; }
      if (hitAny) { this.ui.hitmark(headAny); headAny ? sfxPlay.head() : sfxPlay.hitmark(); }
      if (this.mode === 'range') this.rangeShot(hitAny, headAny);
    }
  }

  meleeHit(f, p) {
    const o = this.opponentOf(f);
    if (this.mode === 'range') { this.rangeMelee(f, p); return; }
    if (!o || !o.alive) return;
    const dx = o.pos.x - f.pos.x, dz = o.pos.z - f.pos.z, d = Math.hypot(dx, dz);
    if (d > 1.55 || Math.abs(o.pos.y - f.pos.y) > 1) return;
    let a = Math.atan2(dx, dz) - f.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(a) > 1.2) return;
    const dir = new THREE.Vector3(dx / d, 0, dz / d);
    this.damage(o, p.dmg * f.def.stats.punch, f, { dir, knock: p.knock, melee: true, heavy: p.knock > 3, point: o.headPos(new THREE.Vector3()).add(new THREE.Vector3(0, -0.2, 0)) });
    sfxPlay.punch(p.knock > 3, f.isBot ? 0.8 : 1);
    this.blood(o.headPos(_v), dir, 5);
    if (!f.isBot) { this.ui.hitmark(false); this.shake = Math.max(this.shake, p.knock > 3 ? 0.1 : 0.05); }
    else this.shake = Math.max(this.shake, 0.08);
  }

  damage(v, amt, att, o = {}) {
    if (!v.alive || this.roundState !== 'live') return;
    if (att.isBot) amt *= [0.5, 0.75, 0.95][SAVE.settings.diff] ?? 0.75;
    amt = Math.round(amt);
    const heavy = o.heavy || o.knock > 3.5;
    if (!att.isBot && !o.sig) this.dmgNumber(o.point || v.chestPos(new THREE.Vector3()), amt, (o.head ? 'head' : o.melee ? 'melee' : '') + (v.hp - amt <= 0 ? ' kill' : ''));
    v.hurt(amt, o.dir || _v.set(0, 0, 1), heavy && v.hp - amt > 0);
    att.sig = Math.min(100, att.sig + amt * 0.8);
    v.sig = Math.min(100, v.sig + amt * 0.2);
    if (o.knock && v.hp > 0) { v.vel.x += o.dir.x * o.knock * 0.6; v.vel.z += o.dir.z * o.knock * 0.6; }
    if (!att.isBot && this.M) {
      this.M.dmg += amt; SAVE.stats.dmg += amt; bumpMission('dmg', amt);
      if (o.head) { this.M.heads++; SAVE.stats.heads++; bumpMission('heads'); }
    }
    if (!v.isBot) { this.ui.damageFlash(); sfxPlay.hurt(); this.shake = Math.max(this.shake, 0.06); }
    if (v.hp <= 0) this.kill(v, att, o);
  }

  kill(v, att, o = {}) {
    v.die(o.dir || new THREE.Vector3(0, 0, 1), o.sig ? 9 : o.knock ? 5 : 2.5);
    this.roundState = 'ko'; this.stateT = o.sig ? 4.2 : 3.6; this.canAct = false;
    this.slow(0.3, 0.9);
    sfxPlay.ko();
    const pi = att === this.player ? 0 : 1;
    this.wins[pi]++;
    this.ui.feed(`${att.def.name} <small>[${o.sig ? att.def.sig.name : o.melee ? 'HANDS' : (att.weapon ? att.weapon.g.name : 'HANDS')}]</small> ${v.def.name}${v.isBot ? ' <small>CPU</small>' : ''}`);
    const score = () => this.wins[0] > this.wins[1] ? `YOU UP ${this.wins[0]}-${this.wins[1]}` : this.wins[0] < this.wins[1] ? `THEY UP ${this.wins[1]}-${this.wins[0]}` : `TIED ${this.wins[0]}-${this.wins[1]}`;
    let msg = `<span class="red">OPP GOT YOU</span>SMOKED<small>${score()}</small>`;
    if (pi === 0) {
      const M = this.M; let money = 125, red = '';
      M.kills++; SAVE.stats.kills++; per(att.def.id).kills++; bumpMission('kills');
      if (!M.first) { M.first = true; money += 50; red = 'FIRST OPP DOWN'; M.lines.push('FIRST OPP DOWN +$50'); }
      if (o.head) { money += 25; red = red || 'HEADSHOT'; M.lines.push('HEADSHOT KILL +$25'); }
      if (o.melee) { SAVE.stats.punchko++; bumpMission('punchko'); red = red || 'HANDS DIFF'; }
      if (o.sig) { money += 125; M.sigs++; SAVE.stats.sigs++; bumpMission('sigs'); red = 'SIGNATURE'; M.lines.push('SIGNATURE +$125'); }
      M.streak++; if (M.streak > 1) { money += 25 * M.streak; M.lines.push(`STREAK ${M.streak} +$${25 * M.streak}`); }
      M.money += money; addMoney(money);
      msg = `<span class="red">${red || 'OPP DOWN'}</span>SMOKED<small>${score()}</small>`;
      this.ui.moneyPop(`+$${money}`); sfxPlay.money();
    } else {
      this.M.deaths++; SAVE.stats.deaths++; this.M.streak = 0;
    }
    this.ui.center(msg, 3);
    save();
  }

  slow(scale, dur) { this.timeScale = scale; this.slowT = dur; }

  // ================================================================= signature finishers
  trySignature(f) {
    const o = this.opponentOf(f);
    if (f.sig < 100 || !o || !o.alive || this.roundState !== 'live' || f.state !== 'normal') return;
    if (f.pos.distanceTo(o.pos) > 3 || !this.lineClear(f.headPos(_v), o.chestPos(_v2))) return;
    const dir = _v.subVectors(o.pos, f.pos).setY(0).normalize();
    f.pos.copy(o.pos).addScaledVector(dir, -1.15);
    f.yaw = Math.atan2(dir.x, dir.z); o.yaw = f.yaw + Math.PI;
    f.vel.set(0, 0, 0); o.vel.set(0, 0, 0);
    f.state = 'sig'; o.state = 'sigVictim'; f.sig = 0;
    const sig = f.def.sig;
    if (f.weapon) f.weapon.model.visible = false;
    f.playFull(sig.clip, { speed: 1 });
    o.playFull('Idle_Loop', { loop: true });
    const dur = f.fullA[sig.clip].getClip().duration;
    this.sig = { f, o, t: 0, impact: dur * sig.impact, done: false, fx: sig.fx, dir: dir.clone(), dur };
    this.roundState = 'sig'; this.canMove = false; this.canAct = false;
    this.ui.finisher(sig.name, true);
    sfxPlay.whoosh();
    if (sig.fx === 'bassdrop') silence(1.2);
    if (sig.fx === 'bloodmoon') { sfxPlay.screech(); this.dimLights(0xff1010, 0.15); }
    if (sig.fx === 'dark') this.dimLights(0x000000, 0.05);
  }
  updateSignature(dt) {
    const s = this.sig; s.t += dt;
    const { f, o } = s;
    if (!s.done && s.t >= s.impact) {
      s.done = true;
      this.slow(0.25, 0.7);
      this.shake = 0.35;
      o.playFull('Hit_Knockback', { speed: 0.8 });
      const at = o.chestPos(new THREE.Vector3());
      this.blood(at, s.dir, 30);
      this.sigFx(s.fx, at, f);
      setTimeout(() => {
        if (!o.alive) return;
        o.state = 'normal'; this.roundState = 'live';
        this.damage(o, 999, f, { sig: true, dir: s.dir, knock: 8 });
      }, 260);
      sfxPlay.impact();
    }
    if (s.t > s.impact + 2.4) { this.sig = null; this.ui.finisher('', false); f.state = 'normal'; f.clearFull(); if (f.weapon) f.weapon.model.visible = true; }
  }
  sigFx(kind, at, f) {
    const red = 0xb3121b;
    if (kind === 'bloodmoon') { this.ring(at, red, 4); this.bats(f.pos, at); this.sigLight.color.set(0xff0000); this.sigLight.position.copy(at); this.sigLight.intensity = 40; }
    if (kind === 'mosh') { for (let i = 0; i < 3; i++) setTimeout(() => this.ring(_v.copy(f.pos).setY(0.05), i % 2 ? red : 0xffffff, 7, true), i * 90); this.dust(f.pos, 40); }
    if (kind === 'glitch') { this.ui.cssFx('glitch', 1400); sfxPlay.glitch(); this.burst(at, [0xffffff, red], 50, 'pixel'); }
    if (kind === 'bassdrop') { sfxPlay.bassDrop(); this.dimLights(0x000000, 0); this.ui.cssFx('flash', 300); for (let i = 0; i < 5; i++) setTimeout(() => this.ring(at, i % 2 ? red : 0xffffff, 9, false), i * 70); }
    if (kind === 'feathers') { this.burst(at, [0x050505, 0x151515], 60, 'feather'); this.ring(at, 0x111111, 4); }
    if (kind === 'dark') { this.ui.cssFx('flashred', 400); this.burst(at, [red], 40, 'blood'); }
    if (kind === 'void') { this.ui.cssFx('invert', 600); this.ring(_v.copy(at).setY(0.05), 0xffffff, 8, true); this.dust(at, 30); }
    if (kind === 'white') { this.ui.cssFx('flash', 700); this.burst(at, [0xffffff, 0xdddddd], 50, 'pixel'); }
    if (kind === 'fire') { this.burst(at, [0xff6a10, 0xffb040, 0xb3121b], 70, 'ember'); this.sigLight.color.set(0xff6a10); this.sigLight.position.copy(at); this.sigLight.intensity = 50; }
  }

  // ================================================================= effects
  tracer(a, b) {
    const g = new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]);
    const l = new THREE.Line(g, this.tracerMat.clone()); this.scene.add(l);
    this.fx.push({ obj: l, t: 0.06, max: 0.06, type: 'fade' });
  }
  flashFx(p) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true }));
    m.position.copy(p); this.scene.add(m); this.fx.push({ obj: m, t: 0.05, max: 0.05, type: 'fade' });
  }
  particle(pos, vel, color, size, life, grav = 9.8, kind = 'box') {
    const geo = kind === 'feather' ? new THREE.PlaneGeometry(size * 0.5, size * 2) : new THREE.BoxGeometry(size, size, size);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide }));
    m.position.copy(pos); this.scene.add(m);
    this.fx.push({ obj: m, vel: vel.clone(), t: life, max: life, type: 'part', grav, spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8) });
  }
  blood(p, dir, n) {
    for (let i = 0; i < n; i++) this.particle(p, new THREE.Vector3(dir.x * 2 + (Math.random() - 0.5) * 3, Math.random() * 2.5, dir.z * 2 + (Math.random() - 0.5) * 3), Math.random() < 0.3 ? 0x4a0004 : 0x9a0a10, 0.03 + Math.random() * 0.03, 0.6 + Math.random() * 0.5);
  }
  sparkFx(p, normal, obj) {
    const n = normal ? normal.clone().transformDirection(obj.matrixWorld) : new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 4; i++) this.particle(p, n.clone().multiplyScalar(2).add(new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3)), 0xffe2b0, 0.02, 0.2, 6);
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.035, 8), new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    d.position.copy(p).addScaledVector(n, 0.005); d.lookAt(_v.copy(d.position).add(n)); this.scene.add(d); this.decals.push(d);
    if (this.decals.length > 80) this.decals.shift().removeFromParent();
    if (Math.random() < 0.3) sfxPlay.ric(0.4);
  }
  dust(p, n) { for (let i = 0; i < n; i++) this.particle(_v.copy(p).setY(0.1), new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 2, (Math.random() - 0.5) * 8), 0x777777, 0.06 + Math.random() * 0.08, 0.8 + Math.random() * 0.6, 2); }
  burst(p, colors, n, kind) {
    for (let i = 0; i < n; i++) {
      const c = colors[i % colors.length];
      const v = new THREE.Vector3((Math.random() - 0.5) * 7, Math.random() * 5, (Math.random() - 0.5) * 7);
      this.particle(p, v, c, kind === 'pixel' ? 0.08 : kind === 'feather' ? 0.1 : 0.05, 1 + Math.random(), kind === 'ember' ? -1 : kind === 'feather' ? 1.5 : 6, kind === 'feather' ? 'feather' : 'box');
    }
  }
  ring(p, color, size, flat = true) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.position.copy(p); if (flat) m.rotation.x = -Math.PI / 2; else m.lookAt(this.camera.position);
    this.scene.add(m); this.fx.push({ obj: m, t: 0.7, max: 0.7, type: 'ring', size });
  }
  bats(from, to) {
    for (let i = 0; i < 28; i++) {
      const g = new THREE.Group();
      const wingM = new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.DoubleSide });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.1), wingM);
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.08), wingM); wl.position.x = 0.1;
      const wr = wl.clone(); wr.position.x = -0.1;
      g.add(body, wl, wr);
      g.position.copy(from).add(new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3));
      this.scene.add(g);
      const v = _v.subVectors(to, g.position).normalize().multiplyScalar(5 + Math.random() * 4).add(new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3));
      this.fx.push({ obj: g, vel: v.clone(), t: 1.6, max: 1.6, type: 'bat', wl, wr, ph: Math.random() * 6, grav: 0 });
    }
  }
  dimLights(color, k) {
    if (this.dimmed) return;
    this.dimmed = [];
    this.scene.traverse(o => { if (o.isLight && o !== this.sigLight && o !== this.muzzleLight) { this.dimmed.push([o, o.intensity]); o.intensity *= k; } });
    this.fogWas = this.scene.fog.color.getHex(); if (color) this.scene.fog.color.set(color);
  }
  restoreLights() {
    if (this.dimmed) { for (const [o, i] of this.dimmed) o.intensity = i; this.dimmed = null; this.scene.fog.color.set(this.fogWas); }
    this.sigLight.intensity = 0;
  }
  // floating damage numbers (pellets from one shot add up into one number)
  dmgNumber(pos, amt, cls = '') {
    amt = Math.round(amt); if (amt <= 0) return;
    const last = this.nums[this.nums.length - 1];
    if (last && last.shot === this.shotId && last.age < 0.05 && !cls.includes('melee')) {
      last.amt += amt; last.el.textContent = last.amt; if (cls) last.el.className = 'dn ' + cls; return;
    }
    const el = document.createElement('div'); el.className = 'dn ' + cls; el.textContent = amt;
    document.getElementById('dmgNums').appendChild(el);
    this.nums.push({ el, amt, shot: this.shotId, age: 0, pos: pos.clone(), dx: (Math.random() - 0.5) * 50 });
    if (this.nums.length > 24) this.nums.shift().el.remove();
  }
  updateNums(dt) {
    const v = new THREE.Vector3(), W = innerWidth, H = innerHeight;
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const n = this.nums[i]; n.age += dt;
      if (n.age > 0.95) { n.el.remove(); this.nums.splice(i, 1); continue; }
      v.copy(n.pos).project(this.camera);
      if (v.z > 1) { n.el.style.opacity = 0; continue; }
      const pop = n.age < 0.08 ? 1.5 - n.age * 6 : 1;
      const x = (v.x * 0.5 + 0.5) * W + n.dx * Math.min(1, n.age * 4), y = (-v.y * 0.5 + 0.5) * H - n.age * 70;
      n.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${pop.toFixed(2)})`;
      n.el.style.opacity = n.age > 0.6 ? (0.95 - n.age) / 0.35 : 1;
    }
  }
  clearNums() { for (const n of this.nums) n.el.remove(); this.nums = []; }

  updateFx(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const e = this.fx[i]; e.t -= dt;
      const k = Math.max(0, e.t / e.max);
      if (e.type === 'fade') e.obj.material.opacity = k;
      if (e.type === 'part' || e.type === 'bat') {
        e.vel.y -= (e.grav || 0) * dt; e.obj.position.addScaledVector(e.vel, dt);
        if (e.obj.position.y < 0.01 && e.grav > 0) { e.obj.position.y = 0.01; e.vel.multiplyScalar(0.3); }
        if (e.spin) { e.obj.rotation.x += e.spin.x * dt; e.obj.rotation.y += e.spin.y * dt; }
        if (e.type === 'bat') { const f = Math.sin((e.max - e.t) * 30 + e.ph); e.wl.rotation.z = f * 0.9; e.wr.rotation.z = -f * 0.9; e.obj.lookAt(_v.copy(e.obj.position).add(e.vel)); }
        else e.obj.material.opacity = Math.min(1, k * 2);
      }
      if (e.type === 'ring') { const s = 0.2 + (1 - k) * e.size; e.obj.scale.set(s, s, s); e.obj.material.opacity = k; }
      if (e.t <= 0) { e.obj.removeFromParent(); e.obj.traverse(o => { if (o.geometry) o.geometry.dispose(); }); this.fx.splice(i, 1); }
    }
    if (this.muzzleT > 0) { this.muzzleT -= dt; if (this.muzzleT <= 0) this.muzzleLight.intensity = 0; }
    if (this.sigLight.intensity > 0 && !this.sig) this.sigLight.intensity *= 0.97;
  }

  // ================================================================= gun range
  startRange(def) {
    this.clearMatch();
    this.mode = 'range';
    this.player = new Fighter(def, this, false);
    this.fighters = [this.player];
    this.scene.add(this.player.root);
    this.player.pos.set(-14.5, 0, 13.9); this.player.yaw = Math.PI / 2; this.camYaw = Math.PI / 2; this.camPitch = 0;
    this.canMove = true; this.canAct = true; this.roundState = 'live';
    Object.keys(GUNS).forEach((k, i) => this.spawnPickup(k, _v.set(-13.4 + i * 1.15, 0, 12.9), undefined, 9999));
    const tm = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.9 }), rm = new THREE.MeshStandardMaterial({ color: 0x8a1016, roughness: 0.8 });
    for (const [x, z, ry] of [[-6, 14.2, -Math.PI / 2], [0, 13.6, -Math.PI / 2], [6, 14.6, -Math.PI / 2], [13, 14, -Math.PI / 2], [-9, 9, Math.PI], [-3, 7, Math.PI], [5, 9, Math.PI], [12, 2, -Math.PI / 2]]) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
      const pivot = new THREE.Group(); g.add(pivot);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.03), tm); body.position.y = 1.0;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 16), tm); head.rotation.x = Math.PI / 2; head.position.y = 1.6;
      const bull = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.035, 16), rm); bull.rotation.x = Math.PI / 2; bull.position.y = 1.1;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), tm); post.position.y = 0.3;
      pivot.add(body, head, bull); g.add(post);
      this.scene.add(g);
      this.targets.push({ group: g, pivot, down: 0, ry });
    }
    this.R = { shots: 0, hits: 0, heads: 0, score: 0 };
    this.ui.showHud(true, true); this.ui.rangeScore(this.R);
    setMusicMode('fight');
    if (!this.lockFailed) this.requestLock();
  }
  targetHit(o, d, max, peek = false) {
    let best = null;
    for (const t of this.targets) {
      if (t.down > 0) continue;
      const g = t.group; g.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
      const lo = o.clone().applyMatrix4(inv), ld = d.clone().transformDirection(inv);
      if (Math.abs(ld.z) < 1e-4) continue;
      const tt = -lo.z / ld.z; if (tt <= 0 || tt > max) continue;
      const x = lo.x + ld.x * tt, y = lo.y + ld.y * tt;
      const head = Math.hypot(x, y - 1.6) < 0.14, bodyHit = Math.abs(x) < 0.28 && y > 0.57 && y < 1.43;
      if ((head || bodyHit) && (!best || tt < best.t)) best = { t: tt, head, target: t };
    }
    if (best && !peek) { best.target.down = 2; }
    return best;
  }
  rangeShot(hit, head) { const R = this.R; R.shots++; if (hit) { R.hits++; R.score += head ? 150 : 100; if (head) { R.heads++; bumpMission('heads'); SAVE.stats.heads++; } } this.ui.rangeScore(R); }
  rangeMelee() {}

  // ================================================================= frame
  update(rdt) {
    if (this.slowT > 0) { this.slowT -= rdt; if (this.slowT <= 0) this.timeScale = 1; }
    const dt = rdt * this.timeScale;
    this.world.update(rdt, performance.now() / 1000);
    if (this.mode === 'menu' || this.mode === 'select' || this.mode === 'vs') {
      const t = performance.now() / 1000;
      const f = this.menuFighter;
      if (this.camPreset === 'select') {
        if (f) { f.input = {}; f.pos.set(-1, 0, 4); f.yaw = -0.38; f.aimYaw = -0.38; f.aimPitch = -0.05; f.update(rdt); }
        this.camera.fov = 42; this.camera.updateProjectionMatrix();
        this.camera.position.set(-2.35 + Math.sin(t * 0.2) * 0.04, 1.2, 7.4);
        this.camera.lookAt(-2.35, 1.05, 4);
      } else {
        if (f) { f.input = {}; f.pos.set(-1, 0, 4); f.yaw = 0.3; f.update(rdt); }
        this.camera.fov = 55; this.camera.updateProjectionMatrix();
        this.camera.position.set(-0.1 + Math.sin(t * 0.1) * 0.3, 0.35, 6.1);
        this.camera.lookAt(-1.2, 0.75, 3.6);
      }
      this.world.scene.fog.density = 0.032;
      return;
    }
    if (this.mode === 'results' && this.player) {
      const p = this.player;
      for (const f of this.fighters) { f.input = {}; f.mixer.update(rdt); }
      this.updateFx(rdt);
      this.camera.position.set(p.pos.x + Math.sin(p.yaw) * 2.6, 1.35, p.pos.z + Math.cos(p.yaw) * 2.6);
      this.camera.lookAt(p.pos.x, 1.05, p.pos.z); this.camera.fov = 50; this.camera.updateProjectionMatrix();
      return;
    }
    if (!this.inPlay() || this.paused) { this.updateCamera(0); return; }
    this.readPlayerInput();
    // round state
    if (this.mode === 'match') this.updateRound(rdt);
    // interactions
    for (const f of this.fighters) {
      const I = f.input;
      if (I.interact) { I.interact = false; if (this.canAct && f.alive) this.interact(f); }
      if (I.drop) { I.drop = false; if (this.canAct && f.weapon && f.state === 'normal') this.dropGun(f); }
      if (I.sig) { I.sig = false; if (this.mode === 'match') this.trySignature(f); }
    }
    if (this.bot && this.roundState === 'live') this.bot.update(dt);
    // player aim point from camera center
    if (this.player) this.player.aimPoint = this.cameraAimPoint();
    for (const f of this.fighters) f.update(dt);
    if (this.mode === 'match' && this.player.alive && this.botF.alive) {
      // keep them from overlapping
      const a = this.player.pos, b = this.botF.pos, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d < 0.6 && d > 1e-4) { const k = (0.6 - d) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
    }
    if (this.sig) this.updateSignature(dt);
    for (const p of this.pickups) { p.t += rdt; p.model.children[0].rotation.y = p.t * 0.8; p.ring.material.opacity = 0.25 + Math.sin(p.t * 3) * 0.12; }
    for (const t of this.targets) if (t.down > 0) { t.down -= dt; t.pivot.rotation.x = THREE.MathUtils.lerp(t.pivot.rotation.x, t.down > 0.3 ? -Math.PI / 2 : 0, Math.min(1, dt * 10)); } else t.pivot.rotation.x *= 0.8;
    this.updateFx(dt);
    this.updateCamera(rdt);
    this.updateNums(rdt);
    this.ui.hud(this);
  }

  updateRound(dt) {
    if (this.roundState === 'countdown') {
      this.stateT -= dt;
      const n = Math.ceil(this.stateT);
      if (n !== this.lastBeep && n >= 1 && n <= 3) { this.lastBeep = n; sfxPlay.beep(false); }
      this.ui.center(n >= 1 ? `<small>ROUND ${this.round} · SLIDE IN</small>${n}` : '', 0);
      if (this.stateT <= 0) { this.roundState = 'live'; this.canMove = true; this.canAct = true; sfxPlay.horn(); this.ui.center('SLIDE', 0.8); }
    } else if (this.roundState === 'live') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0;
        const [p, b] = this.fighters, pr = p.hp / p.maxHp, br = b.hp / b.maxHp;
        const wi = pr > br ? 0 : br > pr ? 1 : -1;
        if (wi >= 0) this.wins[wi]++;
        this.roundState = 'ko'; this.stateT = 3; this.canAct = false; this.canMove = false;
        this.ui.center(`TIME<small>${wi < 0 ? 'NOBODY TOOK IT' : wi === 0 ? 'MORE HEALTH · ROUND YOURS' : 'THEY HAD MORE HEALTH'}</small>`, 2.8);
        sfxPlay.ko();
      }
    } else if (this.roundState === 'ko') {
      this.stateT -= dt;
      if (this.stateT < 1.2) this.canMove = false;
      if (this.stateT <= 0) {
        if (this.wins[0] >= WIN_ROUNDS || this.wins[1] >= WIN_ROUNDS) this.endMatch();
        else this.newRound();
      }
    }
  }

  endMatch() {
    const won = this.wins[0] > this.wins[1];
    this.roundState = 'over';
    const M = this.M, st = SAVE.stats;
    st.matches++; per(this.player.def.id).matches++;
    const bonus = won ? 300 : 75;
    if (won) { st.wins++; per(this.player.def.id).wins++; bumpMission('wins'); } else st.losses++;
    st.shots += M.shots; st.hits += M.hits;
    M.money += bonus; addMoney(bonus);
    M.lines.unshift(won ? 'TOOK THE W +$300' : 'SHOWED UP +$75');
    save();
    this.player.playFull(won ? 'Dance_Loop' : 'Idle_No_Loop', { loop: true });
    if (document.pointerLockElement) document.exitPointerLock();
    this.ui.results(won, this.wins, M);
    this.mode = 'results';
    setMusicMode('menu');
  }

  cameraAimPoint() {
    const c = this.camera; const d = c.getWorldDirection(new THREE.Vector3());
    this.ray.set(c.position, d); this.ray.far = 120;
    const hits = this.ray.intersectObjects(this.world.solids, false);
    let t = hits.length ? hits[0].distance : 120;
    const opp = this.player && this.opponentOf(this.player);
    if (opp) { const h = opp.rayHit(c.position, d, t); if (h) t = h.t; }
    if (this.mode === 'range') { const th = this.targetHit(c.position, d, t, true); if (th) t = th.t; }
    t = Math.max(t, 2.2);
    return c.position.clone().addScaledVector(d, t);
  }

  setFP(on) {
    this.fp = on;
    if (!this.player) return;
    this.player.root.traverse(o => { if (o.userData.acc) o.visible = !on; });
  }

  updateCamera(dt) {
    const c = this.camera, p = this.player;
    if (!p) return;
    const target = p.input.aim ? 1 : 0;
    this.aimK += (target - this.aimK) * Math.min(1, dt * 12);
    const y = this.camYaw, pitch = this.camPitch;
    const fwd = new THREE.Vector3(Math.sin(y) * Math.cos(pitch), Math.sin(pitch), Math.cos(y) * Math.cos(pitch));
    const right = new THREE.Vector3(-Math.cos(y), 0, Math.sin(y));
    const sprinting = p.input.sprint && Math.hypot(p.vel.x, p.vel.z) > 6;
    this.sprintK = (this.sprintK || 0) + ((sprinting ? 1 : 0) - (this.sprintK || 0)) * Math.min(1, dt * 6);
    if (this.sig || (!p.alive && this.mode === 'match')) {
      // cinematic orbit (signature) or death cam around the body
      const s = this.sig;
      const mid = s ? _v3.copy(s.f.pos).add(s.o.pos).multiplyScalar(0.5) : _v3.copy(p.pos);
      const t = s ? s.t : (this.deathT = (this.deathT || 0) + dt);
      const base = s ? Math.atan2(s.dir.x, s.dir.z) + Math.PI / 2 : this.camYaw + Math.PI;
      let best = null;
      for (const off of [0, 1.2, -1.2, 2.4, -2.4, Math.PI]) {
        const a = base + off + t * 0.3, dist = s ? 3.3 : 4;
        const want = new THREE.Vector3(mid.x + Math.sin(a) * dist, (s ? 1.35 : 2.4) + t * 0.12, mid.z + Math.cos(a) * dist);
        const from = new THREE.Vector3(mid.x, 1.2, mid.z), dir = want.clone().sub(from), dl = dir.length(); dir.divideScalar(dl);
        this.ray.set(from, dir); this.ray.far = dl;
        const h = this.ray.intersectObjects(this.world.solids, false)[0];
        const got = h ? h.distance - 0.25 : dl;
        if (!best || got > best.got) best = { got, pos: from.clone().addScaledVector(dir, Math.max(0.8, got)) };
        if (!h) break;
      }
      c.position.copy(best.pos);
      c.lookAt(mid.x, s ? 1.1 : 0.6, mid.z); c.fov = 50; c.updateProjectionMatrix();
      this.ui.cine(!!s);
      for (const f of this.fighters) f.root.visible = true;
      return;
    }
    this.deathT = 0; this.ui.cine(false);
    if (this.fp && p.alive) {
      p.headPos(c.position); c.position.addScaledVector(fwd, 0.16); c.position.y += 0.02;
      c.fov = THREE.MathUtils.lerp(70, 50, this.aimK);
    } else {
      const pivot = p.pos.clone(); pivot.y += 1.55;
      if (!p.alive) pivot.y = 1.0;
      const side = THREE.MathUtils.lerp(0.6, 0.48, this.aimK), back = THREE.MathUtils.lerp(2.7, 1.35, this.aimK);
      const shoulder = pivot.clone().addScaledVector(right, side);
      const want = shoulder.clone().addScaledVector(fwd, -back);
      // camera collision
      const dir = want.clone().sub(pivot), dl = dir.length(); dir.divideScalar(dl);
      this.ray.set(pivot, dir); this.ray.far = dl + 0.2;
      const h = this.ray.intersectObjects(this.world.solids, false)[0];
      c.position.copy(h ? pivot.clone().addScaledVector(dir, Math.max(0.3, h.distance - 0.2)) : want);
      c.fov = THREE.MathUtils.lerp(62, 44, this.aimK) + this.sprintK * 8;
      // too close to our own head (backed into a wall): hide our body so it doesn't fill the screen
      const close = c.position.distanceTo(pivot) < 0.75;
      p.root.visible = !close; if (p.weapon) p.weapon.model.visible = !close;
      // never sit inside the other fighter
      const o = this.opponentOf(p);
      if (o) { const tmp = new THREE.Vector3(); o.root.visible = o.chestPos(tmp).distanceTo(c.position) > 0.45 && o.headPos(tmp).distanceTo(c.position) > 0.3; }
    }
    if (this.shake > 0) { c.position.x += (Math.random() - 0.5) * this.shake; c.position.y += (Math.random() - 0.5) * this.shake; this.shake *= Math.pow(0.002, dt); if (this.shake < 0.003) this.shake = 0; }
    c.updateProjectionMatrix();
    c.lookAt(c.position.clone().add(fwd));
    this.ui.crosshair(!!p.weapon, this.aimK, p.weapon ? p.weapon.g.spread : 0, Math.hypot(p.vel.x, p.vel.z));
  }
}
