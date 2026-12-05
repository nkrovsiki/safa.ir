import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { adminDashboard, adminLogin, adminLoginUrl } from '../../shared/admin-paths.js'
import { requestAdmin } from './api.js'

const path = window.location.pathname.replace(/\/$/, '').toLowerCase()
export const isLoginPage = path === adminLogin
export const isDashboardPage = path === adminDashboard

function moveToLogin(expired) {
  const url = new URL(adminLoginUrl(window.location.pathname + window.location.search), window.location.origin)
  if (expired) url.searchParams.set('expired', '1')
  window.location.replace(url.pathname + url.search)
}

export function useAdminSession() {
  const [state, setState] = useState({ kind: 'loading' })
  const wasAuthenticated = useRef(false)
  const request = useRef(null)

  const verify = useCallback((initial = false) => {
    if (request.current) return request.current.promise
    const controller = new AbortController()
    const pending = { controller }
    request.current = pending
    setState(current => current.kind === 'error' ? { kind: 'loading' } : current)

    pending.promise = (async () => {
      try {
        const session = await requestAdmin(initial && isDashboardPage ? '/dashboard' : '/auth/session', {
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        if (!session?.admin?.username || !session.csrfToken || !Number.isFinite(session.expiresIn)) {
          throw new Error('Unexpected session response')
        }
        wasAuthenticated.current = true
        if (isLoginPage || path === '/admin') return window.location.replace(adminDashboard)
        setState({ kind: 'authenticated', session })
      } catch (error) {
        if (controller.signal.aborted) return
        if (error.status === 401) {
          if (isLoginPage) setState({ kind: 'unauthenticated' })
          else {
            setState({ kind: 'expired' })
            moveToLogin(wasAuthenticated.current)
          }
        } else {
          setState({ kind: 'error', unavailable: error.status === 503 })
        }
      } finally {
        if (request.current === pending) request.current = null
      }
    })()
    return pending.promise
  }, [])

  useEffect(() => {
    verify(true)
    const suspend = () => {
      document.documentElement.dataset.adminSuspended = 'true'
    }
    const resume = () => {
      if (document.visibilityState === 'visible') verify()
      else suspend()
    }
    const restore = event => { if (event.persisted) resume() }

    window.addEventListener('focus', resume)
    window.addEventListener('pageshow', restore)
    window.addEventListener('pagehide', suspend)
    document.addEventListener('visibilitychange', resume)
    return () => {
      request.current?.controller.abort()
      request.current = null
      window.removeEventListener('focus', resume)
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('pagehide', suspend)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [verify])

  useLayoutEffect(() => {
    if (document.visibilityState === 'visible') delete document.documentElement.dataset.adminSuspended
  }, [state])

  useEffect(() => {
    if (state.kind !== 'authenticated') return
    const timer = setTimeout(() => {
      document.documentElement.dataset.adminSuspended = 'true'
      verify()
    }, state.session.expiresIn + 200)
    return () => clearTimeout(timer)
  }, [state, verify])

  function clearSession() {
    document.documentElement.dataset.adminSuspended = 'true'
    request.current?.controller.abort()
    request.current = null
    setState({ kind: 'expired' })
    window.location.replace(adminLogin)
  }
  return { state, verify, clearSession }
}
