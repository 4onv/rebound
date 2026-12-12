import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, make } from '../src/engine'
import { forecast } from '../src/Outlook'
test('forecast moves partial work across days without mutating saved tasks', () => {
  const lesson = make('lesson', 'math', 40),
    quiz = make('exam', 'math', 10)
  quiz.requires = [lesson.id]
  const s = { ...initial(), tasks: [quiz, lesson], budget: 20 }
  const { days, out } = forecast(s, Date.now(), 30)
  assert.equal(days.length, 2)
  assert.equal(out.length, 0)
  assert.equal(days[1].work.get(quiz.id), 10)
  assert.equal(lesson.spent, 0)
  assert.equal(quiz.done, false)
})
