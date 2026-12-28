// Player driving, ambient traffic and parked cars.
import * as THREE from 'three';
import { blurRim } from './carmodel.js';
import { makeFleet } from './fleet.js';
import { makeBike, BIKES } from './bike.js';
import { makeBus } from './bus.js';
import { seatRider } from './rider.js';

const GRAVITY = 9.8;
// top speed (m/s), acceleration, grip
const FEEL = { sports: [68, 11, 9], sedan: [48, 5.2, 7], hatch: [38, 4.4, 7], suv: [47, 5.4, 6], van: [28, 3.2, 6], mehran: [36, 3.7, 7], cd70: [24, 2.7, 9], cg125: [31, 3.7, 9], civic: [58, 5.7, 7.5], city: [50, 4.9, 7], alto: [39, 4.1, 7], hilux: [48, 5, 6], sportage: [53, 5.3, 6.5], rick: [16, 2, 6], qingqi: [15, 1.9, 6], loader: [14, 1.6, 6], bus: [23, 1.7, 7] };

export function makeVehicle(type, n = 0) {
  if (BIKES[type]) return new Car(makeBike(type), type.replace('black', ''));
  if (/^(green|blue|red)$/.test(type)) return new Car(makeBus(type), 'bus');
  return new Car(makeFleet(type, n), type);
}

// Centres of the collision circles along a body.
const circles = (b) => { const end = Math.max(b.len / 2 - b.half, 0), n = Math.max(Math.ceil(end / b.half), 1); return Array.from({ length: n * 2 + 1 }, (_, i) => (i / n - 1) * end); };

export class Car {
  constructor(model, type) {
    Object.assign(this, model, { type, x: 0, y: 0, z: 0, heading: 0, vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, pitch: 0, roll: 0, lean: 0, dive: 0, leanV: 0, diveV: 0, slip: 0, turn: 0, mode: 'parked', wait: 0 });
    [this.top, this.accel, this.grip] = FEEL[type];
    this.len = model.T.len; this.half = model.T.half; this.base = model.T.axles[0] - model.T.axles[1];
    this.circles = circles(this);
    // The rear half of an articulated bus is a body of its own to bump into.
    if (this.tail) { this.rear = { len: 7.4, half: this.half, owner: this, group: this.group, x: 0, y: 0, z: 0, heading: 0, vx: 0, vz: 0 }; this.rear.circles = circles(this.rear); }
    this.group.rotation.order = 'YXZ';
    for (const w of this.wheels) Object.assign(w, { spin: 0, rate: 0, drop: 0, blur: 0, rest: w.pivot.position.y });
  }

  place(x, z, heading, phys, y) {
    Object.assign(this, { x, z, heading, vx: 0, vz: 0, vy: 0 });
    this.y = phys.floor(x, z, y ?? phys.terrain(x, z));
    if (this.bike && this.mode === 'parked') this.stand();
    if (this.tail) { this.tail.angle = 0; this.was = heading; }
    this.settle(phys, 1);
    this.sync(0);
  }

  // On the side stand.
  stand() { this.lean = -0.16; this.steer = 0.3; this.dive = 0; this.sync(0); }

  // Swaps in whoever is riding: a passer-by in traffic, or the player.
  mount(model) {
    if (this.rider) this.rider.visible = false;
    if (!model) return;
    const seats = (this.seats ||= new Map());
    if (!seats.has(model)) { const r = riderFor(model, this); (this.near || this.body).add(r); seats.set(model, r); }
    this.rider = seats.get(model); this.rider.visible = true;
  }

  get speed() { return this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading); }

  // Follow the ground under the four corners.
  settle(phys, dt) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading), a = this.len * 0.3, w = this.half * 0.8, y = this.y + 0.3;
    const f = phys.floor(this.x + s * a, this.z + c * a, y), b = phys.floor(this.x - s * a, this.z - c * a, y), l = phys.floor(this.x + c * w, this.z - s * w, y), r = phys.floor(this.x - c * w, this.z + s * w, y);
    const ground = (f + b + l + r) / 4 + 0.04, k = Math.min(dt * 14, 1);
    if (this.y > ground + 0.12 && dt < 1) { this.vy -= GRAVITY * dt; this.y = Math.max(this.y + this.vy * dt, ground); } else { this.y += (ground - this.y) * Math.min(dt * 22, 1); this.vy = 0; }
    this.pitch += (-Math.atan2(f - b, a * 2) - this.pitch) * k;
    this.roll += ((this.bike ? 0 : Math.atan2(l - r, w * 2)) - this.roll) * k;
  }

  sync(dt) {
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.set(this.pitch, this.heading, this.roll);
    this.body.rotation.set(this.dive, 0, this.lean);
    if (this.tail) {
      // The rear section follows its hitch like a trailer.
      const t = this.tail, turned = Math.atan2(Math.sin(this.heading - this.was), Math.cos(this.heading - this.was));
      this.was = this.heading;
      t.angle = THREE.MathUtils.clamp(t.angle - turned - (this.speed * Math.sin(t.angle) * dt) / t.len, -0.8, 0.8);
      t.group.rotation.y = t.angle;
      const h = this.heading + t.angle, hx = this.x - Math.sin(this.heading) * 5.2, hz = this.z - Math.cos(this.heading) * 5.2;
      Object.assign(this.rear, { x: hx - Math.sin(h) * 3.7, z: hz - Math.cos(h) * 3.7, y: this.y, heading: h, vx: this.vx, vz: this.vz });
    }
    const roll = this.speed / this.T.r;
    for (const w of this.wheels) {
      // Driven wheels can spin faster than the road, and the handbrake locks the rear pair.
      const target = this.locked && !w.front ? 0 : roll + (w.front ? 0 : this.burn || 0);
      w.rate += (target - w.rate) * (1 - Math.exp(-(this.locked && !w.front ? 14 : 25) * dt));
      w.spin = (w.spin + w.rate * dt) % (Math.PI * 2);
      w.mesh.rotation.x = w.spin * w.side;
      w.pivot.position.y = w.rest + w.drop;
      // Ackermann: the inside wheel turns a little more than the outside one.
      w.pivot.rotation.y = w.front ? this.steer * (1 + 0.12 * Math.sign(this.steer) * Math.sign(w.pivot.position.x)) : 0;
      w.rim?.fade(Math.min(Math.max((Math.abs(w.rate) - 18) / 26, 0), 1));
    }
  }

  // Each wheel rides its own spring, so bumps and kerbs move the wheel first and the body after.
  suspend(phys, dt) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading), sp = Math.sin(this.pitch), sr = Math.sin(this.roll);
    for (const w of this.wheels) {
      const { x, z } = w.pivot.position, ground = phys.floor(this.x + s * z + c * x, this.z + c * z - s * x, this.y + 0.4) + 0.04;
      const plane = this.y - sp * z + sr * x, want = THREE.MathUtils.clamp(ground - plane, -0.09, 0.09);
      w.drop += (want - w.drop) * (1 - Math.exp(-28 * dt));
    }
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
    // A rider only turns as hard as the bike can bank.
    const max = this.bike ? Math.min(0.6, Math.atan((5 * this.base) / Math.max(v * v, 1))) : 0.62 / (1 + v * 0.075);
    // Hands turn the wheel at a finite rate and it self-centres faster than it turns in.
    const want = input.steer * max, rate = (Math.abs(want) < Math.abs(this.steer) ? 2.6 : 1.5) / (1 + v * 0.02);
    this.turn += (THREE.MathUtils.clamp((want - this.steer) * 9, -rate, rate) - this.turn) * (1 - Math.exp(-16 * dt));
    this.steer += this.turn * dt;
    this.locked = input.brake && v > 0.5;
    this.burn = input.throttle > 0 && f > -0.5 && f < 9 ? this.accel * (1 - f / 9) * 1.6 : 0;
    side *= Math.exp(-(input.brake && v > 6 ? 1.3 : this.grip) * dt);
    const yaw = (f / this.base) * Math.tan(this.steer) * (input.brake && v > 6 ? 1.7 : 1);
    // Momentum keeps pointing the old way while the nose turns, which is what makes it slide.
    this.vx = s * f + c * side; this.vz = c * f - s * side;
    this.heading += yaw * dt;
    // Body roll and pitch are damped springs: the car leans in, settles and rocks slightly when it stops.
    // Motorcycles bank into the bend instead.
    const lean = this.bike ? this.bank(yaw * f) : THREE.MathUtils.clamp(yaw * f * 0.006, -0.06, 0.06), dive = THREE.MathUtils.clamp(-((f - before) / Math.max(dt, 1e-3)) * 0.0032, -0.03, 0.042);
    this.leanV += ((lean - this.lean) * 70 - this.leanV * 9) * dt; this.lean += this.leanV * dt;
    this.diveV += ((dive - this.dive) * 80 - this.diveV * 8) * dt; this.dive += this.diveV * dt;
    this.slip = v > 5 ? Math.abs(side) : this.burn > 5 && v < 5 ? 3 : 0;
    const steps = Math.ceil((Math.hypot(this.vx, this.vz) * dt) / 0.5) || 1;
    for (let i = 0; i < steps; i++) { this.x += (this.vx * dt) / steps; this.z += (this.vz * dt) / steps; this.crash(game); }
    this.settle(game.phys, dt);
    this.suspend(game.phys, dt);
    this.sync(dt);
  }

  bank(a) { return THREE.MathUtils.clamp(-Math.atan(a / GRAVITY), -0.62, 0.62); }

  // Circles along the body against walls, trees and other cars.
  crash(game) {
    const { cx, cz } = game.map, lim = game.map.half - 40;
    this.x = THREE.MathUtils.clamp(this.x, cx - lim, cx + lim); this.z = THREE.MathUtils.clamp(this.z, cz - lim, cz + lim);
    for (const o of this.circles) {
      const s = Math.sin(this.heading), c = Math.cos(this.heading), p = { x: this.x + s * o, z: this.z + c * o };
      for (const push of [game.phys.collide(p, this.half, this.y, 1.5), game.trees.collide(p, this.half)]) if (push) this.bounce(push, o, game);
      for (const other of game.bodies) {
        if (other === this || other.owner === this || !other.group.visible || Math.abs(other.y - this.y) > 2.5 || Math.hypot(other.x - this.x, other.z - this.z) > (other.len + this.len) / 2) continue;
        for (const q of other.circles) {
          const dx = p.x - other.x - Math.sin(other.heading) * q, dz = p.z - other.z - Math.cos(other.heading) * q, d = Math.hypot(dx, dz), min = this.half + other.half;
          if (d >= min || d < 1e-4) continue;
          const k = (min - d) / d;
          // Heavy things give way less: a bus barely moves, a motorcycle is thrown.
          const give = other.owner || other.type === 'bus' ? 0.04 : other.bike ? 0.9 : 0.5, hitBody = other.owner || other;
          hitBody.x -= dx * k * give; hitBody.z -= dz * k * give; hitBody.wait = 3; hitBody.nudge = [this.vx * 0.7 * give, this.vz * 0.7 * give];
          this.bounce({ x: dx * k * (1 - give), z: dz * k * (1 - give) }, o, game);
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
    this.edges = new Set(game.roads.edges.filter((e) => e.len > 25 && !/service|_link/.test(e.road.k)));
    this.wide = new Set([...this.edges].filter((e) => /primary|secondary/.test(e.road.k) && e.len > 40));
    const mix = game.city.traffic;
    for (let i = 0; i < count; i++) {
      const car = makeVehicle(mix[i % mix.length], i * 5);
      if (car.pose) car.mount(game.riders[i % game.riders.length]);
      car.mode = 'traffic'; car.group.visible = false;
      game.addCar(car);
    }
  }

  lane(car) {
    const { road } = car.edge;
    // Motorcycles and buses keep to the left edge.
    if (car.bike || car.T.hire) return Math.max(road.w * (road.o ? 0.5 : 0.36) - 0.6 - car.half, 0.5);
    if (!road.o) return Math.min(road.w * 0.24, 1.9);
    const n = Math.max(1, Math.round(road.w / 3.5));
    return ((n - 1) / 2 - (car.laneNo % n)) * (road.w / n);
  }

  spawn(car, focus, near) {
    const p = {}, all = this.game.roads.around(focus, 380).filter((e) => this.edges.has(e)), wide = car.type === 'bus' ? all.filter((e) => this.wide.has(e)) : [], from = wide.length ? wide : all;
    for (let i = 0; i < 60 && from.length; i++) {
      const e = from[(Math.random() * from.length) | 0], s = Math.random() * e.len;
      this.game.roads.at(e, s, 0, p);
      const d = Math.hypot(p.x - focus.x, p.z - focus.z);
      if (d < near || d > 380 || this.game.cars.some((c) => c !== car && c.group.visible && Math.hypot(c.x - p.x, c.z - p.z) < 14)) continue;
      car.edge = e; car.s = s; car.laneNo = (Math.random() * 3) | 0; car.v = e.speed * 0.6; car.wait = 0; car.nudge = null; car.off = this.lane(car);
      this.game.roads.at(e, s, car.off, p);
      car.place(p.x, p.z, p.heading, this.game.phys, p.y);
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
      let target = Math.min(car.edge.speed, car.top * 0.8);
      const s = Math.sin(car.heading), c = Math.cos(car.heading), look = 7 + car.v * 1.1;
      for (const o of this.game.obstacles()) {
        if (o === car || Math.abs(o.y - car.y) > 3) continue;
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
        let next = roads.next(car.edge);
        for (let i = 0; i < 8 && next && car.type === 'bus' && !/primary|secondary/.test(next.road.k); i++) next = roads.next(car.edge);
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
      // Turn rate follows the wheel angle, exactly as for the player, so tyres and path agree.
      const aimAt = Math.atan2(2 * car.base * Math.sin(THREE.MathUtils.clamp(turn, -1.4, 1.4)), ahead);
      car.steer += (THREE.MathUtils.clamp(aimAt, -0.62, 0.62) - car.steer) * (1 - Math.exp(-5 * dt));
      const yaw = (car.v / car.base) * Math.tan(car.steer);
      car.heading += yaw * dt;
      if (car.bike) car.lean += (car.bank(yaw * car.v) - car.lean) * (1 - Math.exp(-6 * dt));
      roads.at(car.edge, car.s, car.off, p);
      // Drift back to the lane no faster than a real car could slide across it.
      const ox = p.x - car.x, oz = p.z - car.z, pull = Math.min(dt * 0.9, (Math.min(car.v * 0.1, 1.1) * dt) / (Math.hypot(ox, oz) || 1));
      car.vx = Math.sin(car.heading) * car.v; car.vz = Math.cos(car.heading) * car.v;
      car.x += car.vx * dt + ox * pull; car.z += car.vz * dt + oz * pull;
      if (Math.hypot(p.x - car.x, p.z - car.z) > 12) { car.x = p.x; car.z = p.z; car.heading = p.heading; }
      if (dist < 60) { car.settle(phys, dt); car.suspend(phys, dt); } else if (dist < 200) car.settle(phys, dt); else { car.y = (p.y ?? phys.terrain(car.x, car.z)) + 0.04; car.pitch = car.roll = 0; }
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

// Posing a rider is slow, so each person is seated once per kind of motorcycle and the mesh is shared.
const seated = new Map();
function riderFor(model, bike) {
  const key = model.uuid + bike.T.name;
  if (!seated.has(key)) {
    let r = seatRider(model, bike.pose, bike.bike && model.userData.helmet);
    // Tall drivers slide down in the seat until cap and roof are clear of each other.
    const over = bike.pose.roof ? new THREE.Box3().setFromObject(r).max.y - bike.pose.roof : 0;
    if (over > 0) { const [hx, hy, hz] = bike.pose.hip; r = seatRider(model, { ...bike.pose, hip: [hx, hy - over, hz - over * 0.3] }); }
    const holder = new THREE.Group();
    // Car drivers are posed on the middle line and moved over to the right-hand seat.
    r.position.x = bike.pose.x || 0; holder.add(r); seated.set(key, holder);
  }
  return seated.get(key).clone();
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
    const w = { pivot, mesh, front: /Front/.test(o.name), side: 1 };
    w.rim = blurRim(mesh, r * 0.72, 0.1, Math.sign(pivot.position.x));
    wheels.push(w);
  }
  return new Car({ group, body, wheels, T: { name: 'sports car', axles: [1.38, -1.3], len: 4.4, half: 1.08, r } }, 'sports');
}
