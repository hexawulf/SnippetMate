export const THEME_STORAGE_KEY = 'snippetmate-theme'

/** @param {{ getItem?: (key: string) => string | null }} [storage] */
export function readStoredTheme(storage = globalThis.localStorage) {
  try {
    const value = storage?.getItem?.(THEME_STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

/**
 * @param {{ storage?: { getItem?: (key: string) => string | null }, matchMedia?: (query: string) => { matches: boolean } }} [options]
 */
export function resolveInitialTheme({
  storage = globalThis.localStorage,
  matchMedia = globalThis.matchMedia
} = {}) {
  const stored = readStoredTheme(storage)
  if (stored) return stored
  try {
    return matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

/**
 * @param {string} theme
 * @param {{ root?: { setAttribute?: (name: string, value: string) => void }, storage?: { setItem?: (key: string, value: string) => void } }} [options]
 */
export function applyTheme(
  theme,
  { root = globalThis.document?.documentElement, storage = globalThis.localStorage } = {}
) {
  const next = theme === 'dark' ? 'dark' : 'light'
  root?.setAttribute?.('data-bs-theme', next)
  try {
    storage?.setItem?.(THEME_STORAGE_KEY, next)
  } catch {
    // storage unavailable (private mode): fall back to the OS preference
  }
  return next
}
