import * as THREE from 'three';

const DIFF = [
  { react: 0.55, err: 0.11, fireMul: 1.6, strafe: 0.4, punchRate: 0.55 },
  { react: 0.32, err: 0.065, fireMul: 1.15, strafe: 0.7, punchRate: 0.8 },
  { react: 0.18, err: 0.035, fireMul: 1.0, strafe: 1.0, punchRate: 1.0 },
];

export class Bot {
  constructor(f, game, diff = 1) {
    this.f = f; this.game = game; this.D = DIFF[diff] || DIFF[1];
    this.path = null; this.repath = 0; this.seen = 0; this.strafeDir = 1; this.strafeT = 0;
    this.aimYaw = 0; this.aimPitch = 0; this.burst = 0; this.stuckT = 0; this.lastPos = new THREE.Vector3(); this.goal = null; this.punchT = 0; this.jumpT = 0;
  }
  reset() { this.path = null; this.repath = 0; this.seen = 0; this.goal = null; }

  update(dt) {
    const f = this.f, G = this.game, me = f.pos, I = f.input;
    const T = G.opponentOf(f);
    I.mx = 0; I.mz = 0; I.fire = false; I.fireHeld = false; I.sprint = false; I.aim = false;
    if (!f.alive || !T || !G.canMove) return;
    const tp = T.pos, dx = tp.x - me.x, dz = tp.z - me.z, dist = Math.hypot(dx, dz);
    const eye = f.headPos(new THREE.Vector3()), tChest = T.chestPos(new THREE.Vector3());
    const los = T.alive && G.lineClear(eye, tChest);
    this.seen = los ? this.seen + dt : 0;
    const w = f.weapon;

    // ---- decide goal
    this.repath -= dt;
    let goal = null, want = 'chase';
    if (!w) {
      const g = G.nearestPickup(me, 16);
      if (g && dist > 3.5) { goal = g.pos; want = 'gun'; }
    }
    if (w && w.mag === 0 && w.reserve === 0) { G.dropGun(f); }
    if (!goal) goal = tp;
    if (want === 'chase' && w && los && dist < 22 && dist > 5) want = 'fight';
    if (want === 'chase' && !w && dist < 1.7) want = 'melee';

    // ---- signature
    if (f.sig >= 100 && dist < 2.8 && los && T.alive) { I.sig = true; }

    // ---- movement
    if (want === 'fight') {
      this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = 0.6 + Math.random() * 1.4; this.strafeDir = Math.random() < 0.5 ? -1 : 1; }
      const nx = dx / dist, nz = dz / dist;
      let mx = -nz * this.strafeDir * this.D.strafe, mz = nx * this.strafeDir * this.D.strafe;
      if (dist > 14) { mx += nx * 0.7; mz += nz * 0.7; }
      if (dist < 7) { mx -= nx * 0.5; mz -= nz * 0.5; }
      I.mx = mx; I.mz = mz; this.path = null;
    } else if (want === 'melee') {
      I.mx = dx / dist * 0.3; I.mz = dz / dist * 0.3;
    } else {
      if (!this.path || this.repath <= 0 || (this.goal && this.goal.distanceToSquared(goal) > 2)) {
        this.path = G.world.path(me.x, me.z, goal.x, goal.z) || []; this.repath = 0.6; this.goal = goal.clone();
      }
      while (this.path.length && Math.hypot(this.path[0][0] - me.x, this.path[0][1] - me.z) < 0.45) this.path.shift();
      const nxt = this.path[0] || [goal.x, goal.z];
      const ax = nxt[0] - me.x, az = nxt[1] - me.z, al = Math.hypot(ax, az) || 1;
      I.mx = ax / al; I.mz = az / al;
      I.sprint = !los || dist > 9;
      if (want === 'gun' && Math.hypot(goal.x - me.x, goal.z - me.z) < 1.0) I.interact = true;
    }
    // stuck check
    this.stuckT += dt;
    if (this.stuckT > 0.8) {
      if (this.lastPos.distanceTo(me) < 0.25 && (I.mx || I.mz)) { this.path = null; this.repath = 0; if (Math.random() < 0.5) I.jump = true; }
      this.lastPos.copy(me); this.stuckT = 0;
    }

    // ---- aim (smoothed, with error)
    const err = this.D.err * (T.vel.length() > 1 ? 1.3 : 1);
    const ty = Math.atan2(tChest.x - eye.x, tChest.z - eye.z);
    const tpch = Math.atan2(tChest.y - eye.y, Math.hypot(tChest.x - eye.x, tChest.z - eye.z));
    if (los) {
      let d = ty - this.aimYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.aimYaw += d * Math.min(1, dt * 8);
      this.aimPitch += (tpch - this.aimPitch) * Math.min(1, dt * 8);
    } else if (I.mx || I.mz) { this.aimYaw = Math.atan2(I.mx, I.mz); this.aimPitch *= 0.9; }
    f.aimYaw = this.aimYaw; f.aimPitch = this.aimPitch;
    const jitter = () => (Math.random() - 0.5) * 2 * err;
    f.aimPoint = tChest.clone().add(new THREE.Vector3(jitter() * dist, jitter() * dist * 0.7, jitter() * dist));
    if (Math.random() < 0.12 * (1 - this.D.err * 5)) f.aimPoint.copy(T.headPos(new THREE.Vector3()));

    // ---- shoot / punch
    if (w && los && this.seen > this.D.react && dist < w.g.range) {
      I.aim = dist > 10;
      let d = ty - this.aimYaw; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
      if (d < 0.25) {
        if (w.g.auto) { this.burst -= dt; if (this.burst > -0.25 * this.D.fireMul) I.fireHeld = true; if (this.burst < -0.25 * this.D.fireMul - 0.2) this.burst = 0.5 + Math.random() * 0.6; }
        else { this.shotT = (this.shotT || 0) - dt; if (this.shotT <= 0) { I.fire = true; this.shotT = w.g.rate * this.D.fireMul + Math.random() * 0.25; } }
      }
    }
    if (!w || dist < 1.6) {
      this.punchT -= dt;
      if (dist < 1.6 && T.alive && this.punchT <= 0) { I.punch = true; this.punchT = (0.2 + Math.random() * 0.35) / this.D.punchRate; f.aimYaw = ty; }
    }
  }
}
