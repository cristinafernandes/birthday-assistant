import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { api, type Person } from '../api'
import { Calendar } from './Calendar'

const FAMILY = { id: 1, name: 'Family', color: '#e8635a' }
const WORK = { id: 2, name: 'Work', color: '#5b84f0' }

let nextId = 1

function person(name: string, day: number, month: number, extra: Partial<Person> = {}): Person {
  return {
    id: nextId++, name, birth_day: day, birth_month: month, birth_year: null, notes: null,
    label: FAMILY, label_id: 1, reminder_enabled: true, reminder_days_before: 1, ...extra,
  }
}

async function showCalendar(today: string, people: Person[]) {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${today}T12:00`) })
  vi.spyOn(api, 'people').mockResolvedValue(people)
  vi.spyOn(api, 'labels').mockResolvedValue([FAMILY, WORK].map((label) => ({ ...label, people: 0 })))
  render(<Calendar />, { wrapper: MemoryRouter })
  await screen.findByRole('table')
  return userEvent.setup()
}

const weeks = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent).join(' '))

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('lays out the month with weeks starting on Monday', async () => {
  await showCalendar('2026-05-12', []) // 1 May 2026 is a Friday

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('May 2026')
  expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent('Mo')
  expect(weeks()[0].trim()).toBe('1 2 3')
  expect(weeks()[1]).toBe('4 5 6 7 8 9 10')
  expect(weeks().at(-1)).toBe('25 26 27 28 29 30 31')
})

test.each([
  ['2026-06-15', '1 2 3 4 5 6 7'], // starts on a Monday
  ['2026-03-15', '1'], // starts on a Sunday
])('the first week of the month of %s is "%s"', async (today, firstWeek) => {
  await showCalendar(today, [])

  expect(weeks()[0].trim()).toBe(firstWeek)
})

test('marks today, in its own month only', async () => {
  const user = await showCalendar('2026-05-12', [])
  const today = () => screen.getAllByRole('cell').filter((cell) => cell.hasAttribute('aria-current'))

  expect(today()).toHaveLength(1)
  expect(today()[0]).toHaveTextContent('12')

  await user.click(screen.getByRole('button', { name: 'Next month' }))
  expect(today()).toHaveLength(0)
})

test('moves across the year boundary and back to today', async () => {
  const user = await showCalendar('2026-12-31', [])
  const heading = screen.getByRole('heading', { level: 1 })

  await user.click(screen.getByRole('button', { name: 'Next month' }))
  expect(heading).toHaveTextContent('January 2027')
  await user.click(screen.getByRole('button', { name: 'Previous month' }))
  expect(heading).toHaveTextContent('December 2026')
  await user.click(screen.getByRole('button', { name: 'Previous month' }))
  expect(heading).toHaveTextContent('November 2026')
  await user.click(screen.getByRole('button', { name: 'Today' }))
  expect(heading).toHaveTextContent('December 2026')
})

test('only days with birthdays can be opened, and show who it is', async () => {
  const user = await showCalendar('2026-05-12', [
    person('Ana', 20, 5, { birth_year: 1990 }),
    person('Rui', 20, 6),
  ])
  expect(screen.getAllByRole('button', { name: /May:/ })).toHaveLength(1)

  await user.click(screen.getByRole('button', { name: '20 May: Ana' }))

  const link = within(screen.getByRole('list', { name: 'Birthdays on this day' })).getByRole('link')
  expect(link).toHaveTextContent(/Ana.*Family.*turns 36/)
})

test('a day takes the colour of its label', async () => {
  await showCalendar('2026-05-12', [person('Ana', 20, 5), person('Rui', 20, 5)])

  const { background } = screen.getByRole('button', { name: '20 May: Ana, Rui' }).style
  expect(background).toContain('rgb(232, 99, 90) 0%, rgb(232, 99, 90) 100%')
  expect(background.match(/rgb/g)).toHaveLength(2) // one band
})

test('a day shared by several labels is split between their colours', async () => {
  await showCalendar('2026-05-12', [
    person('Ana', 20, 5),
    person('Rui', 20, 5, { label: WORK, label_id: 2 }),
  ])

  const { background } = screen.getByRole('button', { name: '20 May: Ana, Rui' }).style
  expect(background).toContain('rgb(232, 99, 90) 0%, rgb(232, 99, 90) 50%')
  expect(background).toContain('rgb(91, 132, 240) 50%, rgb(91, 132, 240) 100%')
})

test.each([
  ['2027-02-10', '28 February: Ana'],
  ['2028-02-10', '29 February: Ana'],
])('someone born on 29 February, seen on %s, is on "%s"', async (today, day) => {
  await showCalendar(today, [person('Ana', 29, 2)])

  expect(screen.getByRole('button', { name: day })).toBeInTheDocument()
})

test('does not show birthdays from before someone was born', async () => {
  const user = await showCalendar('2026-05-12', [person('Baby', 20, 4, { birth_year: 2026 })])
  const back = () => user.click(screen.getByRole('button', { name: 'Previous month' }))

  await back()
  expect(screen.getByRole('button', { name: '20 April: Baby' })).toBeInTheDocument()
  for (let month = 0; month < 12; month++) await back()
  expect(screen.getByText('No birthdays in April.')).toBeInTheDocument()
})

test.each([
  ['#f8e06a', 'rgb(18, 36, 29)'], // dark text on a light colour
  ['#1a237e', 'rgb(255, 255, 255)'], // white text on a dark one
])('the day number stays readable on %s', async (color, text) => {
  await showCalendar('2026-05-12', [person('Ana', 20, 5, { label: { ...FAMILY, color } })])

  expect(screen.getByRole('button', { name: '20 May: Ana' }).style.color).toBe(text)
})

test('a day mixing light and dark colours gets outlined white text', async () => {
  await showCalendar('2026-05-12', [
    person('Ana', 20, 5),
    person('Rui', 20, 5, { label: { ...WORK, color: '#1a237e' }, label_id: 2 }),
  ])

  const { style } = screen.getByRole('button', { name: '20 May: Ana, Rui' })
  expect(style.color).toBe('rgb(255, 255, 255)')
  expect(style.textShadow).not.toBe('')
})

// Picking and clearing

const list = () => screen.queryByRole('list', { name: 'Birthdays on this day' })

test('tapping the picked day again clears it', async () => {
  const user = await showCalendar('2026-05-12', [person('Ana', 20, 5)])
  const day = screen.getByRole('button', { name: '20 May: Ana' })

  await user.click(day)
  expect(day).toHaveAttribute('aria-pressed', 'true')
  expect(list()).toBeInTheDocument()

  await user.click(day)
  expect(day).toHaveAttribute('aria-pressed', 'false')
  expect(list()).not.toBeInTheDocument()
})

test('tapping outside the calendar, or an empty day, clears what was picked', async () => {
  const user = await showCalendar('2026-05-12', [person('Ana', 20, 5)])
  const day = screen.getByRole('button', { name: '20 May: Ana' })

  await user.click(day)
  await user.click(document.body)
  expect(list()).not.toBeInTheDocument()

  await user.click(day)
  await user.click(screen.getByText('21'))
  expect(list()).not.toBeInTheDocument()
})

// Labels

test('picking a label fades the other days and lists its birthdays in the month', async () => {
  const user = await showCalendar('2026-05-12', [
    person('Rui', 25, 5, { label: WORK, label_id: 2 }),
    person('Ana', 20, 5, { birth_year: 1990 }),
    person('Eva', 3, 5),
    person('Leo', 3, 6),
  ])

  await user.click(screen.getByRole('button', { name: 'Family' }))

  expect(screen.getByRole('button', { name: 'Family' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: '20 May: Ana' })).not.toHaveClass('faded')
  expect(screen.getByRole('button', { name: '25 May: Rui' })).toHaveClass('faded')
  expect(screen.getByRole('heading', { name: 'Family in May' })).toBeInTheDocument()
  const rows = within(screen.getByRole('list', { name: 'Birthdays labelled Family' })).getAllByRole('link')
  expect(rows.map((row) => row.textContent)).toEqual([
    expect.stringMatching(/Eva.*3 May/),
    expect.stringMatching(/Ana.*20 May, turns 36/),
  ])
})

test('a shared day shows only the picked label colour', async () => {
  const user = await showCalendar('2026-05-12', [person('Ana', 20, 5), person('Rui', 20, 5, { label: WORK, label_id: 2 })])

  await user.click(screen.getByRole('button', { name: 'Work' }))

  const { background } = screen.getByRole('button', { name: '20 May: Ana, Rui' }).style
  expect(background).toContain('rgb(91, 132, 240)')
  expect(background).not.toContain('rgb(232, 99, 90)')
})

test('the picked label stays when changing month, and clears when tapped again', async () => {
  const user = await showCalendar('2026-05-12', [person('Leo', 3, 6)])
  const family = screen.getByRole('button', { name: 'Family' })

  await user.click(family)
  expect(screen.getByText('No Family birthdays in May.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Next month' }))
  expect(screen.getByRole('heading', { name: 'Family in June' })).toBeInTheDocument()

  await user.click(family)
  expect(family).toHaveAttribute('aria-pressed', 'false')
  expect(screen.queryByRole('heading', { name: 'Family in June' })).not.toBeInTheDocument()
})

test('picking a day clears the label, and the other way round', async () => {
  const user = await showCalendar('2026-05-12', [person('Ana', 20, 5)])

  await user.click(screen.getByRole('button', { name: 'Family' }))
  await user.click(screen.getByRole('button', { name: '20 May: Ana' }))
  expect(screen.getByRole('button', { name: 'Family' })).toHaveAttribute('aria-pressed', 'false')

  await user.click(screen.getByRole('button', { name: 'Family' }))
  expect(list()).not.toBeInTheDocument()
})

// Year view

test('the year view shows all twelve months and moves by year', async () => {
  const user = await showCalendar('2026-05-12', [person('Ana', 20, 5), person('Leo', 3, 11)])

  await user.click(screen.getByRole('button', { name: 'Year' }))

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('2026')
  expect(screen.getAllByRole('table')).toHaveLength(12)
  expect(screen.getByRole('table', { name: 'November' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '3 November: Leo' })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Next year' }))
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('2027')

  await user.click(screen.getByRole('button', { name: 'Month' }))
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('May 2027')
})

test('in the year view, a label lists its birthdays for the whole year', async () => {
  const user = await showCalendar('2026-05-12', [
    person('Leo', 3, 11),
    person('Ana', 20, 5),
    person('Rui', 1, 1, { label: WORK, label_id: 2 }),
  ])
  await user.click(screen.getByRole('button', { name: 'Year' }))

  await user.click(screen.getByRole('button', { name: 'Family' }))

  expect(screen.getByRole('heading', { name: 'Family in 2026' })).toBeInTheDocument()
  const rows = within(screen.getByRole('list', { name: 'Birthdays labelled Family' })).getAllByRole('link')
  expect(rows.map((row) => row.textContent)).toEqual([expect.stringMatching(/Ana.*20 May/), expect.stringMatching(/Leo.*3 Nov/)])
})

test('in the year view, tapping a day lists its people', async () => {
  const user = await showCalendar('2026-05-12', [person('Leo', 3, 11)])
  await user.click(screen.getByRole('button', { name: 'Year' }))

  await user.click(screen.getByRole('button', { name: '3 November: Leo' }))

  expect(screen.getByRole('heading', { name: '3 November' })).toBeInTheDocument()
  expect(within(list()!).getByRole('link')).toHaveTextContent('Leo')
})
