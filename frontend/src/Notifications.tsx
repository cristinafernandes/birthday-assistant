import { useEffect, useState } from 'react'
import { api, ApiError } from './api'
import { Icon } from './Icon'

export const BELL = 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4l2-2ZM10 20a2 2 0 0 0 4 0'
const BELL_OFF = 'M6 16v-5a6 6 0 0 1 9.5-4.9M18 11v5l2 2H8M10 20a2 2 0 0 0 4 0M4 4l16 16'

type State = 'checking' | 'unsupported' | 'blocked' | 'off' | 'on'

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** The browser wants the server's public key as bytes. */
function keyBytes(base64: string) {
  const text = atob(base64.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(text, (char) => char.charCodeAt(0))
}

/** A button that turns birthday notifications on or off for this device. */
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

  const unavailable = state === 'unsupported' || state === 'blocked'
  const explain = () =>
    setError(
      state === 'blocked'
        ? "Notifications are blocked. Allow them in your browser's site settings, then reload."
        : 'This browser cannot show notifications. Reminders still appear on this screen.',
    )

  return (
    <>
      <button
        className={`bell ${state}`}
        aria-label={
          state === 'on' ? 'Turn off notifications' : state === 'off' ? 'Turn on notifications' : 'Why notifications are off'
        }
        aria-pressed={state === 'on'}
        title={state === 'on' ? 'Notifications are on for this device' : undefined}
        onClick={unavailable ? explain : state === 'on' ? turnOff : turnOn}
      >
        <Icon d={state === 'on' ? BELL : unavailable ? BELL_OFF : BELL} />
        {state === 'on' ? 'On' : state === 'off' ? 'Notify me' : 'Off'}
      </button>
      {error && (
        <p className="title-note" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
