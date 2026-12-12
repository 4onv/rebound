import { useState } from 'react'
import { duration, plan, remaining, type Student, type Task } from './engine'
import { ChevronDown } from 'lucide-react'

export function forecast(s: Student, now: number, minutes: number) {
  const tasks = s.tasks.map((t) => ({ ...t }))
  const days = []
  for (let day = 0; day < 7 && tasks.some((t) => !t.done); day++) {
    const at = new Date(now)
    at.setDate(at.getDate() + day)
    const { slots } = plan(
      { ...s, tasks, budget: day === 0 ? s.budget : minutes },
      at.getTime(),
    )
    const work = new Map<string, number>()
    for (const slot of slots) {
      if (!slot.task) continue
      const t = slot.task
      work.set(t.id, (work.get(t.id) ?? 0) + slot.minutes)
      if (slot.minutes >= remaining(t)) t.done = true
      else t.spent += slot.minutes
    }
    if (work.size)
      days.push({
        label:
          day === 0
            ? 'Today'
            : day === 1
              ? 'Tomorrow'
              : at.toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                }),
        work,
      })
  }
  return { days, out: tasks.filter((t) => !t.done) }
}

export function Outlook({
  s,
  now,
  open,
}: {
  s: Student
  now: number
  open: (t: Task) => void
}) {
  const [minutes, set] = useState(60)
  const { days, out } = forecast(s, now, minutes)
  return (
    <section className="outlook stack">
      <h3>Catch-up forecast</h3>
      <p>
        What if you study at this time each day for the next week? Today uses
        your current plan.
      </p>
      <div className="segments">
        {[30, 60, 90, 120].map((n) => (
          <button key={n} onClick={() => set(n)} aria-pressed={minutes === n}>
            {duration(n)}
          </button>
        ))}
      </div>
      {days.map((day) => (
        <details key={day.label}>
          <summary>
            <span>{day.label}</span>
            <span>
              {duration([...day.work.values()].reduce((a, b) => a + b, 0))}{' '}
              focus
            </span>
            <ChevronDown size={17} />
          </summary>
          {[...day.work].map(([id, n]) => {
            const task = s.tasks.find((t) => t.id === id)!
            return (
              <button
                key={id}
                onClick={() => open(task)}
                className="between full"
              >
                <span>{task.title}</span>
                <small>{duration(n)}</small>
              </button>
            )
          })}
        </details>
      ))}
      <p className={out.length ? 'notice' : 'hint'}>
        {out.length
          ? out.length +
            ' outside this forecast. Check deadlines, blockers or available time.'
          : 'At this pace you could finish by ' + days.at(-1)?.label + '.'}
      </p>
    </section>
  )
}
