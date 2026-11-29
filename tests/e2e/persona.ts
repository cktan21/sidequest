import { expect, type Page } from '@playwright/test'

export async function switchProfile(page: Page, id: string) {
  await page.getByLabel(/^Profile menu:/).click()
  const select = page.getByLabel('Demo profile')
  const name = (await select.locator(`option[value='${id}']`).textContent())?.replace(' (organiser)', '')
  if (await select.inputValue() === id) await select.press('Escape')
  else await select.selectOption(id)
  await expect(page.getByLabel(/^Profile menu:/)).toHaveAccessibleName(`Profile menu: ${name}`)
  await expect(select).toBeHidden()
}

