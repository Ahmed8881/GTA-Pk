// The shapes that street furniture and building details are made of.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
const box = (w, h, d, x, y, z, hex = 0xffffff) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
const rod = (r0, r1, h, x, y, z, hex = 0xffffff, n = 7) => paint(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), hex);
const ball = (r, x, y, z, hex, sy = 1) => paint((r < 0.2 ? new THREE.IcosahedronGeometry(r, 0) : new THREE.SphereGeometry(r, 14, 9)).scale(1, sy, 1).translate(x, y, z), hex);
const join = (...p) => mergeGeometries(p);

// x is along the wall or across the road, +z points out of the building or along the road.
export function kit(props, signs) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), thin = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const K = (name, geo, o, m = mat) => props.kind(name, geo, m, o);
  // --- Houses ---
  K('ledge', box(1, 0.1, 0.62, 0, 0, 0.31), { reach: 150, cap: 5000 });
  K('wall', join(box(0.2, 1.9, 1, 0, 0.85, 0), box(0.3, 0.09, 1, 0, 1.84, 0, 0xd8d2c6), box(0.24, 0.35, 1, 0, 0.1, 0, 0x9a8f7e)), { reach: 210, cap: 2600 });
  const gate = [box(0.38, 2.5, 0.38, -2.05, 1.15, 0, 0xe4ded0), box(0.38, 2.5, 0.38, 2.05, 1.15, 0, 0xe4ded0), box(0.5, 0.1, 0.5, -2.05, 2.44, 0, 0xf4f0e6), box(0.5, 0.1, 0.5, 2.05, 2.44, 0, 0xf4f0e6), ball(0.15, -2.05, 2.62, 0, 0xfff3d0), ball(0.15, 2.05, 2.62, 0, 0xfff3d0)];
  for (const s of [-1, 1]) { gate.push(box(1.78, 1.95, 0.05, s * 0.92, 1.08, 0)); for (let i = 0; i < 4; i++) gate.push(box(1.7, 0.05, 0.09, s * 0.92, 0.3 + i * 0.52, 0, 0xb8b8b8)); for (let i = 0; i < 6; i++) gate.push(box(0.025, 0.24, 0.025, s * (0.2 + i * 0.29), 2.16, 0, 0xc9a24a)); }
  K('gate', join(...gate), { reach: 190, cap: 420 });
  K('porch', join(box(1, 0.28, 3.4, 0, 2.95, 1.7), box(1.02, 0.1, 3.5, 0, 3.12, 1.7, 0xe8e2d6), rod(0.16, 0.18, 2.85, -0.44, 1.42, 3.1, 0xf0ebe0, 10).scale(1, 1, 1), rod(0.16, 0.18, 2.85, 0.44, 1.42, 3.1, 0xf0ebe0, 10)), { reach: 210, cap: 420 });
  const balcony = [box(1, 0.16, 1.3, 0, 0, 0.65), box(1, 0.07, 0.07, 0, 1.0, 1.26, 0x6b5136)];
  for (let i = 0; i <= 10; i++) balcony.push(box(0.012, 0.95, 0.03, -0.49 + i * 0.098, 0.5, 1.26, 0x3b3a39));
  for (const s of [-0.495, 0.495]) balcony.push(box(0.01, 0.92, 1.25, s, 0.5, 0.64, 0xcfc9bc));
  K('balcony', join(...balcony), { reach: 180, cap: 500 });
  K('stair', join(box(3.2, 2.6, 3, 0, 1.3, 0), box(3.5, 0.14, 3.3, 0, 2.66, 0, 0xddd6c8), box(0.95, 2, 0.06, 0.6, 1, 1.52, 0x5b4632)), { reach: 420, cap: 1500 });
  K('tank', join(rod(0.62, 0.66, 1.35, 0, 0.72, 0, 0xffffff, 12), rod(0.25, 0.62, 0.22, 0, 1.5, 0, 0xffffff, 12), box(1.5, 0.08, 1.5, 0, 0.03, 0, 0x7a7266)), { reach: 420, cap: 1500 });
  K('solar', join(...[0, 1, 2].map((i) => paint(new THREE.BoxGeometry(1, 0.05, 2).rotateX(0.5).translate(i * 1.06 - 1.06, 1.1, 0), 0x16243c)), box(3, 0.06, 0.06, 0, 0.65, 0.8, 0xaaaaaa), box(0.06, 1.5, 0.06, -1.3, 0.75, -0.8, 0xaaaaaa), box(0.06, 1.5, 0.06, 1.3, 0.75, -0.8, 0xaaaaaa)), { reach: 300, cap: 500 });
  K('ac', join(box(0.85, 0.6, 0.42, 0, 0, 0.21, 0xe4e4df), paint(new THREE.CircleGeometry(0.23, 12).translate(0.12, 0, 0.425), 0x55585a), box(0.8, 0.04, 0.4, 0, -0.33, 0.2, 0x55524c)), { reach: 110, cap: 900 });
  // --- Shops ---
  K('sign', join(paint(new THREE.PlaneGeometry(1, 1).translate(0, 0, 0.17), 0xffffff)), { reach: 260, cap: 1200, shadow: false }, signs.mat);
  K('signbox', box(1, 1, 0.16, 0, 0, 0.08, 0x4a4743), { reach: 200, cap: 1200 });
  const awn = new THREE.PlaneGeometry(1, 1.7, 10, 1).rotateX(-1.15).translate(0, 0, 0.78); const aw = awn.toNonIndexed(); { const p = aw.attributes.position, a = []; for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, w = Math.floor((x + 0.5) * 10) % 2 ? 1 : 0.35; for (let k = 0; k < 3; k++) a.push(w === 1 ? 0.95 : 1, w === 1 ? 0.93 : w, w === 1 ? 0.88 : w); } aw.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); }
  K('awning', aw, { reach: 170, cap: 400 }, thin);
  K('kiosk', join(box(2.6, 1.05, 1.9, 0, 0.55, 0), box(2.6, 0.12, 1.9, 0, 2.5, 0), box(0.1, 1.5, 1.9, -1.25, 1.75, 0), box(0.1, 1.5, 1.9, 1.25, 1.75, 0), box(2.5, 1.5, 0.08, 0, 1.75, -0.9, 0x6d5a45), box(3, 0.05, 1.1, 0, 2.42, 1.35), ...[0, 1, 2, 3, 4, 5, 6].map((i) => box(0.26, 0.3, 0.22, -1 + i * 0.33, 1.25, 0.6, [0xd23a2c, 0xf0c22c, 0x2a7ac2, 0x3f9a4b, 0xf4f1e6, 0xe07a1f, 0x8c2a7c][i])), ...[0, 1, 2, 3, 4, 5].map((i) => box(0.3, 0.24, 0.12, -0.95 + i * 0.38, 1.9, -0.8, [0xe07a1f, 0x3f9a4b, 0xd23a2c, 0xf4f1e6, 0x2a7ac2, 0xf0c22c][i]))), { reach: 190, cap: 60 });
  const cart = [box(2.1, 0.09, 1.15, 0, 0.88, 0, 0x7a5a35), box(2.1, 0.16, 0.04, 0, 0.98, 0.56, 0x2f6fae), box(2.1, 0.16, 0.04, 0, 0.98, -0.56, 0x2f6fae)];
  for (const x of [-0.75, 0.75]) for (const z of [-0.6, 0.6]) cart.push(paint(new THREE.TorusGeometry(0.34, 0.035, 5, 14).translate(x, 0.36, z), 0x222222), box(0.05, 1.9, 0.05, x * 1.3, 1.4, z * 0.9, 0x8a8a86));
  cart.push(box(2.3, 0.04, 1.4, 0, 2.36, 0));
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) for (let l = 0; l < 2; l++) if (l === 0 || (i + j) % 2) cart.push(paint(new THREE.IcosahedronGeometry(0.105, 0).translate(-0.84 + i * 0.28, 1.0 + l * 0.15, -0.4 + j * 0.26), i < 3 ? 0xe8871e : i < 5 ? 0xb8202a : 0xd8c23a));
  K('cart', join(...cart), { reach: 130, cap: 40 });
  // --- Streets ---
  K('lamp', join(rod(0.07, 0.13, 9, 0, 4.5, 0), box(2.2, 0.08, 0.08, -1.1, 9, 0), box(0.8, 0.1, 0.3, -2.3, 8.97, 0, 0xf2efe2), rod(0.2, 0.22, 0.6, 0, 0.3, 0, 0xc9b13a)), { reach: 420, cap: 500 });
  K('lamp2', join(rod(0.08, 0.15, 10, 0, 5, 0), box(4.6, 0.09, 0.09, 0, 10, 0), box(0.8, 0.1, 0.3, -2.4, 9.97, 0, 0xf2efe2), box(0.8, 0.1, 0.3, 2.4, 9.97, 0, 0xf2efe2), rod(0.2, 0.22, 0.6, 0, 0.3, 0, 0xc9b13a)), { reach: 420, cap: 300 });
  const pole = [rod(0.1, 0.19, 8.6, 0, 4.3, 0, 0xffffff, 6), box(1.9, 0.09, 0.1, 0, 8.1, 0, 0x6d6a62)]; for (const x of [-0.85, 0, 0.85]) pole.push(rod(0.05, 0.07, 0.2, x, 8.26, 0, 0x7a3d2a));
  K('pole', join(...pole), { reach: 320, cap: 420 });
  K('transformer', join(box(2.6, 0.12, 0.5, 0, 5, 0.2, 0x6d6a62), box(1.15, 1.25, 0.75, 0, 5.7, 0.35), ...[-0.5, -0.25, 0, 0.25, 0.5].map((x) => box(0.05, 1, 0.95, x, 5.65, 0.35)), ...[-0.3, 0, 0.3].map((x) => rod(0.05, 0.08, 0.35, x, 6.5, 0.35, 0x7a3d2a))), { reach: 220, cap: 60 });
  // Three sagging wires of unit length along z.
  const wires = []; for (const x of [-0.85, 0, 0.85]) for (let i = 0; i < 8; i++) { const a = i / 8, b = (i + 1) / 8, sag = (t) => -3.2 * t * (1 - t) * 0.32, ya = sag(a), yb = sag(b), w = 0.016; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x, ya - w, a, x, yb - w, b, x, yb + w, b, x, ya - w, a, x, yb + w, b, x, ya + w, a, x - w, ya, a, x - w, yb, b, x + w, yb, b, x - w, ya, a, x + w, yb, b, x + w, ya, a], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(12).fill([0, 1, 0]).flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Array(24).fill(0), 2)); wires.push(paint(g, 0x16181a)); }
  K('wire', join(...wires), { reach: 260, cap: 420, shadow: false }, thin);
  K('board', join(rod(0.06, 0.06, 3.4, -1.5, 1.7, -0.06, 0x8b8f92), rod(0.06, 0.06, 3.4, 1.5, 1.7, -0.06, 0x8b8f92), box(4.06, 1.06, 0.05, 0, 2.9, 0.1, 0xe8ebec)), { reach: 260, cap: 80 });
  K('hoarding', join(rod(0.2, 0.26, 6, -2.8, 3, -0.2, 0x5d6063, 8), rod(0.2, 0.26, 6, 2.8, 3, -0.2, 0x5d6063, 8), box(12.3, 3.3, 0.25, 0, 7.3, 0.02, 0x3a3c3e)), { reach: 460, cap: 60 });
  const disc = (hex, r, z) => paint(new THREE.CircleGeometry(r, 20).translate(0, 2.35, z), hex);
  K('speed', join(rod(0.03, 0.03, 2.6, 0, 1.3, 0, 0x8b8f92), disc(0xc4161c, 0.33, 0.04), disc(0xf6f6f2, 0.25, 0.045), box(0.045, 0.22, 0.004, -0.12, 2.35, 0.05, 0x111111), box(0.12, 0.04, 0.004, -0.07, 2.26, 0.05, 0x111111), box(0.12, 0.04, 0.004, -0.07, 2.35, 0.05, 0x111111), box(0.045, 0.12, 0.004, -0.02, 2.3, 0.05, 0x111111), paint(new THREE.RingGeometry(0.055, 0.1, 14).translate(0.11, 2.35, 0.052), 0x111111)), { reach: 170, cap: 80 });
  K('nopark', join(rod(0.03, 0.03, 2.6, 0, 1.3, 0, 0x8b8f92), disc(0xc4161c, 0.33, 0.04), disc(0x1d3f94, 0.25, 0.045), paint(new THREE.PlaneGeometry(0.56, 0.07).rotateZ(-0.78).translate(0, 2.35, 0.05), 0xc4161c)), { reach: 170, cap: 80 });
  K('signal', join(rod(0.07, 0.09, 5.4, 0, 2.7, 0, 0xd8b42a), box(3.4, 0.08, 0.08, -1.7, 5.3, 0, 0xd8b42a), ...[[0, 3], [-3.2, 4.75]].flatMap(([x, y]) => [box(0.34, 1.05, 0.24, x, y, 0.1, 0x17181a), ...[[0x6b1512, 0.32], [0x7a5a12, 0], [0x29f07a, -0.32]].map(([h, dy]) => paint(new THREE.CircleGeometry(0.11, 12).rotateY(Math.PI).translate(x, y + dy, -0.03), h))])), { reach: 260, cap: 60 });
  K('shelter', join(...[-2.2, 2.2].map((x) => box(0.12, 2.6, 0.12, x, 1.3, -0.7, 0x7f8589)), box(5.2, 0.14, 2, 0, 2.66, 0), box(4.6, 1.5, 0.05, 0, 1.4, -0.72, 0x9fb7c0), box(3.8, 0.08, 0.45, 0, 0.5, -0.4, 0x7a5a3c), box(3.6, 0.45, 0.08, 0, 0.24, -0.4, 0x5f6366), box(5.4, 0.12, 2.2, 0, 0.03, 0, 0xb5afa3)), { reach: 260, cap: 30 });
  K('bench', join(box(1.7, 0.07, 0.45, 0, 0.46, 0, 0x7a5636), box(1.7, 0.4, 0.06, 0, 0.78, -0.22, 0x7a5636), box(0.08, 0.46, 0.45, -0.7, 0.23, 0, 0x34373a), box(0.08, 0.46, 0.45, 0.7, 0.23, 0, 0x34373a)), { reach: 120, cap: 80 });
  K('bin', join(rod(0.24, 0.2, 0.75, 0, 0.5, 0, 0xffffff, 10), rod(0.03, 0.03, 0.9, 0.28, 0.45, 0, 0x55585a)), { reach: 110, cap: 120 });
  const hedge = new THREE.BoxGeometry(0.8, 0.75, 1, 1, 2, 4).translate(0, 0.36, 0); { const p = hedge.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - Math.max(p.getY(i) - 0.4, 0) * 0.35)); hedge.computeVertexNormals(); }
  K('hedge', join(paint(hedge, 0x37521f), ...[...Array(7)].map((_, i) => ball(0.13, ((i * 37) % 7) / 10 - 0.3, 0.72, i / 7 - 0.43, i % 3 ? 0x4a6b28 : 0xb33a5c))), { reach: 120, cap: 500 });
  const rail = [box(0.05, 0.05, 1, 0, 1.05, 0), box(0.05, 0.05, 1, 0, 0.35, 0)]; for (let i = 0; i < 14; i++) rail.push(box(0.025, 0.9, 0.008, 0, 0.6, -0.5 + i / 14)); rail.push(box(0.25, 0.3, 1, 0, 0.12, 0, 0xc8c4ba));
  K('rail', join(...rail), { reach: 200, cap: 700 });
  // --- Petrol stations, mosques, roundabouts ---
  K('canopy', join(box(15, 0.9, 9, 0, 5.2, 0), box(14.6, 0.05, 8.6, 0, 4.73, 0, 0xf2f2ee), ...[[-5, 0], [5, 0]].map(([x, z]) => box(0.5, 4.8, 0.5, x, 2.4, z, 0xe9e9e4)), box(9, 0.16, 1.2, 0, 0.08, 0, 0xb9b4a8), ...[-3, 0, 3].flatMap((x) => [box(0.75, 1.7, 0.5, x, 1, 0), box(0.5, 0.4, 0.52, x, 1.45, 0, 0x101418), box(0.77, 0.25, 0.54, x, 0.4, 0, 0xf2f2ee)])), { reach: 420, cap: 8 });
  K('dome', join(paint(new THREE.SphereGeometry(1, 28, 14, 0, 6.2832, 0, 1.75).scale(1, 1.08, 1).translate(0, 0.35, 0), 0xffffff), rod(1, 1, 0.5, 0, 0.1, 0, 0xf2eee2, 28), rod(0.012, 0.03, 0.5, 0, 1.6, 0, 0xd8b04a), ball(0.05, 0, 1.5, 0, 0xd8b04a)), { reach: 900, cap: 60 });
  K('minaret', join(rod(1, 1.15, 14, 0, 7, 0, 0xf4f1e8, 10), rod(1.6, 1.2, 0.6, 0, 14.2, 0, 0xe8e2d2, 10), rod(0.75, 0.75, 3.2, 0, 16, 0, 0xf4f1e8, 10), rod(1.1, 1, 0.3, 0, 17.6, 0, 0xe8e2d2, 10), ball(0.85, 0, 18.1, 0, 0xffffff, 1.35), rod(0.02, 0.06, 1.3, 0, 19.8, 0, 0xd8b04a)), { reach: 900, cap: 60 });
  K('island', join(rod(1, 1, 0.3, 0, 0.12, 0, 0xd6b23a, 40), rod(0.985, 0.985, 0.34, 0, 0.13, 0, 0x55732f, 40)), { reach: 420, cap: 12 });
  K('flag', join(rod(0.06, 0.12, 14, 0, 7, 0, 0xe6e6e2), box(3.1, 2.2, 0.03, 2.35, 12.6, 0, 0x0b5a34), box(0.85, 2.2, 0.034, 0.45, 12.6, 0, 0xf6f6f2), paint(new THREE.TorusGeometry(0.42, 0.1, 4, 16, 4.6).rotateZ(1.4).translate(2.4, 12.6, 0), 0xf6f6f2)), { reach: 900, cap: 20 });
}
