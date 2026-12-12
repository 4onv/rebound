import fs from 'node:fs'
// Remove only obsolete Vite outputs, leaving any unrelated files alone.
if (fs.existsSync('extension/assets')) {
  for (const f of fs.readdirSync('extension/assets')) {
    if (
      /^[\w.-]+-[\w-]{8}\.(js|mjs|woff2|css)$/.test(f) &&
      !fs.existsSync('dist/assets/' + f)
    )
      fs.unlinkSync('extension/assets/' + f)
  }
}
fs.cpSync('dist', 'extension', { recursive: true, force: true })
fs.copyFileSync('scripts/background.js', 'extension/background.js')
const manifest = {
  manifest_version: 3,
  name: 'Rebound — Catch up after class',
  version: '1.1.0',
  minimum_chrome_version: '116',
  description:
    'Build a realistic catch-up plan from missed assignments, screenshots and selected classwork.',
  action: { default_title: 'Open Rebound' },
  background: { service_worker: 'background.js' },
  side_panel: { default_path: 'index.html' },
  permissions: ['sidePanel', 'contextMenus', 'storage', 'activeTab'],
  icons: Object.fromEntries(
    [16, 32, 48, 128].map((n) => [n, 'icon' + n + '.png']),
  ),
  content_security_policy: {
    extension_pages:
      "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'; worker-src 'self'",
  },
}
fs.writeFileSync('extension/manifest.json', JSON.stringify(manifest, null, 2))
