// test:e2e:live — SIGNED-OUT, READ-ONLY checks against the live site.
// Never signs in, never sends POST/PUT/DELETE. Skipped unless E2E_LIVE=1.
import { test, expect } from '@playwright/test'

test.skip(
  !process.env.E2E_LIVE,
  'set E2E_LIVE=1 (npm run test:e2e:live) to run against the live site'
)

const BASE = 'https://www.snippetmate.com'

test('live home loads signed-out with no console errors and no auth POSTs', async ({ page }) => {
  const errors = []
  const writes = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (req) => {
    if (['POST', 'PUT', 'DELETE'].includes(req.method()))
      writes.push(req.method() + ' ' + req.url())
  })
  const res = await page.goto(BASE + '/')
  expect(res.status()).toBe(200)
  await expect(page.getByRole('button', { name: /sign in with google/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /try the demo/i })).toBeVisible()
  expect(writes).toEqual([])
  // Firebase may log benign warnings; hard console errors are failures
  expect(errors.filter((e) => !/favicon/i.test(e))).toEqual([])
})

test('live /demo loads signed-out', async ({ page }) => {
  const res = await page.goto(BASE + '/demo')
  expect(res.status()).toBeLessThan(400)
  await expect(page.locator('.sm-wordmark')).toBeVisible()
})

test('live robots.txt and sitemap.xml are served', async ({ page }) => {
  const robots = await page.goto(BASE + '/robots.txt')
  expect(robots.status()).toBe(200)
  expect(await page.content()).toContain('sitemap.xml')
  const sitemap = await page.goto(BASE + '/sitemap.xml')
  expect(sitemap.status()).toBe(200)
  expect(await page.content()).toContain('snippetmate.com')
})

test('live security headers are present', async ({ page }) => {
  const res = await page.goto(BASE + '/')
  const headers = res.headers()
  expect(headers['strict-transport-security']).toContain('max-age')
  expect(headers['x-frame-options']).toBe('SAMEORIGIN')
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['content-security-policy-report-only']).toContain("default-src 'self'")
})

test('live /api/health answers ok (GET only)', async ({ request }) => {
  const res = await request.get(BASE + '/api/health')
  expect(res.status()).toBe(200)
  expect(await res.json()).toEqual({ ok: true })
})
