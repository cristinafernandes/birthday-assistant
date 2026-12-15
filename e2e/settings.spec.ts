import { expect, test } from '@playwright/test'
import { seed, signIn } from './helpers/seed'

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await seed(page)
})

test('how long messages are kept can be changed', async ({ page }) => {
  await page.goto('/assistant')
  await expect(page.getByText('Messages are kept for 30 days.')).toBeVisible()
  await page.getByRole('link', { name: 'Change' }).click()

  await page.getByLabel('Keep messages for (days)').fill('7')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('status')).toHaveText('Saved.')

  await page.goto('/assistant')
  await expect(page.getByText('Messages are kept for 7 days.')).toBeVisible()
})

test('settings are reached from People too', async ({ page }) => {
  await page.goto('/people')
  await page.getByRole('link', { name: 'Settings' }).click()

  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect(page.getByLabel('Keep messages for (days)')).toHaveValue('30')
})

test('an invalid number of days is refused', async ({ page }) => {
  await page.goto('/settings')

  for (const value of ['0', '366', '']) {
    await page.getByLabel('Keep messages for (days)').fill(value)
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('alert')).toHaveText('Enter a number of days from 1 to 365.')
  }
  await page.reload()
  await expect(page.getByLabel('Keep messages for (days)')).toHaveValue('30')
})
