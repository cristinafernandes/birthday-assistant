import { expect, test } from '@playwright/test'
import { seed, signIn } from './helpers/seed'

for (const path of ['/', '/calendar', '/assistant', '/people', '/people/new', '/labels', '/settings', '/listen']) {
  test(`${path} fits on a narrow phone`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 8, 9)) // September, the longest month name
    await page.setViewportSize({ width: 320, height: 640 })
    await signIn(page)
    const name = 'Tia Maria da Conceição Vasconcelos de Albuquerque'
    await seed(page, [
      { name, birth_day: 10, birth_month: 9, birth_year: 1951, label: 'School and university' },
      { name, birth_day: 10, birth_month: 4, birth_year: 1951, label: 'School and university' },
    ])
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })
}

test('the year view fits on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await signIn(page)
  await seed(page, [{ name: 'Ana', birth_day: 10, birth_month: 9, label: 'Family' }])
  await page.goto('/calendar')
  await page.getByRole('button', { name: 'Year' }).click()
  await expect(page.getByRole('table')).toHaveCount(12)

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
