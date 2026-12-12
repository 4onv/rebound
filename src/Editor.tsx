import { useState } from 'react'
import {
  Check,
  ChevronDown,
  Copy,
  Mail,
  Trash2,
  ArrowRight,
  Play,
  LockKeyhole,
} from 'lucide-react'
import {
  blockers,
  depends,
  dueAt,
  dueText,
  duration,
  remaining,
  type Task,
  type Slot,
} from './engine'
export function Fields({
  t,
  all,
  patch,
}: {
  t: Task
  all: Task[]
  patch: (p: Partial<Task>) => void
}) {
  const options = all.filter(
    (x) =>
      x.id !== t.id &&
      !x.done &&
      (!depends(all, x.id, t.id) || t.requires.includes(x.id)),
  )
  return (
    <>
      <label>
        Assignment
        <input
          required
          maxLength={180}
          value={t.title}
          placeholder="e.g. Review parabolas"
          onChange={(e) => patch({ title: e.target.value })}
        />
      </label>
      <div className="pair">
        <label>
          Subject
          <input
            maxLength={70}
            value={t.course}
            placeholder="Algebra"
            onChange={(e) => patch({ course: e.target.value })}
          />
        </label>
        <label>
          Total minutes
          <input
            required
            type="number"
            min={t.spent + 1}
            max={1440}
            value={t.minutes || ''}
            onChange={(e) => patch({ minutes: Number(e.target.value) })}
          />
        </label>
      </div>
      <label>
        Due date and time <small>Optional</small>
        <input
          type="datetime-local"
          value={t.due}
          onChange={(e) => patch({ due: e.target.value })}
        />
      </label>
      <div className="pair">
        <label>
          Grade impact
          <select
            value={t.impact}
            onChange={(e) =>
              patch({ impact: Number(e.target.value) as Task['impact'] })
            }
          >
            <option value={1}>Low</option>
            <option value={2}>Medium</option>
            <option value={3}>High</option>
          </select>
        </label>
        <label>
          Points available
          <input
            type="text"
            inputMode="numeric"
            maxLength={10}
            value={t.points}
            onChange={(e) => patch({ points: e.target.value })}
            placeholder="Unknown"
          />
        </label>
      </div>
      <label>
        Late work
        <select
          value={t.policy}
          onChange={(e) => patch({ policy: e.target.value as Task['policy'] })}
        >
          <option value="ask">Check with teacher if overdue</option>
          <option value="accepted">Late work accepted</option>
          <option value="closed">Submission closed</option>
        </select>
      </label>
      {options.length > 0 && (
        <details open={t.requires.length > 0}>
          <summary>
            Finish these first ({t.requires.length}) <ChevronDown size={17} />
          </summary>
          {options.map((x) => (
            <label className="check" key={x.id}>
              <input
                type="checkbox"
                checked={t.requires.includes(x.id)}
                onChange={(e) =>
                  patch({
                    requires: e.target.checked
                      ? [...t.requires, x.id]
                      : t.requires.filter((i) => i !== x.id),
                  })
                }
              />
              {x.title}
            </label>
          ))}
        </details>
      )}
      <label>
        Waiting on <small>Leave empty if ready</small>
        <input
          value={t.waiting}
          maxLength={250}
          onChange={(e) => patch({ waiting: e.target.value })}
          placeholder="e.g. Measurements from lab partner"
        />
      </label>
      <label>
        Notes
        <textarea
          value={t.notes}
          maxLength={3000}
          placeholder="What do you need to do?"
          onChange={(e) => patch({ notes: e.target.value })}
        />
      </label>
      {t.source && (
        <details>
          <summary>
            Original text <ChevronDown size={17} />
          </summary>
          <p>{t.source}</p>
        </details>
      )}
    </>
  )
}
export function Editor({
  item,
  all,
  save,
  remove,
  finish,
  start,
  slot,
  warning,
  absence,
  now,
}: {
  item: Task
  all: Task[]
  save: (t: Task) => void
  remove: () => void
  finish: () => void
  start: () => void
  slot?: Slot
  warning?: string
  absence?: string
  now: number
}) {
  const existing = all.some((t) => t.id === item.id)
  const [t, set] = useState(item),
    [edit, toggle] = useState(!existing),
    [deleting, confirm] = useState(false)
  const [copy, copied] = useState(false),
    [message, draft] = useState('')
  const blocks = blockers(t, all, now)
  const late = dueAt(t) < now
  if (edit)
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          save({ ...t, title: t.title.trim() })
        }}
      >
        <Fields t={t} all={all} patch={(p) => set({ ...t, ...p })} />
        <button className="primary" disabled={!t.title.trim()}>
          <Check />
          Save task
        </button>
        {existing && (
          <button
            type="button"
            className="quiet danger"
            onClick={() => (deleting ? remove() : confirm(true))}
          >
            <Trash2 />
            {deleting ? 'Confirm delete and unlink' : 'Delete task'}
          </button>
        )}
      </form>
    )
  return (
    <div className="stack">
      <div>
        <p className="eyeline">
          {t.course || 'Classwork'} · {duration(remaining(t))} left
        </p>
        <h2>{t.title}</h2>
      </div>
      <p>
        {dueText(t)}
        {t.points ? ' · ' + t.points + ' points' : ''} ·{' '}
        {['', 'Low', 'Medium', 'High'][t.impact]} impact
      </p>
      {t.notes && <p className="copy">{t.notes}</p>}
      {warning && <p className="notice">{warning}</p>}
      {slot && (
        <div className="hint">
          <b>Why this task?</b>
          <p>
            {slot.reason}.{' '}
            {slot.partial
              ? 'Start with ' +
                duration(slot.minutes) +
                ' and save your progress.'
              : ''}
          </p>
        </div>
      )}
      {!t.done &&
        blocks.map((b, i) => (
          <div className="notice" key={i}>
            <LockKeyhole size={16} />
            {b}
          </div>
        ))}
      {t.waiting && !t.done && (
        <button
          className="secondary"
          onClick={() => save({ ...t, waiting: '' })}
        >
          I have what I need <ArrowRight />
        </button>
      )}
      {late && t.policy === 'ask' && !t.done && (
        <button
          className="secondary"
          onClick={() => save({ ...t, policy: 'accepted' })}
        >
          Teacher accepted late work
        </button>
      )}
      {t.requires.length > 0 && (
        <p>
          Depends on{' '}
          {all
            .filter((a) => t.requires.includes(a.id))
            .map((a) => a.title + (a.done ? ' ✓' : ''))
            .join(', ')}
        </p>
      )}
      {!t.done && (
        <details
          className="letter"
          onToggle={(e) => {
            if (e.currentTarget.open && !message)
              draft(
                'Hi,\n\nI’m catching up after an absence' +
                  (absence ? ' from ' + absence : '') +
                  ' and have a question about ' +
                  t.title +
                  (t.course ? ' in ' + t.course : '') +
                  '. ' +
                  (t.waiting
                    ? 'I’m waiting on the following before I can finish: ' +
                      t.waiting +
                      '. Could you help me with the next step?'
                    : late
                      ? 'Can I still turn it in for credit? If so, what deadline would work?'
                      : 'Could you let me know what to prioritize and whether an extension is possible?') +
                  '\n\nThank you!',
              )
          }}
        >
          <summary>
            <span>
              <Mail size={18} /> Draft a teacher message
            </span>
            <ChevronDown size={17} />
          </summary>
          <textarea
            aria-label="Teacher message"
            rows={8}
            value={message}
            onChange={(e) => {
              draft(e.target.value)
              copied(false)
            }}
          />
          <button
            className="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(message)
                copied(true)
              } catch {
                window.prompt('Copy your message', message)
              }
            }}
          >
            <Copy />
            {copy ? 'Copied' : 'Copy draft'}
          </button>
        </details>
      )}
      {!blocks.length && !t.done && (
        <button className="primary" onClick={start}>
          <Play />
          Start focus
        </button>
      )}
      <div className="pair">
        <button className="secondary" onClick={() => toggle(true)}>
          Edit task
        </button>
        <button className="secondary" onClick={finish}>
          {t.done ? 'Reopen' : 'Mark done'}
        </button>
      </div>
    </div>
  )
}
