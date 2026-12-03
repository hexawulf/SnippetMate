// Signed-out flows: home, /demo (zero /api requests, read-only), themes.
import { test, expect } from '@playwright/test'

test('signed-out home shows sign-in, demo link and news copy', async ({ page }) => {
  const apiCalls = []
  page.on('request', (req) => {
    if (req.url().includes('/api/')) apiCalls.push(req.url())
  })
  await page.goto('/?e2eAuth=signed-out')
  await expect(page.getByRole('button', { name: /sign in with google/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /try the demo/i })).toBeVisible()
  await expect(page.locator('h2').first()).toContainText(/passages/i)
  // the signed-out home itself makes no data API calls either
  expect(apiCalls).toEqual([])
})

test('/demo renders the fictional workspace and makes ZERO /api requests', async ({ page }) => {
  const apiCalls = []
  page.on('request', (req) => {
    if (req.url().includes('/api/')) apiCalls.push(`${req.method()} ${req.url()}`)
  })
  await page.goto('/demo?e2eAuth=signed-out')
  await expect(page.locator('.sm-wordmark')).toBeVisible()
  await expect(page.locator('.badge', { hasText: 'demo' })).toBeVisible()
  // 14 fictional clips from 5 publications
  await expect(page.locator('.sm-note-card').first()).toBeVisible()
  const cards = await page.locator('.sm-note-card').count()
  expect(cards).toBe(14)
  // Sources facet: sidebar section on desktop, filter chip on mobile
  await expect(page.getByRole('button', { name: /The Meridian Gazette/ }).first()).toBeVisible()
  // citation line + note are shown on the card
  await expect(page.locator('.sm-note-citation').first()).toContainText(/—/)
  // read-only: New clip shows the sign-in hint, nothing is saved
  await page.getByRole('button', { name: /new clip/i }).click()
  await expect(page.locator('.swal2-popup')).toContainText(/read-only/i)
  await page.keyboard.press('Escape')
  expect(apiCalls).toEqual([])
})

test('/demo filters by source and by same article locally', async ({ page }) => {
  await page.goto('/demo?e2eAuth=signed-out')
  await page
    .getByRole('button', { name: /The Meridian Gazette/ })
    .first()
    .click()
  await expect(page.locator('.sm-note-card')).toHaveCount(4)
  // same article: two clips share one URL
  await page.locator('.sm-same-article').first().click()
  await expect(page.locator('.sm-note-card')).toHaveCount(2)
  await expect(page.locator('h1')).toContainText(/one article/i)
})

test('/demo search finds by words and by publication', async ({ page }) => {
  await page.goto('/demo?e2eAuth=signed-out')
  await page.locator('.sm-search-input').fill('kelp')
  await expect(page.locator('.sm-note-card')).toHaveCount(2)
  await page.locator('.sm-search-input').fill('Harbor Light Post')
  await expect(page.locator('.sm-note-card')).toHaveCount(3)
})

test('theme toggle switches data-bs-theme on home and /demo', async ({ page }) => {
  await page.goto('/?e2eAuth=signed-out')
  const before = await page.evaluate(() => document.documentElement.getAttribute('data-bs-theme'))
  await page.locator('button[aria-label*="theme" i]').first().click()
  const after = await page.evaluate(() => document.documentElement.getAttribute('data-bs-theme'))
  expect(before).not.toEqual(after)

  await page.goto('/demo?e2eAuth=signed-out')
  const demoBefore = await page.evaluate(() =>
    document.documentElement.getAttribute('data-bs-theme')
  )
  await page.locator('button[aria-label*="theme" i]').first().click()
  const demoAfter = await page.evaluate(() =>
    document.documentElement.getAttribute('data-bs-theme')
  )
  expect(demoBefore).not.toEqual(demoAfter)
})

test('signed-in user on /demo is sent to the normal app', async ({ page }) => {
  await page.goto('/demo?e2eAuth=')
  await expect(page.locator('#snippetmate-app .sm-topbar')).toBeVisible()
  await expect(page.locator('.badge', { hasText: 'demo' })).toHaveCount(0)
})
