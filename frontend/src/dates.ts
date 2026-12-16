const LOCALE = 'en-GB'

export const WEEKDAYS = Array.from({ length: 7 }, (_, day) =>
  // 1 January 2024 was a Monday
  new Date(2024, 0, 1 + day).toLocaleDateString(LOCALE, { weekday: 'long' }),
)

export const MONTHS = Array.from({ length: 12 }, (_, month) =>
  new Date(2000, month, 1).toLocaleDateString(LOCALE, { month: 'long' }),
)

export function countdown(days: number): string {
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return `In ${days} days`
}

/** "2026-05-12" -> "Tuesday 12 May" */
export function longDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00`).toLocaleDateString(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}

/** "2026-05-12" -> "Tue 12 May" */
export function shortDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00`).toLocaleDateString(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

export function dateExists(day: number, month: number, year: number): boolean {
  const date = new Date(year, month - 1, day)
  return date.getMonth() === month - 1 && date.getDate() === day
}
