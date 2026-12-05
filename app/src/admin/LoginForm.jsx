import { useRef, useState } from 'react'
import { adminDashboard, validateAdminDestination } from '../../shared/admin-paths.js'
import { requestAdmin } from './api.js'

const formatNumber = new Intl.NumberFormat('fa-IR')

function loginErrorMessage(error) {
  if (error.code === 'invalid_credentials') return 'نام کاربری یا رمز عبور صحیح نیست.'
  if (error.status === 429) {
    if (error.retryAfter < 60) return 'لطفاً چند لحظه صبر کنید و دوباره تلاش کنید.'
    return 'تعداد تلاش‌های ورود زیاد است. حدود ' + formatNumber.format(Math.ceil(error.retryAfter / 60)) + ' دقیقهٔ دیگر دوباره تلاش کنید.'
  }
  if (error.code === 'invalid_input') return 'نام کاربری و رمز عبور را بررسی کنید.'
  if (error.code === 'csrf_rejected') return 'فرصت ارسال فرم به پایان رسیده است. دوباره تلاش کنید.'
  if (error.status === 503) return 'ورود در حال حاضر در دسترس نیست. کمی بعد دوباره تلاش کنید.'
  return 'ارتباط با سرور برقرار نشد. دوباره تلاش کنید.'
}

export function LoginForm({ verify }) {
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const [expired] = useState(() => new URLSearchParams(window.location.search).get('expired') === '1')
  const sending = useRef(false)
  const usernameField = useRef(null)
  const passwordField = useRef(null)

  async function submit(event) {
    event.preventDefault()
    if (sending.current) return
    const form = new FormData(event.currentTarget)
    const username = form.get('username').trim()
    const password = form.get('password')
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}$/.test(username)) {
      setError({ field: 'username', text: 'نام کاربری را با حروف یا اعداد لاتین وارد کنید.' })
      return usernameField.current.focus()
    }
    if (!password) {
      setError({ field: 'password', text: 'رمز عبور را وارد کنید.' })
      return passwordField.current.focus()
    }

    sending.current = true
    setError(null)
    setPending(true)
    try {
      const { csrfToken } = await requestAdmin('/auth/csrf')
      const next = new URLSearchParams(window.location.search).get('next')
      const result = await requestAdmin('/auth/login', {
        method: 'POST', csrfToken,
        body: { username, password, remember: form.has('remember'), next: next ?? undefined },
      })
      window.location.replace(validateAdminDestination(result.redirectTo) ?? adminDashboard)
    } catch (requestError) {
      if (requestError.code === 'already_authenticated') await verify()
      else setError({ text: loginErrorMessage(requestError) })
    } finally {
      if (passwordField.current) passwordField.current.value = ''
      sending.current = false
      setPending(false)
      setVisible(false)
    }
  }

  function clearError(field) {
    if (error && (!error.field || error.field === field)) setError(null)
  }

  return (
    <>
      <h1>ورود به پنل مدیریت</h1>
      <p className="admin-intro">با حساب مدیریتی صفا وارد شوید.</p>
      {expired && <p className="admin-notice" role="status">نشست شما پایان یافته است. دوباره وارد شوید.</p>}
      <form method="post" onSubmit={submit} className="admin-form" noValidate>
        <div className="admin-field">
          <label htmlFor="admin-username">نام کاربری</label>
          <input
            type="text" id="admin-username" name="username" autoComplete="username"
            dir="ltr" required maxLength={64} spellCheck={false} autoCapitalize="none"
            ref={usernameField} readOnly={pending} onChange={() => clearError('username')}
            aria-invalid={error?.field === 'username' || undefined}
            aria-describedby={error?.field === 'username' ? 'admin-form-error' : undefined}
          />
        </div>
        <div className="admin-field">
          <label htmlFor="admin-password">رمز عبور</label>
          <div className="admin-password">
            <input
              type={visible ? 'text' : 'password'} id="admin-password" name="password"
              autoComplete="current-password" dir="ltr" required spellCheck={false} autoCapitalize="none"
              ref={passwordField} readOnly={pending} onChange={() => clearError('password')}
              aria-invalid={error?.field === 'password' || undefined}
              aria-describedby={error?.field === 'password' ? 'admin-form-error' : undefined}
            />
            <button
              type="button" className="admin-password-toggle" aria-controls="admin-password"
              aria-label={visible ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'}
              disabled={pending} onClick={() => setVisible(value => !value)}
            >
              {visible ? 'پنهان کردن' : 'نمایش'}
            </button>
          </div>
        </div>
        <label className="admin-remember">
          <input type="checkbox" name="remember" disabled={pending} />
          <span>مرا به خاطر بسپار</span>
        </label>
        {error && <p id="admin-form-error" className="admin-error" role="alert">{error.text}</p>}
        <button type="submit" className="admin-primary" aria-disabled={pending} disabled={pending}>
          {pending ? 'در حال ورود…' : 'ورود به پنل'}
        </button>
        <span className="admin-sr-only" role="status">{pending ? 'در حال بررسی اطلاعات ورود' : ''}</span>
      </form>
    </>
  )
}
