import { useCallback } from 'react'
import { Link } from 'react-router'
import { api, type UpcomingPerson } from '../api'
import { Avatar } from '../Avatar'
import { countdown, longDate, shortDate } from '../dates'
import { Icon } from '../Icon'
import { LabelTag } from '../labels'
import { LoadFailed } from '../LoadFailed'
import { Notifications } from '../Notifications'
import { useLoad } from '../useLoad'

const BELL = 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4l2-2ZM10 20a2 2 0 0 0 4 0'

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

function HeroCountdown({ days }: { days: number }) {
  if (days < 2) return <p className="hero-when">{countdown(days)}</p>
  return (
    <p className="hero-when">
      <b>{days}</b> days
    </p>
  )
}

export function Upcoming() {
  const { data, failed } = useLoad(useCallback(() => Promise.all([api.upcoming(), api.reminders()]), []))

  if (failed) return <LoadFailed />
  if (!data) return null

  const [people, reminders] = data

  // Everyone whose birthday is the soonest one shares the highlighted card.
  const next = people.filter((person) => person.days_until === people[0].days_until)
  const later = people.slice(next.length)

  return (
    <>
      <h1>Upcoming</h1>
      {reminders.length > 0 && (
        <section className="reminders" aria-label="Reminders">
          <Icon d={BELL} />
          <ul>
            {reminders.map((person) => (
              <li key={person.id}>
                {person.name}'s birthday is {countdown(person.days_until).toLowerCase()}
              </li>
            ))}
          </ul>
        </section>
      )}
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
        {groupByDate(later).map((group) => (
          <li key={group[0].next_birthday} className="date-group" data-testid="date-group">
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
        ))}
      </ul>
      <Notifications />
    </>
  )
}
