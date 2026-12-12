// ============================================================
// LEONIDA: NEON VICE — config & model catalogue
// Every gameplay object is a REAL .glb model stored in
// assets/models/. Each entry lists a local path (bundled in
// this repo) plus CDN fallbacks, so the game still loads if
// a local file is missing.
// ============================================================

export const WORLD = {
  size: 420,            // ground plane size (m)
  beachX: 96,           // sand starts here (east)
  oceanX: 138,          // water starts here
  walkLimitX: 132,      // player cannot walk past this into deep water
  oceanDriveX: 80,      // main boulevard x
  crossRoadsZ: [-95, 0, 95],
  downtownX: -55,
  bounds: 195,          // playable clamp
};

export const MODELS = {
  car: {
    name: 'Comet GT (sports car)',
    local: 'assets/models/car-comet.glb',
    cdn: [
      'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/ferrari.glb',
      'https://raw.githubusercontent.com/mrdoob/three.js/r160/examples/models/gltf/ferrari.glb',
      'https://threejs.org/examples/models/gltf/ferrari.glb',
    ],
    targetLength: 4.6,
  },
  player: {
    name: 'Alex Reyes (Xbot animated player)',
    local: 'assets/models/char-xbot.glb',
    cdn: [
      'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Xbot.glb',
      'https://raw.githubusercontent.com/mrdoob/three.js/r160/examples/models/gltf/Xbot.glb',
    ],
    targetHeight: 1.8,
    clips: { idle: 'idle', walk: 'walk', run: 'run', crouch: 'sneak_pose', emote: 'agree', emote2: 'headShake' },
  },
  playerSoldier: {
    name: 'Alex Reyes (Soldier animated player)',
    local: 'assets/models/char-soldier.glb',
    cdn: [
      'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Soldier.glb',
      'https://raw.githubusercontent.com/mrdoob/three.js/r160/examples/models/gltf/Soldier.glb',
    ],
    targetHeight: 1.8,
    clips: { idle: 'idle', walk: 'walk', run: 'run', crouch: 'walk', emote: 'tpose', emote2: 'idle' },
  },
  npcXbot: {
    name: 'Pedestrian (Xbot)',
    local: 'assets/models/char-xbot.glb',
    cdn: [
      'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Xbot.glb',
      'https://raw.githubusercontent.com/mrdoob/three.js/r160/examples/models/gltf/Xbot.glb',
    ],
    targetHeight: 1.8,
    clips: { idle: 'idle', walk: 'walk', run: 'run' },
  },
  npcCesium: {
    name: 'Pedestrian (CesiumMan)',
    local: 'assets/models/char-cesium.glb',
    cdn: [
      'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/CesiumMan/glTF-Binary/CesiumMan.glb',
      'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CesiumMan/glTF-Binary/CesiumMan.glb',
    ],
    targetHeight: 1.8,
    clips: { idle: 'idle', walk: 'walk', run: 'walk' },
  },
  robot: {
    name: 'ROBO (club bot)',
    local: 'assets/models/char-robot.glb',
    cdn: [
      'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
      'https://raw.githubusercontent.com/mrdoob/three.js/r160/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
    ],
    targetHeight: 1.7,
    clips: { idle: 'idle', walk: 'walking', run: 'running', dance: 'dance' },
  },
  palm: {
    name: 'Palm tree',
    local: 'assets/models/palm-tree.glb',
    cdn: [
      'https://raw.githubusercontent.com/aneskilla/solid-palm-tree/main/Untitled18.glb',
      'https://cdn.jsdelivr.net/gh/aneskilla/solid-palm-tree@main/Untitled18.glb',
    ],
    targetHeight: 9,
  },
  duck: {
    name: 'Beach duck',
    local: 'assets/models/animal-duck.glb',
    cdn: [
      'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/Duck/glTF-Binary/Duck.glb',
      'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Duck.glb',
    ],
    targetHeight: 0.5,
  },
  parrot: {
    name: 'Parrot',
    local: 'assets/models/bird-parrot.glb',
    cdn: ['https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Parrot.glb'],
    targetHeight: 0.6,
  },
  flamingo: {
    name: 'Flamingo',
    local: 'assets/models/bird-flamingo.glb',
    cdn: ['https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Flamingo.glb'],
    targetHeight: 1.2,
  },
  horse: {
    name: 'Beach horse',
    local: 'assets/models/animal-horse.glb',
    cdn: ['https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Horse.glb'],
    targetHeight: 1.6,
  },
  fox: {
    name: 'Park fox',
    local: 'assets/models/animal-fox.glb',
    cdn: [
      'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/Fox/glTF-Binary/Fox.glb',
      'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Fox/glTF-Binary/Fox.glb',
    ],
    targetHeight: 0.6,
    clips: { idle: 'survey', walk: 'walk', run: 'run' },
  },
};

export const NEON = {
  pink: 0xff2d95, cyan: 0x00e5ff, orange: 0xff9f1c, purple: 0xb537f2, yellow: 0xffe600, green: 0x39ff88,
};

export const SIGNS = [
  'VICE', 'LEONIDA', 'NEON', 'HOTEL PALM', 'CLUB SOL', 'BEACH', 'MINT', '24H', 'OCEAN', 'SUNSET', 'ROBO BAR', 'GOLDEN', 'TROPIC', 'STARLITE',
];
