import { createServer } from 'node:http'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import {
  mkdirSync,
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'

export const newKey = () => randomBytes(32).toString('hex')
export function relay(key, dir) {
  if (!/^[\da-f]{64}$/.test(key)) throw Error('Use a random 32-byte hex key')
  const token = createHash('sha256')
    .update('rebound.auth.' + key)
    .digest('hex')
  const equal = (text) => {
    const bytes = Buffer.from(text ?? '')
    return (
      bytes.length === 71 &&
      timingSafeEqual(Buffer.from('Bearer ' + token), bytes)
    )
  }
  const file = dir && join(dir, 'plan.enc')
  if (dir) mkdirSync(dir, { recursive: true, mode: 0o700 })
  let value =
    file && existsSync(file)
      ? JSON.parse(readFileSync(file, 'utf8'))
      : { rev: 0, box: '' }
  return createServer(async (req, res) => {
    const send = (status, body = '') => {
      res.writeHead(status)
      res.end(body)
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, If-Match',
    )
    res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS')
    if (req.url !== '/v1/plan') return send(404)
    if (req.method === 'OPTIONS') return send(204)
    if (!equal(req.headers.authorization)) return send(401)
    if (req.method === 'GET') return send(200, JSON.stringify(value))
    if (req.method !== 'PUT') return send(405)
    try {
      let text = ''
      for await (const chunk of req) {
        text += chunk.toString('ascii')
        if (text.length > 7000000) return send(413)
      }
      if (req.headers['if-match'] !== String(value.rev)) return send(409)
      if (text.length < 40 || !/^[A-Za-z0-9+/]+=*$/.test(text)) return send(400)
      const next = { rev: value.rev + 1, box: text }
      if (file) {
        writeFileSync(file + '.tmp', JSON.stringify(next), { mode: 0o600 })
        renameSync(file + '.tmp', file)
      }
      value = next
      send(200, JSON.stringify({ rev: value.rev }))
    } catch {
      send(500)
    }
  })
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const dir = process.env.REBOUND_DATA || join(homedir(), '.rebound-private')
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const config = join(dir, 'pairing')
  if (!process.env.REBOUND_KEY && !existsSync(config))
    writeFileSync(config, newKey(), { flag: 'wx', mode: 0o600 })
  const key = process.env.REBOUND_KEY || readFileSync(config, 'utf8').trim()
  const host = process.env.REBOUND_BIND || '127.0.0.1'
  const port = Number(process.env.PORT || 8787)
  relay(key, dir).listen(port, host, () => {
    console.log('Rebound private relay on ' + host + ':' + port)
    if (!process.env.REBOUND_KEY)
      console.log('Private pairing code file: ' + config)
  })
}
