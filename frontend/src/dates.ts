// The interface is in English: dates use the browser's own English (so "May 12" in the US), or
// British English for any other language, which puts the day first as most of the world does.
export const LOCALE = navigator.language.startsWith('en') ? navigator.language : 'en-GB'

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

/** 12, 5 -> "12 May" (or "May 12"); "short" gives "12 May" with the month abbreviated. */
export function dayMonth(day: number, month: number, style: 'long' | 'short' = 'long'): string {
  // 2000 was a leap year, so 29 February exists.
  return new Date(2000, month - 1, day).toLocaleDateString(LOCALE, { day: 'numeric', month: style })
}

/** A birthday, with the year when it is known: "12 May 1990" or "12 May". */
export function birthDate(day: number, month: number, year: number | null): string {
  if (year === null) return dayMonth(day, month)
  return new Date(year, month - 1, day).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })
}

export function dateExists(day: number, month: number, year: number): boolean {
  const date = new Date(year, month - 1, day)
  return date.getMonth() === month - 1 && date.getDate() === day
}
