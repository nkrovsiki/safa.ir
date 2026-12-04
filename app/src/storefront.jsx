import { useRef, useState } from 'react'
import { navigation } from './homeContent.js'

const iconPaths = {
  left: <path d="M20 12H4m6-6-6 6 6 6" />,
  up: <path d="M12 20V4m-6 6 6-6 6 6" />,
  menu: <path d="M4 8h16M4 16h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
}

export function Icon({ name }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
      {iconPaths[name]}
    </svg>
  )
}

export function Ornament({ className }) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M24 2c0 12-10 22-22 22 12 0 22 10 22 22 0-12 10-22 22-22C34 24 24 14 24 2Z" />
      <path d="M12 12c6 6 18 6 24 0-6 6-6 18 0 24-6-6-18-6-24 0 6-6 6-18 0-24Z" />
      <path d="m24 20 4 4-4 4-4-4Z" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function ActionLink({ children, href, inverse = false }) {
  return (
    <a href={href} className={inverse ? 'action-link action-link--gold' : 'action-link'}>
      {children}<Icon name="left" />
    </a>
  )
}

export function TextLink({ children, href }) {
  return <a href={href} className="text-link">{children}<Icon name="left" /></a>
}

export function Photo({ name, alt, sizes, width = 508, height = 508, eager = false, className }) {
  const src = `/media/${name}.webp`

  return (
    <img
      className={className}
      src={src}
      srcSet={sizes ? `/media/${name}-small.webp 640w, ${src} ${width}w` : undefined}
      sizes={sizes}
      width={width}
      height={height}
      alt={alt}
      decoding="async"
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
    />
  )
}

function BrandLink() {
  return (
    <a className="brand" href="#top" aria-label="صفا، ابتدای صفحه">
      <img src="/brand/safa-mark.png" width="64" height="64" alt="" />
      <span className="brand__name" lang="en" dir="ltr">SAFA<span>.IR</span></span>
    </a>
  )
}

function NavigationLinks({ onNavigate }) {
  return (
    <ul>
      {navigation.map(({ href, label }) => (
        <li key={href}><a href={href} onClick={onNavigate}>{label}</a></li>
      ))}
    </ul>
  )
}

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef(null)

  function handleEscape(event) {
    if (event.key === 'Escape' && menuOpen) {
      setMenuOpen(false)
      menuButton.current.focus()
    }
  }

  return (
    <header id="top" className="site-header" tabIndex={-1} onKeyDown={handleEscape}>
      <div className="shell header-inner">
        <BrandLink />
        <nav className="desktop-nav" aria-label="پیمایش اصلی"><NavigationLinks /></nav>
        <a className="header-action" href="#collections">کشف مجموعه<Icon name="left" /></a>
        <button
          ref={menuButton}
          className="menu-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span>{menuOpen ? 'بستن منو' : 'منو'}</span>
          <Icon name={menuOpen ? 'close' : 'menu'} />
        </button>
      </div>
      <nav id="mobile-menu" className="mobile-nav" aria-label="پیمایش اصلی" hidden={!menuOpen}>
        <div className="shell"><NavigationLinks onNavigate={() => setMenuOpen(false)} /></div>
      </nav>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-main">
          <div className="footer-identity">
            <BrandLink />
            <p>صفا، برای به اشتراک گذاشتن طعم‌های تبریز.</p>
          </div>
          <nav aria-label="پیوندهای پایین صفحه"><NavigationLinks /></nav>
        </div>
        <div className="footer-bottom">
          <small>تصاویر این صفحه مفهومی‌اند.</small>
          <a href="#top">بازگشت به بالا<Icon name="up" /></a>
        </div>
      </div>
    </footer>
  )
}
