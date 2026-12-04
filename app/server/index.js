import { fileURLToPath } from 'node:url'
import express from 'express'

const app = express()
const host = process.env.HOST ?? '127.0.0.1'
const port = Number(process.env.PORT ?? 3000)
const dist = fileURLToPath(new URL('../../dist/', import.meta.url))

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

app.use(express.static(dist))

app.listen(port, host, () => {
  console.log(`safa.ir server running at http://${host}:${port}`)
})
