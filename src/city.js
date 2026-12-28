// Dresses the bare map as a Pakistani city: house compounds, markets, power lines, road signs, bus stops, petrol stations.
import * as THREE from 'three';
import { Shell, LAYER as L } from './facades.js';
import { Props } from './props.js';
import { signSheet } from './signs.js';
import { kit } from './kit.js';
import { inside } from './physics.js';
import { frontage, loadFronts } from './fronts.js';
import { hollow } from './rooms.js';
import { lampGlow } from './daylight.js';
import { rng } from './textures.js';

const pick = (r, a) => a[(r() * a.length) | 0];
const WALLS = [[1, 0.98, 0.93], [1, 0.95, 0.84], [0.98, 0.9, 0.74], [0.9, 0.8, 0.66], [0.86, 0.85, 0.82], [1, 1, 1], [0.95, 0.86, 0.78], [0.84, 0.72, 0.6], [0.86, 0.9, 0.9], [0.98, 0.93, 0.7]].map((c) => c.map((v) => v * 1.02));
const PLAZA = [[1, 0.98, 0.93], [0.9, 0.88, 0.84], [0.98, 0.9, 0.78], [0.82, 0.8, 0.76], [0.92, 0.84, 0.76], [0.88, 0.92, 0.94]];
const GATES = [0x26282b, 0x5a3b24, 0xe8e4da, 0x1f4d38, 0x6b1d1d, 0x27406b, 0x8d8f91];
const hex = (t) => new THREE.Color().setRGB(...t.map((v) => Math.min(v * 0.8, 1)), THREE.SRGBColorSpace).getHex();
const STYLE = { a: ['flats'], o: ['fins', 'arches', 'ribbon', 'fins'], s: ['school'], m: ['arches'], w: ['brick', 'plaster', 'brick', 'plaza'], r: ['plaster', 'plaster', 'brick', 'stone'] };

export function buildCity(scene, map, phys, roads, landmarks, fronts) {
  const props = new Props(scene), signs = signSheet(map, roads, !!fronts), shell = new Shell(), r = rng(9), drive = (q) => q.drive;
  kit(props, signs);
  lampGlow(props);
  if (fronts) loadFronts(props, fronts.walls, fronts.rooms);
  const ctx = { map, phys, roads, props, signs, shell, r, drive };
  landmarks(ctx, scene);
  // Give each real shop to the nearest market building.
  const named = new Map();
  for (const [k, name, x, z] of map.pois) if (k === 'shop' && signs.shops.has(name)) { const c = `${Math.floor(x / 60)}|${Math.floor(z / 60)}`; named.has(c) ? named.get(c).push([x, z, signs.shops.get(name)]) : named.set(c, [[x, z, signs.shops.get(name)]]); }
  // 'f' has a Blender model of its own.
  const list = map.buildings.flatMap((b, i) => (map.kinds[i] === 'f' ? [] : [footprint(b, map.kinds[i] === 'z' ? 'c' : map.kinds[i], phys)]));
  // Every building goes in before any detail, so that walls and porches can keep clear of the neighbours.
  for (const b of list) b.solid = phys.addSolid(b.p, b.base - 0.5, b.y1);
  for (const b of list) {
    // Lahore's streets get modelled fronts; the plain wall behind them is what you see from far away.
    if (fronts && b.floors < 6 && !/[msa]/.test(b.kind)) { frontage(ctx, b); shape(ctx, b); row(ctx, b); continue; }
    shape(ctx, b); if (b.kind === 'h') house(ctx, b); else if (/[wr]/.test(b.kind)) row(ctx, b); else if (b.kind === 'c') market(ctx, b, named); else public_(ctx, b);
  }
  streets(ctx);
  places(ctx);
  for (const b of list) if (b.open) hollow(b, phys, fronts.bodies);
  scene.add(shell.finish());
  props.finish();
  return props;
}

function footprint(b, kind, phys) {
  const p = b.slice(1).map((v) => v / 10), n = p.length / 2;
  let base = 1e9, top = -1e9, cx = 0, cz = 0, area = 0;
  for (let i = 0; i < n; i++) {
    const y = phys.terrain(p[i * 2], p[i * 2 + 1]), j = (i + 1) % n;
    base = Math.min(base, y); top = Math.max(top, y); cx += p[i * 2] / n; cz += p[i * 2 + 1] / n;
    area += (p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]) / 2;
  }
  const edges = Array.from({ length: n }, (_, i) => {
    const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], len = Math.hypot(bx - ax, bz - az) || 1e-3, nx = (bz - az) / len, nz = -(bx - ax) / len;
    return { ax, az, bx, bz, len, nx, nz, mx: (ax + bx) / 2, mz: (az + bz) / 2, heading: Math.atan2(nx, nz) };
  });
  return { p, n, base, top, cx, cz, area, kind, y1: top + b[0] / 10, floors: Math.max(1, Math.round((b[0] / 10 - 0.8) / 3.3)), edges };
}

function shape({ shell, r }, b) {
  const C = shell.at(b.cx, b.cz), tall = b.floors > 5, { kind } = b;
  const style = b.tint === null ? 'brick' : b.tint ? (kind === 'c' ? 'plaza' : 'plaster') : kind === 'h' ? (r() < 0.42 ? 'plaster' : r() < 0.45 ? 'stone' : r() < 0.5 ? 'modern' : r() < 0.4 ? 'brick' : 'plaster') : kind === 'c' ? pick(r, tall ? ['glass', 'ribbon', 'panel', 'glass', 'fins'] : ['plaza', 'plaza', 'plaza', 'ribbon', 'panel']) : pick(r, STYLE[kind]);
  b.tint = b.tint || (style === 'brick' ? [1, 1, 1] : pick(r, /[hawr]/.test(kind) ? WALLS : PLAZA));
  const deep = b.base - 0.5, y0 = b.plinth ? b.top : deep, shops = kind === 'c' ? b.top + Math.min(3.6, b.y1 - b.top) : 0, front = pick(r, ['shutters', 'showroom', 'veranda']);
  const curved = b.edges.reduce((s, e) => s + e.len, 0) / b.n < 4.5 && b.n > 9;
  let run = 0;
  for (const e of b.edges) {
    const from = curved ? run : undefined; run += e.len;
    // On a slope the modelled front stands on a plain footing.
    if (b.plinth && b.top > deep + 0.6) shell.wall(C, e.ax, e.az, e.bx, e.bz, deep, b.top, b.top, L.blank, [0.42, 0.39, 0.35], 0.7);
    if (b.open?.edge === e) { shell.wall(C, e.ax, e.az, e.bx, e.bz, b.top + 3.2, b.y1, b.top, L[style], b.tint); continue; }
    if (shops) shell.wall(C, e.ax, e.az, e.bx, e.bz, y0, shops, b.top + 0.3, tall ? L.showroom : L[front], b.tint, 0.85, from);
    if (!shops || b.y1 > shops + 1) shell.wall(C, e.ax, e.az, e.bx, e.bz, shops || y0, b.y1, shops || b.top, L[style], b.tint, shops ? 1 : 0.74, from);
  }
  if (!b.open) shell.lid(C, b.p, b.y1 - 0.75);
}

const nextTo = (e, along, out) => [e.mx + (e.bx - e.ax) * along + e.nx * out, e.mz + (e.bz - e.az) * along + e.nz * out];

function house({ phys, roads, props, r, drive }, b) {
  if (b.area < 45) return;
  const colour = hex(b.tint), y2 = b.y1 - 0.75, clear = (x, z) => !phys.blocked(x, z, phys.terrain(x, z) + 1);
  // The front is whichever long side is nearest a street.
  let front = null, best = 1e9;
  for (const e of b.edges) { if (e.len < 4) continue; const [x, z] = nextTo(e, 0, 4), g = roads.nearest(x, z, drive).gap; if (g < best) { best = g; front = e; } }
  for (const e of b.edges) if (e.len > 2.4) for (let f = 1; f <= b.floors; f++) {
    const y = b.top + f * 3.3 - 0.62;
    if (y < y2 - 0.3) props.add('ledge', e.mx, y, e.mz, e.heading, [e.len + 0.1, 1, 1], colour);
  }
  if (b.area > 60 && inside(b.p, b.cx, b.cz)) {
    const h = b.edges[0].heading;
    props.add('stair', b.cx, y2, b.cz, h, undefined, colour);
    props.add('tank', b.cx, y2 + 2.7, b.cz, h, undefined, pick(r, [0x2d5f94, 0x2d5f94, 0x20242a, 0xd9d9d2]));
    if (r() < 0.22 && b.area > 110) props.add('solar', b.cx + Math.sin(h) * 3.4, y2, b.cz + Math.cos(h) * 3.4, 0);
  }
  for (const e of b.edges) if (e.len > 4 && r() < 0.6) { const [x, z] = nextTo(e, r() < 0.5 ? -0.42 : 0.42, 0); props.add('ac', x, b.top + 2.2 + (b.floors > 1 && r() < 0.5 ? 3.3 : 0), z, e.heading); }
  if (!front || best > 14) return;
  const w = Math.min(front.len * 0.46, 5.2), [px, pz] = nextTo(front, -0.24, 0), room = roads.nearest(px + front.nx * 3.6, pz + front.nz * 3.6, drive).gap > 3;
  if (front.len > 7 && room && clear(px + front.nx * 2, pz + front.nz * 2)) props.add('porch', px, b.top - 0.1, pz, front.heading, [w, 1, 1], colour);
  if (b.floors > 1 && front.len > 7) { const [x, z] = nextTo(front, 0.25, 0); props.add('balcony', x, b.top + 3.3, z, front.heading, [Math.min(front.len * 0.42, 4.6), 1, 1], colour); }

  // Compound wall around the plot, square to the front.
  const fx = front.nx, fz = front.nz, sx = fz, sz = -fx;
  let a0 = 1e9, a1 = -1e9, d0 = 1e9, d1 = -1e9;
  for (let i = 0; i < b.n; i++) { const x = b.p[i * 2] - b.cx, z = b.p[i * 2 + 1] - b.cz, a = x * sx + z * sz, d = x * fx + z * fz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
  const P = (a, d) => [b.cx + sx * a + fx * d, b.cz + sz * a + fz * d], side = 1.5 + r() * 0.8, free = ([x, z]) => roads.nearest(x, z, drive).gap > 1.9 && clear(x, z);
  a0 -= side; a1 += side; d0 -= 1.6;
  // Push the front wall out towards the street, up to the footpath.
  let out = 0; while (out < 6.5 && [a0, (a0 + a1) / 2, a1].every((a) => free(P(a, d1 + out + 0.6)))) out += 0.6;
  if (out < 1) return;
  d1 += out;
  const gateAt = room && px ? Math.min(Math.max((px - b.cx) * sx + (pz - b.cz) * sz, a0 + 2.6), a1 - 2.6) : (a0 + a1) / 2, tone = hex(b.tint.map((v) => v * 0.96));
  const wall = (a, d, a2, d2) => {
    const [x, z] = P(a, d), [q, w2] = P(a2, d2), len = Math.hypot(q - x, w2 - z);
    if (len < 0.7) return;
    for (const t of [0.05, 0.35, 0.65, 0.95]) if (!free([x + (q - x) * t, z + (w2 - z) * t])) return;
    const y = phys.terrain(x, z), y3 = phys.terrain(q, w2), mx = (x + q) / 2, mz = (z + w2) / 2, h = Math.atan2(q - x, w2 - z), ux = ((q - x) / len) , uz = ((w2 - z) / len);
    props.add('wall', mx, (y + y3) / 2, mz, h, [1, 1, len], tone, y3 - y);
    phys.addSolid([x - uz * 0.12, z + ux * 0.12, x + uz * 0.12, z - ux * 0.12, q + uz * 0.12, w2 - ux * 0.12, q - uz * 0.12, w2 + ux * 0.12], Math.min(y, y3) - 0.5, Math.max(y, y3) + 1.85);
  };
  if (a1 - a0 > 7) {
    const [gx, gz] = P(gateAt, d1);
    if (free([gx, gz])) { props.add('gate', gx, phys.terrain(gx, gz), gz, front.heading, undefined, pick(r, GATES)); wall(a0, d1, gateAt - 2.25, d1); wall(gateAt + 2.25, d1, a1, d1); }
  }
  wall(a0, d0, a0, d1); wall(a1, d0, a1, d1); wall(a0, d0, a1, d0);
}

function row({ props, r }, b) {
  if (!b.open && r() < 0.6) props.add('tank', b.cx, b.y1 - 0.75, b.cz, b.edges[0].heading, undefined, pick(r, [0x2d5f94, 0x20242a, 0xd9d9d2]));
}

function market({ phys, roads, props, signs, r, drive }, b, named) {
  const near = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of named.get(`${Math.floor(b.cx / 60) + i}|${Math.floor(b.cz / 60) + j}`) || []) if (Math.hypot(s[0] - b.cx, s[1] - b.cz) < 25 + Math.sqrt(b.area) * 0.7) near.push(s);
  near.sort((s, t) => Math.hypot(s[0] - b.cx, s[1] - b.cz) - Math.hypot(t[0] - b.cx, t[1] - b.cz));
  const y = b.top + Math.min(3.6, b.y1 - b.top), tall = b.floors > 5;
  let used = 0;
  for (const e of b.edges) {
    if (e.len < 4) continue;
    const [ox, oz] = nextTo(e, 0, 3.5);
    if (phys.blocked(ox, oz, phys.terrain(ox, oz) + 1)) continue;
    const bays = Math.max(1, Math.min(Math.round(e.len / 5.5), 14)), w = e.len / bays;
    for (let i = 0; i < bays; i++) {
      const [x, z] = nextTo(e, (i + 0.5) / bays - 0.5, 0);
      if (tall && i % 3) continue;
      const cell = used < near.length ? near[used++][2] : pick(r, signs.trades), h = Math.min(w * 0.9 / 4, 1.15);
      props.add('signbox', x, y - 0.35, z, e.heading, [w * 0.94, h + 0.1, 1], 0xffffff);
      props.add('sign', x, y - 0.35, z, e.heading, [w * 0.9, h, 1], cell);
      if (!tall && r() < 0.35) props.add('awning', x, y - 1.05, z, e.heading, [w * 0.88, 1, 1], pick(r, [0xb3202a, 0x1f6b3f, 0x22508f, 0xc8761c]));
      if (!tall) for (let f = 1; f < b.floors; f++) if (r() < 0.45) props.add('ac', x + (e.bx - e.ax) / e.len * (r() - 0.5) * w * 0.6, y + (f - 1) * 3.3 + 0.5, z + (e.bz - e.az) / e.len * (r() - 0.5) * w * 0.6, e.heading);
    }
    // Fruit sellers and bins on the pavement outside.
    const [cx, cz] = nextTo(e, r() - 0.5, 3), gap = roads.nearest(cx, cz, drive).gap, cy = phys.terrain(cx, cz);
    if (e.len > 10 && gap > 1.8 && !phys.blocked(cx, cz, cy + 1)) { const k = r(); if (k < 0.16) { props.add('cart', cx, cy, cz, e.heading, undefined, pick(r, [0xc9b48a, 0x4f7fa8, 0xb5483c, 0xe0d9c6])); post(phys, cx, cz, 0.9, cy, 2); } else if (k < 0.34) props.add('bin', cx, cy, cz, 0, undefined, 0x2f7a4a); else if (k < 0.44) props.add('bench', cx, cy, cz, e.heading); }
  }
  if (inside(b.p, b.cx, b.cz)) {
    props.add('stair', b.cx, b.y1 - 0.75, b.cz, b.edges[0].heading, [1.2, 1.1, 1.2], hex(b.tint));
    props.add('tank', b.cx + 2.6, b.y1 - 0.75, b.cz, 0, [1.4, 1.4, 1.4], pick(r, [0x2d5f94, 0x20242a]));
  }
}

function public_({ phys, props, r }, b) {
  const mid = inside(b.p, b.cx, b.cz), y = b.y1 - 0.75;
  if (b.kind === 'm') {
    if (mid) props.add('dome', b.cx, y, b.cz, 0, Array(3).fill(Math.min(Math.sqrt(b.area) * 0.24, 8)), pick(r, [0xffffff, 0x2f7d5a, 0xf3ecd6, 0x3f8fa6]));
    // The minaret stands just inside the corner nearest the middle of the longest wall.
    const e = b.edges.reduce((a, q) => (q.len > a.len ? q : a)), k = Math.min(Math.max(b.area / 500, 0.55), 1.15), x = e.ax + ((b.cx - e.ax) * 1.4 * k) / Math.hypot(b.cx - e.ax, b.cz - e.az), z = e.az + ((b.cz - e.az) * 1.4 * k) / Math.hypot(b.cx - e.ax, b.cz - e.az);
    props.add('minaret', x, b.base, z, 0, [k, Math.max(k * 1.1, 0.8), k], 0xffffff);
    return;
  }
  if (mid) { props.add('stair', b.cx, y, b.cz, b.edges[0].heading, [1.2, 1, 1.2], hex(b.tint)); props.add('tank', b.cx + 2.6, y, b.cz, 0, [1.3, 1.3, 1.3], 0x20242a); }
  if (b.kind === 's' || (b.kind === 'o' && r() < 0.25)) { const e = b.edges.reduce((a, q) => (q.len > a.len ? q : a)), [x, z] = nextTo(e, 0.3, 5), g = phys.terrain(x, z); if (!phys.blocked(x, z, g + 1)) props.add('flag', x, g, z, e.heading, [0.75, 0.75, 0.75]); }
}

const post = (phys, x, z, k, y, h) => phys.addSolid([x - k, z - k, x + k, z - k, x + k, z + k, x - k, z + k], y - 0.3, y + h);

// Points every `step` metres along a road, `off` metres to one side of its centre line.
function* along(road, step, off, start = step / 2) {
  let left = start;
  for (let i = 1; i < road.pts.length; i++) {
    const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i], len = Math.hypot(bx - ax, bz - az);
    if (!len) continue;
    const dx = (bx - ax) / len, dz = (bz - az) / len;
    for (; left < len; left += step) yield { x: ax + dx * left + dz * off, z: az + dz * left - dx * off, heading: Math.atan2(dx, dz) };
    left -= len;
  }
}

function streets({ phys, roads, props, signs, r, drive }) {
  const ok = (x, z, gap) => roads.nearest(x, z, drive).gap > gap && !phys.blocked(x, z, phys.terrain(x, z) + 1);
  let n = 0;
  for (const road of roads.list) {
    const hw = road.w / 2;
    if (/^(trunk|primary|secondary|tertiary)$/.test(road.k)) {
      for (const p of along(road, road.k === 'tertiary' ? 46 : 38, hw + 1.1)) {
        if (!ok(p.x, p.z, 0.8)) continue;
        const y = phys.terrain(p.x, p.z);
        // Between two carriageways one pole carries both lamps.
        const ox = p.x + Math.cos(p.heading) * 5, oz = p.z - Math.sin(p.heading) * 5, twin = roads.nearest(ox, oz, drive).gap < 1.5;
        props.add(twin ? 'lamp2' : 'lamp', p.x, y, p.z, p.heading, undefined, 0x9da3a6);
        props.add(twin ? 'lamp2glow' : 'lampglow', p.x, y, p.z, p.heading);
        post(phys, p.x, p.z, 0.13, y, 9);
      }
      const cell = signs.streets.get(road.n);
      if (road.k !== 'tertiary' || road.o) for (const p of along(road, 330, hw + 2.6, 60)) {
        if (!ok(p.x, p.z, 1.8)) continue;
        const y = phys.terrain(p.x, p.z), h = p.heading + Math.PI, kind = n++ % 4;
        if (cell !== undefined && kind < 2) { props.add('board', p.x, y, p.z, h); props.add('sign', p.x, y + 2.9, p.z, h, [4, 1, 1], cell); }
        else if (kind === 3) {
          // Hoardings are 12 m wide, so they stand well back from the road.
          const x = p.x + Math.cos(p.heading) * 5, z = p.z - Math.sin(p.heading) * 5;
          if (ok(x, z, 6)) { props.add('hoarding', x, phys.terrain(x, z), z, h); props.add('sign', x, phys.terrain(x, z) + 7.3, z, h, [12, 3, 1], pick(r, signs.ads)); }
        }
        else props.add(kind === 2 ? 'speed' : 'nopark', p.x, y, p.z, h);
      }
      // Clipped hedges on the verge of the avenues.
      if (road.o && road.k !== 'tertiary') for (const p of along(road, 4.1, -(hw + 1.7))) if (ok(p.x, p.z, 1.1) && Math.sin(p.x * 0.02) + Math.sin(p.z * 0.023) > -0.3) props.add('hedge', p.x, phys.terrain(p.x, p.z), p.z, p.heading, [1, 1, 4], 0xffffff);
    } else if (/^(residential|unclassified|living_street)$/.test(road.k)) {
      let last = null, i = 0;
      for (const p of along(road, 34, hw + 0.75, 8)) {
        if (!ok(p.x, p.z, 0.45)) { last = null; continue; }
        const y = phys.terrain(p.x, p.z);
        props.add('pole', p.x, y, p.z, p.heading, undefined, 0xb9b4a9);
        post(phys, p.x, p.z, 0.16, y, 8);
        if (i++ % 6 === 2) props.add('transformer', p.x, y, p.z, p.heading, undefined, 0x8d979b);
        if (last) { const d = Math.hypot(p.x - last.x, p.z - last.z); if (d < 45) props.add('wire', last.x, last.y + 8.3, last.z, Math.atan2(p.x - last.x, p.z - last.z), [1, d / 34, d], 0xffffff, y - last.y); }
        last = { x: p.x, z: p.z, y };
      }
    } else if (road.k === 'busway') {
      // The Metrobus track is fenced off all the way.
      for (const side of [-1, 1]) for (const p of along(road, 4, side * (hw + 0.3))) if (roads.nearest(p.x, p.z, (q) => q.drive || (q.k === 'busway' && q !== road)).gap > 0.7) props.add('rail', p.x, phys.terrain(p.x, p.z), p.z, p.heading, [1, 1, 4], 0xa8262c);
    }
  }
}

const FUEL = [[/PSO|State Oil|اسٹیٹ/i, 1, 0x0f6b3c], [/shell|شیل/i, 2, 0xf2c21a], [/total/i, 3, 0xc4161c], [/caltex/i, 4, 0x14707f], [/./, 5, 0x1c4f9c]];

function places({ map, phys, roads, props, signs, r, drive }) {
  const main = (q) => /^(trunk|primary|secondary|tertiary)$/.test(q.k), o = {}, pumps = [];
  for (const [kind, name, x, z] of map.pois) {
    if (kind === 'signal') {
      const seen = new Set();
      for (const e of roads.around({ x, z }, 30)) {
        if (!main(e.road) || seen.size > 3) continue;
        const end = e.pts.at(-1), key = Math.round(Math.atan2(end[0] - e.pts.at(-2)[0], end[1] - e.pts.at(-2)[1]) * 1.3);
        if (Math.hypot(end[0] - x, end[1] - z) > 9 || e.len < 12 || seen.has(key)) continue;
        roads.at(e, e.len - 5, e.road.w / 2 + 0.8, o);
        if (roads.nearest(o.x, o.z, drive).gap < 0.4) continue;
        seen.add(key); const y = phys.terrain(o.x, o.z);
        props.add('signal', o.x, y, o.z, o.heading); post(phys, o.x, o.z, 0.12, y, 5);
      }
    } else if (kind === 'bus') {
      const s = roads.snap(x, z, 40, main);
      if (!s) continue;
      // Shelters face the road from its left-hand verge.
      roads.at(s.edge, Math.min(Math.max(s.s, 5), s.edge.len - 5), s.edge.road.w / 2 + 2.6, o);
      if (roads.nearest(o.x, o.z, drive).gap < 1.8 || phys.blocked(o.x, o.z, phys.terrain(o.x, o.z) + 1)) continue;
      const y = phys.terrain(o.x, o.z), h = o.heading - Math.PI / 2, metro = /metro|station|میٹرو/i.test(name);
      props.add('shelter', o.x, y, o.z, h, undefined, metro ? 0xb3202a : 0x1f7a4a);
      props.add('sign', o.x + Math.sin(h) * 0.86, y + 2.95, o.z + Math.cos(h) * 0.86, h, [2.4, 0.6, 1], metro ? signs.landmarks.metro : signs.landmarks.stop);
      props.add('bin', o.x + Math.cos(h) * 3.2, y, o.z - Math.sin(h) * 3.2, h, undefined, 0x2f7a4a);
      // A khokha selling cigarettes, juice and paan is never far from a stop.
      const kx = o.x + Math.cos(h) * -6.5, kz = o.z - Math.sin(h) * -6.5, ky = phys.terrain(kx, kz);
      if (roads.nearest(kx, kz, drive).gap < 1.8 || phys.blocked(kx, kz, ky + 1)) continue;
      props.add('kiosk', kx, ky, kz, h, undefined, pick(r, [0x9c2f2a, 0x2c5f8f, 0x3b7a4e, 0xc99a34]));
      props.add('sign', kx + Math.sin(h) * 1.0, ky + 2.78, kz + Math.cos(h) * 1.0, h, [2.2, 0.55, 1], signs.trades[pick(r, [4, 13, 16, 24])]);
      post(phys, kx, kz, 1.2, ky, 2.6);
    } else if (kind === 'fuel') {
      if (pumps.some(([a, b]) => Math.hypot(a - x, b - z) < 60)) continue;
      const s = roads.snap(x, z, 70, drive);
      if (!s) continue;
      const h = roads.at(s.edge, s.s, 0, o).heading;
      let at = null;
      for (let d = 0; d < 36 && !at; d += 3) for (let a = 0; a < 6.28 && !at; a += 0.5) {
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        const fits = [[0, 0], [7, 4], [-7, 4], [7, -4], [-7, -4], [0, 5], [0, -5]].every(([u, v]) => { const qx = px + Math.sin(h) * u + Math.cos(h) * v, qz = pz + Math.cos(h) * u - Math.sin(h) * v; return roads.nearest(qx, qz, main).gap > 1 && !phys.blocked(qx, qz, phys.terrain(qx, qz) + 1); });
        if (fits) at = [px, pz];
      }
      if (!at) continue;
      pumps.push([x, z]);
      const [, cell, colour] = FUEL.find((f) => f[0].test(name || '-')), [px, pz] = at, y = phys.terrain(px, pz), turn = h + Math.PI / 2;
      props.add('canopy', px, y, pz, turn, undefined, colour);
      for (const f of [0, Math.PI]) props.add('sign', px + Math.sin(turn + f) * 4.4, y + 5.2, pz + Math.cos(turn + f) * 4.4, turn + f, [3.2, 0.8, 1], signs.plain[cell]);
      for (const u of [-5, -3, 0, 3, 5]) post(phys, px + Math.sin(h) * u, pz + Math.cos(h) * u, 0.42, y, 2);
      map.areas.push({ k: 'parking', p: [[-13, -10], [13, -10], [13, 10], [-13, 10]].flatMap(([u, v]) => [(px + Math.sin(h) * u + Math.cos(h) * v) * 10, (pz + Math.cos(h) * u - Math.sin(h) * v) * 10]) });
    }
  }
  for (const [x, z, R] of map.rounds) {
    const w = roads.nearest(x + R, z, drive).road?.w || 7, k = R - w / 2 - 0.4, y = phys.terrain(x, z);
    if (k < 2.5) continue;
    props.add('island', x, y, z, 0, [k, 1, k]);
    for (let i = 0, m = Math.floor((k * 6.28) / 4.4); i < m; i++) { const a = (i / m) * 6.283; props.add('hedge', x + Math.cos(a) * (k - 1.2), y + 0.25, z + Math.sin(a) * (k - 1.2), -a, [1, 0.9, 4]); }
    props.add('flag', x, y + 0.2, z, 0.6); post(phys, x, z, 0.2, y, 12);
  }
}
