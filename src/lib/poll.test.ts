import { test } from 'node:test'
import assert from 'node:assert/strict'
import { poll } from './poll.ts'

test('poll waits for the task before counting again, and stops', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let runs = 0
  let finish = () => {}
  const stop = poll(() => {
    runs++
    return new Promise<void>((done) => {
      finish = done
    })
  }, 5000)
  assert.equal(runs, 0)
  t.mock.timers.tick(5000)
  t.mock.timers.tick(20000)
  assert.equal(runs, 1)
  finish()
  await new Promise(setImmediate)
  t.mock.timers.tick(5000)
  assert.equal(runs, 2)
  stop()
  finish()
  await new Promise(setImmediate)
  t.mock.timers.tick(20000)
  assert.equal(runs, 2)
})
