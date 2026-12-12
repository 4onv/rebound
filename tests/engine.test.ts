import test from 'node:test'
import assert from 'node:assert/strict'
import { make, initial, local, plan, validate, blockers } from '../src/engine'
import { parseText } from '../src/intake'
const now = new Date('2026-12-11T15:00:00').getTime()
test('prerequisites precede dependent tasks and blocked work stays out', () => {
  const a = make('lesson', 'math', 15),
    b = make('exam', 'math', 10),
    c = make('lab')
  b.requires = [a.id]
  c.waiting = 'Need data'
  const s = { ...initial(), tasks: [b, c, a], budget: 30 }
  const p = plan(s, now)
  assert.deepEqual(
    p.slots.map((x) => x.task?.title),
    ['lesson', 'exam'],
  )
  assert.equal(p.left, 5)
  assert.deepEqual(blockers(b, s.tasks, now), ['Finish lesson'])
  assert.equal(
    plan({ ...s, tasks: [{ ...a, done: true }, c, b] }, now).slots[0].task
      ?.title,
    'exam',
  )
})
test('late acceptance changes the schedule', () => {
  const a = make('essay')
  a.due = '2026-12-10T20:00'
  const s = { ...initial(), tasks: [a] }
  assert.equal(plan(s, now).slots.length, 0)
  a.policy = 'accepted'
  assert.equal(plan(s, now).slots.length, 1)
  a.policy = 'closed'
  assert.equal(plan(s, now).slots.length, 0)
})
test('urgent work beats high impact future work', () => {
  const a = make('long project'),
    b = make('short quiz', '', 10)
  a.impact = 3
  b.due = local(new Date(now + 20 * 60000))
  const s = { ...initial(), budget: 25, tasks: [a, b] }
  assert.equal(plan(s, now).slots[0].task?.id, b.id)
  b.minutes = 40
  assert.equal(plan(s, now).warnings.has(b.id), true)
})
test('no work exceeds the budget, even with breaks', () => {
  for (let budget = 0; budget <= 240; budget++) {
    const s = {
      ...initial(),
      budget,
      tasks: [make('long', '', 180), make('other', '', 50)],
    }
    const { left, slots } = plan(s, now)
    assert.ok(left >= 0)
    assert.equal(budget, left + slots.reduce((n, t) => n + t.minutes, 0))
    assert.ok(slots.every((t) => t.minutes > 0 && t.minutes <= 40))
  }
})
test('cycles and missing references cannot be saved', () => {
  const a = make('first'),
    b = make('second')
  a.requires = [b.id]
  b.requires = [a.id]
  assert.throws(() => validate({ ...initial(), tasks: [a, b] }))
  assert.throws(() => validate({ ...initial(), tasks: [b] }))
})
test('parse course, due time, duration, value and prerequisites', () => {
  const a = parseText(
    'Algebra: Study graphing, 15 min\nAlgebra: Worksheet due tomorrow 4pm, 20 pts, 30 min · requires Study graphing',
  )
  assert.equal(a.length, 2)
  assert.equal(a[0].course, 'Algebra')
  assert.equal(a[1].points, '20')
  assert.equal(a[1].waiting, 'Study graphing')
  assert.equal(a[1].minutes, 30)
  assert.ok(a[1].due.endsWith('16:00'))
})
