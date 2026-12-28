// Builds the Blender models and packs them for the web. Needs Blender 4.5: BLENDER=path/to/blender node tools/blender/build.mjs [model …]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const here = import.meta.dirname, out = path.join(here, '../../public/models/lahore'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'models-'));
const all = fs.readdirSync(here).filter((f) => /\.py$/.test(f) && !/^(kit|build|body|trikes)\.py$/.test(f)).map((f) => f.slice(0, -3)), names = process.argv.length > 2 ? process.argv.slice(2) : all;
const log = execFileSync(process.env.BLENDER || 'blender', ['-b', '--factory-startup', '--python-exit-code', '1', '--python', path.join(here, 'build.py'), '--', tmp, ...names], { encoding: 'utf8' });
console.log(log.split('\n').filter((l) => /^(MODEL|TIME)/.test(l)).join('\n'));
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(tmp)) {
  if (f.endsWith('.json')) fs.copyFileSync(path.join(tmp, f), path.join(out, f));
  else execFileSync(process.execPath, [path.join(here, '../../node_modules/gltfpack/cli.js'), '-i', path.join(tmp, f), '-o', path.join(f === 'cars.glb' ? path.join(out, '..') : out, f), '-cc', '-km', '-kn', '-vpf', '-vn', '12']);
}
fs.rmSync(tmp, { recursive: true });
