// Browser half of the Godot export (see export.mjs): walks the running game and packs it.
import * as THREE from 'three';
import { makeVehicle } from '/src/cars.js';
import { FLEET } from '/src/fleet.js';

// Binary fractions leave the low bits of every float empty, which packs to about half the size.
const snap = (a, k) => { for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] * k) / k; return a; };
const round = (a, k = 1e4) => Array.from(a, (v) => Math.round(v * k) / k);

class Pack {
  constructor() { this.head = { meshes: [], materials: [], textures: [] }; this.parts = []; this.size = 0; this.ids = new Map(); }
  // Buffers start on 4-byte borders. Returns [offset, bytes].
  buf(a) {
    const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), at = this.size, pad = (4 - (b.length % 4)) % 4;
    this.parts.push(b.slice(), new Uint8Array(pad)); this.size += b.length + pad;
    return [at, b.length];
  }
  once(list, key, make) {
    if (this.ids.has(key)) return this.ids.get(key);
    const i = this.head[list].push(null) - 1; this.ids.set(key, i); this.head[list][i] = make();
    return i;
  }
  async send(name) {
    await Promise.all(this.waits || []);
    const head = new TextEncoder().encode(JSON.stringify(this.head)), n = head.length + ((4 - (head.length % 4)) % 4), first = new Uint8Array(4 + n).fill(32);
    new DataView(first.buffer).setUint32(0, n, true); first.set(head, 4);
    const r = await fetch(`http://localhost:5198/${name}`, { method: 'POST', body: new Blob([first, ...this.parts]) });
    if (!r.ok) throw new Error(name + ' was refused');
  }

  // Pictures go in as WebP or, where alpha carries something, PNG.
  tex(t, png) {
    if (!t) return -1;
    return this.once('textures', t.source.uuid + (t.wrapS || ''), () => {
      const img = t.image, c = document.createElement('canvas'), o = { w: img.width, h: img.height, repeat: t.wrapS === THREE.RepeatWrapping || t.wrapT === THREE.RepeatWrapping };
      c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
      (this.waits ||= []).push(new Promise((ok) => c.toBlob(async (b) => { const a = new Uint8Array(await b.arrayBuffer()); [o.at, o.n] = this.buf(a); o.type = b.type.slice(6); ok(); }, png ? 'image/png' : 'image/webp', 0.94)));
      return o;
    });
  }

  mat(m) {
    return this.once('materials', m.uuid, () => {
      const o = { sh: 'std', color: round(m.color?.toArray() || [1, 1, 1]), rough: m.roughness ?? 1, metal: m.metalness ?? 0, vc: !!m.vertexColors, two: m.side === THREE.DoubleSide };
      if (m.transparent) { o.alpha = m.opacity; }
      if (m.alphaTest) o.cut = m.alphaTest;
      if (m.emissive && m.emissiveIntensity && m.emissive.getHex()) o.glow = round(m.emissive.toArray().map((v) => v * m.emissiveIntensity));
      if (o.glow && m.emissiveMap) o.lit = this.tex(m.emissiveMap);
      if (m.map) o.map = this.tex(m.map, !!(m.transparent || m.alphaTest));
      if (m.normalMap) o.normal = this.tex(m.normalMap);
      if (m.isMeshBasicMaterial) o.flat = true;
      const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile');
      if (!own) return o;
      // The game's own shaders are recognised by the inputs they ask for.
      const lib = m.isMeshLambertMaterial ? THREE.ShaderLib.lambert : THREE.ShaderLib.physical, s = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
      m.onBeforeCompile(s);
      const u = s.uniforms, key = m.customProgramCacheKey();
      if (u.uFacade) {
        const d = u.uFacade.value.image; o.sh = 'facade'; o.layers = { w: d.width, h: d.height, n: d.depth, buf: this.buf(d.data) };
      } else if (u.uStone) {
        o.sh = 'stone'; o.name = m.name; o.map = this.tex(u.uStone.value); o.normal = this.tex(u.uCarve.value);
        o.size = s.fragmentShader.match(/dot\(vAt, tV\)\) \/ vec2\(([\d.]+), ([\d.]+)\)/).slice(1).map(Number);
        o.bump = +(s.fragmentShader.match(/\* 2\.0 - 1\.0\) \* ([\d.]+)/)?.[1] || 0);
        o.lit = +(s.fragmentShader.match(/totalEmissiveRadiance \+= diffuseColor\.rgb \* vec3\((0\.\d+), 0\.\d+, 0\.\d+\);\s*$/m)?.[1] || 0);
        o.drawn = !s.fragmentShader.includes('textureLod(uStone'); o.stain = s.fragmentShader.includes('stain, 0.35') ? 0.35 : 0.6;
      } else if (key.startsWith('surface')) {
        const [, , size, bump, steep, walls] = key.split(' ');
        Object.assign(o, { sh: steep !== 'undefined' ? 'ground' : 'surface', photo: this.tex(u.uPhoto.value), normal: this.tex(u.uBump.value), size: +size, bump: +bump, walls: walls === 'true' });
        if (steep !== 'undefined') o.steep = this.tex(u.uSteep.value);
      } else if (u.uKameez) {
        Object.assign(o, { sh: 'dress', kameez: round(u.uKameez.value.toArray()), shalwar: round(u.uShalwar.value.toArray()), vest: round(u.uVest.value.toArray()), cut: round(u.uCut.value.toArray()) });
      } else if (u.uBrick) { o.sh = 'front'; o.map = this.tex(u.uBrick.value); o.normal = this.tex(u.uPlaster.value); }
      else if (u.uPlaster) { o.sh = 'detail'; o.map = this.tex(u.uPlaster.value); o.night = u.uNight.value === undefined ? 0 : +(u.uNight === (window.NIGHT_REF ||= u.uNight)); o.room = key === 'room'; }
      else if (m.userData.sheet) { o.sh = 'sign'; o.sheet = m.userData.sheet; }
      else if (key === 'paint') o.sh = 'paint';
      return o;
    });
  }

  mesh(g, flip, skin) {
    return this.once('meshes', g.uuid + (flip ? 'f' : ''), () => {
      const A = g.attributes, n = A.position.count, o = { n }, read = (a, k, fill) => { const out = new Float32Array(n * k).fill(fill || 0), q = Math.min(k, a.itemSize); for (let i = 0; i < n; i++) for (let j = 0; j < q; j++) out[i * k + j] = a.getComponent(i, j); return out; };
      const big = n > 20000; o.pos = this.buf(snap(read(A.position, 3), big ? 512 : 8192));
      if (!A.normal) { g = g.clone(); g.computeVertexNormals(); }
      o.nor = this.buf(snap(read(g.attributes.normal, 3), 128));
      if (A.uv) { const uv = read(A.uv, 2); if (flip) for (let i = 1; i < uv.length; i += 2) uv[i] = 1 - uv[i]; o.uv = this.buf(snap(uv, 4096)); }
      if (A.color) o[A.face ? 'col8' : 'col'] = this.buf(A.face ? Uint8Array.from(read(A.color, 4, 1), (v) => Math.min(v / 1.1, 1) * 255) : snap(read(A.color, 4, 1), 1024));
      if (A.face) { const f = read(A.face, 3), uv = new Float32Array(n * 2), layer = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = f[i * 3]; uv[i * 2 + 1] = f[i * 3 + 1]; layer[i * 2] = f[i * 3 + 2]; } o.uv = this.buf(snap(uv, 1024)); o.uv2 = this.buf(layer); }
      if (skin) {
        const cu = new Float32Array(n * 4), si = new Int32Array(n * 4);
        for (let i = 0; i < n; i++) { cu[i * 4] = A.part.getX(i); for (let j = 0; j < 3; j++) cu[i * 4 + 1 + j] = A.rest.getComponent(i, j); for (let j = 0; j < 4; j++) si[i * 4 + j] = skin[A.skinIndex.getComponent(i, j)]; }
        o.cus = this.buf(cu); o.bones = this.buf(si);
        const w = read(A.skinWeight, 4); for (let i = 0; i < n; i++) { const t = w[i * 4] + w[i * 4 + 1] + w[i * 4 + 2] + w[i * 4 + 3] || 1; for (let j = 0; j < 4; j++) w[i * 4 + j] /= t; }
        o.weights = this.buf(w);
      }
      // Godot takes the other winding as the front.
      const m = g.index ? g.index.count : n, idx = new Uint32Array(m), at = g.index ? (i) => g.index.getX(i) : (i) => i;
      for (let i = 0; i + 2 < m; i += 3) { idx[i] = at(i); idx[i + 1] = at(i + 2); idx[i + 2] = at(i + 1); }
      o.idx = this.buf(idx);
      return o;
    });
  }

  piece(o) {
    const m = [o.material].flat()[0];
    return [this.mesh(o.geometry, !!(m.map ? m.map.flipY : m.userData.sheet)), this.mat(m), o.castShadow ? 1 : 0];
  }
}

const matrix = (m) => round(m.elements, 1e5);

function world(name) {
  const P = new Pack(), H = P.head, { game } = window, { map, phys, roads, props, trees, scene, city } = game;
  Object.assign(H, { name: city.name, half: map.half, cx: map.cx || 0, cz: map.cz || 0, n: map.n, cell: map.cell, base: map.base, spawn: game.mosque.spawn, lawn: city.lawn, traffic: city.traffic });
  H.heights = P.buf(Float32Array.from(phys.heights));

  // ---- Everything that stands still ----
  const skip = new Set([...game.cars.map((c) => c.group), game.player.group, ...game.crowd.people.map((p) => p.group), props.group, trees.group, game.grass.mesh, game.sky, game.daylight.stars, game.effects]);
  H.statics = [];
  scene.updateMatrixWorld(true);
  for (const top of scene.children) {
    if (skip.has(top) || top.isLight || top.isSprite || top.geometry?.attributes.alpha) continue;
    top.traverse((o) => {
      if (!o.isMesh) return;
      const at = [];
      if (o.isInstancedMesh) { const m = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); at.push(matrix(m.premultiply(o.matrixWorld))); } } else at.push(matrix(o.matrixWorld));
      const p = P.piece(o);
      for (const m of at) H.statics.push([...p, m]);
    });
  }

  // ---- Street furniture and house fronts, as ready MultiMesh rows sorted by 25 m squares ----
  H.kinds = {};
  const CELL = 25, c = new THREE.Color();
  for (const [kind, k] of Object.entries(props.kinds)) {
    const n = k.data.length / 9; if (!n) continue;
    const key = (i) => Math.floor(k.data[i * 9] / CELL) * 4096 + Math.floor(k.data[i * 9 + 2] / CELL), order = Array.from({ length: n }, (_, i) => i).sort((a, b) => key(a) - key(b));
    const out = new Float32Array(n * 16), cells = [], sheet = [k.mat].flat()[0].userData.sheet;
    order.forEach((i, to) => {
      const [x, y, z, h, sx, sy, sz, rise, t] = k.data.subarray(i * 9, i * 9 + 9), s = Math.sin(h), o = Math.cos(h);
      out.set([o * sx, 0, s * sz, x, 0, sy, rise, y, -s * sx, 0, o * sz, z], to * 16);
      if (sheet) out.set([(t % sheet[0]) / sheet[0], Math.floor(t / sheet[0]) / sheet[1], 0, 1], to * 16 + 12); else { c.set(t); out.set([c.r, c.g, c.b, 1], to * 16 + 12); }
      const q = key(i); cells.at(-1)?.[0] === q ? cells.at(-1)[2]++ : cells.push([q, to, 1]);
    });
    H.kinds[kind] = { parts: [k.geo].flat().map((g, i) => { const m = [k.mat].flat()[i]; return [P.mesh(g, !!(m.map ? m.map.flipY : 0)), P.mat(m)]; }), reach: k.reach, cap: k.cap, shadow: k.shadow, ahead: k.ahead, n, data: P.buf(snap(out, 1024)), cells: P.buf(Int32Array.from(cells.flat())) };
  }

  // ---- Trees ----
  const sites = [...trees.cells.values()].flat();
  H.trees = trees.kinds.map((k, i) => {
    const far = trees.group.children.find((o) => o.geometry.isInstancedBufferGeometry && o.geometry.attributes.position.array[0] === -k.width / 2);
    const px = new Uint16Array(256 * 256 * 4), rt = far?.material.uniforms.map.value.renderTarget;
    if (rt) game.renderer.readRenderTargetPixels(rt, 0, 0, 256, 256, px);
    else if (far) throw new Error('no tree picture');
    // Half floats, lit and premultiplied, bottom row first: store plain colour at half brightness, top row first.
    const img = new Uint8Array(256 * 256 * 4), half = THREE.DataUtils.fromHalfFloat, col = new THREE.Color();
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const f = ((255 - y) * 256 + x) * 4, t = (y * 256 + x) * 4, a = half(px[f + 3]), d = a > 0.02 ? a * 2 : 1e9; col.setRGB(half(px[f]) / d, half(px[f + 1]) / d, half(px[f + 2]) / d).convertLinearToSRGB(); img.set([col.r * 255, col.g * 255, col.b * 255, a * 255].map((v) => Math.min(Math.max(v, 0), 255)), t); }
    // Rows are sorted by 1400 m chunk (distant cards), then by 25 m square (whole trees). The tint's alpha holds the scale.
    const part = (v, size) => Math.floor(v / size), order = (t) => (part(t[0], 1400) * 64 + part(t[2], 1400)) * 2 ** 26 + (part(t[0], CELL) * 4096 + part(t[2], CELL));
    const mine = sites.filter((t) => t[4] === i).sort((a, b) => order(a) - order(b)), rows = new Float32Array(mine.length * 16), cells = [], chunks = [];
    let was = null, big = null;
    mine.forEach(([x, y, z, s, , r], n) => {
      const a = r * 6.283, o = Math.cos(a) * s, q = Math.sin(a) * s, shade = 0.75 + r * 0.45, key = order([x, 0, z]), chunk = Math.floor(key / 2 ** 26);
      rows.set([o, 0, q, x, 0, s, 0, y, -q, 0, o, z, shade, shade, shade, s], n * 16);
      if (key !== was) { cells.push([part(x, CELL) * 4096 + part(z, CELL), n, 0]); was = key; } cells.at(-1)[2]++;
      if (chunk !== big) { chunks.push([n, 0]); big = chunk; } chunks.at(-1)[1]++;
    });
    return { leaf: P.piece(k.leaf), trunk: P.piece(k.trunk), w: k.width, h: k.height, card: P.buf(img), cap: k.cap, n: mine.length, data: P.buf(snap(rows, 1024)), cells: P.buf(Int32Array.from(cells.flat())), chunks };
  });
  H.grass = P.piece(game.grass.mesh);

  // ---- Collision ----
  const solids = [...new Set([...phys.solids.values()].flat())].filter((s) => s.ax < 1e8), ps = [], pi = [];
  for (const s of solids) { pi.push(ps.length / 2, s.poly.length / 2, 0, 0); ps.push(...s.poly); }
  const heights = Float32Array.from(solids.flatMap((s) => [s.y0, s.y1]));
  H.solids = { n: solids.length, poly: P.buf(Float32Array.from(ps)), at: P.buf(Int32Array.from(pi.filter((_, i) => i % 4 < 2))), y: P.buf(heights) };
  const ramps = [...new Set([...phys.ramps.values()].flat())];
  H.ramps = P.buf(Float32Array.from(ramps.flatMap((r) => [r.x, r.z, r.dx, r.dz, r.len, r.width, r.y0, r.y1])));

  // ---- Roads ----
  const pts = [], ids = new Map(), node = (k) => ids.get(k) ?? ids.set(k, ids.size).get(k), row = (r, ys) => { const at = pts.length / 3; r.pts.forEach(([x, z], i) => pts.push(x, z, ys ? ys[i] : -1e6)); return [at, r.pts.length]; };
  H.roads = roads.list.map((r) => { r.id = undefined; return [r.k, r.n || '', Math.round(r.w * 100) / 100, r.o ? 1 : 0, r.drive ? 1 : 0, ...row(r, r.ys)]; });
  const rid = new Map(roads.list.map((r, i) => [r, i]));
  H.edges = P.buf(Int32Array.from(roads.edges.flatMap((e) => [rid.get(e.road), ...row(e, e.ys), node(e.from), node(e.to), e.road.h ? 1 : 0])));
  H.points = P.buf(Float32Array.from(pts));
  H.bare = map.areas.filter((a) => /water|parking/.test(a.k)).map((a) => a.p);

  // ---- Names, map picture and parked vehicles ----
  H.places = map.pois.filter((p) => p[0] === 'place' && /suburb|village/.test(p[4])).map((p) => [p[1], p[2], p[3], p[4]]);
  H.outline = city.outline;
  H.minimap = { map: P.tex({ source: { uuid: 'mini' }, image: game.minimap.img }), k: game.minimap.k, ox: game.minimap.ox, oz: game.minimap.oz };
  H.parked = game.cars.filter((q) => q.mode === 'parked').map((q) => [q.type === 'cd70' || q.type === 'cg125' ? q.type : q.type, q.x, q.z, q.heading]);
  // The painted number plates differ between the cities.
  game.cars.find((q) => q.T.name === 'Toyota Corolla').group.traverse((o) => { if (o.material?.isMeshLambertMaterial && o.material.map) H.plates = P.tex(o.material.map); });
  return P.send(name).then(() => console.log(`export ${name}: ${H.meshes.length} meshes, ${H.materials.length} materials, ${H.textures.length} textures, ${H.statics.length} pieces, ${solids.length} solids`));
}

// ---- Vehicles and people, the same in both cities ----
function shared() {
  const P = new Pack(), H = P.head, { game } = window;
  // People: bones with everything above them, dressed meshes, clips.
  const person = (model) => {
    model.updateMatrixWorld(true);
    const skins = []; model.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); });
    const list = [], id = new Map(), add = (o) => { if (id.has(o) || o === model) return; add(o.parent); id.set(o, list.push(o) - 1); };
    for (const s of skins) for (const b of s.skeleton.bones) add(b);
    const top = model.matrixWorld.clone().invert(), sk = skins[0].skeleton;
    return {
      bones: list.map((o) => [o.name, id.get(o.parent) ?? -1, round(o.position.toArray(), 1e6), round(o.quaternion.toArray(), 1e6), round(o.scale.toArray(), 1e6)]),
      binds: sk.bones.map((b, i) => [id.get(b), matrix(sk.boneInverses[i])]), up: matrix(top),
      skins: skins.map((s) => { const back = s.skeleton.bones.map((_, i) => i); return [P.mesh(s.geometry, !!s.material.map?.flipY, back), P.mat(s.material), s.name || s.material.name]; }),
    };
  };
  const { people } = game.crowd, pick = [0, 1, 2, 7, 8, 9, 10, 11, 12, 13, 14].map((i) => people[i]);
  H.people = pick.map((p) => ({ ...person(p.group.children[0]), mosque: p.mosque, clip: p.actions.walk.getClip().name }));
  H.look = person(game.look);
  H.riders = game.riders.map(person);
  const clips = new Map(); for (const p of people) for (const a of Object.values(p.actions)) clips.set(a.getClip().name, a.getClip());
  H.clips = [...clips.values()].map((c) => ({ name: c.name, len: c.duration, tracks: c.tracks.map((t) => [t.name, P.buf(Float32Array.from(t.times)), P.buf(Float32Array.from(t.values))]) }));

  H.vehicles = {}; H.poses = {}; H.helmets = {};
  const types = [...Object.keys(FLEET), 'cd70', 'cd70black', 'cg125', 'cg125black', 'green', 'blue', 'red'];
  const tree = (car, type) => {
    const nodes = [], id = new Map(), lod = [];
    const add = (o, up) => {
      const n = { up, at: round(o.position.toArray(), 1e5), q: round(o.quaternion.toArray(), 1e6), s: round(o.scale.toArray(), 1e5) };
      if (o.isMesh) { n.p = P.piece(o); if (o.material.isMeshLambertMaterial && o.material.map && o.geometry.attributes.position.count <= 8) n.plate = 1; }
      const me = nodes.push(n) - 1; id.set(o, me);
      if (o.isLOD) o.levels.forEach((l, i) => { if (i) lod.push(l.object); });
      for (const k of o.children) add(k, me);
    };
    car.group.position.set(0, 0, 0); car.group.rotation.set(0, 0, 0); add(car.group, -1);
    const W = (w) => { const disc = w.mesh.children.find((o) => o.isMesh && o.material.transparent && o.material.map); return { pivot: id.get(w.pivot), mesh: id.get(w.mesh), front: w.front, side: w.side, disc: disc ? id.get(disc) : -1 }; };
    return { nodes, far: lod.map((o) => id.get(o)), near: car.near ? id.get(car.near) : -1, body: id.get(car.body), wheels: car.wheels.map(W), tail: car.tail ? [id.get(car.tail.group), car.tail.len] : null, bike: !!car.bike, pose: !!car.pose, type: car.type, feel: [car.top, car.accel, car.grip], T: car.T, paint: (FLEET[type]?.paint || []).map((h) => round(new THREE.Color(h).toArray())) };
  };
  for (const type of types) {
    const car = makeVehicle(type, 0);
    if (car.pose) {
      H.poses[type] = [game.look, ...game.riders].map((m, i) => {
        car.mount(m);
        const r = car.rider.children[0], { at, bones, head } = r.userData.pose, hat = r.children.find((o) => o.material.vertexColors);
        if (hat && !(i in H.helmets)) { const g = hat.geometry.clone().translate(-head[0], -head[1], -head[2]); H.helmets[i] = [P.mesh(g), P.mat(hat.material)]; }
        return { at: round([at[0] + r.position.x, at[1], at[2]], 1e5), head: hat ? round(head, 1e5) : null, bones: Object.fromEntries(Object.entries(bones).map(([k, q]) => [k, round(q, 1e5)])) };
      });
      for (const r of car.seats.values()) r.removeFromParent();
    }
    H.vehicles[type] = tree(car, type);
  }
  const sport = game.cars.find((c) => c.type === 'sports');
  H.vehicles.sports = tree(sport, 'sports');
  return P.send('shared').then(() => console.log(`export shared: ${H.meshes.length} meshes, ${H.materials.length} materials, ${H.textures.length} textures, ${Object.keys(H.vehicles).length} vehicles, ${H.people.length} people, clips ${H.clips.map((c) => c.name)}`));
}

window.exportPack = async (city, both) => { await world(city); if (both) await shared(); };
