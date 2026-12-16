import { useState, type FormEvent } from 'react'
import { logIn } from '../api'

export function Passcode({ onSuccess }: { onSuccess: () => void }) {
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      const result = await logIn(passcode)
      if (result === 'ok') onSuccess()
      else if (result === 'wrong') setError('That passcode is not right. Try again.')
      else setError('Too many wrong tries. Wait 15 minutes, then try again.')
    } catch {
      setError('Could not reach the app. Check your connection, then try again.')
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
