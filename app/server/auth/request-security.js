import { timingSafeEqual } from 'node:crypto'
import { adminHeaders } from '../../shared/admin-headers.js'

export function securityLogger(sink, now) {
  const lastEvent = new Map()
  return event => {
    const time = now()
    if (event !== 'login_succeeded' && event !== 'logout') {
      if (time - (lastEvent.get(event) ?? -Infinity) < 1000) return
      lastEvent.set(event, time)
    }
    sink({ area: 'admin_auth', event, at: new Date(time).toISOString() })
  }
}

export function setAdminHeaders(request, response, next) {
  response.set(adminHeaders({ https: request.secure }))
  next()
}

export function errorResponse(response, status, code) {
  return response.status(status).json({ code })
}

export function requireLocalRequest(viteProxy, log) {
  return (request, response, next) => {
    const host = request.get('host')
    const port = request.socket.localPort
    const allowed = ['127.0.0.1:' + port, 'localhost:' + port]
    if (viteProxy) allowed.push('127.0.0.1:5173', 'localhost:5173')

    const forwarded = Object.keys(request.headers).some(name => name === 'forwarded' || name.startsWith('x-forwarded-'))
    if (request.socket.remoteAddress !== '127.0.0.1' || !allowed.includes(host) || forwarded) {
      log('local_request_rejected')
      return errorResponse(response, 403, 'forbidden')
    }
    next()
  }
}

export function checkOrigin(log) {
  return (request, response, next) => {
    const origin = request.get('origin')
    const site = request.get('sec-fetch-site')
    const expected = request.protocol + '://' + request.get('host')
    const readOnly = request.method === 'GET' || request.method === 'HEAD'
    if ((origin !== undefined && origin !== expected) || (!origin && !readOnly) ||
      (site && site !== 'same-origin' && !(readOnly && site === 'none'))) {
      log('origin_rejected')
      return errorResponse(response, 403, 'origin_rejected')
    }
    next()
  }
}

export function requireCsrf(log) {
  return (request, response, next) => {
    const supplied = request.get('x-csrf-token')
    const expected = request.session.csrfToken
    if (expected && supplied && /^[A-Za-z0-9_-]{43}$/.test(supplied) &&
      timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) return next()

    log('csrf_rejected')
    return errorResponse(response, 403, 'csrf_rejected')
  }
}

export function rateLimited(response, retry, log) {
  log('rate_limited')
  response.set('Retry-After', String(Math.ceil(retry / 1000)))
  return errorResponse(response, 429, 'rate_limited')
}
