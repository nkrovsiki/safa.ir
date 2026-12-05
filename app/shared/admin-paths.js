export const adminLogin = '/admin/login'
export const adminDashboard = '/admin/dashboard'

export function isAdminPath(path) {
  return /^\/admin(?:\/|$)/i.test(path)
}

export function validateAdminDestination(destination) {
  if (typeof destination !== 'string' || destination.length > 1024) return null

  const separator = destination.indexOf('?')
  const path = separator === -1 ? destination : destination.slice(0, separator)
  if (!/^\/admin(?:\/[a-zA-Z0-9_-]+)+$/.test(path) || path.toLowerCase() === adminLogin) return null
  if (separator === -1) return path

  const query = new URLSearchParams()
  try {
    for (const pair of destination.slice(separator + 1).split('&')) {
      const [key, encoded, extra] = pair.split('=')
      if (!/^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/.test(key) || encoded === undefined || extra !== undefined) return null
      const value = decodeURIComponent(encoded.replaceAll('+', ' '))
      if (!/^[\p{L}\p{M}\p{N} _.,@-]{0,128}$/u.test(value)) return null
      query.append(key, value)
    }
  } catch {
    return null
  }
  const canonical = path + '?' + query.toString()
  return canonical.length <= 1024 ? canonical : null
}

export function adminLoginUrl(destination) {
  const next = validateAdminDestination(destination)
  return next ? adminLogin + '?next=' + encodeURIComponent(next) : adminLogin
}
