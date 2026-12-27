// CDA Green and Blue Line buses (12 m) and the 18 m articulated red Metrobus.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colored, wheel, blurRim } from './carmodel.js';
import { plates } from './plates.js';

const LINES = {
  green: { name: 'Green Line bus', paint: '#12902a', dark: '#0b5f1a', sign: 'GREEN LINE  گرین لائن', len: 12 },
  blue: { name: 'Blue Line bus', paint: '#1233a8', dark: '#0b2070', sign: 'BLUE LINE  بلیو لائن', len: 12 },
  red: { name: 'Metrobus', paint: '#a80f0c', dark: '#6b0907', sign: 'METROBUS  میٹرو بس', len: 18 },
};
const W = 2.55, H = 3.15, FLOOR = 0.34, R = 0.49;

// One picture per body section. Rows: right side, left side, front | rear | roof.
function livery(L, len, wheels, first, last) {
  const c = document.createElement('canvas'), k = 1536 / len; // pixels per metre along the side
  c.width = 1536; c.height = 1024;
  const g = c.getContext('2d'), y = (m) => ((H - m) / (H - FLOOR)) * 340;
  const curtain = (x, w, top, h) => {
    const f = g.createLinearGradient(x, top, x + w * 0.4, top + h); f.addColorStop(0, '#5b6d77'); f.addColorStop(0.5, '#1b2429'); f.addColorStop(1, '#0d1316');
    g.fillStyle = f; g.fillRect(x, top, w, h);
    for (let q = 0; q < 5; q++) { g.fillStyle = q % 2 ? '#3f7fcb' : '#2c62a8'; g.fillRect(x + 5 + q * 6, top + 26, 6, h - 40); }
  };
  for (const [row, side] of [[0, 1], [342, -1]]) {
    g.save(); g.translate(0, row);
    g.beginPath(); g.rect(0, 0, 1536, 341); g.clip();
    g.fillStyle = L.paint; g.fillRect(0, 0, 1536, 341);
    const f = g.createLinearGradient(0, 0, 0, 341); f.addColorStop(0, 'rgba(255,255,255,.18)'); f.addColorStop(0.5, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = '#0c1114'; g.fillRect(0, y(2.72), 1536, y(1.42) - y(2.72));
    // x runs front to back on the picture for both sides.
    const doors = side === 1 ? [] : first ? [0.75, len * 0.5] : [len * 0.45];
    for (let m = 0.35; m < len - 0.5; m += 1.42) curtain(m * k, 1.3 * k, y(2.66), y(1.5) - y(2.66));
    for (const d of doors) { g.fillStyle = '#11181c'; g.fillRect(d * k, y(2.68), 1.25 * k, y(0.42) - y(2.68)); g.fillStyle = '#6f8792'; for (const o of [0.08, 0.67]) g.fillRect((d + o) * k, y(2.5), 0.5 * k, y(0.65) - y(2.5)); g.fillStyle = '#d8b23a'; g.fillRect((d + 0.6) * k, y(1.6), 4, 90); }
    g.fillStyle = f; g.fillRect(0, 0, 1536, 341);
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1.5; for (let m = 1.6; m < len; m += 1.6) { g.beginPath(); g.moveTo(m * k, y(1.35)); g.lineTo(m * k, 341); g.stroke(); }
    if (last) for (let q = 0; q < 9; q++) { g.fillStyle = L.dark; g.fillRect((len - 2.1) * k, y(1.2) + q * 9, 1.5 * k, 4); }
    g.fillStyle = '#fff'; g.font = '700 58px Arial'; g.textAlign = 'center';
    // The right-hand side shows this picture mirrored, so its lettering is drawn mirrored too.
    g.save(); g.translate(len * 0.36 * k, y(0.86)); g.scale(-side, 1); g.fillText(L.len > 12 ? 'METROBUS' : 'CDA', 0, 0); g.restore();
    g.fillStyle = '#060707';
    for (const m of wheels) { g.beginPath(); g.arc(m * k, y(R), 0.62 * k, 0, 7); g.fill(); }
    g.fillStyle = '#101010'; g.fillRect(0, y(FLOOR + 0.07), 1536, 20);
    g.restore();
  }
  const cap = (x, front) => {
    g.save(); g.translate(x, 684); g.beginPath(); g.rect(0, 0, 420, 340); g.clip();
    g.fillStyle = L.paint; g.fillRect(0, 0, 420, 340);
    const f = g.createLinearGradient(0, 40, 250, 220); f.addColorStop(0, '#84979f'); f.addColorStop(0.4, '#27343a'); f.addColorStop(1, '#0e1518');
    if (front) {
      g.fillStyle = '#0b0f11'; g.fillRect(14, 8, 392, 218); g.fillStyle = f; g.fillRect(20, 62, 380, 158);
      g.fillStyle = '#ffb21a'; g.font = '700 31px Arial'; g.textAlign = 'center'; g.fillText(L.sign, 210, 48, 370);
      g.fillStyle = '#e9eef0'; g.fillRect(26, 254, 74, 30); g.fillRect(320, 254, 74, 30); g.fillStyle = '#f39a1d'; g.fillRect(26, 288, 34, 10); g.fillRect(360, 288, 34, 10);
      g.fillStyle = '#14181a'; g.fillRect(120, 258, 180, 22); g.fillRect(0, 312, 420, 28);
    } else {
      g.fillStyle = f; g.fillRect(48, 30, 324, 92);
      for (let q = 0; q < 10; q++) { g.fillStyle = L.dark; g.fillRect(70, 160 + q * 11, 280, 5); }
      g.fillStyle = '#c0150f'; g.fillRect(16, 180, 32, 72); g.fillRect(372, 180, 32, 72); g.fillStyle = '#14181a'; g.fillRect(0, 306, 420, 34);
    }
    g.restore();
  };
  cap(0, true); cap(424, false);
  g.fillStyle = L.paint; g.fillRect(850, 684, 686, 340);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// Box with rounded vertical and roof edges; z from z0 (front) to z1 (back).
function hull(z0, z1) {
  const half = W / 2, pos = [], uv = [], idx = [], e = 0.13;
  const quad = (a, b, c, d, ua, ub, uc, ud) => { const o = pos.length / 3; pos.push(...a, ...b, ...c, ...d); uv.push(...ua, ...ub, ...uc, ...ud); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const V = (row, y) => 1 - (row + ((H - y) / (H - FLOOR)) * 340) / 1024;
  const top = H - e;
  for (const s of [1, -1]) { // s = +1 is the left-hand side, where passengers board
    const row = s === 1 ? 342 : 0, p = [half * s, FLOOR, z0 - e], q = [half * s, FLOOR, z1 + e], r = [half * s, top, z1 + e], t = [half * s, top, z0 - e];
    const ua = [0.004, V(row, FLOOR)], ub = [0.996, V(row, FLOOR)], uc = [0.996, V(row, top)], ud = [0.004, V(row, top)];
    s === 1 ? quad(p, q, r, t, ua, ub, uc, ud) : quad(q, p, t, r, ub, ua, ud, uc);
    const edge = [0.8, 0.12], roofIn = (half - e) * s;
    s === 1 ? quad(t, r, [roofIn, H, z1 + e], [roofIn, H, z0 - e], edge, edge, edge, edge) : quad(r, t, [roofIn, H, z0 - e], [roofIn, H, z1 + e], edge, edge, edge, edge);
    for (const [z, zi, f] of [[z0, z0 - e, 1], [z1, z1 + e, -1]]) { const a = [half * s, FLOOR, zi], b = [(half - e) * s, FLOOR, z], c = [(half - e) * s, top, z], d = [half * s, top, zi]; s * f === 1 ? quad(b, a, d, c, edge, edge, edge, edge) : quad(a, b, c, d, edge, edge, edge, edge); }
  }
  const x = half - e, end = (z, f, u0) => { const u1 = u0 + 420 / 1536, v0 = V(684, FLOOR), v1 = V(684, top); f === 1 ? quad([-x, FLOOR, z], [x, FLOOR, z], [x, top, z], [-x, top, z], [u0, v0], [u1, v0], [u1, v1], [u0, v1]) : quad([x, FLOOR, z], [-x, FLOOR, z], [-x, top, z], [x, top, z], [u0, v0], [u1, v0], [u1, v1], [u0, v1]); };
  end(z0, 1, 0); end(z1, -1, 424 / 1536);
  const m = [0.8, 0.12];
  quad([-x, H, z0 - e], [x, H, z0 - e], [x, H, z1 + e], [-x, H, z1 + e], m, m, m, m);
  for (const [z, zi, f] of [[z0, z0 - e, 1], [z1, z1 + e, -1]]) f === 1 ? quad([-x, top, z], [x, top, z], [x, H, zi], [-x, H, zi], m, m, m, m) : quad([x, top, z], [-x, top, z], [-x, H, zi], [x, H, zi], m, m, m, m);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const flat = g.toNonIndexed(); flat.computeVertexNormals();
  return flat;
}

const cache = {};
export function makeBus(line) {
  const L = LINES[line], long = L.len > 12, sections = long ? [[5.4, -4.6, [2.9, -2.6]], [0, -7.4, [-4.6]]] : [[6, -6, [3.3, -2.7]]];
  const C = (cache[line] ||= {
    parts: sections.map(([a, b, ax], i) => ({ geo: hull(a, b), map: livery(L, a - b, ax.map((z) => a - z), i === 0, i === sections.length - 1) })),
    wheel: wheel(R), roof: new THREE.BoxGeometry(1.7, 0.28, 3.4), dark: colored(new THREE.BoxGeometry(W - 0.5, 0.5, 1), 0x0a0a0a),
  });
  C.paint ||= C.parts.map((p) => new THREE.MeshStandardMaterial({ map: p.map, roughness: 0.32, metalness: 0.1 }));
  cache.trim ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
  cache.rubber ||= new THREE.MeshLambertMaterial({ color: 0x1c1d1f });
  const group = new THREE.Group(), body = new THREE.Group(), wheels = [];
  group.add(body);
  let tail = null;
  sections.forEach(([a, b, axles], i) => {
    const holder = i ? new THREE.Group() : body, frame = i ? holder : group;
    if (i) {
      // Rear section swings on a pivot at the bellows.
      holder.position.z = -5.2; group.add(holder); tail = { group: holder, len: 4.6, angle: 0 };
      for (let q = 0; q < 6; q++) { const f = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16 - (q % 2) * 0.16, H - FLOOR - 0.25, 0.14), cache.rubber); f.position.set(0, (H + FLOOR) / 2, 0.62 - q * 0.13); holder.add(f); }
    }
    holder.add(new THREE.Mesh(C.parts[i].geo, C.paint[i]));
    const pod = new THREE.Mesh(C.roof, C.paint[i]); pod.position.set(0, H + 0.12, (a + b) / 2); const uv = pod.geometry.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, 0.8, 0.12); holder.add(pod);
    const under = new THREE.Mesh(C.dark, cache.trim); under.scale.z = a - b - 0.6; under.position.set(0, 0.42, (a + b) / 2); holder.add(under);
    for (const z of axles) for (const s of [1, -1]) {
      const pivot = new THREE.Group(), m = new THREE.Mesh(C.wheel, cache.trim);
      pivot.position.set(s * (W / 2 - 0.13), R, z); if (s < 0) m.rotation.y = Math.PI;
      pivot.add(m); frame.add(pivot);
      wheels.push({ pivot, mesh: m, front: i === 0 && z > 0, side: s, rim: blurRim(m, R * 0.68, R * 0.31), tail: !!i });
    }
  });
  const front = sections[0][0], back = sections.at(-1)[1];
  body.add(plates([0, 0.56, front + 0.02], tail ? null : [0, 0.62, back - 0.02], { bus: true, w: 0.5, h: 0.2 }));
  if (tail) tail.group.add(plates(null, [0, 0.62, back - 0.02], { bus: true, w: 0.5, h: 0.2 }));
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.2), cache.rubber); m.position.set(s * (W / 2 + 0.22), 2.25, front + 0.12); body.add(m); }
  group.traverse((o) => { o.castShadow = o.isMesh && !o.material.transparent; });
  const T = { name: L.name, len: long ? 10.8 : 12, half: W / 2, r: R, axles: [3.3, -2.7], cab: [0, 0, 0, 0, 0, 2.6], seatZ: front - 1.1 };
  return { group, body, wheels, T, tail };
}
