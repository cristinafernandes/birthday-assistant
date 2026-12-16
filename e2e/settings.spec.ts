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

test('settings open from the gear on Upcoming', async ({ page }) => {
  await page.goto('/')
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

test('the reminder time can be changed', async ({ page }) => {
  await page.goto('/settings')
  await expect(page.getByLabel('Send reminders at')).toHaveValue('09:00')

  await page.getByLabel('Send reminders at').fill('18:30')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('status')).toHaveText('Saved.')

  await page.reload()
  await expect(page.getByLabel('Send reminders at')).toHaveValue('18:30')
  await expect(page.getByLabel('Keep messages for (days)')).toHaveValue('30')
})

test('the gear sits left of the notifications button', async ({ page }) => {
  await page.goto('/')
  const gear = await page.getByRole('link', { name: 'Settings' }).boundingBox()
  const bell = await page.getByRole('button', { name: /notifications/ }).boundingBox()

  expect(gear!.x + gear!.width).toBeLessThanOrEqual(bell!.x)
  expect(Math.abs(gear!.y + gear!.height / 2 - (bell!.y + bell!.height / 2))).toBeLessThan(4)
})
