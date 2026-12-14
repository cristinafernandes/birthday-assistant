import { expect, test } from '@playwright/test'
import { seed, signIn } from './helpers/seed'

// Fixed, so the tests read the same on any day. Only the calendar screen uses the browser's date.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 4, 12))
  await signIn(page)
})

test('a chosen label colours the right day of the calendar', async ({ page }) => {
  await seed(page)
  await page.goto('/people/new')
  await page.getByLabel('Name', { exact: true }).fill('Ana')
  await page.getByLabel('Day', { exact: true }).click()
  await page.keyboard.type('20051990')
  await page.getByRole('radio', { name: 'Family' }).check()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Upcoming' })).toBeVisible()

  await page.getByRole('link', { name: 'Calendar' }).click()
  const day = page.getByRole('button', { name: '20 May: Ana' })
  await expect(day).toHaveCSS('background-image', /rgb\(222, 132, 104\)/) // Family is terracotta

  await day.click()
  await page.getByRole('list', { name: 'Birthdays on this day' }).getByRole('link', { name: /Ana.*turns 36/ }).click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Ana')
})

test('different labels on one day share it', async ({ page }) => {
  await seed(page, [
    { name: 'Ana', birth_day: 20, birth_month: 5, label: 'Family' },
    { name: 'Rui', birth_day: 20, birth_month: 5, label: 'Work colleagues' },
  ])
  await page.goto('/calendar')
  const day = page.getByRole('button', { name: '20 May: Ana, Rui' })

  await expect(day).toHaveCSS('background-image', /rgb\(222, 132, 104\).*rgb\(120, 150, 210\)/)
  await day.click()
  await expect(page.getByRole('list', { name: 'Birthdays on this day' }).getByRole('listitem')).toHaveCount(2)
})

test('other months can be browsed', async ({ page }) => {
  await seed(page, [{ name: 'Ana', birth_day: 3, birth_month: 6 }])
  await page.goto('/calendar')
  await expect(page.getByText('No birthdays in May.')).toBeVisible()

  await page.getByRole('button', { name: 'Next month' }).click()
  await expect(page.getByRole('heading', { name: 'June 2026' })).toBeVisible()
  await expect(page.getByRole('button', { name: '3 June: Ana' })).toBeVisible()

  await page.getByRole('button', { name: 'Today' }).click()
  await expect(page.getByRole('heading', { name: 'May 2026' })).toBeVisible()
})
