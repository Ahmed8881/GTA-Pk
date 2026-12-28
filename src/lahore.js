// Lahore's monuments: models built in Blender (tools/blender), placed on their mapped footprints.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stone } from './stone.js';

// x, z, turn, how far the model's own zero lies above the ground
const PLACES = { minar: [-1.4, -1.4, 0, 0], badshahi: [60.98, 486.55, 0.1958, 4.4], hazuri: [219.3, 454.8, 0.1953, 0], fort: [0, 0, 0, 0] };

export const MODELS = Object.keys(PLACES);

export function buildLahore(scene, phys, map, roads, models) {
  const root = new THREE.Group();
  scene.add(root);
  for (const [name, [x, z, turn, lift]] of Object.entries(PLACES)) {
    const { gltf, body } = models[name], c = Math.cos(turn), s = Math.sin(turn), y = phys.terrain(x, z) + lift;
    const at = (px, pz) => [x + px * c + pz * s, z - px * s + pz * c];
    gltf.scene.position.set(x, y, z);
    gltf.scene.rotation.y = turn;
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.material = stone(o.material.name);
      o.castShadow = o.receiveShadow = true;
    });
    root.add(gltf.scene);
    for (const [poly, y0, y1] of body.solids) { const p = []; for (let i = 0; i < poly.length; i += 2) p.push(...at(poly[i], poly[i + 1])); phys.addSolid(p, y + y0, y + y1); }
    for (const r of body.ramps) { const [rx, rz] = at(r.x, r.z), dx = r.dx * c + r.dz * s, dz = -r.dx * s + r.dz * c; phys.addRamp({ ...r, x: rx, z: rz, dx, dz, y0: y + r.y0, y1: y + r.y1 }); }
  }
  // Garden pools lie just above the lawn.
  const g = [];
  for (const a of map.areas) if (a.k === 'water') {
    const p = a.p.map((v) => v / 10), x = p[0], z = p[1];
    if (Math.hypot(x - 130, z - 300) > 420) continue;
    const s = new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: p.length / 2 }, (_, i) => new THREE.Vector2(p[i * 2], -p[i * 2 + 1])))).rotateX(-Math.PI / 2).translate(0, phys.terrain(x, z) + 0.05, 0);
    s.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(s.attributes.position.count * 3).fill(1), 3));
    g.push(s);
  }
  if (g.length) { const m = new THREE.Mesh(mergeGeometries(g), stone('water')); m.receiveShadow = true; root.add(m); }
  return { root, spawn: { x: 78, y: phys.terrain(78, 52), z: 52, heading: Math.atan2(-78, -52) } };
}
