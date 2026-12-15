import { useEffect, useState } from 'react'
import { api, ApiError } from './api'

type State = 'checking' | 'unsupported' | 'blocked' | 'off' | 'on'

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** The browser wants the server's public key as bytes. */
function keyBytes(base64: string) {
  const text = atob(base64.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(text, (char) => char.charCodeAt(0))
}

/** Turns birthday notifications on or off for this device. */
export function Notifications() {
  const [state, setState] = useState<State>('checking')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supported()) return setState('unsupported')
    navigator.permissions.query({ name: 'notifications' }).then(async (permission) => {
      if (permission.state === 'denied') return setState('blocked')
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      setState(subscription ? 'on' : 'off')
      // Tell the app again, in case it forgot this device.
      if (subscription) api.subscribe(subscription.toJSON()).catch(() => {})
    })
  }, [])

  async function change(action: () => Promise<State>) {
    setError('')
    try {
      setState(await action())
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.detail
          ? failure.detail
          : 'That did not work. Check that the app is running on your laptop, then try again.',
      )
    }
  }

  const turnOn = () =>
    change(async () => {
      const { public_key } = await api.pushKey()
      if ((await Notification.requestPermission()) !== 'granted') return 'blocked'
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes(public_key),
      })
      await api.subscribe(subscription.toJSON())
      return 'on'
    })

  const turnOff = () =>
    change(async () => {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      if (subscription) {
        await api.unsubscribe(subscription.endpoint)
        await subscription.unsubscribe()
      }
      return 'off'
    })

  if (state === 'checking') return null

  return (
    <section className="notifications" aria-label="Notifications">
      {state === 'unsupported' && (
        <p className="muted">This browser cannot show notifications. Reminders still appear here.</p>
      )}
      {state === 'blocked' && (
        <p className="muted">Notifications are blocked. Allow them in your browser's site settings to get reminders.</p>
      )}
      {state === 'off' && (
        <>
          <p className="muted">Get a notification on this device when a reminder is due.</p>
          <button onClick={turnOn}>Turn on notifications</button>
        </>
      )}
      {state === 'on' && (
        <>
          <p className="muted">Notifications are on for this device.</p>
          <button className="small" onClick={turnOff}>
            Turn off
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
