// Usage:
//   node render.mjs stills 3,12,30        -> out/still_<t>.png
//   node render.mjs clip 29,37.7      -> out/clip.mp4 (a section, for checks)
//   node render.mjs video                 -> out/silent.mp4 (frames only)
import { createRequire as cr } from 'node:module';
const { chromium } = cr(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const TL = createRequire(import.meta.url)('./timeline.js');
const FPS = 30, here = new URL('.', import.meta.url).pathname;
mkdirSync(here + 'out', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', e => { console.error('PAGE ERROR', e.message); process.exitCode = 1; });
await page.goto('file://' + here + 'scene.html?render');
await page.evaluate(() => window.ready);
import { writeFileSync } from 'node:fs';
writeFileSync(here + 'out/cues.json', JSON.stringify(await page.evaluate(() => ({ cues: window.CUES, freezes: window.FREEZES })), null, 1));
const shot = async t => { await page.evaluate(t => window.renderAt(t), t); return page.locator('#c').screenshot({ type: 'jpeg', quality: 92 }); };
const [mode, arg] = process.argv.slice(2);
if (mode === 'stills') {
  for (const t of arg.split(',').map(Number)) {
    await page.evaluate(t => window.renderAt(t), t);
    await page.locator('#c').screenshot({ path: `${here}out/still_${t}.png` });
  }
} else {
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', here + (mode === 'clip' ? 'out/clip.mp4' : 'out/silent.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const [c0, c1] = mode === 'clip' ? arg.split(',').map(Number) : [0, TL.duration];
  const n = Math.round((c1 - c0) * FPS);
  for (let i = 0; i < n; i++) {
    const buf = await shot(c0 + i / FPS);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 300 === 0) console.log(`frame ${i}/${n}`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
await browser.close();
