import type { Page } from '@playwright/test'

export const PASSCODE = 'e2e-passcode' // matches playwright.config.ts

const headers = { Authorization: `Bearer ${PASSCODE}` }

// The labels a new database starts with, apart from Other, which cannot be removed.
const DEFAULT_LABELS = {
  Family: '#de8468',
  'Close friends': '#ecc86e',
  Friends: '#93be86',
  'Work colleagues': '#7896d2',
  'School and university': '#d2b8ea',
  Neighbours: '#5eab9d',
}

const DEFAULT_COLOURS = ['#de8468', '#b98aa9', '#ecc86e', '#93be86', '#5eab9d', '#a9d3e6', '#7896d2', '#d2b8ea', '#f0b3c2', '#d9cbbd']

interface SeedPerson {
  name: string
  birth_day: number
  birth_month: number
  birth_year?: number
  notes?: string
  label?: keyof typeof DEFAULT_LABELS
}

// The pretend device that fakePushService subscribes, sending to e2e/helpers/fake_services.py.
export const PUSH_ENDPOINT = 'http://127.0.0.1:8012/push/e2e'

/** Resets the e2e database to the default labels, colours and settings, no chat history, and these people. */
export async function seed(page: Page, people: SeedPerson[] = []) {
  await page.request.delete('/api/push/subscriptions', { headers, data: { endpoint: PUSH_ENDPOINT } })
  await page.request.delete('/api/chat/history', { headers })
  await page.request.patch('/api/settings', { headers, data: { chat_history_days: 30, reminder_time: '09:00' } })
  const existing = await page.request.get('/api/people', { headers })
  for (const { id } of await existing.json()) {
    await page.request.delete(`/api/people/${id}`, { headers })
  }

  for (const { id } of await (await page.request.get('/api/colors', { headers })).json()) {
    await page.request.delete(`/api/colors/${id}`, { headers })
  }
  for (const hex of DEFAULT_COLOURS) await page.request.post('/api/colors', { headers, data: { hex } })

  const labelIds: Record<string, number> = {}
  for (const { id, name } of await (await page.request.get('/api/labels', { headers })).json()) {
    if (name === 'Other') await page.request.patch(`/api/labels/${id}`, { headers, data: { color: '#d9cbbd' } })
    else await page.request.delete(`/api/labels/${id}`, { headers })
  }
  for (const [name, color] of Object.entries(DEFAULT_LABELS)) {
    const response = await page.request.post('/api/labels', { headers, data: { name, color } })
    labelIds[name] = (await response.json()).id
  }

  for (const { label, ...person } of people) {
    const data = { ...person, label_id: label && labelIds[label] }
    const response = await page.request.post('/api/people', { headers, data })
    if (!response.ok()) throw new Error(`Seeding failed: ${await response.text()}`)
  }
}

/** Makes the browser start with the passcode already remembered. */
export async function signIn(page: Page) {
  await page.addInitScript((passcode) => localStorage.setItem('passcode', passcode), PASSCODE)
}

/** The birth day and month of someone whose birthday is this many days away. */
export function birthdayIn(days: number) {
  const now = new Date()
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)
  return { birth_day: date.getDate(), birth_month: date.getMonth() + 1 }
}

/**
 * Stands in for the browser's push service, which test browsers cannot reach. Subscribing returns
 * PUSH_ENDPOINT, so notifications the app sends arrive at e2e/helpers/fake_services.py.
 */
export async function fakePushService(page: Page) {
  await page.addInitScript((endpoint) => {
    const keys = {
      p256dh: 'BCQ0TdN8TW9bt_jCB2YHmt5VpX8OdnU8lc5i832GtlJysLpVwWtvikHaMc483jPDbye2twbC_pv1Lzvv721c-8k',
      auth: 'MDEyMzQ1Njc4OWFiY2RlZg',
    }
    const subscribed = 'fake-push-subscribed'
    const subscription = {
      endpoint,
      toJSON: () => ({ endpoint, expirationTime: null, keys }),
      unsubscribe: async () => {
        localStorage.removeItem(subscribed)
        return true
      },
    }
    PushManager.prototype.subscribe = async () => {
      localStorage.setItem(subscribed, 'yes')
      return subscription as unknown as PushSubscription
    }
    PushManager.prototype.getSubscription = async () =>
      (localStorage.getItem(subscribed) ? subscription : null) as unknown as PushSubscription
  }, PUSH_ENDPOINT)
}

/** How many notifications e2e/helpers/fake_services.py has received so far. */
export async function pushesReceived(page: Page): Promise<number> {
  return (await (await page.request.get('http://127.0.0.1:8012/health')).json()).pushes_received
}
