/** Measures how long a session has been running, leaving out the time it was paused. */
export class SessionClock {
  private accumulatedMs = 0
  private runningSince: number | null = null

  start(now: number) {
    this.accumulatedMs = 0
    this.runningSince = now
  }

  pause(now: number) {
    this.accumulatedMs = this.elapsedMs(now)
    this.runningSince = null
  }

  resume(now: number) {
    if (this.runningSince === null) this.runningSince = now
  }

  elapsedMs(now: number): number {
    return this.accumulatedMs + (this.runningSince === null ? 0 : now - this.runningSince)
  }
}

export function formatDuration(totalSeconds: number): string {
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`
}
