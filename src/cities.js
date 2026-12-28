// The two cities. Everything that differs between them is here; the rest of the game does not know which one it is in.
import { buildMosque, toWorld, toLocal } from './mosque.js';
import { landmarks } from './landmarks.js';
import { buildLahore, MODELS } from './lahore.js';

const near = (sights) => (x, z) => sights.find(([, a, b, r]) => Math.hypot(x - a, z - b) < r)?.[0];

export const CITIES = {
  islamabad: {
    name: 'Islamabad', map: 'data/map.json', heights: 'data/height.bin', plate: 'ICT-ISLAMABAD',
    // The mosque comes before the city: trees and houses check against its solids.
    monument: (scene, phys, map) => buildMosque(scene, phys, map.base),
    landmarks,
    lawn: [60, 0, 190],
    park(bay, sports) {
      sports(178, 106, 0.25);
      bay('mehran', 0, 184, 104, 0.25); bay('sedan', 0, 172, 108, 0.25); bay('suv', 4, 190, 102, 0.25);
      bay('cd70', 0, 167.5, 109, 0.25); bay('cg125black', 0, 165.8, 109.5, 0.25); bay('cg125', 0, 164.1, 110, 0.25); bay('cd70black', 0, 162.4, 110.5, 0.25);
      const lot = (n, x, z, dx, dz, heading) => { for (let i = 0; i < n; i++) if (i % 4 !== 3) bay(['mehran', 'sedan', 'hatch', 'mehran', 'van', 'cd70'][i % 6], i * 4 + 1, x + dx * i, z + dz * i, heading); };
      lot(9, -88, 188, 1.0, 5.4, 1.35);
      lot(9, 90, -168, 10, -2.6, 0.25);
    },
    traffic: ['mehran', 'cd70', 'sedan', 'cg125', 'hatch', 'green', 'mehran', 'cd70black', 'van', 'sedan', 'cg125black', 'blue', 'mehran', 'cd70', 'hatch', 'suv', 'red', 'mehran', 'cg125'],
    // Worshippers in the hall and the courtyard.
    stroll: () => (Math.random() < 0.55 ? toWorld(-26 + Math.random() * 50, -24 + Math.random() * 48) : toWorld(84 + Math.random() * 100, -10 + Math.random() * 20)),
    indoors: (x, z) => { const [a, b] = toLocal(x, z); return Math.abs(a) < 37 && Math.abs(b) < 34; },
    outline: [[-40, -37], [40, -37], [40, 37], [-40, 37]].map((p) => toWorld(...p)),
    place: near([['Faisal Mosque', 70, -25, 170], ['The Centaurus, F-8', 1172, 2419, 110], ['Pakistan Monument', 2890, 4030, 110], ['Saudi Pak Tower, Blue Area', 2431, 1647, 60], ['Parliament House', 5534, -50, 95], ['D-Chowk', 5190, 30, 60]]),
    beyond: (x, z) => (z < -350 ? 'Margalla Hills' : 'Islamabad'),
  },
  lahore: {
    name: 'Lahore', map: 'data/lahore.json', heights: 'data/lahore.bin', plate: 'PUNJAB',
    monument: buildLahore, models: MODELS,
    landmarks() {},
    lawn: [0, 0, 150],
    park(bay, sports) {
      sports(96, 60, 0.4);
      ['rick', 'cd70', 'mehran', 'sedan', 'cg125', 'qingqi', 'civic', 'alto', 'hilux', 'cd70black', 'hatch', 'city', 'loader', 'sportage', 'suv', 'van'].forEach((t, i) => bay(t, i, 100 + i * 3.2, 58 - i * 1.35, 0.4));
    },
    traffic: ['cd70', 'rick', 'cg125', 'sedan', 'cd70black', 'qingqi', 'alto', 'cd70', 'rick', 'cg125black', 'mehran', 'cd70', 'loader', 'cg125', 'city', 'cd70black', 'rick', 'hatch', 'cd70', 'van', 'qingqi', 'cg125', 'civic', 'red', 'hilux', 'cd70'],
    stroll: () => { const a = Math.random() * 6.283, d = 48 + Math.random() * 55; return [Math.cos(a) * d, Math.sin(a) * d]; },
    indoors: () => false,
    outline: Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * 6.283) * 32, Math.sin((i / 20) * 6.283) * 32]),
    place: near([['Minar-e-Pakistan', 0, 0, 90], ['Azadi Chowk', -325, 140, 120], ['Tomb of Allama Iqbal', 172, 510, 14], ['Samadhi of Ranjit Singh', 169, 356, 20], ['Roshnai Gate', 203, 380, 12], ['Hazuri Bagh', 219, 455, 62], ['Alamgiri Gate, Lahore Fort', 298, 443, 26], ['Lahore Fort', 511, 330, 190], ['Food Street, Fort Road', 225, 640, 60], ['Wazir Khan Mosque', 1338, 1030, 55], ['Delhi Gate', 1596, 1155, 45], ['Data Darbar', -486, 1525, 70], ['Badshahi Mosque', 62, 486, 125], ['Greater Iqbal Park', 120, 40, 330]]),
    beyond: (x, z) => (x > -300 && x < 1750 && z > 560 && z < 1750 ? 'Walled City of Lahore' : 'Lahore'),
  },
};
