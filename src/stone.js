// Materials for the Blender models. Photos and drawn patterns are laid on by position in metres, so the models carry no texture coordinates.
import * as THREE from 'three';
import { photo } from './ground.js';
import { NIGHT } from './daylight.js';
import { rng } from './textures.js';

const draw = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  f(c.getContext('2d'), rng(w + h));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};
const flower = (g, x, y, r, petals, fill, heart) => {
  g.fillStyle = fill;
  for (let i = 0; i < petals; i++) { const a = (i / petals) * 6.283; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.46, r * 0.22, a, 0, 6.283); g.fill(); }
  g.fillStyle = heart; g.beginPath(); g.arc(x, y, r * 0.2, 0, 6.283); g.fill();
};
const vine = (g, pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([a, b, c, d, e, f], i) => { if (!i) g.moveTo(a, b); else g.bezierCurveTo(a, b, c, d, e, f); }); g.stroke(); };

const PATTERNS = {
  // Painted plaster in the gateway: cream with a net of stars and red and ochre flowers.
  tile: () => draw(512, 512, (g) => {
    g.fillStyle = '#e6d3a0'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#7d5a34'; g.lineWidth = 5;
    for (let i = -512; i < 1024; i += 128) for (const s of [1, -1]) { g.beginPath(); g.moveTo(i, s > 0 ? 0 : 512); g.lineTo(i + 512, s > 0 ? 512 : 0); g.stroke(); }
    for (let x = 0; x <= 512; x += 128) for (let y = 0; y <= 512; y += 128) { flower(g, x, y, 40, 8, '#9c2f22', '#e9b64a'); flower(g, x + 64, y + 64, 36, 6, '#4d6040', '#b5442c'); flower(g, x + 64, y, 17, 5, '#c07a2c', '#6e2017'); flower(g, x, y + 64, 17, 5, '#c07a2c', '#6e2017'); }
  }),
  // Relief stucco inside the prayer hall: buff with dark brown arabesques.
  paint: () => draw(512, 512, (g) => {
    g.fillStyle = '#cfb698'; g.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 128) for (let y = 0; y < 512; y += 128) {
      g.strokeStyle = '#5c4334'; g.lineWidth = 7; g.strokeRect(x + 8, y + 8, 112, 112);
      g.lineWidth = 3; g.strokeRect(x + 18, y + 18, 92, 92);
      for (const s of [1, -1]) { vine(g, [[x + 64, y + 64], [x + 64 + s * 40, y + 30, x + 64 + s * 45, y + 95, x + 64 + s * 8, y + 100]], 4, '#5c4334'); vine(g, [[x + 64, y + 64], [x + 64 + s * 38, y + 96, x + 64 + s * 44, y + 26, x + 64 + s * 10, y + 28]], 4, '#5c4334'); }
      flower(g, x + 64, y + 64, 22, 8, '#8d4a36', '#e7d6ba'); for (const [a, b] of [[28, 28], [100, 28], [28, 100], [100, 100]]) flower(g, x + a, y + b, 10, 5, '#6b4a38', '#e7d6ba');
    }
  }),
  inlay: () => draw(256, 512, (g) => {
    g.fillStyle = '#ddcdb4'; g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 256) for (let x = 0; x < 256; x += 128) {
      g.fillStyle = '#eee4d2'; g.strokeStyle = '#a27a5c'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 14, y + 240); g.lineTo(x + 14, y + 90); g.quadraticCurveTo(x + 18, y + 40, x + 64, y + 18); g.quadraticCurveTo(x + 110, y + 40, x + 114, y + 90); g.lineTo(x + 114, y + 240); g.closePath(); g.fill(); g.stroke();
      vine(g, [[x + 64, y + 235], [x + 58, y + 190, x + 70, y + 150, x + 64, y + 90]], 4, '#6f7a50');
      for (const [a, b, r] of [[64, 80, 20], [40, 125, 14], [88, 125, 14], [38, 175, 13], [90, 175, 13]]) { vine(g, [[x + 64, y + b + 35], [x + 64, y + b + 20, x + a, y + b + 20, x + a, y + b]], 3, '#6f7a50'); flower(g, x + a, y + b, r, 6, '#a63f2e', '#e2b45a'); }
    }
  }),
  // Lozenge mosaic on the vault under the petals.
  mosaic: () => draw(256, 256, (g) => {
    g.fillStyle = '#4b2a22'; g.fillRect(0, 0, 256, 256);
    for (let x = 0; x <= 256; x += 64) for (let y = 0; y <= 256; y += 64) { g.fillStyle = (x + y) % 128 ? '#5e3a2c' : '#3f3a35'; g.beginPath(); g.moveTo(x, y - 32); g.lineTo(x + 32, y); g.lineTo(x, y + 32); g.lineTo(x - 32, y); g.fill(); flower(g, x, y, 15, 4, '#d9c6a6', '#a5462c'); flower(g, x + 32, y + 32, 13, 4, '#c98f5a', '#e8dcc4'); }
    g.strokeStyle = '#d8c8ac'; g.lineWidth = 4;
    for (let i = -256; i < 512; i += 64) for (const s of [1, -1]) { g.beginPath(); g.moveTo(i + 32, s > 0 ? 0 : 256); g.lineTo(i + 288, s > 0 ? 256 : 0); g.stroke(); }
  }),
  // Rows of prayer places.
  carpet: () => draw(256, 512, (g, r) => {
    g.fillStyle = '#7c1f22'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,0,0' : '255,170,140'},${r() * 0.09})`; g.fillRect(r() * 256, r() * 512, 2, 2); }
    g.strokeStyle = '#d9b36a'; g.lineWidth = 7; g.strokeRect(12, 12, 232, 488);
    g.lineWidth = 4; g.beginPath(); g.moveTo(36, 480); g.lineTo(36, 190); g.quadraticCurveTo(44, 100, 128, 52); g.quadraticCurveTo(212, 100, 220, 190); g.lineTo(220, 480); g.closePath(); g.stroke();
    flower(g, 128, 150, 26, 8, '#d9b36a', '#7c1f22');
  }),
  // Glazed tile mosaic of the Picture Wall.
  tilework: () => draw(256, 256, (g) => {
    g.fillStyle = '#c9b487'; g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 128) for (let y = 0; y < 256; y += 128) { g.fillStyle = (x + y) % 256 ? '#2f6a72' : '#3f6b45'; g.fillRect(x + 8, y + 8, 112, 112); g.strokeStyle = '#d8b04c'; g.lineWidth = 6; g.strokeRect(x + 16, y + 16, 96, 96); flower(g, x + 64, y + 64, 40, 8, '#d9a03c', '#8f3324'); }
  }),
  lattice: () => draw(128, 128, (g) => {
    g.fillStyle = '#17120f'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#e4ddd0'; g.lineWidth = 9;
    for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128], [64, 64]]) { g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(x + Math.cos(i * 1.047) * 42, y + Math.sin(i * 1.047) * 42); g.stroke(); }
    g.strokeRect(0, 0, 128, 128);
  }),
  // Inscribed slabs, seen from a few steps away.
  script: () => draw(256, 256, (g, r) => {
    g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#2f2d2a'; g.textAlign = 'center'; g.font = '46px "Noto Nastaliq Urdu","Urdu Typesetting","Segoe UI",serif';
    ['پاکستان', 'لاہور', '۲۳ مارچ ۱۹۴۰', 'پاکستان'].forEach((t, i) => g.fillText(t, 128 + (r() - 0.5) * 20, 44 + i * 62));
  }),
};

// colour, photo or pattern, its size in metres, roughness, bump
const STONES = {
  red: [0xbb7558, 'marble', 4.6, 0.92, 0.7], marble: [0xe4ddd0, 'marble', 7, 0.5, 0.35], buff: [0xb99a78, 'marble', 4.6, 0.95, 0.7], step: [0xa8705c, 'marble', 5, 0.9, 0.7],
  floor: [0xb08370, 'paving', 3.6, 0.85, 0.5], roof: [0x9c8d7c, 'plaster', 4, 1, 0.5], plaster: [0xd6c0a4, 'plaster', 5, 0.95, 0.4], dark: [0x1d1613, null, 1, 1, 0],
  wood: [0x6b3a26, 'bark', 0.8, 0.7, 0.4], gold: [0xb98a3a, null, 1, 0.35, 0, 0.8], steel: [0x8d8f8c, null, 1, 0.3, 0, 0.85], water: [0x3f6a68, null, 1, 0.06, 0], white: [0xeae5da, 'plaster', 5, 0.75, 0.25], cream: [0xd9c4a6, 'plaster', 5, 0.8, 0.25],
  shade: [0x6d655a, 'plaster', 4, 1, 0.3], greymarble: [0xb9b9ac, 'marble', 2.2, 0.4, 0.3], blackmarble: [0x2b2c2f, 'marble', 5, 0.5, 0.2], pave: [0x8f8a82, 'paving', 4, 0.9, 0.5], stone: [0xa99c80, 'marble', 2.4, 0.95, 0.9],
  greenstone: [0x7d9186, 'marble', 2.4, 0.8, 0.8], pinkstone: [0xa88a8a, 'marble', 2.4, 0.8, 0.8], starstone: [0x9a7c76, 'paving', 2.6, 0.85, 0.5],
  limewash: [0xc8ae82, 'plaster', 4, 0.95, 0.35], brick: [0x9c6c54, 'brick', 1.0, 0.95, 0.8], ochre: [0xc99a52, 'plaster', 4, 0.9, 0.3], grille: [0x2a2521, null, 1, 0.8, 0], lattice: [0xffffff, '*lattice', 0.36, 0.7, 0],
  tilework: [0xffffff, '*tilework', 1.4, 0.55, 0],
  tile: [0xffffff, '*tile', 2.4, 0.6, 0], paint: [0xffffff, '*paint', 2.6, 0.9, 0], inlay: [0xffffff, '*inlay', 1.3, 0.7, 0], mosaic: [0xffffff, '*mosaic', 1.5, 0.6, 0], carpet: [0xffffff, '*carpet', 0.9, 1, 0], script: [0xffffff, '*script', 0.75, 0.5, 0],
};
// Rooms: light from lamps and off the walls, which the sun and sky do not give.
const LIT = { plaster: 0.2, paint: 0.3, inlay: 0.24, carpet: 0.3, mosaic: 0.25, tile: 0.16, script: 0.15 };
const made = {};

export function stone(name) {
  if (made[name]) return made[name];
  const [color, tex, size, roughness, bump, metalness = 0] = STONES[name] || [0xff00ff, null, 1, 1, 0], drawn = tex?.[0] === '*';
  const m = made[name] = new THREE.MeshStandardMaterial({ name, color, roughness, metalness, vertexColors: true });
  if (!tex) return m;
  const lit = LIT[name] || 0;
  m.userData.flood = true;
  const map = drawn ? PATTERNS[tex.slice(1)]() : photo(tex), bumpMap = bump && photo(tex + '_n'), tall = drawn ? map.image.height / map.image.width : 1;
  m.onBeforeCompile = (s) => {
    s.uniforms.uStone = { value: map }; s.uniforms.uCarve = { value: bumpMap || null };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vOut = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vOut; uniform sampler2D uStone, uCarve; uniform mat3 normalMatrix;')
      .replace('#include <map_fragment>', `vec3 aN = abs(vOut);
        vec3 tU = aN.y > 0.75 || aN.z >= aN.x ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0), tV = aN.y > 0.75 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        vec2 sUv = vec2(dot(vAt, tU), dot(vAt, tV)) / vec2(${size.toFixed(2)}, ${(size * tall).toFixed(2)});
        // The baked shade is softened, or corners go black.
        diffuseColor.rgb *= (0.3 + 0.7 * vColor.rgb);
        ${drawn ? 'diffuseColor.rgb *= texture2D(uStone, sUv).rgb;' : `diffuseColor.rgb *= texture2D(uStone, sUv).rgb / textureLod(uStone, sUv, 10.0).rgb;
        // Weathering: large soft stains so long walls never look printed.
        vec3 stain = texture2D(uStone, sUv.yx * 0.13 + 0.37).rgb / textureLod(uStone, sUv, 10.0).rgb;
        diffuseColor.rgb *= mix(vec3(1.0), stain, ${tex === 'plaster' ? 0.35 : 0.6});`}`);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '');
    // Floodlights after dark: strongest near the ground, and none on paving.
    s.uniforms.uNight = NIGHT;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.95, 0.72, 0.46) * uNight * (vOut.y > 0.8 ? 0.12 : 0.35 + 0.5 * exp(-max(vAt.y, 0.0) * 0.06));');
    if (lit) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * vec3(${lit}, ${(lit * 0.86).toFixed(3)}, ${(lit * 0.66).toFixed(3)});`);
    if (bumpMap) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `vec2 cN = (texture2D(uCarve, sUv).xy * 2.0 - 1.0) * ${bump.toFixed(2)};
        normal = normalize(normal + normalMatrix * (tU * cN.x + tV * cN.y));`);
  };
  m.customProgramCacheKey = () => `stone ${name}`;
  return m;
}
