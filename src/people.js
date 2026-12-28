// The player on foot, and pedestrians.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { toWorld } from './mosque.js';

const WALK = 1.4, RUN = 3.07; // metres per second the clips were captured at
const ball = new THREE.Sphere(), at = new THREE.Vector3();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const turnTo = (a, b, max) => a + THREE.MathUtils.clamp(Math.atan2(Math.sin(b - a), Math.cos(b - a)), -max, max);

class Person {
  constructor(model, clips, walkClip = 'walk') {
    this.group = new THREE.Group();
    this.group.add(clone(model));
    this.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    this.mixer = new THREE.AnimationMixer(this.group);
    const action = (name) => { const a = this.mixer.clipAction(clips.find((c) => c.name === name)); a.play(); a.setEffectiveWeight(0); return a; };
    this.actions = { idle: action('idle'), walk: action(walkClip), run: action('run') };
    this.actions.idle.setEffectiveWeight(1);
    Object.assign(this, { x: 0, y: 0, z: 0, heading: 0, v: 0, half: 0.35, len: 0.7 });
  }

  // Off-screen people are neither animated nor drawn.
  cull(frustum) {
    this.group.children[0].visible = frustum.intersectsSphere(ball.set(at.set(this.x, this.y + 1, this.z), 1.6));
  }

  // Blends idle, walk and run by speed and matches stride to distance covered, so feet do not slide.
  animate(dt) {
    const v = this.v, run = THREE.MathUtils.smoothstep(v, 2, 3.2), idle = 1 - THREE.MathUtils.smoothstep(v, 0.05, 0.7), a = this.actions;
    a.idle.setEffectiveWeight(idle); a.run.setEffectiveWeight(run * (1 - idle)); a.walk.setEffectiveWeight((1 - run) * (1 - idle));
    a.walk.timeScale = Math.max(v / WALK, 0.5); a.run.timeScale = Math.max(v / RUN, 0.7) * 0.92;
    if (this.group.children[0].visible) this.mixer.update(dt);
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.heading;
  }
}

export class Player extends Person {
  constructor(...args) { super(...args); this.vy = 0; this.grounded = true; }

  update(dt, input, camYaw, game) {
    const mx = input.steer, mz = input.throttle, moving = mx || mz, target = moving ? (input.run ? 6.2 : 1.9) : 0;
    this.v = damp(this.v, target, moving ? 7 : 11, dt);
    if (moving) this.heading = turnTo(this.heading, camYaw + Math.atan2(mx, mz), 11 * dt);
    const { phys } = game, p = { x: this.x + Math.sin(this.heading) * this.v * dt, z: this.z + Math.cos(this.heading) * this.v * dt }, { cx, cz } = game.map, lim = game.map.half - 40;
    phys.collide(p, this.half, this.y, 1.75); phys.collide(p, this.half, this.y, 1.75);
    game.trees.collide(p, this.half);
    for (const car of game.bodies) this.avoidCar(p, car);
    p.x = THREE.MathUtils.clamp(p.x, cx - lim, cx + lim); p.z = THREE.MathUtils.clamp(p.z, cz - lim, cz + lim);
    this.x = p.x; this.z = p.z;
    const floor = phys.floor(this.x, this.z, this.y);
    if (this.grounded && input.jump) { this.vy = 4.4; this.grounded = false; }
    if (this.grounded && floor < this.y - 0.7) { this.grounded = false; this.vy = 0; }
    if (this.grounded) this.y = damp(this.y, floor, 18, dt);
    else { this.vy -= 12 * dt; this.y += this.vy * dt; if (this.y <= floor && this.vy <= 0) { this.y = floor; this.grounded = true; } }
    this.animate(this.grounded ? dt : dt * 0.25);
    // One footstep per stride, taken from distance walked.
    if (this.grounded) this.stride = (this.stride || 0) + this.v * dt;
    if (this.stride > (this.v > 3 ? 1.25 : 0.74)) { this.stride = 0; game.audio.step(game.indoors || game.roads.nearest(this.x, this.z).gap > 0, this.v > 3); }
  }

  avoidCar(p, car) {
    if (!car.group.visible || Math.abs(car.y - this.y) > 1.6) return;
    const dx = p.x - car.x, dz = p.z - car.z;
    if (Math.hypot(dx, dz) > car.len / 2 + 2) return;
    const s = Math.sin(car.heading), c = Math.cos(car.heading), f = dx * s + dz * c, l = dx * c - dz * s, a = car.len / 2 + this.half, b = car.half + this.half;
    if (Math.abs(f) >= a || Math.abs(l) >= b) return;
    let nf = f, nl = l;
    if (a - Math.abs(f) < b - Math.abs(l)) nf = Math.sign(f) * a; else nl = Math.sign(l || 1) * b;
    p.x = car.x + s * nf + c * nl; p.z = car.z + c * nf - s * nl;
  }
}

export class Crowd {
  constructor(game, models, clips, count) {
    this.game = game;
    this.edges = new Set(game.roads.edges.filter((e) => e.len > 40 && /residential|tertiary|living/.test(e.road.k)));
    this.people = [];
    for (let i = 0; i < count; i++) {
      const mosque = i < 7, from = models.filter((m) => !!m.userData.mosque === mosque), m = from[i % from.length], p = new Person(m, clips, m.userData.female ? 'fwalk' : 'walk');
      p.mosque = mosque; // worshippers in the hall and courtyard
      p.pace = 1.1 + Math.random() * 0.5; p.side = Math.random() < 0.5 ? -1 : 1;
      p.mixer.update(Math.random() * 3);
      p.group.visible = false;
      game.scene.add(p.group);
      this.people.push(p);
    }
  }

  spot() { return Math.random() < 0.55 ? toWorld(-26 + Math.random() * 50, -24 + Math.random() * 48) : toWorld(84 + Math.random() * 100, -10 + Math.random() * 20); }

  spawn(p, focus, near) {
    const { phys, roads } = this.game;
    if (p.mosque) {
      const [x, z] = this.spot();
      if (Math.hypot(x - focus.x, z - focus.z) < 5) return;
      Object.assign(p, { x, z, y: phys.floor(x, z, this.game.mosque.spawn.y), goal: this.spot(), rest: Math.random() * 12 });
      p.group.visible = true;
      return;
    }
    const o = {}, from = roads.around(focus, 150).filter((e) => this.edges.has(e));
    for (let i = 0; i < 40 && from.length; i++) {
      const e = from[(Math.random() * from.length) | 0], s = Math.random() * e.len;
      roads.at(e, s, p.side * (e.road.w / 2 + 1.1), o);
      const d = Math.hypot(o.x - focus.x, o.z - focus.z);
      if (d < near || d > 150 || phys.blocked(o.x, o.z, phys.terrain(o.x, o.z) + 1)) continue;
      Object.assign(p, { edge: e, s, x: o.x, z: o.z, y: phys.terrain(o.x, o.z), heading: o.heading });
      p.group.visible = true;
      return;
    }
    p.group.visible = false; p.x = 1e6;
  }

  update(dt, focus, first) {
    const { phys, roads, bodies: cars } = this.game, o = {};
    for (const p of this.people) {
      const d = Math.hypot(p.x - focus.x, p.z - focus.z);
      if (first || !p.group.visible || d > (p.mosque ? 400 : 190)) { if (first || Math.random() < 0.03) this.spawn(p, focus, first ? 15 : 60); if (!p.group.visible) continue; }
      if (d > 220) { p.group.visible = p.mosque ? p.group.visible : false; continue; }
      let want = p.pace, dir = p.heading;
      if (p.mosque) {
        const [gx, gz] = p.goal;
        if (p.rest > 0) { p.rest -= dt; want = 0; } else dir = Math.atan2(gx - p.x, gz - p.z);
        if (Math.hypot(gx - p.x, gz - p.z) < 1) { p.goal = this.spot(); p.rest = 4 + Math.random() * 16; }
      } else {
        p.s += p.v * dt;
        if (p.s > p.edge.len) { p.s -= p.edge.len; p.edge = roads.next(p.edge) || p.edge; }
        roads.at(p.edge, Math.min(p.s + 1.5, p.edge.len), p.side * (p.edge.road.w / 2 + 1.1), o);
        dir = Math.atan2(o.x - p.x, o.z - p.z);
        if (Math.hypot(o.x - p.x, o.z - p.z) > 25) { this.spawn(p, focus, 60); continue; }
      }
      // Jump clear of a car that is coming at them.
      for (const car of cars) {
        const dx = p.x - car.x, dz = p.z - car.z, near = Math.hypot(dx, dz), v = Math.hypot(car.vx, car.vz);
        if (near > 3 + v * 0.7 || v < 3 || Math.abs(car.y - p.y) > 2) continue;
        const s = Math.sin(car.heading), c = Math.cos(car.heading), l = dx * c - dz * s;
        if (Math.abs(l) < 2.4 && dx * s + dz * c > -1) { dir = car.heading + (l >= 0 ? 1.57 : -1.57); want = 6; }
      }
      p.v = damp(p.v, want, 6, dt);
      p.heading = turnTo(p.heading, dir, 5 * dt);
      const q = { x: p.x + Math.sin(p.heading) * p.v * dt, z: p.z + Math.cos(p.heading) * p.v * dt };
      if (phys.collide(q, 0.35, p.y, 1.75) && p.mosque && p.rest <= 0) { p.goal = this.spot(); p.rest = 2; }
      for (const car of cars) Player.prototype.avoidCar.call(p, q, car);
      p.x = q.x; p.z = q.z; p.y = damp(p.y, phys.floor(p.x, p.z, p.y), 15, dt);
      p.cull(this.game.frustum);
      p.animate(dt);
    }
  }
}
