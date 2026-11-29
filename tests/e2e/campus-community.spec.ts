import { expect, test, type Page } from '@playwright/test'
import { switchProfile } from './persona'

async function visibleProfileDetails(page: Page) {
  return page.locator('#main-content').innerText().then((text) => text.split('\n')
    .map((line) => line.trim()).filter((line) => line && !/^Back to (Friends|Challenges)$/i.test(line)).join('\n'))
}

test('Kevin starts with a real demo history, pinned badges, notes and campus peers', async ({ page }) => {
  await page.goto('./#/profile')
  await expect(page.getByRole('heading', { name:'Kevin Tan', level:1 })).toBeVisible()
  await expect(page.locator('.pinned-list li')).toHaveCount(3)
  await expect(page.locator('.recent-memories li')).toHaveCount(2)
  const groupDates = await page.locator('.activity-group').evaluateAll((groups) => groups.map((group) =>
    [...group.querySelectorAll('time')].map((item) => item.dateTime)))
  expect(groupDates[0]).toEqual([...groupDates[0]!].sort())
  expect(groupDates[1]).toEqual([...groupDates[1]!].sort().reverse())
  await page.getByRole('link', { name:'My Activity', exact:true }).last().click()
  const verified = page.locator('.attendance-facts div').filter({ hasText:'Verified events' }).locator('dd')
  expect(Number(await verified.innerText())).toBeGreaterThanOrEqual(20)
  await page.goto('./#/challenges')
  await page.getByRole('radio', { name:'Campus', exact:true }).check()
  const board = page.getByRole('table', { name:/Campus standings/ })
  await expect(board.locator('tbody tr').nth(19)).toBeVisible()
})

test('Friends, Challenges and old friend URLs show the same profile for the same viewer', async ({ page }) => {
  await page.goto('./#/friends')
  await page.locator('.person-profile-link[href*="/profiles/p-amira"]').first().click()
  await expect(page).toHaveURL(/\/profiles\/p-amira\?from=friends$/)
  await expect(page.getByRole('heading', { name:'Amira Rahman', level:1 })).toBeVisible()
  await expect(page.getByText('Your friend', { exact:true })).toBeVisible()
  await expect(page.getByRole('heading', { name:'Shared event activity' })).toBeVisible()
  await expect(page.getByRole('heading', { name:'Earned patches' })).toBeVisible()
  await expect(page.getByRole('heading', { name:'Private memories' })).toHaveCount(0)
  const fromFriends = await visibleProfileDetails(page)

  await page.goto('./#/challenges')
  await page.locator('.student-link[href*="/profiles/p-amira"]').first().click()
  await expect(page).toHaveURL(/\/profiles\/p-amira\?from=challenges$/)
  await expect(page.getByRole('heading', { name:'Amira Rahman', level:1 })).toBeVisible()
  expect(await visibleProfileDetails(page)).toBe(fromFriends)

  await page.goto('./#/friends/p-amira')
  await expect(page).toHaveURL(/\/profiles\/p-amira\?from=friends$/)
  await expect(page.getByRole('heading', { name:'Amira Rahman', level:1 })).toBeVisible()
  expect(await visibleProfileDetails(page)).toBe(fromFriends)

  await switchProfile(page, 'demo-v3-p-robin')
  await expect(page.getByRole('heading', { name:'Amira Rahman', level:1 })).toBeVisible()
  await expect(page.getByRole('button', { name:'Add friend', exact:true })).toBeVisible()
  await expect(page.getByRole('heading', { name:'Private memories' })).toHaveCount(0)
  await expect(page.getByRole('link', { name:/Riso after hours/i })).toHaveCount(0)
})

test('profiles focus their heading and return to the filtered Friends list or Campus board', async ({ page }) => {
  await page.goto('./#/friends')
  const search = page.locator('#friend-search')
  await search.fill('Jules')
  await expect(page).toHaveURL(/\/friends\?q=Jules$/)
  const julesLink = page.locator('.person-profile-link[href*="/profiles/p-jules"]').first()
  await julesLink.press('Enter')
  await expect(page.getByRole('heading', { name:'Jules Lim', level:1 })).toBeFocused()
  await page.getByRole('link', { name:'Back to Friends', exact:true }).press('Enter')
  await expect(search).toHaveValue('Jules')
  await expect(julesLink).toBeFocused()

  await page.goto('./#/challenges')
  await page.getByRole('radio', { name:'Campus', exact:true }).check()
  await expect(page).toHaveURL(/\/challenges\?board=campus$/)
  const campus = page.getByRole('table', { name:/Campus standings/ })
  const studentLink = campus.locator('tbody tr').nth(13).locator('.student-link')
  await studentLink.scrollIntoViewIfNeeded()
  const scrollBefore = await page.evaluate(() => window.scrollY)
  expect(scrollBefore).toBeGreaterThan(0)
  await studentLink.click()
  await expect(page.getByRole('heading', { level:1 })).toBeFocused()
  await page.getByRole('link', { name:'Back to Challenges', exact:true }).click()
  await expect(page.getByRole('radio', { name:'Campus', exact:true })).toBeChecked()
  await expect(studentLink).toBeFocused()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollBefore - 20)
})
