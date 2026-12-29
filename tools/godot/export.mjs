// Runs the web game once and saves what it built for the Godot version: node tools/godot/export.mjs [lahore|islamabad|shared]…
// A .pack file is: u32 header length, JSON header, then the raw buffers the header points into; all of it gzipped.
import fs from 'node:fs';
import http from 'node:http';
import zlib from 'node:zlib';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const want = process.argv.length > 2 ? process.argv.slice(2) : ['lahore', 'islamabad', 'shared'];
const cities = want.filter((w) => w !== 'shared');
if (want.includes('shared') && !cities.length) cities.push('lahore');
fs.mkdirSync('godot/data', { recursive: true });
// Pictures for the city screen. Renamed, or Godot would try to import them.
for (const c of ['lahore', 'islamabad']) fs.copyFileSync(`public/cities/${c}.webp`, `godot/data/${c}.card`);

// The page posts each finished pack here; that is far quicker than passing it through the browser driver.
const sink = http.createServer((req, res) => {
  const parts = [];
  req.on('data', (d) => parts.push(d)).on('end', () => {
    const name = req.url.slice(1);
    if (!/^[a-z]+$/.test(name)) return res.writeHead(400).end();
    const raw = Buffer.concat(parts), zip = zlib.gzipSync(raw, { level: 9 }), size = Buffer.alloc(4);
    size.writeUInt32LE(raw.length);
    fs.writeFileSync(`godot/data/${name}.pack`, Buffer.concat([size, zip]));
    console.log(`${name}.pack ${(raw.length / 1e6).toFixed(1)} MB, ${(zip.length / 1e6).toFixed(1)} MB packed`);
    res.writeHead(200, { 'access-control-allow-origin': '*' }).end();
  });
}).listen(5198);
const vite = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'error' });
await vite.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = false;
try {
  for (const city of cities) {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    page.on('pageerror', (e) => { failed = true; console.log('page error', e.stack.slice(0, 500)); });
    page.on('console', (m) => { if (/^export|error/i.test(m.text())) console.log(m.text().slice(0, 400)); });
    await page.goto('http://localhost:5199/');
    await page.fill('[name=user]', 'Ahmed'); await page.fill('[name=pass]', 'Ahmed@123'); await page.click('#login button');
    await page.click(`#cities button[value=${city}]`);
    await page.waitForFunction(() => window.game?.playing, null, { timeout: 90000 });
    await page.evaluate(() => { game.manual = true; });
    await page.addScriptTag({ type: 'module', url: '/tools/godot/page.js' });
    await page.waitForFunction(() => window.exportPack);
    await page.evaluate(({ city, shared }) => window.exportPack(city, shared), { city, shared: want.includes('shared') && city === cities[0] });
    await page.close();
  }
} finally { await browser.close(); await vite.close(); sink.close(); }
process.exit(failed ? 1 : 0);
