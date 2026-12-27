// Dresses the characters in shalwar kameez at load time: loosens legs and sleeves, adds the long shirt, and optionally a waistcoat, dupatta or prayer cap.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const CLOTH = /Spine|Pelvis|Thigh|Calf|Clavicle|UpperArm|Forearm|Neck/, TORSO = /Spine|Pelvis|Clavicle/;
const smooth = THREE.MathUtils.smoothstep;

function material(base, o) {
  const m = base ? base.clone() : new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
  m.roughness = 0.9; m.metalness = 0;
  m.onBeforeCompile = (s) => {
    s.uniforms.uKameez = { value: new THREE.Color(o.kameez) }; s.uniforms.uShalwar = { value: new THREE.Color(o.shalwar ?? o.kameez) }; s.uniforms.uVest = { value: new THREE.Color(o.vest ?? 0) };
    s.uniforms.uCut = { value: new THREE.Vector4(o.vest === undefined ? 0 : 1, o.hip, o.neck, o.front) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; attribute vec3 rest; varying float vPart; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = part; vRest = rest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uKameez, uShalwar, uVest; uniform vec4 uCut; varying float vPart; varying vec3 vRest;').replace('#include <map_fragment>', `#include <map_fragment>
      if (vPart > 0.5) {
        vec3 cloth = vPart > 2.5 ? uShalwar : uKameez;
        // Long soft folds and a fine weave.
        float fold = sin(vRest.x * 95.0 + sin(vRest.y * 9.0) * 1.7) * sin(vRest.z * 80.0 + vRest.y * 5.0);
        cloth *= 0.95 + 0.06 * fold;
        float front = step(uCut.w, vRest.z), ax = abs(vRest.x);
        // Buttoned placket down the chest.
        cloth *= 1.0 - 0.3 * front * step(uCut.y + 0.22, vRest.y) * (1.0 - smoothstep(0.0, 0.0035, abs(ax - 0.016)));
        float open = 0.018 + max(vRest.y - uCut.z + 0.2, 0.0) * 0.42;
        if (uCut.x > 0.5 && vPart > 1.5 && vPart < 2.5 && vRest.y > uCut.y - 0.03 && (front < 0.5 || ax > open)) cloth = uVest * (0.92 + 0.1 * fold);
        diffuseColor.rgb = cloth;
      }`);
  };
  m.customProgramCacheKey = () => 'dress';
  return m;
}

// Everything is measured in the rest pose, in metres, then skinned back to the same bones.
function tailor(model, female) {
  model.updateMatrixWorld(true);
  const meshes = []; model.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  const { bones } = meshes[0].skeleton, find = (n) => bones.findIndex((b) => b.name === 'Bip01_' + n), P = (n) => bones[find(n)].getWorldPosition(new THREE.Vector3());
  const skeleton = new THREE.Skeleton(bones, bones.map((b) => b.matrixWorld.clone().invert()));
  const hip = P('Pelvis').y, knee = (P('L_Calf').y + P('R_Calf').y) / 2, ankle = P('L_Foot').y, neck = P('Neck').y, out = [], v = new THREE.Vector3();
  const BINS = 32, reach = [], slab = (y) => Math.round(y * 25);
  const wrists = [P('L_Hand'), P('R_Hand')];
  let front = 0, top = new THREE.Box3();

  for (const m of meshes) {
    m.skeleton.update();
    const g = m.geometry, n = g.attributes.position.count, pos = new Float32Array(n * 3), part = new Float32Array(n), names = m.skeleton.bones.map((b) => b.name), body = m.material.name === 'body';
    const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, cloth = new Float32Array(n), leg = new Float32Array(n), torso = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(g.attributes.position, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); v.toArray(pos, i * 3);
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), b = names[si.getComponent(i, k)]; if (!w) continue; if (CLOTH.test(b)) cloth[i] += w; if (/Thigh|Calf/.test(b)) leg[i] += w; if (TORSO.test(b)) torso[i] += w; }
      if (/Head|head/.test(m.material.name)) top.expandByPoint(v);
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setIndex(g.index); q.computeVertexNormals();
    const nor = q.attributes.normal;
    if (body) {
      for (let i = 0; i < n; i++) {
        // Sleeves end just past the wrist joint, whatever the original jacket cuff did.
        if (cloth[i] < 0.5 && wrists.every((w) => w.distanceTo(v.fromArray(pos, i * 3)) > 0.055)) continue;
        const y = pos[i * 3 + 1], lower = leg[i] > 0.5;
        part[i] = lower ? 3 : torso[i] > 0.5 ? 2 : 1;
        const grow = lower ? 0.03 * smooth(y, ankle + 0.02, ankle + 0.16) + 0.004 : part[i] === 2 ? 0.008 : 0.011;
        for (let k = 0; k < 3; k++) pos[i * 3 + k] += nor.getComponent(i, k) * grow;
        if (torso[i] + leg[i] > 0.6) {
          const x = pos[i * 3], z = pos[i * 3 + 2], b = Math.round(((Math.atan2(x, z) / (Math.PI * 2) + 1) % 1) * BINS) % BINS, s = (reach[slab(y)] ||= new Float32Array(BINS));
          s[b] = Math.max(s[b], Math.hypot(x, z));
          if (y > hip) front = Math.max(front, z);
        }
      }
      // Hard edges between cloth and skin need the smooth normals from the original vertices only where they were welded.
      q.computeVertexNormals();
    }
    q.setAttribute('uv', g.attributes.uv); q.setAttribute('skinIndex', si); q.setAttribute('skinWeight', sw);
    q.setAttribute('part', new THREE.BufferAttribute(part, 1)); q.setAttribute('rest', new THREE.BufferAttribute(pos.slice(), 3));
    out.push({ geo: q, base: m.material, body });
  }

  const add = (pos, idx, weigh, part, kind) => {
    const g = new THREE.BufferGeometry(), n = pos.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) weigh(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).forEach(([b, w], k) => { si[i * 4 + k] = find(b); sw[i * 4 + k] = w; });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1)); g.setAttribute('rest', new THREE.Float32BufferAttribute(pos.slice(), 3));
    out.push({ geo: g, kind });
  };

  // The shirt below the waist: rings that clear the body at every height and flare gently to the knee.
  const y0 = hip + 0.16, y1 = knee + (female ? -0.08 : 0.03), ROWS = 14, pos = [], idx = [];
  let prev = new Float32Array(BINS);
  for (let r = 0; r <= ROWS; r++) {
    const y = y0 + (y1 - y0) * (r / ROWS), raw = new Float32Array(BINS), low = Math.max(y, hip - 0.12);
    for (let d = -1; d <= 1; d++) { const s = reach[slab(low) + d]; if (s) for (let b = 0; b < BINS; b++) raw[b] = Math.max(raw[b], s[b]); }
    let ring = raw;
    for (let k = 0; k < 3; k++) ring = ring.map((q, b) => Math.max(q, (ring[(b + 1) % BINS] + ring[(b + BINS - 1) % BINS]) / 2));
    const t = r / ROWS;
    ring = ring.map((q, b) => Math.max(q + (r ? 0.007 : -0.012), prev[b] + (y < hip ? 0.0022 : -0.02)) + (y < hip ? Math.sin(b * 2.4) * 0.004 * t : 0));
    prev = ring;
    for (let b = 0; b < BINS; b++) { const a = (b / BINS) * Math.PI * 2; pos.push(Math.sin(a) * ring[b], y, Math.cos(a) * ring[b]); }
  }
  for (let r = 0; r < ROWS; r++) for (let b = 0; b < BINS; b++) { const c = (b + 1) % BINS, a = r * BINS; idx.push(a + b, a + BINS + b, a + c, a + c, a + BINS + b, a + BINS + c); }
  add(pos, idx, (x, y) => {
    const up = smooth(y, hip, hip + 0.16), t = (1 - smooth(y, knee, hip + 0.02)) * 0.72, l = smooth(x, -0.1, 0.1);
    return [['Pelvis', (1 - up) * (1 - t)], ['Spine', up * (1 - t)], ['L_Thigh', t * l], ['R_Thigh', t * (1 - l)]];
  }, 2, 'shirt');

  // Dupatta: over both shoulders, low across the chest, ends hanging behind.
  const sh = Math.abs(P('L_UpperArm').x) * 0.62, c = [[-sh, neck - 0.42, -0.17], [-sh, neck - 0.1, -0.13], [-sh * 0.95, neck + 0.025, -0.01], [-sh * 0.75, neck - 0.09, front + 0.0], [0, neck - 0.2, front + 0.035]];
  const curve = new THREE.CatmullRomCurve3([...c, ...c.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])].map((p) => new THREE.Vector3(...p)));
  const dp = [], di = [], N = 40;
  for (let i = 0; i <= N; i++) { const p = curve.getPoint(i / N), d = curve.getTangent(i / N), o = new THREE.Vector3(p.x * 0.6, 0.02, p.z).normalize(), w = new THREE.Vector3().crossVectors(d, o).normalize(); for (let k = 0; k < 5; k++) { const u = (k - 2) / 2; p.clone().addScaledVector(w, u * 0.055).addScaledVector(o, 0.012 - u * u * 0.008 + (k % 2) * 0.007).toArray(dp, dp.length); } }
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k; di.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
  add(dp, di, () => [['Spine2', 1]], 1, 'dupatta');

  // Prayer cap, sized from the head.
  const cap = new THREE.SphereGeometry(1, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2), size = top.getSize(new THREE.Vector3()), mid = top.getCenter(new THREE.Vector3()), hp = [];
  const headW = Math.min(size.x, 0.2) / 2, headD = Math.min(size.z, 0.24) / 2;
  for (let i = 0; i < cap.attributes.position.count; i++) hp.push(mid.x + cap.attributes.position.getX(i) * (headW + 0.004), top.max.y - 0.085 + Math.min(cap.attributes.position.getY(i) * 1.6, 1) * 0.1, mid.z - 0.012 + cap.attributes.position.getZ(i) * (headD + 0.004));
  add(hp, [...cap.index.array], () => [['Head', 1]], 1, 'cap');
  return { skeleton, out, hip, neck, front: 0.02 };
}

const cut = new WeakMap();
// o: { kameez, shalwar, vest, dupatta, cap, skin, female }
export function dress(model, o) {
  if (!cut.has(model)) cut.set(model, tailor(model, o.female));
  const T = cut.get(model), look = { ...o, hip: T.hip, neck: T.neck, front: T.front };
  // Build next to the original bones, copy the lot, then put the original back as it was.
  const added = [], old = [];
  model.traverse((m) => { if (m.isSkinnedMesh) old.push(m); });
  for (const p of T.out) {
    if ((p.kind === 'dupatta' && o.dupatta === undefined) || (p.kind === 'cap' && o.cap === undefined)) continue;
    const m = material(p.base, p.kind === 'dupatta' ? { ...look, kameez: o.dupatta, vest: undefined } : p.kind === 'cap' ? { ...look, kameez: o.cap, vest: undefined } : look);
    if (p.base && o.skin) m.color.set(o.skin);
    const mesh = new THREE.SkinnedMesh(p.geo, m);
    mesh.name = p.kind || p.base.name;
    model.add(mesh); mesh.updateMatrixWorld(true); mesh.bind(T.skeleton, new THREE.Matrix4());
    added.push(mesh);
  }
  const parents = old.map((m) => m.parent);
  old.forEach((m) => m.removeFromParent());
  const copy = clone(model);
  added.forEach((m) => m.removeFromParent()); old.forEach((m, i) => parents[i].add(m));
  return copy;
}
