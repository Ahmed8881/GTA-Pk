// Height field plus vertical prisms: all the collision this game needs, with no physics engine to download.
const CELL = 40, STEP = 0.6;

export class Physics {
  constructor(map, heights) {
    Object.assign(this, { half: map.half, x0: (map.cx || 0) - map.half, z0: (map.cz || 0) - map.half, cell: map.cell, n: map.n, heights });
    this.solids = new Map();
    this.ramps = new Map();
    this.decks = [];
    this.spans = new Map();
  }

  key(x, z) { return Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); }

  // Matches the triangle split used by the terrain mesh, so feet and wheels sit exactly on what is drawn.
  terrain(x, z) {
    const n = this.n, fx = Math.min(Math.max((x - this.x0) / this.cell, 0), n - 1.001), fz = Math.min(Math.max((z - this.z0) / this.cell, 0), n - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, h = this.heights, k = j * n + i;
    return u + v <= 1
      ? h[k] + (h[k + 1] - h[k]) * u + (h[k + n] - h[k]) * v
      : h[k + n + 1] + (h[k + n] - h[k + n + 1]) * (1 - u) + (h[k + 1] - h[k + n + 1]) * (1 - v);
  }

  // poly: flat [x,z,...]; blocks between y0 and y1 and can be stood on at y1.
  addSolid(poly, y0, y1) {
    let ax = 1e9, az = 1e9, bx = -1e9, bz = -1e9;
    for (let i = 0; i < poly.length; i += 2) {
      ax = Math.min(ax, poly[i]); bx = Math.max(bx, poly[i]);
      az = Math.min(az, poly[i + 1]); bz = Math.max(bz, poly[i + 1]);
    }
    const s = { poly, y0, y1, ax, az, bx, bz };
    for (let x = Math.floor((ax - 3) / CELL); x <= Math.floor((bx + 3) / CELL); x++)
      for (let z = Math.floor((az - 3) / CELL); z <= Math.floor((bz + 3) / CELL); z++) {
        const k = x * 4096 + z;
        this.solids.has(k) ? this.solids.get(k).push(s) : this.solids.set(k, [s]);
      }
    return s;
  }

  // Sloped floor from edge centre (x,z) at y1 down along (dx,dz) for `len` metres to y0.
  addRamp(ramp) {
    const r = ramp.len + ramp.width;
    for (let i = Math.floor((ramp.x - r) / CELL); i <= Math.floor((ramp.x + r) / CELL); i++) for (let j = Math.floor((ramp.z - r) / CELL); j <= Math.floor((ramp.z + r) / CELL); j++) { const k = i * 4096 + j; this.ramps.has(k) ? this.ramps.get(k).push(ramp) : this.ramps.set(k, [ramp]); }
  }

  // One stretch of flyover from a to b, sloping from ya to yb. Only counts for things already up at its level.
  addDeck(a, b, ya, yb, half, road) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1e-6, ux = dx / len, uz = dz / len;
    const d = { road, at(x, z) { const px = x - a[0], pz = z - a[1], s = px * ux + pz * uz; return s < -0.6 || s > len + 0.6 || Math.abs(px * uz - pz * ux) > half ? null : ya + ((yb - ya) * Math.min(Math.max(s, 0), len)) / len; } };
    this.decks.push(d);
    for (let i = Math.floor((Math.min(a[0], b[0]) - half) / CELL); i <= Math.floor((Math.max(a[0], b[0]) + half) / CELL); i++) for (let j = Math.floor((Math.min(a[1], b[1]) - half) / CELL); j <= Math.floor((Math.max(a[1], b[1]) + half) / CELL); j++) { const k = i * 4096 + j; this.spans.has(k) ? this.spans.get(k).push(d) : this.spans.set(k, [d]); }
  }

  near(x, z) { return this.solids.get(this.key(x, z)) || []; }

  floor(x, z, y) {
    let best = this.terrain(x, z);
    for (const s of this.near(x, z)) if (s.y1 > best && s.y1 <= y + STEP && x >= s.ax && x <= s.bx && z >= s.az && z <= s.bz && inside(s.poly, x, z)) best = s.y1;
    for (const r of this.ramps.get(this.key(x, z)) || []) {
      const px = x - r.x, pz = z - r.z, along = px * r.dx + pz * r.dz, across = Math.abs(px * r.dz - pz * r.dx);
      if (along < -0.2 || along > r.len || across > r.width / 2) continue;
      const h = r.y1 + (r.y0 - r.y1) * Math.max(along, 0) / r.len;
      if (h > best && h <= y + STEP) best = h;
    }
    for (const d of this.spans.get(this.key(x, z)) || []) { const h = d.at(x, z); if (h !== null && h > best && h <= y + STEP) best = h; }
    return best;
  }

  // Pushes a circle out of every solid it overlaps. Returns the total push, or null when nothing was touched.
  collide(pos, radius, y, height) {
    let hx = 0, hz = 0, hit = false;
    for (const s of this.near(pos.x, pos.z)) {
      if (y + STEP >= s.y1 || y + height <= s.y0) continue;
      if (pos.x < s.ax - radius || pos.x > s.bx + radius || pos.z < s.az - radius || pos.z > s.bz + radius) continue;
      const p = s.poly;
      let best = 1e9, cx = 0, cz = 0;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], t = Math.min(Math.max(((pos.x - p[j]) * ex + (pos.z - p[j + 1]) * ez) / (ex * ex + ez * ez || 1), 0), 1);
        const qx = p[j] + ex * t, qz = p[j + 1] + ez * t, d = Math.hypot(pos.x - qx, pos.z - qz);
        if (d < best) { best = d; cx = qx; cz = qz; }
      }
      const isIn = inside(p, pos.x, pos.z);
      if (!isIn && best >= radius) continue;
      const push = isIn ? best + radius : radius - best, d = best || 1e-6, sign = isIn ? -1 : 1;
      const dx = ((pos.x - cx) / d) * sign * push, dz = ((pos.z - cz) / d) * sign * push;
      pos.x += dx; pos.z += dz; hx += dx; hz += dz; hit = true;
    }
    return hit ? { x: hx, z: hz } : null;
  }

  blocked(x, z, y) {
    return this.near(x, z).some((s) => y < s.y1 && y > s.y0 && x >= s.ax && x <= s.bx && z >= s.az && z <= s.bz && inside(s.poly, x, z));
  }
}

export function inside(p, x, z) {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  return hit;
}
