import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { birthDate } from '../dates'
import { Avatar } from '../Avatar'
import { LabelTag } from '../labels'
import { LoadFailed } from '../LoadFailed'
import { useLoad } from '../useLoad'

// Ignores case and accents, so "joao" finds "João".
const simplify = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function People() {
  const { data: people, failed } = useLoad(api.people)
  const [search, setSearch] = useState('')

  if (failed) return <LoadFailed />
  if (!people) return null

  const found = people.filter((person) => simplify(person.name).includes(simplify(search.trim())))

  return (
    <>
      <h1>People</h1>
      <input
        type="search"
        aria-label="Search by name"
        placeholder="Search by name"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <ul className="rows" aria-label="People">
        {found.map((person) => (
          <li key={person.id}>
            <Link className="row" to={`/people/${person.id}`}>
              <Avatar person={person} />
              <span className="row-main">
                <span className="row-name">{person.name}</span>
                <span className="muted">
                  <LabelTag label={person.label} />
                </span>
              </span>
              <span className="muted">{birthDate(person.birth_day, person.birth_month, person.birth_year)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {found.length === 0 && (
        <p className="empty">{people.length === 0 ? 'No birthdays saved yet.' : 'Nobody by that name.'}</p>
      )}
      <Link className="text-link" to="/labels">
        Manage labels
      </Link>
    </>
  )
}
