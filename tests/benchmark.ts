import { make, local, plan, initial, dueAt, type Task } from '../src/engine'
import assert from 'node:assert/strict'

// A reproducible, deliberately narrow stress test. Independent tasks only.
// No student records, inferred outside commitments or measurements of grades.
let seed = 20261211
function random(n: number) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed % n
}
const now = new Date('2026-12-11T15:00').getTime()
function earliest(ts: Task[], budget: number) {
  let elapsed = 0,
    n = 0
  for (const t of [...ts].sort(
    (a, b) => dueAt(a) - dueAt(b) || a.minutes - b.minutes,
  )) {
    if (
      elapsed + t.minutes > budget ||
      now + (elapsed + t.minutes) * 60000 > dueAt(t)
    )
      continue
    n++
    elapsed += t.minutes
  }
  return n
}
function exact(ts: Task[], budget: number) {
  // For independent tasks, each feasible subset can run in earliest deadline order.
  let best = 0
  for (let mask = 0; mask < 1 << ts.length; mask++) {
    const batch = ts.filter((_, i) => mask & (1 << i))
    if (batch.length > best && earliest(batch, budget) === batch.length)
      best = batch.length
  }
  return best
}
let greedy = 0,
  scheduled = 0,
  better = 0
for (let i = 0; i < 500; i++) {
  const tasks = Array.from({ length: 6 }, (_, index) => {
    const task = make('Example ' + index, '', 5 + random(26))
    task.due = local(new Date(now + (8 + random(53)) * 60000))
    task.impact = (1 + random(3)) as Task['impact']
    return task
  })
  const budget = 30 + random(31)
  const baseline = earliest(tasks, budget)
  const slots = plan({ ...initial(), tasks, budget, energy: 2 }, now).slots
  const n = slots.filter((t) => t.task && !t.partial).length
  assert.equal(n, exact(tasks, budget), 'Non-optimal fixture ' + i)
  if (n > baseline) better++
  greedy += baseline
  scheduled += n
}
console.log({
  fixtures: 500,
  greedy,
  scheduled,
  better,
  tied: 500 - better,
  shortfall: 0,
})
