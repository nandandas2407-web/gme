// ============================================================
// LEONIDA: NEON VICE — entrypoint / UI / controls / render loop.
// Three.js + real bundled GLTF assets + story missions.
// ============================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { WORLD } from './config.js';
import { loadAllModels, updateMixers } from './models.js';
import { buildWorld, createMarker } from './world.js';
import { Player, Car, updateCamera } from './player.js';
import { populateCity } from './npcs.js';
import { Story } from './missions.js';
import { SoundFX } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game-canvas');
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const sound = new SoundFX();
let renderer, scene, camera, composer, bloom;
let player, car, story, city, worldFx;
let started = false, paused = false, freeRoam = false, inCar = false;
let qualityHigh = true, time = 0, lastTime = 0, frameCount = 0;
let cameraYaw = 0, cameraPitch = .26, cameraDistance = 8;
let toastTimer = 0, hurtTimer = 0, wantedCooldown = 0, bustedTimer = 0, damageTimer = 0;
let interactPrompt = null;
let keys = Object.create(null);
const input = { x: 0, z: 0, sprint: false, jump: false, crouch: false, throttle: 0, steer: 0, handbrake: false };
let mobileSprint = false, mobileCrouch = false, touchThrottle = 0, touchHandbrake = false;
let joystickX = 0, joystickZ = 0;
const camTarget = new THREE.Vector3();
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
let drag = null;

function setupRenderer() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isTouch ? 1.4 : 1.8));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b0c30);
  camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, .1, 800);
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 1.05, .72, .78);
  composer.addPass(bloom); composer.addPass(new OutputPass());
  window.addEventListener('resize', onResize);
}
function onResize() {
  if (!renderer) return;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isTouch ? 1.4 : 1.8));
}

function setLoading(p, text) {
  $('loading-bar').style.width = `${Math.round(p * 100)}%`;
  $('loading-text').textContent = text || `Loading real 3D models… ${Math.round(p * 100)}%`;
}

function initGame() {
  // Build actual world after all local GLBs have loaded, so no proxy geometry is needed.
  worldFx = buildWorld(scene);
  player = new Player(scene, 74, 28);
  car = new Car(scene, 80, 5, Math.PI, null);
  city = populateCity(scene);
  story = new Story(scene, player, car, {
    onMission: (m) => { $('mission-title').textContent = m.title; },
    onObjective: (o) => { $('mission-objective').textContent = o; },
    onDialogue: (line, show) => {
      if (!show || !line) { $('dialogue').classList.add('hidden'); return; }
      $('dialogue-speaker').textContent = line[0]; $('dialogue-text').textContent = line[1]; $('dialogue').classList.remove('hidden'); sound.talk();
    },
    onCash: (c) => { $('cash').textContent = `$${c.toLocaleString()}`; },
    onWanted: (n) => { $('wanted').textContent = '★'.repeat(n) + '☆'.repeat(5 - n); $('vignette').classList.toggle('wanted', n > 0); city.cops.forEach((cop, i) => cop.setActive(n > 0 && i < Math.min(n, 2), player.pos)); sound.setSiren(n > 0); },
    onHealth: (n) => { $('health-bar').style.width = `${n}%`; },
    onToast: (s) => toast(s), onPickup: () => sound.pickup(), onJingle: () => sound.jingle(),
    onComplete: () => { $('end-stats').textContent = `Final cash: $${story.cash.toLocaleString()} · Missions completed: 5/5`; $('end-screen').classList.remove('hidden'); $('mission-title').textContent = 'LEONIDA IS YOURS'; $('mission-objective').textContent = 'Free roam. Keep the neon alive.'; freeRoam = true; },
  });
  // Mission 1 character placement + player orientation.
  player.group.rotation.y = Math.PI;
  $('cash').textContent = `$${story.cash.toLocaleString()}`;
  if (isTouch) $('touch-controls').classList.remove('hidden');
  $('hud').classList.remove('hidden');
}

async function loadGame() {
  setupRenderer();
  setLoading(.02, 'Warming up Leonida…');
  const models = await loadAllModels((p, name) => setLoading(.08 + p * .82, `Importing ${name}…`));
  const missing = Object.keys(models).filter((k) => !models[k]);
  if (missing.length) setLoading(.95, `Some models unavailable (${missing.join(', ')}). Continuing…`);
  else setLoading(.95, 'Building the neon city…');
  initGame();
  setLoading(1, missing.length ? 'City ready · some optional models could not load.' : 'Leonida is ready.');
  $('btn-play').disabled = false;
}

function startGame() {
  if (started) return;
  started = true; sound.init();
  $('menu').classList.add('hidden');
  document.body.requestFullscreen?.().catch(() => {});
  lastTime = performance.now(); animate();
}
function restartStory() {
  location.reload();
}
function toast(text) {
  $('toast').textContent = text; $('toast').classList.remove('hidden');
  toastTimer = 2.8;
}

// ---------- Keyboard + mouse / touch camera ----------
window.addEventListener('keydown', (e) => {
  if (e.repeat && ['KeyE', 'Enter', 'Escape', 'KeyP', 'KeyC', 'KeyF', 'KeyG'].includes(e.code)) return;
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  if (e.code === 'KeyE' || e.code === 'Enter') doInteract();
  if (e.code === 'KeyH') $('help-menu').classList.toggle('hidden');
  if (e.code === 'KeyF' && started && !inCar && player.triggerEmote(false)) toast('ALEX · AGREES');
  if (e.code === 'KeyG' && started && !inCar && player.triggerEmote(true)) toast('ALEX · SHAKES HIS HEAD');
  if (e.code === 'KeyC' && started && !inCar) swapPlayerModel();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', (e) => {
  if (!started || paused) return;
  if (e.pointerType === 'mouse' || e.clientX > innerWidth * .38) {
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  cameraYaw -= dx * .006; cameraPitch = THREE.MathUtils.clamp(cameraPitch - dy * .003, -.05, .95);
  drag.x = e.clientX; drag.y = e.clientY;
});
canvas.addEventListener('pointerup', () => { drag = null; });

function doInteract() {
  if (!started) return;
  if (story?.dialogue) { story.advanceDialogue(); return; }
  if (inCar && interactPrompt?.type !== 'finish') { exitCar(); return; }
  if (interactPrompt && ['sofia', 'car', 'finish', 'modi', 'sheru'].includes(interactPrompt.type)) {
    const type = interactPrompt.type;
    if (type === 'car') { enterCar(); story.interact('car'); }
    else story.interact(type);
  }
}
function enterCar() { inCar = true; player.setVisible(false); cameraDistance = 12; $('speed-wrap').classList.remove('hidden'); $('drive-buttons').classList.remove('hidden'); toast('COMET GT · E TO EXIT'); }
function exitCar() {
  inCar = false; player.setVisible(true); const f = car.forward();
  player.pos.set(car.pos.x - f.x * 3, 0, car.pos.z - f.z * 3); cameraDistance = 8; $('speed-wrap').classList.add('hidden'); $('drive-buttons').classList.add('hidden');
}
function swapPlayerModel() {
  const key = player?.cycleModel();
  if (key) toast(key === 'player' ? 'PLAYER MODEL · XBOT' : 'PLAYER MODEL · SOLDIER');
}
function togglePause() {
  if (!started) return;
  paused = !paused; $('pause-menu').classList.toggle('hidden', !paused);
  $('pause-stats').textContent = `Cash $${story.cash.toLocaleString()} · Wanted ${'★'.repeat(story.wanted) || 'None'}`;
}

// buttons
$('btn-play').addEventListener('click', startGame);
$('btn-pause').addEventListener('click', togglePause);
$('btn-resume').addEventListener('click', togglePause);
$('btn-help').addEventListener('click', () => $('help-menu').classList.remove('hidden'));
$('btn-help-close').addEventListener('click', () => $('help-menu').classList.add('hidden'));
$('btn-restart').addEventListener('click', restartStory);
$('btn-again').addEventListener('click', restartStory);
$('btn-freeroam').addEventListener('click', () => { $('end-screen').classList.add('hidden'); freeRoam = true; });
$('btn-busted-ok').addEventListener('click', () => { $('busted-screen').classList.add('hidden'); bustedTimer = 0; if (story) { story.setHealth(100); story.setWanted(0); story.cash = Math.max(0, story.cash - 500); $('cash').textContent = `$${story.cash.toLocaleString()}`; } });
$('btn-quality').addEventListener('click', () => {
  qualityHigh = !qualityHigh; $('btn-quality').textContent = `QUALITY: ${qualityHigh ? 'HIGH' : 'LOW'}`;
  bloom.strength = qualityHigh ? 1.05 : .45; renderer.shadowMap.enabled = qualityHigh;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, qualityHigh ? (isTouch ? 1.4 : 1.8) : 1));
});
$('btn-sound').addEventListener('click', () => { sound.setEnabled(!sound.enabled); $('btn-sound').textContent = sound.enabled ? '🔊' : '🔇'; });
$('dialogue').addEventListener('click', () => story?.advanceDialogue());
$('btn-interact').addEventListener('pointerdown', (e) => { e.preventDefault(); doInteract(); });
$('btn-jump').addEventListener('pointerdown', (e) => { e.preventDefault(); input.jump = true; });
$('btn-jump').addEventListener('pointerup', () => { input.jump = false; });
$('btn-sprint').addEventListener('pointerdown', (e) => { e.preventDefault(); mobileSprint = !mobileSprint; input.sprint = mobileSprint; $('btn-sprint').classList.toggle('active', mobileSprint); });
$('btn-crouch').addEventListener('pointerdown', (e) => { e.preventDefault(); mobileCrouch = !mobileCrouch; input.crouch = mobileCrouch; $('btn-crouch').classList.toggle('active', mobileCrouch); });
$('btn-action').addEventListener('pointerdown', (e) => { e.preventDefault(); if (player?.triggerEmote(false)) toast('ALEX · AGREES'); });
$('btn-avatar').addEventListener('pointerdown', (e) => { e.preventDefault(); swapPlayerModel(); });
$('btn-gas').addEventListener('pointerdown', (e) => { e.preventDefault(); touchThrottle = 1; });
$('btn-gas').addEventListener('pointerup', () => { touchThrottle = 0; });
$('btn-gas').addEventListener('pointerleave', () => { touchThrottle = 0; });
$('btn-brake').addEventListener('pointerdown', (e) => { e.preventDefault(); touchThrottle = -1; touchHandbrake = true; });
$('btn-brake').addEventListener('pointerup', () => { touchThrottle = 0; touchHandbrake = false; });
$('btn-brake').addEventListener('pointerleave', () => { touchThrottle = 0; touchHandbrake = false; });

// joystick: move axis x/z in -1..1, independent touch capture
const joy = $('joystick'), knob = $('joystick-knob');
let joyPointer = null;
joy.addEventListener('pointerdown', (e) => { e.preventDefault(); joyPointer = e.pointerId; joy.setPointerCapture(e.pointerId); moveJoy(e); });
joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyPointer) moveJoy(e); });
joy.addEventListener('pointerup', (e) => { if (e.pointerId === joyPointer) resetJoy(); });
joy.addEventListener('pointercancel', resetJoy);
function moveJoy(e) {
  const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy; const max = r.width * .36;
  const d = Math.hypot(dx, dy); if (d > max) { dx *= max / d; dy *= max / d; }
  knob.style.transform = `translate(${dx}px,${dy}px)`;
  joystickX = dx / max; joystickZ = dy / max;
}
function resetJoy() { joyPointer = null; joystickX = joystickZ = input.x = input.z = 0; knob.style.transform = ''; }

function readInput() {
  const x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  const mx = x || joystickX;
  const mz = z || joystickZ;
  input.sprint = mobileSprint || keys.ShiftLeft || keys.ShiftRight;
  input.jump = input.jump || keys.Space;
  input.crouch = mobileCrouch || keys.ControlLeft || keys.ControlRight;
  if (inCar) {
    const keyboardThrottle = (keys.KeyW || keys.ArrowUp) ? 1 : (keys.KeyS || keys.ArrowDown) ? -1 : 0;
    input.throttle = keyboardThrottle || touchThrottle;
    input.steer = mx;
    input.handbrake = keys.Space || touchHandbrake;
  } else { input.x = mx; input.z = mz; }
}

// ---------- HUD minimap ----------
const mapCanvas = $('minimap'), mapCtx = mapCanvas.getContext('2d');
function drawMinimap(targetPos) {
  const c = mapCtx, w = mapCanvas.width, h = mapCanvas.height, r = w / 2;
  c.clearRect(0, 0, w, h); c.save(); c.beginPath(); c.arc(r, r, r - 2, 0, Math.PI * 2); c.clip();
  c.fillStyle = '#0c1324'; c.fillRect(0, 0, w, h);
  const scale = 0.37, ox = r - player.pos.x * scale, oy = r - player.pos.z * scale;
  const xy = (x, z) => [ox + x * scale, oy + z * scale];
  // blocks/buildings
  c.fillStyle = '#433052';
  for (let x = -170; x <= 60; x += 26) for (let z = -180; z <= 180; z += 26) {
    if (Math.abs(x - WORLD.oceanDriveX) < 16 || Math.abs(x - WORLD.downtownX) < 16 || WORLD.crossRoadsZ.some((q) => Math.abs(z - q) < 14)) continue;
    const [px, py] = xy(x, z); c.fillRect(px - 3, py - 3, 6, 6);
  }
  // roads
  c.strokeStyle = '#b35a96'; c.lineWidth = 4;
  for (const x of [WORLD.oceanDriveX, WORLD.downtownX]) { const [px] = xy(x, 0); c.beginPath(); c.moveTo(px, 0); c.lineTo(px, h); c.stroke(); }
  c.strokeStyle = '#956f72'; c.lineWidth = 3;
  for (const z of WORLD.crossRoadsZ) { const [, py] = xy(0, z); c.beginPath(); c.moveTo(0, py); c.lineTo(w, py); c.stroke(); }
  // ocean / beach
  const [bx] = xy(WORLD.beachX, 0); c.fillStyle = '#c59d5b'; c.fillRect(bx, 0, w - bx, h);
  const [oxw] = xy(WORLD.oceanX, 0); c.fillStyle = '#126197'; c.fillRect(oxw, 0, w - oxw, h);
  // objective beacon
  if (targetPos) { const [tx, ty] = xy(targetPos.x, targetPos.z); c.beginPath(); c.arc(tx, ty, 5, 0, Math.PI * 2); c.fillStyle = '#ffe600'; c.shadowColor = '#ffe600'; c.shadowBlur = 12; c.fill(); c.shadowBlur = 0; }
  // player arrow (always centered)
  const ang = inCar ? car.angle : player.group.rotation.y;
  c.save(); c.translate(r, r); c.rotate(ang); c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 6); c.lineTo(0, 3); c.lineTo(-5, 6); c.closePath(); c.fillStyle = '#fff'; c.shadowColor = '#ff2d95'; c.shadowBlur = 10; c.fill(); c.restore();
  c.restore();
}

// ---------- Render / simulation loop ----------
function animate(now = performance.now()) {
  if (!started) return;
  requestAnimationFrame(animate);
  const dt = Math.min(.05, Math.max(0, (now - lastTime) / 1000)); lastTime = now;
  if (paused || $('help-menu').classList.contains('hidden') === false) { composer.render(); return; }
  time += dt; frameCount++;
  readInput();
  let target;
  if (inCar) {
    const speed = car.update(dt, input.throttle, input.steer, input.handbrake, (v) => { if (v > 18) { hurt(12); sound.thud(); } });
    $('speed').textContent = String(Math.round(speed * 3.6));
    camTarget.copy(car.pos); camTarget.y += .9;
    target = car.pos;
    sound.setEngine(speed / car.maxSpeed);
  } else {
    player.update(dt, { x: input.x, z: input.z }, input.sprint, input.jump, cameraYaw, input.crouch);
    camTarget.copy(player.pos); camTarget.y += 1;
    target = player.pos;
    sound.setEngine(0);
  }
  // Local city simulation
  for (const p of city.peds) p.update(dt);
  for (const a of city.animals) a.update(dt);
  for (const t of city.traffic) t.update(dt, target, inCar);
  for (const [i, cop] of city.cops.entries()) cop.update(dt, target, time + i);
  updateMixers(dt);
  updateCamera(camera, camTarget, cameraYaw, cameraPitch, cameraDistance, dt, inCar ? 2.2 : 1.8);
  // Mission / trigger logic
  if (story && !freeRoam) {
    story.update(dt, target, inCar);
    const safeNear = target.distanceTo(new THREE.Vector3(-130, 0, 130)) < 13;
    story.updateSafehouse(dt, safeNear);
    // mission marker pulsing / objective HUD
    const targetPos = story.getTargetPos();
    if (targetPos) {
      const d = target.distanceTo(targetPos);
      $('mission-distance').textContent = d > 6 ? `${Math.round(d)} m` : '';
    }
    interactPrompt = story.getInteraction(target, inCar);
    if (inCar && story.missions[story.index]?.type === 'final' && target.distanceTo(story.missions[story.index].pos) < 5) interactPrompt = { type: 'finish', label: 'E · HAND OVER THE CASH' };
  if (interactPrompt && (!inCar || interactPrompt.type === 'finish')) {
    $('interact-prompt').textContent = interactPrompt.label; $('interact-prompt').classList.remove('hidden');
  } else $('interact-prompt').classList.add('hidden');
  }
  // Wanted chase + danger
  wantedCooldown -= dt; damageTimer -= dt;
  if (story?.wanted > 0 && wantedCooldown <= 0) {
    const closest = Math.min(...city.cops.filter((c) => c.active).map((c) => c.distanceTo(target)), Infinity);
    if (closest < 4 && damageTimer <= 0) { hurt(inCar ? 5 : 9); damageTimer = 1.3; }
  }
  // Ocean edge + vehicle crash damage
  if (hurtTimer > 0) hurtTimer -= dt;
  if (toastTimer > 0 && (toastTimer -= dt) <= 0) $('toast').classList.add('hidden');
  // NPCs bounce a little; marker anim in mission manager
  drawMinimap(story && !freeRoam ? story.getTargetPos() : null);
  // Reset transient input per frame
  input.jump = false; input.sprint = mobileSprint || !!(keys.ShiftLeft || keys.ShiftRight);
  if (!(keys.KeyW || keys.ArrowUp || keys.KeyS || keys.ArrowDown)) input.throttle = inCar ? touchThrottle : input.throttle;
  if (!(keys.KeyA || keys.KeyD || keys.ArrowLeft || keys.ArrowRight) && !inCar) input.steer = 0;
  // subtle neon bloom breathe
  if (frameCount % 3 === 0) bloom.strength = (qualityHigh ? 1.05 : .45) + Math.sin(time * 1.4) * .05;
  composer.render();
}
function hurt(amount) {
  if (!story) return;
  hurtTimer = .25; $('vignette').classList.add('hurt'); setTimeout(() => $('vignette').classList.remove('hurt'), 220);
  story.setHealth(story.health - amount);
  if (story.health <= 0 && !$('busted-screen').classList.contains('hidden')) return;
  if (story.health <= 0) { $('busted-screen').classList.remove('hidden'); sound.thud(); }
}

loadGame().catch((err) => {
  console.error(err);
  $('loading-text').textContent = 'Could not initialize. Please use a modern browser with WebGL and internet access.';
  $('btn-play').disabled = true;
});
