import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Ticket, TicketStatus } from '../contract.ts'
import { COLUMNS, hasShifted, isCancelled, ticketsIn } from './board.ts'

const line = (cancelled: boolean) => ({ id: 1, dish: 'Soupe', quantity: 1, note: null, cancelled })
const ticket = (number: number, status: TicketStatus, cancelled: boolean[] = [false]): Ticket => ({
  id: number, number, table: 1, status, allergies: [], lines: cancelled.map(line),
})

test('ticketsIn keeps the order of the API', () => {
  const tickets = [ticket(3, 'todo'), ticket(9, 'ready'), ticket(4, 'todo'), ticket(2, 'ready')]
  assert.deepEqual(ticketsIn(tickets, 'ready').map((t) => t.number), [9, 2])
  assert.deepEqual(COLUMNS.map((column) => column.title), ['À faire', 'En cours', 'Prêt'])
})

test('a ticket is cancelled when every line is', () => {
  assert.equal(isCancelled(ticket(1, 'todo', [true, true])), true)
  assert.equal(isCancelled(ticket(1, 'todo', [true, false])), false)
})

test('the board shifts when a shown ticket leaves its column, not when one arrives', () => {
  const before = [ticket(3, 'todo'), ticket(4, 'todo')]
  assert.equal(hasShifted(before, [ticket(3, 'in-progress'), ticket(4, 'todo')]), true)
  assert.equal(hasShifted(before, [ticket(4, 'todo')]), true)
  assert.equal(hasShifted(before, [ticket(3, 'todo'), ticket(4, 'todo'), ticket(5, 'todo')]), false)
})
