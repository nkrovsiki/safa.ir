import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { adminHeaders } from './shared/admin-headers.js'
import { isAdminPath } from './shared/admin-paths.js'

const storefrontHtml = fileURLToPath(new URL('./index.html', import.meta.url))
const adminHtml = fileURLToPath(new URL('./admin/index.html', import.meta.url))

function adminDevelopmentShell() {
  return {
    name: 'safa-admin-development-shell',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (!isAdminPath(request.url?.split('?')[0] ?? '')) return next()
        for (const [name, value] of Object.entries(adminHeaders({ development: true }))) {
          response.setHeader(name, value)
        }
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          response.statusCode = 405
          return response.end()
        }
        try {
          const source = await readFile(adminHtml, 'utf8')
          const html = await server.transformIndexHtml('/admin/index.html', source, request.url)
          response.setHeader('Content-Type', 'text/html; charset=utf-8')
          response.end(html)
        } catch (error) {
          next(error)
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [adminDevelopmentShell(), react()],
  envDir: '..',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rolldownOptions: { input: [storefrontHtml, adminHtml] },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: {
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx}', '**/.git/**',
        '**/app/server/**', '**/scripts/admin-setup.js', '**/test/**',
        '**/test-results/**', '**/.scratch/**', '**/.agents/**', '**/.codex/**',
      ],
    },
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${process.env.PORT ?? 3000}`,
        changeOrigin: false,
      },
    },
  },
})
