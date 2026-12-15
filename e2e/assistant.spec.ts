import { expect, test } from '@playwright/test'
import { seed, signIn } from './helpers/seed'

// The assistant here is e2e/helpers/fake_openrouter.py, which understands a few fixed phrases.

test.beforeEach(async ({ page }) => {
  await signIn(page)
})

async function say(page: import('@playwright/test').Page, message: string) {
  await page.getByRole('textbox', { name: 'Message' }).fill(message)
  await page.getByRole('button', { name: 'Send' }).click()
}

test('a birthday added in the chat appears in the app', async ({ page }) => {
  await seed(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Assistant' }).click()

  await say(page, 'Add Ana on 12/5 as family')

  const conversation = page.getByRole('list', { name: 'Conversation' }).getByRole('listitem')
  await expect(conversation).toHaveText(['Add Ana on 12/5 as family', 'Saved Ana.'])

  await page.getByRole('link', { name: 'People' }).click()
  await expect(page.getByRole('link', { name: /^Ana.*Family.*12 May/ })).toBeVisible()
})

test('the assistant answers questions and remembers the conversation', async ({ page }) => {
  await seed(page, [{ name: 'Rui', birth_day: 3, birth_month: 6 }])
  await page.goto('/assistant')

  await say(page, "When is Rui's birthday?")
  const conversation = page.getByRole('list', { name: 'Conversation' }).getByRole('listitem')
  await expect(conversation.last()).toHaveText('Rui is on 3/6')

  await page.getByRole('link', { name: 'Upcoming' }).click()
  await page.getByRole('link', { name: 'Assistant' }).click()
  await expect(conversation).toHaveCount(2)

  await page.getByRole('button', { name: 'New conversation' }).click()
  await expect(conversation).toHaveCount(0)
})

test('mistakes are explained and nothing is saved', async ({ page }) => {
  await seed(page)
  await page.goto('/assistant')

  await say(page, 'Add Ana on 30/2')

  await expect(page.getByRole('list', { name: 'Conversation' }).getByRole('listitem').last()).toHaveText(
    'Sorry: This date does not exist',
  )
  await page.getByRole('link', { name: 'People' }).click()
  await expect(page.getByText('No birthdays saved yet.')).toBeVisible()
})

test('a spoken message is transcribed and answered', async ({ page }) => {
  await seed(page)
  await page.goto('/assistant')

  await page.getByRole('button', { name: 'Record a message' }).click()
  await expect(page.getByRole('status')).toContainText('Recording 0:03', { timeout: 10_000 })
  await page.getByRole('button', { name: 'Stop and send recording' }).click()

  const conversation = page.getByRole('list', { name: 'Conversation' }).getByRole('listitem')
  await expect(conversation).toHaveCount(2, { timeout: 60_000 }) // the first transcription loads the model
  await expect(conversation.first()).toContainText(/(12th|twelfth) of May/i) // the fake microphone loops the clip
  await expect(conversation.last()).toContainText('You said:')
})
