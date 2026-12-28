/** Calendar-day helpers for demo mode, matching server/src/utils/days.ts. Keys are YYYY-MM-DD in local time. */

export function userTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function dayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function addDays(key: string, days: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

export function weekdayLabel(key: string): string {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
}

/** An empty today does not break the streak until the day is over. */
export function calculateStreak(activeDays: ReadonlySet<string>, today: string): number {
  let day = activeDays.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (activeDays.has(day)) {
    streak += 1
    day = addDays(day, -1)
  }
  return streak
}
