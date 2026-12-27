// Honda CD70 and CG125, the two motorcycles seen everywhere in Pakistan. Built from their published length, wheelbase and tyre sizes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colored } from './carmodel.js';
import { plates } from './plates.js';

export const BIKES = {
  cd70: { name: 'Honda CD70', len: 1.9, base: 1.206, r: 0.277, tyre: 0.031, seat: 0.77, paint: 0xa30d12, stripe: ['#e9a81c', '#28368f'], small: true },
  cd70black: { name: 'Honda CD70', len: 1.9, base: 1.206, r: 0.277, tyre: 0.031, seat: 0.77, paint: 0x121214, stripe: ['#d8252a', '#c9ccd0'], small: true },
  cg125: { name: 'Honda CG125', len: 1.912, base: 1.204, r: 0.292, tyre: 0.038, seat: 0.79, paint: 0xa30d12, stripe: ['#e8e8ea', '#23358c'] },
  cg125black: { name: 'Honda CG125', len: 1.912, base: 1.204, r: 0.292, tyre: 0.038, seat: 0.79, paint: 0x111113, stripe: ['#c9ccd0', '#c0161b'] },
};
const BLACK = 0x121214, CHROME = 0xd4d8dc, ALLOY = 0x8f9498, RUBBER = 0x141414;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const tube = (pts, r, hex, seg = 14) => colored(new THREE.TubeGeometry(pts.length > 2 ? new THREE.CatmullRomCurve3(pts) : new THREE.LineCurve3(...pts), pts.length > 2 ? seg : 1, r, 8), hex);
const block = (w, h, d, x, y, z, hex, rx = 0) => colored(new THREE.BoxGeometry(w, h, d, 1, 1, 1).rotateX(rx).translate(x, y, z), hex);
const disc = (r, w, x, y, z, hex) => colored(new THREE.CylinderGeometry(r, r, w, 20).rotateZ(Math.PI / 2).translate(x, y, z), hex);

// Smooth solid through cross-sections [z, halfWidth, bottom, top] with rounded corners.
function loft(sections, n = 20, pow = 0.62) {
  const pos = [], uv = [], idx = [], curve = sections.length;
  sections.forEach(([z, w, b, t], i) => { for (let j = 0; j <= n; j++) { const a = (j / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pos.push(Math.sign(c) * Math.abs(c) ** pow * w, (b + t) / 2 + (Math.sign(s) * Math.abs(s) ** pow * (t - b)) / 2, z); uv.push(i / (curve - 1), (Math.sign(s) * Math.abs(s) ** pow + 1) / 2); } });
  const m = n + 1;
  for (let i = 1; i < curve; i++) for (let j = 0; j < n; j++) { const a = (i - 1) * m + j, b = a + 1, c = i * m + j, d = c + 1; idx.push(a, c, b, b, c, d); }
  for (const [i, f] of [[0, 1], [curve - 1, 0]]) { const o = pos.length / 3, [z, , b, t] = sections[i]; pos.push(0, (b + t) / 2, z); uv.push(i / (curve - 1), 0.5); for (let j = 0; j < n; j++) f ? idx.push(o, i * m + j, i * m + j + 1) : idx.push(o, i * m + j + 1, i * m + j); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function bikeWheel(r, t) {
  const rim = r - t * 1.5, parts = [
    colored(new THREE.TorusGeometry(r - t, t, 10, 40).rotateY(Math.PI / 2), RUBBER),
    colored(new THREE.TorusGeometry(rim, 0.012, 6, 40).scale(1, 1, 2.2).rotateY(Math.PI / 2), CHROME),
    disc(0.062, 0.1, 0, 0, 0, ALLOY), disc(0.02, 0.17, 0, 0, 0, CHROME),
  ];
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2, s = i % 2 ? 0.035 : -0.035, lean = a + (i % 4 < 2 ? 0.28 : -0.28); parts.push(tube([V(s, Math.cos(lean) * 0.055, Math.sin(lean) * 0.055), V(0, Math.cos(a) * rim, Math.sin(a) * rim)], 0.0016, CHROME)); }
  return mergeGeometries(parts.map((g) => (g.deleteAttribute('uv'), g)));
}

function guard(r, from, to, w, hex) {
  const g = new THREE.CylinderGeometry(r, r, w, 22, 3, true, from, to - from), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const e = 1 - 0.09 * (Math.abs(p.getY(i)) / (w / 2)) ** 3; p.setX(i, p.getX(i) * e); p.setZ(i, p.getZ(i) * e); }
  return colored(g.rotateZ(Math.PI / 2), hex);
}

function decal(B) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'), base = '#' + new THREE.Color(B.paint).getHexString();
  g.fillStyle = base; g.fillRect(0, 0, 512, 256);
  // u: front of tank to back, v: underside to top. The swoosh repeats on both sides because v mirrors.
  g.fillStyle = B.stripe[0]; g.beginPath(); g.moveTo(90, 128); g.bezierCurveTo(210, 78, 340, 116, 480, 176); g.lineTo(452, 196); g.bezierCurveTo(330, 150, 220, 140, 90, 128); g.fill();
  g.fillStyle = B.stripe[1]; g.beginPath(); g.moveTo(150, 92); g.bezierCurveTo(250, 62, 360, 92, 470, 140); g.lineTo(462, 152); g.bezierCurveTo(350, 108, 240, 88, 150, 92); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function parts(B) {
  const zf = B.base / 2 + 0.02, zr = zf - B.base, R = B.r, S = B.seat, small = B.small, trim = [], chrome = [], paint = [], fork = [], forkChrome = [];
  // --- frame and engine ---
  trim.push(tube([V(0, 0.83, zf - 0.34), V(0, 0.72, 0.05), V(0, 0.66, zr + 0.1)], 0.022, BLACK), tube([V(0, 0.8, zf - 0.33), V(0, 0.52, zf - 0.42), V(0, 0.3, zf - 0.5)], 0.02, BLACK));
  for (const s of [1, -1]) {
    trim.push(tube([V(s * 0.06, 0.38, zr + 0.42), V(s * 0.1, 0.33, zr + 0.18), V(s * 0.09, R, zr)], 0.016, BLACK)); // swing arm
    chrome.push(tube([V(s * 0.115, R + 0.03, zr), V(s * 0.125, 0.66, zr + 0.11)], 0.017, CHROME));
    paint.push(tube([V(s * 0.125, 0.47, zr + 0.055), V(s * 0.125, 0.67, zr + 0.112)], 0.027, B.paint)); // shock covers
    trim.push(tube([V(s * 0.05, 0.27, 0.02), V(s * 0.27, 0.27, 0.02)], 0.012, BLACK), colored(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8).rotateZ(Math.PI / 2).translate(s * 0.25, 0.27, 0.02), RUBBER));
    trim.push(colored(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 8).rotateZ(Math.PI / 2).translate(s * 0.2, 0.36, zr + 0.28), RUBBER));
  }
  const ey = small ? 0.34 : 0.36;
  trim.push(colored(loft([[0.13, 0.05, ey - 0.09, ey + 0.05], [0.09, 0.1, ey - 0.12, ey + 0.09], [-0.06, 0.12, ey - 0.13, ey + 0.1], [-0.19, 0.1, ey - 0.11, ey + 0.08], [-0.23, 0.05, ey - 0.07, ey + 0.04]]), ALLOY), disc(0.082, 0.27, 0, ey, -0.02, 0xa9aeb2), disc(0.052, 0.29, 0, ey, -0.13, 0xa9aeb2));
  // CD70 cylinder lies almost flat; the CG125's stands up. Fins either way.
  for (let i = 0; i < 9; i++) trim.push(small ? block(0.15 - (i % 2) * 0.01, 0.14, 0.008, 0, ey + 0.03 + i * 0.003, 0.14 + i * 0.017, ALLOY) : block(0.17, 0.008, 0.16, 0, ey + 0.11 + i * 0.02, 0.03 + i * 0.003, ALLOY));
  trim.push(small ? block(0.1, 0.11, 0.17, 0, ey + 0.045, 0.2, 0x6e7276) : block(0.11, 0.2, 0.11, 0, ey + 0.2, 0.045, 0x6e7276), block(0.06, 0.07, 0.09, 0, ey + 0.17, small ? 0.04 : -0.08, 0x55585b));
  // Exhaust along the right-hand side.
  chrome.push(tube(small ? [V(-0.03, ey + 0.02, 0.29), V(-0.1, 0.24, 0.24), V(-0.135, 0.205, 0.05), V(-0.145, 0.215, -0.15)] : [V(-0.02, ey + 0.27, 0.13), V(-0.07, 0.5, 0.25), V(-0.12, 0.25, 0.18), V(-0.145, 0.215, -0.12)], 0.016, CHROME, 22));
  chrome.push(colored(loft([[-0.12, 0.016, 0.2, 0.232], [-0.2, 0.034, 0.19, 0.256], [-0.55, 0.04, 0.205, 0.285], [-0.78, 0.036, 0.222, 0.294], [-0.81, 0.02, 0.24, 0.28]], 14, 1).translate(-0.155, 0, 0), CHROME));
  trim.push(block(0.02, 0.05, 0.4, 0.1, 0.31, zr + 0.2, BLACK)); // chain case
  // --- bodywork ---
  chrome.push(guard(R + 0.045, Math.PI * 0.3, Math.PI * 1.04, 0.125, CHROME).translate(0, R, zr));
  paint.push(colored(loft([[0.1, 0.05, 0.5, 0.66], [0.04, 0.1, 0.48, 0.68], [-0.12, 0.115, 0.47, 0.69], [-0.24, 0.1, 0.52, 0.69], [-0.3, 0.05, 0.6, 0.68]], 20, 0.45), B.paint));
  const seat = colored(loft([[0.1, 0.07, S - 0.07, S - 0.01], [0.06, 0.1, S - 0.09, S + 0.01], [-0.1, 0.125, S - 0.085, S - 0.005], [-0.32, 0.13, S - 0.08, S + 0.015], [-0.55, 0.12, S - 0.07, S + 0.03], [-0.62, 0.08, S - 0.05, S + 0.01]], 20, 0.5), 0x161617);
  const tank = loft([[0.4, 0.045, S - 0.02, S + 0.07], [0.36, 0.085, S - 0.075, S + 0.105], [0.26, 0.118, S - 0.1, S + 0.13], [0.12, 0.112, S - 0.1, S + 0.115], [0.04, 0.085, S - 0.09, S + 0.06], [0.0, 0.05, S - 0.07, S + 0.01]], 24, 0.66);
  chrome.push(colored(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 14).translate(0, S + 0.135, 0.26), CHROME));
  chrome.push(tube([V(0.12, S - 0.05, -0.5), V(0.1, S + 0.06, -0.66), V(0, S + 0.1, -0.7), V(-0.1, S + 0.06, -0.66), V(-0.12, S - 0.05, -0.5)], 0.011, CHROME, 20)); // grab rail
  trim.push(block(0.1, 0.075, 0.05, 0, S - 0.09, zr - 0.21, 0x9c0f10), block(0.02, 0.05, 0.05, 0.1, S - 0.12, zr - 0.18, 0xd9791a), block(0.02, 0.05, 0.05, -0.1, S - 0.12, zr - 0.18, 0xd9791a), block(0.13, 0.13, 0.015, 0, S - 0.2, zr - 0.235, BLACK));
  if (small) trim.push(colored(new THREE.BoxGeometry(0.17, 0.3, 0.012).rotateX(0.28).translate(0, 0.3, 0.42), 0x4b4d50)); // engine guard flap
  // --- steering assembly, built around its own axis at the origin ---
  const top = V(0, 0.92 - R, -0.27), axle = V(0, 0, 0);
  for (const s of [1, -1]) {
    const o = V(s * 0.085, 0, 0);
    forkChrome.push(tube([axle.clone().add(o), axle.clone().lerp(top, 0.62).add(o)], 0.0155, CHROME));
    fork.push(tube([axle.clone().add(o), axle.clone().lerp(top, 0.3).add(o)], 0.021, 0x84898d)); paint.fork ||= []; paint.fork.push(tube([axle.clone().lerp(top, 0.6).add(o), axle.clone().lerp(top, 1).add(o)], 0.025, B.paint));
    forkChrome.push(tube([V(0, top.y + 0.03, top.z - 0.02), V(s * 0.12, top.y + 0.1, top.z - 0.0), V(s * 0.24, top.y + 0.13, top.z - 0.06), V(s * 0.36, top.y + 0.1, top.z - 0.16)], 0.011, CHROME, 16));
    fork.push(tube([V(s * 0.27, top.y + 0.128, top.z - 0.08), V(s * 0.37, top.y + 0.098, top.z - 0.168)], 0.018, RUBBER));
    fork.push(tube([V(s * 0.23, top.y + 0.13, top.z - 0.05), V(s * 0.27, top.y + 0.33, top.z - 0.03)], 0.005, BLACK), colored(new THREE.CylinderGeometry(0.055, 0.055, 0.014, 18).rotateX(Math.PI / 2).translate(s * 0.28, top.y + 0.37, top.z - 0.03), BLACK));
    fork.push(colored(new THREE.SphereGeometry(0.032, 10, 8).translate(s * 0.15, top.y - 0.05, top.z + 0.07), 0xd9791a));
  }
  forkChrome.push(guard(R + 0.04, Math.PI * 0.28, Math.PI * 1.03, 0.11, CHROME));
  forkChrome.push(colored(new THREE.SphereGeometry(0.088, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 1.15).translate(0, top.y - 0.02, top.z + 0.12), small ? BLACK : B.paint));
  const lens = new THREE.SphereGeometry(0.084, 18, 8, 0, Math.PI * 2, 0, 0.9).scale(1, 0.4, 1).rotateX(Math.PI / 2).translate(0, top.y - 0.02, top.z + 0.1);
  fork.push(colored(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 16).rotateX(-0.5).translate(0, top.y + 0.1, top.z + 0.02), BLACK));
  const join = (list) => mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }));
  return { trim: join([...trim, seat]), chrome: join(chrome), paint: join(paint), fork: join([...fork, ...paint.fork]), forkChrome: join(forkChrome), tank, lens, wheel: bikeWheel(R, B.tyre), zf, zr };
}

const cache = {};
export function makeBike(kind) {
  const B = BIKES[kind], C = (cache[kind] ||= { ...parts(B), decal: new THREE.MeshStandardMaterial({ map: decal(B), roughness: 0.22, metalness: 0.2 }) });
  cache.matte ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
  cache.gloss ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.2 });
  cache.chrome ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.95 });
  cache.lens ||= new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.25 });
  const group = new THREE.Group(), body = new THREE.Group(), wheels = [];
  group.add(body);
  body.add(new THREE.Mesh(C.trim, cache.matte), new THREE.Mesh(C.chrome, cache.chrome), new THREE.Mesh(C.paint, cache.gloss), new THREE.Mesh(C.tank, C.decal), plates(null, [0, B.seat - 0.2, C.zr - 0.246], { w: 0.2, h: 0.12 }));
  for (const front of [true, false]) {
    const pivot = new THREE.Group(), mesh = new THREE.Mesh(C.wheel, cache.matte);
    pivot.position.set(0, B.r, front ? C.zf : C.zr); pivot.add(mesh); body.add(pivot);
    if (front) pivot.add(new THREE.Mesh(C.fork, cache.gloss), new THREE.Mesh(C.forkChrome, cache.chrome), new THREE.Mesh(C.lens, cache.lens));
    wheels.push({ pivot, mesh, front, side: 1 });
  }
  group.traverse((o) => { o.castShadow = o.isMesh; });
  const grip = [0.32, 1.05, C.zf - 0.27 - 0.12];
  return { group, body, wheels, bike: true, T: { name: B.name, len: B.len, half: 0.3, r: B.r, seat: B.seat, axles: [C.zf, C.zr], cab: [0, 0, 0, 0, 0, 1.6] }, pose: { hip: [0, B.seat + 0.1, -0.1], grip, foot: [0.2, 0.33, 0.03] } };
}
