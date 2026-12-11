import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Menu, X, ArrowUpRight, Search, CircleHelp, HeartHandshake, ShieldCheck, Camera, ChevronDown } from 'lucide-react'
import { useApp } from '../context'
import { firebaseConfigured } from '../services/firebase'

const campusName = import.meta.env.VITE_CAMPUS_NAME || 'PEC Chandigarh'

export function BrandMark() { return <img className="brand-mark" src="/rento-mark.svg" alt="" aria-hidden="true" /> }

export function Brand() {
  return <Link to="/" className="brand" aria-label="RENTO homepage">
    <BrandMark />
    <span className="brand-lockup"><span className="brand-name">Rento</span><span className="brand-subtitle">Student Rental Marketplace</span></span>
  </Link>
}

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const { user, openLogin, logout } = useApp()
  const navigate = useNavigate()
  return <header className="site-header">
    <div className="announcement"><span className="announcement-dot" />Built for your campus community <span className="announcement-campus">· {campusName}</span></div>
    <div className="nav-shell">
      <Brand />
      <nav className={`main-nav ${menuOpen ? 'open' : ''}`}>
        <NavLink to="/explore" onClick={() => setMenuOpen(false)}>Explore</NavLink>
        <a href="/#categories" onClick={() => setMenuOpen(false)}>Categories</a>
        <a href="/#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
      </nav>
      <div className="nav-actions">
        <button className="nav-list-link" onClick={() => { setMenuOpen(false); user ? navigate('/list-item') : openLogin() }}>List an item <ArrowUpRight size={15} /></button>
        {user ? <div className="profile-wrap">
          <button className="profile-button" onClick={() => setProfileOpen(x => !x)} aria-expanded={profileOpen}>
            {user.photoURL ? <img src={user.photoURL} alt="" /> : <span className="avatar-initial">{user.name.slice(0, 1)}</span>}<span className="profile-name">{user.name.split(' ')[0]}</span><ChevronDown size={14} />
          </button>
          {profileOpen && <div className="profile-menu">
            <Link to="/dashboard" onClick={() => setProfileOpen(false)}>My dashboard</Link>
            <Link to="/list-item" onClick={() => setProfileOpen(false)}>Create a listing</Link>
            {!firebaseConfigured && <><button onClick={() => { localStorage.setItem('rento-demo-user-v1', 'demo-aanya'); window.dispatchEvent(new Event('rento-auth-change')); setProfileOpen(false) }}>Switch to Aanya · owner demo</button><button onClick={() => { localStorage.setItem('rento-demo-user-v1', 'demo-kabir'); window.dispatchEvent(new Event('rento-auth-change')); setProfileOpen(false) }}>Switch to Kabir · renter demo</button></>}
            <button className="menu-signout" onClick={() => { void logout(); setProfileOpen(false) }}>Sign out</button>
          </div>}
        </div> : <button className="nav-signin" onClick={openLogin}>Sign in</button>}
        <button className="mobile-menu-button" onClick={() => setMenuOpen(x => !x)} aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}>{menuOpen ? <X /> : <Menu />}</button>
      </div>
    </div>
  </header>
}

export function Footer() {
  return <footer className="site-footer">
    <div className="footer-main"><div className="footer-brand-block"><Brand /><p>Good stuff should get more than one life.</p><span className="footer-campus"><i /> {campusName} · campus prototype</span></div>
      <div className="footer-column"><h4>Explore</h4><Link to="/explore">Browse everything</Link><Link to="/explore?category=Academic%20Essentials">Academic essentials</Link><Link to="/list-item">List an item</Link></div>
      <div className="footer-column"><h4>About RENTO</h4><a href="/#how-it-works">How it works</a><Link to="/safety">Safety guidelines</Link><Link to="/feedback">Share feedback</Link></div>
      <div className="footer-note"><div className="footer-note-icon"><HeartHandshake size={18} /></div><strong>Made for the campus community.</strong><span>Borrow thoughtfully. Return it ready for the next person.</span></div>
    </div>
    <div className="footer-bottom"><span>© 2026 RENTO · A student prototype</span><span><Link to="/safety">Community guidelines</Link><a href="mailto:hello@rento.example">Contact support</a></span></div>
  </footer>
}

export function SiteLayout({ children }: { children: React.ReactNode }) {
  return <><Header /><main>{children}</main><Footer /></>
}

export function SignInModal() {
  const { loginOpen, closeLogin, loginDemo, loginGoogle } = useApp()
  const [busy, setBusy] = useState(false)
  if (!loginOpen) return null
  const googleLogin = async () => { setBusy(true); try { await loginGoogle() } catch { /* toast is shown by the app context */ } finally { setBusy(false) } }
  return <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) closeLogin() }}>
    <section className="login-modal" role="dialog" aria-modal="true" aria-labelledby="login-heading">
      <button className="modal-close icon-button" onClick={closeLogin} aria-label="Close sign-in"><X size={20} /></button>
      <div className="login-mark"><BrandMark /></div>
      <span className="eyebrow">YOUR CAMPUS, SHARING MORE</span><h2 id="login-heading">One account.<br /><em>Both sides.</em></h2>
      <p>Save your favourites, send a request, or list something you own. Your campus community is one sign-in away.</p>
      {firebaseConfigured ? <><button className="google-button" onClick={() => void googleLogin()} disabled={busy}><span className="google-g">G</span>{busy ? 'Connecting to Google…' : 'Continue with Google'}</button><div className="login-divider"><span>campus access required</span></div><p className="connected-mode-note">This build is connected to Firebase. Demo sign-in is off.</p></> : <div className="demo-callout"><div><CircleHelp size={16} /><strong>Demo mode</strong></div><p>Try both sides of the marketplace with a sample student account. No student identity is verified.</p><button className="button button-primary full-width" onClick={() => loginDemo('demo-aanya')}>Continue as Aanya · owner</button><button className="button button-outline full-width" onClick={() => loginDemo('demo-kabir')}>Continue as Kabir · renter</button></div>}
      <div className="login-foot"><ShieldCheck size={15} /><span>Access is limited to the configured campus community.</span></div>
    </section>
  </div>
}

export function Toast() {
  const { toastState } = useApp()
  if (!toastState) return null
  return <div role="status" className={`toast ${toastState.kind}`}><span className="toast-check">{toastState.kind === 'success' ? '✓' : '!'}</span>{toastState.message}</div>
}

export function SearchBar({ value = '', onChange, onSubmit, placeholder = 'What are you looking for?' }: { value?: string; onChange?: (value: string) => void; onSubmit?: (value: string) => void; placeholder?: string }) {
  const [localValue, setLocalValue] = useState(value)
  const current = onChange ? value : localValue
  return <form className="search-bar" onSubmit={event => { event.preventDefault(); onSubmit?.(current) }}><Search size={19} /><input value={current} onChange={event => { const next = event.target.value; setLocalValue(next); onChange?.(next) }} placeholder={placeholder} aria-label="Search listings" /><kbd>↵</kbd><button className="search-button" type="submit">Search</button></form>
}

export const SupportLink = () => <a className="support-link" href="mailto:hello@rento.example"><Camera size={15} /> Report a listing or get help</a>
