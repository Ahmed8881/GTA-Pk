// Small helpers shared by the buses, motorcycles and cars.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const colored = (g, hex) => {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
};

export function wheel(r) {
  const w = r * 0.62, parts = [
    colored(new THREE.LatheGeometry([[r * 0.66, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.36], [r, w * 0.36], [r * 0.93, w / 2], [r * 0.66, w / 2]].map(([x, y]) => new THREE.Vector2(x, y)), 24), 0x121212),
    colored(new THREE.CylinderGeometry(r * 0.66, r * 0.66, w * 0.5, 20), 0x1b1c1e),
    colored(new THREE.TorusGeometry(r * 0.64, r * 0.035, 5, 24).rotateX(Math.PI / 2).translate(0, w * 0.46, 0), 0xb4b8bb),
    colored(new THREE.CylinderGeometry(r * 0.15, r * 0.17, w * 0.2, 10).translate(0, w * 0.36, 0), 0xb4b8bb),
  ];
  for (let i = 0; i < 5; i++) for (const s of [-0.13, 0.13]) parts.push(colored(new THREE.BoxGeometry(r * 0.52, w * 0.12, r * 0.09).translate(r * 0.37, w * 0.37, 0).rotateY((i * Math.PI * 2) / 5 + s), 0xb4b8bb));
  return mergeGeometries(parts).rotateZ(-Math.PI / 2); // hub faces +x
}

// Real spokes smear into a disc at speed; without this they strobe and seem to turn backwards.
let blurTex;
export function blurRim(spokes, radius, out, side = 1) {
  if (!blurTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [k, v] of [[0, 'rgba(190,194,198,1)'], [0.2, 'rgba(150,154,158,.95)'], [0.3, 'rgba(95,98,102,.75)'], [0.75, 'rgba(120,124,128,.7)'], [0.9, 'rgba(200,204,208,.95)'], [1, 'rgba(60,60,62,0)']]) f.addColorStop(k, v);
    g.fillStyle = f; g.fillRect(0, 0, 128, 128);
    blurTex = new THREE.CanvasTexture(c); blurTex.colorSpace = THREE.SRGBColorSpace;
  }
  const mat = new THREE.MeshStandardMaterial({ map: blurTex, transparent: true, opacity: 0, metalness: 0.6, roughness: 0.35, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 32).rotateY((Math.PI / 2) * side).translate(out * side, 0, 0), mat);
  disc.visible = false;
  spokes.add(disc);
  return { fade(k) { disc.visible = k > 0.02; mat.opacity = k * 0.92; } };
}
