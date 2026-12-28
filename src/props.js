// Street furniture and building details. Hundreds of thousands are placed, but only those near the player are drawn, one InstancedMesh per kind.
import * as THREE from 'three';

const CELL = 50, STRIDE = 9, MOVE = 12, TURN = Math.cos(0.3), CONE = Math.cos(1.25);

export class Props {
  constructor(scene) { this.group = new THREE.Group(); this.kinds = {}; this.at = new THREE.Vector3(1e9, 0, 0); this.yaw = 0; scene.add(this.group); }

  // `geo` and `mat` may be lists: several parts that always go together.
  kind(name, geo, mat, { reach = 160, cap = 600, shadow = true, ahead = false } = {}) { this.kinds[name] = { geo, mat, reach, cap, shadow, ahead, raw: [], cells: new Map() }; }

  // `rise` slants the object along its own z axis, so walls and wires can follow a slope. `tint` is a colour, or a cell of the sign sheet.
  add(name, x, y, z, heading = 0, [sx, sy, sz] = [1, 1, 1], tint = 0xffffff, rise = 0) { this.kinds[name].raw.push(x, y, z, heading, sx, sy, sz, rise, tint); }

  finish() {
    for (const k of Object.values(this.kinds)) {
      const n = k.raw.length / STRIDE, key = (i) => Math.floor(k.raw[i * STRIDE] / CELL) * 4096 + Math.floor(k.raw[i * STRIDE + 2] / CELL);
      const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => key(a) - key(b));
      k.data = new Float32Array(k.raw.length);
      order.forEach((from, to) => {
        for (let j = 0; j < STRIDE; j++) k.data[to * STRIDE + j] = k.raw[from * STRIDE + j];
        const c = k.cells.get(key(from));
        c ? (c[1] = to + 1) : k.cells.set(key(from), [to, to + 1]);
      });
      k.raw = null;
      k.mesh = new THREE.InstancedMesh([k.geo].flat()[0], [k.mat].flat()[0], Math.min(k.cap, n || 1));
      k.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.min(k.cap, n || 1) * 3), 3);
      Object.assign(k.mesh, { frustumCulled: false, castShadow: k.shadow, receiveShadow: true, count: 0 });
      this.group.add(k.mesh);
      k.rest = [k.geo].flat().slice(1).map((g, i) => {
        const m = new THREE.InstancedMesh(g, k.mat[i + 1], 1);
        Object.assign(m, { instanceMatrix: k.mesh.instanceMatrix, instanceColor: k.mesh.instanceColor, frustumCulled: false, castShadow: k.shadow, receiveShadow: true, count: 0 });
        this.group.add(m);
        return m;
      });
    }
  }

  show(name, on) { for (const [k, v] of Object.entries(this.kinds)) if (name.test(k)) v.mesh.visible = on; }

  // `ahead` kinds are heavy: only those in front of the camera are drawn, so turning round refills them too.
  update(p, yaw = 0) {
    const moved = Math.hypot(p.x - this.at.x, p.z - this.at.z) >= MOVE, turned = Math.cos(yaw - this.yaw) < TURN;
    if (!moved && !turned) return;
    this.yaw = yaw;
    if (moved) this.at.copy(p);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL), c = new THREE.Color();
    for (const k of Object.values(this.kinds)) {
      if (!moved && !k.ahead) continue;
      const span = Math.ceil(k.reach / CELL), M = k.mesh.instanceMatrix.array, T = k.mesh.instanceColor.array, cap = k.mesh.instanceMatrix.count, d = k.data;
      let n = 0;
      // Nearest squares first, so that a full buffer only ever drops the farthest things.
      for (let ring = 0; ring <= span && n < cap; ring++) for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j += Math.abs(i) === ring ? 1 : ring * 2 || 1) {
        const cell = k.cells.get((cx + i) * 4096 + cz + j);
        if (!cell) continue;
        for (let q = cell[0] * STRIDE; q < cell[1] * STRIDE && n < cap; q += STRIDE) {
          if ((d[q] - p.x) ** 2 + (d[q + 2] - p.z) ** 2 > k.reach * k.reach) continue;
          if (k.ahead) { const dx = d[q] - p.x, dz = d[q + 2] - p.z, far = Math.hypot(dx, dz); if (far > 14 && dx * fx + dz * fz < far * CONE) continue; }
          const s = Math.sin(d[q + 3]), o = Math.cos(d[q + 3]), m = n * 16;
          M[m] = o * d[q + 4]; M[m + 1] = 0; M[m + 2] = -s * d[q + 4]; M[m + 3] = 0;
          M[m + 4] = 0; M[m + 5] = d[q + 5]; M[m + 6] = 0; M[m + 7] = 0;
          M[m + 8] = s * d[q + 6]; M[m + 9] = d[q + 7]; M[m + 10] = o * d[q + 6]; M[m + 11] = 0;
          M[m + 12] = d[q]; M[m + 13] = d[q + 1]; M[m + 14] = d[q + 2]; M[m + 15] = 1;
          if (k.mesh.material.userData.sheet) { const [w, h] = k.mesh.material.userData.sheet; T[n * 3] = (d[q + 8] % w) / w; T[n * 3 + 1] = Math.floor(d[q + 8] / w) / h; T[n * 3 + 2] = 0; } else c.setHex(d[q + 8]).toArray(T, n * 3);
          n++;
        }
      }
      k.mesh.count = n;
      for (const m of k.rest) m.count = n;
      for (const a of [k.mesh.instanceMatrix, k.mesh.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = n > 0; }
    }
  }
}
