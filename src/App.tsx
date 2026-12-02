import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Board } from './components/Board.tsx'
import { LoadError } from './components/LoadError.tsx'
import type { Ticket } from './contract.ts'
import { call, sentence } from './lib/api.ts'
import { hasShifted } from './lib/board.ts'
import { createHold } from './lib/hold.ts'
import { poll } from './lib/poll.ts'
import { useData } from './lib/useData.ts'

const REFRESH_MS = 5000
const HOLD_MS = 500

export function App() {
  const { data: tickets, error: loadError, reload } = useData<Ticket[]>('/api/kitchen/tickets')
  const [pressErrors, setPressErrors] = useState<Record<number, string>>({})
  const [hold] = useState(() => createHold(HOLD_MS))
  const shown = useRef<Ticket[]>([])

  useEffect(() => poll(reload, REFRESH_MS), [reload])

  // Un second appui tomberait sur le ticket venu prendre la place de celui qui vient de partir.
  useLayoutEffect(() => {
    if (tickets === null) return
    if (hasShifted(shown.current, tickets)) hold.start()
    shown.current = tickets
  }, [tickets, hold])

  function forget(number: number) {
    setPressErrors(({ [number]: _, ...others }) => others)
  }

  async function advance(ticket: Ticket) {
    if (hold.active()) return
    try {
      await call<Ticket>('POST', `/api/kitchen/tickets/${ticket.id}/advance`, { from: ticket.status })
      forget(ticket.number)
    } catch (e) {
      const message = sentence(e)
      setPressErrors((errors) => ({ ...errors, [ticket.number]: message }))
    }
    await reload()
  }

  return (
    <div className="flex min-h-screen flex-col gap-4 p-6 lg:h-screen">
      <header className="border-accent border-b-4 pb-3">
        <h1 className="font-heading text-3xl font-extrabold tracking-tight">Fourchette & Cie — Cuisine</h1>
      </header>
      <Alert role="note">
        <AlertDescription className="text-card-foreground font-semibold">
          Données fictives de formation. Toute ressemblance avec un restaurant rentable serait fortuite.
        </AlertDescription>
      </Alert>
      <div className="sticky top-0 z-10 flex flex-col gap-2 empty:hidden">
        {loadError !== null && tickets !== null && (
          <Alert variant="destructive" role="alert">
            <AlertTitle className="text-xl font-bold">{loadError}</AlertTitle>
          </Alert>
        )}
        {Object.entries(pressErrors).map(([number, message]) => (
          <Alert key={number} variant="destructive" role="alert" className="flex items-center justify-between gap-4">
            <AlertTitle className="text-xl font-bold">
              n° {number} : {message}
            </AlertTitle>
            <AlertDescription>
              <Button variant="outline" onClick={() => forget(Number(number))}>
                Fermer
              </Button>
            </AlertDescription>
          </Alert>
        ))}
      </div>
      <main className="min-h-0 flex-1">
        {tickets !== null && <Board tickets={tickets} onAdvance={advance} />}
        {tickets === null && loadError !== null && <LoadError message={loadError} onRetry={reload} />}
      </main>
      <footer className="text-[15px] font-semibold">Fourchette & Cie — Solutions de restauration à taille humaine</footer>
    </div>
  )
}
