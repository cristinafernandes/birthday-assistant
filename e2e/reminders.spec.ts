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

test('the banner can be hidden for the rest of the day', async ({ page }) => {
  await seed(page, [{ name: 'Ana', ...birthdayIn(1) }])
  await page.goto('/')
  const banner = page.getByRole('region', { name: 'Reminders' })

  await banner.getByRole('button', { name: 'Hide reminders for today' }).click()
  await expect(banner).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('link', { name: /^Ana/ })).toBeVisible()
  await expect(banner).toHaveCount(0)
})

test('a hidden banner comes back the next day', async ({ page }) => {
  await seed(page, [{ name: 'Ana', ...birthdayIn(1) }])
  await page.goto('/')
  await page.getByRole('button', { name: 'Hide reminders for today' }).click()

  // Make the dismissal look like it happened yesterday.
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('reminders-dismissed')!)
    localStorage.setItem('reminders-dismissed', JSON.stringify({ ...saved, day: '2000-01-01' }))
  })
  await page.reload()

  await expect(page.getByRole('region', { name: 'Reminders' })).toContainText("Ana's birthday is tomorrow")
})

test('a hidden banner comes back the same day when a new reminder appears', async ({ page }) => {
  await seed(page, [{ name: 'Ana', ...birthdayIn(1) }])
  await page.goto('/')
  await page.getByRole('button', { name: 'Hide reminders for today' }).click()

  await page.request.post('/api/people', {
    headers: { Authorization: 'Bearer e2e-passcode' },
    data: { name: 'Rui', ...birthdayIn(0) },
  })
  await page.reload()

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
  await page.getByRole('button', { name: 'Turn on notifications' }).click()
  await expect(page.getByRole('button', { name: 'Turn off notifications' })).toHaveAttribute('aria-pressed', 'true')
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
  const on = page.getByRole('button', { name: 'Turn off notifications' })
  const off = page.getByRole('button', { name: 'Turn on notifications' })
  await off.click()
  await expect(on).toHaveText('On')

  await page.reload()
  await expect(on).toHaveText('On')

  await on.click()
  await expect(off).toHaveText('Off')
  await page.reload()
  await expect(off).toHaveText('Off')
})

test('the notifications button is at the top, next to the title', async ({ page }) => {
  await seed(page, Array.from({ length: 12 }, (_, i) => ({ name: `Person ${i}`, ...birthdayIn(i + 2) })))
  await page.goto('/')

  const button = page.getByRole('button', { name: 'Turn on notifications' })
  await expect(button).toBeInViewport()
  const title = await page.getByRole('heading', { name: 'Upcoming' }).boundingBox()
  const box = await button.boundingBox()
  expect(Math.abs(box!.y + box!.height / 2 - (title!.y + title!.height / 2))).toBeLessThan(12)
  expect(box!.x).toBeGreaterThan(title!.x + title!.width)
})

for (const state of ['off', 'on'])
  test(`the title and its buttons stay on one line with notifications ${state}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await seed(page)
    await page.goto('/')
    if (state === 'on') {
      await page.getByRole('button', { name: 'Turn on notifications' }).click()
      await expect(page.getByRole('button', { name: 'Turn off notifications' })).toBeVisible()
    }

    const middle = async (box: { y: number; height: number } | null) => box!.y + box!.height / 2
    const title = await middle(await page.getByRole('heading', { name: 'Upcoming' }).boundingBox())
    for (const button of [page.getByRole('link', { name: 'Settings' }), page.getByRole('button', { name: /notifications/ })]) {
      expect(Math.abs((await middle(await button.boundingBox())) - title)).toBeLessThan(12)
    }
  })
