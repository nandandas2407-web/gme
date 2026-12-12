// ============================================================
// Story mode: five connected missions in Leonida. Interactions
// are proximity-based and driven by the real 3D world.
// ============================================================
import * as THREE from 'three';
import { createMarker, createCashCase } from './world.js';
import { spawnModel, playClip } from './models.js';

const V = (x, z) => new THREE.Vector3(x, 0, z);

export class Story {
  constructor(scene, player, car, callbacks) {
    this.scene = scene; this.player = player; this.car = car; this.cb = callbacks;
    this.cash = 250; this.wanted = 0; this.health = 100; this.index = 0; this.completed = false;
    this.marker = null; this.markerPos = V(0, 0); this.interactTarget = null; this.pickups = [];
    this.dialogue = null; this.dialogueIndex = 0; this.toastTimer = 0;
    this.missions = [
      { title: '01 · A FRIEND IN NEON', objective: 'Meet Sofia outside Club Sol on Ocean Drive.', pos: V(68, 55), type: 'sofia', cash: 0,
        intro: [['SOFIA', 'Alex Reyes. Four years and you still walk like the world owes you rent.'], ['ALEX', 'It does. Los Soles stole my cash, my car and my future.'], ['SOFIA', 'Then we take them back. Your Comet is parked by the pier. First: find it.']],
        done: [['SOFIA', 'Good to see you can still keep a secret. Take the car and head for the stash.']],
      },
      { title: '02 · THE COMET', objective: 'Get into the Comet GT. Walk to the glowing car marker and press E.', pos: V(80, 5), type: 'enterCar', cash: 100,
        intro: [['ALEX', 'Still smells like bad decisions. Perfect.']],
        done: [['SOFIA', 'That is the sound of a second chance. Take it to the pink beacon — the Soles left a package.']],
      },
      { title: '03 · HOT PROPERTY', objective: 'Drive to the stash and collect the glowing cash cases.', pos: V(20, -95), type: 'collect', count: 3, cash: 850,
        intro: [['SOFIA', 'Three cases. Grab them all. And Alex? The VCPD scanners are awake.']],
        done: [['ALEX', 'All three.'], ['SOFIA', 'Not quite. The Soles clocked you. Lose the cops at the safehouse — west side.']],
      },
      { title: '04 · NO SAINTS IN LEONIDA', objective: 'Escape the VCPD. Reach the safehouse beacon in the west park.', pos: V(-130, 130), type: 'safehouse', cash: 1200,
        intro: [['ALEX', 'Blue lights. I missed those.'], ['SOFIA', 'You missed getting caught?']],
        done: [['SOFIA', 'Stars are gone. I have one last job. Bring the cash to the marina.']],
      },
      { title: '05 · SUNSET DEAL', objective: 'Deliver the cash to Sofia at the marina. Follow the cyan beacon.', pos: V(118, -115), type: 'final', cash: 5000,
        intro: [['SOFIA', 'You actually made it. I was starting to think I would have to split the money with ROBO.'], ['ALEX', 'He has better taste in music.'], ['SOFIA', 'To new beginnings. Leonida is ours tonight.']],
        done: [['ALEX', 'This city never sleeps. Neither do we.']],
      },
    ];
    this.startMission(0);
    this.makeContacts();
  }
  makeContacts() {
    // Sofia: real animated GLB NPC; robot already wanders nearby from city population.
    const so = spawnModel('npcCesium');
    if (so) {
      this.sofia = so.group; this.sofia.position.set(68, 0, 55); this.sofia.rotation.y = Math.PI / 2; this.scene.add(this.sofia);
      playClip(so.mixer, so.clips, so.clipMap.idle || 'idle');
    }

    // Named cameo NPCs use the already-bundled, rigged GLB character assets.
    // These are in-world story cameos, not photorealistic likenesses.
    this.cameos = [
      { id: 'modi', name: 'MODI JI', model: 'npcCesium', x: -55, z: 0, color: '#ff9f1c', yaw: Math.PI,
        lines: [['MODI JI', 'Welcome to Leonida, Alex. A city shines brightest when its people look out for one another.']] },
      { id: 'sheru', name: 'SHERU BHAI', model: 'npcXbot', x: 20, z: 95, color: '#00e5ff', yaw: -Math.PI / 2,
        lines: [['SHERU BHAI', 'Bhai, the Comet is ready. Follow Sofia’s beacon, keep your head down, and we’ll get through this.']] },
    ];
    for (const cameo of this.cameos) {
      const model = spawnModel(cameo.model);
      if (model) {
        cameo.group = model.group;
        cameo.mixer = model.mixer;
        cameo.clips = model.clips;
        cameo.clipMap = model.clipMap;
        cameo.group.position.set(cameo.x, 0, cameo.z);
        cameo.group.rotation.y = cameo.yaw;
        this.scene.add(cameo.group);
        playClip(cameo.mixer, cameo.clips, cameo.clipMap.idle || 'idle');
      }
      cameo.label = this.makeNameTag(cameo.name, cameo.color);
      cameo.label.position.set(cameo.x, 2.65, cameo.z);
      this.scene.add(cameo.label);
    }
  }
  makeNameTag(name, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(8, 5, 20, .88)';
    ctx.beginPath(); ctx.roundRect(8, 12, 496, 104, 28); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 7; ctx.shadowColor = color; ctx.shadowBlur = 22;
    ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff'; ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(name, 256, 66);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    tag.scale.set(4.2, 1.05, 1);
    return tag;
  }
  startMission(i) {
    if (this.marker) this.scene.remove(this.marker);
    this.index = i;
    if (i >= this.missions.length) { this.completed = true; this.cb.onComplete && this.cb.onComplete(); return; }
    const m = this.missions[i]; this.markerPos.copy(m.pos);
    const color = i === 3 ? 0x39ff88 : i === 4 ? 0x00e5ff : 0xffe600;
    this.marker = createMarker(color, '!'); this.marker.position.copy(m.pos); this.scene.add(this.marker);
    this.cb.onMission && this.cb.onMission(m, i);
    if (m.type === 'collect') this.createPickups(m);
    this.say(m.intro, () => this.refreshObjective());
  }
  createPickups(m) {
    for (const p of this.pickups) this.scene.remove(p.mesh);
    this.pickups = [];
    const coords = [[20, -95], [27, -91], [14, -99]];
    coords.slice(0, m.count).forEach(([x, z]) => {
      const mesh = createCashCase(); mesh.position.set(x, 0, z); this.scene.add(mesh);
      this.pickups.push({ mesh, got: false });
    });
  }
  say(lines, done) {
    if (!lines || !lines.length) { done && done(); return; }
    this.dialogue = { lines, done }; this.dialogueIndex = 0;
    this.cb.onDialogue && this.cb.onDialogue(lines[0], true);
  }
  advanceDialogue() {
    if (!this.dialogue) return;
    this.dialogueIndex++;
    if (this.dialogueIndex >= this.dialogue.lines.length) {
      const d = this.dialogue; this.dialogue = null;
      this.cb.onDialogue && this.cb.onDialogue(null, false);
      d.done && d.done(); return;
    }
    this.cb.onDialogue && this.cb.onDialogue(this.dialogue.lines[this.dialogueIndex], true);
  }
  refreshObjective() {
    const m = this.missions[this.index];
    if (!m || this.completed) return;
    let objective = m.objective;
    if (m.type === 'collect') objective = `Collect the cash cases (${this.pickups.filter((p) => !p.got).length} left).`;
    if (m.type === 'safehouse' && this.wanted > 0) objective = 'Lose the cops: get far from VCPD and stay clear for a few seconds.';
    this.cb.onObjective && this.cb.onObjective(objective);
  }
  getTargetPos() {
    if (this.completed) return null;
    const m = this.missions[this.index];
    if (m.type === 'collect') {
      const p = this.pickups.find((x) => !x.got); return p ? p.mesh.position : m.pos;
    }
    return m.pos;
  }
  update(dt, playerPos, inCar) {
    if (this.marker && this.marker.userData.update) this.marker.userData.update(performance.now() / 1000);
    for (const p of this.pickups) if (!p.got && p.mesh.userData.update) p.mesh.userData.update(performance.now() / 1000);
    if (this.sofia) this.sofia.rotation.y = Math.sin(performance.now() * .0004) * .2 + Math.PI / 2;
    for (const cameo of this.cameos || []) {
      if (cameo.group) cameo.group.rotation.y = cameo.yaw + Math.sin(performance.now() * .00035) * .12;
      if (cameo.label) cameo.label.position.y = 2.65 + Math.sin(performance.now() * .002) * .08;
    }
    if (this.dialogue) return;
    const m = this.missions[this.index]; if (!m) return;
    if (m.type === 'collect') {
      let changed = false;
      for (const p of this.pickups) {
        if (!p.got && playerPos.distanceTo(p.mesh.position) < (inCar ? 4 : 2.5)) {
          p.got = true; this.scene.remove(p.mesh); this.cash += 350; changed = true;
          this.cb.onPickup && this.cb.onPickup(); this.cb.onCash && this.cb.onCash(this.cash);
        }
      }
      if (changed) this.refreshObjective();
      if (this.pickups.every((p) => p.got)) { this.setWanted(Math.max(this.wanted, 2)); this.advanceMission(); }
    } else if (m.type === 'safehouse' && this.wanted === 0 && this._safeTimer > 0) {
      this.advanceMission(); this._safeTimer = 0;
    } else if (m.type === 'final' && this._finalReady) {
      this.advanceMission(); this._finalReady = false;
    }
  }
  getInteraction(playerPos, inCar) {
    if (this.dialogue) return { label: 'TAP / E · CONTINUE', type: 'dialogue' };
    if (this.completed) return null;
    if (!inCar) {
      for (const cameo of this.cameos || []) {
        if (playerPos.distanceTo(V(cameo.x, cameo.z)) < 4.2) return { label: `E · TALK TO ${cameo.name}`, type: cameo.id };
      }
    }
    const m = this.missions[this.index];
    if (m.type === 'sofia' && playerPos.distanceTo(V(68, 55)) < 4) return { label: 'E · TALK TO SOFIA', type: 'sofia' };
    if (m.type === 'enterCar' && playerPos.distanceTo(this.car.pos) < 5 && !inCar) return { label: 'E · GET IN THE COMET', type: 'car' };
    if (m.type === 'final' && playerPos.distanceTo(m.pos) < 5) return { label: 'E · HAND OVER THE CASH', type: 'finish' };
    if (m.type === 'safehouse' && playerPos.distanceTo(m.pos) < 7) return { label: 'SAFEHOUSE · LOSE THE STARS', type: 'safe' };
    return null;
  }
  interact(type) {
    if (this.dialogue) { this.advanceDialogue(); return; }
    const cameo = (this.cameos || []).find((person) => person.id === type);
    if (cameo) { this.say(cameo.lines); return; }
    const m = this.missions[this.index]; if (!m) return;
    if (type === 'sofia' && m.type === 'sofia') this.advanceMission();
    else if (type === 'car' && m.type === 'enterCar') this.advanceMission();
    else if (type === 'finish' && m.type === 'final') this.advanceMission();
  }
  advanceMission() {
    const m = this.missions[this.index];
    if (m.cash) { this.cash += m.cash; this.cb.onCash && this.cb.onCash(this.cash); }
    this.cb.onToast && this.cb.onToast(`MISSION PASSED · ${m.title}`);
    this.cb.onJingle && this.cb.onJingle();
    const next = this.index + 1;
    const lines = m.done;
    if (lines && lines.length) this.say(lines, () => this.startMission(next));
    else this.startMission(next);
  }
  setWanted(n) { this.wanted = THREE.MathUtils.clamp(n, 0, 5); this.cb.onWanted && this.cb.onWanted(this.wanted); }
  setHealth(n) { this.health = THREE.MathUtils.clamp(n, 0, 100); this.cb.onHealth && this.cb.onHealth(this.health); }
  updateSafehouse(dt, near) {
    if (near && this.wanted > 0) this._safeTimer = (this._safeTimer || 0) + dt;
    else this._safeTimer = 0;
    if (this._safeTimer > 5 && this.wanted > 0) { this.setWanted(0); this.cb.onToast && this.cb.onToast('VCPD LOST · SAFEHOUSE'); }
  }
}
