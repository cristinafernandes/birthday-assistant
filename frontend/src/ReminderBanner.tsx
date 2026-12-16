import { useState } from 'react'
import type { UpcomingPerson } from './api'
import { countdown } from './dates'
import { Icon } from './Icon'
import { BELL } from './Notifications'

const STORAGE_KEY = 'reminders-dismissed' // on this device: { day, ids }
const CLOSE = 'M6 6l12 12M18 6 6 18'

const todayKey = () => new Date().toLocaleDateString('en-CA') // "2026-12-15", in local time

function dismissedToday(): number[] {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
  return saved?.day === todayKey() ? saved.ids : []
}

/** Today's reminders. Can be dismissed for the rest of the day, unless a new reminder appears. */
export function ReminderBanner({ reminders }: { reminders: UpcomingPerson[] }) {
  const [dismissed, setDismissed] = useState(dismissedToday)

  if (reminders.every((person) => dismissed.includes(person.id))) return null

  function dismiss() {
    const ids = reminders.map((person) => person.id)
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ day: todayKey(), ids }))
    setDismissed(ids)
  }

  return (
    <section className="reminders" aria-label="Reminders">
      <Icon d={BELL} />
      <ul>
        {reminders.map((person) => (
          <li key={person.id}>
            {person.name}'s birthday is {countdown(person.days_until).toLowerCase()}
          </li>
        ))}
      </ul>
      <button className="dismiss" aria-label="Hide reminders for today" onClick={dismiss}>
        <Icon d={CLOSE} />
      </button>
    </section>
  )
}
