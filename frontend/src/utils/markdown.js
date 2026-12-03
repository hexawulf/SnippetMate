/**
 * One citation line: "— Publication · Author · 2026-11-30", with the source
 * URL appended as a Markdown link when present. Missing parts are omitted.
 */
export function citationLine(snippet) {
  const parts = [snippet.publication, snippet.author, formatDate(snippet.published_at)].filter(
    Boolean
  )
  let line = parts.length ? `— ${parts.join(' · ')}` : ''
  if (snippet.source_url) {
    line += line ? ' · ' : '— '
    line += `[source](${snippet.source_url})`
  }
  return line
}

/** YYYY-MM-DD (or an ISO timestamp) rendered as YYYY-MM-DD; anything else verbatim. */
export function formatDate(value) {
  if (!value) return ''
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : String(value)
}

/** The passage as a Markdown blockquote (one "> " per line). */
export function quoteBlock(content) {
  return String(content ?? '')
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')
}

export function snippetToMarkdown(snippet) {
  let md = ''

  const title = snippet.title ? snippet.title : 'Untitled snippet'
  md += `# ${title}\n\n`

  md += `${quoteBlock(snippet.content)}\n\n`

  const citation = citationLine(snippet)
  if (citation) {
    md += `${citation}\n\n`
  }

  if (snippet.note) {
    md += `**Note:** ${snippet.note}\n\n`
  }

  if (snippet.tags && snippet.tags.length > 0) {
    md += `Tags: ${snippet.tags.map((t) => '#' + t).join(' ')}\n\n`
  }

  md += '_Exported from SnippetMate_\n'

  return md
}

/** "Copy as Markdown quote": passage + citation + note, ready for the clipboard. */
export function snippetToMarkdownQuote(snippet) {
  const parts = [quoteBlock(snippet.content)]
  const citation = citationLine(snippet)
  if (citation) parts.push(citation)
  if (snippet.note) parts.push(`**Note:** ${snippet.note}`)
  return parts.join('\n\n')
}

/** "Copy citation": plain-text citation line without the em dash prefix. */
export function snippetToCitation(snippet) {
  const parts = [snippet.publication, snippet.author, formatDate(snippet.published_at)].filter(
    Boolean
  )
  if (snippet.source_url) parts.push(snippet.source_url)
  return parts.join(' · ')
}

export function generateFilename(snippet) {
  if (snippet.title) {
    // lowercase, non-alphanumeric runs collapsed to single hyphens, trimmed
    let slug = snippet.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')

    if (slug) {
      return `${slug}.md`
    }
  }
  return `snippet-${snippet.id}.md`
}

export function downloadFile(content, filename, mimeType = 'text/markdown') {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
