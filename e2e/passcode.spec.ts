import { expect, test } from '@playwright/test'
import { PASSCODE, seed } from './helpers/seed'

test.beforeEach(async ({ page }) => {
  await seed(page)
  await page.goto('/')
})

test('a wrong passcode shows an error', async ({ page }) => {
  await page.getByLabel('Passcode').fill('wrong')
  await page.getByRole('button', { name: 'Open' }).click()

  await expect(page.getByRole('alert')).toHaveText('That passcode is not right. Try again.')
})

test('the right passcode opens the app and is remembered', async ({ page }) => {
  await page.getByLabel('Passcode').fill(PASSCODE)
  await page.getByRole('button', { name: 'Open' }).click()
  await expect(page.getByRole('heading', { name: 'Upcoming' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Upcoming' })).toBeVisible()
})

test('a remembered passcode that stopped working is asked for again', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('passcode', 'old-passcode'))
  await page.reload()

  await expect(page.getByLabel('Passcode')).toBeVisible()
})
