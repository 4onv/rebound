import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import sharp from 'sharp'
const dest = 'public/runtime/'
fs.mkdirSync(dest, { recursive: true })
for (const [name, hash] of Object.entries({
  'onnx/model_quantized.onnx':
    'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1',
  'vocab.txt':
    '07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3',
})) {
  const file = dest + name.split('/').pop()
  if (!fs.existsSync(file))
    execFileSync('curl', [
      '-fsSL',
      '--retry',
      '2',
      'https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/' +
        name,
      '-o',
      file,
    ])
  if (createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== hash)
    throw Error('Invalid MiniLM asset: ' + file)
}
for (const path of [
  'tesseract.js/dist/worker.min.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js',
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  ...[
    'ort.wasm.min.mjs',
    'ort-wasm-simd-threaded.mjs',
    'ort-wasm-simd-threaded.wasm',
  ].map((n) => 'onnxruntime-web/dist/' + n),
])
  fs.copyFileSync('node_modules/' + path, dest + path.split('/').pop())
const icon = (size, round = 0, scale = 1) =>
  sharp(
    Buffer.from(
      '<svg viewBox="0 0 100 100" width="1024" height="1024" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" rx="' +
        round +
        '" fill="#6042ca"/><g transform="translate(50 50) scale(' +
        scale +
        ') translate(-50 -50)"><path d="M16 57Q30 20 44 62Q49 77 54 59L68 26" fill="none" stroke="white" stroke-width="10" stroke-linecap="round"/><circle cx="78" cy="58" r="10" fill="#ffce73"/></g></svg>',
    ),
  )
    .resize(size, size)
    .png()
for (const n of [16, 32, 48, 128])
  await icon(n, 24).toFile('public/icon' + n + '.png')
const res = 'android/app/src/main/res/'
for (const [f, n] of Object.entries({
  mdpi: 48,
  hdpi: 72,
  xhdpi: 96,
  xxhdpi: 144,
  xxxhdpi: 192,
})) {
  const p = res + 'mipmap-' + f + '/'
  if (fs.existsSync(p)) {
    await icon(n, 19).toFile(p + 'ic_launcher.png')
    await icon(n, 50).toFile(p + 'ic_launcher_round.png')
    await icon(n * 2.25, 0, 0.65).toFile(p + 'ic_launcher_foreground.png')
  }
}
const splash = async (file, n, m) => {
  const i = await icon(Math.floor(Math.min(n, m) * 0.22), 24).toBuffer()
  await sharp({
    create: { width: n, height: m, channels: 3, background: '#f9f8f5' },
  })
    .composite([{ input: i }])
    .png()
    .toFile(file)
}
if (fs.existsSync(res))
  for (const dir of fs.readdirSync(res)) {
    const path = res + dir + '/splash.png'
    if (fs.existsSync(path)) {
      const { width, height } = await sharp(path).metadata()
      await splash(path, width, height)
    }
  }
const ios = 'ios/App/App/Assets.xcassets/'
if (fs.existsSync(ios)) {
  await icon(1024)
    .flatten()
    .toFile(ios + 'AppIcon.appiconset/AppIcon-512@2x.png')
  for (const f of fs.readdirSync(ios + 'Splash.imageset'))
    if (f.endsWith('.png'))
      await splash(ios + 'Splash.imageset/' + f, 2732, 2732)
}
