// Afternoon, sunset and night. Lamps after dark are painted glows, not real lights:
// one more real light rebuilds every shader (a five second freeze) and slows small graphics chips.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './textures.js';

// 0 by day, 1 at night. Shaders of windows, shops and monuments read it.
export const NIGHT = { value: 0 };
const deg = THREE.MathUtils.degToRad;
const TIMES = [
  { name: 'Afternoon', night: 0, from: [52, -38], sun: [0xffe2b8, 5.2], fill: [0xc4d8ee, 0x7d725a, 1.0], fog: [0xb4c6d2, 0.00025], shine: 1, trees: 1, exposure: 0.5 },
  { name: 'Sunset', night: 0.3, from: [83, -62], sun: [0xff9450, 4.2], fill: [0xb9a8bd, 0x6d5a4c, 0.95], fog: [0xc79a80, 0.0004], shine: 0.7, trees: 0.6, exposure: 0.55 },
  { name: 'Night', night: 1, from: [40, 30], sun: [0x9db4e0, 0.9], fill: [0x6f80a8, 0x4c4238, 1.0], fog: [0x10151f, 0.0006], shine: 0.08, trees: 0.13, exposure: 0.85 },
];

let soft;
function glowMaterial() {
  if (soft) return soft;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [t, a] of [[0, 1], [0.25, 0.5], [0.6, 0.12], [1, 0]]) f.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  soft = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -40 });
  return soft;
}
const tint = (g, r, gr, b) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [r, gr, b][i % 3]), 3)); return g; };
const pool = (w, l, x, z, ...c) => tint(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(x, 0.2, z), ...c);
const spot = (d, x, y, z, turn, ...c) => tint(new THREE.PlaneGeometry(d, d).rotateY(turn).translate(x, y, z), ...c);

// Light under the street lamps: drawn only after dark.
export function lampGlow(props) {
  const one = (x, y) => [pool(20, 20, x, 0, 0.7, 0.5, 0.26), spot(1.9, x, y, 0, 0, 1.4, 1.05, 0.6), spot(1.9, x, y, 0, Math.PI / 2, 1.4, 1.05, 0.6)];
  props.kind('lampglow', mergeGeometries(one(-2.3, 8.9)), glowMaterial(), { reach: 420, cap: 500, shadow: false });
  props.kind('lamp2glow', mergeGeometries([...one(-2.4, 9.9), ...one(2.4, 9.9)]), glowMaterial(), { reach: 420, cap: 300, shadow: false });
}

function beams(car) {
  const L = car.len / 2, w = car.bike ? 0 : car.half * 0.72, sides = w ? [-w, w] : [0];
  const parts = [pool(w ? 15 : 9, 44, 0, L + 19, 0.95, 0.88, 0.7)];
  for (const x of sides) parts.push(spot(0.75, x, 0.72, L + 0.06, 0, 1.6, 1.5, 1.25), spot(0.42, x, 0.78, -L - 0.05, 0, 1.3, 0.06, 0.03));
  const m = new THREE.Mesh(mergeGeometries(parts), glowMaterial());
  m.visible = false; car.group.add(m);
  return m;
}

export class Daylight {
  constructor(game, sun, ambient, sunDir) {
    Object.assign(this, { game, sun, ambient, sunDir, at: 0, metals: [], stoneLamps: [] });
    const p = new Float32Array(900 * 3), dice = rng(77);
    for (let i = 0; i < 900; i++) { const a = dice() * 6.2832, y = 0.04 + 0.96 * dice(), r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * 6000, y * 6000, Math.sin(a) * r * 6000], i * 3); }
    this.stars = new THREE.Group();
    this.stars.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: 0xaab4c8, size: 1.6, sizeAttenuation: false, fog: false })));
    const moon = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff6dd, fog: false }));
    moon.position.setFromSphericalCoords(5500, deg(TIMES[2].from[0]), deg(TIMES[2].from[1])); this.stars.add(moon);
    this.stars.visible = false; this.stars.children.forEach((o) => { o.frustumCulled = false; });
    game.scene.add(this.stars);
    // Plain stone and plaster of the monuments is floodlit after dark.
    game.mosque.root.traverse((o) => { const m = o.material; if (m?.isMeshStandardMaterial && !m.userData.flood && !m.emissive.getHex()) this.stoneLamps.push(m); });
    this.set(0);
  }

  set(i) {
    const { game, sun, ambient } = this, T = TIMES[(this.at = i % TIMES.length)], dark = T.night === 1;
    NIGHT.value = T.night;
    this.sunDir.setFromSphericalCoords(1, deg(T.from[0]), deg(T.from[1]));
    sun.color.set(T.sun[0]); sun.intensity = T.sun[1];
    ambient.color.set(T.fill[0]); ambient.groundColor.set(T.fill[1]); ambient.intensity = T.fill[2];
    game.scene.fog.color.set(T.fog[0]); game.scene.fog.density = T.fog[1];
    game.scene.background = dark ? new THREE.Color(T.fog[0]) : null;
    game.sky.visible = !dark; this.stars.visible = dark;
    game.sky.material.uniforms.sunPosition.value.copy(this.sunDir);
    game.scene.environmentIntensity = 0.12 * T.shine;
    for (const m of this.metals) m.envMapIntensity = m.userData.shine * T.shine;
    for (const m of this.stoneLamps) m.emissive.copy(m.color).multiplyScalar(T.night * 0.16);
    game.trees.dim.value = T.trees;
    game.renderer.toneMappingExposure = T.exposure;
    game.props.show(/glow$/, T.night > 0);
    return T.name;
  }

  shiny(m, k) { if (!('shine' in m.userData)) this.metals.push(m); m.userData.shine = k; m.envMapIntensity = k * TIMES[this.at].shine; }

  update(camera) {
    const { game } = this, on = NIGHT.value > 0;
    this.stars.position.copy(camera.position);
    for (const c of game.cars) if (c.beams || on) (c.beams ||= beams(c)).visible = on && c.mode !== 'parked';
  }
}
