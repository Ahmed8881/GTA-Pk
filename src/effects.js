// Tyre marks and tyre smoke.
import * as THREE from 'three';

const MARKS = 900, PUFFS = 60;

export class Effects {
  constructor(scene, phys) {
    this.phys = phys;
    this.last = new Map();
    this.at = 0;
    const g = (this.marks = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MARKS * 18), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(MARKS * 6), 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.MeshBasicMaterial({ color: 0x0c0c0c, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -40 });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float alpha; varying float vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = alpha;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <color_fragment>', 'diffuseColor.a *= vA;');
    };
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);

    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), f = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, 'rgba(255,255,255,.55)'); f.addColorStop(0.5, 'rgba(255,255,255,.22)'); f.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = f; x.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(c);
    this.puffs = Array.from({ length: PUFFS }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xb9b6b0, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false; s.life = 0;
      scene.add(s);
      return s;
    });
  }

  update(dt, car, onRoad) {
    if (car && car.slip > 2.2) {
      const s = Math.sin(car.heading), c = Math.cos(car.heading), power = Math.min((car.slip - 2.2) / 5, 1);
      for (const w of car.wheels) {
        if (w.front) continue;
        const { x, z } = w.pivot.position, px = car.x + s * z + c * x, pz = car.z + c * z - s * x, y = this.phys.floor(px, pz, car.y + 0.4) + 0.02;
        const p = [px - c * 0.1, y, pz + s * 0.1, px + c * 0.1, y, pz - s * 0.1, power], q = this.last.get(w);
        if (q && Math.hypot(px - q[0], pz - q[2]) < 0.25) continue;
        if (q && Math.hypot(px - q[0], pz - q[2]) < 3 && onRoad) this.mark(q, p);
        this.last.set(w, p);
        if (Math.random() < 0.5 * power + 0.1) this.puff(px, y + 0.15, pz, car, onRoad);
      }
    } else this.last.clear();
    for (const s of this.puffs) {
      if (!s.visible) continue;
      s.life -= dt;
      if (s.life <= 0) { s.visible = false; continue; }
      s.position.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-1.5 * dt)); s.v.y += 0.35 * dt;
      s.scale.addScalar(dt * 1.9);
      s.material.opacity = Math.min(s.life, 1) * 0.42;
    }
  }

  mark(a, b) {
    const i = this.at++ % MARKS, { position, alpha } = this.marks.attributes;
    position.array.set([...a.slice(0, 3), ...a.slice(3, 6), ...b.slice(0, 3), ...b.slice(0, 3), ...a.slice(3, 6), ...b.slice(3, 6)], i * 18);
    alpha.array.set([a[6], a[6], b[6], b[6], a[6], b[6]], i * 6);
    position.needsUpdate = alpha.needsUpdate = true;
  }

  puff(x, y, z, car, onRoad) {
    const s = this.puffs.find((q) => !q.visible);
    if (!s) return;
    s.visible = true; s.life = 1.1 + Math.random() * 0.5;
    s.position.set(x, y, z); s.scale.setScalar(0.5);
    s.material.color.set(onRoad ? 0xc4c2bd : 0xa08c68); // dust when off the tarmac
    s.v = new THREE.Vector3(car.vx * 0.12 + Math.random() - 0.5, 0.35, car.vz * 0.12 + Math.random() - 0.5);
  }
}
