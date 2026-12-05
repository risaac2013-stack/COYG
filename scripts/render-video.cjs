// Monte une vidéo verticale 1080x1920 à partir de visuels/video.html, d'un fichier de minutage et d'une voix off.
// Usage : node scripts/render-video.cjs <timings.json> <voix.mp3> <sortie.mp4> [secondes,à,tester]
const { chromium } = require('playwright')
const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const [, , timingsPath, audioPath, outPath, preview] = process.argv
const timings = JSON.parse(fs.readFileSync(timingsPath, 'utf8'))
const logo = 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, '..', 'public', 'logo.webp')).toString('base64')
const FPS = 30

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 })
  await page.goto('file://' + path.join(__dirname, '..', 'visuels', 'video.html'))
  await page.waitForSelector('body[data-ready="1"]', { timeout: 15000 })
  await page.evaluate(([s, c, t, l]) => window.setup(s, c, t, l), [timings.segs, timings.chunks, timings.total, logo])

  if (preview) {
    for (const sec of preview.split(',').map(Number)) {
      await page.evaluate((x) => window.setT(x), sec)
      await page.screenshot({ path: outPath.replace(/\.mp4$/, `-t${sec}.png`) })
    }
    await browser.close()
    return
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frames-'))
  const n = Math.ceil(timings.total * FPS)
  for (let i = 0; i < n; i++) {
    await page.evaluate((x) => window.setT(x), i / FPS)
    await page.screenshot({ path: path.join(dir, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 })
  }
  await browser.close()
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%05d.jpg'), '-i', audioPath,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '18', '-c:a', 'aac', '-b:a', '192k',
    '-af', 'apad', '-shortest', '-movflags', '+faststart', outPath])
  fs.rmSync(dir, { recursive: true, force: true })
  console.log('OK', outPath, n, 'images')
})()
