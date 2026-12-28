// Number plates. Islamabad: white with the Faisal Mosque on a violet band. Punjab: white with a green band and the crescent.
import * as THREE from 'three';
import { geometry } from './world.js';

const COLS = 8, ROWS = 16;
let mat, used = 0, from = 'ICT-ISLAMABAD';
export const issuer = (name) => { from = name; };

function sheet() {
  const c = document.createElement('canvas'), W = 256, H = 124;
  c.width = COLS * W; c.height = ROWS * H;
  const g = c.getContext('2d'), L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', punjab = from === 'PUNJAB', pick = () => L[(Math.random() * L.length) | 0];
  for (let i = 0; i < COLS * ROWS; i++) {
    const commercial = i % 8 === 7; // black on yellow for buses
    g.save(); g.translate((i % COLS) * W, ((i / COLS) | 0) * H);
    g.fillStyle = commercial ? '#f0b90a' : '#f4f4f1'; g.fillRect(0, 0, W, H);
    const x0 = commercial ? 0 : 60;
    if (!commercial) {
      const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, punjab ? '#0b5a34' : '#46335c'); f.addColorStop(1, punjab ? '#1c8a52' : '#5b628a');
      g.fillStyle = f; g.fillRect(4, 4, 56, H - 8);
      g.fillStyle = '#efeaf4';
      if (punjab) {
        g.beginPath(); g.arc(32, 62, 19, 0, 7); g.fill(); g.fillStyle = '#10703f'; g.beginPath(); g.arc(39, 57, 16, 0, 7); g.fill();
      } else {
      g.beginPath(); g.moveTo(14, 98); g.lineTo(33, 72); g.lineTo(52, 98); g.fill();
      for (const x of [11, 22, 43, 53]) { g.beginPath(); g.moveTo(x - 2, 98); g.lineTo(x, 46); g.lineTo(x + 2, 98); g.fill(); }
      }
    }
    g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(4, 4, W - 8, H - 8);
    g.fillStyle = '#111'; g.textAlign = 'center';
    const mid = (x0 + W) / 2, width = W - x0 - 18;
    g.font = '700 66px "Arial Narrow", Arial, sans-serif';
    g.fillText(`${punjab ? 'L' : pick()}${pick()}${Math.random() < 0.7 ? pick() : ''}-${100 + ((Math.random() * 899) | 0)}`, mid, 76, width);
    g.font = '700 22px Arial, sans-serif'; g.fillText(from, mid, 107, width);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshLambertMaterial({ map: t });
}

// Same number front and rear. Positions are plate centres; either may be null.
export function plates(front, rear, { w = 0.36, h = 0.17, bus = false } = {}) {
  mat ||= sheet();
  let i = used++ % (COLS * ROWS);
  i = bus ? i - (i % 8) + 7 : i % 8 === 7 ? i - 1 : i;
  const u = (i % COLS) / COLS, v = 1 - ((i / COLS) | 0) / ROWS, du = 1 / COLS, dv = 1 / ROWS, pos = [], uv = [], idx = [];
  for (const [p, s] of [[front, 1], [rear, -1]]) {
    if (!p) continue;
    const o = pos.length / 3, x = (w / 2) * s;
    pos.push(p[0] - x, p[1] - h / 2, p[2], p[0] + x, p[1] - h / 2, p[2], p[0] + x, p[1] + h / 2, p[2], p[0] - x, p[1] + h / 2, p[2]);
    uv.push(u, v - dv, u + du, v - dv, u + du, v, u, v);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return new THREE.Mesh(geometry(pos, uv, idx), mat);
}
