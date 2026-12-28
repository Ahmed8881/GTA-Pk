// Real house fronts: storeys modelled in Blender (tools/blender/fronts.py), stacked on every building near the player.
import * as THREE from 'three';
import { photo } from './ground.js';
import { NIGHT } from './daylight.js';
import { loadRooms, open, ROOM } from './rooms.js';

const W = 5, H = 3.2, DEPTH = 0.3, REACH = 72;
const pick = (r, a) => a[(r() * a.length) | 0];
const COLOURS = [0xe8ddc4, 0xd9bf8c, 0xcf9f6a, 0xc98468, 0xb8cbb8, 0x9fb9c2, 0xe6d9a8, 0xd8c9b4, 0xc7b7a0, 0xdfa98f, 0xe9e4d8, 0xb7a58c];
const BRIGHT = [0xc27a62, 0xd9ac62, 0x86aeaa, 0x8a9fbe, 0xcf9a86, 0xa9b88a, 0xe0c98c, 0xc48a94];
const SHOPS = ['g_shutter', 'g_shop', 'g_cloth', 'g_shutter', 'g_shop', 'g_tea', 'g_shutter'];
// Old lanes, ordinary streets and bazaars: what stands at street level, above it and along the roof.
const STREETS = {
  w: { ground: ['g_door', 'g_gate', 'g_house', 'g_door', ...SHOPS.slice(0, 4)], upper: ['u_jharoka', 'u_shutters', 'u_jharoka', 'u_gallery', 'u_shutters', 'u_balcony', 'u_small'], top: ['t_jali', 't_merlons', 't_jali', 't_plain'], brick: 0.5 },
  r: { ground: ['g_house', 'g_house', 'g_door', 'g_house', 'g_shutter', 'g_shop'], upper: ['u_grille', 'u_balcony', 'u_grille', 'u_shutters', 'u_balcony'], top: ['t_rail', 't_plain', 't_plain', 't_jali'], brick: 0.3 },
  c: { ground: SHOPS, upper: ['u_ribbon', 'u_arcade', 'u_grille', 'u_balcony', 'u_ribbon', 'u_shutters', 'u_arcade'], top: ['t_plain', 't_rail', 't_merlons'], brick: 0.12 },
  // Fort Road: painted houses with carved balconies.
  food: { ground: ['g_gate', 'g_tea', 'g_door', 'g_tea', 'g_cloth'], upper: ['u_jharoka', 'u_gallery', 'u_jharoka', 'u_shutters', 'u_gallery'], top: ['t_merlons', 't_rail', 't_jali'], brick: 0.15 },
};

function wallMaterial() {
  // A tint with no blue in it means bare brick.
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uBrick: { value: photo('brick') }, uPlaster: { value: photo('plaster') } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vOut;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vAt = position; vOut = normal;
      #ifdef USE_INSTANCING
        vAt.xz *= vec2(length(instanceMatrix[0].xyz), 1.0); vAt += vec3(instanceMatrix[3].x + instanceMatrix[3].z, instanceMatrix[3].y, 0.0);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vOut; uniform sampler2D uBrick, uPlaster;').replace('#include <color_fragment>', '').replace('#include <map_fragment>', `
      vec2 q = abs(vOut.y) > 0.7 ? vAt.xz : vec2(vAt.x + vAt.z, vAt.y);
      if (vColor.b < 0.004) { vec2 b = q / 1.05; diffuseColor.rgb = texture2D(uBrick, b).rgb / textureLod(uBrick, b, 10.0).rgb * vec3(0.3, 0.17, 0.115) * vColor.r; }
      else { vec2 b = q / 3.4; diffuseColor.rgb = vColor.rgb * texture2D(uPlaster, b).rgb / textureLod(uPlaster, b, 10.0).rgb; }
      vec2 st = q * vec2(0.23, 0.05); diffuseColor.rgb *= mix(vec3(1.0), texture2D(uPlaster, st).rgb / textureLod(uPlaster, st, 10.0).rgb, 0.45);`);
  };
  return m;
}

export function loadFronts(props, gltf, rooms) {
  const wall = wallMaterial(), detail = detailMaterial(NIGHT), closed = detailMaterial({ value: 0 });
  for (const node of gltf.scene.children) {
    const parts = [], own = /g_(shutter|door|gate|house)|u_(jharoka|shutters)/.test(node.name) ? closed : detail;
    node.traverse((o) => { if (o.isMesh) parts.push([o.geometry, o.material.name === 'front' ? wall : own]); });
    props.kind(node.name, parts.map((p) => p[0]), parts.map((p) => p[1]), { reach: REACH, cap: 200, shadow: false, ahead: true });
  }
  loadRooms(props, rooms, wall, detail);
}

// `night` lights what lies behind the wall line; closed shutters and doors stay dark.
function detailMaterial(night) {
  const detail = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  // Wood, iron and goods keep their own colours; only the wall takes the tint of the house.
  detail.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', 'vColor = vec4(color.rgb, 1.0);').replace('#include <common>', '#include <common>\nvarying vec3 vAt, vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vUp = normal;');
    s.uniforms.uPlaster = { value: photo('plaster') }; s.uniforms.uNight = night;
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.5, 1.05, 0.6) * uNight * smoothstep(0.24, 0.1, vAt.z);').replace('#include <common>', '#include <common>\nuniform float uNight;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vUp; uniform sampler2D uPlaster;').replace('#include <map_fragment>', 'vec2 g = abs(vUp.y) > 0.7 ? vAt.xz * 0.4 : vec2(vAt.x + vAt.z, vAt.y) * vec2(0.9, 0.35); diffuseColor.rgb *= mix(vec3(1.0), texture2D(uPlaster, g).rgb / textureLod(uPlaster, g, 10.0).rgb, 0.8);'); };
  return detail;
}

export function frontage(ctx, b) {
  const { phys, props, signs, r, roads } = ctx, food = b.cx > 155 && b.cx < 285 && b.cz > 566 && b.cz < 735, S = STREETS[food ? 'food' : b.kind === 'w' ? 'w' : b.kind === 'c' || b.kind === 'o' ? 'c' : 'r'];
  const brick = r() < S.brick, tint = brick ? 0xff0000 : pick(r, food ? BRIGHT : COLOURS), style = pick(r, S.upper), top = pick(r, S.top), wood = pick(r, [0xffffff, 0xffffff, 0xe8d8c8, 0xd8e4e8]);
  b.plinth = true;
  open(b, ctx, food);
  if (b.open) props.add(b.open.name, b.open.edge.mx, b.top, b.open.edge.mz, b.open.edge.heading, [b.open.edge.len / ROOM[0], 1, b.open.deep / ROOM[1]], tint);
  b.tint = brick ? null : new THREE.Color(tint).toArray();
  for (const e of b.edges) {
    // The recessed windows would come through the walls of the furnished rooms.
    if (e.len < 2.6 || (b.open && b.open.edge !== e)) continue;
    const ox = e.mx + e.nx * 1.3, oz = e.mz + e.nz * 1.3;
    if (phys.blocked(ox, oz, b.top + 1)) continue;
    const street = roads.nearest(e.mx + e.nx * 2, e.mz + e.nz * 2).gap < 5, n = Math.max(1, Math.round(e.len / W)), w = e.len / n, out = 0.01;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = e.ax + (e.bx - e.ax) * t + e.nx * out, z = e.az + (e.bz - e.az) * t + e.nz * out, k = [w / W, 1, 1];
      // A neighbour may stand against part of this wall; nothing may stick out into it.
      if ([-0.45, 0, 0.45].some((q) => phys.blocked(x - e.nz * q * w + e.nx * 0.45, z + e.nx * q * w + e.nz * 0.45, b.top + 1))) continue;
      // Where the ground falls away, extra storeys below bring doors and shops down to the street.
      const down = Math.max(0, Math.floor((b.top - phys.terrain(x + e.nx, z + e.nz) + 1) / H)), y = b.top - down * H;
      const g = !street ? 'u_small' : w < 3.6 && S !== STREETS.c ? 'g_house' : pick(r, S.ground);
      if (b.open?.edge !== e) props.add(g, x, y, z, e.heading, k, tint);
      if (b.open?.edge === e ? b.open.name !== 'in_haveli' : /shutter|shop|cloth|tea/.test(g)) props.add('sign', x + e.nx * (DEPTH + 0.13), y + 2.8, z + e.nz * (DEPTH + 0.13), e.heading, [w * 0.92, 0.46, 1], pick(r, food || b.open?.name === 'in_food' ? signs.eat : b.open?.edge === e ? signs.cloth : signs.trades));
      for (let f = 1; f < b.floors + down; f++) props.add(!street ? (r() < 0.7 ? 'u_small' : 'u_grille') : r() < 0.7 ? style : pick(r, S.upper), x, y + f * H, z, e.heading, k, tint);
      props.add(top, x, b.top + b.floors * H, z, e.heading, k, tint);
    }
  }
}
