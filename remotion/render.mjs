// node render.mjs <video nguồn> <plan.json> <video ra>
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const [source, planFile, out] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'reelfx-'));
const publicDir = path.join(work, 'public');
fs.mkdirSync(publicDir);
fs.copyFileSync(source, path.join(publicDir, 'base.mp4'));
const inputProps = {...JSON.parse(fs.readFileSync(planFile, 'utf8')), video: 'base.mp4'};

// bản Windows kèm sẵn trình duyệt không giao diện; Mac dùng Chrome đã cài
const packed = path.join(here, '..', '..', 'chrome', 'chrome-headless-shell.exe');
const chrome = process.env.REMOTION_BROWSER || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = fs.existsSync(packed) ? {browserExecutable: packed, chromeMode: 'headless-shell'}
  : fs.existsSync(chrome) ? {browserExecutable: chrome, chromeMode: 'chrome-for-testing'} : {};
const chromiumOptions = {gl: 'angle'};
try {
  const serveUrl = await bundle({entryPoint: path.join(here, 'fx.jsx'), publicDir, outDir: path.join(work, 'bundle')});
  const composition = await selectComposition({serveUrl, id: 'ReelFx', inputProps, chromiumOptions, ...browser});
  await renderMedia({composition, serveUrl, inputProps, codec: 'h264', crf: 19, outputLocation: out, chromiumOptions, ...browser});
} finally {
  fs.rmSync(work, {recursive: true, force: true});
}
