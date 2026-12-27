// Builds public/data/{map.json,height.bin} from OpenStreetMap + AWS terrain tiles. Both are free and need no key.
import fs from 'node:fs';
import zlib from 'node:zlib';

export const LAT0 = 33.7297, LON0 = 73.0372; // Faisal Mosque = world origin
const RADIUS = 2600, HALF = 2800, CELL = 20, N = (2 * HALF) / CELL + 1;
const MX = Math.cos((LAT0 * Math.PI) / 180) * 111320, MZ = 110940;
const UA = { 'User-Agent': 'osm-game-builder/1.0' };
const MOSQUE_ID = 12715128;
const toXZ = (p) => [(p.lon - LON0) * MX, -(p.lat - LAT0) * MZ];

async function cached(name, load) {
  fs.mkdirSync('.cache', { recursive: true });
  const file = `.cache/${name}`;
  if (!fs.existsSync(file)) fs.writeFileSync(file, await load());
  return fs.readFileSync(file);
}
async function get(url, options) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(150000), ...options });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (attempt === 4) throw err;
      await new Promise((r) => setTimeout(r, attempt * 2000));
    }
  }
}

// Minimal decoder for 8-bit RGB(A) PNGs, the only kind the terrain service returns.
export function decodePNG(buf) {
  let pos = 8, w = 0, h = 0, ch = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), type = buf.toString('latin1', pos + 4, pos + 8), d = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      [w, h, ch] = [d.readUInt32BE(0), d.readUInt32BE(4), { 2: 3, 6: 4 }[d[9]]];
      if (d[8] !== 8 || !ch || d[12]) throw new Error('unsupported PNG');
    } else if (type === 'IDAT') idat.push(d);
    pos += len + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * ch, px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? px[y * stride + i - ch] : 0, b = y ? px[(y - 1) * stride + i] : 0, c = y && i >= ch ? px[(y - 1) * stride + i - ch] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
      px[y * stride + i] = raw[y * (stride + 1) + 1 + i] + pred;
    }
  }
  return { w, h, ch, px };
}

async function buildHeights() {
  const Z = 14, n = 2 ** Z;
  const tx = (x) => ((LON0 + x / MX + 180) / 360) * n;
  const ty = (z) => ((1 - Math.asinh(Math.tan(((LAT0 - z / MZ) * Math.PI) / 180)) / Math.PI) / 2) * n;
  const tiles = {}, jobs = [];
  for (let X = Math.floor(tx(-HALF)); X <= Math.floor(tx(HALF) + 0.01); X++)
    for (let Y = Math.floor(ty(-HALF)); Y <= Math.floor(ty(HALF) + 0.01); Y++)
      jobs.push(cached(`t${X}_${Y}.png`, () => get(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${X}/${Y}.png`)).then((b) => (tiles[`${X}_${Y}`] = decodePNG(b))));
  await Promise.all(jobs);
  const texel = (px, py) => {
    const t = tiles[`${px >> 8}_${py >> 8}`], i = ((py & 255) * t.w + (px & 255)) * t.ch;
    return t.px[i] * 256 + t.px[i + 1] + t.px[i + 2] / 256 - 32768;
  };
  let grid = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const fx = tx(i * CELL - HALF) * 256, fy = ty(j * CELL - HALF) * 256, x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y;
      grid[j * N + i] = (texel(x, y) * (1 - u) + texel(x + 1, y) * u) * (1 - v) + (texel(x, y + 1) * (1 - u) + texel(x + 1, y + 1) * u) * v;
    }
  // Radar elevation includes rooftops and trees; smooth the flat city hard and leave the steep hills alone.
  const blur = (src, passes) => {
    for (let p = 0; p < passes; p++) {
      const out = new Float32Array(src.length);
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          let s = 0, c = 0;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const a = i + di, b = j + dj;
            if (a >= 0 && b >= 0 && a < N && b < N) { s += src[b * N + a]; c++; }
          }
          out[j * N + i] = s / c;
        }
      src = out;
    }
    return src;
  };
  const soft = blur(grid, 14), hill = blur(grid, 1);
  grid = grid.map((_, k) => {
    const i = k % N, j = (k / N) | 0, a = Math.min(Math.max(i, 2), N - 3), b = Math.min(Math.max(j, 2), N - 3);
    const slope = Math.hypot(soft[b * N + a + 2] - soft[b * N + a - 2], soft[(b + 2) * N + a] - soft[(b - 2) * N + a]) / (4 * CELL);
    const t = Math.min(Math.max((slope - 0.07) / 0.12, 0), 1);
    return soft[k] * (1 - t) + hill[k] * t;
  });
  const at = (x, z) => grid[Math.round((z + HALF) / CELL) * N + Math.round((x + HALF) / CELL)];
  // The mosque sits on a level terrace; flatten it and ease back into the slope.
  const base = at(60, 60);
  grid = grid.map((h, k) => {
    const d = Math.hypot((k % N) * CELL - HALF - 75, ((k / N) | 0) * CELL - HALF + 25), t = Math.min(Math.max((d - 185) / 140, 0), 1);
    return base + (h - base) * t * t * (3 - 2 * t);
  });
  const min = grid.reduce((a, b) => Math.min(a, b));
  return { min, base: base - min, data: Uint16Array.from(grid, (h) => Math.round((h - min) * 50)) };
}

const QUERY = `[out:json][timeout:120];(
way(around:${RADIUS},${LAT0},${LON0})[highway];
wr(around:${RADIUS},${LAT0},${LON0})[building];
wr(around:${RADIUS},${LAT0},${LON0})[~"^(landuse|leisure|natural|waterway|amenity)$"~"."];
);out geom;`;

const AREA = { wood: 'wood', forest: 'wood', scrub: 'wood', park: 'park', garden: 'park', grass: 'park', recreation_ground: 'park', golf_course: 'park', pitch: 'pitch', water: 'water', parking: 'parking' };
const q = (pts) => pts.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)]); // decimetres
const area2 = (p) => p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0);

// A few ways are tagged with signpost text and not a street name; the one called Peshawar is part of Faisal Avenue.
const roadName = (n) => (n === 'Peshawar' ? 'Faisal Avenue' : /^(U Turn|Exit )/.test(n) ? '' : n);

function buildFeatures(elements) {
  const map = { buildings: [], roads: [], areas: [], streams: [] };
  for (const e of elements) {
    const t = e.tags || {};
    const outer = e.type === 'way' ? [e.geometry] : (e.members || []).filter((m) => m.role === 'outer' && m.geometry && m.geometry[0].lat === m.geometry.at(-1).lat).map((m) => m.geometry);
    for (const g of outer) {
      if (!g) continue;
      let p = g.map(toXZ);
      if (t.highway) {
        if (/proposed|construction|elevator/.test(t.highway)) continue;
        map.roads.push({ k: t.highway, n: roadName(t['name:en'] || t.name || ''), o: t.oneway === 'yes' || t.junction === 'roundabout' ? 1 : 0, l: +t.lanes || 0, y: +t.layer || 0, p: q(p) });
      } else if (t.waterway) {
        map.streams.push({ k: t.waterway, p: q(p) });
      } else if (e.id === MOSQUE_ID) {
        // hand-modelled in src/mosque.js
      } else {
        if (p.length < 4) continue;
        p = p.slice(0, -1);
        if (area2(p) < 0) p.reverse();
        if (t.building) {
          const a = area2(p) / 2;
          if (a < 12) continue;
          const seed = Math.abs(e.id) % 97 / 97, levels = +t['building:levels'] || (a < 60 ? 1 : a < 900 ? 2 : a < 2500 ? 3 : 4);
          map.buildings.push([Math.round((parseFloat(t.height) || levels * 3.3 + 0.8 + seed) * 10), ...q(p)]);
        } else {
          const k = AREA[t.natural] || AREA[t.leisure] || AREA[t.landuse] || AREA[t.amenity];
          if (k) map.areas.push({ k, p: q(p) });
        }
      }
    }
  }
  return map;
}

// Cuts drivable roads into the hillside: ground near a road takes the height of the road's centre line.
function benchRoads(map, data) {
  const src = Float32Array.from(data), best = new Float32Array(N * N).fill(1e9), level = new Float32Array(N * N);
  const at = (x, z) => {
    const fx = Math.min(Math.max((x + HALF) / CELL, 0), N - 1.001), fz = Math.min(Math.max((z + HALF) / CELL, 0), N - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * N + i;
    return (src[k] * (1 - u) + src[k + 1] * u) * (1 - v) + (src[k + N] * (1 - u) + src[k + N + 1] * u) * v;
  };
  for (const r of map.roads) {
    if (!/^(primary|secondary|tertiary|residential|unclassified|living_street|service)(_link)?$/.test(r.k)) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const [ax, az, bx, bz] = r.p.slice(i, i + 4).map((v) => v / 10), steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 3) || 1;
      for (let s = 0; s <= steps; s++) {
        const x = ax + ((bx - ax) * s) / steps, z = az + ((bz - az) * s) / steps, ci = Math.round((x + HALF) / CELL), cj = Math.round((z + HALF) / CELL);
        for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
          const gi = ci + di, gj = cj + dj;
          if (gi < 0 || gj < 0 || gi >= N || gj >= N) continue;
          const d = Math.hypot(gi * CELL - HALF - x, gj * CELL - HALF - z), k = gj * N + gi;
          if (d < best[k]) { best[k] = d; level[k] = at(x, z); }
        }
      }
    }
  }
  for (let k = 0; k < src.length; k++) {
    const t = Math.min(Math.max((best[k] - 20) / 16, 0), 1);
    data[k] = Math.round(level[k] * (1 - t) + src[k] * t);
  }
}

// Western sectors have mapped streets but almost no mapped houses. Line those streets with plausible plots.
function fillHouses(map) {
  const solid = map.buildings.map((b) => [b[1] / 10, b[2] / 10]), segs = [], placed = [];
  for (const r of map.roads) for (let i = 0; i + 3 < r.p.length; i += 2) segs.push(r.p.slice(i, i + 4).map((v) => v / 10));
  const segDist = (x, z) => {
    let best = 1e9;
    for (const [ax, az, bx, bz] of segs) {
      const dx = bx - ax, dz = bz - az, t = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0), 1);
      best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
    }
    return best;
  };
  const inside = (p, x, z) => {
    let hit = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const zi = p[i + 1] / 10, zj = p[j + 1] / 10;
      if (zi > z !== zj > z && x < ((p[j] - p[i]) / 10) * ((z - zi) / (zj - zi)) + p[i] / 10) hit = !hit;
    }
    return hit;
  };
  for (const r of map.roads) {
    if (!/^(residential|living_street)$/.test(r.k)) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const [ax, az, bx, bz] = r.p.slice(i, i + 4).map((v) => v / 10), len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let d = 12; d < len - 8; d += 18.5) for (const side of [-1, 1]) {
        const x = ax + ux * d - uz * 15 * side, z = az + uz * d + ux * 15 * side;
        if (Math.hypot(x, z) < 380 || Math.hypot(x, z) > RADIUS + 60 || placed.some(([a, b]) => Math.hypot(a - x, b - z) < 18)) continue;
        if (solid.some(([a, b]) => Math.hypot(a - x, b - z) < 90) || segDist(x, z) < 13.5 || map.areas.some((a) => inside(a.p, x, z))) continue;
        placed.push([x, z]);
        const w = 6.2 + (placed.length * 7 % 11) / 7, dep = 6 + (placed.length * 5 % 13) / 6;
        map.buildings.push([72 + (placed.length * 13) % 40, ...q([[-w, -dep], [w, -dep], [w, dep], [-w, dep]].map(([a, b]) => [x + ux * a - uz * b, z + uz * a + ux * b]))]);
      }
    }
  }
  return placed.length;
}

if (process.argv[1]?.endsWith('build-map.mjs')) {
  const [osm, h] = await Promise.all([
    cached('osm.json', () => get('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: QUERY }) })),
    buildHeights(),
  ]);
  const map = buildFeatures(JSON.parse(osm).elements);
  const generated = fillHouses(map);
  benchRoads(map, h.data);
  Object.assign(map, { half: HALF, cell: CELL, n: N, base: h.base });
  fs.mkdirSync('public/data', { recursive: true });
  fs.writeFileSync('public/data/map.json', JSON.stringify(map));
  fs.writeFileSync('public/data/height.bin', Buffer.from(h.data.buffer));
  console.log(`buildings ${map.buildings.length} (${generated} generated), roads ${map.roads.length}, areas ${map.areas.length}, streams ${map.streams.length}, elevation ${h.min.toFixed(0)}-${(h.min + Math.max(...h.data) / 50).toFixed(0)} m, mosque ${(h.min + h.base).toFixed(0)} m`);
}
