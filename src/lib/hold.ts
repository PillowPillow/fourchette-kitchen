export function createHold(durationMs: number, now: () => number = Date.now): { start: () => void; active: () => boolean } {
  let until = 0
  return {
    start: () => {
      until = now() + durationMs
    },
    active: () => now() < until,
  }
}
