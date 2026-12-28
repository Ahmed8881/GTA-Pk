// Houses you can walk into: three furnished buildings from Blender (tools/blender/rooms.py) stand in for ordinary ones that match their size.
import { inside } from './physics.js';

export const ROOM = [7, 8.6]; // plot of the models: width, depth
const REACH = 105, INSIDE = { 2: ['in_shop'], 3: ['in_haveli', 'in_food'] };
// Share of the matching houses that are open; in Food Street all of them.
const SHARE = { w: 0.16, r: 0.05, c: 0.3 };

export function loadRooms(props, gltf, wall, detail) {
  const glow = detail.clone(); glow.emissive.set(0xffffff); glow.emissiveIntensity = 0.9;
  // Lamplight: rooms get a little of their own colour back, warm.
  const room = detail.clone();
  room.customProgramCacheKey = () => 'room';
  room.onBeforeCompile = (s) => { detail.onBeforeCompile(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.3, 0.26, 0.2);'); };
  for (const node of gltf.scene.children) {
    const parts = [];
    node.traverse((o) => { if (o.isMesh) parts.push([o.geometry, { front: wall, glow }[o.material.name] || room]); });
    props.kind(node.name, parts.map((p) => p[0]), parts.map((p) => p[1]), { reach: REACH, cap: 24, ahead: true });
  }
}

// Decides whether this building opens, and which way it faces.
export function open(b, { phys, roads, r }, food) {
  if (b.n !== 4 || !(food || INSIDE[b.floors]) || r() > (food ? 1 : SHARE[b.kind] || 0)) return;
  const [w0, w1, d0, d1] = food ? [5.4, 10.5, 6.3, 11] : [5.9, 8.4, 7.2, 10.6];
  // Only true rectangles that no other mapped building cuts into.
  const [e0, e1, e2, e3] = b.edges;
  if (Math.abs(e0.nx * e1.nx + e0.nz * e1.nz) > 0.03 || Math.abs(e0.len - e2.len) > 0.25 || Math.abs(e1.len - e3.len) > 0.25) return;
  const spots = [];
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const u = 0.006 + i * 0.0988, v = 0.006 + j * 0.0988; spots.push([e0.ax + (e0.bx - e0.ax) * u + (e3.ax - e0.ax) * v, e0.az + (e0.bz - e0.az) * u + (e3.az - e0.az) * v]); }
  if (spots.some(([x, z]) => phys.near(x, z).some((o) => o !== b.solid && x > o.ax && x < o.bx && z > o.az && z < o.bz && inside(o.poly, x, z)))) return;
  // The floor lies just above the highest ground under it.
  const top = Math.max(b.top, ...spots.map(([x, z]) => phys.terrain(x, z) + 0.03));
  let front = null, best = food ? 9 : 3.2;
  b.edges.forEach((e, i) => {
    const deep = b.edges[(i + 1) % 4].len;
    if (e.len < w0 || e.len > w1 || deep < d0 || deep > d1) return;
    const gap = roads.nearest(e.mx + e.nx, e.mz + e.nz, food ? undefined : (q) => q.drive).gap;
    // The doorstep must be low enough to climb and clear of other walls.
    if (gap >= best || top - phys.terrain(e.mx + e.nx * 0.9, e.mz + e.nz * 0.9) > 0.55 || phys.blocked(e.mx + e.nx * 1.2, e.mz + e.nz * 1.2, b.top + 1)) return;
    best = gap; front = { edge: e, deep };
  });
  if (!front) return;
  b.y1 += top - b.top; b.top = top;
  // Every restaurant in Food Street has the same three floors and a roof terrace.
  if (food) { b.floors = 3; b.y1 = top + 10.6; }
  const pick = INSIDE[b.floors];
  b.open = { ...front, name: food ? 'in_food' : pick[(r() * pick.length) | 0] };
}

// The plain block that stood in during dressing makes way for real walls, floors and stairs.
export function hollow(b, phys, bodies) {
  const { edge: e, deep, name } = b.open, sx = e.len / ROOM[0], sz = deep / ROOM[1], s = Math.sin(e.heading), c = Math.cos(e.heading);
  const at = (x, z) => [e.mx + x * sx * c + z * sz * s, e.mz - x * sx * s + z * sz * c];
  b.solid.ax = 1e9;
  for (const [poly, y0, y1] of bodies[name].solids) { const p = []; for (let i = 0; i < poly.length; i += 2) p.push(...at(poly[i], poly[i + 1])); phys.addSolid(p, b.top + y0, b.top + y1); }
  for (const q of bodies[name].ramps) { const [x, z] = at(q.x, q.z); phys.addRamp({ x, z, dx: s, dz: c, len: q.len * sz, width: q.width * sx, y1: b.top + q.y1, y0: b.top + q.y0 }); }
}
