// Lahore's cars and three-wheelers, modelled in Blender (tools/blender/cars.py, trikes.py) from their published sizes.
import * as THREE from 'three';
import { makeBike } from './bike.js';
import { blurRim } from './carmodel.js';
import { plates } from './plates.js';

// front / rear: number plate [height, z]. cabin: [seat z, wheel z, floor, driver's distance from the middle].
export const FLEET = {
  sedan: { name: 'Toyota Corolla', len: 4.62, half: 0.8875, h: 1.475, r: 0.317, tyre: 0.195, axles: [1.365, -1.335], front: [0.47, 2.325], rear: [0.8, -2.295], cabin: [0.12, 0.42, 0.3, 0.36], paint: [0xf2f2ef, 0xf2f2ef, 0xb9bdc0, 0x8b8f94, 0x17191c, 0x5c1016, 0xc9c0a8] },
  civic: { name: 'Honda Civic', len: 4.674, half: 0.901, h: 1.415, r: 0.323, tyre: 0.215, axles: [1.47, -1.265], front: [0.53, 2.35], rear: [0.76, -2.32], cabin: [0.1, 0.44, 0.26, 0.36], paint: [0xf4f4f2, 0x111316, 0x6a7076, 0x7a1118, 0x1c3050] },
  city: { name: 'Honda City', len: 4.44, half: 0.8475, h: 1.477, r: 0.3, tyre: 0.185, axles: [1.35, -1.25], front: [0.47, 2.235], rear: [0.83, -2.2], cabin: [0.1, 0.4, 0.3, 0.36], paint: [0xf2f2ef, 0xb9bdc0, 0x8b8f94, 0x1a1c1f] },
  alto: { name: 'Suzuki Alto', len: 3.395, half: 0.7375, h: 1.49, r: 0.281, tyre: 0.145, axles: [1.175, -1.285], front: [0.52, 1.71], rear: [0.42, -1.71], cabin: [0.02, 0.3, 0.3, 0.33], paint: [0xf2f2ef, 0xf2f2ef, 0x9a9ea2, 0x1f3f78, 0x17191c] },
  hatch: { name: 'Suzuki Cultus', len: 3.6, half: 0.8, h: 1.54, r: 0.285, tyre: 0.165, axles: [1.18, -1.245], front: [0.51, 1.815], rear: [0.44, -1.81], cabin: [0.04, 0.36, 0.32, 0.35], paint: [0xf2f2ef, 0xb9bdc0, 0x5b6065, 0x8c1518, 0x20345c] },
  mehran: { name: 'Suzuki Mehran', len: 3.3, half: 0.7025, h: 1.41, r: 0.255, tyre: 0.145, axles: [1.1, -1.075], front: [0.37, 1.665], rear: [0.39, -1.665], cabin: [0.02, 0.2, 0.27, 0.31], paint: [0xf1f1ee, 0xb9bdc0, 0xf1f1ee, 0x8e9499, 0x8c1518, 0x20345c] },
  van: { name: 'Suzuki Bolan', len: 3.255, half: 0.6975, h: 1.845, r: 0.27, tyre: 0.155, axles: [0.93, -0.91], front: [0.36, 1.64], rear: [0.35, -1.635], cabin: [0.62, 0.88, 0.42, 0.32], paint: [0xf2f2ef, 0xf2f2ef, 0xc9ccce] },
  hilux: { name: 'Toyota Hilux Revo', len: 5.33, half: 0.9275, h: 1.815, r: 0.385, tyre: 0.255, axles: [1.66, -1.425], front: [0.5, 2.68], rear: [0.53, -2.775], cabin: [0.32, 0.66, 0.52, 0.38], paint: [0xf2f2ef, 0x15171a, 0x8b8f94, 0x6b1115] },
  suv: { name: 'Toyota Prado', len: 4.78, half: 0.9425, h: 1.88, r: 0.385, tyre: 0.255, axles: [1.47, -1.32], front: [0.65, 2.405], rear: [0.84, -2.385], cabin: [0.36, 0.7, 0.5, 0.38], paint: [0xf2f2ef, 0x15171a, 0xb9bdc0, 0x4a4238] },
  sportage: { name: 'Kia Sportage', len: 4.485, half: 0.9275, h: 1.635, r: 0.355, tyre: 0.225, axles: [1.34, -1.33], front: [0.52, 2.255], rear: [0.8, -2.24], cabin: [0.16, 0.52, 0.42, 0.37], paint: [0xf2f2ef, 0x15171a, 0x6a7076, 0x1c3050, 0x7a1118] },
  rick: { name: 'auto rickshaw', len: 2.66, half: 0.65, h: 1.7, r: 0.205, tyre: 0.1, axles: [1.12, -0.92], front: [0.99, 0.985], rear: [0.7, -1.345], paint: [0x1d6b3a, 0x1d6b3a, 0xd7a516, 0x1f56a8, 0xa81f22], hire: true,
    pose: { hip: [0, 0.84, 0.1], grip: [0.27, 1.06, 0.55], foot: [0.16, 0.42, 0.5] }, eye: [0, 1.38, 0.22] },
  qingqi: { name: 'Qingqi rickshaw', len: 3.25, half: 0.62, h: 1.86, r: 0.27, tyre: 0.09, axles: [1.34, -0.72], rear: [0.58, -1.485], paint: [0x1b6d8a, 0x1d6b3a, 0xa81f22, 0x5a2a86], hire: true, bike: 'cd70' },
  loader: { name: 'loader rickshaw', len: 3.25, half: 0.62, h: 1.5, r: 0.27, tyre: 0.1, axles: [1.34, -0.8], rear: [0.76, -1.63], paint: [0x1f56a8, 0xa81f22, 0x1d6b3a], hire: true, bike: 'cd70black' },
};
const FAR = 38, HITCH = 0.72;

const parts = {};
let glass, detail, shine;
const paints = new Map();

export function loadFleet(gltf) {
  for (const o of gltf.scene.children) parts[o.name] = o;
  glass = new THREE.MeshStandardMaterial({ color: 0x07090a, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.66, depthWrite: false });
  detail = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
  shine = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.35 });
}

function paint(hex) {
  if (paints.has(hex)) return paints.get(hex);
  const m = new THREE.MeshStandardMaterial({ color: hex, vertexColors: true, roughness: 0.24, metalness: 0.28, side: THREE.DoubleSide });
  // The inside of the shell is dark lining, not paint.
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(0.045);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (!gl_FrontFacing) { roughnessFactor = 1.0; metalnessFactor = 0.0; }'); };
  m.customProgramCacheKey = () => 'paint';
  paints.set(hex, m);
  return m;
}

function part(name, hex) {
  const g = new THREE.Group();
  parts[name].traverse((o) => {
    if (!o.isMesh) return;
    const m = new THREE.Mesh(o.geometry, { paint: paint(hex), glass, detail, shine }[o.material.name]);
    m.castShadow = m.material !== glass; m.receiveShadow = m.material !== glass;
    g.add(m);
  });
  return g;
}

export function makeFleet(type, n = 0) {
  const F = FLEET[type], hex = F.paint[n % F.paint.length], group = new THREE.Group(), body = new THREE.Group(), near = new THREE.Group(), lod = new THREE.LOD(), wheels = [];
  group.add(body); body.add(lod);
  near.add(part(type, hex), plates(F.front && [0, ...F.front], [0, ...F.rear], { bus: F.hire }));
  lod.addLevel(near, 0).addLevel(part(type + '_far', hex), FAR, 0.05);
  const wheel = (x, z) => {
    const pivot = new THREE.Group(), mesh = part('w_' + type, 0xffffff);
    pivot.position.set(x, F.r, z); pivot.add(mesh); group.add(pivot);
    if (x < 0) for (const m of mesh.children) m.rotation.y = Math.PI;
    wheels.push({ pivot, mesh, front: z > 0, side: 1, rim: x ? blurRim(mesh, F.r * 0.64, F.tyre * 0.47, Math.sign(x)) : null });
    return pivot;
  };
  let pose = F.pose, eye = F.eye;
  if (F.bike) {
    // A CD70 with its back wheel taken off and the trailer bolted on.
    const b = makeBike(F.bike), [front, back] = b.wheels;
    b.body.remove(back.pivot);
    b.body.children.filter((o) => o.isMesh).at(-1).removeFromParent();
    for (const o of [...b.body.children]) { o.position.z += HITCH; body.add(o); }
    wheels.push(front);
    const shift = ([x, y, z]) => [x, y, z + HITCH];
    pose = { hip: shift(b.pose.hip), grip: shift(b.pose.grip), foot: shift(b.pose.foot) };
    eye = [0, b.T.seat + 0.8, HITCH + 0.05];
    for (const s of [1, -1]) wheel(s * 0.555, F.axles[1]);
  } else if (type === 'rick') {
    wheel(0, F.axles[0]).add(part('rick_fork', hex));
    for (const s of [1, -1]) wheel(s * 0.57, F.axles[1]);
  } else {
    for (const z of F.axles) for (const s of [1, -1]) wheel(s * (F.half - F.tyre / 2 - 0.018), z);
    const [z, w, floor, x] = F.cabin;
    pose = { hip: [0, floor + 0.34, z - 0.08], grip: [0.17, floor + 0.52, w], foot: [0.12, floor + 0.08, w + 0.24], x: -x, roof: F.h - 0.11 };
    eye = [x, F.h * 0.79, z - 0.02];
  }
  return { group, body, near, wheels, pose, T: { ...F, eye } };
}
