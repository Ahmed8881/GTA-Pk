// Elevated roads: decks to drive on, parapets, ramp walls and piers.
import * as THREE from 'three';
import { surface } from './ground.js';

const THICK = 1.1, PARAPET = 0.95, WALLED = 4.2; // ramps lower than this are solid underneath

// Gives every elevated road an absolute height at each point and tells the physics about it.
export function raise(roads, phys) {
  for (const r of roads.list) if (r.h) {
    r.ys = r.pts.map(([x, z], i) => phys.terrain(x, z) + r.h[i] / 100);
    for (let i = 1; i < r.pts.length; i++) phys.addDeck(r.pts[i - 1], r.pts[i], r.ys[i - 1], r.ys[i], r.w / 2 + 0.35, r);
  }
  for (const e of roads.edges) if (e.road.ys) {
    const at = new Map(e.road.pts.map((p, i) => [p.join(), e.road.ys[i]]));
    e.ys = e.pts.map((p) => at.get(p.join()));
  }
}

export function flyovers(roads, phys, roadMaterial) {
  const group = new THREE.Group(), top = { pos: [], uv: [], idx: [] }, body = { pos: [], idx: [] }, up = roads.list.filter((r) => r.ys);
  // Is this point on some other deck at about the same height? Then no parapet belongs here.
  const joined = (x, z, y, own) => roads.nearest(x, z, (q) => q !== own && !!q.ys).gap < -0.15 && (phys.spans.get(phys.key(x, z)) || []).some((d) => { const h = d.at(x, z); return h !== null && d.road !== own && Math.abs(h - y) < 1.2; });
  const face = (B, a, b, c, d) => { const o = B.pos.length / 3; B.pos.push(...a, ...b, ...c, ...d); B.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const r of up) {
    const hw = r.w / 2, rows = r.pts.map((p, i) => {
      const a = r.pts[Math.max(i - 1, 0)], b = r.pts[Math.min(i + 1, r.pts.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l;
      return { x: p[0], z: p[1], y: r.ys[i], h: r.h[i] / 100, nx, nz, side: (s, w = hw) => [p[0] + nx * w * s, p[1] + nz * w * s] };
    });
    let along = 0;
    rows.forEach((q, i) => {
      if (i) along += Math.hypot(q.x - rows[i - 1].x, q.z - rows[i - 1].z);
      const [lx, lz] = q.side(1), [rx, rz] = q.side(-1);
      top.pos.push(lx, q.y + 0.03, lz, rx, q.y + 0.03, rz); top.uv.push(0, along / 12, 1, along / 12);
      const o = i * 2 + (r.first ??= top.pos.length / 3 - 2);
      if (i) top.idx.push(o - 2, o - 1, o, o, o - 1, o + 1);
    });
    for (let i = 1; i < rows.length; i++) {
      const p = rows[i - 1], q = rows[i], low = Math.max(p.h, q.h) < WALLED;
      if (Math.max(p.h, q.h) < 0.12) continue;
      const under = (w) => (low ? phys.terrain(w.x, w.z) - 0.6 : w.y - THICK);
      for (const s of [1, -1]) {
        const a = p.side(s), b = q.side(s), a2 = p.side(s, hw + 0.32), b2 = q.side(s, hw + 0.32), open = joined((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (p.y + q.y) / 2, r);
        const H = open ? -0.05 : Math.min(PARAPET, Math.max(p.h, q.h) * 2), A = [a[0], p.y + H, a[1]], B = [b[0], q.y + H, b[1]], A2 = [a2[0], p.y + H, a2[1]], B2 = [b2[0], q.y + H, b2[1]];
        const quad = (...v) => (s > 0 ? face(body, ...v) : face(body, ...v.reverse()));
        quad([a2[0], under(p), a2[1]], [b2[0], under(q), b2[1]], B2, A2); quad(A2, B2, B, A); quad(A, B, [b[0], q.y, b[1]], [a[0], p.y, a[1]]);
        if (!open) phys.addSolid([a[0], a[1], b[0], b[1], b2[0], b2[1], a2[0], a2[1]], low ? Math.min(under(p), under(q)) : Math.min(p.y, q.y) - THICK, Math.max(p.y, q.y) + Math.max(H, 0.7));
      }
      if (!low) { const a = p.side(1, hw + 0.32), b = q.side(1, hw + 0.32), c = q.side(-1, hw + 0.32), d = p.side(-1, hw + 0.32); face(body, [a[0], p.y - THICK, a[1]], [d[0], p.y - THICK, d[1]], [c[0], q.y - THICK, c[1]], [b[0], q.y - THICK, b[1]]); }
    }
  }
  const build = (B, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); if (B.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); g.setIndex(B.idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = !B.uv; m.receiveShadow = true; group.add(m); };
  if (!up.length) return group;
  const concrete = surface(new THREE.MeshLambertMaterial({ color: 0xaaa69c, side: THREE.DoubleSide }), 'path', 6, { walls: true });
  build(top, roadMaterial); build(body, concrete);
  // Round piers with a flared head, kept off the roads below.
  const spots = [], o = {};
  for (const r of up) {
    let left = 14;
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], len = Math.hypot(bx - ax, bz - az);
      for (; left < len; left += 27) {
        const t = left / len, h = (r.h[i - 1] + (r.h[i] - r.h[i - 1]) * t) / 100, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (h < WALLED + 0.4 || roads.nearest(x, z, (q) => q.drive && !q.ys).gap < 1.1 || spots.some((s) => Math.hypot(s.x - x, s.z - z) < 9)) continue;
        const ground = phys.terrain(x, z), y = r.ys[i - 1] + (r.ys[i] - r.ys[i - 1]) * t - THICK;
        spots.push({ x, z, ground, y, heading: Math.atan2(bx - ax, bz - az), w: r.w });
        phys.addSolid(Array.from({ length: 8 }, (_, k) => [x + Math.cos(k * 0.785) * 0.85, z + Math.sin(k * 0.785) * 0.85]).flat(), ground - 1, y);
      }
      left -= len;
    }
  }
  const shaft = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.85, 0.85, 1, 18).translate(0, 0.5, 0), concrete, spots.length), headGeo = new THREE.CylinderGeometry(1, 0.42, 1.5, 4, 1).rotateY(Math.PI / 4).scale(0.72, 1, 0.9).translate(0, -0.75, 0), head = new THREE.InstancedMesh(headGeo, concrete, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  spots.forEach((s, i) => { m.compose(new THREE.Vector3(s.x, s.ground - 0.4, s.z), q.identity(), new THREE.Vector3(1, s.y - s.ground - 0.6, 1)); shaft.setMatrixAt(i, m); m.compose(new THREE.Vector3(s.x, s.y, s.z), q.setFromAxisAngle(Y, s.heading), new THREE.Vector3(s.w * 0.82, 1, 1.9)); head.setMatrixAt(i, m); });
  for (const x of [shaft, head]) { x.castShadow = x.receiveShadow = true; group.add(x); }
  return group;
}
