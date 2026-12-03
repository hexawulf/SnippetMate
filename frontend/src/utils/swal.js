import Swal from 'sweetalert2'

const ACCENT_COLOR = '#0f766e'

/**
 * @param {string | import('sweetalert2').SweetAlertOptions} optionsOrTitle
 * @param {string} [text]
 * @param {import('sweetalert2').SweetAlertIcon} [icon]
 */
export function fireDialog(optionsOrTitle, text, icon) {
  const dark = document.documentElement.getAttribute('data-bs-theme') === 'dark'
  /** @type {import('sweetalert2').SweetAlertOptions} */
  const base = {
    confirmButtonColor: ACCENT_COLOR,
    theme: dark ? 'dark' : 'light',
    ...(dark ? { background: '#1e293b', color: '#f8fafc', cancelButtonColor: '#475569' } : {})
  }
  if (typeof optionsOrTitle === 'string') {
    return Swal.fire(
      /** @type {import('sweetalert2').SweetAlertOptions} */ ({
        ...base,
        title: optionsOrTitle,
        text,
        icon
      })
    )
  }
  return Swal.fire(
    /** @type {import('sweetalert2').SweetAlertOptions} */ ({ ...base, ...optionsOrTitle })
  )
}
