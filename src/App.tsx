import { Alert, AlertDescription } from '@/components/ui/alert'

export function App() {
  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-4 p-6">
      <header>
        <h1 className="text-2xl font-semibold">Fourchette & Cie — Cuisine</h1>
      </header>
      <Alert role="note">
        <AlertDescription>
          Données fictives de formation. Toute ressemblance avec un restaurant rentable serait fortuite.
        </AlertDescription>
      </Alert>
      <main className="flex-1">
        <p>Écran vide. Tout reste à construire.</p>
      </main>
      <footer className="text-muted-foreground text-sm">
        Fourchette & Cie — Solutions de restauration à taille humaine
      </footer>
    </div>
  )
}
