// ============================================================
// Living Leonida: wandering pedestrians (real rigged GLB
// characters), beach animals, flying parrots, traffic cars
// and VCPD cop cars. All models are real .glb files.
// ============================================================
import * as THREE from 'three';
import { WORLD } from './config.js';
import { spawnModel, playClip, tintCar } from './models.js';
import { Car, resolveCollisions } from './player.js';

const rand = (a, b) => a + Math.random() * (b - a);

export class Pedestrian {
  constructor(scene, key, x, z) {
    const s = spawnModel(key);
    this.group = s ? s.group : new THREE.Group();
    this.mixer = s ? s.mixer : null; this.clips = s ? s.clips : []; this.clipMap = s ? s.clipMap : {};
    this.group.position.set(x, 0, z); scene.add(this.group);
    this.target = new THREE.Vector3(x, 0, z); this.wait = rand(0, 3); this.speed = rand(1.2, 2.2);
    this.pickTarget();
  }
  pickTarget() {
    const spots = [
      [WORLD.oceanDriveX - 9, rand(-170, 170)], [WORLD.oceanDriveX + 9, rand(-170, 170)],
      [rand(-150, 60), WORLD.crossRoadsZ[Math.floor(Math.random() * 3)] + rand(-8, 8)],
      [rand(100, 124), rand(-120, 120)], [rand(-160, -70), rand(-160, 160)],
    ];
    const [x, z] = spots[Math.floor(Math.random() * spots.length)];
    this.target.set(x, 0, z);
  }
  update(dt) {
    const p = this.group.position;
    const dx = this.target.x - p.x, dz = this.target.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.2) {
      this.wait -= dt;
      playClip(this.mixer, this.clips, this.clipMap.idle || 'idle');
      if (this.wait <= 0) { this.wait = rand(1, 5); this.pickTarget(); }
      return;
    }
    p.x += (dx / d) * this.speed * dt; p.z += (dz / d) * this.speed * dt;
    resolveCollisions(p, 0.5);
    this.group.rotation.y = Math.atan2(dx, dz);
    playClip(this.mixer, this.clips, this.clipMap.walk || 'walk');
  }
}

export class Animal {
  constructor(scene, key, x, z, mode) {
    const s = spawnModel(key);
    this.group = s ? s.group : new THREE.Group();
    this.mixer = s ? s.mixer : null; this.clips = s ? s.clips : [];
    this.group.position.set(x, 0, z); scene.add(this.group);
    this.mode = mode; this.t = Math.random() * 10;
    this.center = new THREE.Vector3(x, 0, z); this.radius = rand(6, 16); this.speed = rand(.4, 1);
    if (mode === 'fly') this.group.position.y = rand(10, 16);
    if (this.clips.length) playClip(this.mixer, this.clips, this.clips[0].name);
  }
  update(dt) {
    this.t += dt;
    const p = this.group.position;
    if (this.mode === 'fly') {
      const a = this.t * .25 * this.speed;
      p.x = this.center.x + Math.cos(a) * this.radius;
      p.z = this.center.z + Math.sin(a) * this.radius;
      p.y = 12 + Math.sin(this.t * 2) * 1.5;
      this.group.rotation.y = -a + (Math.cos(a) > 0 ? 0 : Math.PI);
      this.group.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    } else if (this.mode === 'wander') {
      const a = this.t * .3 * this.speed;
      const nx = this.center.x + Math.cos(a) * this.radius * .6;
      const nz = this.center.z + Math.sin(a) * this.radius * .6;
      this.group.rotation.y = Math.atan2(nx - p.x, nz - p.z);
      p.x += Math.sin(this.group.rotation.y) * this.speed * dt;
      p.z += Math.cos(this.group.rotation.y) * this.speed * dt;
      p.y = Math.abs(Math.sin(this.t * 6)) * .06; // waddle bob
    } else { // stand
      this.group.rotation.y = Math.sin(this.t * .4) * .6;
    }
  }
}

export class TrafficCar {
  constructor(scene, tint, route, speed) {
    this.car = new Car(scene, route[0][0], route[0][1], 0, tint);
    this.route = route; this.idx = 1; this.speed = speed;
    this.car.maxSpeed = speed + 4;
  }
  update(dt, playerPos, playerInCar) {
    const wp = this.route[this.idx];
    const p = this.car.pos;
    const dx = wp[0] - p.x, dz = wp[1] - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 4) { this.idx = (this.idx + 1) % this.route.length; return; }
    const want = Math.atan2(dx, dz);
    let df = want - this.car.angle;
    while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
    this.car.angle += THREE.MathUtils.clamp(df, -1.6 * dt, 1.6 * dt);
    // slow down if player is right ahead
    const f = this.car.forward();
    const ahead = (playerPos.x - p.x) * f.x + (playerPos.z - p.z) * f.z;
    const side = Math.abs((playerPos.x - p.x) * f.z - (playerPos.z - p.z) * f.x);
    const throttle = (ahead > 0 && ahead < 9 && side < 3) ? 0 : 1;
    this.car.update(dt, throttle * .55, THREE.MathUtils.clamp(df * 2, -1, 1), false, null);
    this.car.speed = Math.min(this.car.speed, this.speed);
  }
}

export class CopCar {
  constructor(scene, x, z) {
    this.car = new Car(scene, x, z, 0, 0x2244aa);
    this.car.maxSpeed = 38; this.active = false;
    this.lightR = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff2222, transparent: true, opacity: .9, depthWrite: false }));
    this.lightB = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x2266ff, transparent: true, opacity: 0, depthWrite: false }));
    for (const s of [this.lightR, this.lightB]) { s.scale.set(4, 2.4, 1); s.position.set(0, 1.6, 0); this.car.group.add(s); }
    this.car.group.visible = false;
  }
  setActive(on, nearPos) {
    this.active = on; this.car.group.visible = on;
    if (on && nearPos) { this.car.pos.set(nearPos.x + rand(-30, 30), 0, nearPos.z + rand(-30, 30)); }
  }
  update(dt, targetPos, t) {
    if (!this.active) return;
    const p = this.car.pos;
    const dx = targetPos.x - p.x, dz = targetPos.z - p.z;
    const want = Math.atan2(dx, dz);
    let df = want - this.car.angle;
    while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
    this.car.angle += THREE.MathUtils.clamp(df, -2.2 * dt, 2.2 * dt);
    const dist = Math.hypot(dx, dz);
    this.car.update(dt, dist > 3 ? 1 : .2, THREE.MathUtils.clamp(df * 2, -1, 1), false, null);
    const phase = Math.sin(t * 10) > 0;
    this.lightR.material.opacity = phase ? .95 : .1;
    this.lightB.material.opacity = phase ? .1 : .95;
  }
  distanceTo(pos) { return this.car.pos.distanceTo(pos); }
}

export function populateCity(scene) {
  const peds = [];
  const pedKeys = ['npcXbot', 'npcCesium', 'player', 'npcXbot', 'npcCesium'];
  for (let i = 0; i < 14; i++) {
    const key = pedKeys[i % pedKeys.length];
    peds.push(new Pedestrian(scene, key, WORLD.oceanDriveX + rand(-9, 9), rand(-160, 160)));
  }
  // ROBO the club bot, dancing outside Club Sol
  const robo = new Pedestrian(scene, 'robot', WORLD.oceanDriveX - 12, 55);
  robo.pickTarget = () => robo.target.set(WORLD.oceanDriveX - 12, 0, 55);
  robo.target.set(WORLD.oceanDriveX - 12, 0, 55);
  const roboUpdate = robo.update.bind(robo);
  robo.update = (dt) => { playClip(robo.mixer, robo.clips, robo.clipMap.dance || 'dance'); robo.group.rotation.y += dt * .8; };
  peds.push(robo);
  // beach life
  const animals = [];
  for (let i = 0; i < 3; i++) animals.push(new Animal(scene, 'duck', rand(102, 122), rand(-90, 90), 'wander'));
  for (let i = 0; i < 4; i++) animals.push(new Animal(scene, 'flamingo', rand(118, 130), rand(-110, 110), 'stand'));
  for (let i = 0; i < 3; i++) animals.push(new Animal(scene, 'parrot', WORLD.oceanDriveX + rand(-30, 30), rand(-120, 120), 'fly'));
  animals.push(new Animal(scene, 'horse', 112, -60, 'stand'));
  animals.push(new Animal(scene, 'fox', -130, 130, 'wander'));
  // traffic loop: Ocean Drive <-> Downtown
  const loop = [[WORLD.oceanDriveX, -170], [WORLD.oceanDriveX, 170], [WORLD.downtownX, 170], [WORLD.downtownX, -170]];
  const tints = [0xcc2233, 0x2266cc, 0xeeeeee, 0x222222, 0xff9f1c];
  const traffic = tints.map((t, i) => {
    const tc = new TrafficCar(scene, t, loop, rand(9, 13));
    tc.car.pos.set(loop[0][0] + (i % 2 ? 3 : -3), 0, -160 + i * 60);
    tc.car.angle = 0; return tc;
  });
  const cops = [new CopCar(scene, -40, -40), new CopCar(scene, 40, 40)];
  return { peds, animals, traffic, cops };
}
