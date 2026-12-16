import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { PersonInput } from './api'
import { PersonForm as Form } from './PersonForm'

const labels = [
  { id: 1, name: 'Family', color: '#e8635a' },
  { id: 7, name: 'Other', color: '#b9c1be' },
]

function PersonForm(props: { person?: PersonInput; onSave: (person: PersonInput) => Promise<void> }) {
  return <Form labels={labels} {...props} />
}

async function fill(fields: { name?: string; day?: string; month?: string; year?: string; days?: string }) {
  const onSave = vi.fn().mockResolvedValue(undefined)
  const user = userEvent.setup()
  render(<PersonForm onSave={onSave} />)

  if (fields.name) await user.type(screen.getByLabelText('Name'), fields.name)
  if (fields.day) await user.type(screen.getByLabelText('Day'), fields.day)
  if (fields.month) await user.type(screen.getByLabelText('Month'), fields.month)
  if (fields.year) await user.type(screen.getByLabelText('Year (optional)'), fields.year)
  if (fields.days !== undefined) {
    await user.clear(screen.getByLabelText(/Days before/))
    if (fields.days) await user.type(screen.getByLabelText(/Days before/), fields.days)
  }
  await user.click(screen.getByRole('button', { name: 'Save' }))
  return onSave
}

test('saves what was typed', async () => {
  const onSave = await fill({ name: '  Ana ', day: '12', month: '05', year: '1990', days: '3' })

  expect(onSave).toHaveBeenCalledWith({
    name: 'Ana',
    birth_day: 12,
    birth_month: 5,
    birth_year: 1990,
    notes: null,
    label_id: 7,
    reminder_enabled: true,
    reminder_days_before: 3,
  })
})

test('accepts 29 February without a year', async () => {
  const onSave = await fill({ name: 'Ana', day: '29', month: '02' })

  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ birth_day: 29, birth_year: null }))
})

const nextYear = String(new Date().getFullYear() + 1)

test.each([
  ['Enter a name.', { day: '12', month: '05' }],
  ['Enter the day and month.', { name: 'Ana', month: '05' }],
  ['Enter the day and month.', { name: 'Ana', day: '12' }],
  ['This date does not exist.', { name: 'Ana', day: '30', month: '02' }],
  ['This date does not exist.', { name: 'Ana', day: '29', month: '02', year: '2023' }],
  ['This date does not exist.', { name: 'Ana', day: '32', month: '05' }],
  ['This date does not exist.', { name: 'Ana', day: '12', month: '13' }],
  ['Enter a year from 1900 on, or leave it empty.', { name: 'Ana', day: '12', month: '05', year: '90' }],
  ['The birth date cannot be in the future.', { name: 'Ana', day: '12', month: '05', year: nextYear }],
  ['Enter a number of days from 0 to 30.', { name: 'Ana', day: '12', month: '05', days: '31' }],
  ['Enter a number of days from 0 to 30.', { name: 'Ana', day: '12', month: '05', days: '' }],
])('shows "%s" and does not save', async (message, fields) => {
  const onSave = await fill(fields)

  expect(screen.getByRole('alert')).toHaveTextContent(message)
  expect(onSave).not.toHaveBeenCalled()
})

test('turning the reminder off hides the days field and keeps the saved value', async () => {
  const onSave = vi.fn().mockResolvedValue(undefined)
  const user = userEvent.setup()
  const person = {
    name: 'Ana', birth_day: 12, birth_month: 5, birth_year: null, notes: null, label_id: 1,
    reminder_enabled: true, reminder_days_before: 7,
  }
  render(<PersonForm person={person} onSave={onSave} />)

  await user.click(screen.getByLabelText('Remind me'))
  expect(screen.queryByLabelText(/Days before/)).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(onSave).toHaveBeenCalledWith({ ...person, reminder_enabled: false })
})

test('says so when saving fails, and can be tried again', async () => {
  const onSave = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
  const user = userEvent.setup()
  render(<PersonForm onSave={onSave} />)
  await user.type(screen.getByLabelText('Name'), 'Ana')
  await user.type(screen.getByLabelText('Day'), '12')
  await user.type(screen.getByLabelText('Month'), '05')

  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save.')
  expect(screen.getByLabelText('Name')).toHaveValue('Ana')

  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(onSave).toHaveBeenCalledTimes(2)
})

test.each([
  ['12051990', '12', '05', '1990'],
  ['29021992', '29', '02', '1992'],
  ['551990', '5', '5', '1990'], // 5 can only be a whole day or month
  ['1/2/1990', '1', '2', '1990'],
  ['12-05-1990', '12', '05', '1990'],
  ['1a2b05', '1', '2', '05'],
])('typing "%s" without leaving the keyboard fills the date', async (typed, day, month, year) => {
  const user = userEvent.setup()
  render(<PersonForm onSave={vi.fn()} />)

  await user.click(screen.getByLabelText('Day'))
  await user.keyboard(typed)

  expect(screen.getByLabelText('Day')).toHaveValue(day)
  expect(screen.getByLabelText('Month')).toHaveValue(month)
  expect(screen.getByLabelText('Year (optional)')).toHaveValue(year)
})

test('backspace goes back through the date', async () => {
  const user = userEvent.setup()
  render(<PersonForm onSave={vi.fn()} />)
  await user.click(screen.getByLabelText('Day'))
  await user.keyboard('1205')

  await user.keyboard('{Backspace}')
  expect(screen.getByLabelText('Month')).toHaveFocus()
  expect(screen.getByLabelText('Month')).toHaveValue('05')

  await user.keyboard('06')
  expect(screen.getByLabelText('Month')).toHaveValue('06')
})

test('deleting a digit does not jump to the next box', async () => {
  const user = userEvent.setup()
  render(<PersonForm onSave={vi.fn()} />)
  const month = screen.getByLabelText<HTMLInputElement>('Month')
  await user.type(month, '99')
  month.focus()
  month.value = '43'
  month.setSelectionRange(2, 2)
  await user.keyboard('{Backspace}')

  expect(month).toHaveValue('4')
  expect(month).toHaveFocus()
})

test('saves the chosen label', async () => {
  const onSave = vi.fn().mockResolvedValue(undefined)
  const user = userEvent.setup()
  render(<PersonForm onSave={onSave} />)

  expect(screen.getByLabelText('Other')).toBeChecked()
  await user.type(screen.getByLabelText('Name'), 'Ana')
  await user.click(screen.getByLabelText('Day'))
  await user.keyboard('1205')
  await user.click(screen.getByLabelText('Family'))
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ label_id: 1 }))
})

test('has no notes field, and keeps notes already saved', async () => {
  const onSave = vi.fn().mockResolvedValue(undefined)
  const user = userEvent.setup()
  const person = {
    name: 'Ana', birth_day: 12, birth_month: 5, birth_year: null, notes: 'Loves pottery', label_id: 1,
    reminder_enabled: true, reminder_days_before: 1,
  }
  render(<PersonForm person={person} onSave={onSave} />)

  expect(screen.queryByLabelText(/Notes/)).not.toBeInTheDocument()
  await user.clear(screen.getByLabelText('Name'))
  await user.type(screen.getByLabelText('Name'), 'Ana Silva')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(onSave).toHaveBeenCalledWith({ ...person, name: 'Ana Silva' })
})
