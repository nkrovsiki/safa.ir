import { fileURLToPath } from 'node:url'
import express from 'express'
import { join, posix } from 'node:path'
import { isAdminPath } from '../shared/admin-paths.js'
import { configureAdmin, defaultHost } from './auth/config.js'
import { createAdminRoutes } from './auth/router.js'
import { securityLogger } from './auth/request-security.js'

const defaultDist = fileURLToPath(new URL('../../dist/', import.meta.url))

export function createApp({
  dist = defaultDist, env = process.env, host = defaultHost, viteProxy = false,
  now = Date.now, log = event => console.info(JSON.stringify(event)), environmentError, isCurrent,
} = {}) {
  const app = express()
  app.disable('x-powered-by')
  app.get('/api/health', (_request, response) => response.json({ status: 'ok' }))

  const admin = createAdminRoutes({
    config: configureAdmin({ env, host, environmentError, isCurrent }), now,
    log: securityLogger(log, now), viteProxy, html: join(dist, 'admin', 'index.html'),
  })
  app.use('/api/admin', admin.api)
  app.use('/admin', admin.pages)

  const storefront = express.static(dist)
  app.use((request, response, next) => {
    // Static files must not serve an alternate spelling of the admin HTML entry.
    try {
      const path = decodeURIComponent(request.path).replaceAll('\\', '/')
      if (isAdminPath(posix.normalize(path))) return response.status(404).end()
    } catch {
      return response.status(400).end()
    }
    return storefront(request, response, next)
  })
  return app
}
