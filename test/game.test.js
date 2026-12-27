import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Physics } from '../src/physics.js';
import { Roads } from '../src/roads.js';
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
