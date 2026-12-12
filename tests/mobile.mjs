import { chromium } from 'playwright'
import path from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const bundled = path.resolve('android/app/src/main/assets/public')
const executablePath =
  process.env.CHROME_BIN ||
  path.join(
    process.env.LOCALAPPDATA || '',
    'ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  )
const browser = await chromium.launch({
  executablePath: fs.existsSync(executablePath) ? executablePath : undefined,
  headless: true,
})
fs.mkdirSync('verification', { recursive: true })
try {
  const p = await browser.newPage({
    viewport: { width: 393, height: 852 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('https://localhost/**', (route) => {
    const file = path.resolve(
      bundled,
      '.' + decodeURIComponent(new URL(route.request().url()).pathname),
    )
    if (!file.startsWith(bundled + path.sep) || !fs.existsSync(file))
      return route.abort()
    return route.fulfill({
      path: file,
      ...(file.endsWith('.mjs') ? { contentType: 'text/javascript' } : {}),
    })
  })
  await p.goto('https://localhost/index.html')
  const tap = (name) => p.getByRole('button', { name, exact: true }).tap()
  const shot = async (n) => {
    await p.waitForTimeout(400)
    await p.screenshot({ path: 'verification/' + n + '.png' })
  }
  await p.getByText('Today’s plan').waitFor()
  await p.evaluate(() => document.fonts.ready)
  await shot('mobile')
  await tap('Start my plan')
  await tap('Low')
  await tap('Add my assignments')
  await p.getByText('Take a photo').waitFor()
  await shot('intake')
  await p
    .locator('textarea')
    .fill(
      'Algebra: Review graphing\nAlgebra: Graphing worksheet due tomorrow, 20 min',
    )
  await tap('Find assignments')
  await p
    .getByRole('button', { name: 'Add 2 tasks to plan' })
    .waitFor({ timeout: 60000 })
  assert.match(await p.locator('dialog').innerText(), /MiniLM/)
  await tap('Add 2 tasks to plan')
  await tap('Tasks')
  await tap('Plan')
  for (const width of [300, 320, 360, 430, 540]) {
    await p.setViewportSize({ width, height: 800 })
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    )
  }
  assert.deepEqual(errors, [])
  console.log(
    'Packaged Android UI, touch input, offline embeddings and five viewport widths passed',
  )
} finally {
  await browser.close()
}
