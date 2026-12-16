import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { Passcode } from './Passcode'

afterEach(() => vi.unstubAllGlobals())

async function enter(status: number) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status })))
  const onSuccess = vi.fn()
  render(<Passcode onSuccess={onSuccess} />)
  await userEvent.type(screen.getByLabelText('Passcode'), 'guess')
  await userEvent.click(screen.getByRole('button', { name: 'Open' }))
  return onSuccess
}

test('a wrong passcode asks to try again', async () => {
  await enter(401)
  expect(await screen.findByRole('alert')).toHaveTextContent('That passcode is not right. Try again.')
})

test('after too many wrong passcodes it asks to wait', async () => {
  const onSuccess = await enter(429)
  expect(await screen.findByRole('alert')).toHaveTextContent('Too many wrong tries. Wait 15 minutes, then try again.')
  expect(onSuccess).not.toHaveBeenCalled()
})

test('the right passcode opens the app', async () => {
  const onSuccess = await enter(200)
  await vi.waitFor(() => expect(onSuccess).toHaveBeenCalled())
})
