import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHold } from './hold.ts'

test('a hold blocks for its duration, then lets go', () => {
  let now = 1000
  const hold = createHold(500, () => now)
  assert.equal(hold.active(), false)
  hold.start()
  now = 1499
  assert.equal(hold.active(), true)
  now = 1500
  assert.equal(hold.active(), false)
})
