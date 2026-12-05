export class AdminApiError extends Error {
  constructor(status, code, retryAfter) {
    super('Admin request failed')
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

export async function requestAdmin(path, { csrfToken, body, method = 'GET', signal } = {}) {
  const headers = { Accept: 'application/json' }
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken
  if (body) headers['Content-Type'] = 'application/json'
  const response = await fetch('/api/admin' + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined, signal,
    mode: 'same-origin', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new AdminApiError(response.status, data.code, Number(response.headers.get('Retry-After') ?? 0))
  }
  return response.status === 204 ? null : response.json()
}
