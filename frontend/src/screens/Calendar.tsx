import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { api, type Person } from '../api'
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

export function Calendar() {
  const { data, failed } = useLoad(useCallback(() => Promise.all([api.people(), api.labels()]), []))
  const today = new Date()
  const [shown, setShown] = useState({ year: today.getFullYear(), month: today.getMonth() })
  const [selectedDay, setSelectedDay] = useState<number>()

  if (failed) return <LoadFailed />
  if (!data) return null

  const [people, labels] = data
  const { year, month } = shown
  const birthdays = birthdaysByDay(people, year, month)
  const selected = (selectedDay && birthdays.get(selectedDay)) || []

  function show(date: Date) {
    setShown({ year: date.getFullYear(), month: date.getMonth() })
    setSelectedDay(undefined)
  }

  const isToday = (day: number) => new Date(year, month, day).toDateString() === today.toDateString()

  return (
    <>
      <div className="month-bar">
        <h1>
          {MONTHS[month]} {year}
        </h1>
        <button onClick={() => show(today)}>Today</button>
        <button aria-label="Previous month" onClick={() => show(new Date(year, month - 1, 1))}>
          ←
        </button>
        <button aria-label="Next month" onClick={() => show(new Date(year, month + 1, 1))}>
          →
        </button>
      </div>

      <table className="calendar">
        <thead>
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th key={weekday} scope="col" abbr={weekday}>
                {weekday.slice(0, 2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeksOf(year, month).map((week, index) => (
            <tr key={index}>
              {week.map((day, weekday) => {
                const celebrating = day ? birthdays.get(day) : undefined
                return (
                  <td key={weekday} aria-current={day && isToday(day) ? 'date' : undefined}>
                    {celebrating ? (
                      <button
                        aria-label={`${day} ${MONTHS[month]}: ${celebrating.map((person) => person.name).join(', ')}`}
                        aria-pressed={day === selectedDay}
                        style={dayColors(celebrating)}
                        onClick={() => setSelectedDay(day!)}
                      >
                        {day}
                      </button>
                    ) : (
                      <span>{day}</span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {selected.length > 0 ? (
        <section>
          <h2>
            {selectedDay} {MONTHS[month]}
          </h2>
          <ul className="rows" aria-label="Birthdays on this day">
            {selected.map((person) => (
              <li key={person.id}>
                <Link className="row" to={`/people/${person.id}`}>
                  <Avatar person={person} />
                  <span className="row-main">
                    <span className="row-name">{person.name}</span>
                    <span className="muted">
                      <LabelTag label={person.label} />
                    </span>
                  </span>
                  {person.birth_year !== null && person.birth_year < year && (
                    <span className="muted">turns {year - person.birth_year}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="muted">
          {birthdays.size === 0
            ? `No birthdays in ${MONTHS[month]}.`
            : 'Tap a coloured day to see whose birthday it is.'}
        </p>
      )}

      <footer>
        <ul className="legend" aria-label="Label colours">
          {labels.map((label) => (
            <li key={label.id}>
              <LabelTag label={label} />
            </li>
          ))}
        </ul>
        <Link className="text-link" to="/labels">
          Manage labels
        </Link>
      </footer>
    </>
  )
}
