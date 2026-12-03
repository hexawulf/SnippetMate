// Prefill from the bookmarklet / Web Share Target. Query params:
//   bookmarklet: ?u=<url>&t=<title>&q=<selected text>
//   share target: ?url=<url>&title=<title>&text=<text>
// Values are length-capped here AND validated server-side on save; they are
// rendered through Vue interpolation only (never v-html). Prefill never saves
// by itself — the user must press Save.
import { isHttpUrl } from './safety.js'

export const PREFILL_KEY = 'snippetmate-prefill'
export const PREFILL_LIMITS = { url: 2000, title: 500, quote: 20000 }

/**
 * Parse a query string into a prefill object, or null when there is nothing
 * usable. The URL must be absolute http/https (a crafted link must not turn
 * into an open redirect or a javascript: source).
 * @param {string} search
 * @returns {{ url: string, title: string, quote: string } | null}
 */
export function parsePrefill(search) {
  let params
  try {
    params = new URLSearchParams(search)
  } catch {
    return null
  }
  const pick = (keys, max) => {
    for (const key of keys) {
      const value = params.get(key)
      if (value) return value.slice(0, max)
    }
    return ''
  }
  const url = pick(['u', 'url'], PREFILL_LIMITS.url)
  const title = pick(['t', 'title'], PREFILL_LIMITS.title)
  const quote = pick(['q', 'text'], PREFILL_LIMITS.quote)
  if (url && !isHttpUrl(url)) return null
  if (!url && !title && !quote) return null
  return { url, title, quote }
}

/** Keep the prefill across the Google sign-in (sessionStorage, one use). */
export function storePrefill(prefill) {
  try {
    sessionStorage.setItem(PREFILL_KEY, JSON.stringify(prefill))
  } catch {
    // storage unavailable: the user just types/pastes manually
  }
}

/** Read the stored prefill without clearing it. */
export function peekStoredPrefill() {
  try {
    const raw = sessionStorage.getItem(PREFILL_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    return {
      url: typeof parsed.url === 'string' ? parsed.url.slice(0, PREFILL_LIMITS.url) : '',
      title: typeof parsed.title === 'string' ? parsed.title.slice(0, PREFILL_LIMITS.title) : '',
      quote: typeof parsed.quote === 'string' ? parsed.quote.slice(0, PREFILL_LIMITS.quote) : ''
    }
  } catch {
    return null
  }
}

/** Read and clear the stored prefill. Returns null when absent or corrupt. */
export function takeStoredPrefill() {
  try {
    const raw = sessionStorage.getItem(PREFILL_KEY)
    sessionStorage.removeItem(PREFILL_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const url = typeof parsed.url === 'string' ? parsed.url.slice(0, PREFILL_LIMITS.url) : ''
    if (url && !isHttpUrl(url)) return null
    return {
      url,
      title: typeof parsed.title === 'string' ? parsed.title.slice(0, PREFILL_LIMITS.title) : '',
      quote: typeof parsed.quote === 'string' ? parsed.quote.slice(0, PREFILL_LIMITS.quote) : ''
    }
  } catch {
    return null
  }
}

/**
 * The bookmarklet shown in the app. Drag it to the bookmarks bar; on a reading
 * page it opens SnippetMate with the URL, title and current selection.
 */
export const BOOKMARKLET = `javascript:(function(){var u=location.href,t=document.title,q=String(window.getSelection()||'');u=u.slice(0,${PREFILL_LIMITS.url});t=t.slice(0,${PREFILL_LIMITS.title});q=q.slice(0,${PREFILL_LIMITS.quote});location.href='https://www.snippetmate.com/?u='+encodeURIComponent(u)+'&t='+encodeURIComponent(t)+'&q='+encodeURIComponent(q);})()`
