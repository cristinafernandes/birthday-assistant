import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { api, type UpcomingPerson } from '../api'
import { Avatar } from '../Avatar'
import { countdown, longDate, shortDate } from '../dates'
import { Icon } from '../Icon'
import { LabelTag } from '../labels'
import { LoadFailed } from '../LoadFailed'
import { Notifications } from '../Notifications'
import { ReminderBanner } from '../ReminderBanner'
import { useLoad } from '../useLoad'

const GEAR =
  'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z'
const PAGE = 5 // date cards shown at first, and added by Show more
const DOWN = 'M12 5v14M6 13l6 6 6-6'

const ageText = ({ turning }: UpcomingPerson) => (turning === null ? '' : `turns ${turning}`)

/** People already sorted by date, in one group per date. */
function groupByDate(people: UpcomingPerson[]) {
  const groups: UpcomingPerson[][] = []
  for (const person of people) {
    const last = groups.at(-1)
    if (last && last[0].next_birthday === person.next_birthday) last.push(person)
    else groups.push([person])
  }
  return groups
}

function DayCard({ group }: { group: UpcomingPerson[] }) {
  return (
    <li className="date-group" data-testid="date-group">
      <div className="date-head">
        <h2>{shortDate(group[0].next_birthday)}</h2>
        <span className="muted">{countdown(group[0].days_until)}</span>
      </div>
      <ul>
        {group.map((person) => (
          <li key={person.id}>
            <Link className="row" to={`/people/${person.id}`}>
              <Avatar person={person} />
              <span className="row-main">
                <span className="row-name">{person.name}</span>
                <span className="muted">
                  <LabelTag label={person.label} /> {ageText(person)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </li>
  )
}

function HeroCountdown({ days }: { days: number }) {
  if (days < 2) return <p className="hero-when">{countdown(days)}</p>
  return (
    <p className="hero-when">
      <b>{days}</b> days
    </p>
  )
}

export function Upcoming() {
  const [shown, setShown] = useState(PAGE)
  const { data, failed } = useLoad(useCallback(() => Promise.all([api.upcoming(), api.reminders()]), []))

  if (failed) return <LoadFailed />
  if (!data) return null

  const [people, reminders] = data

  // Everyone whose birthday is the soonest one shares the highlighted card.
  const next = people.filter((person) => person.days_until === people[0].days_until)
  const later = groupByDate(people.slice(next.length))

  return (
    <>
      <div className="title-bar">
        <h1>Upcoming</h1>
        <div className="title-actions">
          <Link className="round settings-link" to="/settings" aria-label="Settings">
            <Icon d={GEAR} />
          </Link>
          <Notifications />
        </div>
      </div>
      <ReminderBanner reminders={reminders} />
      {people.length === 0 && (
        <div className="empty">
          <p>No birthdays saved yet.</p>
          <Link className="primary" to="/people/new">
            Add the first one
          </Link>
        </div>
      )}
      {next.length > 0 && (
        <section className="hero" aria-label="Next birthday">
          <HeroCountdown days={next[0].days_until} />
          <p className="hero-date">{longDate(next[0].next_birthday)}</p>
          <ul className="hero-people">
            {next.map((person) => (
              <li key={person.id}>
                <Link className="hero-person" to={`/people/${person.id}`}>
                  <Avatar person={person} />
                  <span className="row-main">
                    <span className="row-name">{person.name}</span>
                    <span className="hero-meta">
                      <LabelTag label={person.label} />
                      {ageText(person) && <span>{ageText(person)}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ul className="day-cards" aria-label="Later birthdays">
        {later.slice(0, shown).map((group) => (
          <DayCard key={group[0].next_birthday} group={group} />
        ))}
      </ul>
      {later.length > shown && (
        <div className="more">
          <div className="peek" aria-hidden="true" inert>
            <DayCard group={later[shown]} />
          </div>
          <button className="round" aria-label="Show more birthdays" onClick={() => setShown(shown + PAGE)}>
            <Icon d={DOWN} />
          </button>
        </div>
      )}
    </>
  )
}
