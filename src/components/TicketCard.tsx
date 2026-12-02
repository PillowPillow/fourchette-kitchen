import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { Ticket } from '../contract.ts'
import { isCancelled } from '../lib/board.ts'
import { quantity, shortName } from '../lib/format.ts'
import { useLock } from '../lib/useLock.ts'

type Props = {
  ticket: Ticket
  onAdvance: (ticket: Ticket) => Promise<void>
}

export function TicketCard({ ticket, onAdvance }: Props) {
  const { busy, guard } = useLock()

  return (
    <article className="ticket-slip bg-card text-card-foreground flex flex-col gap-2 rounded-b-lg border-2 border-t-0 px-4 pt-5 pb-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-heading text-2xl font-extrabold">n° {ticket.number}</h3>
        <div className="flex gap-2">
          {isCancelled(ticket) && <Badge>Annulé</Badge>}
          <Badge variant="outline" className="rounded-full px-3 text-base">
            Table {ticket.table}
          </Badge>
        </div>
      </header>
      {ticket.allergies.length > 0 && (
        <p className="bg-destructive px-2 py-1 text-lg font-bold text-white">Allergie : {ticket.allergies.join(', ')}</p>
      )}
      <ul className="flex flex-col gap-1.5">
        {ticket.lines.map((line) => (
          <li key={line.id}>
            <div className="flex items-start justify-between gap-2">
              <span
                className={cn('min-w-0 text-xl font-semibold wrap-anywhere', line.cancelled && 'line-through decoration-2')}
              >
                {quantity(line.quantity, shortName(line.dish))}
              </span>
              {line.cancelled && <Badge>Annulé</Badge>}
            </div>
            {line.note !== null && (
              <p className="bg-accent w-fit max-w-full px-2 py-px text-lg font-bold wrap-anywhere">{line.note}</p>
            )}
          </li>
        ))}
      </ul>
      {ticket.status !== 'ready' && (
        <Button
          className="bg-accent text-accent-foreground hover:bg-accent/80 h-12 w-20 self-end text-2xl"
          aria-label={`Faire avancer le ticket n° ${ticket.number}`}
          disabled={busy}
          onClick={() => guard(() => onAdvance(ticket))}
        >
          →
        </Button>
      )}
    </article>
  )
}
