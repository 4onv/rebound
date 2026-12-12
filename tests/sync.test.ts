import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { relay, newKey } from '../scripts/sync-server.mjs'
import { endpoint, push, pull } from '../src/sync'
import { initial, make } from '../src/engine'
test('two clients, ciphertext storage, stale write, wrong key and restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rebound-test-')),
    code = newKey()
  const app = relay(code, dir).listen(0, '127.0.0.1')
  await once(app, 'listening')
  const p = {
    host: 'http://127.0.0.1:' + app.address().port,
    code,
    hash: '',
    rev: 0,
  }
  const a = { ...initial(), tasks: [make('Private chemistry notes')] }
  try {
    assert.equal(await pull(p), null)
    const first = await push(p, a)
    const b = await pull(p)
    assert.deepEqual(a, b?.data)
    assert.ok(
      !readFileSync(join(dir, 'plan.enc'), 'utf8').includes('chemistry'),
    )
    await push(first, { ...a, budget: 50 })
    await assert.rejects(push(b!.pair, a), /another device/)
    await assert.rejects(pull({ ...p, code: newKey() }), /pairing/)
    assert.throws(() => endpoint('http://example.org'))
  } finally {
    app.close()
  }
  const second = relay(code, dir).listen(0, '127.0.0.1')
  await once(second, 'listening')
  try {
    assert.equal(
      (await pull({ ...p, host: 'http://127.0.0.1:' + second.address().port }))
        ?.data.budget,
      50,
    )
  } finally {
    second.close()
  }
})
