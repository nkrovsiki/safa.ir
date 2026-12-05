import { createApp } from './app.js'
import { defaultHost, readAdminEnvironment } from './auth/config.js'

const host = process.env.HOST ?? defaultHost
const port = Number(process.env.PORT ?? 3000)
const app = createApp({
  ...await readAdminEnvironment(process.env),
  host,
  viteProxy: process.argv.includes('--vite-proxy'),
})

const server = app.listen({ port, host }, () => {
  console.log(`safa.ir server running at http://${host}:${port}`)
})
server.headersTimeout = 15_000
server.requestTimeout = 20_000
