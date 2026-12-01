import { expect, test } from '@playwright/test'

test('the header chat hub separates going from verified attendance and keeps past chats read-only', async ({ page }) => {
  await page.goto('./#/calendar')
  await page.getByRole('link', { name: 'Activity chats', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Activity chats', exact: true })).toBeVisible()
  const upcoming = page.locator('[data-chat-group=upcoming]')
  const past = page.locator('[data-chat-group=past]')
  await expect(upcoming.locator('[data-chat-event=e-run-02]').getByText('You’re going', { exact: true })).toBeVisible()
  await expect(past.locator('[data-chat-event=e-riso-01]').getByText('You attended', { exact: true })).toBeVisible()
  await expect(page.locator('[data-chat-event=e-pantry-shift]')).toHaveCount(0)

  await upcoming.locator('[data-chat-event=e-run-02] a').click()
  await expect(page).toHaveURL(/\/events\/e-run-02\/chat\?from=hub$/)
  await expect(page.getByLabel('Message', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'All activity chats', exact: true }).click()
  await past.locator('[data-chat-event=e-riso-01] a').click()
  await expect(page.getByText('Past conversation · read-only', { exact: true })).toBeVisible()
  await expect(page.getByRole('log')).not.toContainText('No messages yet')
  await expect(page.getByRole('button', { name: 'Send message' })).toHaveCount(0)
})
