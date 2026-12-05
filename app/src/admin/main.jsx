import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { adminDashboard } from '../../shared/admin-paths.js'
import { requestAdmin } from './api.js'
import { LoginForm } from './LoginForm.jsx'
import { isDashboardPage, isLoginPage, useAdminSession } from './useAdminSession.js'
import '../styles.css'
import './admin.css'

function AdminLayout({ children, protectedView }) {
  return (
    <div className="admin-layout">
      <header className="admin-header">
        <a className="admin-brand" href="/" aria-label="صفا، صفحهٔ اصلی">
          <img src="/brand/safa-mark.png" width="52" height="52" alt="" />
          <span dir="ltr" lang="en">Safa.ir</span>
        </a>
        <a href="/" className="admin-store-link">بازگشت به فروشگاه</a>
      </header>
      <main className="admin-main">
        <div className="admin-content" data-protected={protectedView || undefined}>
          {children}
        </div>
        <div className="admin-art" aria-hidden="true" />
      </main>
    </div>
  )
}

function Dashboard({ session, clearSession, verify }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const leaving = useRef(false)

  async function logout() {
    if (leaving.current) return
    leaving.current = true
    setPending(true)
    setError(false)
    try {
      await requestAdmin('/auth/logout', { method: 'POST', csrfToken: session.csrfToken })
      clearSession()
    } catch (requestError) {
      if (requestError.status === 401) clearSession()
      else {
        setError(true)
        if (requestError.status === 403) await verify()
      }
    } finally {
      leaving.current = false
      setPending(false)
    }
  }

  return (
    <>
      <h1>پنل مدیریت صفا</h1>
      <p className="admin-intro">به پنل مدیریت خوش آمدید.</p>
      <dl className="admin-account">
        <dt>نام کاربری مدیر</dt>
        <dd><bdi dir="ltr">{session.admin.username}</bdi></dd>
      </dl>
      {error && <p className="admin-error" role="alert">خروج از حساب تأیید نشد. دوباره تلاش کنید.</p>}
      <button className="admin-secondary" type="button" disabled={pending} onClick={logout}>
        {pending ? 'در حال خروج…' : 'خروج از حساب'}
      </button>
      <span className="admin-sr-only" role="status">{pending ? 'در حال پایان دادن به نشست' : ''}</span>
    </>
  )
}

function AdminApp() {
  const { state, verify, clearSession } = useAdminSession()

  useEffect(() => {
    document.title = isLoginPage ? 'ورود به پنل مدیریت | صفا' : 'پنل مدیریت | صفا'
  }, [])

  let content
  if (state.kind === 'unauthenticated') {
    content = <LoginForm verify={verify} />
  } else if (state.kind === 'authenticated') {
    content = isDashboardPage ? <Dashboard session={state.session} clearSession={clearSession} verify={verify} /> : (
      <>
        <h1>صفحه پیدا نشد</h1>
        <p className="admin-intro">این نشانی در پنل مدیریت وجود ندارد.</p>
        <a href={adminDashboard} className="admin-secondary">بازگشت به پیشخوان</a>
      </>
    )
  } else if (state.kind === 'error') {
    content = (
      <>
        <h1>ورود به پنل مدیریت</h1>
        <p className="admin-error" role="alert">
          {state.unavailable ? 'پنل مدیریت در حال حاضر در دسترس نیست.' : 'بررسی نشست انجام نشد. اتصال را بررسی کنید.'}
        </p>
        <button type="button" className="admin-secondary" onClick={() => verify(true)}>تلاش دوباره</button>
      </>
    )
  } else {
    content = (
      <div className="admin-loading" role="status">
        <p>در حال بررسی نشست…</p>
        <span aria-hidden="true" />
      </div>
    )
  }
  return <AdminLayout protectedView={state.kind === 'authenticated'}>{content}</AdminLayout>
}

createRoot(document.getElementById('root')).render(<AdminApp />)
