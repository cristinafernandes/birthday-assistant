import { expect, test } from '@playwright/test'

test('the app loads and reaches the API', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Birthdays' })).toBeVisible()

  const health = await page.request.get('/api/health')
  expect(await health.json()).toEqual({ status: 'ok' })
})
