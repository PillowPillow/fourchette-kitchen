import { useEffect, useMemo, useRef, useState } from 'react'
import { call, sentence } from './api.ts'
import { singleFlight } from './singleFlight.ts'

export function useData<T>(url: string | null): {
  data: T | null
  error: string | null
  reload: () => Promise<void>
} {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)

  const currentUrl = useRef(url)
  currentUrl.current = url

  // Un rechargement demandé pendant un autre attend sa fin : une API lente ne perd aucune réponse.
  const reload = useMemo(
    () =>
      singleFlight(async () => {
        if (url === null) {
          setData(null)
          setError(null)
          return
        }
        try {
          const received = await call<T>('GET', url)
          if (currentUrl.current !== url) return
          setData(received)
          setError(null)
        } catch (e) {
          if (currentUrl.current !== url) return
          setError(sentence(e))
        }
      }),
    [url],
  )

  useEffect(() => {
    const onFocus = () => void reload()
    onFocus()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [reload])

  return { data, error, reload }
}
