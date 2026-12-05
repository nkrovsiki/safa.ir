import { randomBytes } from 'node:crypto'
import session from 'express-session'

export const cookieName = 'safa.admin.sid'
export const minute = 60_000
export const idleDuration = 30 * minute
const ordinaryDuration = 8 * 60 * minute
const rememberedDuration = 7 * 24 * 60 * minute
const preLoginDuration = 10 * minute

const cookie = { httpOnly: true, sameSite: 'strict', path: '/' }

export function randomToken() {
  return randomBytes(32).toString('base64url')
}

class BoundedSessionStore extends session.Store {
  #records = new Map()
  #saved = new WeakSet()
  #anonymous = 0
  #authenticated = 0
  #sweepAfter = 0

  constructor(now, log) {
    super()
    this.now = now
    this.log = log
  }

  get(id, callback) {
    const entry = this.#find(id)
    if (!entry) return callback(null, null)
    const data = JSON.parse(entry.data)
    data.idleExpiresAt = entry.idleExpiresAt
    callback(null, data)
  }

  set(id, value, callback) {
    // express-session also saves a regenerated session when it ends the response.
    // The second call must be harmless, even if the record was already revoked.
    if (this.#saved.has(value)) return callback()
    const now = this.now()
    if (now >= this.#sweepAfter) {
      for (const key of this.#records.keys()) this.#find(key, false)
      this.#sweepAfter = now + minute
    }
    const authenticated = Boolean(value.principal)
    const existing = this.#find(id)
    const full = authenticated ? this.#authenticated >= 64 : this.#anonymous >= 128
    if (existing || full) {
      return callback(Object.assign(new Error('session store unavailable'), { type: 'session.capacity' }))
    }
    this.#records.set(id, {
      data: JSON.stringify(value),
      absoluteExpiresAt: value.absoluteExpiresAt,
      idleExpiresAt: value.idleExpiresAt,
      authenticated,
    })
    this.#saved.add(value)
    if (authenticated) this.#authenticated++
    else this.#anonymous++
    callback()
  }

  destroy(id, callback) {
    const entry = this.#records.get(id)
    if (entry) {
      if (entry.authenticated) this.#authenticated--
      else this.#anonymous--
      this.#records.delete(id)
    }
    callback?.()
  }

  active(id) {
    return Boolean(this.#find(id))
  }

  recordActivity(id) {
    const entry = this.#find(id)
    if (entry?.idleExpiresAt !== undefined) entry.idleExpiresAt = this.now() + idleDuration
    return entry?.idleExpiresAt
  }

  #find(id, reportExpiry = true) {
    const entry = this.#records.get(id)
    if (!entry) return null
    if (this.now() < Math.min(entry.absoluteExpiresAt, entry.idleExpiresAt ?? Infinity)) return entry
    this.destroy(id)
    if (reportExpiry && entry.authenticated) this.log('session_expired')
    return null
  }
}

export function createSessions({ secret, now, log }) {
  const store = new BoundedSessionStore(now, log)
  const middleware = session({
    name: cookieName,
    secret,
    store,
    genid: randomToken,
    resave: false,
    saveUninitialized: false,
    rolling: false,
    cookie: { ...cookie, secure: 'auto' },
  })
  return { middleware, store }
}

function runSessionMethod(current, method) {
  return new Promise((resolve, reject) => {
    current[method](error => error ? reject(error) : resolve())
  })
}

async function saveNewSession(request) {
  try {
    await runSessionMethod(request.session, 'save')
  } catch (error) {
    await runSessionMethod(request.session, 'destroy')
    throw error
  }
}

export async function ensureCsrf(request, now) {
  if (!request.session.csrfToken) {
    request.session.csrfToken = randomToken()
    request.session.absoluteExpiresAt = now + preLoginDuration
    await saveNewSession(request)
  }
  return request.session.csrfToken
}

export async function startAdminSession(request, principal, remember, now) {
  await runSessionMethod(request.session, 'regenerate')
  const duration = remember ? rememberedDuration : ordinaryDuration
  Object.assign(request.session, {
    principal,
    csrfToken: randomToken(),
    absoluteExpiresAt: now + duration,
    idleExpiresAt: remember ? undefined : now + idleDuration,
  })
  if (remember) request.session.cookie.maxAge = duration
  await saveNewSession(request)
}

export async function endAdminSession(request, response) {
  await runSessionMethod(request.session, 'destroy')
  response.clearCookie(cookieName, { ...cookie, secure: request.secure })
}
