// Islamabad's landmarks, modelled on their mapped footprints: Centaurus, Pakistan Monument, Saudi Pak Tower, Parliament House.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYER as L } from './facades.js';

const WHITE = [1.12, 1.12, 1.1];
// Rectangle around (x, z) with half sizes a along `turn` and b across it.
const rect = (x, z, a, b, turn) => { const s = Math.sin(turn), c = Math.cos(turn); return [[-a, -b], [a, -b], [a, b], [-a, b]].flatMap(([u, v]) => [x + s * u + c * v, z + c * u - s * v]); };

export function landmarks(ctx, scene) {
  centaurus(ctx); saudiPak(ctx); parliament(ctx);
  scene.add(monument(ctx));
}

const level = (phys, p) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < p.length; i += 2) { const y = phys.terrain(p[i], p[i + 1]); lo = Math.min(lo, y); hi = Math.max(hi, y); } return [lo, hi]; };

function centaurus({ shell, phys, props, signs }) {
  const turn = Math.atan2(151, -94), mall = rect(1172.5, 2419, 89, 37.5, turn), [lo, y] = level(phys, mall), top = y + 24;
  shell.block(mall, lo - 1, y + 5, L.showroom, WHITE, y);
  shell.block(rect(1172.5, 2419, 89.8, 38.3, turn), y + 5, y + 6.4, L.blank, WHITE);
  shell.block(mall, y + 6.4, top, L.panel, WHITE);
  shell.block(rect(1172.5, 2419, 90, 38.5, turn), top, top + 1.2, L.blank, WHITE);
  phys.addSolid(mall, lo - 1, top + 1.2);
  // Three 110 m towers. Their narrow ends lean in towards the top like sails.
  const across = turn - Math.PI / 2, H = 110, N = 26;
  for (const [x, z] of [[1109, 2453], [1157.5, 2424], [1202, 2394]]) {
    const half = (t) => 25.5 * Math.sqrt(1 - Math.max(t - 0.45, 0) ** 2 * 1.9), C = shell.at(x, z), S = Math.sin(across), Q = Math.cos(across), at = (a, b, h) => [x + S * a + Q * b, y + h, z + Q * a - S * b], b = 10;
    for (let i = 5; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, h0 = t0 * H, h1 = t1 * H, p = half(t0), q = half(t1), sides = [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]];
      for (const [a0, b0, a1, b1] of sides) {
        const long = b0 === b1, bays = long ? p / 2 : 5;
        shell.quad(C, at(a0 * p, b0 * b, h0), at(a1 * p, b1 * b, h0), at(a1 * q, b1 * b, h1), at(a0 * q, b0 * b, h1), [0, i, bays, i + 1], L.glass, [1, 1, 1]);
      }
      // White rims down both curved ends.
      for (const e of [-1, 1]) for (const f of [-1, 1]) {
        const o = f * (b + 0.25), k = (v, w) => e * (v + w), A = at(k(p, -2.2), o, h0), B = at(k(p, 0.5), o, h0), D = at(k(q, 0.5), o, h1), E = at(k(q, -2.2), o, h1);
        e * f > 0 ? shell.quad(C, B, A, E, D, [0, 0, 1, 1], L.blank, WHITE) : shell.quad(C, A, B, D, E, [0, 0, 1, 1], L.blank, WHITE);
        // The rim turns the corner, leaving the middle of the narrow end glazed.
        const c = (v, w, h) => at(e * (v + 0.5), f * w, h), I = b - 1.6, J = b + 0.25;
        e * f > 0 ? shell.quad(C, c(p, I, h0), c(p, J, h0), c(q, J, h1), c(q, I, h1), [0, 0, 1, 1], L.blank, WHITE) : shell.quad(C, c(p, J, h0), c(p, I, h0), c(q, I, h1), c(q, J, h1), [0, 0, 1, 1], L.blank, WHITE);
      }
    }
    const e = half(1);
    shell.block(rect(x, z, e, b, across), y + H, y + H + 2.5, L.blank, WHITE);
    phys.addSolid(rect(x, z, 25.5, b, across), top, y + H + 2.5);
  }
  const Nx = Math.sin(across), Nz = Math.cos(across), U = Math.sin(turn), V = Math.cos(turn);
  for (const f of [-1, 1]) for (const [u, w, cell] of [[-28, 40, signs.landmarks.centaurus], [56, 24, signs.landmarks.movenpick]]) props.add('sign', 1172.5 + Nx * f * 38 + U * u, y + 17, 2419 + Nz * f * 38 + V * u, across + (f < 0 ? Math.PI : 0), [w, w / 4, 2], cell);
}

function saudiPak({ shell, phys, props, signs }) {
  const turn = Math.atan2(-39, -62), foot = rect(2430.7, 1647.5, 36, 14.5, turn), [lo, y] = level(phys, foot), C = [1.05, 0.98, 0.84];
  shell.block(foot, lo - 1, y + 7, L.arches, C, y); phys.addSolid(foot, lo - 1, y + 7);
  // Eight-sided tower with a blue tiled band and arches round the top.
  const ring = (r, k = 0.42) => { const p = []; for (const [a, b] of [[1, -k], [1, k], [k, 1], [-k, 1], [-1, k], [-1, -k], [-k, -1], [k, -1]]) p.push(2430.7 + (Math.sin(turn) * a + Math.cos(turn) * b) * r, 1647.5 + (Math.cos(turn) * a - Math.sin(turn) * b) * r); const q = []; for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i], p[i + 1]); return q; };
  shell.block(ring(14), y + 7, y + 66, L.fins, C); shell.block(ring(14.4), y + 66, y + 69, L.blank, [0.12, 0.36, 0.62]); shell.block(ring(14), y + 69, y + 76, L.arches, C); shell.block(ring(14.6), y + 76, y + 78.5, L.blank, [0.12, 0.36, 0.62]);
  phys.addSolid(ring(14), y + 7, y + 78.5);
  for (const f of [-1, 1]) props.add('sign', 2430.7 + Math.cos(turn) * 14.7 * f, y + 9, 1647.5 - Math.sin(turn) * 14.7 * f, turn + (Math.PI / 2) * f, [16, 3, 1], signs.landmarks.saudipak);
}

function parliament({ shell, phys, props }) {
  // The long front looks down on D-Chowk.
  const turn = Math.atan2(57, 92), x = 5534, z = -50, foot = rect(x, z, 54, 54, turn), [lo, y] = level(phys, foot), fx = -Math.cos(turn), fz = Math.sin(turn);
  const tiers = [[54, 5, 'arches'], [50, 14, 'fins'], [46, 20, 'fins'], [38, 26, 'ribbon']];
  let from = lo - 1;
  for (const [h, top, style] of tiers) {
    shell.block(rect(x, z, h, h, turn), from, y + top, L[style], WHITE, y); shell.block(rect(x, z, h + 2.4, h + 2.4, turn), y + top, y + top + 1.1, L.blank, WHITE);
    phys.addSolid(rect(x, z, h, h, turn), from, y + top + 1.1); from = y + top + 1.1;
  }
  // Slender columns carry the roof along the front.
  for (let i = -6; i <= 6; i++) { const cx = x + Math.sin(turn) * i * 7.6 + fx * 53, cz = z + Math.cos(turn) * i * 7.6 + fz * 53; shell.block(rect(cx, cz, 0.6, 0.6, turn), y + 6, y + 21, L.blank, WHITE); }
  shell.block(rect(x + fx * 50, z + fz * 50, 50, 6, turn), y + 21, y + 22.4, L.blank, WHITE);
  for (const s of [-30, 0, 30]) { const px = x + Math.sin(turn) * s + fx * 62, pz = z + Math.cos(turn) * s + fz * 62; props.add('flag', px, phys.terrain(px, pz), pz, turn + 1.57, s ? undefined : [1.3, 1.3, 1.3]); }
}

// Four large petals for the provinces and three small ones for the territories, opening towards the museum in the south-east.
function monument({ phys }) {
  const cx = 2887, cz = 4029, y = level(phys, rect(cx, cz, 24, 24, 0))[1] + 0.15, group = new THREE.Group(), parts = [], open = 1.05;
  const petal = (a, tall, wide) => {
    const U = 14, V = 22, pos = [], idx = [], uv = [], col = [], face = (inner) => {
      const base = pos.length / 3;
      for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
        const t = j / V, s = (i / U) * 2 - 1, w = wide * Math.sin(Math.PI * (0.16 + 0.84 * t)) ** 0.75 * (1 - 0.15 * t), out = 8.5 + 3 * t + 7.5 * t ** 2.4 * (tall / 20), up = tall * Math.sin(t * 1.45);
        // Edges curl in towards the middle, so each petal is a shallow scoop.
        const curl = -(s * s) * w * 0.3 - (inner ? 0.55 * (1 - 0.7 * t) : 0), r = out + curl, along = s * w;
        pos.push(cx + Math.cos(a) * r - Math.sin(a) * along, y + up, cz + Math.sin(a) * r + Math.cos(a) * along); uv.push(s * w, up);
        const c = inner ? 0.62 - 0.12 * Math.abs(Math.sin(t * 40)) * (t < 0.45) : 0.42 + 0.06 * ((j + i) % 2); col.push(c, c * (inner ? 0.9 : 0.66), c * (inner ? 0.8 : 0.55));
        if (i < U && j < V) { const o = base + j * (U + 1) + i, n = U + 1; idx.push(o, o + n, o + 1, o + 1, o + n, o + n + 1); }
      }
    };
    face(false); face(true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    parts.push(g);
    const p = [[-1, -1.2], [1, -1.2], [1, 1], [-1, 1]].flatMap(([s, d]) => { const along = s * wide * 0.55, r = 8.6 + d; return [cx + Math.cos(a) * r - Math.sin(a) * along, cz + Math.sin(a) * r + Math.cos(a) * along]; });
    phys.addSolid(p, y - 1, y + 6);
  };
  const step = (Math.PI * 2 - open * 2) / 6, start = Math.PI / 4 + open;
  for (let i = 0; i < 7; i++) i % 2 ? petal(start + step * i, 12, 4.2) : petal(start + step * i, 21, 8);
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide }), petals = new THREE.Mesh(mergeGeometries(parts), stone);
  const disc = (r, h, at, hex, n = 48) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.4, h, n), new THREE.MeshLambertMaterial({ color: hex })); m.position.set(cx, at, cz); group.add(m); return m; };
  const [lo] = level(phys, rect(cx, cz, 30, 30, 0)), ring = (r) => Array.from({ length: 24 }, (_, i) => [cx + Math.cos((i / 24) * 6.2832) * r, cz + Math.sin((i / 24) * 6.2832) * r]).flat();
  disc(32, y - lo + 1, (y + lo - 1) / 2, 0xc9bda8); disc(12, 0.24, y + 0.12, 0x8e8272); disc(5, 0.24, y + 0.3, 0x2c2723);
  phys.addSolid(ring(32), lo - 1, y); phys.addSolid(ring(12), y, y + 0.24); phys.addSolid(ring(5), y, y + 0.42);
  // The gold star of the flag lies in the middle.
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.4 : 3.6, a = (i / 10) * Math.PI * 2; star.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  const s = new THREE.Mesh(new THREE.ShapeGeometry(star).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.6, roughness: 0.35 })); s.position.set(cx, y + 0.44, cz);
  group.add(petals, s);
  group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return group;
}
