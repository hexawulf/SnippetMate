import { test } from 'node:test'
import assert from 'node:assert'
import {
  snippetToMarkdown,
  snippetToMarkdownQuote,
  snippetToCitation,
  citationLine,
  quoteBlock,
  formatDate
} from './markdown.js'

const newsClip = {
  id: 7,
  title: 'Harbour tolls to rise',
  content: 'The council voted 9–4 to raise tolls\nfrom March.',
  note: 'Ask Mira about the exemption.',
  source_url: 'https://meridian-gazette.example/harbour-tolls',
  publication: 'The Meridian Gazette',
  author: 'Ada Lindqvist',
  published_at: '2026-11-30',
  tags: ['city', 'tolls']
}

test('quoteBlock prefixes every line with "> "', () => {
  assert.strictEqual(quoteBlock('a\nb'), '> a\n> b')
  assert.strictEqual(quoteBlock(''), '> ')
})

test('citationLine joins publication, author and date with middots', () => {
  assert.strictEqual(
    citationLine(newsClip),
    '— The Meridian Gazette · Ada Lindqvist · 2026-11-30 · [source](https://meridian-gazette.example/harbour-tolls)'
  )
  assert.strictEqual(citationLine({ publication: 'Harbor Light Post' }), '— Harbor Light Post')
  assert.strictEqual(citationLine({}), '')
})

test('formatDate keeps YYYY-MM-DD and truncates timestamps', () => {
  assert.strictEqual(formatDate('2026-11-30'), '2026-11-30')
  assert.strictEqual(formatDate('2026-11-30T08:00:00.000Z'), '2026-11-30')
  assert.strictEqual(formatDate(''), '')
  assert.strictEqual(formatDate(null), '')
})

test('snippetToMarkdown renders passage as blockquote, then citation, then note', () => {
  const md = snippetToMarkdown(newsClip)
  assert.ok(md.includes('# Harbour tolls to rise'))
  assert.ok(md.includes('> The council voted 9–4 to raise tolls\n> from March.'))
  assert.ok(
    md.includes(
      '— The Meridian Gazette · Ada Lindqvist · 2026-11-30 · [source](https://meridian-gazette.example/harbour-tolls)'
    )
  )
  assert.ok(md.includes('**Note:** Ask Mira about the exemption.'))
  assert.ok(md.includes('Tags: #city #tolls'))
  // blockquote comes before the citation
  assert.ok(md.indexOf('> The council') < md.indexOf('— The Meridian Gazette'))
})

test('snippetToMarkdown works for a plain code snippet without news fields', () => {
  const md = snippetToMarkdown({ id: 1, title: 'debounce', content: 'const x = 1', tags: ['js'] })
  assert.ok(md.includes('> const x = 1'))
  assert.ok(!md.includes('—'))
  assert.ok(!md.includes('**Note:**'))
})

test('snippetToMarkdownQuote is clipboard-ready passage + citation + note', () => {
  const q = snippetToMarkdownQuote(newsClip)
  assert.strictEqual(
    q,
    '> The council voted 9–4 to raise tolls\n> from March.\n\n— The Meridian Gazette · Ada Lindqvist · 2026-11-30 · [source](https://meridian-gazette.example/harbour-tolls)\n\n**Note:** Ask Mira about the exemption.'
  )
})

test('snippetToCitation is the plain citation text', () => {
  assert.strictEqual(
    snippetToCitation(newsClip),
    'The Meridian Gazette · Ada Lindqvist · 2026-11-30 · https://meridian-gazette.example/harbour-tolls'
  )
  assert.strictEqual(snippetToCitation({ publication: 'Harbor Light Post' }), 'Harbor Light Post')
})
