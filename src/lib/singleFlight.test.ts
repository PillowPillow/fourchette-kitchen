import { test } from 'node:test'
import assert from 'node:assert/strict'
import { poll } from './poll.ts'
import { singleFlight } from './singleFlight.ts'

function slowTask() {
  const started: (() => void)[] = []
  const task = () => new Promise<void>((done) => started.push(done))
  return { started, task }
}

const settle = () => new Promise(setImmediate)

test('calls made during a run share one rerun, started after it', async () => {
  const { started, task } = slowTask()
  const run = singleFlight(task)
  const first = run()
  let rerunDone = 0
  const second = run().then(() => rerunDone++)
  const third = run().then(() => rerunDone++)
  assert.equal(started.length, 1)
  started[0]?.()
  await first
  await settle()
  assert.equal(started.length, 2)
  assert.equal(rerunDone, 0)
  started[1]?.()
  await Promise.all([second, third])
  assert.equal(started.length, 2)
})

test('a failed run does not block the next one', async () => {
  let runs = 0
  const run = singleFlight(async () => {
    runs++
    if (runs === 1) throw new Error('down')
  })
  await assert.rejects(run())
  await run()
  assert.equal(runs, 2)
})

test('a mount read slower than the polling delay never overlaps it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { started, task } = slowTask()
  const run = singleFlight(task)
  void run()
  const stop = poll(run, 5000)
  t.mock.timers.tick(5000)
  t.mock.timers.tick(5000)
  assert.equal(started.length, 1)
  started[0]?.()
  await settle()
  assert.equal(started.length, 2)
  stop()
})
