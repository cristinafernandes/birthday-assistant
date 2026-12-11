import { useState, type FormEvent } from 'react'
import { logIn } from '../api'

export function Passcode({ onSuccess }: { onSuccess: () => void }) {
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      if (await logIn(passcode)) onSuccess()
      else setError('That passcode is not right. Try again.')
    } catch {
      setError('Could not reach the app. Check that it is running on your laptop.')
    }
  }

  return (
    <main className="passcode">
      <h1>Birthdays</h1>
      <form onSubmit={submit}>
        <label>
          Passcode
          <input
            type="password"
            autoComplete="current-password"
            required
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary">Open</button>
      </form>
    </main>
  )
}
