import { useState } from 'react'
import { ChevronRight, Clock3, LockKeyhole, CheckCircle2 } from 'lucide-react'
import {
  plan,
  remaining,
  duration,
  dueAt,
  clock,
  type Task,
  type Student,
  type Slot,
} from './engine'

function amounts(slots: Slot[]) {
  const used = new Map<string, number>()
  for (const { task, minutes } of slots)
    if (task) used.set(task.id, (used.get(task.id) ?? 0) + minutes)
  return used
}

export function Decision({
  s,
  now,
  slots,
  open,
}: {
  s: Student
  now: number
  slots: Slot[]
  open: (t: Task) => void
}) {
  const [delay, change] = useState(15)
  const later = { ...s, budget: Math.max(0, s.budget - delay) }
  const alt = plan(later, now + delay * 60000),
    baseline = amounts(slots),
    other = amounts(alt.slots)
  const active = s.tasks.filter((t) => !t.done)
  const finished = (m: Map<string, number>) =>
    active.filter((t) => (m.get(t.id) ?? 0) >= remaining(t))
  const lost = active.filter(
    (t) => (baseline.get(t.id) ?? 0) > (other.get(t.id) ?? 0),
  )
  const deadline = lost.filter(
    (t) =>
      dueAt(t) <= now + s.budget * 60000 &&
      t.policy !== 'accepted' &&
      baseline.get(t.id) === remaining(t),
  )
  const rows = [
    { label: 'Now', tasks: finished(baseline), budget: s.budget },
    { label: 'Later', tasks: finished(other), budget: later.budget },
  ]
  return (
    <div className="stack">
      <div>
        <h2>What if I start later?</h2>
        <p>
          Keep the same stop time of {clock(now + s.budget * 60000)}. Compare
          both plans before changing anything.
        </p>
      </div>
      <div className="segments">
        {[5, 15, 30, 60].map((n) => (
          <button key={n} onClick={() => change(n)} aria-pressed={delay === n}>
            +{n} min
          </button>
        ))}
      </div>
      <div className="compare">
        {rows.map(({ label, tasks, budget }) => (
          <div key={label}>
            <b>{label}</b>
            <span>{duration(budget)}</span>
            <div className="meter">
              <div
                style={{ width: (100 * budget) / Math.max(s.budget, 1) + '%' }}
              />
            </div>
            <small>
              {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'} finished
            </small>
          </div>
        ))}
      </div>
      {deadline.length > 0 ? (
        <p className="notice">
          <Clock3 size={19} />
          Starting later puts {deadline.map((t) => t.title).join(', ')} past the
          deadline. Start now or ask for more time.
        </p>
      ) : (
        <p className="hint">
          {later.budget === 0
            ? 'No study time would remain.'
            : lost.length
              ? 'This work shifts out of the session. Check what you can put off.'
              : 'You can still fit the same work in this session.'}
        </p>
      )}
      {lost.map((t) => (
        <button key={t.id} className="decisionRow" onClick={() => open(t)}>
          <div>
            <strong>{t.title}</strong>
            <p>
              {duration(baseline.get(t.id) ?? 0)} now ·{' '}
              {duration(other.get(t.id) ?? 0)} later
            </p>
          </div>
          <ChevronRight size={18} />
        </button>
      ))}
      <h3>Before you leave</h3>
      {active
        .filter((t) => t.waiting || (t.policy === 'ask' && dueAt(t) <= now))
        .map((t) => (
          <button key={t.id} className="decisionRow" onClick={() => open(t)}>
            <LockKeyhole size={17} />
            <div>
              <strong>{t.title}</strong>
              <p>{t.waiting || 'Ask if you can still earn credit'}</p>
            </div>
            <ChevronRight size={18} />
          </button>
        ))}
      <p>
        <CheckCircle2 size={14} /> This preview leaves your plan unchanged.
      </p>
    </div>
  )
}
