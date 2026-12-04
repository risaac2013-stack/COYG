import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = new URL('.', import.meta.url).pathname;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2560, height: 1440 } });
await p.goto('file://' + here + 'assets.html'); await p.evaluate(() => window.ready);
for (const k of ['logo', 'stacked', 'avatar', 'banner']) { await p.evaluate(k => window.draw(k), k); await p.locator('#c').screenshot({ path: `${here}gunners-fuse-${k}.png` }); }
await b.close();
