import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/authContextValue'

const LINKS = [
  { to: '/exercises', label: 'Exercise Library' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/history', label: 'History' },
  { to: '/plan', label: 'Your Plans' },
  { to: '/chat', label: 'AI Assistant' },
]

const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'text-brand-700' : 'hover:text-brand-700')

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => setMenuOpen(false), [pathname])

  return (
    <header
      className="sticky top-0 z-40 border-b border-ink-900/5 bg-white/90 backdrop-blur"
      onKeyDown={(event) => { if (event.key === 'Escape') setMenuOpen(false) }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <Link to="/" className="flex items-center gap-2 whitespace-nowrap text-lg font-extrabold text-ink-900">
          <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">P</span>
          Physio AI
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-6 text-sm font-medium text-ink-700 lg:flex">
          {LINKS.map((link) => <NavLink key={link.to} to={link.to} className={linkClass}>{link.label}</NavLink>)}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <span className="hidden text-sm text-ink-500 sm:inline">Hi, {user.name.split(' ')[0]}</span>
              <button type="button" onClick={() => { logout(); navigate('/') }} className="btn-secondary px-3 sm:px-5">Log out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary px-3 sm:px-5">Log in</Link>
              <Link to="/register" className="btn-primary hidden sm:inline-flex">Start Free</Link>
            </>
          )}
          <button
            type="button"
            className="btn-secondary px-3 lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span aria-hidden="true">{menuOpen ? '✕' : '☰'}</span>
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav id="mobile-menu" aria-label="Main" className="border-t border-ink-900/5 px-4 py-2 text-base font-medium text-ink-700 lg:hidden">
          {[...LINKS, ...(user ? [] : [{ to: '/register', label: 'Create an account' }])].map((link) => (
            <NavLink key={link.to} to={link.to} className={(state) => `block py-3 ${linkClass(state)}`}>{link.label}</NavLink>
          ))}
        </nav>
      )}
    </header>
  )
}
