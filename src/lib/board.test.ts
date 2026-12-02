import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Ticket, TicketStatus } from '../contract.ts'
import { COLUMNS, isCancelled, ticketsIn } from './board.ts'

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
