// axe WCAG 2.1 AA on the main views + responsive/keyboard-geometry checks.
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const Axe = (page) => new AxeBuilder({ page }).withTags(['wcag2.1', 'wcag21a', 'wcag21aa'])

test('signed-out home passes axe WCAG 2.1 AA', async ({ page }) => {
  await page.goto('/?e2eAuth=signed-out')
  const results = await Axe(page).analyze()
  expect(results.violations).toEqual([])
})

test('/demo passes axe WCAG 2.1 AA', async ({ page }) => {
  await page.goto('/demo?e2eAuth=signed-out')
  await expect(page.locator('.sm-note-card').first()).toBeVisible()
  const results = await Axe(page).analyze()
  expect(results.violations).toEqual([])
})

test('signed-in workspace passes axe WCAG 2.1 AA', async ({ page }) => {
  await page.goto('/?e2eAuth=')
  await expect(page.locator('#snippetmate-app .sm-topbar')).toBeVisible()
  const results = await Axe(page).analyze()
  expect(results.violations).toEqual([])
})

test('capture form passes axe WCAG 2.1 AA', async ({ page }) => {
  await page.goto('/?e2eAuth=')
  await page.getByRole('button', { name: /^new( snippet)?$/i }).click()
  await expect(page.locator('#snippetModalTitle')).toBeVisible()
  const results = await Axe(page).analyze()
  expect(results.violations).toEqual([])
})

test('390px: the Save button stays inside the viewport and is hit-testable while the keyboard area is up', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto('/?e2eAuth=')
  await page.getByRole('button', { name: /^new( snippet)?$/i }).click()
  await expect(page.locator('#snippetModalTitle')).toBeVisible()
  // focusing the textarea brings up the on-screen keyboard on touch devices;
  // the modal must keep the Save button inside the visual viewport.
  await page.locator('#snippetContent').click()
  await page.locator('#snippetContent').fill('passage typed on a phone')
  const save = page.getByRole('button', { name: /save snippet/i })
  await expect(save).toBeVisible()
  const box = await save.boundingBox()
  expect(box).not.toBeNull()
  expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 700).toBe(
    true
  )
  // Playwright scrolls into view before clicking; assert the real hit target too
  const hit = await page.evaluate(
    ([x, y]) => {
      const el = document.elementFromPoint(x, y)
      return el
        ? el.closest('button')?.getAttribute('aria-label') || el.textContent?.trim().slice(0, 30)
        : null
    },
    [box.x + box.width / 2, box.y + box.height / 2]
  )
  expect(String(hit)).toMatch(/save snippet/i)
})

test('390px: card actions are reachable and the workspace is usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?e2eAuth=')
  await expect(page.locator('#snippetmate-app .sm-topbar')).toBeVisible()
  // mobile filter strip shows the Sources chips
  await expect(page.locator('.sm-mobile-filters')).toBeVisible()
  // create a clip on the phone width
  await page.getByRole('button', { name: /^new( snippet)?$/i }).click()
  await page.locator('#snippetContent').fill('phone passage')
  await page.getByRole('button', { name: /save snippet/i }).click()
  await expect(page.locator('.sm-note-card', { hasText: 'phone passage' })).toBeVisible()
  await page
    .locator('.sm-note-card', { hasText: 'phone passage' })
    .getByRole('button', { name: /delete/i })
    .click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.locator('.sm-note-card', { hasText: 'phone passage' })).toHaveCount(0)
})
