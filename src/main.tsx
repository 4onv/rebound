import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ListChecks,
  SunMedium,
  Settings2,
  Plus,
  ChevronRight,
  ArrowUpRight,
  X,
  Play,
  Pause,
  Check,
  ChartNoAxesColumn,
  BookOpen,
  FlaskConical,
  Calculator,
  PenLine,
  Leaf,
  Library,
  Clock3,
  LockKeyhole,
  ClipboardCheck,
  Coffee,
  SlidersHorizontal,
  RotateCcw,
  Download,
  Upload,
  TimerReset,
  ArrowRight,
  CalendarDays,
} from 'lucide-react'
import { load, persist, backup } from './storage'
import {
  initial,
  plan,
  validate,
  blockers,
  remaining,
  datePlus,
  duration,
  today,
  clock,
  dueText,
  type Task,
  type Student,
  type Slot,
} from './engine'
import { Intake, chromeApi, extension } from './Import'
import { Editor } from './Editor'
import { Trail, Mark } from './Trail'
import { Outlook } from './Outlook'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/dm-sans'
import './style.css'
import './extra.css'
import { Decision } from './Decision'
import { Pairing } from './Pairing'

const moods = ['Low', 'Steady', 'High']
type Page = 'Plan' | 'Tasks' | 'Progress' | 'Settings'
type Modal =
  | 'import'
  | 'task'
  | 'focus'
  | 'setup'
  | 'pace'
  | 'restore'
  | 'reset'
  | 'decision'
  | 'pause'
  | 'demo'
  | 'rest'
  | ''
const tabs = [
  ['Plan', SunMedium],
  ['Tasks', ListChecks],
  ['Add', Plus],
  ['Progress', ChartNoAxesColumn],
  ['Settings', Settings2],
] as const
const time = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, '0') +
  ':' +
  String(n % 60).padStart(2, '0')
function Subject({ course }: { course: string }) {
  const [Icon, style] = (
    /math|algebra|geometry/i.test(course)
      ? [Calculator, 'purple']
      : /chem|physics|science/i.test(course)
        ? [FlaskConical, 'green']
        : /history|social/i.test(course)
          ? [Library, 'peach']
          : /bio/i.test(course)
            ? [Leaf, 'green']
            : /english|essay/i.test(course)
              ? [PenLine, 'pink']
              : [BookOpen, 'blue']
  ) as [typeof Leaf, string]
  return (
    <span className={'subject ' + style}>
      <Icon size={20} />
    </span>
  )
}
function Sheet({
  heading,
  close,
  children,
}: {
  heading: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    d.focus()
    return () => d.close()
  }, [])
  return (
    <dialog
      aria-label={heading}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <div className="sheetHead">
          <h3>{heading}</h3>
          <button className="icon" aria-label="Close" onClick={close}>
            <X size={21} />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
function Tempo({ s, set }: { s: Student; set: (s: Student) => void }) {
  return (
    <div className="stack">
      <h4>How’s your energy?</h4>
      <div className="segments">
        {moods.map((v, i) => (
          <button
            key={v}
            aria-pressed={s.energy === i}
            onClick={() => set({ ...s, energy: i as Student['energy'] })}
          >
            {v}
          </button>
        ))}
      </div>
      <p>
        Take a 5-minute break after {[20, 40, 60][s.energy]} minutes of focus.
        Breaks count toward your available time.
      </p>
      <Budget s={s} update={(budget) => set({ ...s, budget })} />
    </div>
  )
}
function Budget({ s, update }: { s: Student; update: (v: number) => void }) {
  return (
    <div className="budget">
      <div className="between">
        <b>
          <Clock3 size={17} />
          Time available
        </b>
        <output>{duration(s.budget)}</output>
      </div>
      <input
        aria-label="Time available"
        type="range"
        min="0"
        max={Math.max(240, s.budget)}
        step={s.budget % 5 ? 1 : 5}
        value={s.budget}
        onChange={(e) => update(Number(e.target.value))}
        style={{
          background:
            'linear-gradient(to right,var(--iris) ' +
            (s.budget / Math.max(240, s.budget)) * 100 +
            '%,#e6e3ed 0)',
        }}
      />
    </div>
  )
}
function App({ seed }: { seed: Student }) {
  const [s, set] = useState(seed),
    [page, navigate] = useState<Page>('Plan'),
    [modal, show] = useState<Modal>('')
  const [entry, select] = useState<Task>(),
    [draft, change] = useState(s),
    [filter, choose] = useState('Open'),
    [notice, tell] = useState(''),
    [error, warn] = useState('')
  const [undo, remember] = useState<Student>(),
    [now, tick] = useState(Date.now()),
    [captured, capture] = useState('')
  type Focus = { slot: Slot; until: number; paused?: number }
  const [focus, session] = useState<Focus | undefined>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('focus.v1') || 'null')
      if (!saved || saved.day !== today()) return
      const task = seed.tasks.find((t) => t.id === saved.id && !t.done)
      if (saved.id && !task) return
      return {
        slot: {
          task,
          minutes: saved.minutes,
          start: saved.start,
          reason: saved.reason,
        },
        until: saved.until,
        paused: saved.paused,
      }
    } catch {
      return
    }
  })
  useEffect(() => {
    if (focus)
      localStorage.setItem(
        'focus.v1',
        JSON.stringify({
          day: today(),
          id: focus.slot.task?.id,
          minutes: focus.slot.minutes,
          start: focus.slot.start,
          reason: focus.slot.reason,
          until: focus.until,
          paused: focus.paused,
        }),
      )
    else localStorage.removeItem('focus.v1')
  }, [focus])
  const [sample, preview] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const previous = useRef(s)
  const saving = useRef(Promise.resolve())
  const latest = useRef({ s, modal })
  latest.current = { s, modal }
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), focus ? 500 : 15000)
    return () => clearInterval(timer)
  }, [!!focus])
  useEffect(() => {
    if (s.day !== today()) {
      set({ ...s, day: today(), budget: 90 })
      session(undefined)
    }
  }, [now])
  useEffect(() => {
    if (previous.current === s) return
    previous.current = s
    saving.current = saving.current
      .then(() => persist(s))
      .catch(() =>
        warn('Could not save on this device. Export a copy before closing.'),
      )
  }, [s])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => {
      tell('')
      remember(undefined)
    }, 4700)
    return () => clearTimeout(t)
  }, [notice, s])
  useEffect(() => {
    if (!extension) return
    const collect = async () => {
      const { capture: value } = await chromeApi.storage.session.get('capture')
      if (value && latest.current.modal === '') {
        await chromeApi.storage.session.remove('capture')
        capture(value)
        show('import')
      }
    }
    collect()
    const listener = (delta: any) => {
      if (delta.capture?.newValue) collect()
    }
    chromeApi.storage.onChanged.addListener(listener)
    return () => chromeApi.storage.onChanged.removeListener(listener)
  }, [modal])
  const { slots, warnings, left } = plan(s, now)
  const active = s.tasks.filter((t) => !t.done),
    done = s.tasks.filter((t) => t.done)
  const held = active.filter(
    (t) => blockers(t, s.tasks, now).length || warnings.has(t.id),
  )
  const first = slots[0],
    next = first?.task
  const open = (t: Task) => {
    select(t)
    show('task')
  }
  const close = () => {
    show('')
    warn('')
    capture('')
  }
  const go = (v: Page) => {
    navigate(v)
    window.scrollTo(0, 0)
    choose('Open')
  }
  const update = (data: Student, msg = '', canUndo = false) => {
    try {
      validate(data)
    } catch (e) {
      warn((e as Error).message)
      return false
    }
    remember(canUndo ? s : undefined)
    set(data)
    tell(msg)
    close()
    return true
  }
  const add = (items: Task[]) => {
    const clean = s.demo ? initial(false) : s
    if (
      update(
        { ...clean, tasks: [...clean.tasks, ...items] },
        'Plan updated',
        true,
      )
    ) {
      session(undefined)
      go('Plan')
    }
  }
  const edit = (t: Task) => {
    if (!s.tasks.some((x) => x.id === t.id)) add([t])
    else if (
      update(
        { ...s, tasks: s.tasks.map((x) => (x.id === t.id ? t : x)) },
        'Plan updated',
        true,
      )
    ) {
      if (focus?.slot.task?.id === t.id) session(undefined)
    }
  }
  function finish(t: Task, used = 0, part = false) {
    const partial = part && used < remaining(t)
    const task = {
      ...t,
      done: partial ? false : !t.done,
      spent: partial ? t.spent + used : t.spent,
      finished: t.done || partial ? undefined : today(),
    }
    if (
      update(
        {
          ...s,
          budget: Math.max(0, s.budget - used),
          tasks: s.tasks.map((x) => (x.id === t.id ? task : x)),
        },
        partial ? 'Progress saved' : t.done ? 'Task reopened' : 'Task complete',
        true,
      )
    ) {
      if (focus?.slot.task?.id === t.id) session(undefined)
    }
  }
  function start(slot: Slot) {
    if (focus && focus.slot.task?.id !== slot.task?.id) {
      show('focus')
      return
    }
    if (!focus) {
      session({ slot, until: Date.now() + slot.minutes * 60000 })
      tick(Date.now())
    }
    show('focus')
  }
  const secs = focus
    ? (focus.paused ?? Math.max(0, Math.ceil((focus.until - now) / 1000)))
    : 0
  const activeSlot = slots.find((x) => entry && x.task?.id === entry.id)
  const taskList =
    filter === 'Done' ? done : filter === 'Blocked' ? held : active
  const date = new Date(now).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })
  const setUp = () => {
    change(initial(false))
    show('setup')
  }
  const row = (t: Task, subtitle: string, number?: number) => (
    <div className="row" key={t.id + '-' + number}>
      <button className="bodyRow" onClick={() => open(t)}>
        <Subject course={t.course} />
        <div className="grow">
          <strong>{t.title}</strong>
          <p>{subtitle}</p>
        </div>
        <span className="meta">{t.done ? 'Done' : duration(remaining(t))}</span>
        <ChevronRight size={16} />
      </button>
    </div>
  )
  const nav = (
    <nav>
      {tabs.map(([name, I]) => (
        <button
          key={name}
          className={name === 'Add' ? 'add' : ''}
          aria-label={name}
          aria-current={page === name ? 'page' : undefined}
          onClick={() => (name === 'Add' ? show('import') : go(name))}
        >
          <I strokeWidth={page === name ? 2.4 : 1.9} />
          {name !== 'Add' && name}
        </button>
      ))}
    </nav>
  )
  const message = error ? (
    <p className="notice" role="alert">
      {error}
    </p>
  ) : null
  return (
    <>
      <main>
        <header>
          <button className="brand" onClick={() => go('Plan')}>
            <Mark />
            Rebound
          </button>
          {s.demo ? (
            <button className="demo" onClick={setUp}>
              Sample plan <ArrowUpRight size={14} />
            </button>
          ) : (
            <button className="date" onClick={() => go('Settings')}>
              <CalendarDays size={15} />
              {date}
            </button>
          )}
        </header>
        <Pairing
          data={s}
          paused={!!modal || !!focus}
          show={page === 'Settings'}
          receive={(v) => {
            update(v, 'Plan synced')
            session(undefined)
          }}
        />
        {s.demo && page === 'Plan' && (
          <div className="between intro">
            <span>{date}</span>
            <button className="link" onClick={setUp}>
              Start my plan <ArrowRight size={14} />
            </button>
          </div>
        )}
        {focus && modal !== 'focus' && (
          <button className="resume" onClick={() => show('focus')}>
            <TimerReset size={18} />
            {focus.slot.task?.title ?? 'Break'} · {time(secs)}
            <ChevronRight size={16} />
          </button>
        )}
        {page === 'Plan' && (
          <>
            <div className="between title">
              <h1>Today’s plan</h1>
              <button
                className="energy"
                onClick={() => {
                  change(s)
                  show('pace')
                }}
              >
                <SlidersHorizontal size={16} />
                {moods[s.energy]}
              </button>
            </div>
            <section className="hero">
              <Trail />
              {next ? (
                <>
                  <button className="heroTask" onClick={() => open(next)}>
                    <span className="eyeline">
                      <i />
                      Up next · {duration(first.minutes)}
                    </span>
                    <h2>{next.title}</h2>
                    <p>{first.reason}</p>
                  </button>
                  <button
                    className="primary start"
                    onClick={() => start(first)}
                  >
                    <Play fill="currentColor" size={15} />
                    Start focus
                  </button>
                </>
              ) : (
                <>
                  <div className="heroTask">
                    <span className="eyeline">
                      <i />
                      {!s.tasks.length
                        ? 'Welcome'
                        : !active.length
                          ? 'All done'
                          : !s.budget
                            ? 'Take a breather'
                            : 'Check in'}
                    </span>
                    <h2>
                      {!s.tasks.length
                        ? 'Let’s catch up.'
                        : !active.length
                          ? 'You’re all caught up!'
                          : !s.budget
                            ? 'Time for a reset.'
                            : 'Clear a blocker'}
                    </h2>
                    <p>
                      {!s.tasks.length
                        ? 'Add your first assignment.'
                        : !active.length
                          ? 'Take the rest of today off.'
                          : !s.budget
                            ? 'Adjust your time to keep going.'
                            : 'See what needs attention.'}
                    </p>
                  </div>
                  <button
                    className="primary start"
                    onClick={() =>
                      !active.length
                        ? show('import')
                        : !s.budget
                          ? (change(s), show('pace'))
                          : go('Tasks')
                    }
                  >
                    {!active.length
                      ? 'Add work'
                      : !s.budget
                        ? 'Set time'
                        : 'See tasks'}
                    <ArrowRight />
                  </button>
                </>
              )}
            </section>
            <Budget
              s={s}
              update={(budget) => {
                set({ ...s, budget })
                tell('')
                remember(undefined)
              }}
            />
            {slots.length > 0 && (
              <button className="checkPlan" onClick={() => show('decision')}>
                <strong>Until {clock(now + s.budget * 60000)}</strong>
                <span>
                  What if I start later?
                  <ChevronRight size={15} />
                </span>
              </button>
            )}
            <div className="between sub">
              <h3>Your timeline</h3>
              <span>{duration(s.budget - left)} planned</span>
            </div>
            {!!slots.length && (
              <div className="timeline">
                {slots.map(
                  ({ task: t, minutes, start: at, reason, partial }, i) => (
                    <button
                      key={at + '-' + i}
                      className={'slot' + (!t ? ' break' : '')}
                      onClick={() => (t ? open(t) : start(slots[i]))}
                    >
                      <span className="stamp">{i ? clock(at) : 'Now'}</span>
                      <span className="rail">
                        <i />
                      </span>
                      {t ? (
                        <Subject course={t.course} />
                      ) : (
                        <span className="subject">
                          <Coffee size={19} />
                        </span>
                      )}
                      <div className="grow">
                        <strong>{t ? t.title : 'Take a break'}</strong>
                        <p>
                          {t
                            ? (t.course || 'Classwork') +
                              ' · ' +
                              (partial
                                ? 'Part of ' + duration(remaining(t))
                                : reason)
                            : reason}
                        </p>
                      </div>
                      <span className="meta">{duration(minutes)}</span>
                    </button>
                  ),
                )}
              </div>
            )}
            {!slots.length && (
              <p className="empty">
                {active.length
                  ? 'No ready tasks fit this time. Check blocked tasks or change the slider.'
                  : 'Your next study session will appear here.'}
              </p>
            )}
            {held.length > 0 && (
              <button
                className="notice full"
                onClick={() => {
                  go('Tasks')
                  choose('Blocked')
                }}
              >
                <LockKeyhole size={18} />
                {held.length} {held.length === 1 ? 'task needs' : 'tasks need'}{' '}
                attention <ChevronRight size={17} />
              </button>
            )}
            {active.length > 0 && (
              <button className="full quiet" onClick={() => go('Tasks')}>
                See all {active.length} open tasks <ArrowRight />
              </button>
            )}
          </>
        )}
        {page === 'Tasks' && (
          <>
            <h1>Assignments</h1>
            <div className="segments">
              {['Open', 'Blocked', 'Done'].map((f, i) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => choose(f)}
                >
                  {f} {[active, held, done][i].length}
                </button>
              ))}
            </div>
            {taskList.map((t) =>
              row(
                t,
                t.done
                  ? t.course || 'Completed'
                  : warnings.get(t.id) ||
                      blockers(t, s.tasks, now)[0] ||
                      [t.course, dueText(t)].filter(Boolean).join(' · '),
              ),
            )}
            {!taskList.length && (
              <p className="empty">
                {filter === 'Blocked'
                  ? 'No blockers right now.'
                  : filter === 'Done'
                    ? 'Completed work will appear here.'
                    : 'Your list is clear.'}
              </p>
            )}
            <button className="secondary full" onClick={() => show('import')}>
              <Plus />
              Add work
            </button>
          </>
        )}
        {page === 'Progress' && (
          <>
            <h1>Progress</h1>
            <div className="report">
              <ClipboardCheck size={28} />
              <h2>
                {done.length} of {s.tasks.length} done
              </h2>
              <progress value={done.length} max={s.tasks.length || 1} />
              <p>
                {duration(active.reduce((n, t) => n + remaining(t), 0))} of
                estimated work left across {active.length} tasks.
              </p>
            </div>
            {active.length > 0 && <Outlook s={s} now={now} open={open} />}
            <h3>What unlocks next</h3>
            {active
              .filter((t) => t.requires.length)
              .map((t) => (
                <button className="chain" key={t.id} onClick={() => open(t)}>
                  <div>
                    {s.tasks
                      .filter((a) => t.requires.includes(a.id))
                      .map((a) => (
                        <p key={a.id}>
                          {a.done ? '✓ ' : ''}
                          {a.title}
                        </p>
                      ))}
                  </div>
                  <ArrowRight size={18} />
                  <strong>{t.title}</strong>
                </button>
              ))}
            {!active.some((t) => t.requires.length) && (
              <p className="empty">
                Add a prerequisite in a task to see the connection here.
              </p>
            )}
            <h3>Completed</h3>
            {done.map((t) => row(t, t.finished ?? 'Completed'))}
            {!done.length && (
              <p className="empty">
                Your first win starts with one small step.
              </p>
            )}
          </>
        )}
        {page === 'Settings' && (
          <>
            <h1>Settings</h1>
            <div className="stack">
              {s.demo && (
                <button className="primary" onClick={setUp}>
                  Start my own plan <ArrowRight />
                </button>
              )}
              <button
                className="secondary"
                onClick={() => {
                  change(s)
                  show('pace')
                }}
              >
                <SlidersHorizontal />
                Time, energy & absence
              </button>
              <p>
                {s.from && s.through
                  ? 'Away ' + s.from + ' to ' + s.through + '. '
                  : ''}
                Your time budget is for today. Change it anytime.
              </p>
              <h3>Take your plan with you</h3>
              <p>
                Export a private copy, then import it on another device. Copies
                include your assignment text and notes. Use device sync above
                for automatic updates.
              </p>
              <button
                className="secondary"
                onClick={() =>
                  backup(s).catch(() => warn('Export canceled or unavailable.'))
                }
              >
                <Download />
                Export plan
              </button>
              <button
                className="secondary"
                onClick={() => file.current?.click()}
              >
                <Upload />
                Import saved plan
              </button>
              <input
                hidden
                type="file"
                ref={file}
                accept=".json,application/json"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  try {
                    if (f.size > 5000000) throw Error()
                    change(validate(JSON.parse(await f.text())))
                    show('restore')
                  } catch {
                    warn('Choose a valid Rebound plan file.')
                  }
                }}
              />
              <h3>Privacy & AI</h3>
              <p>
                Text recognition and MiniLM run locally. Suggested links use
                topic similarity and assignment type. Review them before saving.
                Chrome AI can also read the text on supported devices. Only
                paired devices send encrypted plans to a relay.
              </p>
              {!s.demo && (
                <button
                  className="quiet"
                  onClick={() => {
                    preview(true)
                    show('reset')
                  }}
                >
                  Load sample plan
                </button>
              )}
              <button
                className="quiet danger"
                onClick={() => {
                  preview(false)
                  show('reset')
                }}
              >
                Clear this plan
              </button>
            </div>
          </>
        )}
        {!modal && message}
      </main>
      {nav}
      {notice && !modal && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
          {undo && (
            <button
              onClick={() => {
                update(undo)
                session(undefined)
              }}
            >
              <RotateCcw size={16} />
              Undo
            </button>
          )}
        </div>
      )}
      {modal && (
        <Sheet
          key={modal}
          close={close}
          heading={
            {
              import: 'Add classwork',
              task: entry?.title ? 'Task details' : 'New task',
              setup: 'Your catch-up plan',
              pace: 'Adjust your plan',
              restore: 'Import plan?',
              reset: 'Replace this plan?',
              focus: 'Focus mode',
              demo: 'Sample',
              decision: 'Compare start times',
              pause: 'Pause',
              rest: 'Rest',
            }[modal]
          }
        >
          {message}
          {modal === 'decision' && (
            <Decision s={s} slots={slots} now={now} open={open} />
          )}
          {modal === 'import' && (
            <>
              {s.demo && (
                <p className="notice">
                  Adding your own work replaces the sample.
                </p>
              )}
              <Intake
                add={add}
                manual={open}
                existing={s.demo ? [] : s.tasks}
                capture={captured}
              />
            </>
          )}
          {modal === 'task' && entry && (
            <Editor
              item={entry}
              all={
                s.demo && !s.tasks.some((x) => x.id === entry.id) ? [] : s.tasks
              }
              save={edit}
              remove={() => {
                if (
                  update(
                    {
                      ...s,
                      tasks: s.tasks
                        .filter((t) => t.id !== entry.id)
                        .map((t) => ({
                          ...t,
                          requires: t.requires.filter((i) => i !== entry.id),
                        })),
                    },
                    'Task removed',
                    true,
                  )
                )
                  session(undefined)
              }}
              warning={warnings.get(entry.id)}
              absence={
                s.from && s.through ? s.from + ' through ' + s.through : ''
              }
              slot={activeSlot}
              finish={() => finish(entry)}
              now={now}
              start={() =>
                start(
                  activeSlot ?? {
                    task: entry,
                    start: now,
                    minutes: Math.min(remaining(entry), [20, 40, 60][s.energy]),
                    reason: 'Your selection',
                  },
                )
              }
            />
          )}
          {(modal === 'setup' || modal === 'pace') && (
            <div className="stack">
              <div className="pair">
                <label>
                  Away from
                  <input
                    type="date"
                    max={today()}
                    value={draft.from}
                    onChange={(e) => change({ ...draft, from: e.target.value })}
                  />
                </label>
                <label>
                  Through
                  <input
                    type="date"
                    max={today()}
                    value={draft.through}
                    onChange={(e) =>
                      change({ ...draft, through: e.target.value })
                    }
                  />
                </label>
              </div>
              <Tempo s={draft} set={change} />
              <button
                className="primary"
                disabled={
                  !!draft.from && !!draft.through && draft.from > draft.through
                }
                onClick={() => {
                  const fresh = modal === 'setup'
                  if (update(draft) && fresh) {
                    session(undefined)
                    go('Plan')
                    show('import')
                  }
                }}
              >
                {modal === 'setup' ? 'Add my assignments' : 'Update plan'}
                <ArrowRight />
              </button>
            </div>
          )}
          {(modal === 'restore' || modal === 'reset') && (
            <div className="stack">
              <p>
                This replaces all assignments on this device{' '}
                {modal === 'restore'
                  ? 'with ' + draft.tasks.length + ' imported tasks'
                  : sample
                    ? 'with the sample plan'
                    : 'with an empty plan'}
                . Export first if you need a copy.
              </p>
              <button
                className="primary"
                onClick={() => {
                  const data = modal === 'restore' ? draft : initial(sample)
                  update({ ...data, day: today() })
                  session(undefined)
                  go('Plan')
                }}
              >
                Replace plan
              </button>
              <button className="quiet" onClick={close}>
                Cancel
              </button>
            </div>
          )}
          {modal === 'focus' && focus && (
            <div className="stack center">
              <h2>{focus.slot.task?.title ?? 'Take a break'}</h2>
              <div
                className="timer"
                style={{
                  background:
                    'conic-gradient(var(--iris) ' +
                    (secs / (focus.slot.minutes * 60)) * 100 +
                    '%,#eae5ff 0)',
                }}
              >
                <b>{time(secs)}</b>
              </div>
              <p>
                {secs
                  ? focus.slot.task?.notes || focus.slot.reason
                  : 'Time’s up. Save your progress when you’re ready.'}
              </p>
              {secs > 0 && (
                <button
                  className="secondary"
                  onClick={() =>
                    session(
                      focus.paused
                        ? {
                            ...focus,
                            until: Date.now() + focus.paused * 1000,
                            paused: undefined,
                          }
                        : { ...focus, paused: secs },
                    )
                  }
                >
                  {focus.paused ? (
                    <>
                      <Play />
                      Resume
                    </>
                  ) : (
                    <>
                      <Pause />
                      Pause
                    </>
                  )}
                </button>
              )}
              {focus.slot.task && (
                <button
                  className="primary"
                  onClick={() =>
                    finish(
                      focus.slot.task!,
                      Math.max(0, focus.slot.minutes - Math.ceil(secs / 60)),
                    )
                  }
                >
                  <Check />
                  Mark task done
                </button>
              )}
              {(!focus.slot.task ||
                focus.slot.minutes < remaining(focus.slot.task) ||
                secs > 0) && (
                <button
                  className="secondary"
                  onClick={() => {
                    const used = Math.max(
                      1,
                      focus.slot.minutes - Math.floor(secs / 60),
                    )
                    if (focus.slot.task) finish(focus.slot.task, used, true)
                    else {
                      update(
                        { ...s, budget: Math.max(0, s.budget - used) },
                        'Break saved',
                        true,
                      )
                      session(undefined)
                    }
                  }}
                >
                  {focus.slot.task
                    ? 'Log ' +
                      duration(
                        Math.max(1, focus.slot.minutes - Math.floor(secs / 60)),
                      ) +
                      ' of work'
                    : 'Finish break'}
                </button>
              )}
              <button
                className="quiet"
                onClick={() => {
                  session(undefined)
                  close()
                }}
              >
                End without saving
              </button>
            </div>
          )}
        </Sheet>
      )}
    </>
  )
}

const root = createRoot(document.getElementById('root')!)
load()
  .then((seed) => root.render(<App seed={seed} />))
  .catch(() =>
    root.render(
      <main>
        <h1>Can’t open this plan</h1>
        <p>
          The saved data couldn’t be read. Reopen the app or check device
          storage.
        </p>
      </main>,
    ),
  )
