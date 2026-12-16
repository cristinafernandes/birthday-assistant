import { afterEach, expect, test, vi } from 'vitest'
import { countdown, longDate, shortDate } from './dates'

test.each([
  [0, 'Today'],
  [1, 'Tomorrow'],
  [2, 'In 2 days'],
])('%i days away reads "%s"', (days, text) => {
  expect(countdown(days)).toBe(text)
})

test('writes a date out in full', () => {
  expect(longDate('2026-05-12')).toBe('Tuesday 12 May')
})

test('writes a date out briefly', () => {
  expect(shortDate('2026-05-12')).toBe('Tue 12 May')
})

/** The dates module as a browser set to `language` would load it. */
async function datesIn(language: string) {
  Object.defineProperty(navigator, 'language', { value: language, configurable: true })
  vi.resetModules()
  return import('./dates')
}

afterEach(() => {
  Object.defineProperty(navigator, 'language', { value: 'en-GB', configurable: true }) // as in test-setup.ts
})

test('American English puts the month first', async () => {
  const dates = await datesIn('en-US')
  expect(dates.longDate('2026-05-12')).toBe('Tuesday, May 12')
  expect(dates.shortDate('2026-05-12')).toBe('Tue, May 12')
  expect(dates.dayMonth(12, 5)).toBe('May 12')
  expect(dates.birthDate(12, 5, 1990)).toBe('May 12, 1990')
})

test('British English puts the day first', async () => {
  const dates = await datesIn('en-GB')
  expect(dates.dayMonth(12, 5)).toBe('12 May')
  expect(dates.dayMonth(12, 5, 'short')).toBe('12 May')
  expect(dates.dayMonth(29, 2)).toBe('29 February')
  expect(dates.birthDate(12, 5, 1990)).toBe('12 May 1990')
  expect(dates.birthDate(12, 5, null)).toBe('12 May')
})

test('other languages keep English words, with the day first', async () => {
  const dates = await datesIn('pt-PT')
  expect(dates.longDate('2026-05-12')).toBe('Tuesday 12 May')
  expect(dates.MONTHS[0]).toBe('January')
  expect(dates.WEEKDAYS[0]).toBe('Monday')
})
