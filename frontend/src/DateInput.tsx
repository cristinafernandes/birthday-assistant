import { useRef, type ChangeEvent, type KeyboardEvent } from 'react'
import type { PersonInput } from './api'

const twoDigits = (value?: number) => (value === undefined ? '' : String(value).padStart(2, '0'))

/** Day, month and year boxes that move on by themselves, so "12051990" can be typed in one go. */
export function DateInput({ person }: { person?: PersonInput }) {
  const group = useRef<HTMLFieldSetElement>(null)

  // `lastStart` is the highest first digit that can be followed by another: 3 for days, 1 for months.
  const parts = [
    { name: 'day', label: 'Day', hint: 'DD', length: 2, lastStart: '3', value: twoDigits(person?.birth_day) },
    { name: 'month', label: 'Month', hint: 'MM', length: 2, lastStart: '1', value: twoDigits(person?.birth_month) },
    { name: 'year', label: 'Year (optional)', hint: 'YYYY', length: 4, lastStart: '9', value: person?.birth_year ?? '' },
  ]

  const focus = (index: number) => group.current?.querySelectorAll('input')[index]?.focus()

  function change(event: ChangeEvent<HTMLInputElement>, index: number) {
    const input = event.currentTarget
    const typed = input.value
    const digits = typed.replace(/\D/g, '')
    if (digits !== typed) input.value = digits

    const deleting = (event.nativeEvent as InputEvent).inputType?.startsWith('delete')
    const { length, lastStart } = parts[index]
    const full = digits.length === length || digits > lastStart
    const separatorTyped = digits !== '' && digits !== typed
    if (!deleting && (full || separatorTyped)) focus(index + 1)
  }

  function keyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Backspace' && event.currentTarget.value === '' && index > 0) {
      event.preventDefault()
      focus(index - 1)
    }
  }

  return (
    <fieldset ref={group}>
      <legend>Birthday (year optional)</legend>
      <div className="date-box">
        {parts.map((part, index) => (
          <input
            key={part.name}
            name={part.name}
            aria-label={part.label}
            placeholder={part.hint}
            inputMode="numeric"
            autoComplete="off"
            maxLength={part.length}
            defaultValue={part.value}
            onChange={(event) => change(event, index)}
            onKeyDown={(event) => keyDown(event, index)}
            onFocus={(event) => event.currentTarget.select()}
          />
        ))}
      </div>
    </fieldset>
  )
}
