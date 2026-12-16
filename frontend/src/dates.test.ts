import { expect, test } from 'vitest'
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
