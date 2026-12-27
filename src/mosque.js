// Faisal Mosque. Plan positions come from its OpenStreetMap 3D parts; details follow photographs.
// Local frame: origin under the apex, +x towards the courtyard (east), -x is the qibla wall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { geometry } from './world.js';
import * as tex from './textures.js';

export const APEX = { x: -7.6, z: 2.8, angle: 0.2465 };
const DECK = 5, HX = 40.5, HZ = 37.7, EAVE = 1.2, GABLE = 27, TOP = 40, SLIT = 5.4;
const OUTLINE = [-67.8, -39.2, 32.5, -66.5, 31, -71.4, 26.6, -70.4, 23.6, -73, 21.5, -82.2, 27.2, -83.5, 26.1, -89.7, 124.6, -115.4, 126.2, -110, 137.7, -113.1, 136.1, -118.6, 170.8, -127.3, 171.8, -121.8, 177.5, -123.2, 179.9, -117.5, 183.9, -118.4, 199.3, -63.3, 193.4, -62.1, 195.1, -55.7, 216, -60.8, 218.7, -49.2, 197.8, -44.8, 198.9, -39.6, 204.4, -41, 219.5, 15.1, 213.4, 16.6, 215.5, 21.5, 209.3, 23.4, 210.9, 28.3, 172.5, 39.5, 170.5, 34.4, 154.1, 38.4, 149.1, 24.9, 159.9, 22, 157.2, 12.5, 99.3, 27, 101.8, 36.7, 111.9, 34.5, 115.1, 48.6, 97.4, 53.5, 98.6, 58.8, 59.3, 68.9, 57.9, 63.7, 54.3, 64.4, 51.6, 52.2, 58.5, 50.4, 57.2, 45.2, 60.5, 41.7, -41.8, 67.6, -45.8, 65.1, -71.4, -35.9];
const POOLS = [[95.8, -34.7, 101.4, -44.2, 120.9, -49.1, 129.5, -43.5, 134.7, -24.1, 130, -15.5, 110.7, -9.7, 101, -15.5]];
const BEDS = [[53.8, -70.8, 59.2, -72.1, 61.1, -66.6, 55.2, -65], [95.6, -84.3, 107.3, -87, 110.3, -75.9, 98.6, -72.9], [127.1, -89.6, 132.8, -90.8, 134.5, -84.9, 129, -83.6], [150.8, -103.9, 161.6, -106.8, 165.2, -95.5, 153.8, -92.8], [159.5, -70.5, 170.3, -73.5, 173.9, -62.1, 162.3, -59], [171.3, -25.7, 181.9, -28.6, 185.2, -17.8, 173.9, -15.1], [179.9, 7.6, 190.9, 4.9, 194.1, 16.2, 182.4, 18.4]];

const C = Math.cos(APEX.angle), S = Math.sin(APEX.angle);
export const toWorld = (x, z) => [APEX.x + x * C + z * S, APEX.z - x * S + z * C];
export const toLocal = (x, z) => { const a = x - APEX.x, b = z - APEX.z; return [a * C - b * S, a * S + b * C]; };
const localPoly = (p) => p.flatMap((_, i) => (i % 2 ? [] : toLocal(p[i], p[i + 1])));

export function buildMosque(scene, phys, base) {
  const root = new THREE.Group();
  root.position.set(APEX.x, base, APEX.z);
  root.rotation.y = APEX.angle;
  scene.add(root);
  const marble = tex.marble(), parts = {};
  const mats = {
    white: new THREE.MeshLambertMaterial({ map: marble, color: 0xd6d4cf }),
    concrete: new THREE.MeshLambertMaterial({ color: 0xc9c6be, side: THREE.DoubleSide }),
    shade: new THREE.MeshLambertMaterial({ color: 0x55585c }),
    floor: new THREE.MeshStandardMaterial({ map: marble, color: 0xc4c1ba, roughness: 0.28 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xa9c6d8, emissive: 0xcfe4f2, emissiveIntensity: 0.6, roughness: 0.2, side: THREE.DoubleSide }),
    window: new THREE.MeshStandardMaterial({ color: 0x6f8b9a, emissive: 0xbfd6e4, emissiveIntensity: 0.3, roughness: 0.15, side: THREE.DoubleSide }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd8a83c, metalness: 0.85, roughness: 0.3 }),
    carpet: new THREE.MeshLambertMaterial({ map: tex.carpet(), color: 0xe8d8d8 }),
    water: new THREE.MeshStandardMaterial({ color: 0x2c86a8, roughness: 0.06, metalness: 0.2 }),
    green: new THREE.MeshLambertMaterial({ color: 0x5f7f3c }),
    turquoise: new THREE.MeshLambertMaterial({ color: 0x4f9fb0 }),
  };
  const put = (mat, g) => { if (g.index) g = g.toNonIndexed(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); (parts[mat] ||= []).push(g); };
  const box = (mat, w, h, d, x, y, z, ry = 0) => put(mat, new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z));
  const solid = (poly, y0, y1) => phys.addSolid(poly.flatMap((_, i) => (i % 2 ? [] : toWorld(poly[i], poly[i + 1]))), base + y0, base + y1);
  const rect = (x0, z0, x1, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];
  const wall = (mat, x0, z0, x1, z1, y0, y1) => { box(mat, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); solid(rect(x0, z0, x1, z1), y0, y1); };
  // Flat polygon, thickness downward.
  const slab = (mat, poly, y0, y1, holes = [], scale = 8) => {
    const v2 = (p) => p.flatMap((_, i) => (i % 2 ? [] : [new THREE.Vector2(p[i], -p[i + 1])]));
    const shape = new THREE.Shape(v2(poly));
    for (const h of holes) shape.holes.push(new THREE.Path(v2(h)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / scale, uv.getY(i) / scale);
    put(mat, g);
  };

  // ---- Terrace, pools, planting beds ----
  const deck = localPoly(OUTLINE), pools = POOLS.map(localPoly), beds = BEDS.map(localPoly);
  slab('white', deck, -2, DECK - 0.02);
  slab('floor', deck, DECK - 0.02, DECK, [...pools, ...beds]);
  solid(deck, -5, DECK);
  for (const p of pools) { slab('water', p, DECK - 0.02, DECK + 0.06); rim(p, 0.5); }
  for (const p of beds) { slab('green', p, DECK - 0.02, DECK + 0.3); rim(p, 0.45); }
  function rim(p, h) {
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const dx = p[i] - p[j], dz = p[i + 1] - p[j + 1], len = Math.hypot(dx, dz);
      box('white', len + 0.3, h, 0.4, (p[i] + p[j]) / 2, DECK + h / 2, (p[i + 1] + p[j + 1]) / 2, -Math.atan2(dz, dx));
    }
    solid(p, DECK - 1, DECK + 0.75); // just too tall to step over
  }
  put('white', new THREE.CylinderGeometry(1.1, 2.4, 1.6, 8).translate(...((c) => [c[0], DECK + 0.8, c[1]])(toLocal(115, -29))));

  // ---- Stairs from the lawns: solid blocks for the eye, ramps for the feet ----
  const stairs = [
    { x: 128.2, z: 19.8, dx: S, dz: C, width: 34, len: 13 }, // south, towards Faisal Avenue
    { x: 75.3, z: -102.5, dx: -S, dz: -C, width: 24, len: 13 }, // north, towards the parking area
    { x: 9.3, z: 54.7, dx: S, dz: C, width: 26, len: 13 }, // beside the prayer hall
  ];
  for (const s of stairs) {
    phys.addRamp({ x: s.x, z: s.z, dx: s.dx, dz: s.dz, width: s.width, len: s.len, y1: base + DECK, y0: base });
    const [lx, lz] = toLocal(s.x, s.z), sign = s.dz > 0 ? 1 : -1, n = 26;
    for (let i = 0; i < n; i++) { const h = DECK * (1 - (i + 0.5) / n); box('white', s.width, h, s.len / n, lx, h / 2, lz + sign * ((i + 0.5) * s.len) / n); }
    for (const side of [-1, 1]) {
      const x = lx + side * (s.width / 2 + 0.3), z0 = Math.min(lz, lz + sign * s.len), z1 = Math.max(lz, lz + sign * s.len);
      wall('white', x - 0.3, z0, x + 0.3, z1, 0, DECK + 0.3);
    }
  }

  // Parapet round the terrace, open at the stairs.
  const gaps = stairs.map((s) => [...toLocal(s.x, s.z), s.width / 2]);
  for (let i = 0, j = deck.length - 2; i < deck.length; j = i, i += 2) {
    const ax = deck[j], az = deck[j + 1], dx = deck[i] - ax, dz = deck[i + 1] - az, len = Math.hypot(dx, dz), n = Math.max(1, Math.round(len / 2));
    for (let k = 0; k < n; k++) {
      const x = ax + (dx * (k + 0.5)) / n, z = az + (dz * (k + 0.5)) / n;
      if (gaps.some(([gx, gz, w]) => Math.abs(x - gx) < w && Math.abs(z - gz) < 4)) continue;
      const a = -Math.atan2(dz, dx), l = len / n / 2, ux = (dx / len) * l, uz = (dz / len) * l, px = (dz / len) * 0.15, pz = (-dx / len) * 0.15;
      box('white', l * 2, 1.05, 0.25, x, DECK + 0.52, z, a);
      box('shade', l * 2 - 0.6, 3.1, 0.16, x, 2.3, z, a); // shaded bays of the lower arcade
      solid([x - ux - px, z - uz - pz, x + ux - px, z + uz - pz, x + ux + px, z + uz + pz, x - ux + px, z - uz + pz], DECK - 1, DECK + 1.05);
    }
  }

  // ---- Covered arcade around the courtyard ----
  const EA = DECK + 4.4, court = { x0: 78, x1: 193, z0: -58, z1: 14 };
  const canopy = (x0, z0, x1, z1) => {
    box('white', x1 - x0, 0.7, z1 - z0, (x0 + x1) / 2, EA + 0.35, (z0 + z1) / 2);
    const nx = Math.max(1, Math.round((x1 - x0) / 7)), nz = Math.max(1, Math.round((z1 - z0) / 14 - 0.5) * 2 + 1);
    // Coffered grid that shows on the roof from the hills.
    for (let i = 0; i <= nx * 2; i++) box('white', 0.25, 0.35, z1 - z0, x0 + ((x1 - x0) * i) / (nx * 2), EA + 0.85, (z0 + z1) / 2);
    for (let i = 0; i <= nz * 2; i++) box('white', x1 - x0, 0.35, 0.25, (x0 + x1) / 2, EA + 0.85, z0 + ((z1 - z0) * i) / (nz * 2));
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const x = x0 + 0.6 + ((x1 - x0 - 1.2) * i) / nx, z = z0 + 0.6 + ((z1 - z0 - 1.2) * j) / nz;
      wall('white', x - 0.28, z - 0.28, x + 0.28, z + 0.28, DECK, EA);
    }
  };
  canopy(court.x0, court.z0 - 13, court.x1 + 13, court.z0);
  canopy(court.x1, court.z0, court.x1 + 13, court.z1);
  canopy(court.x0 + 58, court.z1, court.x1 + 13, court.z1 + 13);
  canopy(47, -36, 60, 36); // odd number of bays keeps the way out of the hall clear
  canopy(60, -36, court.x0, -24);

  // ---- Prayer hall roof: eight folded concrete planes split by glass along the corner valleys ----
  const eave = DECK + EAVE, gable = DECK + GABLE, apex = DECK + TOP;
  const tri = (mat, a, b, c, drop) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    if (n.y < 0) { [b, c] = [c, b]; n.negate(); }
    const lo = [a, b, c].map((v) => v.clone().addScaledVector(n, -drop)), pos = [], uv = [];
    const face = (p, q, r) => { for (const v of [p, q, r]) { pos.push(v.x, v.y, v.z); uv.push(v.x / 10, v.z / 10); } };
    face(a, b, c); face(lo[0], lo[2], lo[1]);
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { const t = [a, b, c]; face(t[i], lo[i], t[j]); face(t[j], lo[i], lo[j]); }
    put(mat, geometry(pos, uv));
    return n;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), A = V(0, apex, 0);
  const rib = (from, to, w, h, n) => {
    const d = new THREE.Vector3().subVectors(to, from), len = d.length();
    const m = new THREE.Matrix4().makeBasis(d.normalize(), n, new THREE.Vector3().crossVectors(d, n)).setPosition(from.clone().add(to).multiplyScalar(0.5).addScaledVector(n, -h / 2));
    put('concrete', new THREE.BoxGeometry(len, h, w).applyMatrix4(m));
  };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const foot = V(sx * HX, eave, sz * HZ), f = SLIT / HX, g = SLIT / HZ;
    const footZ = V(sx * (HX - SLIT), eave + (gable - eave) * f, sz * HZ), footX = V(sx * HX, eave + (gable - eave) * g, sz * (HZ - SLIT));
    for (const [peak, side] of [[V(0, gable, sz * HZ), footZ], [V(sx * HX, gable, 0), footX]]) {
      const n = tri('white', A, peak, side, 0.9);
      // Deep ribs under each plane, running down from the ridge.
      for (let k = 1; k < 8; k++) rib(A.clone().lerp(peak, k / 8).addScaledVector(n, -0.9), A.clone().lerp(side, k / 8).addScaledVector(n, -0.9), 0.35, 0.7, n);
      rib(side, peak, 1.6, 1.4, n);
    }
    tri('glass', A, footZ, foot, 0.15); tri('glass', A, foot, footX, 0.15);
    for (let k = 1; k < 12; k++) {
      const a = A.clone().lerp(footZ, k / 12), b = A.clone().lerp(foot, k / 12), c = A.clone().lerp(footX, k / 12), up = V(0, 1, 0);
      rib(a, b, 0.4, 0.5, up); rib(b, c, 0.4, 0.5, up);
    }
    // Corner buttress where the shells meet the ground.
    const bx = sx * (HX + 0.3), bz = sz * (HZ + 0.3);
    wall('white', bx - 2, bz - 2, bx + 2, bz + 2, DECK, eave + 1.4);
  }

  // ---- Finned gable walls, set back under the roof edge ----
  const inset = 3.2;
  for (const side of ['n', 's', 'e', 'w']) {
    const alongX = side === 'n' || side === 's', half = alongX ? HX : HZ, off = (alongX ? HZ : HX) - inset, sg = side === 's' || side === 'e' ? 1 : -1;
    const place = (t) => (alongX ? [t, sg * off] : [sg * off, t]);
    // Underside of the roof at the wall line.
    const roofAt = (t) => { const f = Math.abs(t) / half, k = off / (alongX ? HZ : HX); return (apex + (gable - apex) * k) * (1 - f) + (eave + (apex - eave) * (1 - k)) * f - 2.2; };
    const span = half - 4.5, n = 24, door = side === 'e' ? 15 : side === 's' ? 6 : 0;
    for (let i = 0; i <= n; i++) {
      const t = -span + (2 * span * i) / n, [x, z] = place(t), y0 = Math.abs(t) < door ? DECK + 5 : DECK, y1 = roofAt(t);
      if (y1 - y0 < 0.5) continue;
      box('concrete', alongX ? 0.75 : 1.5, y1 - y0, alongX ? 1.5 : 0.75, x, (y0 + y1) / 2, z);
      if (i === n) continue;
      const t2 = t + (2 * span) / n, mid = (t + t2) / 2, [mx, mz] = place(mid), w = (2 * span) / n, top = Math.min(roofAt(t), roofAt(t2)) + 0.4, low = Math.abs(mid) < door ? DECK + 5 : DECK + 1.3;
      if (top > low) box('window', alongX ? w : 0.12, top - low, alongX ? 0.12 : w, mx, (top + low) / 2, mz);
    }
    const slabWall = (a, b, y0, y1, mat) => { const [x0, z0] = place(a), [x1, z1] = place(b); wall(mat, Math.min(x0, x1) - (alongX ? 0 : 0.35), Math.min(z0, z1) - (alongX ? 0.35 : 0), Math.max(x0, x1) + (alongX ? 0 : 0.35), Math.max(z0, z1) + (alongX ? 0.35 : 0), y0, y1); };
    if (door) { slabWall(-half + 2, -door, DECK, DECK + 1.4, 'white'); slabWall(door, half - 2, DECK, DECK + 1.4, 'white'); slabWall(-door, door, DECK + 4.6, DECK + 5.4, 'white'); }
    else slabWall(-half + 2, half - 2, DECK, DECK + 1.4, side === 'w' ? 'turquoise' : 'white');
  }

  // ---- Inside: carpet, mihrab, women's gallery, chandelier ----
  const rugX = HX - 5, rugZ = HZ - 5;
  const carpet = new THREE.PlaneGeometry(rugZ * 2, rugX * 2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, DECK + 0.03, 0);
  const cu = carpet.attributes.uv; for (let i = 0; i < cu.count; i++) cu.setXY(i, (cu.getX(i) * rugZ * 2) / 2.5, (cu.getY(i) * rugX * 2) / 1.25);
  put('carpet', carpet);
  // The mihrab is an open Quran in white marble and gold.
  for (const s of [-1, 1]) {
    box('white', 0.5, 7.5, 3.6, -HX + 6.6, DECK + 3.9, s * 1.75, s * 0.28);
    box('gold', 0.1, 6.4, 2.8, -HX + 6.92, DECK + 3.9, s * 1.72, s * 0.28);
  }
  solid(rect(-HX + 5.6, -3.6, -HX + 7.2, 3.6), DECK, DECK + 7.5);
  for (let i = 0; i < 8; i++) box('white', 1, 0.45 * (i + 1), 0.6, -HX + 6.5, DECK + 0.225 * (i + 1), 6 + i * 0.6); // minbar
  solid(rect(-HX + 6, 5.7, -HX + 7, 10.5), DECK, DECK + 3.6);
  box('white', 6, 0.6, 46, HX - 7.5, DECK + 5.1, 0); box('white', 0.25, 1.3, 46, HX - 10.4, DECK + 6, 0);
  for (let i = -3.5; i <= 3.5; i++) wall('white', HX - 10.2, i * 7 - 0.3, HX - 9.6, i * 7 + 0.3, DECK, DECK + 4.8);
  // Ceiling star under the apex.
  for (let i = 0; i < 16; i++) for (const [y, r] of [[-7, 6.5], [-8.6, 9.5]]) box('concrete', r, 0.5, 0.35, (Math.cos((i * Math.PI) / 8) * r) / 2, apex + y, (Math.sin((i * Math.PI) / 8) * r) / 2, (-i * Math.PI) / 8);
  const ball = apex - 22;
  for (let i = 0; i < 9; i++) { put('gold', new THREE.TorusGeometry(5, 0.045, 4, 40).rotateY((i * Math.PI) / 9).translate(0, ball, 0)); const y = -4 + i, r = Math.sqrt(25 - y * y); put('gold', new THREE.TorusGeometry(r, 0.045, 4, 36).rotateX(Math.PI / 2).translate(0, ball + y, 0)); }
  put('gold', new THREE.CylinderGeometry(0.08, 0.08, 9, 5).translate(0, ball + 9, 0));
  put('gold', new THREE.TorusGeometry(19, 0.14, 5, 80).rotateX(Math.PI / 2).translate(0, DECK + 10.5, 0));
  const spots = [], r = tex.rng(4);
  for (let i = 0; i < 700; i++) { const y = 1 - (2 * (i + 0.5)) / 700, a = i * 2.39996, q = Math.sqrt(1 - y * y) * 5; spots.push([Math.cos(a) * q, ball + y * 5, Math.sin(a) * q, 0.13]); }
  for (let i = 0; i < 48; i++) spots.push([Math.cos((i / 48) * 6.283) * 19, DECK + 10.2, Math.sin((i / 48) * 6.283) * 19, 0.28]);
  const bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.8) }), spots.length), m4 = new THREE.Matrix4();
  spots.forEach(([x, y, z, s], i) => bulbs.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(x, y, z)));
  root.add(bulbs);
  const glow = new THREE.PointLight(0xffd9a0, 260, 60, 1.7);
  glow.position.set(0, ball - 6, 0);
  root.add(glow);

  // ---- Apex prongs and crescent ----
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4, g = new THREE.CylinderGeometry(0.35, 1.5, 8, 4).rotateY(Math.PI / 4).rotateZ(-0.13).translate(2.1, apex + 2.4, 0).rotateY(a);
    put('white', g);
  }
  crescent(0, apex + 5, 0, 1.5, 6);
  function crescent(x, y, z, r, pole) {
    put('gold', new THREE.CylinderGeometry(r * 0.09, r * 0.14, pole, 8).translate(x, y - pole / 2 + r, z));
    put('gold', new THREE.TorusGeometry(r, r * 0.16, 6, 24, 4.6).rotateZ(Math.PI / 2 + (Math.PI * 2 - 4.6) / 2).translate(x, y + r * 1.9, z));
  }

  // ---- Four 90 m minarets ----
  for (const [x, z] of [[-44, -46.4], [48.6, -46.5], [49.9, 46.5], [-44, 46.5]]) {
    const w = 2.8, shaft = 62, H = 90;
    box('white', 8, 6.4, 8, x, 3.2, z);
    solid(rect(x - w - 1.2, z - w - 1.2, x + w + 1.2, z + w + 1.2), 0, 88);
    const taper = (g, y0) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - 0.3 * ((p.getY(i) + y0) / shaft); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } return g; };
    // Four corner piers with dark recesses between them.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put('white', taper(new THREE.BoxGeometry(2.1, shaft, 2.1).translate(sx * (w - 1.05), 0, sz * (w - 1.05)), shaft / 2).translate(x, shaft / 2, z));
    put('shade', taper(new THREE.BoxGeometry(w * 1.5, shaft, w * 1.5), shaft / 2).translate(x, shaft / 2, z));
    put('white', taper(new THREE.BoxGeometry(0.4, shaft, w * 1.62), shaft / 2).translate(x, shaft / 2, z));
    put('white', taper(new THREE.BoxGeometry(w * 1.62, shaft, 0.4), shaft / 2).translate(x, shaft / 2, z));
    box('shade', 2.6, 3, 2.6, x, shaft + 1.5, z);
    box('white', 4.6, 1.1, 4.6, x, shaft + 0.4, z); box('white', 4.4, 0.9, 4.4, x, shaft + 3.2, z);
    const spire = (mat, r0, h, y) => put(mat, new THREE.CylinderGeometry(0.12, r0, h, 4, 1).rotateY(Math.PI / 4).translate(x, y + h / 2, z));
    spire('white', 2.9, H - shaft - 6, shaft + 3.6);
    spire('gold', 0.42, 6, H - 7.4);
    crescent(x, H - 1.2, z, 0.5, 1.5);
  }

  for (const [name, list] of Object.entries(parts)) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mats[name]);
    mesh.castShadow = !['carpet', 'water', 'green', 'floor', 'glass', 'window'].includes(name);
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  const [sx, sz] = toWorld(6, 0);
  return { root, spawn: { x: sx, y: base + DECK + 0.05, z: sz, heading: APEX.angle - Math.PI / 2 }, car: { x: 181, z: 101 } };
}
