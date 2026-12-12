import fs from 'node:fs'
import path from 'node:path'
const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'))
const parts = [
  'Rebound | Third-party notices\n\nThe on-device MiniLM model and vocabulary are from https://huggingface.co/Xenova/all-MiniLM-L6-v2 at 751bff37182d3f1213fa05d7196b954e230abad9, under Apache-2.0. The Tesseract English trained data is distributed under Apache-2.0. See the Apache license below.',
]
for (const [folder, item] of Object.entries(lock.packages)) {
  if (!folder || item.dev || !fs.existsSync(folder)) continue
  const names = fs
    .readdirSync(folder)
    .filter((n) => /^(license|licence|copying|notice|ofl)(\..*)?$/i.test(n))
  const texts = names
    .filter((n) => fs.statSync(path.join(folder, n)).isFile())
    .map((n) => fs.readFileSync(path.join(folder, n), 'utf8'))
  parts.push(
    [
      folder.split('node_modules/').pop() +
        ' ' +
        item.version +
        (item.license ? ' | ' + item.license : ''),
      ...texts,
    ].join('\n\n'),
  )
}
fs.writeFileSync(
  'THIRD-PARTY.txt',
  parts.join('\n\n---------------------------------\n\n'),
)
for (const folder of ['public', 'extension', 'release']) {
  fs.mkdirSync(folder, { recursive: true })
  fs.copyFileSync('THIRD-PARTY.txt', folder + '/THIRD-PARTY.txt')
}
