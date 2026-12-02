import type { Ticket } from '../contract.ts'
import { COLUMNS, ticketsIn } from '../lib/board.ts'
import { TicketCard } from './TicketCard.tsx'

type Props = {
  tickets: Ticket[]
  onAdvance: (ticket: Ticket) => Promise<void>
}

export function Board({ tickets, onAdvance }: Props) {
  return (
    <div className="grid gap-6 lg:h-full lg:grid-cols-3">
      {COLUMNS.map(({ status, title }) => {
        const shown = ticketsIn(tickets, status)
        return (
          <section
            key={status}
            className="bg-column border-column-border flex min-h-0 flex-col gap-4 rounded-xl border-2 p-4"
          >
            <h2 className="font-heading border-on-screen/60 border-b-2 border-dashed pb-3 text-center text-2xl font-bold">
              {title} ({shown.length})
            </h2>
            {shown.length === 0 ? (
              <p className="text-center">Aucun ticket</p>
            ) : (
              <ul className="flex min-h-0 flex-col gap-4 overflow-y-auto [scrollbar-color:var(--column-border)_transparent]">
                {shown.map((ticket) => (
                  <li key={ticket.id}>
                    <TicketCard ticket={ticket} onAdvance={onAdvance} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
