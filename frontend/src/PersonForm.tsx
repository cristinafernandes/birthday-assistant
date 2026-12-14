import { useState, type FormEvent } from 'react'
import type { Label, PersonInput } from './api'
import { DateInput } from './DateInput'
import { dateExists } from './dates'
import { LabelPicker } from './labels'

type Errors = Partial<Record<'name' | 'date' | 'reminder' | 'save', string>>

function validate(person: PersonInput): Errors {
  const { birth_day: day, birth_month: month, birth_year: year } = person
  const errors: Errors = {}

  if (!person.name) errors.name = 'Enter a name.'

  if (!day || !month) errors.date = 'Enter the day and month.'
  else if (year !== null && (!Number.isInteger(year) || year < 1900))
    errors.date = 'Enter a year from 1900 on, or leave it empty.'
  // Without a year, check against a leap year so that 29 February is accepted.
  else if (!dateExists(day, month, year ?? 2000)) errors.date = 'This date does not exist.'
  else if (year !== null && new Date(year, month - 1, day) > new Date())
    errors.date = 'The birth date cannot be in the future.'

  const days = person.reminder_days_before
  if (!Number.isInteger(days) || days < 0 || days > 30)
    errors.reminder = 'Enter a number of days from 0 to 30.'

  return errors
}

interface Props {
  person?: PersonInput
  labels: Label[]
  onSave: (person: PersonInput) => Promise<void>
}

export function PersonForm({ person, labels, onSave }: Props) {
  const [errors, setErrors] = useState<Errors>({})
  const [reminder, setReminder] = useState(person?.reminder_enabled ?? true)
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (field: string) => String(form.get(field) ?? '').trim()

    const input: PersonInput = {
      name: text('name'),
      birth_day: Number(text('day')),
      birth_month: Number(text('month')),
      birth_year: text('year') ? Number(text('year')) : null,
      notes: text('notes') || null,
      label_id: Number(text('label')),
      reminder_enabled: reminder,
      // The field is hidden while reminders are off: keep the previous value.
      reminder_days_before: reminder
        ? text('days') === '' ? NaN : Number(text('days'))
        : (person?.reminder_days_before ?? 1),
    }

    const found = validate(input)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSaving(true)
    try {
      await onSave(input)
    } catch {
      setErrors({ save: 'Could not save. Check that the app is running on your laptop, then try again.' })
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <label>
        Name
        <input name="name" maxLength={100} autoComplete="off" defaultValue={person?.name} />
      </label>
      {errors.name && <p role="alert">{errors.name}</p>}

      <DateInput person={person} />
      {errors.date && <p role="alert">{errors.date}</p>}

      <LabelPicker labels={labels} selected={person?.label_id} />

      <label>
        Notes (optional)
        <textarea name="notes" rows={3} defaultValue={person?.notes ?? ''} />
      </label>

      <label className="check">
        <input type="checkbox" checked={reminder} onChange={(event) => setReminder(event.target.checked)} />
        Remind me
      </label>
      {reminder && (
        <label>
          Days before (0 is on the day)
          <input
            name="days"
            type="number"
            inputMode="numeric"
            defaultValue={person?.reminder_days_before ?? 1}
          />
        </label>
      )}
      {errors.reminder && <p role="alert">{errors.reminder}</p>}

      {errors.save && <p role="alert">{errors.save}</p>}
      <button className="primary" disabled={saving}>
        Save
      </button>
    </form>
  )
}
