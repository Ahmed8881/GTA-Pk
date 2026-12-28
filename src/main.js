import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { Physics } from './physics.js';
import { Roads } from './roads.js';
import { buildWorld } from './world.js';
import { buildMosque, toWorld, toLocal, APEX } from './mosque.js';
import { dress } from './dress.js';
import { makeVehicle, Traffic, sportsCar } from './cars.js';
import { Player, Crowd } from './people.js';
import { Audio } from './audio.js';
import { loadPhotos, Grass } from './ground.js';
import { Effects } from './effects.js';
import { check } from './login.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#view'), button = $('#login button'), hint = $('#hint');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.5;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.25, 7500);
const game = { scene, camera, renderer, cars: [], bodies: [], audio: new Audio(), frustum: new THREE.Frustum(), playing: false, paused: false, view: { yaw: 0, pitch: 0.12, dist: 4, idle: 9 } };
if (import.meta.env.DEV) window.game = game;

let ratio = Math.min(devicePixelRatio, 1.5);
function resize() {
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---- Light and sky: a clear late-afternoon in Islamabad ----
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(52), THREE.MathUtils.degToRad(-38));
const sun = new THREE.DirectionalLight(0xffe2b8, 5.2), ambient = new THREE.HemisphereLight(0xc4d8ee, 0x7d725a, 1.0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 520 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target, ambient);
scene.fog = new THREE.FogExp2(0xb4c6d2, 0.00025);

function makeSky() {
  const sky = new Sky();
  sky.scale.setScalar(7000);
  const u = sky.material.uniforms;
  u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; if (u.cloudCoverage) u.cloudCoverage.value = 0.3; u.mieDirectionalG.value = 0.8;
  u.sunPosition.value.copy(sunDir);
  scene.add(sky);
  const pm = new THREE.PMREMGenerator(renderer), only = new THREE.Scene();
  only.add(sky);
  scene.environment = pm.fromScene(only, 0, 1, 8000).texture;
  scene.environmentIntensity = 0.12;
  scene.add(sky);
  game.sky = sky;
}

game.sun = moveSun;
function moveSun(p) {
  // Snap to shadow texels, or shadow edges crawl as the player moves.
  const step = 150 / 2048 * 4, x = Math.round(p.x / step) * step, z = Math.round(p.z / step) * step;
  sun.target.position.set(x, p.y, z);
  sun.position.copy(sunDir).multiplyScalar(260).add(sun.target.position);
}

// ---- Loading ----
async function get(url, kind) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r[kind]();
}

async function load() {
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), model = (n) => gl.loadAsync(`models/${n}.glb`);
  const [map, raw, sports, ...rest] = await Promise.all([get('data/map.json', 'json'), get('data/height.bin', 'arrayBuffer'), model('sports'), model('player'), model('ped1'), model('ped2'), model('ped3'), model('ped4'), loadPhotos()]);
  const phys = new Physics(map, Float32Array.from(new Uint16Array(raw), (v) => v / 50)), roads = new Roads(map.roads);
  Object.assign(game, { map, phys, roads });
  makeSky();
  // The mosque comes first: trees and houses check against its solids.
  game.mosque = buildMosque(scene, phys, map.base);
  const { trees, splat, props } = buildWorld(scene, map, phys, roads);
  trees.finish(renderer, sun, ambient, scene);
  Object.assign(game, { trees, props });
  game.grass = new Grass(scene, map, phys, roads);
  // The sky barely lights the world, or shadows wash out, but shiny things still need a bright reflection of it.
  const shiny = (root, k) => root.traverse((o) => { if (o.material?.isMeshStandardMaterial) { o.material.envMap = scene.environment; o.material.envMapIntensity = k; } });
  shiny(game.mosque.root, 0.3);
  game.addCar = (car) => { game.cars.push(car); game.bodies.push(car); if (car.rear) game.bodies.push(car.rear); scene.add(car.group); shiny(car.group, 0.55); return car; };

  const park = (car, x, z, heading) => game.addCar(car).place(x, z, heading, phys);
  park(sportsCar(sports), 178, 106, 0.25);
  const bay = (type, n, x, z, heading) => park(makeVehicle(type, n), x, z, heading);
  bay('mehran', 0, 184, 104, 0.25); bay('sedan', 0, 172, 108, 0.25); bay('suv', 4, 190, 102, 0.25);
  bay('cd70', 0, 167.5, 109, 0.25); bay('cg125black', 0, 165.8, 109.5, 0.25); bay('cg125', 0, 164.1, 110, 0.25); bay('cd70black', 0, 162.4, 110.5, 0.25);
  const lot = (n, x, z, dx, dz, heading) => { for (let i = 0; i < n; i++) { if (i % 4 !== 3) bay(['mehran', 'sedan', 'hatch', 'mehran', 'van', 'cd70'][i % 6], i * 4 + 1, x + dx * i, z + dz * i, heading); } };
  lot(9, -88, 188, 1.0, 5.4, 1.35);
  lot(9, 90, -168, 10, -2.6, 0.25);

  // Everyone in Pakistani clothes; the same few bodies in different colours read as many people.
  const clips = rest[0].animations, [own, a, b, lady, d] = rest.slice(0, 5).map((p) => p.scene), wear = (m, o, data) => Object.assign(dress(m, o), { userData: data || {} });
  const F = { female: true };
  game.look = dress(own, { kameez: 0xe9e6dc, vest: 0x1d2430 });
  const models = [
    wear(a, { kameez: 0xf0eee8, cap: 0xf7f7f4 }, { mosque: true }), wear(b, { skin: 0xd9ac86, kameez: 0xb9c4cc, cap: 0xf7f7f4 }, { mosque: true }), wear(d, { kameez: 0xd9ccb2, vest: 0x3a3128, cap: 0xf7f7f4 }, { mosque: true }),
    wear(a, { kameez: 0x6f7f8c }), wear(lady, { kameez: 0xa8324a, shalwar: 0xf0e6d8, dupatta: 0xf0dcc4, female: true }, F), wear(d, { kameez: 0xece8de }), wear(b, { skin: 0xd9ac86, kameez: 0x8a7a5e, vest: 0x26221d }),
    wear(lady, { kameez: 0x1f7a6d, dupatta: 0xe7b84a, female: true }, F), wear(d, { kameez: 0x4c5a47 }), wear(b, { skin: 0xd9ac86, kameez: 0x2c3e57 }), wear(lady, { kameez: 0x3b4a86, shalwar: 0x3b4a86, dupatta: 0xd9dbe8, female: true }, F),
  ];
  // Motorcyclists: helmets on most, as the Islamabad police insist.
  game.riders = [[models[3], 0xb3161b], [models[5], 0x17181a], [models[6], 0], [models[8], 0xe8e8e8], [models[9], 0x20345c]].map(([m, helmet]) => Object.assign(clone(m), { userData: { helmet } }));
  game.player = new Player(game.look, clips);
  scene.add(game.player.group);
  game.traffic = new Traffic(game, 26);
  game.crowd = new Crowd(game, models, clips, 20);
  game.effects = new Effects(scene, phys);
  game.minimap = makeMinimap(splat, map, roads);
  respawn();
  // Shaders compile side by side in the driver; waiting for them one by one took seconds.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  game.props.update(game.player);
  await renderer.compileAsync(scene, camera);
}

function respawn() {
  const { spawn } = game.mosque;
  leaveCar(true);
  Object.assign(game.player, { x: spawn.x, y: spawn.y, z: spawn.z, heading: spawn.heading, vy: 0, v: 0, grounded: true });
  Object.assign(game.view, { yaw: spawn.heading, pitch: 0.02 });
  game.grass.update(0, game.player, true);
  game.traffic.update(0.01, game.player, true);
  game.crowd.update(0.01, game.player, true);
}

// ---- Input ----
const keys = new Set(), pressed = new Set();
addEventListener('keydown', (e) => {
  if (!game.playing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!e.repeat) pressed.add(e.code);
  keys.add(e.code);
  if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const held = (...k) => k.some((c) => keys.has(c));
function look(e) {
  if (!game.playing || game.paused || (document.pointerLockElement !== canvas && !e.buttons)) return;
  game.view.yaw -= e.movementX * 0.0024;
  game.view.pitch = THREE.MathUtils.clamp(game.view.pitch + e.movementY * 0.002, -0.55, 1.2);
  game.view.idle = 0;
}
canvas.addEventListener('mousemove', look);
canvas.addEventListener('wheel', (e) => { game.view.dist = THREE.MathUtils.clamp(game.view.dist + Math.sign(e.deltaY) * 0.5, 2.2, 9); }, { passive: true });
// Looking around by dragging still works where the browser refuses pointer lock.
const lock = () => Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
canvas.addEventListener('click', () => { if (game.playing && !document.pointerLockElement) lock(); });
document.addEventListener('pointerlockchange', () => {
  if (!game.playing) return;
  game.paused = document.pointerLockElement !== canvas;
  $('#resume').hidden = !game.paused;
  if (game.paused) { keys.clear(); game.audio.engine(false, 0, 0, 1); game.audio.horn(false); }
});
$('#resume').addEventListener('click', () => { game.paused = false; $('#resume').hidden = true; lock(); });

$('#login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  if (!(await check(f.get('user'), f.get('pass')))) { $('#error').textContent = 'Wrong username or password.'; return; }
  document.body.classList.remove('login');
  game.playing = true;
  game.audio.start();
  document.activeElement?.blur();
  lock();
});

// ---- Getting in and out ----
function nearestCar() {
  let best = null, d = 2.2;
  for (const c of game.cars) { const q = Math.hypot(c.x - game.player.x, c.z - game.player.z) - c.len / 2; if (c.group.visible && q < d && Math.abs(c.y - game.player.y) < 2) { d = q; best = c; } }
  return best;
}
function enterCar(car) {
  Object.assign(car, { mode: 'player', nudge: null });
  if (car.bike) car.mount(game.look);
  game.car = car;
  game.player.group.visible = false;
  Object.assign(game.view, { yaw: car.heading, idle: 9, pitch: 0.16 });
  game.audio.door();
}
function leaveCar(force) {
  const car = game.car;
  if (car) car.body.visible = true;
  if (!car || (!force && Math.abs(car.speed) > 7)) return;
  const p = game.player, s = Math.sin(car.heading), c = Math.cos(car.heading);
  // Right-hand drive: step out on the right unless something is in the way.
  for (const side of car.bike || car.type === 'bus' ? [1, -1] : [-1, 1]) {
    p.x = car.x + c * side * (car.half + 0.6); p.z = car.z - s * side * (car.half + 0.6); p.y = game.phys.floor(p.x, p.z, car.y + 0.3);
    if (!game.phys.blocked(p.x, p.z, p.y + 1)) break;
  }
  Object.assign(p, { heading: car.heading, v: 0, vy: 0, grounded: true });
  Object.assign(car, { mode: 'parked', vx: 0, vz: 0 });
  if (car.bike) { car.mount(null); car.stand(); }
  p.group.visible = true;
  game.car = null;
  game.audio.engine(false, 0, 0, 1); game.audio.horn(false); game.audio.door();
}
game.obstacles = () => game.blocking;

// ---- Camera ----
const eye = new THREE.Vector3(), aim = new THREE.Vector3();
function follow(dt) {
  const v = game.view, car = game.car, t = car || game.player;
  v.idle += dt;
  // First person: eyes at head height with a gentle step bob, or in the driver's seat (on the right in Pakistan).
  const first = v.first;
  if (!car) t.group.visible = !first;
  camera.near = first ? 0.08 : 0.25;
  if (car) car.body.visible = !(first && car.type !== 'sports' && !car.bike);
  if (car?.rider) for (const m of car.rider.children) if (/head|opacity/.test(m.material.name)) m.visible = !first;
  if (first) {
    if (car && v.idle > 1.2) { const d = Math.atan2(Math.sin(car.heading - v.yaw), Math.cos(car.heading - v.yaw)); v.yaw += d * (1 - Math.exp(-7 * dt)); v.pitch += ((car.bike ? 0.3 : 0.04) - v.pitch) * (1 - Math.exp(-3 * dt)); }
    const s = Math.sin(t.heading), c = Math.cos(t.heading);
    v.bob = (v.bob || 0) + (car ? 0 : t.v * dt * (t.v > 3 ? 2.5 : 4.25));
    const k = car ? 0 : Math.min(t.v / 2, 1), up = Math.sin(v.bob * 2) * 0.022 * k, sway = Math.sin(v.bob) * 0.014 * k;
    const seat = car?.bike ? [0, car.T.seat + 0.8, 0.1] : car?.type === 'bus' ? [0.7, 2.1, car.T.seatZ] : car ? [car.T.half * 0.42, car.type === 'sports' ? 0.98 : car.T.cab[5] * 0.8, car.type === 'sports' ? 0.1 : 0.12] : [0, 1.66 + up, 0.12];
    camera.position.set(t.x - c * seat[0] + s * seat[2] - Math.cos(v.yaw) * sway, t.y + seat[1], t.z + s * seat[0] + c * seat[2] + Math.sin(v.yaw) * sway);
    aim.set(camera.position.x + Math.sin(v.yaw) * Math.cos(v.pitch), camera.position.y - Math.sin(v.pitch), camera.position.z + Math.cos(v.yaw) * Math.cos(v.pitch));
    camera.up.set(0, 1, 0);
    camera.lookAt(aim);
    if (car) camera.rotateZ(car.roll + car.lean);
    camera.fov = 70 + (car ? Math.min(Math.abs(car.speed) * 0.2, 10) : 0);
    camera.updateProjectionMatrix();
    aim.set(t.x, t.y, t.z);
    return;
  }
  if (car && v.idle > 1.2 && Math.abs(car.speed) > 2) {
    // Drift the camera back behind the car once the mouse has been still for a moment.
    const back = car.heading + (car.speed < -2 ? Math.PI : 0), d = Math.atan2(Math.sin(back - v.yaw), Math.cos(back - v.yaw));
    v.yaw += d * Math.min(dt * 3, 1); v.pitch += (0.16 - v.pitch) * Math.min(dt * 2, 1);
  }
  const high = car ? (car.type === 'bus' ? 2.6 : 1.25) : 1.55, far = car ? v.dist + (car.bike ? 0.4 : 2.6) + Math.max(car.len - 5, 0) * 0.9 + Math.abs(car.speed) * 0.035 : v.dist, cp = Math.cos(v.pitch);
  const dx = -Math.sin(v.yaw) * cp, dy = Math.sin(v.pitch), dz = -Math.cos(v.yaw) * cp;
  aim.set(t.x, t.y + high, t.z);
  let d = 0.4;
  for (; d < far; d += 0.25) { const x = aim.x + dx * d, y = aim.y + dy * d, z = aim.z + dz * d; if (y < game.phys.terrain(x, z) + 0.3 || game.phys.blocked(x, z, y)) break; }
  v.now = Math.min((v.now ?? far) + dt * 8, Math.max(d - 0.3, 0.5), far);
  eye.set(aim.x + dx * v.now, Math.max(aim.y + dy * v.now, t.y + 0.25), aim.z + dz * v.now);
  camera.position.copy(eye);
  // Look slightly over the shoulder on foot so the player does not block the view.
  if (!car) { aim.x -= Math.cos(v.yaw) * 0.35; aim.z += Math.sin(v.yaw) * 0.35; camera.position.x -= Math.cos(v.yaw) * 0.35; camera.position.z += Math.sin(v.yaw) * 0.35; }
  camera.lookAt(aim);
  const fov = 62 + (car ? Math.min(Math.abs(car.speed) * 0.35, 16) : 0);
  if (Math.abs(fov - camera.fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(dt * 4, 1); camera.updateProjectionMatrix(); }
}

// ---- HUD ----
function makeMinimap(splat, map, roads) {
  const c = document.createElement('canvas'), k = 2400 / (map.half * 2), ox = -game.phys.x0 * k, oz = -game.phys.z0 * k;
  c.width = c.height = 2400;
  const g = c.getContext('2d');
  g.drawImage(splat, 0, 0, 2400, 2400);
  g.translate(ox, oz); g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#8d8271';
  for (const b of map.buildings) { g.beginPath(); for (let i = 1; i < b.length; i += 2) g.lineTo((b[i] / 10) * k, (b[i + 1] / 10) * k); g.fill(); }
  for (const r of roads.list) { g.beginPath(); for (const [x, z] of r.pts) g.lineTo(x * k, z * k); g.strokeStyle = r.drive ? (/primary|secondary/.test(r.k) ? '#ffe2a0' : '#f3f1ea') : 'rgba(220,205,170,.5)'; g.lineWidth = r.drive ? Math.max(r.w * k, 1.6) : 0.7; g.stroke(); }
  g.fillStyle = '#fff'; g.strokeStyle = '#2f8f5b'; g.lineWidth = 2.5;
  g.beginPath(); for (const [x, z] of [[-40, -37], [40, -37], [40, 37], [-40, 37]].map((p) => toWorld(...p))) g.lineTo(x * k, z * k); g.closePath(); g.fill(); g.stroke();
  return { img: c, k, ox, oz };
}
const mapCtx = $('#map').getContext('2d'), speedEl = $('#speed'), speedNum = $('#speed b'), placeEl = $('#place');
let hudClock = 0;
const SIGHTS = [['Faisal Mosque', 70, -25, 170], ['The Centaurus, F-8', 1172, 2419, 110], ['Pakistan Monument', 2890, 4030, 110], ['Saudi Pak Tower, Blue Area', 2431, 1647, 60], ['Parliament House', 5534, -50, 95], ['D-Chowk', 5190, 30, 60]];
function sectorAt(x, z) {
  let name = '', d = 1250;
  for (const p of game.map.pois) if (p[0] === 'place' && /suburb|village/.test(p[4])) { const q = Math.hypot(p[2] - x, p[3] - z) * (p[4] === 'village' ? 3 : 1); if (q < d) { d = q; name = p[1]; } }
  return name;
}
function hud(dt) {
  const t = game.car || game.player, { img, k, ox, oz } = game.minimap, g = mapCtx, zoom = game.car ? 1.5 : 2.4;
  g.save(); g.fillStyle = '#6d7048'; g.fillRect(0, 0, 220, 220);
  g.translate(110, 130); g.rotate(game.view.yaw + Math.PI); g.scale(zoom, zoom);
  g.drawImage(img, -(t.x * k + ox), -(t.z * k + oz));
  g.restore();
  g.save(); g.translate(110, 130); g.rotate(game.view.yaw - t.heading); g.fillStyle = '#e23d2e'; g.strokeStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
  if ((hudClock -= dt) > 0) return;
  hudClock = 0.15;
  speedEl.hidden = !game.car;
  if (game.car) speedNum.textContent = Math.round(Math.hypot(game.car.vx, game.car.vz) * 3.6);
  const near = game.roads.nearest(t.x, t.z, (r) => r.n);
  const sight = SIGHTS.find(([, x, z, r]) => Math.hypot(t.x - x, t.z - z) < r), sector = sectorAt(t.x, t.z);
  placeEl.textContent = sight ? sight[0] : near.gap < 6 ? near.road.n + (sector ? `, ${sector}` : '') : sector || (t.z < -350 ? 'Margalla Hills' : 'Islamabad');
  const by = !game.car && nearestCar();
  hint.textContent = by ? `Press E to ${by.bike ? 'ride' : 'drive'} the ${by.T.name}` : '';
}

// ---- Main loop ----
const viewProj = new THREE.Matrix4();
let last = performance.now(), slow = 0, frames = 0, orbit = 0.9, tick = 0, before = 0;
game.step = (dt) => {
  const input = {
    throttle: (held('KeyW', 'ArrowUp') ? 1 : 0) - (held('KeyS', 'ArrowDown') ? 1 : 0),
    steer: (held('KeyA', 'ArrowLeft') ? 1 : 0) - (held('KeyD', 'ArrowRight') ? 1 : 0),
    run: held('ShiftLeft', 'ShiftRight'), jump: pressed.has('Space'), brake: held('Space'),
  };
  if (pressed.has('KeyE') || pressed.has('KeyF')) { const c = game.car ? null : nearestCar(); if (c) enterCar(c); else leaveCar(); }
  if (pressed.has('KeyR')) respawn();
  if (pressed.has('KeyV')) game.view.first = !game.view.first;
  if (pressed.has('KeyK')) $('#keys').hidden = !$('#keys').hidden;
  pressed.clear();
  const { car, player } = game;
  if (car) {
    car.drive(dt, input, game);
    player.x = car.x; player.z = car.z; player.y = car.y;
    game.audio.engine(true, car.speed, input.throttle, car.top);
    game.audio.horn(held('KeyH'));
  } else player.update(dt, input, game.view.yaw, game);
  const f = car || player;
  game.frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  game.blocking = game.cars.filter((c) => c.group.visible && Math.hypot(c.x - f.x, c.z - f.z) < 460);
  if (!car) game.blocking.push(player);
  for (const p of game.crowd.people) if (p.group.visible && !p.mosque) game.blocking.push(p);
  game.traffic.update(dt, f);
  game.crowd.update(dt, f);
  for (const c of game.cars) if (c.mode === 'parked') c.group.visible = Math.hypot(c.x - f.x, c.z - f.z) < 500;
  const [lx, lz] = toLocal(f.x, f.z);
  game.indoors = Math.abs(lx) < 37 && Math.abs(lz) < 34;
  game.effects.update(dt, car, !!car && game.roads.nearest(car.x, car.z, (r) => r.drive).gap < 0.5);
  game.audio.ambience(dt, { speed: car ? car.speed : 0, slip: car ? car.slip : 0, indoors: game.indoors, inCar: !!car });
  follow(dt);
  hud(dt);
  moveSun(f);
  game.trees.update(aim);
  game.props.update(aim);
  game.grass.update(dt, aim);
};

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05), real = now - last;
  last = now;
  if (game.manual) return;
  if (game.playing) { if (!game.paused) game.step(dt); }
  else {
    // Behind the login form, circle the mosque.
    orbit += dt * 0.03;
    const x = APEX.x + 40, z = APEX.z - 5, y = game.map.base;
    camera.position.set(x + Math.sin(orbit) * 235, y + 62, z + Math.cos(orbit) * 235);
    aim.set(x, y + 28, z);
    camera.lookAt(aim);
    camera.setViewOffset(innerWidth, innerHeight, innerWidth > 900 ? -innerWidth * 0.14 : 0, 0, innerWidth, innerHeight);
    moveSun({ x: 40, y, z: 0 });
    game.trees.update(camera.position); game.props.update(camera.position);
    if (sun.shadow.camera.right < 100) setShadow(150);
  }
  if (game.playing && camera.view?.enabled) { camera.clearViewOffset(); setShadow(75); }
  game.sky.position.copy(camera.position);
  if (game.sky.material.uniforms.time) game.sky.material.uniforms.time.value = now / 1000;
  // At walking pace the shadows only need redrawing every other frame; at speed that would visibly judder.
  renderer.shadowMap.autoUpdate = !game.playing || Math.abs(game.car?.speed || 0) > 6 || tick++ % 2 === 0;
  renderer.render(scene, camera);
  // Trade resolution for smoothness on slower machines, but only while it actually helps.
  if (real < 200) { slow += real; frames++; }
  if (frames === 90) {
    const avg = slow / frames; slow = frames = 0;
    if (before && avg > before * 0.93) { ratio /= 0.85; before = Infinity; resize(); }
    else if (avg > 21 && ratio > 0.65 && before !== Infinity) { before = avg; ratio *= 0.85; resize(); }
    else if (before !== Infinity) before = 0;
  }
}
function setShadow(r) { Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r }); sun.shadow.camera.updateProjectionMatrix(); }

load().then(() => {
  button.disabled = false; button.textContent = 'Enter the city';
  last = performance.now();
  requestAnimationFrame(frame);
}).catch((err) => {
  console.error(err);
  button.textContent = 'Could not load';
  $('#error').textContent = `The city failed to load (${err.message}). Reload to try again.`;
});
