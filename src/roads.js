// Road widths, nearest-road lookup and the lane graph that traffic and pedestrians follow.
const WIDTH = { busway: 7.5, motorway: 11, trunk: 11, primary: 10.5, secondary: 8, tertiary: 7.5, residential: 6, unclassified: 6, living_street: 5, service: 4.5, pedestrian: 6, track: 3, steps: 2.5, footway: 2, cycleway: 2, path: 1.4, rest_area: 6 };
const SPEED = { trunk: 17, primary: 16, secondary: 13, tertiary: 11 };
const CELL = 40;

export const isDrivable = (r) => /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)(_link)?$/.test(r.k);

export function roadWidth(r) {
  if (r.w) return r.w;
  if (r.k.endsWith('_link')) return 5.5;
  const w = r.l && isDrivable(r) ? Math.max(r.l * 3.4, 4.5) : WIDTH[r.k] || 4;
  return !r.o && /primary|trunk/.test(r.k) && !r.l ? 14 : w;
}

export class Roads {
  constructor(list) {
    this.grid = new Map();
    this.nodes = new Map();
    this.edges = [];
    this.areas = new Map();
    const uses = new Map();
    this.list = list.map((r) => ({ ...r, w: roadWidth(r), drive: isDrivable(r), pts: Array.from({ length: r.p.length / 2 }, (_, i) => [r.p[i * 2] / 10, r.p[i * 2 + 1] / 10]) }));
    for (const r of this.list) if (r.drive) for (const p of r.pts) uses.set(p.join(), (uses.get(p.join()) || 0) + 1);
    for (const r of this.list) {
      for (let i = 0; i + 1 < r.pts.length; i++) this.index(r, r.pts[i], r.pts[i + 1]);
      if (!r.drive) continue;
      let start = 0;
      for (let i = 1; i < r.pts.length; i++)
        if (i === r.pts.length - 1 || uses.get(r.pts[i].join()) > 1) {
          this.addEdge(r, r.pts.slice(start, i + 1));
          if (!r.o) this.addEdge(r, r.pts.slice(start, i + 1).reverse());
          start = i;
        }
    }
  }

  addEdge(road, pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const e = { road, pts, cum, len: cum.at(-1), speed: SPEED[road.k] || 8, to: pts.at(-1).join(), from: pts[0].join() };
    if (e.len < 0.5) return;
    this.edges.push(e);
    // Edges by 200 m square, so that traffic can be placed near the player in a big city.
    for (const k of new Set(pts.map(([x, z]) => Math.floor(x / 200) * 4096 + Math.floor(z / 200)))) this.areas.has(k) ? this.areas.get(k).push(e) : this.areas.set(k, [e]);
    this.nodes.has(e.from) ? this.nodes.get(e.from).push(e) : this.nodes.set(e.from, [e]);
  }

  index(road, a, b) {
    const pad = road.w / 2 + 6, seg = { road, a, b };
    for (let x = Math.floor((Math.min(a[0], b[0]) - pad) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + pad) / CELL); x++)
      for (let z = Math.floor((Math.min(a[1], b[1]) - pad) / CELL); z <= Math.floor((Math.max(a[1], b[1]) + pad) / CELL); z++) {
        const k = x * 4096 + z;
        this.grid.has(k) ? this.grid.get(k).push(seg) : this.grid.set(k, [seg]);
      }
  }

  around({ x, z }, r) {
    const out = new Set();
    for (let i = Math.floor((x - r) / 200); i <= Math.floor((x + r) / 200); i++) for (let j = Math.floor((z - r) / 200); j <= Math.floor((z + r) / 200); j++) for (const e of this.areas.get(i * 4096 + j) || []) out.add(e);
    return [...out];
  }

  // Closest point on any edge that passes the filter, within r metres.
  snap(x, z, r, filter) {
    let best = null, d = r;
    for (const e of this.around({ x, z }, r + 200)) {
      if (filter && !filter(e.road)) continue;
      for (let i = 1; i < e.pts.length; i++) {
        const [ax, az] = e.pts[i - 1], dx = e.pts[i][0] - ax, dz = e.pts[i][1] - az, l = dx * dx + dz * dz || 1, t = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / l, 0), 1), q = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (q < d) { d = q; best = { edge: e, s: e.cum[i - 1] + t * Math.sqrt(l), d: q, side: Math.sign((x - ax) * dz - (z - az) * dx) || 1 }; }
      }
    }
    return best;
  }

  // Distance from the nearest road edge (negative = on the road) and that road. Only sees roads within about 6 m.
  nearest(x, z, filter) {
    let gap = 1e9, road = null;
    for (const s of this.grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || []) {
      if (filter && !filter(s.road)) continue;
      const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], t = Math.min(Math.max(((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (dx * dx + dz * dz || 1), 0), 1);
      const d = Math.hypot(x - s.a[0] - dx * t, z - s.a[1] - dz * t) - s.road.w / 2;
      if (d < gap) { gap = d; road = s.road; }
    }
    return { gap, road };
  }

  // Point `s` metres along an edge, shifted `off` metres to the left (Pakistan drives on the left).
  at(edge, s, off, out) {
    let i = 1;
    while (i < edge.cum.length - 1 && edge.cum[i] < s) i++;
    const a = edge.pts[i - 1], b = edge.pts[i], len = edge.cum[i] - edge.cum[i - 1] || 1, t = Math.min(Math.max((s - edge.cum[i - 1]) / len, 0), 1);
    const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
    out.x = a[0] + (b[0] - a[0]) * t + dz * off;
    out.z = a[1] + (b[1] - a[1]) * t - dx * off;
    out.heading = Math.atan2(dx, dz);
    out.y = edge.ys ? edge.ys[i - 1] + (edge.ys[i] - edge.ys[i - 1]) * t : undefined; // only set on flyovers
    return out;
  }

  next(edge, rand = Math.random) {
    const all = this.nodes.get(edge.to) || [], on = all.filter((e) => e.to !== edge.from);
    // Prefer staying on the same kind of road so main avenues stay busy.
    const same = on.filter((e) => e.road.k === edge.road.k), pick = same.length && rand() < 0.7 ? same : on.length ? on : all;
    return pick[Math.floor(rand() * pick.length)] || null;
  }
}
