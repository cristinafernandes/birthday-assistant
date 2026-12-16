import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { LoadFailed } from '../LoadFailed'
import { useLoad } from '../useLoad'

export function Settings() {
  const { data: settings, failed } = useLoad(api.settings)
  const [message, setMessage] = useState<{ text: string; error: boolean }>()

  if (failed) return <LoadFailed />
  if (!settings) return null

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const days = Number(form.get('days'))
    const time = String(form.get('time'))
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      return setMessage({ text: 'Enter a time, such as 09:00.', error: true })
    }
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      return setMessage({ text: 'Enter a number of days from 1 to 365.', error: true })
    }
    try {
      await api.updateSettings({ chat_history_days: days, reminder_time: time })
      setMessage({ text: 'Saved.', error: false })
    } catch {
      setMessage({ text: 'Could not save. Check your connection, then try again.', error: true })
    }
  }

  return (
    <>
      <h1>Settings</h1>
      <form className="new-label" onSubmit={save} noValidate>
        <h2>Reminders</h2>
        <label>
          Send reminders at
          <input name="time" type="time" defaultValue={settings.reminder_time} />
        </label>
        <p className="muted">Notifications go out at this time each day.</p>

        <h2>Assistant</h2>
        <label>
          Keep messages for (days)
          <input
            name="days"
            type="number"
            inputMode="numeric"
            min={1}
            max={365}
            defaultValue={settings.chat_history_days}
          />
        </label>
        <p className="muted">Older messages are deleted.</p>
        {message && <p role={message.error ? 'alert' : 'status'}>{message.text}</p>}
        <button className="primary">Save</button>
      </form>
    </>
  )
}
