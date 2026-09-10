import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  return (
    <header className="sticky top-0 z-40 border-b border-ink-900/5 bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-2 text-lg font-extrabold text-ink-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">P</span>
          Physio AI
        </Link>
        <nav className="hidden items-center gap-8 text-sm font-medium text-ink-700 md:flex">
          <Link to="/exercises" className="hover:text-brand-700">Exercise Library</Link>
          <Link to="/dashboard" className="hover:text-brand-700">Dashboard</Link>
          <Link to="/plan" className="hover:text-brand-700">Your Plan</Link>
          <Link to="/chat" className="hover:text-brand-700">AI Assistant</Link>
        </nav>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden text-sm text-ink-500 sm:inline">Hi, {user.name.split(' ')[0]}</span>
              <button
                onClick={() => {
                  logout()
                  navigate('/')
                }}
                className="btn-secondary"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary">Log in</Link>
              <Link to="/register" className="btn-primary">Start Free</Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
