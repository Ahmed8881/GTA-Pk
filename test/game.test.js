import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Physics } from '../src/physics.js';
import { Roads } from '../src/roads.js';
import { raise } from '../src/flyover.js';
import { check } from '../src/login.js';

const map = JSON.parse(fs.readFileSync('public/data/map.json'));
const raw = fs.readFileSync('public/data/height.bin');
const heights = Float32Array.from({ length: raw.length / 2 }, (_, i) => raw.readUInt16LE(i * 2) / 50);
const flat = () => new Physics({ half: 100, cell: 20, n: 11 }, new Float32Array(121));

test('login rejects a wrong user or password', async () => {
  assert.equal(await check('ahmed', 'wrong'), false);
  assert.equal(await check('someone', ''), false);
});

test('walls push out, tops can be stood on, and gaps underneath are passable', () => {
  const p = flat(), box = [0, 0, 10, 0, 10, 10, 0, 10];
  p.addSolid(box, 0, 5);
  const at = { x: -0.2, z: 5 };
  assert.ok(p.collide(at, 0.5, 0, 1.75));
  assert.ok(Math.abs(at.x + 0.5) < 1e-6);
  assert.equal(p.collide({ x: 5, z: 5 }, 0.5, 5, 1.75), null);
  assert.equal(p.floor(5, 5, 5), 5);
  assert.equal(p.floor(5, 5, 0), 0);
  const roof = flat();
  roof.addSolid(box, 4, 5);
  assert.equal(roof.collide({ x: 5, z: 5 }, 0.5, 0, 1.75), null);
});

test('ramps join two levels smoothly', () => {
  const p = flat();
  p.addRamp({ x: 0, z: 0, dx: 0, dz: 1, width: 4, len: 10, y1: 5, y0: 0 });
  let y = 0;
  for (let z = 10; z >= 0; z -= 0.2) {
    const next = p.floor(0, z, y);
    assert.ok(next >= y - 1e-6 && next - y < 0.2);
    y = next;
  }
  assert.ok(y > 4.9);
  assert.equal(p.floor(3, 5, 5), 0);
});

test('map data covers the area and lines up with its elevation grid', () => {
  assert.equal(heights.length, map.n ** 2);
  assert.ok(map.buildings.length > 3000 && map.roads.length > 1000);
  const p = new Physics(map, heights);
  assert.ok(Math.abs(p.terrain(0, 0) - map.base) < 0.1, 'mosque terrace is level with its base');
  assert.ok(p.terrain(-1500, -2500) > map.base + 150, 'the Margalla Hills rise to the north');
});

test('traffic drives on the left and can keep going on main roads', () => {
  const r = new Roads([{ k: 'residential', n: '', o: 0, l: 0, y: 0, p: [0, 0, 0, 1000] }]);
  const o = r.at(r.edges[0], 50, 2, {}); // heading +z, so left is +x
  assert.deepEqual([o.x, o.z, o.heading], [2, 50, 0]);
  const real = new Roads(map.roads), main = real.edges.filter((e) => e.road.k === 'primary');
  const stuck = main.filter((e) => !real.next(e) && Math.hypot(...e.pts.at(-1)) < 2300);
  assert.ok(stuck.length <= main.length * 0.03, `${stuck.length} dead ends of ${main.length}`);
});

test('Azadi Chowk: cars stay up on the flyover, and traffic below stays below', () => {
  const lahore = JSON.parse(fs.readFileSync('public/data/lahore.json')), bin = fs.readFileSync('public/data/lahore.bin');
  const p = new Physics(lahore, Float32Array.from({ length: bin.length / 2 }, (_, i) => bin.readUInt16LE(i * 2) / 50)), r = new Roads(lahore.roads);
  raise(r, p);
  const up = r.edges.filter((e) => e.ys && /Azadi|Circular/.test(e.road.n)), o = {};
  let high = 0;
  assert.ok(up.length > 6);
  for (const e of up) {
    let y = r.at(e, 0, 0, o).y;
    for (let s = 0; s < e.len; s += 0.5) {
      r.at(e, s, 0, o);
      const next = p.floor(o.x, o.z, y);
      assert.ok(Math.abs(next - o.y) < 0.35 && Math.abs(next - y) < 0.12, `${e.road.n} at ${s.toFixed(0)} m: ${y.toFixed(2)} -> ${next.toFixed(2)}`);
      y = next;
      const ground = p.terrain(o.x, o.z);
      if (y - ground > 6) { high++; assert.ok(p.floor(o.x, o.z, ground) < ground + 0.01); }
    }
  }
  assert.ok(high > 500, 'the roundabout really is up in the air');
});

test('Lahore models: the prayer hall, gates and steps can be walked', () => {
  const at = (n) => JSON.parse(fs.readFileSync(`public/models/lahore/${n}.json`)), p = new Physics({ half: 400, cell: 20, n: 41 }, new Float32Array(41 * 41));
  const add = ({ solids, ramps }, up) => { for (const [poly, a, b] of solids) p.addSolid(poly, a + up, b + up); for (const r of ramps) p.addRamp({ ...r, y0: r.y0 + up, y1: r.y1 + up }); };
  add(at('badshahi'), 4.4);
  // From Hazuri Bagh up the steps, through the gatehouse, across the court, round the pool and up to the mihrab.
  const q = { x: 118, z: -0.4 };
  let y = 0;
  for (const [x, z] of [[76, -0.4], [24, 12], [0, 12], [-50, 1], [-80, 1]]) for (let i = 0; i < 1500 && Math.hypot(x - q.x, z - q.z) > 0.3; i++) {
    const d = Math.hypot(x - q.x, z - q.z);
    q.x += ((x - q.x) / d) * 0.1; q.z += ((z - q.z) / d) * 0.1;
    p.collide(q, 0.35, y, 1.75);
    y = p.floor(q.x, q.z, y);
  }
  assert.ok(Math.hypot(q.x + 80, q.z - 1) < 0.5 && Math.abs(y - 4.9) < 0.01, `stopped at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}, height ${y.toFixed(2)}`);
});

test('Lahore houses: every stair leads up to the roof, and walls hold', () => {
  const rooms = JSON.parse(fs.readFileSync('public/models/lahore/rooms.json'));
  for (const [name, body] of Object.entries(rooms)) {
    const p = new Physics({ half: 400, cell: 20, n: 41 }, new Float32Array(41 * 41)), floors = name === 'in_shop' ? 2 : 3, q = { x: 0.4, z: 2 };
    for (const [poly, a, b] of body.solids) p.addSolid(poly, a, b);
    for (const r of body.ramps) p.addRamp(r);
    let y = 0;
    const walk = (x, z) => { for (let i = 0; i < 300 && Math.hypot(x - q.x, z - q.z) > 0.15; i++) { const d = Math.hypot(x - q.x, z - q.z); q.x += ((x - q.x) / d) * 0.1; q.z += ((z - q.z) / d) * 0.1; p.collide(q, 0.35, y, 1.75); y = p.floor(q.x, q.z, y); } };
    walk(0.4, -0.9);
    for (let f = 0; f < floors; f++) { walk(-1.75, -2); walk(-2.85, -2.15); walk(-2.85, -7.75); walk(-1.75, -7.8); if (f < floors - 1) walk(-1.75, -2); }
    assert.ok(Math.abs(y - floors * 3.2) < 0.05, `${name} ended at height ${y.toFixed(2)}`);
    walk(8, -7.8);
    assert.ok(q.x < 3.5, `${name}: the parapet holds`);
  }
});
