import type { Ticket, TicketStatus } from '../contract.ts'

export const COLUMNS: { status: TicketStatus; title: string }[] = [
  { status: 'todo', title: 'À faire' },
  { status: 'in-progress', title: 'En cours' },
  { status: 'ready', title: 'Prêt' },
]

export function ticketsIn(tickets: Ticket[], status: TicketStatus): Ticket[] {
  return tickets.filter((ticket) => ticket.status === status)
}

export function isCancelled(ticket: Ticket): boolean {
  return ticket.lines.every((line) => line.cancelled)
}
