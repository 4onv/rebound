import { useEffect, useState, useRef } from 'react'
import { Cloud, CloudOff } from 'lucide-react'
import { endpoint, fingerprint, pull, push, type Pair } from './sync'
import { type Student, today } from './engine'
const storage = 'rebound.sync.v1'
type Clash = NonNullable<Awaited<ReturnType<typeof pull>>>
function read(): Pair | null {
  try {
    return JSON.parse(localStorage.getItem(storage) || 'null')
  } catch {
    return null
  }
}
export function Pairing({
  data,
  show,
  paused,
  receive,
}: {
  data: Student
  show: boolean
  paused: boolean
  receive: (v: Student) => void
}) {
  const [pair, set] = useState(read),
    [host, url] = useState(''),
    [code, key] = useState('')
  const [text, tell] = useState(''),
    [clash, conflict] = useState<Clash>(),
    [busy, working] = useState(false)
  const latest = useRef({ data, paused, pair, clash }),
    inflight = useRef(false)
  latest.current = { data, paused, pair, clash }
  const remember = (v: Pair | null) => {
    if (v) localStorage.setItem(storage, JSON.stringify(v))
    else localStorage.removeItem(storage)
    set(v)
  }
  function choose(r: Clash) {
    remember(r.pair)
    conflict(undefined)
    tell('Up to date')
    receive(
      r.data.day === today() ? r.data : { ...r.data, day: today(), budget: 90 },
    )
  }
  async function run(connect = false, replace?: Pair) {
    const start = latest.current
    if (
      inflight.current ||
      start.paused ||
      (!connect && !start.pair) ||
      (start.clash && !replace)
    )
      return
    if (start.data.demo && !connect) {
      tell('Paused for sample data')
      return
    }
    inflight.current = true
    working(true)
    try {
      const p =
        replace ??
        (connect
          ? {
              host: endpoint(host),
              code: code.trim().toLowerCase(),
              rev: 0,
              hash: '',
            }
          : start.pair!)
      const hash = await fingerprint(start.data)
      const current = () =>
        !latest.current.paused &&
        start.data === latest.current.data &&
        latest.current.pair === start.pair
      const remote = replace ? null : await pull(p)
      if (!current()) return
      if (remote && remote.pair.hash === hash) remember(remote.pair)
      else if (remote && remote.pair.rev > p.rev) {
        if (
          hash !== p.hash &&
          !start.data.demo &&
          (!connect || start.data.tasks.length)
        ) {
          conflict(remote)
          tell('Both plans changed. Choose a copy in Settings.')
          return
        }
        choose(remote)
      } else if (hash !== p.hash) {
        if (start.data.demo)
          throw Error('Start your own plan on the first device before pairing.')
        const saved = await push(p, start.data)
        if (latest.current.pair === start.pair) remember(saved)
      }
      conflict(undefined)
      tell('Up to date')
      key('')
    } catch (e) {
      if (replace) conflict(undefined)
      tell(
        e instanceof TypeError || e instanceof DOMException
          ? 'Can’t reach or unlock the server. Your local copy is safe.'
          : (e as Error).message,
      )
    } finally {
      inflight.current = false
      working(false)
    }
  }
  useEffect(() => {
    if (!pair || paused || clash) return
    const refresh = () => {
      if (!document.hidden) void run()
    }
    const id = setInterval(refresh, 12000),
      soon = setTimeout(refresh, 950)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(soon)
      clearInterval(id)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [!!pair, paused, data, clash])
  if (!show)
    return clash ? (
      <p className="notice" role="alert">
        Two copies changed. Choose which to keep in Settings.
      </p>
    ) : null
  return (
    <details className="sync" open={!!clash || !!pair || !!text}>
      <summary>
        <span>
          <Cloud size={18} /> Device sync
        </span>
        <small>{pair ? 'Connected' : 'Optional'}</small>
      </summary>
      <div className="stack">
        {text && (
          <p className="hint" role="status">
            {text}
          </p>
        )}
        {clash ? (
          <>
            <p>
              Device has {data.tasks.length} tasks. Server has{' '}
              {clash.data.tasks.length}. Picking one replaces the other. Export
              a copy first to keep local edits.
            </p>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => choose(clash)}
            >
              Keep server plan
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => run(false, clash.pair)}
            >
              Keep device plan
            </button>
            <button
              className="quiet"
              onClick={() => {
                conflict(undefined)
                remember(null)
                tell('')
              }}
            >
              Cancel pairing
            </button>
          </>
        ) : pair ? (
          <>
            <p>
              {pair.host} · Revision {pair.rev}. Changes sync while open, except
              during a focus session or while editing. Disconnecting keeps both
              copies.
            </p>
            <button
              disabled={busy || paused}
              className="secondary"
              onClick={() => run()}
            >
              Sync now
            </button>
            <button
              disabled={busy}
              className="quiet"
              onClick={() => {
                remember(null)
                tell('')
                key('')
              }}
            >
              <CloudOff />
              Disconnect
            </button>
          </>
        ) : (
          <>
            <p>
              Use your own Rebound relay. The plan is encrypted on your device
              before transfer. Pairing saves the code locally. Only pair trusted
              devices.
            </p>
            <label>
              Relay address
              <input
                type="url"
                autoComplete="off"
                value={host}
                onChange={(e) => url(e.target.value)}
                placeholder="https://your-server.example"
              />
            </label>
            <label>
              Pairing code
              <input
                type="password"
                autoComplete="off"
                value={code}
                onChange={(e) => key(e.target.value)}
                placeholder="From your private relay"
              />
            </label>
            <button
              disabled={busy || !code || !host || paused}
              className="secondary"
              onClick={() => run(true)}
            >
              {busy ? 'Checking…' : 'Connect devices'}
            </button>
          </>
        )}
      </div>
    </details>
  )
}
