import express from 'express'
import { adminDashboard, adminLogin, adminLoginUrl, validateAdminDestination } from '../../shared/admin-paths.js'
import { createLimits } from './limits.js'
import { normalizePassword, normalizeUsername } from './password.js'
import {
  checkOrigin, errorResponse, rateLimited, requireCsrf, requireLocalRequest, setAdminHeaders,
} from './request-security.js'
import { createSessions, endAdminSession, ensureCsrf, startAdminSession } from './sessions.js'

const parseJson = express.json({ limit: '4kb', inflate: false })
const loginKeys = new Set(['username', 'password', 'remember', 'next'])

function readLogin(body) {
  if (!body || Array.isArray(body) || Object.keys(body).some(key => !loginKeys.has(key))) return null
  const username = normalizeUsername(body.username)
  const password = normalizePassword(body.password)
  if (!username || !password || typeof body.remember !== 'boolean' ||
    (body.next !== undefined && typeof body.next !== 'string')) return null
  return { username, password, remember: body.remember, next: body.next }
}

function requireJson(request, response, next) {
  if (!request.is('application/json')) return errorResponse(response, 415, 'unsupported_content_type')
  next()
}

export function createAdminRoutes({ config, now, log, viteProxy, html }) {
  const api = express.Router({ caseSensitive: true, strict: true })
  const pages = express.Router()
  const localOnly = requireLocalRequest(viteProxy, log)

  api.use(setAdminHeaders, localOnly, checkOrigin(log))
  pages.use(setAdminHeaders, localOnly)
  const shell = (response, status) => response.status(status).sendFile(html)

  if (config.issue) {
    log(config.issue)
    api.use((_request, response) => errorResponse(response, 503, 'admin_unavailable'))
    pages.get('/', (_request, response) => response.redirect(302, adminLogin))
    pages.get('/login', (_request, response) => shell(response, 200))
    pages.use((request, response) => response.redirect(302, adminLoginUrl(request.originalUrl)))
    return { api, pages }
  }

  const { credentials, secret, isCurrent } = config
  const { middleware, store } = createSessions({ secret, now, log })
  const limits = createLimits(now)
  const csrf = requireCsrf(log)

  function principal(request) {
    const candidate = request.session?.principal
    return credentials.permits(candidate) && store.active(request.sessionID) ? candidate : null
  }

  function requireAdmin(request, response, next) {
    if (!principal(request)) {
      log('admin_access_denied')
      return errorResponse(response, 401, 'session_required')
    }
    next()
  }

  function sessionStatus(request, response, recordActivity = false) {
    const { absoluteExpiresAt, csrfToken, principal: admin } = request.session
    const idleExpiresAt = recordActivity ? store.recordActivity(request.sessionID) : request.session.idleExpiresAt
    const expiresIn = Math.max(0, Math.min(absoluteExpiresAt, idleExpiresAt ?? Infinity) - now())
    return response.json({ admin: { username: admin.username }, csrfToken, expiresIn })
  }

  async function currentConfiguration(request, response, next) {
    if (await isCurrent()) return next()
    log('configuration_changed')
    return errorResponse(response, 503, 'admin_unavailable')
  }

  api.use((request, response, next) => {
    const retry = limits.request(request.socket.remoteAddress)
    return retry ? rateLimited(response, retry, log) : next()
  }, currentConfiguration, middleware)

  api.get('/auth/csrf', async (request, response) => {
    if (request.method !== 'GET') return response.set('Allow', 'GET').status(405).end()
    const csrfToken = await ensureCsrf(request, now())
    return response.json({ csrfToken })
  })

  api.get('/auth/session', requireAdmin, (request, response) => sessionStatus(request, response))

  api.post('/auth/login', csrf, requireJson, parseJson, async (request, response) => {
    if (principal(request)) return errorResponse(response, 409, 'already_authenticated')
    const input = readLogin(request.body)
    // The body has no further consumers. Keep passwords out of request logging.
    request.body = undefined
    if (!input) return errorResponse(response, 400, 'invalid_input')

    const sessionId = request.sessionID
    const attempt = limits.begin(request.socket.remoteAddress, input.username, sessionId)
    if (attempt.retry) return rateLimited(response, attempt.retry, log)

    try {
      const admin = await credentials.authenticate(input.username, input.password)
      input.password = undefined
      if (!admin) {
        log('login_failed')
        return errorResponse(response, 401, 'invalid_credentials')
      }
      if (!await isCurrent()) return errorResponse(response, 503, 'admin_unavailable')
      if (!store.active(sessionId)) return errorResponse(response, 403, 'csrf_rejected')

      const next = validateAdminDestination(input.next)
      if (input.next && !next) log('redirect_rejected')
      await startAdminSession(request, admin, input.remember, now())
      attempt.resetAccount()
      log('login_succeeded')
      return response.json({ redirectTo: next ?? adminDashboard })
    } finally {
      attempt.release()
    }
  })

  api.post('/auth/logout', requireAdmin, csrf, async (request, response) => {
    await endAdminSession(request, response)
    log('logout')
    return response.status(204).end()
  })

  // Mount future administrative endpoints below both default guards.
  api.use(requireAdmin, (request, response, next) => {
    if (request.method === 'GET' || request.method === 'HEAD') return next()
    return csrf(request, response, next)
  })
  api.get('/dashboard', (request, response) => sessionStatus(request, response, request.method === 'GET'))
  api.use((_request, response) => errorResponse(response, 404, 'not_found'))

  function adminError(error, _request, response, next) {
    if (response.headersSent) return next(error)
    if (error.type === 'entity.too.large') return errorResponse(response, 413, 'body_too_large')
    if (error.type === 'entity.parse.failed' || error.type === 'request.size.invalid') {
      return errorResponse(response, 400, 'invalid_input')
    }
    if (error.type === 'encoding.unsupported' || error.type === 'charset.unsupported') {
      return errorResponse(response, 415, 'unsupported_content_type')
    }
    log('authentication_error')
    return errorResponse(response, 503, 'admin_unavailable')
  }

  pages.use(async (request, response, next) => {
    if (await isCurrent()) return next()
    if (request.path === '/login') return shell(response, 200)
    return response.redirect(302, adminLoginUrl(request.originalUrl))
  }, middleware)
  pages.get('/', (request, response) => response.redirect(302, principal(request) ? adminDashboard : adminLogin))
  pages.get('/login', (request, response) => principal(request) ? response.redirect(302, adminDashboard) : shell(response, 200))
  pages.get('/dashboard', (request, response) => principal(request) ? shell(response, 200) :
    response.redirect(302, adminLoginUrl(request.originalUrl)))
  pages.use((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') return response.status(405).end()
    if (!principal(request)) return response.redirect(302, adminLoginUrl(request.originalUrl))
    return shell(response, 404)
  })
  pages.use(adminError)
  api.use(adminError)
  return { api, pages }
}
