// test:e2e:live — SIGNED-OUT, READ-ONLY checks against the live site.
// Never signs in, never sends POST/PUT/DELETE. Skipped unless E2E_LIVE=1.
import { test, expect } from '@playwright/test'

test.skip(
  !process.env.E2E_LIVE,
  'set E2E_LIVE=1 (npm run test:e2e:live) to run against the live site'
)

const BASE = 'https://www.snippetmate.com'
// E2E_LIVE_V4=1 additionally asserts the v4.0.0 surface (demo link, /demo
// route, CSP report-uri). Until v4.0.0 is deployed the live site runs v3.0.0
// and those assertions would fail, so they are opt-in for the post-deploy run.
const V4 = !!process.env.E2E_LIVE_V4

test('live home loads signed-out with no console errors and no auth POSTs', async ({ page }) => {
  const errors = []
  const writes = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (req) => {
    // /cdn-cgi/* is Cloudflare's own RUM beacon, not an app write
    if (['POST', 'PUT', 'DELETE'].includes(req.method()) && !req.url().includes('/cdn-cgi/'))
      writes.push(req.method() + ' ' + req.url())
  })
  const res = await page.goto(BASE + '/')
  expect(res.status()).toBe(200)
  await expect(page.getByRole('button', { name: /sign in with google/i })).toBeVisible()
  if (V4) await expect(page.getByRole('button', { name: /try the demo/i })).toBeVisible()
  expect(writes).toEqual([])
  // Firebase may log benign warnings; hard console errors are failures
  expect(errors.filter((e) => !/favicon/i.test(e))).toEqual([])
})

test('live /demo loads signed-out', async ({ page }) => {
  // v3 serves the SPA fallback for /demo; v4 renders the demo workspace.
  const res = await page.goto(BASE + '/demo')
  expect(res.status()).toBeLessThan(400)
  if (V4) {
    // the real v4 demo workspace: fictional clips + demo eyebrow, not the sign-in card
    await expect(page.locator('.sm-note-card').first()).toBeVisible()
    await expect(page.locator('text=DEMO LIBRARY')).toBeVisible()
  } else {
    // v3: /demo is the SPA fallback and shows the signed-out screen
    await expect(page.locator('.sm-signin-screen, #snippetmate-app').first()).toBeVisible()
  }
})

test('live robots.txt and sitemap.xml are served', async ({ page }) => {
  const robots = await page.goto(BASE + '/robots.txt')
  expect(robots.status()).toBe(200)
  expect(await page.content()).toContain('sitemap.xml')
  const sitemap = await page.goto(BASE + '/sitemap.xml')
  expect(sitemap.status()).toBe(200)
  expect(await page.content()).toContain('snippetmate.com')
})

test('live llms.txt is plain text, not the SPA', async ({ request }) => {
  const res = await request.get(BASE + '/llms.txt')
  expect(res.status()).toBe(200)
  expect(res.headers()['content-type']).toContain('text/plain')
  const body = await res.text()
  expect(body.startsWith('# SnippetMate')).toBe(true)
  expect(body).not.toContain('<html')
})

test('live security headers are present', async ({ page }) => {
  const res = await page.goto(BASE + '/')
  const headers = res.headers()
  expect(headers['strict-transport-security']).toContain('max-age')
  expect(headers['x-frame-options']).toBe('SAMEORIGIN')
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['content-security-policy-report-only']).toContain("default-src 'self'")
  if (V4) {
    expect(headers['content-security-policy-report-only']).toContain('report-uri /api/csp-report')
    expect(headers['reporting-endpoints']).toContain('csp-endpoint')
  }
})

test('live /api/health answers ok (GET only)', async ({ request }) => {
  const res = await request.get(BASE + '/api/health')
  expect(res.status()).toBe(200)
  expect(await res.json()).toEqual({ ok: true })
})
