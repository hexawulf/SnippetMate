// N3 capture flow: bookmarklet/share-target prefill. Prefill never saves by
// itself; script-like input is rendered as text; the prefill survives the
// sign-in (sessionStorage) in the e2e seam.
import { test, expect } from '@playwright/test'

const RUN = Date.now().toString(36)

test('prefill from ?u&t&q opens the form prefilled and saves nothing without a click', async ({
  page
}) => {
  const posts = []
  page.on('request', (req) => {
    if (req.method() === 'POST' && req.url().includes('/api/')) posts.push(req.url())
  })
  await page.goto(
    '/?e2eAuth=&u=' +
      encodeURIComponent('https://meridian-gazette.example/capture') +
      '&t=' +
      encodeURIComponent(`Prefilled title ${RUN}`) +
      '&q=' +
      encodeURIComponent('Prefilled selected passage')
  )
  // the modal opens with the prefill
  await expect(page.locator('#snippetModalTitle')).toHaveText(/new snippet/i)
  await expect(page.locator('#snippetTitle')).toHaveValue(`Prefilled title ${RUN}`)
  await expect(page.locator('#snippetContent')).toHaveValue('Prefilled selected passage')
  await expect(page.locator('#snippetSourceUrl')).toHaveValue(
    'https://meridian-gazette.example/capture'
  )
  // nothing was saved: only the metadata fetch may have been POSTed, no snippet create
  expect(posts.filter((u) => u.includes('/api/snippets') && !u.includes('import'))).toEqual([])
  const before = await page.locator('.sm-note-card').count()
  // close without saving -> no new card
  await page.locator('.modal:has(#snippetModalTitle) .btn-close').click()
  await expect(page.locator('.sm-note-card')).toHaveCount(before)
  // the URL was cleaned so a reload does not re-apply the prefill
  expect(await page.evaluate(() => window.location.search)).toBe('')
})

test('script-like prefill input is rendered as text, never as HTML', async ({ page }) => {
  await page.goto(
    '/?e2eAuth=&t=' +
      encodeURIComponent(`<img src=x onerror=window.__pwned=1> ${RUN}`) +
      '&q=' +
      encodeURIComponent('<script>window.__pwned=1</script>')
  )
  await expect(page.locator('#snippetTitle')).toHaveValue(
    `<img src=x onerror=window.__pwned=1> ${RUN}`
  )
  // the value is in an input, not parsed as markup; no img/script element exists
  expect(await page.locator('.modal img').count()).toBe(0)
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined()
  // save it: the stored title is text (Vue interpolation on the card)
  await page.locator('#snippetContent').fill('safe passage')
  await page.getByRole('button', { name: /save snippet/i }).click()
  const card = page.locator('.sm-note-card', { hasText: RUN })
  await expect(card).toBeVisible()
  expect(await card.locator('img').count()).toBe(0)
  // cleanup
  await card.getByRole('button', { name: /delete/i }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(card).toHaveCount(0)
})

test('a javascript: prefill URL is rejected', async ({ page }) => {
  await page.goto('/?e2eAuth=&u=' + encodeURIComponent('javascript:alert(1)') + '&q=x')
  // no modal opens (prefill rejected), app renders normally
  await expect(page.locator('#snippetmate-app .sm-topbar')).toBeVisible()
  await expect(page.locator('#snippetModalTitle')).toBeHidden()
})

test('signed-out prefill is kept across the sign-in (sessionStorage) and cleared after use', async ({
  page
}) => {
  // signed-out visit with prefill params stores them
  await page.goto(
    '/?e2eAuth=signed-out&u=' +
      encodeURIComponent('https://harbor-light-post.example/kept') +
      '&t=Kept+title&q=Kept+passage'
  )
  await expect(page.getByRole('button', { name: /sign in with google/i })).toBeVisible()
  const stored = await page.evaluate(() => sessionStorage.getItem('snippetmate-prefill'))
  expect(stored).toContain('kept')
  // "sign in": same browser context, now the e2e seam reports a user
  await page.goto('/?e2eAuth=')
  await expect(page.locator('#snippetModalTitle')).toHaveText(/new snippet/i)
  await expect(page.locator('#snippetSourceUrl')).toHaveValue(
    'https://harbor-light-post.example/kept'
  )
  await expect(page.locator('#snippetTitle')).toHaveValue('Kept title')
  await expect(page.locator('#snippetContent')).toHaveValue('Kept passage')
  // consumed exactly once
  expect(await page.evaluate(() => sessionStorage.getItem('snippetmate-prefill'))).toBeNull()
  await page.locator('.modal:has(#snippetModalTitle) .btn-close').click()
})

test('share-target params (?url&title&text) prefill too', async ({ page }) => {
  await page.goto(
    '/?e2eAuth=&url=' +
      encodeURIComponent('https://cobalt-straits.example/share') +
      '&title=Shared+headline&text=Shared+selection'
  )
  await expect(page.locator('#snippetSourceUrl')).toHaveValue(
    'https://cobalt-straits.example/share'
  )
  await expect(page.locator('#snippetTitle')).toHaveValue('Shared headline')
  await expect(page.locator('#snippetContent')).toHaveValue('Shared selection')
})
