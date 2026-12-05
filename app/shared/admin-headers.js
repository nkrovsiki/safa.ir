export function adminHeaders({ development = false, https = false } = {}) {
  const script = development ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'"
  const style = development ? "style-src 'self' 'unsafe-inline'" : "style-src 'self'"
  const connect = development ? "connect-src 'self' ws://127.0.0.1:5173 ws://localhost:5173" : "connect-src 'self'"
  const workers = development ? "worker-src 'self' blob:" : "worker-src 'none'"

  return {
    'Cache-Control': 'no-store',
    'Content-Security-Policy': [
      "default-src 'none'", script, style, connect, workers, "img-src 'self'", "font-src 'self'",
      "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
    ].join('; '),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    ...(https ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
  }
}
