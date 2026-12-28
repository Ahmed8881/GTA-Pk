// Lahore's monuments, placed on their mapped footprints.
import * as THREE from 'three';

export function buildLahore(scene, phys, map) {
  const root = new THREE.Group();
  scene.add(root);
  return { root, spawn: { x: 78, y: phys.terrain(78, 52), z: 52, heading: Math.atan2(-78, -52) } };
}
