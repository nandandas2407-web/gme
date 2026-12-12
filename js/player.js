// ============================================================
// Player (on foot) + Comet GT car controllers + chase camera.
// Movement is camera-relative; collisions are AABB push-out
// against the building colliders from world.js.
// ============================================================
import * as THREE from 'three';
import { WORLD } from './config.js';
import { spawnModel, playClip, playClipOnce, tintCar } from './models.js';
import { colliders } from './world.js';

const tmpV = new THREE.Vector3();

export function resolveCollisions(pos, radius) {
  for (const c of colliders) {
    const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - nx, dz = pos.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        pos.x = nx + (dx / d) * radius; pos.z = nz + (dz / d) * radius;
      } else {
        // inside box: push out along smallest penetration
        const pl = pos.x - c.minX, pr = c.maxX - pos.x, pn = pos.z - c.minZ, pf = c.maxZ - pos.z;
        const m = Math.min(pl, pr, pn, pf);
        if (m === pl) pos.x = c.minX - radius; else if (m === pr) pos.x = c.maxX + radius;
        else if (m === pn) pos.z = c.minZ - radius; else pos.z = c.maxZ + radius;
      }
    }
  }
  pos.x = THREE.MathUtils.clamp(pos.x, -WORLD.bounds, WORLD.walkLimitX);
  pos.z = THREE.MathUtils.clamp(pos.z, -WORLD.bounds, WORLD.bounds);
}

export class Player {
  constructor(scene, x, z) {
    this.scene = scene;
    this.modelKeys = ['player', 'playerSoldier'];
    this.modelIndex = 0;
    this.group = new THREE.Group();
    this.mixer = null; this.clips = []; this.clipMap = {};
    this.group.position.set(x, 0, z);
    this.scene.add(this.group);
    this.vel = new THREE.Vector3(); this.vy = 0; this.grounded = true;
    this.facing = 0; this.speed = 0; this.radius = 0.55;
    this.currentClip = ''; this.emoteTimer = 0;
    this.installModel(this.modelKeys[this.modelIndex]);
  }
  get pos() { return this.group.position; }
  setVisible(v) { this.group.visible = v; }
  installModel(key) {
    const model = spawnModel(key);
    if (!model) return false;
    const position = this.group.position.clone();
    const rotation = this.group.rotation.y;
    if (this.group.parent) this.group.parent.remove(this.group);
    this.group = model.group; this.mixer = model.mixer; this.clips = model.clips; this.clipMap = model.clipMap;
    this.group.position.copy(position); this.group.rotation.y = rotation; this.scene.add(this.group);
    this.currentClip = ''; this.emoteTimer = 0;
    return true;
  }
  cycleModel() {
    const next = (this.modelIndex + 1) % this.modelKeys.length;
    if (this.installModel(this.modelKeys[next])) { this.modelIndex = next; return this.modelKeys[next]; }
    return null;
  }
  triggerEmote(second = false) {
    if (!this.mixer || this.speed > 0.8 || !this.grounded) return false;
    const name = this.clipMap[second ? 'emote2' : 'emote'];
    const action = playClipOnce(this.mixer, this.clips, name);
    if (!action) return false;
    this.currentClip = '__emote__'; this.emoteTimer = action.getClip().duration;
    return true;
  }
  update(dt, move, sprint, jump, camYaw, crouch = false) {
    // move: {x, z} in camera space, each -1..1
    const len = Math.hypot(move.x, move.z);
    const maxSpeed = crouch ? 2.4 : sprint ? 9.5 : 5.2;
    let tx = 0, tz = 0;
    if (len > 0.01) {
      const s = Math.min(1, len);
      const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
      // Camera is behind the player at yaw=0 (+Z); W / negative move.z walks away from it.
      tx = (sin * move.z + cos * move.x) * maxSpeed * s;
      tz = (cos * move.z - sin * move.x) * maxSpeed * s;
      this.facing = Math.atan2(tx, tz);
    }
    const accel = this.grounded ? 14 : 3;
    this.vel.x += (tx - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (tz - this.vel.z) * Math.min(1, accel * dt);
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    // gravity / jump
    if (jump && this.grounded) { this.vy = 7.5; this.grounded = false; }
    this.vy -= 22 * dt; this.pos.y += this.vy * dt;
    if (this.pos.y <= 0) { this.pos.y = 0; this.vy = 0; this.grounded = true; }
    resolveCollisions(this.pos, this.radius);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    // face movement direction smoothly
    let df = this.facing - this.group.rotation.y;
    while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
    this.group.rotation.y += df * Math.min(1, 12 * dt);
    // Drive animation state from locomotion and the real clips embedded in each GLB.
    let want = !this.grounded ? 'run' : crouch ? 'crouch' : this.speed > 6.5 ? 'run' : this.speed > 0.6 ? 'walk' : 'idle';
    if (this.emoteTimer > 0 && this.grounded && this.speed < 0.45) {
      this.emoteTimer = Math.max(0, this.emoteTimer - dt);
      want = '__emote__';
    } else if (this.emoteTimer > 0) this.emoteTimer = 0;
    if (want !== '__emote__' && this.currentClip === '__emote__' && this.emoteTimer <= 0) this.currentClip = '';
    if (want !== '__emote__' && want !== this.currentClip) {
      playClip(this.mixer, this.clips, this.clipMap[want] || want);
      this.currentClip = want;
    }
  }
}

// Detect which local axis is the car's nose (headlight vs taillight colours),
// then rotate so the nose faces +Z (our forward convention).
function orientCarForward(group) {
  let front = null, rear = null, fCount = 0, rCount = 0;
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const axis = size.x > size.z ? 'x' : 'z';
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const c = new THREE.Color();
    for (const m of mats) { if (m.color) c.copy(m.color); else continue;
      const p = new THREE.Vector3(); o.getWorldPosition(p); group.worldToLocal(p);
      const v = axis === 'x' ? p.x : p.z;
      if (c.r > .6 && c.g < .35 && c.b < .35) { rear = (rear || 0) + v; rCount++; }        // red = taillight
      else if (c.r > .75 && c.g > .7 && c.b > .55) { front = (front || 0) + v; fCount++; } // pale = headlight
    }
  });
  let baseYaw = 0;
  if (fCount && rCount) {
    const f = front / fCount, r = rear / rCount;
    const noseSign = Math.sign(f - r) || 1; // +1 nose at +axis, -1 nose at -axis
    if (axis === 'x') baseYaw = noseSign > 0 ? -Math.PI / 2 : Math.PI / 2;
    else baseYaw = noseSign > 0 ? 0 : Math.PI;
  } else if (axis === 'x') baseYaw = -Math.PI / 2;
  return baseYaw;
}

export class Car {
  constructor(scene, x, z, angle, tint) {
    const s = spawnModel('car');
    this.group = s ? s.group : new THREE.Group();
    if (s && tint) tintCar(this.group, tint);
    this.baseYaw = s ? orientCarForward(this.group) : 0;
    this.group.position.set(x, 0, z); this.group.rotation.y = angle + this.baseYaw;
    scene.add(this.group);
    this.angle = angle; this.speed = 0; this.steerVis = 0;
    this.radius = 2.1; this.maxSpeed = 42; this.crashed = 0;
    // headlight spotlight + glow sprites
    const spot = new THREE.SpotLight(0xfff2c0, 120, 60, 0.5, 0.5, 1.2);
    spot.position.set(0, 1.2, 1.8); spot.target.position.set(0, 0, 14);
    this.group.add(spot); this.group.add(spot.target);
    this.brakeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff2222, transparent: true, opacity: 0, depthWrite: false }));
    this.brakeGlow.scale.set(3.4, 1, 1); this.brakeGlow.position.set(0, .8, -2.1); this.group.add(this.brakeGlow);
  }
  get pos() { return this.group.position; }
  forward() { return new THREE.Vector3(Math.sin(this.angle), 0, Math.cos(this.angle)); }
  update(dt, throttle, steer, handbrake, onCrash) {
    const accel = 16, brake = 30, drag = 0.6;
    if (throttle > 0) this.speed += accel * throttle * dt;
    else if (throttle < 0 && this.speed > 0.5) this.speed -= brake * -throttle * dt;   // brake
    else if (throttle < 0) this.speed -= accel * 0.45 * -throttle * dt;               // reverse
    this.speed -= this.speed * drag * dt * (handbrake ? 3 : 1);
    if (handbrake) this.speed -= this.speed * 2.2 * dt;
    this.speed = THREE.MathUtils.clamp(this.speed, -12, this.maxSpeed);
    const steerAuthority = THREE.MathUtils.clamp(Math.abs(this.speed) / 8, 0, 1) * (handbrake ? 1.7 : 1);
    this.angle += steer * 1.9 * steerAuthority * dt * (this.speed < 0 ? -1 : 1);
    const f = this.forward();
    const before = this.pos.clone();
    this.pos.x += f.x * this.speed * dt; this.pos.z += f.z * this.speed * dt;
    // building collision: push out + crash
    const preX = this.pos.x, preZ = this.pos.z;
    resolveCollisions(this.pos, this.radius);
    const moved = Math.hypot(this.pos.x - preX, this.pos.z - preZ);
    const intended = Math.abs(this.speed) * dt;
    if (intended > 0.05 && moved < intended * 0.35 && Math.abs(this.speed) > 6) {
      if (this.crashed <= 0 && onCrash) onCrash(Math.abs(this.speed));
      this.speed *= 0.25; this.crashed = 0.6;
    }
    this.crashed -= dt;
    // ocean block
    if (this.pos.x > WORLD.oceanX - 3) { this.pos.x = WORLD.oceanX - 3; this.speed *= .6; }
    this.group.rotation.y = this.angle + this.baseYaw;
    // body roll / pitch for juice
    this.group.rotation.z = -steer * steerAuthority * 0.05;
    this.group.rotation.x = THREE.MathUtils.clamp(-throttle * 0.02, -.04, .04);
    this.brakeGlow.material.opacity = throttle < 0 ? .9 : 0;
    this.steerVis = steer;
    return Math.abs(this.speed);
  }
}

export function updateCamera(camera, target, yaw, pitch, distance, dt, height = 2.2) {
  const p = THREE.MathUtils.clamp(pitch, -0.15, 1.1);
  const off = new THREE.Vector3(
    Math.sin(yaw) * Math.cos(p) * distance,
    Math.sin(p) * distance + height,
    Math.cos(yaw) * Math.cos(p) * distance,
  );
  tmpV.copy(target).add(off);
  tmpV.y = Math.max(tmpV.y, 0.6);
  camera.position.lerp(tmpV, Math.min(1, 6 * dt));
  camera.lookAt(target.x, target.y + height, target.z);
}
