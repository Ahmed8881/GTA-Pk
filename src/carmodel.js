// Everyday Islamabad cars from a few numbers each. One smooth shell per car; the shader cuts the wheel arches
// and draws glass, lamps, grille, plates and door seams, so a whole car is two draw calls and no downloads.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { geometry } from './world.js';
import { plates } from './plates.js';

// Mehran: 3300 x 1405 x 1410 mm, 2175 mm wheelbase, 12-inch wheels. Bolan and Corolla follow their published sizes too.
// face: [lamp centre (share of half width), lamp drop below bonnet, lamp half width, lamp half height, slant]; bumper: height of the black bumpers
// st: body stations [z, halfWidth, bottom, belt, centreTop]; cab: [windscreenBase, roofFront, roofRear, rearBase, roofHalfWidth, height]
export const TYPES = {
  mehran: {
    name: 'Suzuki Mehran', len: 3.3, half: 0.7025, r: 0.255, axles: [1.1, -1.075], doors: [0.6, -0.2, -0.94], top: 34, cab: [0.8, 0.22, -1.1, -1.56, 0.55, 1.41], square: 0.15,
    face: [0.77, 0.085, 0.17, 0.07, 0], bumper: 0.2,
    st: [[1.65, 0.62, 0.3, 0.68, 0.71], [1.635, 0.675, 0.23, 0.73, 0.76], [1.52, 0.695, 0.2, 0.755, 0.8], [1.1, 0.7, 0.19, 0.795, 0.86], [0.76, 0.7025, 0.19, 0.835, 0.9], [0, 0.7025, 0.19, 0.86, 0.91], [-0.95, 0.7025, 0.19, 0.88, 0.92], [-1.42, 0.7, 0.2, 0.89, 0.93], [-1.6, 0.68, 0.24, 0.88, 0.92], [-1.65, 0.62, 0.3, 0.8, 0.84]],
  },
  sedan: {
    name: 'Toyota Corolla', len: 4.6, half: 0.89, r: 0.32, axles: [1.38, -1.3], doors: [0.86, -0.12, -1.0], top: 48, cab: [1.02, 0.2, -0.95, -1.72, 0.6, 1.45],
    st: [[2.31, 0.5, 0.36, 0.56, 0.6], [2.26, 0.68, 0.24, 0.64, 0.68], [2.12, 0.8, 0.19, 0.7, 0.76], [1.75, 0.87, 0.17, 0.77, 0.86], [1.05, 0.89, 0.17, 0.85, 0.96], [0, 0.89, 0.17, 0.9, 0.97], [-1.1, 0.89, 0.17, 0.93, 1.0], [-1.7, 0.87, 0.18, 0.95, 1.05], [-2.12, 0.82, 0.22, 0.94, 1.04], [-2.27, 0.72, 0.3, 0.86, 0.95], [-2.31, 0.56, 0.38, 0.7, 0.75]],
  },
  hatch: {
    name: 'Suzuki Cultus', len: 3.45, half: 0.74, r: 0.27, axles: [1.08, -1.08], doors: [0.62, -0.2, -0.92], top: 36, cab: [0.84, 0.28, -1.22, -1.6, 0.54, 1.42],
    st: [[1.73, 0.46, 0.34, 0.6, 0.64], [1.69, 0.6, 0.24, 0.7, 0.74], [1.56, 0.69, 0.18, 0.76, 0.82], [1.2, 0.73, 0.17, 0.81, 0.9], [0.8, 0.74, 0.17, 0.85, 0.95], [0, 0.74, 0.17, 0.88, 0.95], [-0.95, 0.74, 0.17, 0.9, 0.96], [-1.45, 0.72, 0.2, 0.91, 0.97], [-1.67, 0.65, 0.28, 0.88, 0.95], [-1.72, 0.52, 0.36, 0.72, 0.78]],
  },
  suv: {
    name: 'Toyota Prado', len: 4.8, half: 0.94, r: 0.39, axles: [1.42, -1.36], doors: [0.9, -0.1, -1.02], top: 44, cab: [1.1, 0.42, -1.75, -2.14, 0.68, 1.84],
    st: [[2.41, 0.62, 0.46, 0.84, 0.9], [2.35, 0.78, 0.34, 0.96, 1.02], [2.2, 0.88, 0.28, 1.02, 1.09], [1.8, 0.93, 0.27, 1.05, 1.15], [1.1, 0.94, 0.27, 1.08, 1.19], [0, 0.94, 0.27, 1.1, 1.18], [-1.3, 0.94, 0.27, 1.12, 1.19], [-2, 0.92, 0.3, 1.13, 1.2], [-2.3, 0.84, 0.36, 1.1, 1.17], [-2.38, 0.7, 0.46, 0.92, 0.98]],
  },
  van: {
    name: 'Suzuki Bolan', square: 0.16, face: [0.74, 0.16, 0.19, 0.085, 0], bumper: 0.24, len: 3.6, half: 0.72, r: 0.27, axles: [0.95, -1.15], doors: [1.32, 0.42, -0.5], top: 32, cab: [1.66, 1.16, -1.62, -1.74, 0.6, 1.86],
    st: [[1.8, 0.5, 0.4, 0.78, 0.82], [1.77, 0.64, 0.26, 0.92, 0.97], [1.66, 0.71, 0.2, 0.97, 1.02], [1.2, 0.72, 0.19, 0.98, 1.02], [0, 0.72, 0.19, 0.98, 1.02], [-1.4, 0.72, 0.19, 0.98, 1.02], [-1.7, 0.7, 0.24, 0.97, 1.01], [-1.79, 0.56, 0.36, 0.8, 0.84]],
  },
};
export const PAINTS = [0xf2f2ef, 0xf2f2ef, 0xb9bdc0, 0x8b8f94, 0x17191c, 0x5c1016, 0x1c3050, 0x4d5b52, 0xc9c0a8];

const smooth = (a, b, k) => a + (b - a) * k * k * (3 - 2 * k);

function shell(T) {
  // Lower body: rings of points lofted through the stations. kind 0 = body, 1 = cabin.
  const pos = [], idx = [], cab = [];
  const rows = [];
  for (let i = 0; i + 1 < T.st.length; i++) for (let k = 0; k < 4; k++) rows.push(T.st[i].map((v, c) => (c ? smooth(v, T.st[i + 1][c], k / 4) : v + ((T.st[i + 1][c] - v) * k) / 4)));
  rows.push(T.st.at(-1));
  const profile = ([, w, b, e, t]) => {
    const h = [[w * 0.72, b], [w * 0.93, b + 0.02], [w * 0.985, b + 0.09], [w, b + (e - b) * 0.4], [w * 1.0, b + (e - b) * 0.68], [w * 0.985, e - 0.05], [w * 0.95, e], [w * 0.86, e + (t - e) * 0.5], [w * 0.6, e + (t - e) * 0.84], [w * 0.3, e + (t - e) * 0.97], [0, t]];
    return [...h, ...h.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  };
  const n = profile(rows[0]).length;
  rows.forEach((r, i) => {
    for (const [x, y] of profile(r)) { pos.push(x, y, r[0]); cab.push(0, 0, 0); }
    if (i) for (let j = 0; j < n; j++) { const a = (i - 1) * n + j, b = (i - 1) * n + ((j + 1) % n), c = i * n + j, d = i * n + ((j + 1) % n); idx.push(a, c, b, b, c, d); }
  });
  for (const [ring, z, flip] of [[0, rows[0][0] + 0.015, 1], [rows.length - 1, rows.at(-1)[0] - 0.015, 0]]) {
    const c = pos.length / 3, r = rows[ring];
    pos.push(0, (r[2] + r[4]) / 2, z); cab.push(0, 0, 0);
    for (let j = 0; j < n; j++) { const a = ring * n + j, b = ring * n + ((j + 1) % n); flip ? idx.push(c, a, b) : idx.push(c, b, a); }
  }
  // Cabin: rounded-rectangle rings rising to the roof, then closing over the top.
  const [z0, z1, z2, z3, rw, H] = T.cab, beltAt = (z) => { let i = 0; while (i < T.st.length - 2 && T.st[i + 1][0] > z) i++; const a = T.st[i], b = T.st[i + 1], k = Math.min(Math.max((a[0] - z) / (a[0] - b[0]), 0), 1); return [a[1] + (b[1] - a[1]) * k, a[3] + (b[3] - a[3]) * k]; };
  const M = 56, first = pos.length / 3, lower = T.half * 0.93, levels = [0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.82, 0.92, 1, 1.02, 1.04, 1.05];
  const inset = [0, 0, 0, 0, 0, 0, 0, 0.012, 0.055, 0.2, 0.45, 0.62];
  levels.forEach((v, li) => {
    const f = Math.min(v, 1), bulge = Math.sin(f * Math.PI) * 0.035, zf = z0 + (z1 - z0) * f + bulge, zr = z3 + (z2 - z3) * f - bulge, w = lower + (rw - lower) * f + bulge * 0.8 - inset[li] * rw, mid = (zf + zr) / 2, hl = (zf - zr) / 2 - inset[li] * (zf - zr) * 0.4;
    for (let j = 0; j < M; j++) {
      const a = (j / M) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = T.square || 0.24; // superellipse: rectangular with rounded corners
      const x = Math.sign(c) * Math.abs(c) ** e * w, z = mid + Math.sign(s) * Math.abs(s) ** e * hl, [, belt] = beltAt(z), yb = belt - 0.03, crown = 1 - ((z - mid) / hl) ** 2;
      pos.push(x, li < 8 ? yb + (H - 0.05 - yb) * v : H - 0.05 + [0.02, 0.036, 0.046, 0.05][li - 8] * (0.4 + 0.6 * crown), z);
      cab.push(1 + f, Math.abs(x) / w, (z - zr) / (zf - zr));
    }
    if (li) for (let j = 0; j < M; j++) { const a = first + (li - 1) * M + j, b = first + (li - 1) * M + ((j + 1) % M), c = a + M, d = b + M; idx.push(a, c, b, b, c, d); }
  });
  const c = pos.length / 3; pos.push(0, H + 0.002, (z1 + z2) / 2); cab.push(2, 0, 0.5);
  for (let j = 0; j < M; j++) idx.push(first + (levels.length - 1) * M + j, c, first + (levels.length - 1) * M + ((j + 1) % M));
  const g = geometry(pos, null, idx);
  g.setAttribute('cab', new THREE.Float32BufferAttribute(cab, 3));
  return g;
}

function paint(T, color) {
  const L = T.st[0][0], B = T.st.at(-1)[0], nose = T.st[2], tail = T.st.at(-3);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.25, side: THREE.DoubleSide, envMapIntensity: 1.1 });
  const u = {
    uAxle: { value: new THREE.Vector4(T.axles[0], T.axles[1], T.r, T.r * 1.2) },
    uDoor: { value: new THREE.Vector3(...T.doors) },
    uEnds: { value: new THREE.Vector4(L, B, nose[3], tail[3]) },
    uFace: { value: new THREE.Vector4(...(T.face || [0.79, 0.075, 0.22, 0.062])) },
    uStyle: { value: new THREE.Vector2(T.face ? T.face[4] : 0.5, T.bumper || 0) },
    uSize: { value: new THREE.Vector3(T.half, nose[2], tail[2]) },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 cab; varying vec3 vCab; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCab = cab; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vCab; varying vec3 vP;
      uniform vec4 uAxle, uEnds, uFace; uniform vec2 uStyle; uniform vec3 uDoor, uSize;
      float box(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; float e = max(d.x, d.y); float w = fwidth(e) + 0.004; return 1.0 - smoothstep(-w, w, e); }
      float line(float d, float w) { float a = fwidth(d) + 1e-4; return (1.0 - smoothstep(w, w + a, abs(d))) * min(1.0, w * 3.0 / a); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float rough = 0.3, metal = 0.25; vec3 lamp = vec3(0.0);
        float ax = abs(vP.x);
        if (vCab.x < 0.5) {
          float arch = min(distance(vP.zy, vec2(uAxle.x, uAxle.z)), distance(vP.zy, vec2(uAxle.y, uAxle.z)));
          if (arch < uAxle.w && ax > uSize.x * 0.55) discard;
          vec3 dark = vec3(0.018);
          float side = smoothstep(0.86, 0.9, ax / uSize.x);
          float k = side * max(max(line(vP.z - uDoor.x, 0.004), line(vP.z - uDoor.y, 0.004)), line(vP.z - uDoor.z, 0.004)) * step(uSize.y + 0.08, vP.y);
          k = max(k, 1.0 - smoothstep(uSize.y + 0.05, uSize.y + 0.06, vP.y));
          float handle = side * max(box(vP.zy, vec2(uDoor.y + 0.14, uEnds.z + 0.06), vec2(0.085, 0.013)), box(vP.zy, vec2(uDoor.z + 0.14, uEnds.z + 0.08), vec2(0.085, 0.013)));
          k = max(k, handle * 0.8);
          diffuseColor.rgb = mix(diffuseColor.rgb, dark, k); rough = mix(rough, 0.6, k);
          // Older cars: black bumpers front and rear, and a rubbing strip along the doors.
          float ends = max(smoothstep(uEnds.x - 0.24, uEnds.x - 0.23, vP.z), 1.0 - smoothstep(uEnds.y + 0.2, uEnds.y + 0.21, vP.z));
          float bump = step(0.01, uStyle.y) * max(ends * (1.0 - smoothstep(uSize.y + uStyle.y, uSize.y + uStyle.y + 0.006, vP.y)), side * line(vP.y - uSize.y - uStyle.y - 0.06, 0.014));
          diffuseColor.rgb = mix(diffuseColor.rgb, dark * 1.6, bump); rough = mix(rough, 0.75, bump); metal = mix(metal, 0.0, bump);
          if (vP.z > uEnds.x - 0.42) {
            float h = uEnds.z, b = uSize.y;
            float grille = box(vec2(ax, vP.y), vec2(0.0, h - uFace.y - 0.01), vec2(uSize.x * (uStyle.y > 0.0 ? uFace.x - uFace.z : 0.42), uStyle.y > 0.0 ? uFace.w : 0.045)) + box(vec2(ax, vP.y), vec2(0.0, b + 0.13), vec2(uSize.x * 0.56, 0.06)) * (1.0 - step(0.01, uStyle.y));
            float amber = step(0.01, uStyle.y) * box(vec2(ax, vP.y), vec2(uSize.x * 0.7, b + uStyle.y * 0.55), vec2(0.07, 0.025));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.28, 0.02), amber);
            grille *= smoothstep(uEnds.x - 0.3, uEnds.x - 0.25, vP.z);
            diffuseColor.rgb = mix(diffuseColor.rgb, dark * (0.6 + 1.6 * step(0.5, fract(vP.y * 38.0))), min(grille, 1.0));
            float hl = box(vec2(ax + (vP.y - h) * uStyle.x, vP.y), vec2(uSize.x * uFace.x, h - uFace.y), vec2(uSize.x * uFace.z, uFace.w));
            vec3 lens = mix(vec3(0.12), vec3(0.95), smoothstep(0.05, 0.03, abs(distance(vec2(ax, vP.y), vec2(uSize.x * 0.76, h - 0.075)))));
            diffuseColor.rgb = mix(diffuseColor.rgb, lens, hl); lamp += lens * hl * 0.55; rough = mix(rough, 0.06, hl);
          }
          if (vP.z < uEnds.y + 0.36) {
            float h = uEnds.w;
            float tl = box(vec2(ax, vP.y), vec2(uSize.x * (uStyle.y > 0.0 ? 0.88 : 0.84), h - 0.15), vec2(uSize.x * (uStyle.y > 0.0 ? 0.11 : 0.2), uStyle.y > 0.0 ? 0.11 : 0.085));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.012, 0.012), tl); lamp += vec3(0.32, 0.0, 0.0) * tl; rough = mix(rough, 0.1, tl);
            float low = 1.0 - smoothstep(uSize.z + 0.12, uSize.z + 0.13, vP.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, dark, low);
          }
        } else {
          // Cabin: vCab = (1 + height, sideways 0..1, rear-to-front 0..1). Glass everywhere except pillars and roof.
          float v = vCab.x - 1.0, glass = smoothstep(0.05, 0.08, v) * (1.0 - smoothstep(0.86, 0.89, v));
          float corner = smoothstep(0.88, 0.9, vCab.y) * max(smoothstep(0.93, 0.945, vCab.z), 1.0 - smoothstep(0.055, 0.07, vCab.z));
          float side = smoothstep(0.93, 0.95, vCab.y);
          float bp = side * max(line(vP.z - uDoor.y, 0.035), line(vP.z - uDoor.z - 0.02, 0.04));
          glass *= 1.0 - max(corner, bp * 0.0);
          vec3 tint = mix(vec3(0.012, 0.016, 0.018), vec3(0.05, 0.06, 0.065), v);
          tint = mix(tint, vec3(0.012), bp);
          diffuseColor.rgb = mix(diffuseColor.rgb, tint, glass);
          rough = mix(rough, 0.04, glass); metal = mix(metal, 0.0, glass);
        }
        if (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.01); rough = 1.0; metal = 0.0; lamp = vec3(0.0); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lamp;');
  };
  m.customProgramCacheKey = () => 'car';
  return m;
}

export const colored = (g, hex) => {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
};

export function wheel(r) {
  const w = r * 0.62, parts = [
    colored(new THREE.LatheGeometry([[r * 0.66, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.36], [r, w * 0.36], [r * 0.93, w / 2], [r * 0.66, w / 2]].map(([x, y]) => new THREE.Vector2(x, y)), 24), 0x121212),
    colored(new THREE.CylinderGeometry(r * 0.66, r * 0.66, w * 0.5, 20), 0x1b1c1e),
    colored(new THREE.TorusGeometry(r * 0.64, r * 0.035, 5, 24).rotateX(Math.PI / 2).translate(0, w * 0.46, 0), 0xb4b8bb),
    colored(new THREE.CylinderGeometry(r * 0.15, r * 0.17, w * 0.2, 10).translate(0, w * 0.36, 0), 0xb4b8bb),
  ];
  for (let i = 0; i < 5; i++) for (const s of [-0.13, 0.13]) parts.push(colored(new THREE.BoxGeometry(r * 0.52, w * 0.12, r * 0.09).translate(r * 0.37, w * 0.37, 0).rotateY((i * Math.PI * 2) / 5 + s), 0xb4b8bb));
  return mergeGeometries(parts).rotateZ(-Math.PI / 2); // hub faces +x
}

// Real spokes smear into a disc at speed; without this they strobe and seem to turn backwards.
let blurTex;
export function blurRim(spokes, radius, out, side = 1) {
  if (!blurTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [k, v] of [[0, 'rgba(190,194,198,1)'], [0.2, 'rgba(150,154,158,.95)'], [0.3, 'rgba(95,98,102,.75)'], [0.75, 'rgba(120,124,128,.7)'], [0.9, 'rgba(200,204,208,.95)'], [1, 'rgba(60,60,62,0)']]) f.addColorStop(k, v);
    g.fillStyle = f; g.fillRect(0, 0, 128, 128);
    blurTex = new THREE.CanvasTexture(c); blurTex.colorSpace = THREE.SRGBColorSpace;
  }
  const mat = new THREE.MeshStandardMaterial({ map: blurTex, transparent: true, opacity: 0, metalness: 0.6, roughness: 0.35, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 32).rotateY((Math.PI / 2) * side).translate(out * side, 0, 0), mat);
  disc.visible = false;
  spokes.add(disc);
  return { fade(k) { disc.visible = k > 0.02; mat.opacity = k * 0.92; } };
}

const cache = {};
export function makeCar(type, color) {
  const T = TYPES[type], C = (cache[type] ||= {
    shell: shell(T), wheel: wheel(T.r), paints: {},
    trim: mergeGeometries([
      colored(new THREE.BoxGeometry(T.half * 1.45, T.r * 1.5, T.len * 0.82).translate(0, T.r * 1.15, 0), 0x070707),
      ...[-1, 1].flatMap((s) => [
        colored(new THREE.SphereGeometry(0.1, 10, 8).scale(0.95, 0.72, 0.6).translate(s * (T.half + 0.08), T.st[4][3] + 0.13, T.cab[0] - 0.34), 0x18191b),
        colored(new THREE.BoxGeometry(0.12, 0.03, 0.05).translate(s * T.half, T.st[4][3] + 0.08, T.cab[0] - 0.34), 0x18191b),
      ]),
    ]),
  });
  cache.trimMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 });
  const group = new THREE.Group(), body = new THREE.Group(), wheels = [];
  body.add(plates(
    [0, T.st[0][2] + 0.07 + (T.bumper ? 0.02 : 0.1), T.st[0][0] + 0.03],
    [0, T.bumper ? T.st.at(-1)[2] + 0.32 : T.st.at(-3)[3] - 0.2, T.st.at(-1)[0] - (T.bumper ? 0.025 : 0.03)]));
  body.add(new THREE.Mesh(C.shell, (C.paints[color] ||= paint(T, color))), new THREE.Mesh(C.trim, cache.trimMat));
  group.add(body);
  for (const z of T.axles) for (const s of [1, -1]) {
    const pivot = new THREE.Group(), m = new THREE.Mesh(C.wheel, cache.trimMat);
    pivot.position.set(s * (T.half - T.r * 0.3), T.r, z);
    if (s < 0) m.rotation.y = Math.PI;
    pivot.add(m); group.add(pivot); wheels.push({ pivot, mesh: m, front: z > 0, side: s, rim: blurRim(m, T.r * 0.68, T.r * 0.31) });
  }
  group.traverse((o) => { o.castShadow = o.isMesh && !o.material.transparent; });
  return { group, body, wheels, T };
}
