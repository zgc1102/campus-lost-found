const KEY = 'sg:returnView'

export function rememberReturn(view) {
  try {
    sessionStorage.setItem(KEY, view || 'home')
  } catch (_) {}
}

export function takeReturn(fallback = 'home') {
  try {
    const view = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    return view || fallback
  } catch (_) {
    return fallback
  }
}
