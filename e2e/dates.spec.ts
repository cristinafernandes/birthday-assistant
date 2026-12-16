import { expect, test } from '@playwright/test'
import { seed, signIn } from './helpers/seed'

test.use({ locale: 'en-US' })

test('an American browser sees the month first', async ({ page }) => {
  await signIn(page)
  await seed(page, [{ name: 'Ana', birth_day: 12, birth_month: 5, birth_year: 1990 }])

  await page.goto('/people')
  await expect(page.getByRole('link', { name: /Ana/ })).toContainText('May 12, 1990')

  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Next birthday' })).toContainText(/May 12/)
})
