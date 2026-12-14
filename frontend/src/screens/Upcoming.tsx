import { Link } from 'react-router'
import { api, type UpcomingPerson } from '../api'
import { LabelTag } from '../labels'
import { LoadFailed } from '../LoadFailed'
import { countdown, longDate, MONTHS } from '../dates'
import { useLoad } from '../useLoad'

const ageText = ({ turning }: UpcomingPerson) => (turning === null ? '' : `turns ${turning}`)

function HeroCountdown({ days }: { days: number }) {
  if (days < 2) return <span className="hero-when">{countdown(days)}</span>
  return (
    <span className="hero-when">
      <b>{days}</b> days
    </span>
  )
}

export function Upcoming() {
  const { data: people, failed } = useLoad(api.upcoming)

  if (failed) return <LoadFailed />
  if (!people) return null

  const next = people.filter((person) => person.days_until === people[0].days_until)
  const later = people.slice(next.length)

  return (
    <>
      <h1>Upcoming</h1>
      {people.length === 0 && (
        <div className="empty">
          <p>No birthdays saved yet.</p>
          <Link className="primary" to="/people/new">
            Add the first one
          </Link>
        </div>
      )}
      <ul className="heroes" aria-label="Next birthday">
        {next.map((person) => (
          <li key={person.id}>
            <Link className="hero" to={`/people/${person.id}`}>
              <HeroCountdown days={person.days_until} />
              <span className="hero-name">{person.name}</span>
              <span>{[longDate(person.next_birthday), ageText(person)].filter(Boolean).join(', ')}</span>
              <LabelTag label={person.label} />
            </Link>
          </li>
        ))}
      </ul>
      <ul className="rows" aria-label="Later birthdays">
        {later.map((person) => (
          <li key={person.id}>
            <Link className="row" to={`/people/${person.id}`}>
              <span className="date">
                <b>{Number(person.next_birthday.slice(8))}</b>
                {MONTHS[Number(person.next_birthday.slice(5, 7)) - 1].slice(0, 3)}
              </span>
              <span className="row-main">
                <span className="row-name">{person.name}</span>
                <span className="muted">
                  <LabelTag label={person.label} /> {ageText(person)}
                </span>
              </span>
              <span className="muted">{countdown(person.days_until)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
