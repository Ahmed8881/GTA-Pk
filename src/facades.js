// Every facade style lives in one texture array, so a whole block of mixed buildings is a single draw call.
import * as THREE from 'three';
import { NIGHT } from './daylight.js';
import { rng } from './textures.js';

const S = 256;

// Each painter covers one 4 m bay by one 3.3 m storey. `glass` also marks where the sky is reflected.
function painters() {
  const base = (g, r, tone, dirt = 0.09) => {
    g.fillStyle = tone; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.045})`; const s = 1 + r() * 4; g.fillRect(r() * S, r() * S, s, s); }
    for (let i = 0; i < 22; i++) { g.fillStyle = `rgba(88,78,62,${r() * dirt})`; g.fillRect(r() * S, 0, 2 + r() * 8, S * (0.3 + r() * 0.7)); }
  };
  const slab = (g, light = '#e9e6df') => { g.fillStyle = 'rgba(35,30,25,.35)'; g.fillRect(0, 14, S, 9); g.fillStyle = light; g.fillRect(0, 0, S, 14); };
  const window = (g, glass, x, y, w, h, { frame = '#f4f2ec', bar = '#4a3b2f', n = 2, grille = false } = {}) => {
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - 4, y - 3, w + 11, h + 12);
    g.fillStyle = frame; g.fillRect(x - 6, y - 6, w + 12, h + 12);
    glass(x, y, w, h);
    g.fillStyle = bar; for (let i = 0; i <= n; i++) g.fillRect(x + (w / n) * i - 2, y, 4, h);
    g.fillRect(x, y - 2, w, 4); g.fillRect(x, y + h * 0.3, w, 3); g.fillRect(x, y + h - 2, w, 4);
    if (grille) { g.fillStyle = 'rgba(235,235,230,.55)'; for (let i = 6; i < w; i += 9) g.fillRect(x + i, y, 1.4, h); }
  };
  const ac = (g, x, y) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 3, y + 4, 42, 32); g.fillStyle = '#dcdcd8'; g.fillRect(x, y, 42, 32); g.fillStyle = '#8b8d8c'; g.beginPath(); g.arc(x + 25, y + 16, 12, 0, 7); g.fill(); g.strokeStyle = 'rgba(70,60,50,.4)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 6, y + 32); g.lineTo(x + 6, S); g.stroke(); };
  const bricks = (g, r, hue, sat, l) => { for (let y = 0; y < S; y += 7) for (let x = (y / 7) % 2 ? -9 : 0; x < S; x += 18) { g.fillStyle = `hsl(${hue + r() * 8},${sat + r() * 12}%,${l + r() * 11}%)`; g.fillRect(x + 1, y + 1, 16, 5.5); } };
  return {
    plaster: (g, glass, r) => { base(g, r, '#d6d2c8'); slab(g); window(g, glass, 74, 60, 108, 112, { grille: true }); },
    stone: (g, glass, r) => {
      base(g, r, '#cfc8ba'); slab(g);
      for (let y = 14; y < S; y += 16) for (let x = 0; x < 60; x += 30) { g.fillStyle = `hsl(${26 + r() * 12},${16 + r() * 18}%,${44 + r() * 22}%)`; g.fillRect(x + 1, y + 1, 28, 14); }
      window(g, glass, 88, 52, 134, 128, { bar: '#2f2a26' });
    },
    brick: (g, glass, r) => { base(g, r, '#8b6a58'); bricks(g, r, 12, 32, 40); window(g, glass, 74, 60, 108, 108); g.fillStyle = '#d9d3c5'; g.fillRect(0, 0, S, 12); },
    modern: (g, glass, r) => { base(g, r, '#e6e4df', 0.04); g.fillStyle = '#6d6a66'; g.fillRect(0, 0, S, 22); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 22, S, 8); window(g, glass, 26, 48, 204, 160, { frame: '#2a2a2b', bar: '#2a2a2b', n: 3 }); g.fillStyle = '#7b5637'; for (let y = 48; y < 212; y += 11) g.fillRect(238, y, 18, 8); },
    flats: (g, glass, r) => {
      base(g, r, '#d8d2c4', 0.13); slab(g);
      g.fillStyle = '#6f695f'; g.fillRect(24, 34, 150, 206); glass(44, 60, 56, 170); g.fillStyle = '#8a6d4e'; g.fillRect(106, 60, 50, 172);
      g.fillStyle = '#ece8de'; g.fillRect(16, 162, 166, 14); g.fillStyle = 'rgba(70,64,56,.95)'; for (let x = 20; x < 180; x += 10) g.fillRect(x, 176, 3, 56); g.fillStyle = '#cfc8b9'; g.fillRect(14, 232, 170, 24);
      for (let i = 0; i < 5; i++) { g.fillStyle = ['#a5423c', '#e6e2d4', '#40648c', '#c9a43c', '#4c7d5c'][(r() * 5) | 0]; g.fillRect(28 + i * 28, 150, 18, 30 + r() * 20); } // washing on the rail
      window(g, glass, 200, 70, 40, 70); ac(g, 198, 168);
    },
    plaza: (g, glass, r) => { base(g, r, '#c9c3b6', 0.2); slab(g, '#d8d3c8'); window(g, glass, 16, 62, 108, 116, { bar: '#8c8f90', frame: '#cfccc4' }); window(g, glass, 140, 62, 100, 116, { bar: '#8c8f90', frame: '#cfccc4' }); ac(g, 52, 196); if (r() < 1) ac(g, 176, 192); },
    glass: (g, glass) => { glass(0, 0, S, S, ['#51798c', '#2f5568', '#27495a']); g.fillStyle = '#b9c2c6'; for (let i = 0; i <= 4; i++) g.fillRect(i * 64 - 2, 0, 4, S); g.fillRect(0, 0, S, 5); g.fillStyle = 'rgba(20,34,44,.55)'; g.fillRect(0, 5, S, 48); g.fillStyle = '#9aa5aa'; g.fillRect(0, 53, S, 3); },
    ribbon: (g, glass, r) => { base(g, r, '#d9d4c9', 0.14); glass(0, 78, S, 112, ['#6b8794', '#33464f', '#1f2d34']); g.fillStyle = '#c4c0b6'; for (let i = 0; i <= 4; i++) g.fillRect(i * 64 - 3, 78, 6, 112); g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(0, 74, S, 14); },
    panel: (g, glass, r) => { base(g, r, '#aeb4b7', 0.05); g.strokeStyle = 'rgba(50,55,60,.5)'; g.lineWidth = 2; for (let i = 0; i <= 2; i++) { g.strokeRect(i * 128, 0, 128, 66); } glass(8, 70, 112, 178, ['#5c7f8f', '#2e4a58', '#1e323c']); glass(136, 70, 112, 178, ['#5c7f8f', '#2e4a58', '#1e323c']); g.fillStyle = '#e3e6e7'; g.fillRect(60, 70, 4, 178); g.fillRect(188, 70, 4, 178); },
    fins: (g, glass, r) => { base(g, r, '#dcd7cc', 0.12); for (let i = 0; i < 4; i++) { glass(i * 64 + 20, 20, 42, 216, ['#5b6d76', '#2b3840', '#1c262b']); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(i * 64 + 20, 20, 13, 216); g.fillStyle = '#c4bfb3'; g.fillRect(i * 64 + 20, 128, 42, 16); } g.fillStyle = '#ebe8e0'; g.fillRect(0, 0, S, 18); },
    arches: (g, glass, r) => { base(g, r, '#ebe8e0', 0.08); for (let i = 0; i < 2; i++) { const x = i * 128 + 24; g.fillStyle = '#5a5e60'; g.beginPath(); g.moveTo(x, 240); g.lineTo(x, 110); g.quadraticCurveTo(x + 4, 62, x + 40, 38); g.quadraticCurveTo(x + 76, 62, x + 80, 110); g.lineTo(x + 80, 240); g.fill(); glass(x + 14, 112, 52, 118); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, 108, 10, 132); } g.fillStyle = '#cdb98e'; g.fillRect(0, 0, S, 8); },
    school: (g, glass, r) => { base(g, r, '#e3d3a4', 0.12); slab(g, '#9c4a35'); for (const x of [16, 136]) window(g, glass, x, 84, 100, 84, { frame: '#efe7cf', bar: '#3f6b4d', n: 3, grille: true }); g.fillStyle = '#9c4a35'; g.fillRect(0, 222, S, 34); },
    // Ground floors of markets: shutters, showrooms and the covered walk that Islamabad's plazas have.
    shutters: (g, glass, r) => { base(g, r, '#a9a294', 0.2); for (let i = 0; i < 2; i++) { const x = i * 128 + 8, up = i ? 0.42 : 1; g.fillStyle = '#23211f'; g.fillRect(x, 64, 112, 192); if (i) { for (let k = 0; k < 90; k++) { g.fillStyle = `hsl(${r() * 360},${40 + r() * 40}%,${35 + r() * 30}%)`; g.fillRect(x + 4 + r() * 96, 120 + ((r() * 7) | 0) * 18, 8 + r() * 6, 12); } } g.fillStyle = ['#6f8894', '#4f7a63'][i]; g.fillRect(x, 64, 112, 192 * up - (i ? 0 : 6)); g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 64; y < 64 + 192 * up; y += 8) g.fillRect(x, y, 112, 2.5); } g.fillStyle = '#5a554c'; g.fillRect(0, 0, S, 58); },
    showroom: (g, glass, r) => { base(g, r, '#3b3a39', 0.05); glass(6, 66, 244, 178, ['#76848a', '#4a4540', '#2d2723']); for (let i = 0; i < 16; i++) { g.fillStyle = `hsla(${r() * 50},${40 + r() * 40}%,${48 + r() * 26}%,.75)`; g.fillRect(16 + r() * 210, 140 + r() * 60, 8 + r() * 14, 20 + r() * 30); } g.fillStyle = 'rgba(255,236,190,.8)'; for (let x = 24; x < 240; x += 40) g.fillRect(x, 82, 18, 4); g.fillStyle = '#c9ccce'; for (const x of [4, 84, 166, 248]) g.fillRect(x, 66, 4, 180); g.fillRect(0, 244, S, 12); },
    veranda: (g, glass, r) => { base(g, r, '#c4bdae', 0.15); g.fillStyle = '#2f2b27'; g.fillRect(30, 40, 226, 216); glass(60, 104, 78, 146); g.fillStyle = '#7e5a3c'; g.fillRect(150, 100, 86, 156); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(30, 40, 226, 46); g.fillStyle = '#d5cfc2'; g.fillRect(0, 0, 30, S); },
    blank: (g, glass, r) => base(g, r, '#d8d4cb', 0.12),
    roof: (g, glass, r) => { base(g, r, '#9a9285', 0); g.strokeStyle = 'rgba(70,62,52,.3)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.strokeRect(i * 64, -4, 64, S + 8); g.strokeRect(-4, i * 64, S + 8, 64); } },
  };
}
const P = painters();
export const LAYER = Object.fromEntries(Object.keys(P).map((k, i) => [k, i]));

export function facadeMaterial() {
  const list = Object.values(P), data = new Uint8Array(S * S * 4 * list.length), c = document.createElement('canvas'), m = document.createElement('canvas');
  c.width = c.height = m.width = m.height = S;
  const g = c.getContext('2d', { willReadFrequently: true }), k = m.getContext('2d', { willReadFrequently: true });
  list.forEach((draw, i) => {
    k.fillStyle = '#000'; k.fillRect(0, 0, S, S); k.fillStyle = '#fff';
    const glass = (x, y, w, h, tones = ['#7f97a6', '#33444f', '#1d282f']) => { const f = g.createLinearGradient(x, y, x + w * 0.6, y + h); tones.forEach((t, j) => f.addColorStop(j / 2, t)); g.fillStyle = f; g.fillRect(x, y, w, h); k.fillRect(x, y, w, h); };
    draw(g, glass, rng(i * 71 + 5));
    const a = g.getImageData(0, 0, S, S).data, b = k.getImageData(0, 0, S, S).data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const from = ((S - 1 - y) * S + x) * 4, to = (i * S * S + y * S + x) * 4;
      data[to] = a[from]; data[to + 1] = a[from + 1]; data[to + 2] = a[from + 2]; data[to + 3] = b[from];
    }
  });
  const t = new THREE.DataArrayTexture(data, S, S, list.length);
  Object.assign(t, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uFacade = { value: t }; s.uniforms.uNight = NIGHT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 face; varying vec3 vFace; varying vec3 vAt; varying vec3 vOut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = face; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vOut = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray uFacade; uniform float uNight; varying vec3 vFace; varying vec3 vAt; varying vec3 vOut;')
      .replace('#include <color_fragment>', `vec4 wall = texture(uFacade, vec3(vFace.xy, floor(vFace.z + 0.5)));
        // Paint tints the walls and leaves the glass alone.
        diffuseColor.rgb *= wall.rgb * mix(vColor.rgb, vec3(1.0), wall.a);`)
      .replace('#include <opaque_fragment>', `vec3 ray = normalize(vAt - cameraPosition), up = reflect(ray, normalize(vOut));
        float facing = 1.0 - abs(dot(ray, normalize(vOut)));
        vec3 sky = mix(vec3(1.15, 1.12, 1.02), vec3(0.34, 0.56, 0.95), smoothstep(0.0, 0.55, up.y));
        sky = mix(vec3(0.16, 0.17, 0.13), sky, smoothstep(-0.06, 0.05, up.y));
        sky *= 1.0 - 0.95 * uNight;
        outgoingLight = mix(outgoingLight, sky, wall.a * (0.16 + 0.6 * facing * facing * facing));
        // Some rooms have their lamps on; white tubes and yellow bulbs.
        vec3 room = floor(vec3(vAt.x + vAt.z, vAt.y, vAt.x - vAt.z) / vec3(2.7, 3.3, 9.0)); float dice = fract(sin(dot(room, vec3(12.99, 78.23, 37.72))) * 43758.5);
        outgoingLight += wall.a * uNight * step(0.62, dice) * mix(vec3(1.5, 0.9, 0.4), vec3(0.95, 1.05, 1.1), step(0.86, dice));
        #include <opaque_fragment>`);
  };
  return mat;
}

// Collects walls and roofs, split into 1 km squares so that whole blocks out of view are skipped.
export class Shell {
  constructor() { this.chunks = new Map(); }

  at(x, z) {
    const k = `${Math.floor(x / 1000)}|${Math.floor(z / 1000)}`;
    if (!this.chunks.has(k)) this.chunks.set(k, { pos: [], nor: [], col: [], face: [], idx: [] });
    return this.chunks.get(k);
  }

  // Four corners in order (bottom a, bottom b, top b, top a); uv in bays and storeys.
  quad(C, a, b, c, d, [u0, v0, u1, v1], layer, tint, foot = 1) {
    const o = C.pos.length / 3, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    C.pos.push(...a, ...b, ...c, ...d); C.face.push(u0, v0, layer, u1, v0, layer, u1, v1, layer, u0, v1, layer);
    for (let i = 0; i < 4; i++) { const s = i < 2 ? foot : 1; C.nor.push(nx, ny, nz); C.col.push(tint[0] * s, tint[1] * s, tint[2] * s); }
    C.idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }

  // Vertical wall seen from outside a clockwise-on-the-map footprint; v = 0 at `ground`.
  wall(C, ax, az, bx, bz, y0, y1, ground, layer, tint, foot = 1, from) {
    const len = Math.hypot(bx - ax, bz - az), bays = Math.max(Math.round(len / 4), 1);
    if (len < 0.05) return;
    // Curved walls come as many short pieces; their windows run on from one piece to the next.
    if (from !== undefined) return this.quad(C, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [from / 4, (y0 - ground) / 3.3, (from + len) / 4, (y1 - ground) / 3.3], layer, tint, foot);
    // Short walls get no window, or it would be squashed.
    this.quad(C, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [0, (y0 - ground) / 3.3, bays, (y1 - ground) / 3.3], len < 2.2 ? LAYER.blank : layer, tint, foot);
  }

  lid(C, p, y, tint = [1, 1, 1], layer = LAYER.roof) {
    const n = p.length / 2, contour = Array.from({ length: n }, (_, i) => new THREE.Vector2(p[i * 2], p[i * 2 + 1])), o = C.pos.length / 3;
    for (const v of contour) { C.pos.push(v.x, y, v.y); C.nor.push(0, 1, 0); C.col.push(...tint); C.face.push(v.x / 8, v.y / 8, layer); }
    for (const f of THREE.ShapeUtils.triangulateShape(contour, [])) C.idx.push(o + f[0], o + f[2], o + f[1]);
  }

  // A plain block on any footprint.
  block(p, y0, y1, layer, tint, ground = y0) {
    let turn = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) turn += p[j] * p[i + 1] - p[i] * p[j + 1];
    if (turn < 0) p = Array.from({ length: p.length / 2 }, (_, i) => p.slice(p.length - 2 - i * 2, p.length - i * 2)).flat();
    const C = this.at(p[0], p[1]), n = p.length / 2;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.wall(C, p[i * 2], p[i * 2 + 1], p[j * 2], p[j * 2 + 1], y0, y1, ground, layer, tint); }
    this.lid(C, p, y1, tint, LAYER.blank);
  }

  finish() {
    const group = new THREE.Group(), mat = facadeMaterial();
    mat.side = THREE.DoubleSide;
    for (const c of this.chunks.values()) {
      const g = new THREE.BufferGeometry();
      for (const [name, a] of [['position', c.pos], ['normal', c.nor], ['color', c.col], ['face', c.face]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3));
      g.setIndex(c.idx);
      const m = new THREE.Mesh(g, mat);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
    this.chunks = null;
    return group;
  }
}
