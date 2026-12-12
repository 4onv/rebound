import { validate, type Student } from './engine'
const enc = new TextEncoder()
export type Pair = { host: string; code: string; rev: number; hash: string }
export function endpoint(input: string) {
  const url = new URL(input.trim())
  if (
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    !(
      url.protocol === 'https:' ||
      (url.protocol === 'http:' &&
        ['127.0.0.1', 'localhost'].includes(url.hostname))
    )
  )
    throw Error('Use an HTTPS server address or a loopback test server.')
  return url.origin
}
const digest = async (data: string) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(data))),
    (n) => n.toString(16).padStart(2, '0'),
  ).join('')
export const fingerprint = (s: Student) => digest(JSON.stringify(s))
const cryptoKey = async (code: string) =>
  crypto.subtle.importKey(
    'raw',
    await crypto.subtle.digest('SHA-256', enc.encode('rebound.box.' + code)),
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt'],
  )
async function request(p: Pair, body?: string) {
  if (!/^[a-f0-9]{64}$/.test(p.code))
    throw Error('Check the 64-character pairing code.')
  const controller = new AbortController()
  const t = setTimeout(() => controller.abort(), 12000)
  try {
    const r = await fetch(endpoint(p.host) + '/v1/plan', {
      method: body ? 'PUT' : 'GET',
      headers: {
        Authorization: 'Bearer ' + (await digest('rebound.auth.' + p.code)),
        ...(body ? { 'If-Match': String(p.rev) } : {}),
      },
      redirect: 'error',
      cache: 'no-store',
      credentials: 'omit',
      body,
      signal: controller.signal,
    })
    if (!r.ok)
      throw Error(
        r.status === 409
          ? 'Plan changed on another device. Rechecking…'
          : r.status === 401
            ? 'Check the server and pairing code.'
            : r.status === 413
              ? 'Plan too large to sync.'
              : 'Sync unavailable. Changes saved locally.',
      )
    const obj = await r.json()
    if (!Number.isSafeInteger(obj.rev) || obj.rev < p.rev)
      throw Error('Outdated server copy. Check your relay.')
    return obj
  } finally {
    clearTimeout(t)
  }
}
const params = (iv: Uint8Array<ArrayBuffer>, rev: number) => ({
  name: 'AES-GCM',
  iv,
  additionalData: enc.encode('Rebound.v1.' + rev),
})
export async function push(p: Pair, s: Student) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const box = new Uint8Array(
    await crypto.subtle.encrypt(
      params(iv, p.rev + 1),
      await cryptoKey(p.code),
      enc.encode(JSON.stringify(validate(s))),
    ),
  )
  let data = String.fromCharCode(...iv)
  for (let i = 0; i < box.length; i += 16384)
    data += String.fromCharCode(...box.subarray(i, i + 16384))
  const { rev } = await request(p, btoa(data))
  if (rev !== p.rev + 1) throw Error('Unexpected sync version.')
  return { ...p, rev, hash: await fingerprint(s) }
}
export async function pull(p: Pair) {
  const { rev, box } = await request(p)
  if (!rev) return null
  if (typeof box !== 'string' || box.length > 7000000)
    throw Error('Check your relay.')
  const raw = Uint8Array.from(atob(box), (x) => x.charCodeAt(0))
  const bytes = await crypto.subtle.decrypt(
    params(raw.slice(0, 12), rev),
    await cryptoKey(p.code),
    raw.slice(12),
  )
  const data = validate(JSON.parse(new TextDecoder().decode(bytes)))
  return { data, pair: { ...p, rev, hash: await fingerprint(data) } }
}
