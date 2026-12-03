// UI screenshots at 1440px and 390px, light and dark, for before/after review.
// Saves into E2E_SCREENSHOT_DIR (default ./test-results).
import { test, expect } from '@playwright/test'
import path from 'node:path'

const OUT = process.env.E2E_SCREENSHOT_DIR || 'test-results'

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true })
}

test('screenshots: signed-out home, /demo, workspace (1440px light+dark)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?e2eAuth=signed-out')
  await shot(page, 'home-1440-light')
  await page.locator('button[aria-label*="theme" i]').first().click()
  await shot(page, 'home-1440-dark')

  await page.goto('/demo?e2eAuth=signed-out')
  await expect(page.locator('.sm-note-card').first()).toBeVisible()
  await shot(page, 'demo-1440-light')
  await page.locator('button[aria-label*="theme" i]').first().click()
  await shot(page, 'demo-1440-dark')

  await page.goto('/?e2eAuth=')
  await expect(page.locator('#snippetmate-app .sm-topbar')).toBeVisible()
  await shot(page, 'workspace-1440-light')
  await page.locator('.sm-theme-toggle').click()
  await shot(page, 'workspace-1440-dark')
})

test('screenshots: capture form and card at 390px, light+dark', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?e2eAuth=')
  await expect(page.locator('#snippetmate-app .sm-topbar')).toBeVisible()
  await shot(page, 'workspace-390-light')
  await page.getByRole('button', { name: /^new$/i }).click()
  await expect(page.locator('#snippetModalTitle')).toBeVisible()
  await shot(page, 'capture-form-390-light')
  await page.locator('.modal:has(#snippetModalTitle) .btn-close').click()
  await page.locator('.sm-theme-toggle').click()
  await shot(page, 'workspace-390-dark')
  await page.getByRole('button', { name: /^new$/i }).click()
  await expect(page.locator('#snippetModalTitle')).toBeVisible()
  await shot(page, 'capture-form-390-dark')
})
