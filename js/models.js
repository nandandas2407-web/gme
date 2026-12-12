// ============================================================
// Real-model loader: loads .glb files from assets/models/
// (bundled in this repo) with CDN fallbacks. Provides
// normalized clones + animation-mixer helpers.
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MODELS } from './config.js';

const loader = new GLTFLoader();
const cache = new Map();   // key -> gltf (parsed once, cloned per use)
const inFlight = new Map(); // URL -> promise, deduplicates shared GLB requests
const mixers = [];         // all AnimationMixers, updated by main loop

function loadOne(url) {
  return new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));
}
function loadCached(url) {
  if (!inFlight.has(url)) {
    const promise = loadOne(url).catch((error) => { inFlight.delete(url); throw error; });
    inFlight.set(url, promise);
  }
  return inFlight.get(url);
}

async function loadWithFallback(key, onProgress) {
  const cfg = MODELS[key];
  const urls = [cfg.local, ...cfg.cdn];
  let lastErr = null;
  for (const url of urls) {
    try {
      const gltf = await loadCached(url);
      cache.set(key, gltf);
      return gltf;
    } catch (e) { lastErr = e; /* try next source */ }
  }
  console.warn(`[models] ${key} failed to load:`, lastErr);
  return null;
}

export async function loadAllModels(onProgress) {
  const keys = Object.keys(MODELS);
  const results = {};
  let done = 0;
  await Promise.all(keys.map(async (key) => {
    results[key] = await loadWithFallback(key);
    done++;
    onProgress && onProgress(done / keys.length, MODELS[key].name);
  }));
  return results;
}

export function hasModel(key) { return cache.has(key); }

/** Clone a cached model, normalize its size, return { group, mixer, clips }. */
export function spawnModel(key, { targetHeight, targetLength } = {}) {
  const gltf = cache.get(key);
  if (!gltf) return null;
  // SkeletonUtils rebinds cloned skinned meshes so each NPC animates independently.
  const group = SkeletonUtils.clone(gltf.scene);
  // normalize scale by bounding box
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const cfg = MODELS[key];
  let s = 1;
  if (targetLength) s = targetLength / Math.max(size.x, size.z, 0.001);
  else if (targetHeight) s = targetHeight / Math.max(size.y, 0.001);
  else if (cfg.targetLength) s = cfg.targetLength / Math.max(size.x, size.z, 0.001);
  else if (cfg.targetHeight) s = cfg.targetHeight / Math.max(size.y, 0.001);
  group.scale.multiplyScalar(s);
  // re-center so feet / center sit at y=0
  const box2 = new THREE.Box3().setFromObject(group);
  group.position.y -= box2.min.y;
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  let mixer = null;
  if (gltf.animations && gltf.animations.length) {
    mixer = new THREE.AnimationMixer(group);
    mixers.push(mixer);
  }
  return { group, mixer, clips: gltf.animations || [], clipMap: cfg.clips || {} };
}

export function findClip(clips, name) {
  if (!name || !clips.length) return null;
  const n = name.toLowerCase();
  return clips.find((c) => c.name.toLowerCase() === n)
      || clips.find((c) => c.name.toLowerCase().includes(n))
      || clips[0];
}

const activeActions = new WeakMap();
export function playClip(mixer, clips, name, fade = 0.2) {
  if (!mixer) return null;
  const clip = findClip(clips, name);
  if (!clip) return null;
  const action = mixer.clipAction(clip);
  const prev = activeActions.get(mixer);
  if (prev !== action) {
    if (prev) prev.fadeOut(fade);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = false;
    action.reset(); action.fadeIn(fade); action.play(); activeActions.set(mixer, action);
  }
  return action;
}

export function playClipOnce(mixer, clips, name, fade = 0.12) {
  if (!mixer) return null;
  const clip = findClip(clips, name);
  if (!clip) return null;
  const action = mixer.clipAction(clip);
  const prev = activeActions.get(mixer);
  if (prev && prev !== action) prev.fadeOut(fade);
  action.setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.reset(); action.fadeIn(fade); action.play();
  activeActions.set(mixer, action);
  return action;
}

export function updateMixers(dt) { for (const m of mixers) m.update(dt); }

/** Tint a cloned car body (clones materials so traffic can differ). */
export function tintCar(group, hex) {
  const c = new THREE.Color(hex);
  group.traverse((o) => {
    if (o.isMesh && o.material) {
      o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { if ('color' in m) m.color.copy(c); }
    }
  });
}
