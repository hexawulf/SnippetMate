// Signed-in workspace on the e2e seam (?e2eAuth=): CRUD, search, filters,
// sort, import/export round-trip (v1 and v2).
import { test, expect } from '@playwright/test'

// unique per run so leftovers from earlier runs can never collide
const RUN = Date.now().toString(36)

test.beforeEach(async ({ page }) => {
  await page.goto('/?e2eAuth=')
  await expect(page.locator('#snippetmate-app .sm-topbar')).toBeVisible()
})

test('create, edit and delete a clip through the UI', async ({ page }) => {
  const before = await page.locator('.sm-note-card').count()

  await page.getByRole('button', { name: /^new( snippet)?$/i }).click()
  await page.locator('#snippetContent').fill('E2E passage about harbour tolls')
  await page.locator('#snippetTitle').fill(`E2E clip ${RUN}`)
  await page.locator('#snippetSourceUrl').fill('https://meridian-gazette.example/e2e')
  await page.locator('#snippetPublication').fill('The Meridian Gazette')
  await page.locator('#snippetAuthor').fill('Ada Lindqvist')
  await page.locator('#snippetPublishedAt').fill('2026-12-01')
  await page.locator('#snippetNote').fill('E2E note')
  await page.locator('#snippetTags').fill('e2e, city')
  await page.getByRole('button', { name: /save snippet/i }).click()

  await expect(page.locator('.sm-note-card', { hasText: `E2E clip ${RUN}` })).toBeVisible()
  expect(await page.locator('.sm-note-card').count()).toBe(before + 1)
  // citation line + note are visible on the card
  await expect(
    page.locator('.sm-note-card', { hasText: `E2E clip ${RUN}` }).locator('.sm-note-citation')
  ).toContainText('The Meridian Gazette · Ada Lindqvist · 2026-12-01')
  await expect(
    page.locator('.sm-note-card', { hasText: `E2E clip ${RUN}` }).locator('.sm-note-note-text')
  ).toContainText('E2E note')

  // edit
  await page
    .locator('.sm-note-card', { hasText: `E2E clip ${RUN}` })
    .getByRole('button', { name: /edit/i })
    .click()
  await page.locator('#snippetTitle').fill(`E2E clip ${RUN} edited`)
  await page.getByRole('button', { name: /save snippet/i }).click()
  await expect(page.locator('.sm-note-card', { hasText: `E2E clip ${RUN} edited` })).toBeVisible()

  // delete
  await page
    .locator('.sm-note-card', { hasText: `E2E clip ${RUN} edited` })
    .getByRole('button', { name: /delete/i })
    .click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.locator('.sm-note-card', { hasText: `E2E clip ${RUN} edited` })).toHaveCount(0)
  expect(await page.locator('.sm-note-card').count()).toBe(before)
})

test('search, tag filter, source filter and sort work', async ({ page }) => {
  // seed two clips via the UI
  for (const [title, pub, date] of [
    [`Alpha clip ${RUN}`, 'Harbor Light Post', '2026-10-01'],
    [`Beta clip ${RUN}`, 'Cobalt Straits Times', '2026-12-02']
  ]) {
    await page.getByRole('button', { name: /^new( snippet)?$/i }).click()
    await page.locator('#snippetTitle').fill(title)
    await page.locator('#snippetContent').fill(`passage ${title}`)
    await page.locator('#snippetPublication').fill(pub)
    await page.locator('#snippetPublishedAt').fill(date)
    await page.getByRole('button', { name: /save snippet/i }).click()
    await expect(page.locator('#snippetModalTitle')).toBeHidden()
    await expect(page.locator('.sm-note-card', { hasText: title })).toBeVisible()
  }

  // search
  await page.locator('.sm-search-input').fill(`Alpha clip ${RUN}`)
  await expect(page.locator('.sm-note-card', { hasText: `Alpha clip ${RUN}` })).toBeVisible()
  await expect(page.locator('.sm-note-card', { hasText: `Beta clip ${RUN}` })).toHaveCount(0)
  await page.locator('.sm-search-input').fill('')

  // source facet
  await page
    .getByRole('button', { name: /Cobalt Straits Times/ })
    .first()
    .click()
  await expect(page.locator('.sm-note-card', { hasText: `Beta clip ${RUN}` })).toBeVisible()
  await expect(page.locator('.sm-note-card', { hasText: `Alpha clip ${RUN}` })).toHaveCount(0)
  await page
    .getByRole('button', { name: /all notes/i })
    .first()
    .click()

  // sort by article date: Beta (2026-12-02) before Alpha (2026-10-01)
  // (wait for the list reload so the assertions and the cleanup clicks below
  // don't race the re-render)
  await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes('/api/snippets') && r.request().method() === 'GET'
    ),
    page.locator('.sm-sort-select').selectOption('published')
  ])
  const first = page.locator('.sm-note-card h2').first()
  await expect(first).toHaveText(new RegExp(`Beta clip ${RUN}`))
  await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes('/api/snippets') && r.request().method() === 'GET'
    ),
    page.locator('.sm-sort-select').selectOption('created')
  ])
  await expect(page.locator('.sm-note-card', { hasText: `Alpha clip ${RUN}` })).toBeVisible()

  // cleanup
  for (const title of [`Alpha clip ${RUN}`, `Beta clip ${RUN}`]) {
    await page
      .locator('.sm-note-card', { hasText: title })
      .getByRole('button', { name: /delete/i })
      .click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.locator('.sm-note-card', { hasText: title })).toHaveCount(0)
  }
})

test('JSON export is v2 and a v1 and a v2 file both import', async ({ page }) => {
  // export via the Data menu (download)
  await page.getByRole('button', { name: /data/i }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: /export json/i }).click()
  ])
  const path = await download.path()
  const fs = await import('node:fs')
  const exported = JSON.parse(fs.readFileSync(path, 'utf8'))
  expect(exported.format).toBe('snippetmate-export')
  expect(exported.version).toBe(2)
  expect(Array.isArray(exported.snippets)).toBe(true)

  // import a v1 file (old format must still work)
  const v1 = {
    format: 'snippetmate-export',
    version: 1,
    snippets: [
      { title: `v1 import ${RUN}`, content: 'old format row', source_url: null, tags: ['e2e'] }
    ]
  }
  const v2 = {
    format: 'snippetmate-export',
    version: 2,
    snippets: [
      {
        title: `v2 import ${RUN}`,
        content: 'new format row',
        note: 'with a note',
        source_url: 'https://alder-review.example/e2e',
        publication: 'The Alder Review',
        author: 'Petra Nilsen',
        published_at: '2026-11-30',
        tags: ['e2e']
      }
    ]
  }
  for (const [name, body] of [
    [`v1-${RUN}.json`, v1],
    [`v2-${RUN}.json`, v2]
  ]) {
    const tmp = `/tmp/snippetmate-e2e-${name}`
    fs.writeFileSync(tmp, JSON.stringify(body))
    await page.getByRole('button', { name: /data/i }).click()
    await page.locator('#importFileInput').setInputFiles(tmp)
    await expect(page.locator('.swal2-popup')).toContainText(/Import Complete/)
    await page.keyboard.press('Escape')
  }
  await expect(page.locator('.sm-note-card', { hasText: `v1 import ${RUN}` })).toBeVisible()
  const v2card = page.locator('.sm-note-card', { hasText: `v2 import ${RUN}` })
  await expect(v2card).toBeVisible()
  await expect(v2card.locator('.sm-note-citation')).toContainText(
    'The Alder Review · Petra Nilsen · 2026-11-30'
  )

  // cleanup
  for (const title of [`v1 import ${RUN}`, `v2 import ${RUN}`]) {
    await page
      .locator('.sm-note-card', { hasText: title })
      .getByRole('button', { name: /delete/i })
      .click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.locator('.sm-note-card', { hasText: title })).toHaveCount(0)
  }
})
