import { Alert, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

type Props = {
  message: string
  onRetry: () => void
}

export function LoadError({ message, onRetry }: Props) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Alert variant="destructive" role="alert">
        <AlertTitle className="text-xl font-bold">{message}</AlertTitle>
      </Alert>
      <Button variant="outline" onClick={onRetry}>
        Réessayer
      </Button>
    </div>
  )
}
