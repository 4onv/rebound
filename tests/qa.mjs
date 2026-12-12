import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
const out = 'verification/'
fs.mkdirSync(out, { recursive: true })
const ext = path.resolve('extension')
const chrome =
  process.env.CHROME_BIN ||
  path.join(
    process.env.LOCALAPPDATA || '',
    'ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  )
const browser = await chromium.launchPersistentContext('', {
  executablePath: fs.existsSync(chrome) ? chrome : undefined,
  channel: 'chromium',
  headless: true,
  viewport: { width: 390, height: 844 },
  args: [
    '--disable-extensions-except=' + ext,
    '--load-extension=' + ext,
    '--no-first-run',
  ],
})
const p = await browser.newPage()
p.setDefaultTimeout(15000)
p.on('console', (m) => {
  if (m.type() !== 'debug') console.log(m.type(), m.text().slice(0, 400))
})
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
const shot = async (name) => {
  await p.waitForTimeout(350)
  await p.screenshot({ path: out + name + '.png' })
}
const btn = (name) => p.getByRole('button', { name, exact: true })
const click = async (name) => btn(name).click()
try {
  const sw =
    browser.serviceWorkers()[0] || (await browser.waitForEvent('serviceworker'))
  console.log('Extension loaded', sw.url())
  await p.goto(sw.url().replace('background.js', 'index.html'))
  await p.getByText('Today’s plan').waitFor()
  await p.evaluate(() => document.fonts.ready)
  await shot('plan')
  await p.setViewportSize({ width: 320, height: 680 })
  await shot('narrow')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.getByRole('slider').focus()
  await p.keyboard.press('Home')
  for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowRight')
  assert.equal(await p.getByRole('slider').inputValue(), '30')
  await shot('short')
  await click('Start focus')
  await click('Pause')
  await shot('focus')
  await p.reload()
  await p.locator('.resume').click()
  await btn('Resume').waitFor()
  await click('Mark task done')
  await click('Progress')
  await shot('progress')
  await click('Plan')
  await click('Start my plan')
  await click('Add my assignments')
  await p
    .locator('textarea')
    .fill(
      'Algebra: Review quadratic equations, 15 min\nAlgebra: Quadratic equations worksheet due tomorrow, 30 min\nEnglish: Draft essay due Friday 5pm, 40 min',
    )
  await click('Find assignments')
  await btn('Add 3 tasks to plan').waitFor({ timeout: 80000 })
  await shot('review')
  console.log('review', await p.locator('dialog').innerText())
  assert.match(await p.locator('dialog').innerText(), /MiniLM/)
  await click('Add 3 tasks to plan')
  await p.reload()
  await click('Tasks')
  await shot('tasks')
  assert.match(
    await p.locator('main').innerText(),
    /Quadratic equations worksheet/,
  )
  await click('Add')
  const png = await sharp(
    Buffer.from(
      '<svg width="960" height="180" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/><text x="35" y="80" font-size="46" font-family="Arial">History: Chapter 7 quiz due tomorrow</text></svg>',
    ),
  )
    .png()
    .toBuffer()
  await p
    .locator('dialog input[type=file]')
    .first()
    .setInputFiles({ name: 'quiz.png', mimeType: 'image/png', buffer: png })
  await p.waitForFunction(
    () => document.querySelector('textarea')?.value.includes('History'),
    null,
    { timeout: 30000 },
  )
  console.log('OCR', await p.locator('textarea').inputValue())
  const pdfPage = await browser.newPage()
  await pdfPage.setContent('<p>Algebra: Practice worksheet, 25 min</p>')
  const pdf = await pdfPage.pdf()
  await pdfPage.close()
  await p.locator('dialog input[type=file]').first().setInputFiles({
    name: 'assignment.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  })
  await p.waitForFunction(
    () => document.querySelector('textarea')?.value.includes('Algebra'),
    null,
    { timeout: 20000 },
  )
  console.log('PDF', await p.locator('textarea').inputValue())
  await click('Close')
  await click('Settings')
  const download = p.waitForEvent('download')
  await click('Export plan')
  const data = JSON.parse(
    fs.readFileSync(await (await download).path(), 'utf8'),
  )
  assert.equal(data.tasks.length, 3)
  await click('Clear this plan')
  await click('Replace plan')
  await click('Settings')
  await p.locator('input[type=file]').setInputFiles({
    name: 'tasks.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  await click('Replace plan')
  await click('Tasks')
  assert.match(await p.locator('main').innerText(), /Draft essay/)
  await click('Add')
  await click('Add one task manually')
  await p.getByPlaceholder('e.g. Review parabolas').fill('Gather lab data')
  await p
    .getByPlaceholder('e.g. Measurements from lab partner')
    .fill('Copy from Maria')
  await click('Save task')
  await click('Tasks')
  await p.getByText('Gather lab data', { exact: true }).click()
  await click('I have what I need')
  await p.getByText('Gather lab data', { exact: true }).click()
  await p.getByText('Draft a teacher message').click()
  await p.getByLabel('Teacher message').waitFor()
  assert.match(
    await p.getByLabel('Teacher message').inputValue(),
    /Gather lab data/,
  )
  await click('Mark done')
  await p.getByRole('button', { name: 'Done 1' }).click()
  assert.match(await p.locator('main').innerText(), /Gather lab data/)
  await click('Progress')
  await click('2h')
  await shot('forecast')
  console.log('All browser checks passed')
} catch (e) {
  await shot('failure')
  console.log((await p.locator('body').innerText()).slice(0, 1200))
  throw e
} finally {
  await browser.close()
}
