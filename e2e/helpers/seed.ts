import type { Page } from '@playwright/test'

export const PASSCODE = 'e2e-passcode' // matches playwright.config.ts

const headers = { Authorization: `Bearer ${PASSCODE}` }

interface SeedPerson {
  name: string
  birth_day: number
  birth_month: number
  birth_year?: number
  notes?: string
}

/** Replaces everything in the e2e database with these people. */
export async function seed(page: Page, people: SeedPerson[] = []) {
  const existing = await page.request.get('/api/people', { headers })
  for (const { id } of await existing.json()) {
    await page.request.delete(`/api/people/${id}`, { headers })
  }
  for (const person of people) {
    const response = await page.request.post('/api/people', { headers, data: person })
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
