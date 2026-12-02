import { useEffect, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Board } from './components/Board.tsx'
import { LoadError } from './components/LoadError.tsx'
import type { Ticket } from './contract.ts'
import { call, sentence } from './lib/api.ts'
import { poll } from './lib/poll.ts'
import { useData } from './lib/useData.ts'

const REFRESH_MS = 5000

export function App() {
  const { data: tickets, error: loadError, reload } = useData<Ticket[]>('/api/kitchen/tickets')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => poll(reload, REFRESH_MS), [reload])

  async function advance(ticket: Ticket) {
    try {
      await call<Ticket>('POST', `/api/kitchen/tickets/${ticket.id}/advance`, { from: ticket.status })
      setError(null)
    } catch (e) {
      setError(sentence(e))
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
      {loadError !== null && tickets !== null && (
        <Alert variant="destructive" role="alert">
          <AlertTitle className="text-xl font-bold">{loadError}</AlertTitle>
        </Alert>
      )}
      {error !== null && (
        <Alert variant="destructive" role="alert" className="flex items-center justify-between gap-4">
          <AlertTitle className="text-xl font-bold">{error}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" size="sm" onClick={() => setError(null)}>
              Fermer
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <main className="min-h-0 flex-1">
        {tickets !== null && <Board tickets={tickets} onAdvance={advance} />}
        {tickets === null && loadError !== null && <LoadError message={loadError} onRetry={reload} />}
      </main>
      <footer className="text-[15px] font-semibold">Fourchette & Cie — Solutions de restauration à taille humaine</footer>
    </div>
  )
}
