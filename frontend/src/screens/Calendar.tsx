import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api, type Label, type Person } from '../api'
import { Avatar } from '../Avatar'
import { MONTHS, WEEKDAYS } from '../dates'
import { LabelTag, textOn } from '../labels'
import { LoadFailed } from '../LoadFailed'
import { useLoad } from '../useLoad'

/** Day of the month -> people with a birthday then. Feb 29 falls on Feb 28 in non-leap years. */
function birthdaysByDay(people: Person[], year: number, month: number) {
  const lastDay = new Date(year, month + 1, 0).getDate()
  const days = new Map<number, Person[]>()
  for (const person of people) {
    const born = person.birth_year === null || person.birth_year <= year
    if (person.birth_month !== month + 1 || !born) continue
    const day = Math.min(person.birth_day, lastDay)
    days.set(day, [...(days.get(day) ?? []), person])
  }
  return days
}

/** The weeks of a month, Monday first, with null for days outside it. */
function weeksOf(year: number, month: number) {
  const blanks = (new Date(year, month, 1).getDay() + 6) % 7
  const days = new Date(year, month + 1, 0).getDate()
  const cells = Array.from({ length: Math.ceil((blanks + days) / 7) * 7 }, (_, cell) => {
    const day = cell - blanks + 1
    return day >= 1 && day <= days ? day : null
  })
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7))
}

/** One label gives a plain colour; several split the day into equal bands. */
function dayColors(people: Person[]) {
  const colors = [...new Set(people.map((person) => person.label.color))]
  const size = 100 / colors.length
  const bands = colors.map((color, index) => `${color} ${index * size}% ${(index + 1) * size}%`)
  return { background: `linear-gradient(135deg, ${bands.join(', ')})`, ...textOn(colors) }
}

type View = 'month' | 'year'

interface Selection {
  label?: number // a label picked in the legend
  day?: { month: number; day: number } // a day picked in the calendar
}

interface MonthProps {
  year: number
  month: number
  people: Person[]
  selection: Selection
  compact?: boolean
  onDay: (month: number, day: number) => void
  onPlainDay: () => void
}

/** One month. Days with birthdays are coloured buttons; with a label picked, its days stand out. */
function Month({ year, month, people, selection, compact, onDay, onPlainDay }: MonthProps) {
  const birthdays = birthdaysByDay(people, year, month)
  const today = new Date().toDateString()

  return (
    <table className={compact ? 'calendar mini' : 'calendar'} aria-label={compact ? MONTHS[month] : undefined}>
      <thead>
        <tr>
          {WEEKDAYS.map((weekday) => (
            <th key={weekday} scope="col" abbr={weekday}>
              {compact ? weekday[0] : weekday.slice(0, 2)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeksOf(year, month).map((week, index) => (
          <tr key={index}>
            {week.map((day, weekday) => {
              const celebrating = day ? birthdays.get(day) : undefined
              const isToday = day && new Date(year, month, day).toDateString() === today
              const labelled = celebrating?.filter((person) => person.label.id === selection.label)
              const faded = selection.label !== undefined && !labelled?.length
              return (
                <td key={weekday} aria-current={isToday ? 'date' : undefined}>
                  {celebrating ? (
                    <button
                      aria-label={`${day} ${MONTHS[month]}: ${celebrating.map((person) => person.name).join(', ')}`}
                      aria-pressed={selection.day?.month === month && selection.day.day === day}
                      className={faded ? 'faded' : undefined}
                      style={dayColors(labelled?.length ? labelled : celebrating)}
                      onClick={() => onDay(month, day!)}
                    >
                      {day}
                    </button>
                  ) : (
                    <span onClick={day ? onPlainDay : undefined}>{day}</span>
                  )}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** People with their birthday that year, as rows linking to them. */
function People({ people, year, name, withDates }: { people: Person[]; year: number; name: string; withDates?: boolean }) {
  return (
    <ul className="rows" aria-label={name}>
      {people.map((person) => (
        <li key={person.id}>
          <Link className="row" to={`/people/${person.id}`}>
            <Avatar person={person} />
            <span className="row-main">
              <span className="row-name">{person.name}</span>
              <span className="muted">
                <LabelTag label={person.label} />
              </span>
            </span>
            <span className="muted">
              {withDates && `${person.birth_day} ${MONTHS[person.birth_month - 1].slice(0, 3)}`}
              {withDates && person.birth_year !== null && person.birth_year < year && ', '}
              {person.birth_year !== null && person.birth_year < year && `turns ${year - person.birth_year}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function Calendar() {
  const { data, failed } = useLoad(useCallback(() => Promise.all([api.people(), api.labels()]), []))
  const today = new Date()
  const [view, setView] = useState<View>('month')
  const [shown, setShown] = useState({ year: today.getFullYear(), month: today.getMonth() })
  const [selection, setSelection] = useState<Selection>({})
  const screen = useRef<HTMLDivElement>(null)
  const anything = selection.label !== undefined || selection.day !== undefined

  // Tapping outside the calendar clears what was picked.
  useEffect(() => {
    if (!anything) return
    const clear = (event: PointerEvent) => {
      if (!screen.current?.contains(event.target as Node)) setSelection({})
    }
    document.addEventListener('pointerdown', clear)
    return () => document.removeEventListener('pointerdown', clear)
  }, [anything])

  if (failed) return <LoadFailed />
  if (!data) return null

  const [allPeople, labels] = data
  const { year, month } = shown
  const people = allPeople.filter((person) => person.birth_year === null || person.birth_year <= year)
  const months = view === 'month' ? [month] : MONTHS.map((_, index) => index)

  function move(by: number) {
    const date = view === 'month' ? new Date(year, month + by, 1) : new Date(year + by, month, 1)
    setShown({ year: date.getFullYear(), month: date.getMonth() })
    setSelection({ label: selection.label }) // a picked label stays; a picked day does not
  }

  function pickDay(pickedMonth: number, day: number) {
    const again = selection.day?.month === pickedMonth && selection.day.day === day
    setSelection(again ? {} : { day: { month: pickedMonth, day } })
  }

  function pickLabel(label: Label) {
    setSelection(selection.label === label.id ? {} : { label: label.id })
  }

  function switchTo(next: View) {
    setView(next)
    setSelection({ label: selection.label })
  }

  // What the list under the calendar shows
  let list
  const period = view === 'month' ? MONTHS[month] : String(year)
  if (selection.day) {
    const { month: m, day } = selection.day
    const onDay = birthdaysByDay(people, year, m).get(day) ?? []
    list = (
      <section>
        <h2>
          {day} {MONTHS[m]}
        </h2>
        <People people={onDay} year={year} name="Birthdays on this day" />
      </section>
    )
  } else if (selection.label !== undefined) {
    const label = labels.find((l) => l.id === selection.label)!
    const labelled = months
      .flatMap((m) => [...birthdaysByDay(people, year, m)].sort(([a], [b]) => a - b).flatMap(([, ps]) => ps))
      .filter((person) => person.label.id === label.id)
    list = (
      <section>
        <h2>
          {label.name} in {period}
        </h2>
        {labelled.length ? (
          <People people={labelled} year={year} name={`Birthdays labelled ${label.name}`} withDates />
        ) : (
          <p className="muted">
            No {label.name} birthdays in {period}.
          </p>
        )}
      </section>
    )
  } else {
    const any = months.some((m) => birthdaysByDay(people, year, m).size > 0)
    list = (
      <p className="muted">
        {any ? 'Tap a coloured day to see whose birthday it is, or a label to see all of its days.' : `No birthdays in ${period}.`}
      </p>
    )
  }

  return (
    <div ref={screen} className="calendar-screen">
      <div className="month-bar">
        <h1>{view === 'month' ? `${MONTHS[month]} ${year}` : year}</h1>
        <button
          onClick={() => {
            setShown({ year: today.getFullYear(), month: today.getMonth() })
            setSelection({ label: selection.label })
          }}
        >
          Today
        </button>
        <button aria-label={view === 'month' ? 'Previous month' : 'Previous year'} onClick={() => move(-1)}>
          ←
        </button>
        <button aria-label={view === 'month' ? 'Next month' : 'Next year'} onClick={() => move(1)}>
          →
        </button>
        <div className="view-switch" role="group" aria-label="Show">
          {(['month', 'year'] as const).map((option) => (
            <button key={option} aria-pressed={view === option} onClick={() => switchTo(option)}>
              {option === 'month' ? 'Month' : 'Year'}
            </button>
          ))}
        </div>
      </div>

      {view === 'month' ? (
        <Month
          year={year}
          month={month}
          people={people}
          selection={selection}
          onDay={pickDay}
          onPlainDay={() => setSelection({})}
        />
      ) : (
        <div className="year-grid">
          {months.map((m) => (
            <section key={m} className="mini-month">
              <h2>{MONTHS[m]}</h2>
              <Month
                year={year}
                month={m}
                people={people}
                selection={selection}
                compact
                onDay={pickDay}
                onPlainDay={() => setSelection({})}
              />
            </section>
          ))}
        </div>
      )}

      {list}

      <footer>
        <ul className="legend" aria-label="Labels">
          {labels.map((label) => (
            <li key={label.id}>
              <button
                className="legend-label"
                aria-pressed={selection.label === label.id}
                onClick={() => pickLabel(label)}
              >
                <LabelTag label={label} />
              </button>
            </li>
          ))}
        </ul>
        <Link className="text-link" to="/labels">
          Manage labels
        </Link>
      </footer>
    </div>
  )
}
