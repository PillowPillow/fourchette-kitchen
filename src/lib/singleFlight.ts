export function singleFlight(task: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | null = null
  let queued: Promise<void> | null = null

  function start(): Promise<void> {
    running = task().finally(() => {
      running = null
    })
    return running
  }

  return () => {
    if (queued !== null) return queued
    if (running === null) return start()
    queued = running
      .catch(() => {})
      .then(() => {
        queued = null
        return start()
      })
    return queued
  }
}
