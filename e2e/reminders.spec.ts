import { expect, test } from '@playwright/test'
import { birthdayIn, fakePushService, pushesReceived, seed, signIn } from './helpers/seed'

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await fakePushService(page)
})

test('due reminders show on the Upcoming screen', async ({ page }) => {
  await seed(page, [
    { name: 'Ana', ...birthdayIn(1) }, // reminders default to one day before
    { name: 'Rui', ...birthdayIn(0) },
    { name: 'Eva', ...birthdayIn(5) },
  ])
  await page.goto('/')

  const reminders = page.getByRole('region', { name: 'Reminders' }).getByRole('listitem')
  await expect(reminders).toHaveText(["Rui's birthday is today", "Ana's birthday is tomorrow"])
})

test('without due reminders there is no banner', async ({ page }) => {
  await seed(page, [{ name: 'Eva', ...birthdayIn(5) }])
  await page.goto('/')

  await expect(page.getByRole('link', { name: /^Eva/ })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Reminders' })).toHaveCount(0)
})

test('with notifications on, adding someone whose reminder is due sends a notification', async ({ page }) => {
  await seed(page)
  await page.goto('/')
  const notifications = page.getByRole('region', { name: 'Notifications' })

  await notifications.getByRole('button', { name: 'Turn on notifications' }).click()
  await expect(notifications).toContainText('Notifications are on for this device.')
  const before = await pushesReceived(page)

  const tomorrow = birthdayIn(1)
  await page.getByRole('link', { name: 'Add birthday' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Ana')
  await page.getByLabel('Day', { exact: true }).click()
  await page.keyboard.type(`${String(tomorrow.birth_day).padStart(2, '0')}${String(tomorrow.birth_month).padStart(2, '0')}`)
  await page.getByRole('button', { name: 'Save' }).click()

  await expect.poll(() => pushesReceived(page)).toBe(before + 1)
  await expect(page.getByRole('region', { name: 'Reminders' })).toContainText("Ana's birthday is tomorrow")
})

test('notifications stay on after reloading, and can be turned off', async ({ page }) => {
  await seed(page)
  await page.goto('/')
  const notifications = page.getByRole('region', { name: 'Notifications' })
  await notifications.getByRole('button', { name: 'Turn on notifications' }).click()
  await expect(notifications).toContainText('Notifications are on for this device.')

  await page.reload()
  await expect(notifications).toContainText('Notifications are on for this device.')

  await notifications.getByRole('button', { name: 'Turn off' }).click()
  await expect(notifications.getByRole('button', { name: 'Turn on notifications' })).toBeVisible()
  await page.reload()
  await expect(notifications.getByRole('button', { name: 'Turn on notifications' })).toBeVisible()
})
