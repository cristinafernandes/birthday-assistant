import type { Person } from './api'
import { textOn } from './labels'

/** The person's initials on their label's colour. Decorative: the name is always shown next to it. */
export function Avatar({ person }: { person: Person }) {
  const words = person.name.trim().split(/\s+/)
  const initials = words.length > 1 ? words[0][0] + words.at(-1)![0] : words[0].slice(0, 2)
  const { color } = textOn([person.label.color])

  return (
    <span className="avatar" aria-hidden="true" style={{ background: person.label.color, color }}>
      {initials.toUpperCase()}
    </span>
  )
}
