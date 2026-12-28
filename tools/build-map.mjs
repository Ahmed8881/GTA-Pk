// Builds public/data/{map.json,height.bin} from OpenStreetMap + AWS terrain tiles. Both are free and need no key.
import fs from 'node:fs';
import zlib from 'node:zlib';

export const LAT0 = 33.7297, LON0 = 73.0372; // Faisal Mosque = world origin
// The map is a square around (CX, CZ), so that it reaches Centaurus, Blue Area, D-Chowk and the Pakistan Monument.
const CX = 1400, CZ = 800, HALF = 4200, CELL = 20, N = (2 * HALF) / CELL + 1, X0 = CX - HALF, Z0 = CZ - HALF;
const MX = Math.cos((LAT0 * Math.PI) / 180) * 111320, MZ = 110940;
const UA = { 'User-Agent': 'osm-game-builder/1.0' };
// Hand-modelled in src/mosque.js and src/landmarks.js: Faisal Mosque, Centaurus (mall twice, three towers), Saudi Pak Tower, Parliament.
const MODELLED = new Set([12715128, 472380415, 472383520, 472380420, 472383521, 472383522, 23520214, 23511096]);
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
  for (let X = Math.floor(tx(X0)); X <= Math.floor(tx(X0 + 2 * HALF) + 0.01); X++)
    for (let Y = Math.floor(ty(Z0)); Y <= Math.floor(ty(Z0 + 2 * HALF) + 0.01); Y++)
      jobs.push(cached(`t${X}_${Y}.png`, () => get(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${X}/${Y}.png`)).then((b) => (tiles[`${X}_${Y}`] = decodePNG(b))));
  await Promise.all(jobs);
  const texel = (px, py) => {
    const t = tiles[`${px >> 8}_${py >> 8}`], i = ((py & 255) * t.w + (px & 255)) * t.ch;
    return t.px[i] * 256 + t.px[i + 1] + t.px[i + 2] / 256 - 32768;
  };
  let grid = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const fx = tx(i * CELL + X0) * 256, fy = ty(j * CELL + Z0) * 256, x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y;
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
  const at = (x, z) => grid[Math.round((z - Z0) / CELL) * N + Math.round((x - X0) / CELL)];
  // The mosque sits on a level terrace; flatten it and ease back into the slope.
  const base = at(60, 60);
  grid = grid.map((h, k) => {
    const d = Math.hypot((k % N) * CELL + X0 - 75, ((k / N) | 0) * CELL + Z0 + 25), t = Math.min(Math.max((d - 185) / 140, 0), 1);
    return base + (h - base) * t * t * (3 - 2 * t);
  });
  const min = grid.reduce((a, b) => Math.min(a, b));
  return { min, base: base - min, data: Uint16Array.from(grid, (h) => Math.round((h - min) * 50)) };
}

const lat = (z) => LAT0 - z / MZ, lon = (x) => LON0 + x / MX;
const QUERY = `[out:json][timeout:170][bbox:${lat(Z0 + 2 * HALF)},${lon(X0)},${lat(Z0)},${lon(X0 + 2 * HALF)}];(
way[highway];
wr[building];
wr[~"^(landuse|leisure|natural|waterway|amenity)$"~"."];
node[shop];node[amenity];node[highway~"^(bus_stop|traffic_signals)$"];node[place];node[tourism];node[office];
);out geom;`;

const AREA = { wood: 'wood', forest: 'wood', scrub: 'wood', park: 'park', garden: 'park', grass: 'park', recreation_ground: 'park', golf_course: 'park', pitch: 'pitch', water: 'water', parking: 'parking' };
const q = (pts) => pts.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)]); // decimetres
const area2 = (p) => p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0);

// A few ways are tagged with signpost text and not a street name; the one called Peshawar is part of Faisal Avenue.
const roadName = (n) => (n === 'Peshawar' ? 'Faisal Avenue' : /^(U Turn|Exit )/.test(n) ? '' : n);

// Blue Area runs along Jinnah Avenue from Centaurus to D-Chowk; t is how far along, d how far off its axis.
function blueArea(x, z) {
  const ax = 1162, az = 2435, dx = 4044, dz = -2392, L = Math.hypot(dx, dz);
  return { t: ((x - ax) * dx + (z - az) * dz) / (L * L), d: Math.abs((x - ax) * dz - (z - az) * dx) / L };
}
const within = (p, x, z) => {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit;
  return hit;
};
const POI = (t) => (t.amenity === 'fuel' ? 'fuel' : t.highway === 'bus_stop' ? 'bus' : t.highway === 'traffic_signals' ? 'signal' : t.place ? 'place' : t.shop || t.office || /^(bank|restaurant|cafe|fast_food|pharmacy|clinic|dentist|cinema|bureau_de_change|ice_cream|food_court|marketplace)$/.test(t.amenity) || t.tourism === 'hotel' ? 'shop' : '');

// Cuts a line where it leaves the map; roads may run far outside it.
function clip(pts) {
  const runs = [[]];
  for (const p of pts) Math.abs(p[0] - CX) < HALF - 25 && Math.abs(p[1] - CZ) < HALF - 25 ? runs.at(-1).push(p) : runs.at(-1).length && runs.push([]);
  return runs.filter((r) => r.length > 1);
}

// kinds: one letter per building. h house, a flats, c shops and plazas, o offices and government, s school, m mosque.
function buildFeatures(elements) {
  const map = { buildings: [], kinds: '', roads: [], areas: [], streams: [], pois: [], rounds: [] }, retail = [], schools = [], found = [];
  for (const e of elements) {
    const t = e.tags || {};
    if (e.type === 'node') {
      const k = POI(t), [x, z] = toXZ(e), n = t['name:en'] || t.name || '';
      if (k && (n || !/shop|place/.test(k)) && Math.abs(x - CX) < HALF - 60 && Math.abs(z - CZ) < HALF - 60) map.pois.push([k, n, Math.round(x), Math.round(z), k === 'place' ? t.place : t.shop || t.amenity || t.tourism || '']);
      continue;
    }
    const outer = e.type === 'way' ? [e.geometry] : (e.members || []).filter((m) => m.role === 'outer' && m.geometry && m.geometry[0].lat === m.geometry.at(-1).lat).map((m) => m.geometry);
    for (const g of outer) {
      if (!g) continue;
      let p = g.map(toXZ);
      if (t.highway) {
        if (/proposed|construction|elevator|corridor/.test(t.highway)) continue;
        const closed = p.length > 6 && p[0].join() === p.at(-1).join(), a = closed ? Math.abs(area2(p)) / 2 : 0;
        if (t.junction && a > 60 && a < 12000) map.rounds.push([...p.slice(1).reduce((s, v) => [s[0] + v[0] / (p.length - 1), s[1] + v[1] / (p.length - 1)], [0, 0]), Math.sqrt(a / Math.PI)].map((v) => Math.round(v * 10) / 10));
        for (const run of clip(p)) map.roads.push({ k: t.highway, n: roadName(t['name:en'] || t.name || ''), o: t.oneway === 'yes' || t.junction === 'roundabout' ? 1 : 0, l: +t.lanes || 0, y: +t.layer || 0, p: q(run) });
      } else if (t.waterway) {
        for (const run of clip(p)) map.streams.push({ k: t.waterway, p: q(run) });
      } else if (!MODELLED.has(e.id)) {
        if (p.length < 4 || t.building === 'construction') continue;
        p = p.slice(0, -1);
        if (area2(p) < 0) p.reverse();
        const mid = p.reduce((s, v) => [s[0] + v[0] / p.length, s[1] + v[1] / p.length], [0, 0]);
        if (t.building && Math.hypot(mid[0] - 2907, mid[1] - 4051) > 62) {
          if (Math.abs(mid[0] - CX) < HALF - 80 && Math.abs(mid[1] - CZ) < HALF - 80 && area2(p) > 24) found.push({ id: Math.abs(e.id), t, p, mid, a: area2(p) / 2 });
        } else {
          if (/retail|commercial/.test(t.landuse) || t.amenity === 'marketplace') retail.push(p);
          if (/school|college|university/.test(t.amenity)) schools.push(p);
          const k = AREA[t.natural] || AREA[t.leisure] || AREA[t.landuse] || AREA[t.amenity];
          if (k) map.areas.push({ k, p: q(p.map(([x, z]) => [Math.min(Math.max(x, X0), X0 + 2 * HALF), Math.min(Math.max(z, Z0), Z0 + 2 * HALF)])) });
          if (t.amenity === 'fuel') map.pois.push(['fuel', t['name:en'] || t.name || '', Math.round(mid[0]), Math.round(mid[1]), 'fuel']);
        }
      }
    }
  }
  const shops = map.pois.filter((s) => s[0] === 'shop');
  for (const { id, t, p, mid, a } of found) {
    const seed = (id % 97) / 97, [x, z] = mid, blue = blueArea(x, z), city = blue.t > 0.02 && blue.t < 0.86 && blue.d < 190;
    const market = city || retail.some((r) => within(r, x, z)) || shops.some((s) => Math.hypot(s[2] - x, s[3] - z) < 9 + Math.sqrt(a) / 2);
    const kind = /mosque/.test(t.building) || t.amenity === 'place_of_worship' ? 'm' : /school|college|university/.test(t.building + t.amenity) || (a > 250 && schools.some((s) => within(s, x, z))) ? 's'
      : /apartments|residential/.test(t.building) ? (a > 280 ? 'a' : 'h') : /office|government|public|hospital/.test(t.building) || t.office || t.government ? 'o' : /commercial|retail|hotel/.test(t.building) || t.shop || t.tourism === 'hotel' || (market && a > 70) ? 'c' : a > 900 ? 'o' : a > 420 && /apart|flat|tower|heights/i.test(t.name || '') ? 'a' : 'h';
    // Heights nobody has mapped: towers in Blue Area, three or four floors in the sector markets, two for a house.
    const guess = city && a > 350 ? 5 + Math.floor(seed * 6) + (a > 1300 && seed > 0.45 ? 5 : 0) : kind === 'c' ? 2 + Math.floor(seed * 3) : kind === 'a' ? 4 + Math.floor(seed * 3) : kind === 'o' ? 3 + Math.floor(seed * 3) : kind === 's' ? 2 : a < 60 ? 1 : seed > 0.82 && a > 150 ? 3 : 2;
    map.buildings.push([Math.round((parseFloat(t.height) || (+t['building:levels'] || guess) * 3.3 + 0.8 + (kind === 'h' ? seed * 0.8 : 0)) * 10), ...q(p)]);
    map.kinds += kind;
  }
  return map;
}

// Cuts drivable roads into the hillside: ground near a road takes the height of the road's centre line.
function benchRoads(map, data) {
  const src = Float32Array.from(data), best = new Float32Array(N * N).fill(1e9), level = new Float32Array(N * N);
  const at = (x, z) => {
    const fx = Math.min(Math.max((x - X0) / CELL, 0), N - 1.001), fz = Math.min(Math.max((z - Z0) / CELL, 0), N - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * N + i;
    return (src[k] * (1 - u) + src[k + 1] * u) * (1 - v) + (src[k + N] * (1 - u) + src[k + N + 1] * u) * v;
  };
  for (const r of map.roads) {
    if (!/^(trunk|primary|secondary|tertiary|residential|unclassified|living_street|service|busway)(_link)?$/.test(r.k)) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const [ax, az, bx, bz] = r.p.slice(i, i + 4).map((v) => v / 10), steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 3) || 1;
      for (let s = 0; s <= steps; s++) {
        const x = ax + ((bx - ax) * s) / steps, z = az + ((bz - az) * s) / steps, ci = Math.round((x - X0) / CELL), cj = Math.round((z - Z0) / CELL);
        for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
          const gi = ci + di, gj = cj + dj;
          if (gi < 0 || gj < 0 || gi >= N || gj >= N) continue;
          const d = Math.hypot(gi * CELL + X0 - x, gj * CELL + Z0 - z), k = gj * N + gi;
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

// Most streets are mapped but many of their houses are not. Fill the empty plots so that a street never looks abandoned.
function fillHouses(map) {
  const SIZE = 40, cells = new Map(), key = (x, z) => Math.floor(x / SIZE) * 4096 + Math.floor(z / SIZE);
  const addLine = (p, kind, pad) => {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const s = [p[i], p[i + 1], p[i + 2], p[i + 3], kind];
      for (let x = Math.floor((Math.min(s[0], s[2]) - pad) / SIZE); x <= Math.floor((Math.max(s[0], s[2]) + pad) / SIZE); x++) for (let z = Math.floor((Math.min(s[1], s[3]) - pad) / SIZE); z <= Math.floor((Math.max(s[1], s[3]) + pad) / SIZE); z++) {
        const k = x * 4096 + z;
        cells.has(k) ? cells.get(k).push(s) : cells.set(k, [s]);
      }
    }
  };
  const gap = (x, z, kind) => {
    let best = 1e9;
    for (const [ax, az, bx, bz, k] of cells.get(key(x, z)) || []) {
      if (k !== kind) continue;
      const dx = bx - ax, dz = bz - az, t = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0), 1);
      best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
    }
    return best;
  };
  const addHouse = (b) => { const p = b.slice(1).map((v) => v / 10); addLine([...p, p[0], p[1]], 1, 20); };
  map.buildings.forEach(addHouse);
  for (const r of map.roads) addLine(r.p.map((v) => v / 10), /^(trunk|primary|secondary)$/.test(r.k) ? 2 : 0, 34);
  const areas = map.areas.map((a) => { const p = []; for (let i = 0; i < a.p.length; i += 2) p.push([a.p[i] / 10, a.p[i + 1] / 10]); return { p, x0: Math.min(...p.map((v) => v[0])), x1: Math.max(...p.map((v) => v[0])), z0: Math.min(...p.map((v) => v[1])), z1: Math.max(...p.map((v) => v[1])) }; });
  let count = 0;
  for (const r of map.roads) {
    if (!/^(residential|living_street)$/.test(r.k)) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const [ax, az, bx, bz] = r.p.slice(i, i + 4).map((v) => v / 10), len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let d = 11; d < len - 9; d += 18.5) for (const side of [-1, 1]) {
        const x = ax + ux * d - uz * 15 * side, z = az + uz * d + ux * 15 * side;
        if (Math.hypot(x, z) < 380 || Math.abs(x - CX) > HALF - 90 || Math.abs(z - CZ) > HALF - 90) continue;
        const w = 6 + ((count * 7) % 11) / 8, dep = 6 + ((count * 5) % 13) / 7;
        if (gap(x, z, 0) < 13.5 || gap(x, z, 2) < 22 || gap(x, z, 1) < 14) continue;
        const cs = [[-w, -dep], [w, -dep], [w, dep], [-w, dep]].map(([a, b]) => [x + ux * a - uz * b, z + uz * a + ux * b]);
        if (cs.some(([a, b]) => gap(a, b, 1) < 3) || areas.some((a) => x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && within(a.p, x, z))) continue;
        const b = [72 + ((count * 13) % 40), ...q(cs)];
        map.buildings.push(b); map.kinds += 'h'; addHouse(b);
        count++;
      }
    }
  }
  return count;
}

if (process.argv[1]?.endsWith('build-map.mjs')) {
  const [osm, h] = await Promise.all([
    cached('osm-city.json', () => get('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: QUERY }) })),
    buildHeights(),
  ]);
  const map = buildFeatures(JSON.parse(osm).elements);
  const generated = fillHouses(map);
  benchRoads(map, h.data);
  Object.assign(map, { cx: CX, cz: CZ, half: HALF, cell: CELL, n: N, base: h.base });
  fs.mkdirSync('public/data', { recursive: true });
  fs.writeFileSync('public/data/map.json', JSON.stringify(map));
  fs.writeFileSync('public/data/height.bin', Buffer.from(h.data.buffer));
  console.log(`buildings ${map.buildings.length} (${generated} generated), roads ${map.roads.length}, areas ${map.areas.length}, places ${map.pois.length}, streams ${map.streams.length}, elevation ${h.min.toFixed(0)}-${(h.min + h.data.reduce((a, b) => Math.max(a, b)) / 50).toFixed(0)} m, mosque ${(h.min + h.base).toFixed(0)} m`);
}
