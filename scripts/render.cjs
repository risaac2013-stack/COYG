// Génère un visuel PNG à partir d'un fichier de données JSON.
// Usage : node scripts/render.cjs contenus/<dossier>/compo.json contenus/<dossier>/compo.png
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const [, , input, output] = process.argv
const data = JSON.parse(fs.readFileSync(input, 'utf8'))
const logo = fs.readFileSync(path.join(__dirname, '..', 'public', 'logo.webp')).toString('base64')
data.logo = `data:image/webp;base64,${logo}`
const size = data.type === 'compo' ? { width: 1080, height: 1350 } : { width: 1080, height: 1920 }
const d = Buffer.from(unescape(encodeURIComponent(JSON.stringify(data))), 'binary').toString('base64')

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 })
  await page.goto('file://' + path.join(__dirname, '..', 'visuels', 'template.html') + '?d=' + encodeURIComponent(d))
  await page.waitForSelector('body[data-ready="1"]', { timeout: 15000 })
  await page.screenshot({ path: output })
  await browser.close()
  console.log('OK', output)
})()
