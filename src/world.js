// Turns the map data into terrain, roads, buildings, trees and street lamps.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inside } from './physics.js';
import * as tex from './textures.js';
import { surface, kerbs, photo } from './ground.js';
import { buildCity } from './city.js';
import { flyovers } from './flyover.js';

const SPLAT = 3072;

export function buildWorld(scene, map, phys, roads, city, fronts) {
  const props = buildCity(scene, map, phys, roads, city.landmarks, fronts), splat = paintGround(map, phys, roads);
  scene.add(terrain(map, phys, splat));
  scene.add(roadMeshes(roads, phys), kerbs(roads, phys));
  const trees = new Trees(map, phys, roads, city.lawn);
  scene.add(trees.group);
  return { trees, splat, props };
}

const pathOf = (g, p, k) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo((p[i] / 10) * k, (p[i + 1] / 10) * k); };

export function slopeAt(phys, x, z) {
  return Math.hypot(phys.terrain(x + 15, z) - phys.terrain(x - 15, z), phys.terrain(x, z + 15) - phys.terrain(x, z - 15)) / 30;
}

// Paints the whole 8.4 km square into one colour map; the minimap reuses it.
function paintGround(map, phys, roads) {
  const c = document.createElement('canvas');
  c.width = c.height = SPLAT;
  const g = c.getContext('2d'), k = SPLAT / (map.half * 2), r = tex.rng(5);
  const n = map.n - 1, tile = SPLAT / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * map.cell + phys.x0, z = (j + 0.5) * map.cell + phys.z0, s = Math.min(slopeAt(phys, x, z) / 0.16, 1), v = r() * 5;
    g.fillStyle = `rgb(${96 - 46 * s + v},${113 - 49 * s + v},${56 - 22 * s + v})`;
    g.fillRect(i * tile, j * tile, tile + 1, tile + 1);
  }
  g.translate(-phys.x0 * k, -phys.z0 * k);
  const fill = { wood: 'rgba(56,68,36,.9)', park: 'rgba(84,106,52,.85)', pitch: '#6f9a4a', water: '#4b7480', parking: '#6b6a68' };
  for (const kind of ['park', 'wood', 'pitch', 'parking', 'water']) for (const a of map.areas) if (a.k === kind) { pathOf(g, a.p, k); g.fillStyle = fill[kind]; g.fill(); }
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const s of map.streams) { pathOf(g, s.p, k); g.strokeStyle = 'rgba(120,112,86,.8)'; g.lineWidth = (s.k === 'river' ? 8 : 4) * k; g.stroke(); }
  // Paved plots around houses and dusty verges beside roads.
  for (const b of map.buildings) { pathOf(g, b.slice(1), k); g.closePath(); g.strokeStyle = 'rgba(158,148,128,.75)'; g.lineWidth = 7 * k; g.stroke(); }
  for (const rd of roads.list) if (rd.drive) { pathOf(g, rd.p, k); g.strokeStyle = 'rgba(146,134,108,.6)'; g.lineWidth = (rd.w + 4) * k; g.stroke(); }
  return c;
}

function terrain(map, phys, splat) {
  const group = new THREE.Group(), n = map.n, S = 40;
  const mapTex = new THREE.CanvasTexture(splat);
  mapTex.colorSpace = THREE.SRGBColorSpace; mapTex.flipY = false; mapTex.anisotropy = 4;
  const mat = surface(new THREE.MeshLambertMaterial({ map: mapTex }), 'grass', 3.2, { bump: 0.5, steep: 'forest' });
  const H = (i, j) => phys.heights[j * n + i];
  for (let cj = 0; cj < n - 1; cj += S) for (let ci = 0; ci < n - 1; ci += S) {
    const pos = [], nor = [], uv = [], idx = [], w = Math.min(S, n - 1 - ci) + 1, h = Math.min(S, n - 1 - cj) + 1;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = ci + i, b = cj + j, v = new THREE.Vector3(H(Math.max(a - 1, 0), b) - H(Math.min(a + 1, n - 1), b), 2 * map.cell, H(a, Math.max(b - 1, 0)) - H(a, Math.min(b + 1, n - 1))).normalize();
      pos.push(a * map.cell + phys.x0, H(a, b), b * map.cell + phys.z0); nor.push(v.x, v.y, v.z); uv.push(a / (n - 1), b / (n - 1));
      if (i < w - 1 && j < h - 1) { const q = j * w + i; idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
    }
    const m = new THREE.Mesh(geometry(pos, uv, idx, nor), mat);
    m.receiveShadow = true;
    group.add(m);
  }
  // Plain ground beyond the mapped square, so the city fades into haze and not into a void.
  const skirt = new THREE.Mesh(new THREE.RingGeometry(map.half * 0.99, 9000, 4, 1, Math.PI / 4).scale(1.414, 1.414, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6d7048 }));
  skirt.position.set(map.cx, 1, map.cz);
  group.add(skirt);
  return group;
}

export function geometry(pos, uv, idx, nor, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (idx) g.setIndex(idx);
  nor ? g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)) : g.computeVertexNormals();
  return g;
}

function roadMeshes(roads, phys) {
  const kinds = {
    dirt: { photo: ['path', 2.4], t: tex.dirt(), lift: 0.05, off: -2 },
    pave: { photo: ['paving', 3], t: tex.paving(), lift: 0.06, off: -3 },
    plain: { t: tex.road(2), lift: 0.07, off: -4 },
    two: { t: tex.road(2, { dashed: true, edges: true, width: 7.5 }), lift: 0.09, off: -5 },
    main: { t: tex.road(3, { dashed: true, edges: true, width: 10.5 }), lift: 0.11, off: -6 },
  };
  // Cut into 1 km squares, so that streets out of view are skipped.
  const part = (kind, [x, z]) => { const c = (kind.parts ||= new Map()), k = `${Math.floor(x / 1000)}|${Math.floor(z / 1000)}`; return c.get(k) || c.set(k, { lift: kind.lift, coarse: !!kind.photo, pos: [], uv: [], idx: [] }).get(k); };
  const kindOf = (r) => /^(path|track)$/.test(r.k) ? 'dirt' : !r.drive && r.k !== 'busway' ? 'pave' : r.k === 'busway' ? 'plain' : /^(primary|trunk)$/.test(r.k) ? 'main' : /^(secondary|tertiary)$/.test(r.k) ? 'two' : 'plain';
  for (const r of roads.list) {
    if (r.ys) continue;
    const K = part(kinds[kindOf(r)], r.pts[r.pts.length >> 1]), hw = r.w / 2, pts = [];
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [a, b] = [r.pts[i], r.pts[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len / (r.drive ? 9 : 14)));
      for (let s = 0; s < n; s++) pts.push([a[0] + ((b[0] - a[0]) * s) / n, a[1] + ((b[1] - a[1]) * s) / n]);
    }
    pts.push(r.pts.at(-1));
    let along = 0;
    const cols = r.w > 9 ? 4 : r.drive ? 2 : 1;
    pts.forEach((p, i) => {
      const q = pts[Math.max(i - 1, 0)], s = pts[Math.min(i + 1, pts.length - 1)];
      let ax = p[0] - q[0], az = p[1] - q[1], bx = s[0] - p[0], bz = s[1] - p[1];
      const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
      if (la) { ax /= la; az /= la; along += la; } if (lb) { bx /= lb; bz /= lb; }
      let tx = ax + bx, tz = az + bz; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      const mitre = Math.min(1 / Math.max(la && lb ? tx * ax + tz * az : 1, 0.5), 1.6), base = K.pos.length / 3;
      for (let c = 0; c <= cols; c++) {
        const f = c / cols, x = p[0] + tz * hw * (1 - 2 * f) * mitre, z = p[1] - tx * hw * (1 - 2 * f) * mitre;
        K.pos.push(x, phys.terrain(x, z) + K.lift, z); K.uv.push(f, along / (K.coarse ? 2 : 12));
        if (i && c < cols) { const o = base + c, u = o - cols - 1; K.idx.push(u, u + 1, o, o, u + 1, o + 1); }
      }
    });
    // Round asphalt pads close the gaps where roads meet.
    if (r.drive) for (const p of [r.pts[0], r.pts.at(-1)]) {
      const P = part(kinds.plain, p), base = P.pos.length / 3;
      P.pos.push(p[0], phys.terrain(p[0], p[1]) + 0.065, p[1]); P.uv.push(0.5, 0.5);
      for (let s = 0; s <= 12; s++) {
        const a = (s / 12) * Math.PI * 2, x = p[0] + Math.cos(a) * hw, z = p[1] + Math.sin(a) * hw;
        P.pos.push(x, phys.terrain(x, z) + 0.065, z); P.uv.push(0.5 + Math.cos(a) * 0.3, 0.5 + Math.sin(a) * 0.3);
        if (s) P.idx.push(base, base + s + 1, base + s);
      }
    }
  }
  const group = new THREE.Group();
  for (const K of Object.values(kinds)) {
    const mat = new THREE.MeshLambertMaterial({ map: K.t, polygonOffset: true, polygonOffsetFactor: K.off, polygonOffsetUnits: K.off * 4 });
    surface(mat, ...(K.photo || ['asphalt', 2.6]));
    for (const c of K.parts?.values() || []) { const m = new THREE.Mesh(geometry(c.pos, c.uv, c.idx), mat); m.receiveShadow = true; group.add(m); }
  }
  const deck = surface(new THREE.MeshLambertMaterial({ map: kinds.two.t }), 'asphalt', 2.6);
  group.add(flyovers(roads, phys, deck));
  return group;
}

// Near trees are leaf-card meshes; the rest are single billboards, so tens of thousands of trees stay cheap.
class Trees {
  constructor(map, phys, roads, lawn) {
    this.group = new THREE.Group();
    this.R = 110;
    this.center = { value: new THREE.Vector3(1e9, 0, 0) };
    this.cells = new Map();
    this.kinds = ['broad', 'pine'].map((k) => this.makeKind(k));
    this.place(map, phys, roads, lawn);
  }

  makeKind(kind) {
    const r = tex.rng(kind === 'pine' ? 3 : 8), cards = [], pine = kind === 'pine', q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < (pine ? 26 : 30); i++) {
      const f = r(), a = r() * 6.283, y = pine ? 2.6 + f * 6.4 : 2.7 + f * 4.3;
      const rad = pine ? (1 - f) * 1.7 + 0.1 : Math.sin(Math.min(f * 0.8 + 0.2, 1) * 3.14) * 1.9 * Math.sqrt(r()), size = pine ? 2.1 - f * 0.9 : 2.7;
      const g = new THREE.PlaneGeometry(size, size);
      g.applyQuaternion(q.setFromEuler(e.set((r() - 0.5) * 1.6, a, (r() - 0.5) * 0.8))).translate(Math.cos(a) * rad, y, Math.sin(a) * rad);
      // Normals point out of the crown so the whole tree shades like a volume, not like flat cards.
      const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
      for (let k = 0; k < p.count; k++) { v.set(p.getX(k), (p.getY(k) - (pine ? 4 : 4.4)) * 0.9 + 0.8, p.getZ(k)).normalize(); n.setXYZ(k, v.x, v.y, v.z); }
      cards.push(g);
    }
    const leafGeo = mergeGeometries(cards), trunkGeo = new THREE.CylinderGeometry(0.1, 0.24, pine ? 7 : 4.6, 6).translate(0, pine ? 3.5 : 2.3, 0);
    const leafTex = tex.leaves(kind);
    const leafMat = new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide }), trunkMat = new THREE.MeshLambertMaterial({ color: 0x5b4a3a });
    // Double-sided materials flip the normal on back faces, which would undo the crown shading above.
    leafMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };
    const cap = 700, leaf = new THREE.InstancedMesh(leafGeo, leafMat, cap), trunk = new THREE.InstancedMesh(trunkGeo, trunkMat, cap);
    for (const m of [leaf, trunk]) { m.castShadow = true; m.receiveShadow = m === trunk; m.frustumCulled = false; m.count = 0; this.group.add(m); }
    leaf.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide });
    leaf.setColorAt(0, new THREE.Color(1, 1, 1));
    return { leaf, trunk, cap, height: pine ? 10 : 8.6, width: pine ? 5.4 : 6.6, list: [] };
  }

  place(map, phys, roads, [lx, lz, lr]) {
    const r = tex.rng(77), half = map.half - 30, sites = [];
    const areas = map.areas.map((a) => {
      const p = a.p.map((v) => v / 10), xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2);
      return { k: a.k, p, ax: Math.min(...xs), bx: Math.max(...xs), az: Math.min(...zs), bz: Math.max(...zs) };
    });
    const free = (x, z, gap) => Math.abs(x - map.cx) < half && Math.abs(z - map.cz) < half && roads.nearest(x, z).gap > gap && !phys.blocked(x, z, phys.terrain(x, z) + 1) && !phys.collide({ x, z }, 1.6, phys.terrain(x, z), 3);
    const add = (x, z, s, pine) => { sites.push([x, phys.terrain(x, z) - 0.1, z, s, pine ? 1 : 0, r()]); };
    // Margalla forest and mapped woodland: a jittered grid.
    for (let gz = map.cz - half; gz < map.cz + half; gz += 15.5) for (let gx = map.cx - half; gx < map.cx + half; gx += 15.5) {
      const x = gx + r() * 14, z = gz + r() * 14, area = areas.find((a) => x > a.ax && x < a.bx && z > a.az && z < a.bz && inside(a.p, x, z)), s = slopeAt(phys, x, z);
      if (Math.hypot(x - lx - 15, z - lz + 25) < lr && !(area?.k === 'wood' && r() < 0.3)) continue;
      const chance = area?.k === 'wood' ? 0.85 : area?.k === 'park' ? 0.2 : area ? 0 : s > 0.07 ? 0.8 : z < -120 ? 0.55 : 0.06;
      if (r() < chance && free(x, z, 1.5)) add(x, z, (s > 0.07 ? 1 : 0.75) + r() * 0.65, s > 0.2 && r() < 0.45);
    }
    // Tree-lined avenues.
    const o = {};
    for (const e of roads.edges) {
      const main = /^(trunk|primary|secondary|tertiary)$/.test(e.road.k), step = main ? 11 : 26;
      if (!main && !/residential/.test(e.road.k)) continue;
      for (let s = step / 2; s < e.len; s += step) for (const side of e.road.o ? [-1, 1] : [1]) {
        roads.at(e, s + r() * 4, side * (e.road.w / 2 + (main ? 4 + r() * 3 : 2)), o);
        if (r() < 0.75 && free(o.x, o.z, main ? 3 : 1.4)) add(o.x, o.z, (main ? 0.95 : 0.65) + r() * 0.35, false);
      }
    }
    // Lawns around the main monument.
    for (let i = 0; i < 260; i++) { const a = r() * 6.283, d = 125 + r() * 90, x = lx + Math.cos(a) * d * 1.2, z = lz + Math.sin(a) * d; if (free(x, z, 2)) add(x, z, 0.55 + r() * 0.4, r() < 0.15); }

    for (const t of sites) {
      const k = `${Math.floor(t[0] / 60)}|${Math.floor(t[2] / 60)}`;
      this.cells.has(k) ? this.cells.get(k).push(t) : this.cells.set(k, [t]);
    }
    this.count = sites.length;
    this.dim = { value: 1 };
    this.pending = sites;
  }

  // Photographs each near tree once, then uses that picture for all the distant ones.
  bake(renderer, sun, ambient, world) {
    const chunks = new Map();
    for (const t of this.pending) { const k = `${t[4]}|${Math.floor(t[0] / 1400)}|${Math.floor(t[2] / 1400)}`; chunks.has(k) ? chunks.get(k).push(t) : chunks.set(k, [t]); }
    this.pending = null;
    const mats = this.kinds.map((k) => {
      const rt = new THREE.WebGLRenderTarget(256, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.HalfFloatType });
      const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-k.width / 2, k.width / 2, k.height, 0, 0, 40);
      const l = new THREE.DirectionalLight(sun.color, sun.intensity); l.position.set(0.5, 0.8, 0.6);
      scene.add(new THREE.Mesh(k.leaf.geometry, k.leaf.material), new THREE.Mesh(k.trunk.geometry, k.trunk.material), l, ambient.clone());
      cam.position.z = 20; scene.environment = world.environment; scene.environmentIntensity = world.environmentIntensity;
      renderer.setRenderTarget(rt); renderer.setClearColor(0x2c3a1c, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
      const far = new THREE.ShaderMaterial({
        fog: true,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, R: { value: this.R }, dim: { value: 1 } }]),
        vertexShader: `attribute vec4 tree; attribute float tint; uniform vec3 center; uniform float R; varying vec2 vUv; varying float vTint;
          #include <fog_pars_vertex>
          void main() {
            vec3 toCam = cameraPosition - tree.xyz; vec2 d = normalize(toCam.xz);
            float s = distance(tree.xz, center.xz) < R ? 0.0 : tree.w;
            vec3 p = tree.xyz + vec3(d.y * position.x, position.y, -d.x * position.x) * s;
            vUv = uv; vTint = tint;
            vec4 mvPosition = viewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: `uniform sampler2D map; uniform float dim; varying vec2 vUv; varying float vTint;
          #include <fog_pars_fragment>
          void main() {
            vec4 c = texture2D(map, vUv);
            if (c.a < 0.35) discard;
            gl_FragColor = vec4(c.rgb / c.a * vTint * dim, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            #include <fog_fragment>
          }`,
      });
      far.uniforms.center = this.center; far.uniforms.dim = this.dim;
      far.uniforms.map.value = rt.texture;
      return far;
    });
    return { chunks, mats };
  }

  finish(renderer, sun, ambient, world) {
    const { chunks, mats } = this.bake(renderer, sun, ambient, world);
    for (const [key, list] of chunks) {
      const kind = +key[0], k = this.kinds[kind], g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(k.width, k.height).translate(0, k.height / 2, 0);
      g.index = quad.index; g.attributes.position = quad.attributes.position; g.attributes.uv = quad.attributes.uv;
      g.setAttribute('tree', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((t) => t.slice(0, 4))), 4));
      g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(list.map((t) => 0.75 + t[5] * 0.45)), 1));
      const box = new THREE.Box3().setFromPoints(list.map((t) => new THREE.Vector3(t[0], t[1], t[2]))).expandByScalar(12);
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      this.group.add(new THREE.Mesh(g, mats[kind]));
    }
  }

  update(p) {
    if (Math.hypot(p.x - this.center.value.x, p.z - this.center.value.z) < 25) return;
    this.center.value.copy(p);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), scl = new THREE.Vector3(), c = new THREE.Color(), n = [0, 0], span = Math.ceil(this.R / 60);
    const cx = Math.floor(p.x / 60), cz = Math.floor(p.z / 60);
    for (let i = cx - span; i <= cx + span; i++) for (let j = cz - span; j <= cz + span; j++) for (const t of this.cells.get(`${i}|${j}`) || []) {
      const k = this.kinds[t[4]];
      if (Math.hypot(t[0] - p.x, t[2] - p.z) >= this.R || n[t[4]] >= k.cap) continue;
      m.compose(pos.set(t[0], t[1], t[2]), q.setFromAxisAngle(up, t[5] * 6.283), scl.setScalar(t[3]));
      k.leaf.setMatrixAt(n[t[4]], m); k.trunk.setMatrixAt(n[t[4]], m);
      k.leaf.setColorAt(n[t[4]], c.setScalar(0.75 + t[5] * 0.45));
      n[t[4]]++;
    }
    this.kinds.forEach((k, i) => { for (const mesh of [k.leaf, k.trunk]) { mesh.count = n[i]; mesh.instanceMatrix.needsUpdate = true; } k.leaf.instanceColor.needsUpdate = true; });
  }

  // Trunks are thin circles, so they are checked here and not added as solids.
  collide(pos, radius) {
    let hit = null;
    const cx = Math.floor(pos.x / 60), cz = Math.floor(pos.z / 60);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) for (const t of this.cells.get(`${i}|${j}`) || []) {
      const dx = pos.x - t[0], dz = pos.z - t[2], d = Math.hypot(dx, dz), min = radius + 0.25 * t[3];
      if (d >= min || d < 1e-4) continue;
      const k = (min - d) / d;
      pos.x += dx * k; pos.z += dz * k;
      hit = { x: (hit?.x || 0) + dx * k, z: (hit?.z || 0) + dz * k };
    }
    return hit;
  }
}
