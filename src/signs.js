// One sheet of painted boards: real shop and road names from the map, plus the usual Pakistani trades and hoardings.
import * as THREE from 'three';
import { NIGHT } from './daylight.js';
import { rng } from './textures.js';

const COLS = 8, ROWS = 32, W = 256, H = 64;
const TRADES = ['Madina General Store', 'Al-Habib Bakers', 'Shaheen Chemist', 'Karachi Biryani', 'Quetta Tea House', 'Butt Karahi', 'Margalla Tailors', 'Lahore Tikka', 'Rehman Fabrics', 'Capital Mobile Centre', 'Pak Electronics', 'City Book Bank', 'Khyber Shinwari', 'Bismillah Milk Shop', 'Islamabad Optics', 'Potohar Property', 'Zam Zam Juice', 'Usman Hardware', 'Punjab Sweets', 'Gulshan Beauty Salon', 'Rawal Dental Clinic', 'Noor Jewellers', 'Al-Fatah Shoes', 'Subhan Auto Parts', 'کوئٹہ چائے ہوٹل', 'مدینہ جنرل سٹور', 'اسلام آباد بیکرز', 'پاک میڈیکل سٹور', 'لاہوری نہاری', 'خان ہیئر ڈریسر'];
const ADS = ['ISLAMABAD THE BEAUTIFUL', 'KEEP YOUR CITY GREEN', 'پاکستان زندہ باد', 'MARGALLA HOMES  •  Plots on instalments', 'DOODH PATTI  •  The taste of home', 'Potohar Cement  •  مضبوط پاکستان', 'RAWAL FOODS  •  اصل ذائقہ', 'Save water, save life'];
const PAINT = [['#a3161c', '#fff'], ['#0d5c36', '#fff'], ['#12326b', '#ffe14a'], ['#f2c31b', '#1a1a1a'], ['#f4f2ec', '#b01218'], ['#17181b', '#f0c050'], ['#0f6f86', '#fff'], ['#6b1f5c', '#fff'], ['#e8681a', '#fff'], ['#f4f2ec', '#0d4c8c']];

// Names that would look out of place in Lahore.
const LAHORE = { 'Margalla Tailors': 'Anarkali Tailors', 'Capital Mobile Centre': 'Hall Road Mobiles', 'Islamabad Optics': 'Lahore Optics', 'Potohar Property': 'Ravi Property', 'Rawal Dental Clinic': 'Mozang Dental Clinic', 'اسلام آباد بیکرز': 'لاہور بیکرز', 'ISLAMABAD THE BEAUTIFUL': 'LAHORE LAHORE AYE', 'MARGALLA HOMES  •  Plots on instalments': 'RAVI HOMES  •  Plots on instalments', 'Potohar Cement  •  مضبوط پاکستان': 'Punjab Cement  •  مضبوط پاکستان' };
const EAT = /Biryani|Tea House|Karahi|Tikka|Shinwari|نہاری|چائے/, CLOTH = /Tailors|Fabrics/;

export function signSheet(map, roads, lahore) {
  const c = document.createElement('canvas'); c.width = COLS * W; c.height = ROWS * H;
  const g = c.getContext('2d'), r = rng(31), shops = new Map(), streets = new Map();
  let n = 0;
  const board = (text, [bg, ink], { font = 'bold', arrow } = {}) => {
    const x = (n % COLS) * W, y = Math.floor(n / COLS) * H, urdu = /[\u0600-\u06ff]/.test(text);
    g.fillStyle = bg; g.fillRect(x, y, W, H); g.strokeStyle = ink; g.globalAlpha = 0.55; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, W - 8, H - 8); g.globalAlpha = 1;
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = urdu ? 34 : 32;
    do g.font = `${font} ${size--}px ${urdu ? "'Noto Nastaliq Urdu', 'Urdu Typesetting', Tahoma" : 'Arial, sans-serif'}`; while (g.measureText(text).width > W - (arrow ? 60 : 22) && size > 11);
    g.fillText(text, x + W / 2 - (arrow ? 14 : 0), y + H / 2 + (urdu ? -2 : 1));
    if (arrow) { g.font = 'bold 34px Arial'; g.fillText('↑', x + W - 24, y + H / 2); }
    return n++;
  };
  const ads = ADS.map((t, i) => board((lahore && LAHORE[t]) || t, PAINT[(i * 3 + 1) % PAINT.length])), trades = TRADES.map((t, i) => board((lahore && LAHORE[t]) || t, PAINT[i % PAINT.length]));
  const eat = trades.filter((_, i) => EAT.test(TRADES[i])), cloth = trades.filter((_, i) => CLOTH.test(TRADES[i]));
  const plain = [board('', ['#3a3836', '#3a3836']), board('PSO', ['#0b5a34', '#ffd21c']), board('SHELL', ['#f7c81a', '#c4161c']), board('TOTAL PARCO', ['#f4f2ec', '#c4161c']), board('CALTEX', ['#12606e', '#fff']), board('PETROL', ['#1c3f7c', '#fff'])];
  const landmarks = { centaurus: board('THE CENTAURUS', ['#10222e', '#f3f6f8']), movenpick: board('Mövenpick', ['#2b1d14', '#e9d9b8']), saudipak: board('SAUDI PAK TOWER', ['#e6dcc4', '#5a4522']), metro: board('METRO BUS  •  میٹرو بس', ['#b3151b', '#fff']), stop: board('BUS STOP  •  بس سٹاپ', ['#0d5c36', '#fff']) };
  // Green road boards for the longest named roads.
  const length = new Map();
  for (const e of roads.edges) if (e.road.n && /trunk|primary|secondary|tertiary/.test(e.road.k)) length.set(e.road.n, (length.get(e.road.n) || 0) + e.len);
  for (const [name] of [...length].sort((a, b) => b[1] - a[1]).slice(0, 48)) streets.set(name, board(name, ['#0b5b37', '#fff'], { arrow: true }));
  for (const [k, name] of map.pois) if (k === 'shop' && name.length < 30 && !shops.has(name) && n < COLS * ROWS) shops.set(name, board(name, PAINT[(r() * PAINT.length) | 0]));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const mat = new THREE.MeshLambertMaterial({ map: t });
  mat.userData.sheet = [COLS, ROWS];
  mat.onBeforeCompile = (s) => {
    // The instance colour carries the cell of the sheet, not a tint.
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vec2(instanceColor.x + uv.x / ${COLS}.0, 1.0 - instanceColor.y - (1.0 - uv.y) / ${ROWS}.0);`);
    s.uniforms.uNight = NIGHT;
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '').replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uNight * 0.75;');
  };
  return { mat, ads, trades, eat, cloth, plain, shops, streets, landmarks };
}
