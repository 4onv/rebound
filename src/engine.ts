import { urgentOrder } from './rescue'
export type Policy = 'ask' | 'accepted' | 'closed'
export type Task = {
  id: string
  title: string
  course: string
  due: string
  minutes: number
  spent: number
  impact: 1 | 2 | 3
  points: string
  requires: string[]
  waiting: string
  policy: Policy
  notes: string
  done: boolean
  finished?: string
  source?: string
}
export type Student = {
  tasks: Task[]
  budget: number
  energy: 0 | 1 | 2
  from: string
  through: string
  demo: boolean
  day: string
}
export const id = () => crypto.randomUUID()
export const local = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
export const today = () => local(new Date()).slice(0, 10)
export const datePlus = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return local(d).slice(0, 10)
}
export const duration = (m: number) =>
  m >= 60
    ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '')
    : m + ' min'
export const clock = (n: number) =>
  new Date(n).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })
export const remaining = (t: Task) => Math.max(0, t.minutes - t.spent)
export const dueAt = (t: Task) => (t.due ? new Date(t.due).getTime() : Infinity)
export function dueText(t: Task) {
  if (!t.due) return 'No deadline'
  const day = t.due.slice(0, 10)
  const when =
    day === today()
      ? 'Today'
      : day === datePlus(1)
        ? 'Tomorrow'
        : new Date(t.due).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          })
  return when + (t.due.endsWith('23:59') ? '' : ' · ' + clock(dueAt(t)))
}
export const make = (title = '', course = '', minutes = 25): Task => ({
  id: id(),
  title,
  course,
  minutes,
  due: '',
  spent: 0,
  points: '',
  impact: 2,
  requires: [],
  waiting: '',
  policy: 'ask',
  notes: '',
  done: false,
})
export function initial(demo = false): Student {
  const s: Student = {
    tasks: [],
    budget: 90,
    energy: 1,
    from: datePlus(-5),
    through: datePlus(-1),
    day: today(),
    demo,
  }
  if (!demo) return s
  const task = (
    title: string,
    c: string,
    m: number,
    day: number,
    impact: 1 | 2 | 3,
    notes: string,
  ) => {
    const t = {
      ...make(title, c, m),
      due:
        day === 0
          ? local(new Date(Date.now() + 100 * 60000))
          : datePlus(day) + 'T23:59',
      impact,
      notes,
    }
    s.tasks.push(t)
    return t
  }
  task(
    'Chapter 7 quiz',
    'History',
    15,
    0,
    3,
    'Review the class notes on industrialization, then take the quiz in your course portal.',
  ).points = '15'
  const a = task(
    'Review quadratics',
    'Algebra',
    20,
    2,
    2,
    'Review the vertex form examples from Monday before trying the worksheet.',
  )
  task(
    'Graphing worksheet',
    'Algebra',
    30,
    2,
    2,
    'Sketch each parabola and label the vertex.',
  ).requires = [a.id]
  task(
    'Essay outline',
    'English',
    25,
    3,
    2,
    'Pick two quotes and write a thesis for your first draft.',
  )
  task(
    'Lab report',
    'Chemistry',
    45,
    1,
    3,
    'Use your group’s results to finish the observations table.',
  ).waiting = 'Get measurements from your lab partner'
  task(
    'Cell division notes',
    'Biology',
    20,
    -2,
    1,
    'Ask if you can still submit the notes for credit.',
  )
  return s
}
export function depends(
  tasks: Task[],
  start: string,
  find: string,
  seen = new Set<string>(),
): boolean {
  if (start === find) return true
  if (seen.has(start)) return false
  seen.add(start)
  return (
    tasks
      .find((t) => t.id === start)
      ?.requires.some((i) => depends(tasks, i, find, seen)) ?? false
  )
}
export function blockers(t: Task, tasks: Task[], now: number) {
  const reasons: string[] = []
  if (t.policy === 'closed') reasons.push('Submission closed')
  else if (dueAt(t) <= now && t.policy === 'ask')
    reasons.push('Check late credit')
  if (t.waiting) reasons.push(t.waiting)
  for (const i of t.requires) {
    const a = tasks.find((x) => x.id === i)
    if (!a?.done) reasons.push(a ? 'Finish ' + a.title : 'Missing prerequisite')
  }
  return reasons
}
export type Slot = {
  task?: Task
  start: number
  minutes: number
  reason: string
  partial?: boolean
}
export function plan(s: Student, now = Date.now()) {
  const slots: Slot[] = []
  const order = urgentOrder(s, now)
  const active = s.tasks.filter((t) => !t.done).map((t) => ({ ...t }))
  const table = new Map(active.map((t) => [t.id, t]))
  const open = new Set(table.keys())
  const warnings = new Map<string, string>()
  const pace = [20, 40, 60][s.energy]
  let left = s.budget,
    run = 0
  const cursor = () => now + (s.budget - left) * 60000
  const children = (t: Task) =>
    active.filter((x) => open.has(x.id) && x.requires.includes(t.id))
  const endBy = (t: Task) =>
    t.policy === 'accepted' && dueAt(t) <= now ? Infinity : dueAt(t)
  // Propagate urgency through prerequisites. Reserve time for the downstream work.
  const ends = new Map<string, number>()
  function deadline(t: Task): number {
    if (ends.has(t.id)) return ends.get(t.id)!
    ends.set(t.id, endBy(t))
    const n = Math.min(
      endBy(t),
      ...children(t).map((x) => deadline(x) - remaining(x) * 60000),
    )
    ends.set(t.id, n)
    return n
  }
  while (left > 0 && open.size) {
    const time = cursor()
    const usable = active.filter(
      (t) =>
        open.has(t.id) &&
        !t.waiting &&
        t.policy !== 'closed' &&
        !(dueAt(t) <= now && t.policy === 'ask') &&
        !t.requires.some((i) => open.has(i)),
    )
    if (!usable.length) break
    if (run >= pace) {
      if (left <= 5) break
      slots.push({ start: time, minutes: 5, reason: 'Take a screen break' })
      left -= 5
      run = 0
      continue
    }
    const score = (t: Task) => {
      const until = (deadline(t) - time) / 60000
      return (
        (until <= left
          ? 1000
          : until <= 180
            ? 300
            : until < 1440
              ? 100
              : until < 2880
                ? 45
                : 0) +
        t.impact * 15 +
        children(t).length * 22 +
        (remaining(t) <= left ? 15 : 0) +
        (t.spent ? 12 : 0) -
        Math.min(20, Math.max(0, until) / 720)
      )
    }
    usable.sort(
      (a, b) =>
        score(b) - score(a) ||
        deadline(a) - deadline(b) ||
        remaining(a) - remaining(b),
    )
    const protectedTask = order.find((i) => open.has(i))
    const reserved = usable.find((a) => a.id === protectedTask)
    const t = reserved ?? usable[0],
      need = remaining(t)
    // Avoid a tiny fragment immediately before a planned break.
    if (
      !reserved &&
      run > 0 &&
      pace - run < 10 &&
      need > pace - run &&
      left > 10 &&
      deadline(t) - time > (need + 5) * 60000
    ) {
      slots.push({
        start: time,
        minutes: 5,
        reason: 'Rest before the next task',
      })
      left -= 5
      run = 0
      continue
    }
    const rest = 5 * Math.floor((run + need - 1) / pace)
    const available =
      t.policy === 'accepted'
        ? Infinity
        : Math.floor((dueAt(t) - time) / 60000) - rest
    if (available < need) {
      warnings.set(
        t.id,
        'Too little time before the deadline. Ask about an extension.',
      )
      t.waiting = 'Time conflict'
      continue
    }
    const minutes = Math.min(need, left, pace - run)
    const unlocks = children(t)
    const reason = unlocks.length
      ? 'Unlocks ' + unlocks.map((x) => x.title).join(', ')
      : dueAt(t) <= now
        ? 'Late work accepted'
        : dueAt(t) - now < 86400000
          ? 'Due ' + dueText(t).toLowerCase()
          : t.requires.length
            ? 'Builds on ' + s.tasks.find((x) => x.id === t.requires[0])?.title
            : t.impact === 3
              ? 'High impact'
              : need <= left
                ? 'Fits your study time'
                : 'Make a start before the deadline'
    slots.push({
      task: s.tasks.find((x) => x.id === t.id),
      start: time,
      minutes,
      reason,
      partial: minutes < need,
    })
    left -= minutes
    run += minutes
    t.spent += minutes
    if (minutes === need) open.delete(t.id)
  }
  for (const t of active)
    if (
      open.has(t.id) &&
      dueAt(t) > now &&
      dueAt(t) <= now + s.budget * 60000 &&
      !warnings.has(t.id)
    )
      warnings.set(t.id, 'At risk of missing the deadline')
  return { slots, left, warnings }
}
export function validate(s: Student) {
  if (
    !s ||
    !Array.isArray(s.tasks) ||
    s.tasks.length > 300 ||
    typeof s.demo !== 'boolean' ||
    ![0, 1, 2].includes(s.energy) ||
    !Number.isInteger(s.budget) ||
    s.budget < 0 ||
    s.budget > 480 ||
    ![s.day, s.from, s.through].every(
      (x) => typeof x === 'string' && (!x || /^\d{4}-\d\d-\d\d$/.test(x)),
    )
  )
    throw Error('Invalid plan settings.')
  const ids = new Set(s.tasks.map((t) => t.id))
  for (const t of s.tasks) {
    if (
      ![
        t.id,
        t.title,
        t.course,
        t.due,
        t.points,
        t.waiting,
        t.notes,
        t.source ?? '',
        t.finished ?? '',
      ].every((x) => typeof x === 'string' && x.length < 20000) ||
      !t.title.trim() ||
      !t.id ||
      typeof t.done !== 'boolean' ||
      !Number.isInteger(t.minutes) ||
      t.minutes < 1 ||
      t.minutes > 1440 ||
      !Number.isInteger(t.spent) ||
      t.spent < 0 ||
      t.spent >= t.minutes ||
      ![1, 2, 3].includes(t.impact) ||
      !['closed', 'ask', 'accepted'].includes(t.policy) ||
      !Array.isArray(t.requires) ||
      t.requires.some((i) => !ids.has(i)) ||
      (t.due &&
        (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t.due) ||
          !Number.isFinite(dueAt(t))))
    )
      throw Error('Check the assignment dates, duration and prerequisites.')
  }
  if (
    ids.size !== s.tasks.length ||
    s.tasks.some((t) => t.requires.some((i) => depends(s.tasks, i, t.id)))
  )
    throw Error('Circular or duplicate assignments. Check prerequisites.')
  return s
}
