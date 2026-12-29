// Seats a person on a motorcycle: solves arms and legs to the grips and pegs, then freezes the result into one plain mesh.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();

// Turns `bone` so that its child joint points at a world position.
function aim(bone, child, target) {
  bone.updateWorldMatrix(true, true);
  const from = child.getWorldPosition(p1).sub(bone.getWorldPosition(p2)).normalize().clone(), to = target.clone().sub(p2).normalize();
  q1.setFromUnitVectors(from, to).multiply(bone.getWorldQuaternion(q2));
  bone.quaternion.copy(bone.parent.getWorldQuaternion(q3).invert().multiply(q1));
  bone.updateWorldMatrix(false, true);
}

// Two-bone limb: place the middle joint on the side given by `pole`, then aim both bones.
function reach(a, b, c, target, pole) {
  a.updateWorldMatrix(true, true);
  const A = a.getWorldPosition(new THREE.Vector3()), B = b.getWorldPosition(new THREE.Vector3()), C = c.getWorldPosition(new THREE.Vector3()), l1 = A.distanceTo(B), l2 = B.distanceTo(C);
  const dir = target.clone().sub(A), d = Math.min(dir.length(), (l1 + l2) * 0.995); dir.normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), out = Math.sqrt(Math.max(l1 * l1 - along * along, 0));
  const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  aim(a, b, A.clone().addScaledVector(dir, along).addScaledVector(side, out));
  aim(b, c, A.clone().addScaledVector(dir, d));
}

export function seatRider(model, pose, helmet) {
  const root = clone(model), bone = (n) => root.getObjectByName('Bip01_' + n) || root.getObjectByName('Bip01' + n), v = (a, s = 1) => new THREE.Vector3(a[0] * s, a[1], a[2]);
  const holder = new THREE.Group(); holder.add(root); holder.updateMatrixWorld(true);
  const pelvis = bone('Pelvis'), at = pelvis.getWorldPosition(new THREE.Vector3());
  root.position.add(v(pose.hip).sub(at)); holder.updateMatrixWorld(true);
  // Lean the back forward a little and keep the head up.
  const lean = (name, target) => aim(bone(name[0]), bone(name[1]), bone(name[0]).getWorldPosition(new THREE.Vector3()).add(target));
  lean(['Spine', 'Spine1'], new THREE.Vector3(0, 1, 0.1)); lean(['Spine1', 'Spine2'], new THREE.Vector3(0, 1, 0.2)); lean(['Spine2', 'Neck'], new THREE.Vector3(0, 1, 0.24)); lean(['Neck', 'Head'], new THREE.Vector3(0, 1, 0.16));
  for (const [S, s] of [['L', 1], ['R', -1]]) {
    reach(bone(S + '_Thigh'), bone(S + '_Calf'), bone(S + '_Foot'), v(pose.foot, s).add(new THREE.Vector3(0, 0.07, -0.04)), new THREE.Vector3(s * 0.25, 0.7, 1));
    aim(bone(S + '_Foot'), bone(S + '_Toe0'), bone(S + '_Foot').getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(s * 0.08, -0.32, 1)));
    reach(bone(S + '_UpperArm'), bone(S + '_Forearm'), bone(S + '_Hand'), v(pose.grip, s).add(new THREE.Vector3(0, 0.035, -0.07)), new THREE.Vector3(s, -0.55, -0.5));
    const finger = bone(S + '_Finger2') || bone(S + '_Finger1');
    if (finger) aim(bone(S + '_Hand'), finger, v(pose.grip, s).add(new THREE.Vector3(-s * 0.02, 0.02, 0.06)));
    for (const n of ['1', '2', '3', '4']) for (const seg of ['', '1', '2']) { const f = bone(`${S}_Finger${n}${seg}`), nx = f?.children.find((o) => o.isBone); if (nx) aim(f, nx, f.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, seg ? -0.6 : -1, seg ? -1 : 0.35))); }
  }
  holder.updateMatrixWorld(true);
  const out = new THREE.Group();
  root.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    m.skeleton.update();
    const src = m.geometry, n = src.attributes.position.count, pos = new Float32Array(n * 3), w = new THREE.Vector3();
    for (let i = 0; i < n; i++) { w.fromBufferAttribute(src.attributes.position, i); m.applyBoneTransform(i, w); w.applyMatrix4(m.matrixWorld).toArray(pos, i * 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); for (const k of ['uv', 'part', 'rest']) if (src.attributes[k]) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.computeVertexNormals();
    out.add(new THREE.Mesh(g, m.material));
  });
  if (helmet) {
    const head = bone('Head').getWorldPosition(new THREE.Vector3()), shell = new THREE.SphereGeometry(0.152, 20, 14, 0, Math.PI * 2, 0, 2.05).scale(0.92, 1.02, 1.08), dark = new THREE.SphereGeometry(0.155, 16, 8, 0.45, Math.PI - 0.9, 1.25, 0.55).scale(0.93, 1.02, 1.09);
    const paint = (g, hex) => { const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); return g.setAttribute('color', new THREE.BufferAttribute(a, 3)); };
    out.add(new THREE.Mesh(mergeGeometries([paint(shell, helmet), paint(dark, 0x0a0c0e)]).translate(head.x, head.y + 0.085, head.z + 0.035), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, side: THREE.DoubleSide })));
  }
  // The Godot export poses a real skeleton with this and needs no frozen copy.
  out.userData.pose = { at: root.position.toArray(), bones: {}, head: bone('Head').getWorldPosition(new THREE.Vector3()).toArray() };
  root.traverse((o) => { if (o.isBone) out.userData.pose.bones[o.name] = o.quaternion.toArray(); });
  out.traverse((o) => { o.castShadow = o.isMesh; });
  return out;
}
