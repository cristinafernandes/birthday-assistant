import { expect, test } from '@playwright/test'
import { seed, signIn } from './helpers/seed'

// The fake microphone plays tests/fixtures/add-ana.wav; the assistant is e2e/helpers/fake_services.py.

test.beforeEach(async ({ page }) => {
  await signIn(page)
  await seed(page)
})

test('the Talk page starts listening when it opens, then shows the answer', async ({ page }) => {
  await page.goto('/listen')

  await expect(page.getByRole('status')).toContainText('Listening 0:03', { timeout: 10_000 })
  await page.getByRole('button', { name: 'Stop and send' }).click()

  const answer = page.getByRole('list', { name: 'Answer' }).getByRole('listitem')
  await expect(answer).toHaveCount(2, { timeout: 60_000 })
  await expect(answer.first()).toContainText(/(12th|twelfth) of May/i)
  await expect(answer.last()).toContainText('You said:')

  // The exchange is in the chat history too.
  await page.getByRole('link', { name: 'Open the chat' }).click()
  await expect(page.getByRole('list', { name: 'Conversation' }).getByRole('listitem')).toHaveCount(2)
})

test('a blocked microphone explains what to do and offers typing', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Blocked', 'NotAllowedError'))
  })
  await page.goto('/listen')

  await expect(page.getByRole('alert')).toContainText('The microphone is blocked')
  await page.getByRole('link', { name: 'Type instead' }).click()
  await expect(page.getByRole('heading', { name: 'Assistant' })).toBeVisible()
})

test('the app can be installed with a Talk shortcut', async ({ page }) => {
  const manifest = await (await page.request.get('/manifest.webmanifest')).json()

  expect(manifest.display).toBe('standalone')
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']))
  expect(manifest.shortcuts).toEqual([expect.objectContaining({ name: 'Talk to the assistant', url: '/listen' })])
  await page.goto('/')
  for (const icon of [...manifest.icons, ...manifest.shortcuts[0].icons]) {
    expect((await page.request.get(icon.src)).ok(), icon.src).toBe(true)
    if (icon.sizes === 'any') continue
    const size = await page.evaluate(async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      return `${image.naturalWidth}x${image.naturalHeight}`
    }, icon.src)
    expect(size, icon.src).toBe(icon.sizes)
  }
})
