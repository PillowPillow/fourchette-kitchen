export function poll(task: () => Promise<void>, delayMs: number): () => void {
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined

  function schedule() {
    if (stopped) return
    timer = setTimeout(() => void task().then(schedule, schedule), delayMs)
  }

  schedule()
  return () => {
    stopped = true
    clearTimeout(timer)
  }
}
