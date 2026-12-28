/** Calendar-day helpers. A "day key" is YYYY-MM-DD in the user's own timezone. */

const DAY_MS = 24 * 60 * 60 * 1000

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return true
  } catch {
    return false
  }
}

export function dayKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  const part = (type: string) => parts.find((p) => p.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

/** Moves a day key by whole days. Works in UTC, so daylight saving never skips a day. */
export function addDays(key: string, days: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

export function weekdayLabel(key: string): string {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
}

/**
 * Consecutive active days ending today. A day without exercise only breaks the
 * streak once it is over, so if today is still empty we count from yesterday.
 */
export function calculateStreak(activeDays: ReadonlySet<string>, today: string): number {
  let day = activeDays.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (activeDays.has(day)) {
    streak += 1
    day = addDays(day, -1)
  }
  return streak
}
