# LEONIDA: NEON VICE

A GTA VI–inspired, playable neon coastal-city story game built in **Three.js**. It features imported animated GLB characters, a sports car, palm trees, wildlife, sunset/ocean atmosphere, glowing neon signage, story missions, driving, wanted stars, pickups, a minimap, and desktop + mobile controls.

> Fan-made tribute; not affiliated with or endorsed by Rockstar Games. No GTA game assets are included.

## Run it

Serve this directory over HTTP (ES modules and GLB assets do not load correctly from `file://`):

```bash
python3 -m http.server 4173 --bind 0.0.0.0
```

Open `http://localhost:4173` locally. The Arena preview uses the same app server. Three.js r160, its required loader/post-processing modules, every 3D `.glb` model, and the poster are bundled in this repository; the game can run without a CDN.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Walk / drive | WASD or arrow keys | Left joystick |
| Look around | Drag mouse on the scene | Drag on right side of the scene |
| Interact / enter / exit | E | E button |
| Sprint | Hold Shift | Toggle RUN |
| Crouch | Hold Ctrl | Toggle CROUCH |
| Emote | F agrees, G head shake | ACT agrees |
| Swap player GLB | C toggles Xbot / Soldier | SWAP |
| Jump / handbrake | Space | JUMP / BRAKE |
| Accelerate / reverse | W / S | GAS / BRAKE |
| Pause / help | Escape / P, H, or HUD buttons | HUD buttons |

Walk to a glowing marker and interact when prompted. Follow the yellow waypoint on the minimap, collect the neon cash cases, and clear your wanted level at the safehouse.

## Story

Alex Reyes is fresh out of prison. Sofia Marquez and her club, Club Sol, give Alex a way back into Leonida: find the Comet GT, recover three stolen cash cases, lose the VCPD, and deliver the money at the marina. Modi Ji and Sheru Bhai appear as optional, talkable cameo NPCs around the city. Complete five missions, then roam freely. Their cameos use the bundled generic rigged character models, not photorealistic likenesses.

## Assets and implementation

- `assets/models/` contains the actual imported GLB files used for the Comet, characters, palms, birds, and animals. The player can switch between the animated Xbot and Soldier GLBs; idle, walk, run, crouch, and gesture actions use clips embedded in those models.
- `vendor/three/` contains the Three.js r160 core and only the loader, skeleton utility, and post-processing add-ons this game uses; its license is included.
- `assets/poster.jpg` is original generated menu key art.
- `js/` contains the Three.js scene, GLTFLoader catalogue, player/car controls, NPC simulation, story system, sound synth, and UI.
- City infrastructure (terrain, road surfaces, building shells, neon sign textures, lighting) is procedural scene dressing; the character, vehicle, tree, and wildlife props are real imported GLB models.
- Model source links and attribution notes: [`assets/ATTRIBUTION.md`](assets/ATTRIBUTION.md).

## Browser support

Use a current browser with WebGL 2. The game is tuned for both desktop and touch screens. It reduces pixel ratio and offers a low-quality mode for slower devices.
