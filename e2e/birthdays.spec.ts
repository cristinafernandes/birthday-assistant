import { expect, test } from '@playwright/test'
import { birthdayIn, seed, signIn } from './helpers/seed'

test.beforeEach(async ({ page }) => {
  await signIn(page)
})

test('add the first birthday', async ({ page }) => {
  await seed(page)
  await page.goto('/')
  await expect(page.getByText('No birthdays saved yet.')).toBeVisible()

  await page.getByRole('link', { name: 'Add the first one' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Ana')
  await page.getByLabel('Day', { exact: true }).click()
  await page.keyboard.type('12051990')
  await page.getByLabel('Notes (optional)').fill('Loves pottery')
  await page.getByLabel('Days before (0 is on the day)').fill('3')
  await page.getByRole('button', { name: 'Save' }).click()

  const next = page.getByRole('region', { name: 'Next birthday' })
  await expect(next).toContainText('12 May')
  await next.getByRole('link', { name: /^Ana/ }).click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Ana')
  await expect(page.getByLabel('Day', { exact: true })).toHaveValue('12')
  await expect(page.getByLabel('Month')).toHaveValue('05')
  await expect(page.getByLabel('Year (optional)')).toHaveValue('1990')
  await expect(page.getByLabel('Notes (optional)')).toHaveValue('Loves pottery')
  await expect(page.getByLabel('Days before (0 is on the day)')).toHaveValue('3')
})

test('upcoming birthdays are shown soonest first', async ({ page }) => {
  await seed(page, [
    { name: 'Carla', ...birthdayIn(40) },
    { name: 'Ana', ...birthdayIn(0) },
    { name: 'Bruno', ...birthdayIn(1) },
  ])
  await page.goto('/')

  const next = page.getByRole('region', { name: 'Next birthday' })
  await expect(next).toContainText('Today')
  await expect(next.getByRole('link')).toHaveCount(1)
  await expect(next.getByRole('link')).toContainText('Ana')

  const later = page.getByRole('list', { name: 'Later birthdays' }).getByTestId('date-group')
  await expect(later).toHaveCount(2)
  await expect(later.nth(0)).toContainText(/Tomorrow.*Bruno/)
  await expect(later.nth(1)).toContainText(/In 40 days.*Carla/)
})

test('later birthdays on the same day are grouped under one date', async ({ page }) => {
  await seed(page, [
    { name: 'Ana', ...birthdayIn(0) },
    { name: 'Bruno', ...birthdayIn(5) },
    { name: 'Carla', ...birthdayIn(5) },
    { name: 'Duarte', ...birthdayIn(9) },
  ])
  await page.goto('/')

  const later = page.getByRole('list', { name: 'Later birthdays' })
  const groups = later.getByTestId('date-group')
  await expect(groups).toHaveCount(2)
  await expect(groups.nth(0).getByRole('heading')).toBeVisible()
  await expect(groups.nth(0)).toContainText('In 5 days')
  await expect(groups.nth(0).getByRole('link')).toHaveText([/^B.*Bruno/, /^C.*Carla/])
  await expect(groups.nth(1)).toContainText('In 9 days')
  await expect(groups.nth(1).getByRole('link')).toHaveCount(1)
})

test('long lists show 5 days, then more on request', async ({ page }) => {
  await seed(page, Array.from({ length: 19 }, (_, i) => ({ name: `Person ${i}`, ...birthdayIn(i + 1) })))
  await page.goto('/')
  const days = page.getByRole('list', { name: 'Later birthdays' }).getByTestId('date-group')
  const more = page.getByRole('button', { name: 'Show more birthdays' })

  await expect(days).toHaveCount(5)
  await expect(days.last()).toContainText('Person 5')
  await more.click()
  await expect(days).toHaveCount(10)
  await more.click()
  await more.click()
  await expect(days).toHaveCount(18) // everyone after the next birthday
  await expect(more).toHaveCount(0)
})

test('short lists have no Show more', async ({ page }) => {
  await seed(page, Array.from({ length: 6 }, (_, i) => ({ name: `Person ${i}`, ...birthdayIn(i + 1) })))
  await page.goto('/')

  await expect(page.getByRole('list', { name: 'Later birthdays' }).getByTestId('date-group')).toHaveCount(5)
  await expect(page.getByRole('button', { name: 'Show more birthdays' })).toHaveCount(0)
})

test('people who share the next birthday are highlighted together', async ({ page }) => {
  await seed(page, [
    { name: 'Ana', ...birthdayIn(2) },
    { name: 'Bruno', ...birthdayIn(2) },
  ])
  await page.goto('/')

  const next = page.getByRole('region', { name: 'Next birthday' })
  await expect(next).toContainText('2 days')
  await expect(next.getByRole('link')).toHaveCount(2)
  await expect(page.getByRole('list', { name: 'Later birthdays' })).toBeHidden()
})

test('edit a birthday', async ({ page }) => {
  await seed(page, [{ name: 'Ana', birth_day: 12, birth_month: 5 }])
  await page.goto('/people')
  await page.getByRole('link', { name: /^Ana/ }).click()

  await page.getByLabel('Name', { exact: true }).fill('Ana Silva')
  await page.getByLabel('Day', { exact: true }).fill('13')
  await page.getByLabel('Remind me').uncheck()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Upcoming' })).toBeVisible()
  await page.getByRole('link', { name: 'People' }).click()

  await page.getByRole('link', { name: /Ana Silva.*13 May/ }).click()
  await expect(page.getByLabel('Remind me')).not.toBeChecked()
})

test('delete a birthday only after confirming', async ({ page }) => {
  await seed(page, [{ name: 'Ana', birth_day: 12, birth_month: 5 }])
  await page.goto('/people')
  await page.getByRole('link', { name: /^Ana/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Delete Ana?' })

  await page.getByRole('button', { name: 'Delete' }).click()
  await dialog.getByRole('button', { name: 'Keep' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Ana')

  await page.getByRole('button', { name: 'Delete' }).click()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('No birthdays saved yet.')).toBeVisible()
})

test('search by name ignores accents and case', async ({ page }) => {
  await seed(page, [
    { name: 'João', birth_day: 3, birth_month: 5 },
    { name: 'Ana', birth_day: 12, birth_month: 5 },
  ])
  await page.goto('/people')
  const people = page.getByRole('list', { name: 'People' }).getByRole('listitem')
  await expect(people).toHaveCount(2)

  await page.getByLabel('Search by name').fill('joao')
  await expect(people).toHaveCount(1)
  await expect(people).toContainText('João')

  await page.getByLabel('Search by name').fill('zzz')
  await expect(page.getByText('Nobody by that name.')).toBeVisible()
})

test('an impossible date shows an error and is not saved', async ({ page }) => {
  await seed(page)
  await page.goto('/people/new')
  await page.getByLabel('Name', { exact: true }).fill('Ana')
  await page.getByLabel('Day', { exact: true }).fill('30')
  await page.getByLabel('Month').fill('02')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toHaveText('This date does not exist.')

  await page.goto('/people')
  await expect(page.getByText('No birthdays saved yet.')).toBeVisible()
})

test('a person who does not exist shows an error', async ({ page }) => {
  await page.goto('/people/999999')

  await expect(page.getByRole('alert')).toContainText('Could not load this.')
})

test('the navigation fits on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/people/new')

  const nav = page.getByRole('navigation', { name: 'Main' })
  for (const name of ['Upcoming', 'Calendar', 'Assistant', 'People', 'Add birthday']) {
    await expect(nav.getByRole('link', { name })).toBeInViewport({ ratio: 1 })
  }
})
