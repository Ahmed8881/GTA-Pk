// Photo surfaces (Poly Haven, CC0), grass around the player, and striped kerbs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inside } from './physics.js';
import { rng } from './textures.js';

const photos = {};
export async function loadPhotos() {
  const names = ['asphalt', 'asphalt_n', 'grass', 'grass_n', 'forest', 'paving', 'paving_n', 'path', 'bark', 'bark_n', 'marble', 'marble_n', 'plaster', 'plaster_n', 'brick', 'brick_n'], loader = new THREE.TextureLoader();
  await Promise.all(names.map(async (n) => {
    const t = await loader.loadAsync(`textures/${n}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (!n.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace;
    photos[n] = t;
  }));
}
export const photo = (n) => photos[n];

// Lays a photo over a material by world position. It is divided by its own average, so the painted colours keep their overall tone.
export function surface(mat, name, size, { bump = 0.6, steep, walls } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uPhoto: { value: photos[name] }, uSteep: { value: photos[steep || name] }, uBump: { value: photos[name + '_n'] || null } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvGround = ${walls ? 'abs(normal.y) > 0.6 ? position.xz : vec2(position.x + position.z, position.y)' : 'position.xz'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround; uniform sampler2D uPhoto, uSteep, uBump;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 gA = vGround / ${size.toFixed(2)}, gB = mat2(0.8, 0.6, -0.6, 0.8) * vGround / ${(size * 5.3).toFixed(2)};
        ${steep ? 'float hill = smoothstep(0.125, 0.07, diffuseColor.g);' : ''}
        vec3 near = texture2D(uPhoto, gA).rgb / textureLod(uPhoto, gA, 10.0).rgb, far = texture2D(uPhoto, gB).rgb / textureLod(uPhoto, gB, 10.0).rgb;
        ${steep ? 'near = mix(near, texture2D(uSteep, gA).rgb / textureLod(uSteep, gA, 10.0).rgb, hill);' : ''}
        ${steep ? `// Bare and paved ground keeps the grain of the photo but not its green and pink flecks.
        near = mix(vec3(dot(near, vec3(0.3333))), near, smoothstep(0.0, 0.05, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)));` : ''}
        // The second, larger and turned copy hides the repeat.
        diffuseColor.rgb *= near * mix(vec3(1.0), far, ${steep ? '0.55' : '0.4'});`);
    if (photos[name + '_n']) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 gN = (texture2D(uBump, gA).xy * 2.0 - 1.0) * ${bump.toFixed(2)};
        normal = normalize(normal + (viewMatrix * vec4(gN.x, 0.0, -gN.y, 0.0)).xyz);`);
  };
  mat.customProgramCacheKey = () => `surface ${name} ${size} ${bump} ${steep} ${walls}`;
  return mat;
}

function bladeTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d'), r = rng(12);
  for (let i = 0; i < 95; i++) {
    const x = 8 + r() * 240, h = 45 + r() * 78, lean = (r() - 0.5) * 60, w = 1.8 + r() * 2.4, dry = r() < 0.22, f = g.createLinearGradient(0, 128, 0, 128 - h);
    f.addColorStop(0, dry ? '#4d4526' : '#26330f'); f.addColorStop(1, dry ? '#b3a469' : `hsl(${72 + r() * 22},${38 + r() * 18}%,${36 + r() * 16}%)`);
    g.fillStyle = f; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x - w * 0.6 + lean * 0.3, 128 - h * 0.6, x + lean, 128 - h); g.quadraticCurveTo(x + w * 0.8 + lean * 0.3, 128 - h * 0.6, x + w, 128); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const CELL = 5, REACH = 7, TUFTS = 46; // cells of 5 m, seven each way

export class Grass {
  constructor(scene, map, phys, roads) {
    Object.assign(this, { phys, roads, cells: new Map(), time: { value: 0 }, eye: { value: new THREE.Vector3() } });
    this.bare = map.areas.filter((a) => /water|parking/.test(a.k)).map((a) => { const p = a.p.map((v) => v / 10), xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2); return { p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
    const card = new THREE.PlaneGeometry(0.75, 0.3).translate(0, 0.14, 0), tuft = mergeGeometries([0, 1.05, 2.1].map((a) => card.clone().rotateY(a)));
    for (let i = 0, n = tuft.attributes.normal; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    const mat = new THREE.MeshLambertMaterial({ map: bladeTexture(), alphaTest: 0.4, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTime: this.time, uEye: this.eye });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec3 uEye;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 root = instanceMatrix[3].xyz; float tip = uv.y;
        transformed *= 1.0 - smoothstep(${(CELL * REACH * 0.55).toFixed(1)}, ${(CELL * REACH * 0.93).toFixed(1)}, distance(root.xz, uEye.xz));
        transformed.x += tip * tip * (0.035 * sin(uTime * 1.7 + root.x * 0.5 + root.z * 0.3) + 0.015 * sin(uTime * 4.3 + root.x * 2.0));`);
      // Lit from above on both sides, like the ground it grows from.
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    };
    const slots = (this.slots = (REACH * 2 + 1) ** 2);
    this.mesh = new THREE.InstancedMesh(tuft, mat, slots * TUFTS);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceMatrix.array.fill(0);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.free = Array.from({ length: slots }, (_, i) => i);
    scene.add(this.mesh);
  }

  grows(x, z, y) {
    if (this.roads.nearest(x, z).gap < 0.35 || this.phys.collide({ x, z }, 0.4, y, 1) || this.phys.floor(x, z, y + 60) > y + 0.05) return false;
    return !this.bare.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && inside(b.p, x, z));
  }

  fill(cx, cz, slot) {
    const r = rng((cx * 73856093) ^ (cz * 19349663)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    for (let i = 0; i < TUFTS; i++) {
      const x = (cx + r()) * CELL, z = (cz + r()) * CELL, y = this.phys.terrain(x, z), k = 0.55 + r() * 0.75, a = r() * 6.28, tone = 0.6 + r() * 0.35;
      if (this.grows(x, z, y)) m.compose(p.set(x, y - 0.015, z), q.setFromAxisAngle(up, a), s.set(k, k * (0.7 + r() * 0.5), k)); else m.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(slot * TUFTS + i, m); this.mesh.setColorAt(slot * TUFTS + i, c.setRGB(tone, tone * 0.98, tone * 0.85));
    }
  }

  update(dt, at, all) {
    this.time.value += dt; this.eye.value.copy(at);
    const X = Math.floor(at.x / CELL), Z = Math.floor(at.z / CELL);
    let budget = all ? Infinity : 5, changed = false;
    for (const [k, c] of this.cells) if (Math.max(Math.abs(c.x - X), Math.abs(c.z - Z)) > REACH) { this.free.push(c.slot); this.cells.delete(k); }
    for (let ring = 0; ring <= REACH && budget > 0; ring++) for (let j = -ring; j <= ring; j++) for (let i = -ring; i <= ring; i += Math.abs(j) === ring ? 1 : ring * 2 || 1) {
      const x = X + i, z = Z + j, k = `${x},${z}`;
      if (budget <= 0 || this.cells.has(k)) continue;
      const slot = this.free.pop();
      if (slot === undefined) continue;
      this.fill(x, z, slot); this.cells.set(k, { x, z, slot }); budget--; changed = true;
    }
    if (changed) this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}

// Black and yellow kerbs along the main roads, left out wherever another road joins.
export function kerbs(roads, phys) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext('2d'), r = rng(2); g.fillStyle = '#c79a1c'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#1b1b1b'; g.fillRect(64, 0, 64, 32);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '150,142,125' : '70,64,55'},${r() * 0.5})`; g.fillRect(r() * 128, r() * 32, 1 + r() * 4, 1 + r() * 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  const mat = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }), chunks = new Map(), STEP = 4, group = new THREE.Group(), H = 0.17, W = 0.2;
  for (const e of roads.edges) {
    if (!/^(primary|secondary)$/.test(e.road.k) || e.ys) continue;
    for (const side of e.road.o ? [1, -1] : [1]) {
      let last = null;
      for (let i = 0, n = Math.max(Math.round(e.len / STEP), 1); i <= n; i++) {
        const s = (i / n) * e.len, a = {}, b = {}, hw = e.road.w / 2;
        roads.at(e, s, side * (hw + 0.02), a); roads.at(e, s, side * (hw + W), b);
        if (roads.nearest(b.x, b.z, (q) => q.drive).gap < W * 0.6) { last = null; continue; }
        const y = phys.terrain(a.x, a.z) + 0.02, now = [a.x, y, a.z, a.x, y + H, a.z, b.x, y + H, b.z, b.x, y - 0.1, b.z];
        if (last) {
          const key = `${Math.floor(a.x / 1400)}|${Math.floor(a.z / 1400)}`, C = chunks.get(key) || chunks.set(key, { pos: [], uv: [] }).get(key), u0 = (s - STEP) / 1.6, u1 = s / 1.6;
          for (let f = 0; f < 3; f++) { const p = (q, k) => q.slice(k * 3, k * 3 + 3), v0 = f / 3, v1 = (f + 1) / 3; C.pos.push(...p(last, f), ...p(now, f), ...p(now, f + 1), ...p(last, f), ...p(now, f + 1), ...p(last, f + 1)); C.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); }
        }
        last = now;
      }
    }
  }
  for (const C of chunks.values()) {
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(C.pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(C.uv, 2)); q.computeVertexNormals();
    const m = new THREE.Mesh(q, mat); m.receiveShadow = true; group.add(m);
  }
  return group;
}
