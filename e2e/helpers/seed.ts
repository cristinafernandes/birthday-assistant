import type { Page } from '@playwright/test'

export const PASSCODE = 'e2e-passcode' // matches playwright.config.ts

const headers = { Authorization: `Bearer ${PASSCODE}` }

// The labels a new database starts with, apart from Other, which cannot be removed.
const DEFAULT_LABELS = {
  Family: '#e8635a',
  'Close friends': '#f8e06a',
  Friends: '#86d672',
  'Work colleagues': '#5b84f0',
  'School and university': '#c9a5fa',
  Neighbours: '#2fa898',
}

const DEFAULT_COLOURS = ['#e8635a', '#f9a64a', '#f8e06a', '#86d672', '#2fa898', '#8fd8f7', '#5b84f0', '#c9a5fa', '#ff86c8', '#b9c1be']

interface SeedPerson {
  name: string
  birth_day: number
  birth_month: number
  birth_year?: number
  notes?: string
  label?: keyof typeof DEFAULT_LABELS
}

/** Resets the e2e database to the default labels and colours, and these people. */
export async function seed(page: Page, people: SeedPerson[] = []) {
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
    if (name === 'Other') await page.request.patch(`/api/labels/${id}`, { headers, data: { color: '#b9c1be' } })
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
