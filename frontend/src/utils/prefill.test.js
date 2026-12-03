import { test } from 'node:test'
import assert from 'node:assert'
import {
  parsePrefill,
  storePrefill,
  takeStoredPrefill,
  PREFILL_KEY,
  PREFILL_LIMITS,
  BOOKMARKLET
} from './prefill.js'

test('bookmarklet params u/t/q are parsed and capped', () => {
  const p = parsePrefill(
    `?u=${encodeURIComponent('https://meridian-gazette.example/a?b=c')}&t=${'T'.repeat(600)}&q=${'Q'.repeat(30000)}`
  )
  if (!p) throw new Error('expected a prefill object')
  assert.strictEqual(p.url, 'https://meridian-gazette.example/a?b=c')
  assert.strictEqual(p.title.length, PREFILL_LIMITS.title)
  assert.strictEqual(p.quote.length, PREFILL_LIMITS.quote)
})

test('share-target params url/title/text are accepted', () => {
  const p = parsePrefill(
    '?url=https%3A%2F%2Fharbor-light-post.example%2Fx&title=Head&text=Selected+words'
  )
  assert.deepStrictEqual(p, {
    url: 'https://harbor-light-post.example/x',
    title: 'Head',
    quote: 'Selected words'
  })
})

test('no usable params returns null', () => {
  assert.strictEqual(parsePrefill(''), null)
  assert.strictEqual(parsePrefill('?foo=bar'), null)
})

test('a non-http url is rejected (no javascript:/data: prefill)', () => {
  assert.strictEqual(parsePrefill('?u=javascript:alert(1)&q=x'), null)
  assert.strictEqual(parsePrefill('?u=data:text/html,<script>'), null)
  assert.strictEqual(parsePrefill('?u=ftp://example.com/'), null)
})

test('title/quote without url still prefill (manual source)', () => {
  const p = parsePrefill('?q=just+a+quote')
  assert.deepStrictEqual(p, { url: '', title: '', quote: 'just a quote' })
})

test('stored prefill survives a round trip and is cleared after use', () => {
  const store = new Map()
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  }
  globalThis.sessionStorage = /** @type {any} */ (storage)
  try {
    storePrefill({ url: 'https://alder-review.example/b', title: 'T', quote: 'Q' })
    assert.ok(store.has(PREFILL_KEY))
    const got = takeStoredPrefill()
    assert.deepStrictEqual(got, { url: 'https://alder-review.example/b', title: 'T', quote: 'Q' })
    assert.strictEqual(takeStoredPrefill(), null, 'cleared after one use')
    storePrefill({ url: 'javascript:alert(1)', title: '', quote: '' })
    assert.strictEqual(takeStoredPrefill(), null, 'stored javascript: url is rejected')
  } finally {
    Reflect.deleteProperty(globalThis, 'sessionStorage')
  }
})

test('bookmarklet source is a javascript: URL targeting the app with capped params', () => {
  assert.ok(BOOKMARKLET.startsWith('javascript:(function(){'))
  assert.ok(BOOKMARKLET.includes('https://www.snippetmate.com/?u='))
  assert.ok(BOOKMARKLET.includes('window.getSelection()'))
  assert.ok(BOOKMARKLET.includes(`slice(0,${PREFILL_LIMITS.quote})`))
})
