import { dueAt, remaining, type Student, type Task } from './engine'

// For urgent tasks, find a feasible order that protects as many deadlines as
// possible. A subset has the same elapsed work regardless of its order. Store
// one valid predecessor per subset and recover the winning path at the end.
export function urgentOrder(s: Student, now: number) {
  const open = new Map(s.tasks.filter((t) => !t.done).map((t) => [t.id, t]))
  const urgent = [...open.values()]
    .filter(
      (t) =>
        dueAt(t) > now &&
        dueAt(t) <= now + Math.max(120, s.budget) * 60000 &&
        t.policy !== 'closed' &&
        !t.waiting,
    )
    .sort((a, b) => dueAt(a) - dueAt(b) || b.impact - a.impact)
  const candidates = new Set<Task>()
  function collect(t: Task, batch: Set<Task>): boolean {
    if (
      t.waiting ||
      t.policy === 'closed' ||
      (dueAt(t) <= now && t.policy !== 'accepted')
    )
      return false
    if (batch.has(t) || candidates.has(t)) return true
    batch.add(t)
    if (batch.size + candidates.size > 12) return false
    return t.requires.every(
      (id) => !open.has(id) || collect(open.get(id)!, batch),
    )
  }
  for (const task of urgent) {
    const batch = new Set<Task>()
    if (collect(task, batch)) batch.forEach((t) => candidates.add(t))
    if (candidates.size >= 12) break
  }
  const list = [...candidates],
    count = 1 << list.length
  if (count === 1) return []
  const index = new Map(list.map((t, i) => [t.id, 1 << i]))
  const required = list.map((t) =>
    t.requires.reduce((a, id) => a | (index.get(id) ?? 0), 0),
  )
  const pace = [20, 40, 60][s.energy]
  const work = new Int16Array(count),
    value = new Int32Array(count),
    parent = new Int16Array(count)
  parent.fill(-1)
  let best = 0
  for (let mask = 0; mask < count; mask++) {
    if (mask && parent[mask] < 0) continue
    for (let i = 0; i < list.length; i++) {
      const bit = 1 << i,
        next = mask | bit
      if (
        mask === next ||
        parent[next] >= 0 ||
        (mask & required[i]) !== required[i]
      )
        continue
      const task = list[i]
      const minutes = work[mask] + remaining(task)
      const elapsed = minutes + 5 * Math.floor((minutes - 1) / pace)
      if (
        elapsed > s.budget ||
        (task.policy !== 'accepted' && now + elapsed * 60000 > dueAt(task))
      )
        continue
      work[next] = minutes
      parent[next] = i
      // A feasible deadline always outranks tie-breakers such as grade weight.
      const rank = urgent.indexOf(task)
      value[next] =
        value[mask] +
        (rank < 0 ? 0 : 10000 + task.impact * 100 + Math.max(0, 12 - rank))
      if (
        value[next] > value[best] ||
        (value[best] === value[next] && work[next] < work[best])
      )
        best = next
    }
  }
  const result: string[] = []
  while (best) {
    const i = parent[best]
    result.unshift(list[i].id)
    best ^= 1 << i
  }
  return result
}
