import { useState, useEffect, useRef } from 'react'
import {
  Camera,
  FileUp,
  ScanText,
  Plus,
  Check,
  X,
  ChevronDown,
  Sparkles,
  Monitor,
} from 'lucide-react'
import { make, type Task } from './engine'
import { Fields } from './Editor'
import { readFile, parseText, propose, llmText } from './intake'
export const chromeApi = (globalThis as any).chrome
export const extension = !!chromeApi?.runtime?.id
export function Intake({
  add,
  manual,
  existing,
  capture,
}: {
  add: (items: Task[]) => void
  manual: (t: Task) => void
  existing: Task[]
  capture: string
}) {
  const [text, set] = useState(capture),
    [items, review] = useState<Task[]>([]),
    [busy, status] = useState(''),
    [error, warn] = useState(''),
    [engine, model] = useState(''),
    [ai, enable] = useState(false)
  const upload = useRef<HTMLInputElement>(null),
    photo = useRef<HTMLInputElement>(null)
  useEffect(() => {
    ;(globalThis as any).LanguageModel?.availability()
      .then((s: string) => enable(s === 'available'))
      .catch(() => {})
  }, [])
  async function files(list: File[]) {
    warn('')
    try {
      for (const f of list) {
        status('Reading ' + f.name)
        const extracted = await readFile(f, status)
        if (!extracted.trim())
          throw Error(
            'No readable text. Try a clearer image or paste the assignment.',
          )
        set((v) => (v + '\n' + extracted.trim()).trim())
      }
    } catch (e) {
      warn((e as Error).message)
    } finally {
      status('')
    }
  }
  async function screen() {
    try {
      const src = await chromeApi.tabs.captureVisibleTab(undefined, {
        format: 'png',
      })
      const img = await (await fetch(src)).blob()
      await files([new File([img], 'classwork.png', { type: 'image/png' })])
    } catch {
      warn(
        'Click the Rebound toolbar icon on your class page first, or upload a screenshot.',
      )
    }
  }
  async function run(llm = false) {
    warn('')
    status('Finding assignments…')
    try {
      const parsed = llm ? await llmText(text) : parseText(text)
      if (!parsed.length) throw Error('Add at least one assignment.')
      status('Checking connections on this device…')
      const { result, engine } = await propose(parsed, existing)
      model((llm ? 'Chrome AI + ' : '') + engine)
      review(result)
    } catch (e) {
      warn((e as Error).message)
    } finally {
      status('')
    }
  }
  if (items.length)
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          add(items)
        }}
      >
        <p className="hint">
          {engine} · Check every date, estimate and suggested prerequisite.
          Leave accepted suggestions checked.
        </p>
        {items.map((t, i) => (
          <div className="candidate" key={t.id}>
            <details>
              <summary>
                <div>
                  <strong>{t.title || 'Untitled'}</strong>
                  <p>
                    {t.due.replace('T', ' ') || 'No date'} · {t.minutes} min
                  </p>
                  {existing.some(
                    (x) => x.title.toLowerCase() === t.title.toLowerCase(),
                  ) && <small>Possible duplicate</small>}
                  {t.requires.length > 0 && (
                    <small>
                      After{' '}
                      {[...items, ...existing]
                        .filter((x) => t.requires.includes(x.id))
                        .map((x) => x.title)
                        .join(', ')}
                    </small>
                  )}
                </div>
                <ChevronDown size={18} />
              </summary>
              <div className="stack">
                <Fields
                  t={t}
                  all={[...items, ...existing]}
                  patch={(p) =>
                    review(items.map((x, j) => (i === j ? { ...t, ...p } : x)))
                  }
                />
              </div>
            </details>
            <button
              type="button"
              className="icon"
              aria-label={'Remove ' + t.title}
              onClick={() =>
                review(
                  items
                    .filter((x) => x.id !== t.id)
                    .map((x) => ({
                      ...x,
                      requires: x.requires.filter((id) => id !== t.id),
                    })),
                )
              }
            >
              <X size={16} />
            </button>
          </div>
        ))}
        <button
          className="primary"
          disabled={items.some((t) => !t.title.trim())}
        >
          <Check />
          Add {items.length} {items.length === 1 ? 'task' : 'tasks'} to plan
        </button>
        <button type="button" className="quiet" onClick={() => review([])}>
          Back to text
        </button>
      </form>
    )
  return (
    <div className="stack">
      <button
        className="secondary"
        onClick={() => manual(make())}
        disabled={!!busy}
      >
        <Plus />
        Add one task manually
      </button>
      <div className="pair">
        <button
          className="upload"
          disabled={!!busy}
          onClick={() => upload.current?.click()}
        >
          <FileUp />
          Image, PDF or text
        </button>
        <button
          className="upload"
          disabled={!!busy}
          onClick={extension ? screen : () => photo.current?.click()}
        >
          {extension ? (
            <>
              <Monitor />
              Capture tab
            </>
          ) : (
            <>
              <Camera />
              Take a photo
            </>
          )}
        </button>
      </div>
      <input
        hidden
        type="file"
        ref={upload}
        multiple
        accept="image/*,.pdf,.txt"
        onChange={(e) => {
          files(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      <input
        hidden
        type="file"
        ref={photo}
        accept="image/*"
        capture="environment"
        onChange={(e) => files(Array.from(e.target.files ?? []))}
      />
      <label>
        Classwork <small>One per line</small>
        <textarea
          disabled={!!busy}
          value={text}
          onChange={(e) => set(e.target.value)}
          rows={6}
          placeholder={
            'History: Chapter 7 quiz due today 5pm, 15 min\nMath: Review quadratic equations, 20 min\nMath: Quadratic equations worksheet due tomorrow, 35 min'
          }
        />
      </label>
      {extension && (
        <p>
          Or highlight text on a class page, right-click and choose “Add
          selection to Rebound”.
        </p>
      )}
      {busy && (
        <div className="hint" role="status">
          {busy}
        </div>
      )}
      {error && (
        <div className="notice" role="alert">
          {error}
        </div>
      )}
      <button
        className="primary"
        disabled={!!busy || !text.trim()}
        onClick={() => run()}
      >
        <ScanText />
        Find assignments
      </button>
      {ai && (
        <button
          className="secondary"
          disabled={!!busy || !text.trim()}
          onClick={() => run(true)}
        >
          <Sparkles />
          Extract with Chrome AI
        </button>
      )}
      <p>
        Files are read locally. Only reviewed tasks and source lines are saved.
        Sync is optional.
      </p>
    </div>
  )
}
