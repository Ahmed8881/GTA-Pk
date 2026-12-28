// Builds a city's map and heights from OpenStreetMap + AWS terrain tiles. Both are free and need no key.
// Usage: node tools/build-map.mjs [islamabad|lahore]
import fs from 'node:fs';
import zlib from 'node:zlib';

const CITIES = {
  // Origin Faisal Mosque; reaches Centaurus, Blue Area, D-Chowk and the Pakistan Monument. `flat`: [x, z, level radius, eases out over].
  islamabad: { lat: 33.7297, lon: 73.0372, cx: 1400, cz: 800, half: 4200, osm: 'osm-city.json', out: ['map.json', 'height.bin'], flat: [[75, -25, 185, 140]], level: [60, 60] },
  // Origin Minar-e-Pakistan; reaches Azadi Chowk, Badshahi Mosque, the Fort and most of the Walled City.
  lahore: { lat: 31.5925, lon: 74.3095, cx: 200, cz: 300, half: 1700, osm: 'osm-lahore.json', out: ['lahore.json', 'lahore.bin'], flat: [[0, 0, 170, 120], [130, 470, 245, 90], [530, 440, 285, 90]], level: [0, 0], passes: 26 },
};
const NAME = process.argv[2] || 'islamabad', CITY = CITIES[NAME], LAHORE = NAME === 'lahore';
const LAT0 = CITY.lat, LON0 = CITY.lon, CX = CITY.cx, CZ = CITY.cz, HALF = CITY.half, CELL = 20, N = (2 * HALF) / CELL + 1, X0 = CX - HALF, Z0 = CZ - HALF;
const MX = Math.cos((LAT0 * Math.PI) / 180) * 111320, MZ = 110940;
const UA = { 'User-Agent': 'osm-game-builder/1.0' };
// Hand-modelled in src/mosque.js and src/landmarks.js: Faisal Mosque, Centaurus (mall twice, three towers), Saudi Pak Tower, Parliament.
const MODELLED = new Set([12715128, 472380415, 472383520, 472380420, 472383521, 472383522, 23520214, 23511096,
  // Lahore (src/lahore.js): Minar-e-Pakistan, Badshahi Mosque, Hazuri Bagh, Alamgiri and Roshnai gates, Samadhi, Iqbal's tomb.
  232401426, 12271286, 475247487, 605803675, 604159939, 105841052, 291782545, 316466012,
  604159945, 604159948, 604159953, 604901480, 604901488, 604901489, 1486195894]);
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
  const soft = blur(grid, CITY.passes || 14), hill = blur(grid, 1);
  grid = grid.map((_, k) => {
    const i = k % N, j = (k / N) | 0, a = Math.min(Math.max(i, 2), N - 3), b = Math.min(Math.max(j, 2), N - 3);
    const slope = Math.hypot(soft[b * N + a + 2] - soft[b * N + a - 2], soft[(b + 2) * N + a] - soft[(b - 2) * N + a]) / (4 * CELL);
    const t = Math.min(Math.max((slope - 0.07) / 0.12, 0), 1);
    return soft[k] * (1 - t) + hill[k] * t;
  });
  const at = (x, z) => grid[Math.round((z - Z0) / CELL) * N + Math.round((x - X0) / CELL)];
  // Monuments sit on level terraces; flatten them and ease back into the slope.
  const base = at(...CITY.level);
  for (const [x, z, r, ease] of CITY.flat) grid = grid.map((h, k) => {
    const d = Math.hypot((k % N) * CELL + X0 - x, ((k / N) | 0) * CELL + Z0 - z), t = Math.min(Math.max((d - r) / ease, 0), 1);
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
// Rounds off a road's corners. The four-point rule keeps every mapped point, so junctions still meet.
function curve(p) {
  for (let pass = 0; pass < 2; pass++) {
    const closed = p.length > 4 && p[0].join() === p.at(-1).join(), n = p.length, out = [];
    for (let i = 0; i < n - 1; i++) {
      const a = p[i], b = p[i + 1], o = p[i - 1] || (closed ? p[n - 2] : a), c = p[i + 2] || (closed ? p[1] : b);
      out.push(a);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = (u, v, w) => { const t = Math.atan2(w[0] - v[0], w[1] - v[1]) - Math.atan2(v[0] - u[0], v[1] - u[1]); return Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); };
      const bend = Math.max(o === a ? 0 : turn(o, a, b), c === b ? 0 : turn(a, b, c));
      // Straight stretches stay as they are, and so do real right-angled corners.
      if (len < 5 || bend < 0.05 || bend > 0.9 || Math.hypot(o[0] - a[0], o[1] - a[1]) > len * 5 || Math.hypot(c[0] - b[0], c[1] - b[1]) > len * 5) continue;
      out.push([0, 1].map((k) => (9 * (a[k] + b[k]) - o[k] - c[k]) / 16));
    }
    p = [...out, p.at(-1)];
  }
  return p;
}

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
        for (const run of clip(LAHORE ? curve(p) : p)) map.roads.push({ k: t.highway, n: roadName(t['name:en'] || t.name || ''), o: t.oneway === 'yes' || t.junction === 'roundabout' ? 1 : 0, l: +t.lanes || 0, y: +t.layer || 0, p: q(run) });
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

// What only Lahore needs: flyover heights, narrow lanes, the fort and city walls.
function lahore(map, elements) {
  const DECK = 7.2, CLIMB = 125, key = (x, z) => `${x},${z}`, up = map.roads.filter((r) => r.y > 0 && /motorway|trunk|primary|secondary|busway/.test(r.k)), links = new Map(), ground = new Set(), far = new Map();
  for (const r of map.roads) if (!up.includes(r) && /motorway|trunk|primary|secondary|tertiary|residential|busway|service|unclassified/.test(r.k)) for (let i = 0; i < r.p.length; i += 2) ground.add(key(r.p[i], r.p[i + 1]));
  for (const r of up) {
    const p = [];
    for (let i = 0; i < r.p.length; i += 2) {
      if (i) { const x = r.p[i - 2], z = r.p[i - 1], n = Math.ceil(Math.hypot(r.p[i] - x, r.p[i + 1] - z) / 80); for (let s = 1; s < n; s++) p.push(Math.round(x + ((r.p[i] - x) * s) / n), Math.round(z + ((r.p[i + 1] - z) * s) / n)); }
      p.push(r.p[i], r.p[i + 1]);
    }
    r.p = p;
    for (let i = 2; i < p.length; i += 2) { const a = key(p[i - 2], p[i - 1]), b = key(p[i], p[i + 1]), d = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / 10; for (const [u, v] of [[a, b], [b, a]]) (links.get(u) || links.set(u, []).get(u)).push([v, d]); }
  }
  // Height grows with the distance to the nearest place where the flyover meets the ground.
  const queue = [];
  for (const k of links.keys()) if (ground.has(k)) { far.set(k, 0); queue.push(k); }
  while (queue.length) { const k = queue.shift(); for (const [to, d] of links.get(k)) if (far.get(k) + d < (far.get(to) ?? 1e9) - 0.01) { far.set(to, far.get(k) + d); queue.push(to); } }
  for (const r of up) { r.h = []; for (let i = 0; i < r.p.length; i += 2) { const t = Math.min((far.get(key(r.p[i], r.p[i + 1])) ?? 1e9) / CLIMB, 1); r.h.push(Math.round(DECK * t * t * (3 - 2 * t) * 100)); } }
  // The lanes of the Walled City are a few steps wide.
  for (const r of map.roads) if (/^(living_street|service|residential)$/.test(r.k) && !r.l) r.w = r.k === 'residential' ? 5 : r.k === 'living_street' ? 3.4 : 3;
  // Paths stop where the monuments' own paving begins.
  const covered = (x, z) => { x /= 10; z /= 10; const u = (x - 61) * 0.981 - (z - 486.5) * 0.194, v = (x - 61) * 0.194 + (z - 486.5) * 0.981; return Math.hypot(x + 1.4, z + 1.4) < 72 || (Math.abs(u) < 90 && Math.abs(v) < 90) || (u > 80 && u < 109 && Math.abs(v) < 14); };
  map.roads = map.roads.flatMap((r) => {
    if (!/^(footway|path|steps|pedestrian|cycleway|service)$/.test(r.k)) return [r];
    const runs = []; let run = [];
    for (let i = 0; i < r.p.length; i += 2) if (covered(r.p[i], r.p[i + 1])) { if (run.length > 2) runs.push(run); run = []; } else run.push(r.p[i], r.p[i + 1]);
    if (run.length > 2) runs.push(run);
    return runs.map((p) => ({ ...r, p }));
  });
  map.walls = [];
  // Old buildings in and round the fort are modelled in Blender (tools/blender/fort.py).
  const old = elements.find((e) => e.id === 105841051).geometry.map(toXZ), keep = [...map.kinds];
  map.buildings.forEach((b, i) => { const n = (b.length - 1) / 2; let x = 0, z = 0; for (let j = 1; j < b.length; j += 2) { x += b[j] / 10 / n; z += b[j + 1] / 10 / n; } if (within(old, x, z) || (x > 235 && x < 335 && z > 325 && z < 560)) keep[i] = 'f'; });
  map.kinds = keep.join('');
  for (const e of elements) {
    const t = e.tags || {}, kind = e.id === 105841051 ? 'fort' : /castle_wall|city_wall/.test(t.historic || t.wall || t.barrier || '') ? 'fort' : t.barrier === 'wall' ? 'wall' : '';
    if (kind && e.geometry) for (const run of clip(e.geometry.map(toXZ))) map.walls.push({ k: kind, p: q(run) });
    if (e.type === 'node' && t.historic) { const [x, z] = toXZ(e); if (Math.abs(x - CX) < HALF && Math.abs(z - CZ) < HALF && (t['name:en'] || t.name)) map.pois.push(['sight', t['name:en'] || t.name, Math.round(x), Math.round(z), t.historic]); }
  }
}

// Rows of narrow houses, wall to wall, along the lanes: how the Walled City is built. Few of them are mapped.
function fillRows(map) {
  const SIZE = 30, cells = new Map(), near = (x, z, r, f) => { for (let i = Math.floor((x - r) / SIZE); i <= Math.floor((x + r) / SIZE); i++) for (let j = Math.floor((z - r) / SIZE); j <= Math.floor((z + r) / SIZE); j++) for (const o of cells.get(i * 4096 + j) || []) if (f(o)) return true; return false; };
  const put = (o, p) => { const xs = p.map((v) => v[0]), zs = p.map((v) => v[1]); for (let i = Math.floor(Math.min(...xs) / SIZE); i <= Math.floor(Math.max(...xs) / SIZE); i++) for (let j = Math.floor(Math.min(...zs) / SIZE); j <= Math.floor(Math.max(...zs) / SIZE); j++) { const k = i * 4096 + j; cells.has(k) ? cells.get(k).push(o) : cells.set(k, [o]); } };
  const pairs = (a) => { const p = []; for (let i = 0; i < a.length; i += 2) p.push([a[i] / 10, a[i + 1] / 10]); return p; };
  // Two convex outlines are apart when some edge of either separates them.
  const apart = (a, b, pad) => [a, b].some((s) => s.some((v, i) => { const w = s[(i + 1) % s.length], l = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1, nx = (w[1] - v[1]) / l, nz = (v[0] - w[0]) / l, on = (p) => p.map((c) => c[0] * nx + c[1] * nz), A = on(a), B = on(b); return Math.max(...A) < Math.min(...B) + pad || Math.max(...B) < Math.min(...A) + pad; }));
  const W = { motorway: 13, trunk: 11, primary: 11, secondary: 9, tertiary: 8, residential: 5, living_street: 3.4, service: 3, unclassified: 6, busway: 8, pedestrian: 5, footway: 1.6 };
  for (const b of map.buildings) { const p = pairs(b.slice(1)); put({ p }, p); }
  for (const r of map.roads) { const p = pairs(r.p), w = (r.w || (r.l ? r.l * 3.5 : W[r.k.replace('_link', '')]) || 2) / 2 + (r.y > 0 ? 1.5 : 0); for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = ((b[1] - a[1]) / l) * w, nz = ((a[0] - b[0]) / l) * w, s = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]; put({ p: s, road: r }, s); } }
  const keep = [...map.areas.filter((a) => a.k !== 'parking').map((a) => pairs(a.p)), pairs(map.walls.find((w) => w.k === 'fort' && w.p.length > 400)?.p || [])];
  // The monuments have their own models; nothing is built on or beside them.
  const clear = ([x, z]) => Math.hypot(x, z) > 330 && !(x > -75 && x < 330 && z > 335 && z < 566) && !(x > 1285 && x < 1390 && z > 990 && z < 1075) && !keep.some((p) => p.length > 3 && within(p, x, z));
  let n = 0;
  const seed = (k) => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const rank = { tertiary: 0, residential: 1, secondary: 2, primary: 3, living_street: 4, service: 5, unclassified: 6, pedestrian: 7 };
  for (const r of map.roads.filter((v) => v.k in rank && !(v.y > 0)).sort((a, b) => rank[a.k] - rank[b.k])) {
    const p = pairs(r.p), hw = (r.w || (r.l ? r.l * 3.5 : W[r.k])) / 2, big = rank[r.k] < 4 && r.k !== 'residential';
    for (const side of [-1, 1]) for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
      for (let d = 0.3; d < len - 3.2;) {
        n++;
        const w = Math.min(big ? 6 + seed(1) * 8 : r.k === 'residential' ? 6 + seed(1) * 5 : 4.6 + seed(1) * 4.8, len - d - 0.2), dep = big ? 10 + seed(2) * 6 : 6.5 + seed(2) * 5.5, off = hw + (big ? 2.6 : 0.45);
        if (w < 3) break;
        const at = (u, v) => [a[0] + ux * (d + u) - uz * v * side, a[1] + uz * (d + u) + ux * v * side], s = [at(0, off), at(w, off), at(w, off + dep), at(0, off + dep)];
        const mid = at(w / 2, off + dep / 2);
        if (Math.abs(mid[0] - CX) > HALF - 40 || Math.abs(mid[1] - CZ) > HALF - 40 || !s.every(clear) || near(mid[0], mid[1], 12, (o) => !apart(s, o.p, 0.02))) { d += 2.5; continue; }
        if (area2(s) < 0) s.reverse();
        const old = mid[0] > -330 && mid[1] > 540, floors = big ? 3 + Math.floor(seed(3) * 2.4) : old ? 2 + Math.floor(seed(3) * 2.8) : 2 + Math.floor(seed(3) * 1.8);
        map.buildings.push([Math.round((floors * 3.2 + 1) * 10), ...q(s)]); map.kinds += big ? 'z' : old ? 'w' : 'r';
        put({ p: s }, s);
        d += w + 0.05;
      }
    }
  }
  return n && map.kinds.replace(/[^zwr]/g, '').length;
}

// Cuts drivable roads into the hillside: ground near a road takes the height of the road's centre line.
function benchRoads(map, data) {
  const src = Float32Array.from(data), best = new Float32Array(N * N).fill(1e9), level = new Float32Array(N * N);
  const at = (x, z) => {
    const fx = Math.min(Math.max((x - X0) / CELL, 0), N - 1.001), fz = Math.min(Math.max((z - Z0) / CELL, 0), N - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * N + i;
    return (src[k] * (1 - u) + src[k + 1] * u) * (1 - v) + (src[k + N] * (1 - u) + src[k + N + 1] * u) * v;
  };
  for (const r of map.roads) {
    if (!/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service|busway)(_link)?$/.test(r.k) || r.h) continue;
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
    cached(CITY.osm, () => get('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: QUERY }) })),
    buildHeights(),
  ]);
  const elements = JSON.parse(osm).elements, map = buildFeatures(elements);
  if (LAHORE) lahore(map, elements);
  const generated = LAHORE ? fillRows(map) : fillHouses(map);
  benchRoads(map, h.data);
  Object.assign(map, { cx: CX, cz: CZ, half: HALF, cell: CELL, n: N, base: h.base });
  fs.mkdirSync('public/data', { recursive: true });
  fs.writeFileSync(`public/data/${CITY.out[0]}`, JSON.stringify(map));
  fs.writeFileSync(`public/data/${CITY.out[1]}`, Buffer.from(h.data.buffer));
  console.log(`buildings ${map.buildings.length} (${generated} generated), roads ${map.roads.length}, areas ${map.areas.length}, places ${map.pois.length}, streams ${map.streams.length}, elevation ${h.min.toFixed(0)}-${(h.min + h.data.reduce((a, b) => Math.max(a, b)) / 50).toFixed(0)} m, mosque ${(h.min + h.base).toFixed(0)} m`);
}
