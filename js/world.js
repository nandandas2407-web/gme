// ============================================================
// Leonida city: sunset sky, ocean, beach, roads, neon
// buildings, real GLB palm trees, street lights, markers.
// Ground/roads are textured planes; every character, car,
// palm, bird and animal is a real .glb model.
// ============================================================
import * as THREE from 'three';
import { WORLD, NEON, SIGNS } from './config.js';
import { spawnModel } from './models.js';

export const colliders = [];   // {minX,maxX,minZ,maxZ} building AABBs
export const palmPositions = [];

function canvasTex(w, h, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY);
  t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function roadTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#1c1c26'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#23232f'; for (let i = 0; i < 400; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    g.fillStyle = '#ffe600'; g.fillRect(w / 2 - 3, 0, 6, 70); g.fillRect(w / 2 - 3, 128, 6, 70);
    g.fillStyle = '#ff2d95'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
  }, 1, 8);
}
function sandTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8c07a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${180 + Math.random() * 60},${140 + Math.random() * 50},70,.5)`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  }, 4, 12);
}
function grassTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#1e5c3a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(${30 + Math.random() * 40},${110 + Math.random() * 60},60,.6)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 4); }
  }, 6, 6);
}
function buildingTexture(base, litRatio = 0.55) {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const cols = 6, rows = 14;
    for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
      const lit = Math.random() < litRatio;
      g.fillStyle = lit ? ['#ffe600', '#00e5ff', '#ff9f1c', '#fff'][Math.floor(Math.random() * 4)] : '#0a0a14';
      g.globalAlpha = lit ? 0.95 : 1;
      g.fillRect(14 + x * 40, 16 + y * 35, 26, 22);
    }
    g.globalAlpha = 1;
  });
}
function neonSignTexture(text, color) {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#0b0618'; g.fillRect(0, 0, w, h);
    g.font = '900 64px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 28; g.fillStyle = color;
    g.fillText(text, w / 2, h / 2); g.fillText(text, w / 2, h / 2);
    g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = .85; g.fillText(text, w / 2, h / 2);
  });
}
function skyTexture() {
  return canvasTex(1024, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1a0b3d'); grad.addColorStop(.35, '#4b1a6e');
    grad.addColorStop(.6, '#c22a7a'); grad.addColorStop(.82, '#ff7a3c'); grad.addColorStop(1, '#ffd23c');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // sun glow
    const sun = g.createRadialGradient(w * .72, h * .8, 4, w * .72, h * .8, 130);
    sun.addColorStop(0, 'rgba(255,240,180,1)'); sun.addColorStop(.25, 'rgba(255,180,80,.9)'); sun.addColorStop(1, 'rgba(255,120,60,0)');
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    // clouds
    g.fillStyle = 'rgba(40,10,60,.55)';
    for (let i = 0; i < 26; i++) { const y = Math.random() * h * .5; g.beginPath(); g.ellipse(Math.random() * w, y, 60 + Math.random() * 120, 8 + Math.random() * 14, 0, 0, 7); g.fill(); }
  });
}
function glowSpriteTexture(color) {
  return canvasTex(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    r.addColorStop(0, '#ffffff'); r.addColorStop(.3, color); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}
function dollarTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#0a3d1e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#39ff88'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.font = '900 84px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#39ff88'; g.shadowBlur = 18; g.fillStyle = '#39ff88'; g.fillText('$', 64, 68);
  });
}

export function buildWorld(scene) {
  scene.fog = new THREE.Fog(0xd94f7a, 90, 340);
  // ---- sky dome ----
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false }));
  scene.add(sky);
  // stars
  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 500; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * .9 + .25; sp.push(Math.cos(a) * Math.cos(e) * 550, Math.sin(e) * 550, Math.sin(a) * Math.cos(e) * 550); }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, fog: false, transparent: true, opacity: .8 })));
  // ---- lights ----
  scene.add(new THREE.HemisphereLight(0xff9ecb, 0x2a1a3a, 0.85));
  scene.add(new THREE.AmbientLight(0x604a80, 0.5));
  const sun = new THREE.DirectionalLight(0xffb060, 1.6);
  sun.position.set(160, 55, -60); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -160; sun.shadow.camera.right = 160; sun.shadow.camera.top = 160; sun.shadow.camera.bottom = -160;
  sun.shadow.camera.far = 500; sun.shadow.bias = -0.0004;
  scene.add(sun); scene.add(sun.target);
  const neonLights = [[WORLD.oceanDriveX, 8, -40, NEON.pink], [WORLD.oceanDriveX, 8, 60, NEON.cyan], [-55, 10, 0, NEON.orange], [20, 8, 95, NEON.purple]];
  for (const [x, y, z, c] of neonLights) { const l = new THREE.PointLight(c, 60, 55, 1.6); l.position.set(x, y, z); scene.add(l); }
  // ---- ground ----
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.size, WORLD.size),
    new THREE.MeshStandardMaterial({ color: 0x3a3a4a, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // park (west)
  const park = new THREE.Mesh(new THREE.PlaneGeometry(90, 110), new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 1 }));
  park.rotation.x = -Math.PI / 2; park.position.set(-130, 0.01, 130); park.receiveShadow = true; scene.add(park);
  // beach sand
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.oceanX - WORLD.beachX + 6, WORLD.size),
    new THREE.MeshStandardMaterial({ map: sandTexture(), roughness: 1 }));
  sand.rotation.x = -Math.PI / 2; sand.position.set((WORLD.beachX + WORLD.oceanX) / 2, 0.02, 0); sand.receiveShadow = true; scene.add(sand);
  // ocean (animated texture offset)
  const oceanTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#0a4a7a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,230,255,.7)'; g.lineWidth = 3;
    for (let i = 0; i < 40; i++) { g.beginPath(); const y = Math.random() * h; g.moveTo(Math.random() * w, y); g.bezierCurveTo(Math.random() * w, y + 8, Math.random() * w, y - 8, Math.random() * w, y); g.stroke(); }
  }, 6, 10);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.size - WORLD.oceanX, WORLD.size),
    new THREE.MeshPhongMaterial({ map: oceanTex, color: 0x66d9ff, transparent: true, opacity: .88, shininess: 120, specular: 0x99eeff }));
  ocean.rotation.x = -Math.PI / 2; ocean.position.set((WORLD.oceanX + WORLD.size / 2) / 2, 0.05, 0); scene.add(ocean);
  // ---- roads ----
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: .9 });
  const addRoad = (w, d, x, z) => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadMat);
    r.rotation.x = -Math.PI / 2; r.position.set(x, 0.03, z); r.receiveShadow = true; scene.add(r);
  };
  addRoad(14, WORLD.size, WORLD.oceanDriveX, 0);            // Ocean Drive (N-S)
  addRoad(14, WORLD.size, WORLD.downtownX, 0);              // Downtown Ave (N-S)
  for (const z of WORLD.crossRoadsZ) addRoad(WORLD.oceanDriveX - WORLD.downtownX + 14, 12, (WORLD.oceanDriveX + WORLD.downtownX) / 2, z);
  addRoad(12, 90, 20, 150);                                 // south connector
  // ---- buildings (textured boxes + neon signs) ----
  const bases = ['#2a2140', '#33204a', '#1f2a4a', '#3d1f3a', '#243b3a'];
  const texCache = bases.map((b) => buildingTexture(b));
  const signColors = ['#ff2d95', '#00e5ff', '#ffe600', '#ff9f1c', '#b537f2'];
  let signIdx = 0;
  const buildingSpots = [];
  for (let x = -170; x <= 60; x += 26) for (let z = -180; z <= 180; z += 26) {
    if (Math.abs(x - WORLD.oceanDriveX) < 16 || Math.abs(x - WORLD.downtownX) < 16) continue;
    if (WORLD.crossRoadsZ.some((rz) => Math.abs(z - rz) < 14)) continue;
    if (x > -40 && z > 110) continue; // keep south connector clear
    if (x < -80 && z > 75) continue; // clear a west-side park for the safehouse
    if (x > 40 && z > 30 && z < 80) continue; // Club Sol frontage / Sofia meetup
    buildingSpots.push([x + (Math.random() * 6 - 3), z + (Math.random() * 6 - 3)]);
  }
  for (const [x, z] of buildingSpots) {
    const w = 12 + Math.random() * 8, d = 12 + Math.random() * 8, hgt = 12 + Math.random() * 34;
    const tex = texCache[Math.floor(Math.random() * texCache.length)];
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .35 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), mat);
    b.position.set(x, hgt / 2, z); b.castShadow = true; b.receiveShadow = true; scene.add(b);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    // neon sign on the side facing Ocean Drive / street
    if (Math.random() < .55) {
      const color = signColors[signIdx++ % signColors.length];
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5),
        new THREE.MeshBasicMaterial({ map: neonSignTexture(SIGNS[signIdx % SIGNS.length], color), transparent: true }));
      const faceEast = x < WORLD.oceanDriveX;
      sign.position.set(x + (faceEast ? w / 2 + .1 : -w / 2 - .1), 5 + Math.random() * 6, z);
      sign.rotation.y = faceEast ? Math.PI / 2 : -Math.PI / 2;
      scene.add(sign);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSpriteTexture(color), transparent: true, opacity: .5, depthWrite: false }));
      glow.scale.set(16, 16, 1); glow.position.copy(sign.position); scene.add(glow);
    }
  }
  // ---- street lights (emissive globes; bloom makes them glow) ----
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x22222c, roughness: .6, metalness: .6 });
  const globeMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  for (let z = -170; z <= 170; z += 34) {
    for (const dx of [-8, 8]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 5.5, 6), poleMat);
      pole.position.set(WORLD.oceanDriveX + dx, 2.75, z); pole.castShadow = true; scene.add(pole);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(.42, 10, 8), globeMat);
      globe.position.set(WORLD.oceanDriveX + dx, 5.6, z); scene.add(globe);
    }
  }
  // ---- real GLB palm trees along Ocean Drive + beach ----
  const palmTex = glowSpriteTexture('#39ff88');
  for (let z = -175; z <= 175; z += 25) {
    for (const x of [WORLD.oceanDriveX - 11, WORLD.oceanDriveX + 11, 108]) {
      if (Math.random() < .25) continue;
      const p = spawnModel('palm');
      if (!p) continue;
      p.group.position.set(x + (Math.random() * 4 - 2), 0, z + (Math.random() * 6 - 3));
      p.group.rotation.y = Math.random() * Math.PI * 2;
      const s = .8 + Math.random() * .5; p.group.scale.multiplyScalar(s);
      scene.add(p.group); palmPositions.push(p.group.position.clone());
    }
  }
  // string-light glow sprites under a few palms
  for (let i = 0; i < palmPositions.length; i += 4) {
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: palmTex, transparent: true, opacity: .35, depthWrite: false }));
    g.scale.set(7, 7, 1); g.position.copy(palmPositions[i]).add(new THREE.Vector3(0, 3, 0)); scene.add(g);
  }
  return { oceanTex, sky };
}

export function createMarker(color = 0xffe600, label = '!') {
  const g = new THREE.Group();
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 26, 20, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  beacon.position.y = 13; g.add(beacon);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.1, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .08; g.add(ring);
  const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSpriteTexture('#' + new THREE.Color(color).getHexString()), transparent: true, depthWrite: false }));
  icon.scale.set(4, 4, 1); icon.position.y = 3.4; g.add(icon);
  g.userData.update = (t) => { ring.rotation.z = t * 1.5; icon.position.y = 3.4 + Math.sin(t * 3) * .35; beacon.material.opacity = .16 + Math.sin(t * 4) * .07; };
  return g;
}

export function createCashCase() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, .7, .8),
    new THREE.MeshStandardMaterial({ map: dollarTexture(), emissive: 0x39ff88, emissiveMap: dollarTexture(), emissiveIntensity: .7, roughness: .4 }));
  box.position.y = .45; box.castShadow = true; g.add(box);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSpriteTexture('#39ff88'), transparent: true, opacity: .8, depthWrite: false }));
  glow.scale.set(4.5, 4.5, 1); glow.position.y = .8; g.add(glow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.7, 28),
    new THREE.MeshBasicMaterial({ color: 0x39ff88, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .07; g.add(ring);
  g.userData.update = (t) => { box.rotation.y = t * 1.2; box.position.y = .45 + Math.sin(t * 3) * .12; ring.rotation.z = -t; };
  return g;
}
