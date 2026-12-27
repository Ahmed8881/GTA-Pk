// Every world texture is painted at start-up, so there is nothing to download.
import * as THREE from 'three';

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paint(w, h, draw, { repeat = true, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h, rng(w * 31 + h));
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function speckle(g, w, h, r, n, colors, size = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(r() * colors.length) | 0];
    const s = size * (0.4 + r());
    g.fillRect(r() * w, r() * h, s, s);
  }
}

// Greyscale, multiplied over the ground colour close to the camera.
export const detail = () => paint(512, 512, (g, w, h, r) => {
  g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = r() * w, y = r() * h, s = 15 + r() * 45, v = r() < 0.5 ? 0 : 255;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      const f = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s);
      f.addColorStop(0, `rgba(${v},${v},${v},.10)`); f.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = f; g.fillRect(x + ox - s, y + oy - s, s * 2, s * 2);
    }
  }
  for (let i = 0; i < 16000; i++) {
    const v = 70 + r() * 150;
    g.strokeStyle = `rgba(${v},${v},${v},.5)`;
    const x = r() * w, y = r() * h;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 5 - 2.5, y - 2 - r() * 6); g.stroke();
  }
}, { srgb: false });

// u runs across the road, v along it (one repeat = 12 m).
export function road(lanes, { dashed = false, edges = false, width = 6 } = {}) {
  return paint(512, 512, (g, w, h, r) => {
    g.fillStyle = '#5c5b58'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, 26000, ['#525150', '#676562', '#585755', '#716f6a'], 2.2);
    const m = w / width;
    for (let i = 0; i < lanes; i++) for (const side of [0.28, 0.72]) {
      const x = ((i + side) / lanes) * w, s = 0.45 * m, f = g.createLinearGradient(x - s, 0, x + s, 0);
      f.addColorStop(0, 'rgba(25,25,28,0)'); f.addColorStop(0.5, 'rgba(25,25,28,.22)'); f.addColorStop(1, 'rgba(25,25,28,0)');
      g.fillStyle = f; g.fillRect(x - s, 0, s * 2, h);
    }
    g.strokeStyle = 'rgba(30,30,32,.5)';
    for (let i = 0; i < 5; i++) {
      let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 9; k++) g.lineTo((x += r() * 24 - 12), (y += r() * 20)); g.stroke();
    }
    g.fillStyle = 'rgba(222,222,214,.86)';
    if (edges) { g.fillRect(0.25 * m, 0, 0.14 * m, h); g.fillRect(w - 0.39 * m, 0, 0.14 * m, h); }
    if (dashed) for (let i = 1; i < lanes; i++) g.fillRect((i / lanes) * w - 0.07 * m, 0, 0.14 * m, h * 0.36);
    if (!edges) for (const x of [0, w - 14]) { g.fillStyle = 'rgba(128,116,94,.55)'; g.fillRect(x, 0, 14, h); }
  });
}

export const paving = (tone = '#b9b3a6') => paint(256, 256, (g, w, h, r) => {
  g.fillStyle = tone; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.12})`; g.fillRect(x * 32, y * 32, 31, 31); }
  g.strokeStyle = 'rgba(60,55,45,.35)';
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); }
});

export const dirt = () => paint(256, 256, (g, w, h, r) => {
  g.fillStyle = '#8d7a5c'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, r, 7000, ['#7c6a4e', '#9d8a6b', '#a89879', '#6f5f46'], 3);
});

export const marble = () => paint(512, 512, (g, w, h, r) => {
  g.fillStyle = '#efeee9'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `rgba(90,95,105,${r() * 0.07})`; g.fillRect(x * 64, y * 64, 64, 64); }
  g.strokeStyle = 'rgba(110,112,118,.35)'; g.lineWidth = 1.5;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
});

// One repeat = one prayer row (1.25 m) by 2.5 m.
export const carpet = () => paint(256, 128, (g, w, h, r) => {
  g.fillStyle = '#8e1018'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, r, 5000, ['#7c0d14', '#a1161f', '#93121b'], 2);
  g.fillStyle = '#d9b98a'; g.fillRect(0, 4, w, 3); g.fillRect(0, 17, w, 3);
  g.fillStyle = '#e8d2ab';
  for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x + 8, 7); g.lineTo(x + 13, 12); g.lineTo(x + 8, 17); g.lineTo(x + 3, 12); g.fill(); }
});

// House facade: one repeat = one 4 m bay by one 3.3 m storey.
export function facade(kind) {
  return paint(256, 212, (g, w, h, r) => {
    g.fillStyle = '#cfcac0'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, 5000, ['#c8c3b8', '#d5d0c7', '#c2bcb0'], 3);
    // Rain streaks and the shadow line under each floor slab.
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(95,84,68,${r() * 0.09})`; g.fillRect(r() * w, 0, 2 + r() * 7, h * (0.3 + r() * 0.7)); }
    g.fillStyle = 'rgba(40,34,28,.34)'; g.fillRect(0, 13, w, 9); g.fillStyle = '#ddd8cd'; g.fillRect(0, 0, w, 13);
    const s = w / 4;
    const window = (x, y, ww, hh) => {
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - 5, y - 4, ww + 12, hh + 13);
      g.fillStyle = '#f6f3ec'; g.fillRect(x - 6, y - 6, ww + 12, hh + 12);
      const f = g.createLinearGradient(x, y, x + ww * 0.6, y + hh);
      f.addColorStop(0, '#7f97a6'); f.addColorStop(0.45, '#33444f'); f.addColorStop(1, '#1d282f');
      g.fillStyle = f; g.fillRect(x, y, ww, hh);
      g.fillStyle = '#4a3b2f';
      for (let i = 0; i <= 2; i++) g.fillRect(x + (ww / 2) * i - 2, y, 4, hh);
      g.fillRect(x, y - 2, ww, 4); g.fillRect(x, y + hh * 0.3, ww, 3); g.fillRect(x, y + hh - 2, ww, 4);
      g.fillStyle = '#d5d0c5'; g.fillRect(x - 10, y + hh + 6, ww + 20, 6);
    };
    if (kind === 'office') {
      window(0.25 * s, 0.75 * s, 3.5 * s, 1.75 * s);
      g.fillStyle = 'rgba(120,112,100,.5)'; g.fillRect(0, h - 14, w, 14);
    } else if (kind === 'brick') {
      for (let y = 0; y < h; y += 7) for (let x = (y / 7) % 2 ? -9 : 0; x < w; x += 18) { g.fillStyle = `hsl(${12 + r() * 8},${32 + r() * 12}%,${40 + r() * 12}%)`; g.fillRect(x + 1, y + 1, 16, 5); }
      window(1.1 * s, 0.8 * s, 1.8 * s, 1.5 * s);
    } else {
      window(1.15 * s, 0.8 * s, 1.7 * s, 1.55 * s);
      g.fillStyle = 'rgba(110,100,88,.35)'; g.fillRect(0, h - 6, w, 6);
      g.fillStyle = '#d9d9d6'; g.fillRect(3.25 * s, 1.9 * s, 0.6 * s, 0.4 * s); // air-conditioner
      g.fillStyle = '#8b8d8c'; g.beginPath(); g.arc(3.55 * s, 2.1 * s, 0.15 * s, 0, 7); g.fill();
    }
  });
}

export const roof = () => paint(256, 256, (g, w, h, r) => {
  g.fillStyle = '#968e81'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, r, 5000, ['#8b8376', '#a0988b', '#7f776b'], 4);
});

export function leaves(kind) {
  return paint(256, 256, (g, w, h, r) => {
    const pine = kind === 'pine';
    let cx = 128, cy = 128;
    for (let i = 0; i < (pine ? 1100 : 1500); i++) {
      // Leaves gather into uneven clumps, so a card never reads as a neat disc.
      if (i % 60 === 0) { const a = r() * 6.283, d = Math.sqrt(r()) * 82; cx = 128 + Math.cos(a) * d; cy = 128 + Math.sin(a) * d; }
      const a = r() * 6.283, d = r() * 44, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      const light = 16 + r() * 20 + (128 - y) * 0.07;
      g.save(); g.translate(x, y); g.rotate(r() * 6.283);
      if (pine) { g.strokeStyle = `hsl(${92 + r() * 24},${26 + r() * 14}%,${light}%)`; g.lineWidth = 2; g.beginPath(); g.moveTo(-15, 0); g.lineTo(15, 0); g.stroke(); }
      else { g.fillStyle = `hsl(${72 + r() * 26},${24 + r() * 16}%,${light}%)`; g.beginPath(); g.ellipse(0, 0, 6.5, 3, 0, 0, 7); g.fill(); }
      g.restore();
    }
  }, { repeat: false });
}
