import { test } from 'node:test'
import assert from 'node:assert/strict'
import { make, initial, plan, local, remaining, type Task } from '../src/engine'
const now = new Date('2026-12-11T15:00').getTime()
const task = (title: string, min: number, due: number) => ({
  ...make(title, '', min),
  due: local(new Date(now + due * 60000)),
})
const run = (tasks: Task[], budget: number) =>
  plan({ ...initial(), tasks, budget }, now)
test('a short early deadline survives a higher-impact competing task', () => {
  const essay = task('Essay', 20, 37),
    quiz = task('Quiz', 10, 12)
  essay.impact = 3
  quiz.impact = 1
  assert.deepEqual(
    run([essay, quiz], 40).slots.map((s) => s.task?.title),
    ['Quiz', 'Essay'],
  )
})
test('maximize completions even when earliest-deadline-first loses two', () => {
  const long = task('Essay', 25, 26),
    a = task('Quiz', 12, 29),
    b = task('Reading', 12, 30)
  assert.deepEqual(
    run([long, a, b], 30).slots.map((s) => s.task?.title),
    ['Quiz', 'Reading'],
  )
})
test('protect a linked chain before a heavy competing task', () => {
  const lesson = make('Lesson', '', 10),
    quiz = task('Quiz', 10, 22),
    report = task('Report', 15, 38)
  quiz.requires = [lesson.id]
  report.impact = 3
  const p = run([report, lesson, quiz], 40)
  assert.deepEqual(
    p.slots.map((x) => x.task?.title),
    ['Lesson', 'Quiz', 'Report'],
  )
})
test('budget and precedence hold across 200 generated schedules', () => {
  let seed = 7
  const rand = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % n
  }
  for (let k = 0; k < 200; k++) {
    const ts: Task[] = []
    for (let i = 0; i < 8; i++) {
      const t = task('T' + i, 5 + rand(60), 8 + rand(195))
      if (i && rand(3) === 0) t.requires = [ts[rand(i)].id]
      if (rand(10) === 0) t.waiting = 'Missing notes'
      ts.push(t)
    }
    const budget = rand(181),
      s = run(ts, budget)
    let elapsed = 0
    const working = new Map(ts.map((t) => [t.id, remaining(t)]))
    for (const x of s.slots) {
      assert.equal(x.start, now + elapsed * 60000)
      elapsed += x.minutes
      if (!x.task) continue
      const t = x.task
      assert.equal(t.waiting, '')
      assert.ok(t.requires.every((id) => !working.get(id)))
      assert.ok(Date.parse(t.due) >= now + elapsed * 60000)
      working.set(t.id, working.get(t.id)! - x.minutes)
      assert.ok(working.get(t.id)! >= 0)
    }
    assert.equal(elapsed + s.left, budget)
  }
})
