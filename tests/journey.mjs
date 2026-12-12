import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { newKey, relay } from '../scripts/sync-server.mjs'
import { once } from 'node:events'
import { createServer } from 'node:http'
const dir = 'verification/journey'
fs.mkdirSync(dir, { recursive: true })
const root = path.resolve('android/app/src/main/assets/public')
const code = newKey()
const server = relay(code).listen(0, '127.0.0.1')
await once(server, 'listening')
const host = 'http://127.0.0.1:' + server.address().port
// Serve only the test bundle on loopback. Real loopback sockets let Chromium
// correctly classify both origins as local, unlike an intercepted https page.
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
}
const fixture = createServer((req, res) => {
  if (req.url === '/favicon.ico') {
    res.writeHead(204)
    res.end()
    return
  }
  const file = path.resolve(root, '.' + new URL(req.url, host).pathname)
  if (
    !file.startsWith(root + path.sep) ||
    !fs.existsSync(file) ||
    !fs.statSync(file).isFile()
  ) {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, {
    'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream',
  })
  fs.createReadStream(file).pipe(res)
}).listen(0, '127.0.0.1')
await once(fixture, 'listening')
const ext = path.resolve('extension')
const chrome =
  process.env.CHROME_BIN ||
  path.join(
    process.env.LOCALAPPDATA || '',
    'ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  )
const context = await chromium.launchPersistentContext('', {
  executablePath: fs.existsSync(chrome) ? chrome : undefined,
  channel: 'chromium',
  headless: true,
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1.5,
  timezoneId: 'America/Chicago',
  hasTouch: true,
  args: [
    '--disable-extensions-except=' + ext,
    '--load-extension=' + ext,
    '--no-first-run',
  ],
})
const desktop = await context.newPage(),
  mobile = await context.newPage()
let page = desktop
const errors = []
for (const p of [desktop, mobile]) {
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(65000)
  p.on('console', (m) => {
    if (m.type() === 'error')
      console.log('client error', m.text().slice(0, 210))
  })
  p.on('requestfailed', (r) =>
    console.log('failure', r.url().slice(0, 90), r.failure()?.errorText),
  )
  p.on('response', (r) => {
    if (r.url().endsWith('/v1/plan'))
      console.log('relay', p === desktop ? 'extension' : 'phone', r.status())
  })
  await p.clock.setFixedTime(new Date('2026-12-11T21:00:00Z'))
}
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const shot = async (name) => {
  await page.mouse.move(0, 0)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(420)
  await page.screenshot({
    path: dir + '/' + name + '.png',
    animations: 'disabled',
  })
  console.log(name)
}
const pair = async () => {
  await click('Settings')
  await page.locator('summary').filter({ hasText: 'Device sync' }).click()
  await page.getByLabel('Relay address').fill(host)
  await page.getByLabel('Pairing code').fill(code)
  await click('Connect devices')
  await page
    .getByText('Up to date', { exact: true })
    .waitFor({ timeout: 30000 })
    .catch(async (e) => {
      console.log('Pair message:', await page.locator('.sync').innerText())
      throw e
    })
}
try {
  const sw =
    context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'))
  await desktop.goto(sw.url().replace('background.js', 'index.html'))
  await page.getByText('Today’s plan').waitFor()
  await shot('01-plan')
  await click('Start my plan')
  await shot('02-away')
  await click('Add my assignments')
  const text =
    'History: Chapter 7 quiz due today at 3:22 pm, 15 min\nAlgebra: Review quadratic equations, 20 min\nAlgebra: Quadratic equations worksheet due tomorrow, 30 min\nChemistry: Lab report due tomorrow, 45 min · requires measurements from lab partner\nEnglish: Essay outline due Monday, 25 min'
  await page.locator('textarea').fill(text)
  await page.locator('textarea').evaluate((el) => {
    el.blur()
    el.scrollTop = 0
  })
  await shot('03-import')
  await click('Find assignments')
  await button('Add 5 tasks to plan').waitFor({ timeout: 100000 })
  assert.match(
    await page.locator('dialog').innerText(),
    /After Review quadratic equations/,
  )
  await shot('04-review')
  await click('Add 5 tasks to plan')
  await page.locator('.toast').waitFor({ state: 'hidden' })
  await shot('05-order')
  await page.getByRole('slider').focus()
  await page.keyboard.press('Home')
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
  await page.getByRole('slider').blur()
  await shot('06-shorten')
  await page.locator('.checkPlan').click()
  assert.match(await page.locator('dialog').innerText(), /past the deadline/)
  await shot('07-compare')
  await click('Close')
  await pair()
  console.log('Encrypted plan sent')
  await mobile.goto(
    'http://127.0.0.1:' + fixture.address().port + '/index.html',
  )
  page = mobile
  await pair()
  await page.locator('.toast').waitFor({ state: 'hidden' })
  await click('Plan')
  await page.getByText('Today’s plan').waitFor()
  assert.equal(await page.getByRole('slider').inputValue(), '30')
  await shot('08-paired')
  await click('Start focus')
  await shot('09-focus')
  // Advance the fixture clock instead of waiting fifteen real minutes.
  await mobile.clock.setFixedTime(new Date('2026-12-11T21:15:00Z'))
  await desktop.clock.setFixedTime(new Date('2026-12-11T21:15:00Z'))
  await page.getByText('00:00', { exact: true }).waitFor()
  await click('Mark task done')
  await page.locator('.toast').waitFor({ state: 'hidden' })
  assert.equal(await page.getByRole('slider').inputValue(), '15')
  await shot('10-finish')
  await desktop.bringToFront()
  await desktop.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem('rebound.v1'))?.tasks.some((t) => t.done),
    null,
    { timeout: 45000 },
  )
  await desktop.getByRole('button', { name: 'Tasks', exact: true }).click()
  await desktop.getByRole('button', { name: 'Done 1' }).waitFor()
  console.log('Completion propagated back to desktop')
  await mobile.bringToFront()
  await click('Tasks')
  await page.locator('.segments button').filter({ hasText: 'Blocked' }).click()
  await shot('11-blocked')
  await page.getByText('Lab report', { exact: true }).click()
  await page.getByText('Draft a teacher message').click()
  await shot('12-draft')
  await click('I have what I need')
  await click('Progress')
  await click('30 min')
  await page.locator('.toast').waitFor({ state: 'hidden' })
  await shot('13-forecast')
  await click('2h')
  await shot('14-faster')
  await click('Plan')
  await shot('15-final')
  assert.deepEqual(errors, [])
  console.log('Paired extension / Android bundle workflow passed')
} finally {
  server.close()
  fixture.close()
  await context.close()
}
