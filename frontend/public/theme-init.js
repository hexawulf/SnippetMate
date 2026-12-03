// Applies the saved (or preferred) theme before first paint. External file on
// purpose: the CSP script-src is 'self', so no inline-script hash is needed.
;(function () {
  var t = null
  try {
    t = localStorage.getItem('snippetmate-theme')
  } catch {
    // no localStorage (private mode): fall through to the media query
  }
  if (t !== 'light' && t !== 'dark') {
    t =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
  }
  document.documentElement.setAttribute('data-bs-theme', t)
})()
