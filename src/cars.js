// Player driving, ambient traffic and parked cars.
import * as THREE from 'three';
import { makeCar, PAINTS, TYPES } from './carmodel.js';

const GRAVITY = 9.8, WHEELBASE = 2.7;
// top speed (m/s), acceleration, grip
const FEEL = { sports: [68, 11, 9], sedan: [48, 5.2, 7], hatch: [38, 4.4, 7], suv: [47, 5.4, 6], van: [31, 3.8, 6] };

export class Car {
  constructor(model, type) {
    Object.assign(this, model, { type, x: 0, y: 0, z: 0, heading: 0, vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, pitch: 0, roll: 0, lean: 0, dive: 0, mode: 'parked', wait: 0 });
    [this.top, this.accel, this.grip] = FEEL[type];
    this.len = model.T.len; this.half = model.T.half;
    this.group.rotation.order = 'YXZ';
  }

  place(x, z, heading, phys) {
    Object.assign(this, { x, z, heading, vx: 0, vz: 0, vy: 0 });
    this.y = phys.floor(x, z, 1e4 > this.y ? phys.terrain(x, z) : this.y);
    this.settle(phys, 1);
    this.sync(0);
  }

  get speed() { return this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading); }

  // Follow the ground under the four corners.
  settle(phys, dt) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading), a = this.len * 0.3, w = this.half * 0.8, y = this.y + 0.3;
    const f = phys.floor(this.x + s * a, this.z + c * a, y), b = phys.floor(this.x - s * a, this.z - c * a, y), l = phys.floor(this.x + c * w, this.z - s * w, y), r = phys.floor(this.x - c * w, this.z + s * w, y);
    const ground = (f + b + l + r) / 4 + 0.04, k = Math.min(dt * 14, 1);
    if (this.y > ground + 0.12 && dt < 1) { this.vy -= GRAVITY * dt; this.y = Math.max(this.y + this.vy * dt, ground); } else { this.y += (ground - this.y) * Math.min(dt * 22, 1); this.vy = 0; }
    this.pitch += (-Math.atan2(f - b, a * 2) - this.pitch) * k;
    this.roll += (Math.atan2(l - r, w * 2) - this.roll) * k;
  }

  sync(dt) {
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.set(this.pitch, this.heading, this.roll);
    this.body.rotation.set(this.dive, 0, this.lean);
    this.spin += (this.speed * dt) / this.T.r;
    for (const w of this.wheels) { w.pivot.rotation.y = w.front ? this.steer : 0; w.mesh.rotation.x = this.spin * w.side; }
  }

  drive(dt, input, game) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    let f = this.vx * s + this.vz * c, side = this.vx * c - this.vz * s;
    const v = Math.abs(f), before = f;
    if (input.throttle > 0) f += (f < -0.5 ? 14 : this.accel * Math.max(1 - (v / this.top) ** 2, 0)) * dt;
    if (input.throttle < 0) f -= (f > 0.5 ? 15 : f > -11 ? this.accel * 0.7 : 0) * dt;
    if (input.brake) f -= Math.sign(f) * Math.min(7 * dt, v);
    if (!input.throttle) f -= Math.sign(f) * Math.min((1.4 + v * 0.07) * dt, v);
    f += Math.sin(this.pitch) * GRAVITY * 0.7 * dt * (v > 0.4 || input.throttle ? 1 : 0);
    const max = 0.62 / (1 + v * 0.075);
    this.steer += (input.steer * max - this.steer) * Math.min(dt * 7, 1);
    side *= Math.exp(-(input.brake && v > 6 ? 1.3 : this.grip) * dt);
    const yaw = (f / WHEELBASE) * Math.tan(this.steer) * (input.brake && v > 6 ? 1.7 : 1);
    // Momentum keeps pointing the old way while the nose turns, which is what makes it slide.
    this.vx = s * f + c * side; this.vz = c * f - s * side;
    this.heading += yaw * dt;
    this.lean += (THREE.MathUtils.clamp(yaw * f * 0.006, -0.06, 0.06) - this.lean) * Math.min(dt * 6, 1);
    this.dive += (THREE.MathUtils.clamp(-((f - before) / Math.max(dt, 1e-3)) * 0.0035, -0.03, 0.045) - this.dive) * Math.min(dt * 6, 1);
    const steps = Math.ceil((Math.hypot(this.vx, this.vz) * dt) / 0.5) || 1;
    for (let i = 0; i < steps; i++) { this.x += (this.vx * dt) / steps; this.z += (this.vz * dt) / steps; this.crash(game); }
    this.settle(game.phys, dt);
    this.sync(dt);
  }

  // Three circles along the body against walls, trees and other cars.
  crash(game) {
    const lim = game.map.half - 40;
    this.x = THREE.MathUtils.clamp(this.x, -lim, lim); this.z = THREE.MathUtils.clamp(this.z, -lim, lim);
    for (const o of [this.len / 2 - this.half, 0, -(this.len / 2 - this.half)]) {
      const s = Math.sin(this.heading), c = Math.cos(this.heading), p = { x: this.x + s * o, z: this.z + c * o };
      for (const push of [game.phys.collide(p, this.half, this.y, 1.5), game.trees.collide(p, this.half)]) if (push) this.bounce(push, o, game);
      for (const other of game.cars) {
        if (other === this || Math.hypot(other.x - this.x, other.z - this.z) > 7) continue;
        for (const q of [other.len / 2 - other.half, 0, -(other.len / 2 - other.half)]) {
          const dx = p.x - other.x - Math.sin(other.heading) * q, dz = p.z - other.z - Math.cos(other.heading) * q, d = Math.hypot(dx, dz), min = this.half + other.half;
          if (d >= min || d < 1e-4) continue;
          const k = (min - d) / d, hit = Math.hypot(this.vx, this.vz);
          other.x -= dx * k * 0.5; other.z -= dz * k * 0.5; other.wait = 3; other.nudge = [this.vx * 0.35, this.vz * 0.35];
          this.bounce({ x: dx * k * 0.5, z: dz * k * 0.5 }, o, game, hit);
        }
      }
    }
  }

  bounce(push, offset, game) {
    const len = Math.hypot(push.x, push.z) || 1, nx = push.x / len, nz = push.z / len, into = this.vx * nx + this.vz * nz;
    this.x += push.x; this.z += push.z;
    if (into < 0) {
      this.vx -= nx * into * 1.25; this.vz -= nz * into * 1.25;
      this.heading += THREE.MathUtils.clamp((nx * Math.cos(this.heading) - nz * Math.sin(this.heading)) * offset * -into * 0.004, -0.05, 0.05);
      if (into < -3) game.audio?.thud(Math.min(-into / 20, 1));
    }
  }
}

export class Traffic {
  constructor(game, count) {
    Object.assign(this, { game, count, clock: 0 });
    this.edges = game.roads.edges.filter((e) => e.len > 25 && !/service|_link/.test(e.road.k));
    const mix = ['sedan', 'sedan', 'hatch', 'hatch', 'hatch', 'suv', 'van'];
    for (let i = 0; i < count; i++) {
      const type = mix[i % mix.length], car = new Car(makeCar(type, type === 'van' ? 0xf2f2ef : PAINTS[(i * 5) % PAINTS.length]), type);
      car.mode = 'traffic'; car.group.visible = false;
      game.addCar(car);
    }
  }

  lane(car) {
    const { road } = car.edge;
    if (!road.o) return Math.min(road.w * 0.24, 1.9);
    const n = Math.max(1, Math.round(road.w / 3.5));
    return ((n - 1) / 2 - (car.laneNo % n)) * (road.w / n);
  }

  spawn(car, focus, near) {
    const p = {};
    for (let i = 0; i < 60; i++) {
      const e = this.edges[(Math.random() * this.edges.length) | 0], s = Math.random() * e.len;
      this.game.roads.at(e, s, 0, p);
      const d = Math.hypot(p.x - focus.x, p.z - focus.z);
      if (d < near || d > 380 || this.game.cars.some((c) => c !== car && c.group.visible && Math.hypot(c.x - p.x, c.z - p.z) < 14)) continue;
      car.edge = e; car.s = s; car.laneNo = (Math.random() * 3) | 0; car.v = e.speed * 0.6; car.wait = 0; car.nudge = null; car.off = this.lane(car);
      this.game.roads.at(e, s, car.off, p);
      car.place(p.x, p.z, p.heading, this.game.phys);
      car.group.visible = true;
      return;
    }
    car.group.visible = false; car.x = 1e6;
  }

  update(dt, focus, first) {
    const { roads, phys, cars } = this.game, p = {};
    this.clock -= dt;
    const respawn = this.clock <= 0;
    if (respawn) this.clock = 0.4;
    for (const car of cars) {
      if (car.mode !== 'traffic') { if (car.nudge) this.slide(car, dt); continue; }
      const dist = Math.hypot(car.x - focus.x, car.z - focus.z);
      if (first || (respawn && (dist > 460 || !car.group.visible))) { this.spawn(car, focus, first ? 30 : 170); continue; }
      if (!car.group.visible) continue;
      if (car.nudge) { this.slide(car, dt); continue; }
      if ((car.wait -= dt) > 0) { car.v = 0; continue; }
      // Keep a safe gap to whatever is ahead: cars, the player, pedestrians.
      let target = car.edge.speed;
      const s = Math.sin(car.heading), c = Math.cos(car.heading), look = 7 + car.v * 1.1;
      for (const o of this.game.obstacles()) {
        if (o === car) continue;
        const dx = o.x - car.x, dz = o.z - car.z, ahead = dx * s + dz * c;
        if (ahead < 0 || ahead > look + 4 || Math.abs(dx * c - dz * s) > (o.half || 0.4) + car.half + 0.25) continue;
        // Two cars facing off at a junction would both wait for ever; the longer-stuck one goes.
        if (car.stuck > 6 && o.mode === 'traffic') continue;
        target = Math.min(target, Math.max(0, (ahead - (o.len || 1) / 2 - car.len / 2 - 1.8) * 0.9));
      }
      if (car.edge.len - car.s < 14) target = Math.min(target, 6.5);
      car.stuck = car.v < 0.3 ? (car.stuck || 0) + dt : car.stuck > 6 && car.stuck < 9 ? car.stuck + dt : 0;
      car.v += THREE.MathUtils.clamp(target - car.v, -9 * dt, 2.6 * dt);
      car.s += car.v * dt;
      while (car.s > car.edge.len) {
        car.s -= car.edge.len;
        const next = roads.next(car.edge);
        if (!next) { this.spawn(car, focus, 170); break; }
        car.edge = next;
      }
      if (!car.group.visible) continue;
      car.off += (this.lane(car) - car.off) * Math.min(dt * 1.2, 1);
      // Steer towards a point ahead, so corners come out round.
      const ahead = Math.min(4 + car.v * 0.35, 9), over = car.s + ahead - car.edge.len;
      if (over > 0) { roads.at(car.edge, car.edge.len, car.off, p); p.x += Math.sin(p.heading) * over; p.z += Math.cos(p.heading) * over; } else roads.at(car.edge, car.s + ahead, car.off, p);
      let turn = Math.atan2(p.x - car.x, p.z - car.z) - car.heading;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      car.steer += (THREE.MathUtils.clamp(turn * 1.3, -0.6, 0.6) - car.steer) * Math.min(dt * 8, 1);
      car.heading += THREE.MathUtils.clamp(turn * 3.2, -1.3, 1.3) * Math.min(car.v / 4, 1) * dt;
      roads.at(car.edge, car.s, car.off, p);
      const pull = Math.min(dt * 1.6, 1);
      car.vx = Math.sin(car.heading) * car.v; car.vz = Math.cos(car.heading) * car.v;
      car.x += car.vx * dt + (p.x - car.x) * pull; car.z += car.vz * dt + (p.z - car.z) * pull;
      if (Math.hypot(p.x - car.x, p.z - car.z) > 12) { car.x = p.x; car.z = p.z; car.heading = p.heading; }
      if (dist < 200) car.settle(phys, dt); else { car.y = phys.terrain(car.x, car.z) + 0.04; car.pitch = car.roll = 0; }
      car.sync(dt);
    }
  }

  // Shoved by the player: skid to a stop, then carry on.
  slide(car, dt) {
    const n = car.nudge, p = { x: car.x + n[0] * dt, z: car.z + n[1] * dt };
    this.game.phys.collide(p, car.half, car.y, 1.5);
    car.x = p.x; car.z = p.z;
    n[0] *= Math.exp(-2.5 * dt); n[1] *= Math.exp(-2.5 * dt);
    if (Math.hypot(...n) < 0.3) car.nudge = null;
    car.settle(this.game.phys, dt); car.sync(0);
  }
}

// The sports car is a downloaded model (CC BY 4.0, see CREDITS.md); find its wheels and adapt it to the same shape as the others.
export function sportsCar(gltf) {
  const inner = gltf.scene, group = new THREE.Group(), body = new THREE.Group(), wheels = [], box = new THREE.Box3(), v = new THREE.Vector3();
  body.add(inner); group.add(body); group.updateMatrixWorld(true);
  const found = [];
  inner.traverse((o) => { if (/^Wheel(Front|Rear)(L|R)$/.test(o.name)) found.push(o); if (o.isMesh) o.castShadow = !/Glass/.test(o.material.name); });
  const front = found.filter((o) => /Front/.test(o.name)), z = front.reduce((a, o) => a + o.getWorldPosition(v).z, 0);
  if (z < 0) { inner.rotation.y += Math.PI; group.updateMatrixWorld(true); }
  // The model was posed with its front wheels turned; copy the straight rear ones.
  for (const o of front) o.quaternion.copy(found.find((q) => q.name === o.name.replace('Front', 'Rear')).quaternion);
  group.updateMatrixWorld(true);
  box.makeEmpty(); found.forEach((o) => box.expandByObject(o, true));
  inner.position.y -= box.min.y; inner.position.z -= box.getCenter(v).z; group.updateMatrixWorld(true);
  let r = 0.36;
  for (const o of found) {
    const pivot = new THREE.Group(), mesh = new THREE.Group();
    box.setFromObject(o, true); box.getCenter(pivot.position); r = (box.max.y - box.min.y) / 2;
    group.add(pivot); pivot.add(mesh); group.updateMatrixWorld(true); mesh.attach(o);
    wheels.push({ pivot, mesh, front: /Front/.test(o.name), side: 1 });
  }
  return new Car({ group, body, wheels, T: { ...TYPES.sedan, len: 4.4, half: 1.08, r } }, 'sports');
}
