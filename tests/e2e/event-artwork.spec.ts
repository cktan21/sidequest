import { expect, test } from '@playwright/test'
import type { DemoData } from '../../src/domain/model'

test('every listed event loads its own artwork, including past sessions', async ({ page }) => {
  await page.goto('./#/discover')
  await page.getByRole('button', { name: 'List', exact: true }).click()
  const rows = page.locator('[data-discover-row]')
  await expect(rows.first()).toBeVisible()
  const count = await rows.count()
  expect(count).toBeGreaterThan(80)
  await expect(rows.locator('img')).toHaveCount(count)
  await expect(rows.locator('.poster-image__fallback')).toHaveCount(0)
  await rows.locator('img').evaluateAll(images => images.forEach(image => { (image as HTMLImageElement).loading = 'eager' }))
  await expect.poll(() => rows.locator('img').evaluateAll(images => images.filter(element => { const image = element as HTMLImageElement; return image.complete && image.naturalWidth > 0 }).length)).toBe(count)
  const sources = await rows.locator('img').evaluateAll(images => images.map(image => (image as HTMLImageElement).src))
  expect(new Set(sources).size).toBe(count)
  expect(sources.every(source => new URL(source).pathname.startsWith('/sidequest/media/posters/'))).toBe(true)
  const tableTennis = page.locator('[data-discover-row="demo-v3-campus-e-table-tennis-returns"]')
  await tableTennis.scrollIntoViewIfNeeded()
  await tableTennis.getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'Table tennis: return to sender', level: 1 })).toBeVisible()
  await expect(page.locator('.event-thumbnail img')).toBeVisible()
})

test('opening an existing demo fills missing art without resetting private or participation records', async ({ page }) => {
  await page.goto('./#/profile')
  await expect(page.getByRole('heading', { name: 'Kevin Tan', level: 1 })).toBeVisible()
  const before = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('sidequest-campus-v1')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    return new Promise<string>((resolve, reject) => {
      const transaction = db.transaction('snapshots', 'readwrite')
      const table = transaction.objectStore('snapshots')
      const request = table.get('demo')
      let preserved = ''
      request.onsuccess = () => {
        const record = request.result as { id: string; data: DemoData }
        for (const event of record.data.events.filter(event => event.id.startsWith('demo-'))) { event.poster = ''; event.posterAlt = '' }
        preserved = JSON.stringify([record.data.activePersonId, record.data.people, record.data.registrations, record.data.attendance, record.data.journals, record.data.recaps, record.data.saves])
        table.put(record)
      }
      transaction.oncomplete = () => { db.close(); resolve(preserved) }
      transaction.onerror = () => { db.close(); reject(transaction.error) }
    })
  })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Kevin Tan', level: 1 })).toBeVisible()
  const after = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('sidequest-campus-v1')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    return new Promise<{ preserved: string; total: number; missing: number }>((resolve, reject) => {
      const request = db.transaction('snapshots', 'readonly').objectStore('snapshots').get('demo')
      request.onsuccess = () => {
        const data = (request.result as { data: DemoData }).data
        db.close()
        resolve({ preserved: JSON.stringify([data.activePersonId, data.people, data.registrations, data.attendance, data.journals, data.recaps, data.saves]), total: data.events.length, missing: data.events.filter(event => !event.poster).length })
      }
      request.onerror = () => { db.close(); reject(request.error) }
    })
  })
  expect(after.preserved).toBe(before)
  expect(after.total).toBe(90)
  expect(after.missing).toBe(0)
})
