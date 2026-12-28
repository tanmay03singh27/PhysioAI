import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="border-t border-ink-900/5 bg-ink-900 text-white">
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="mb-3 flex items-center gap-2 text-lg font-extrabold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-white">P</span>
              Physio AI
            </div>
            <p className="text-sm text-white/70">
              Real-time AI-powered physiotherapy guidance using nothing more than your camera.
            </p>
          </div>
          <nav aria-label="Footer">
            <h2 className="mb-3 text-sm font-semibold text-white/80">Product</h2>
            <ul className="space-y-2 text-sm text-white/70">
              <li><Link to="/exercises" className="hover:text-white">Exercise Library</Link></li>
              <li><Link to="/dashboard" className="hover:text-white">Dashboard</Link></li>
              <li><Link to="/plan" className="hover:text-white">Your Plans</Link></li>
            </ul>
          </nav>
          <div>
            <h2 className="mb-3 text-sm font-semibold text-white/80">Safety</h2>
            <p className="text-sm text-white/70">
              Physio AI provides exercise guidance and movement feedback. It is not a substitute for
              professional medical or physiotherapy advice. Always consult a qualified physiotherapist
              or healthcare professional for diagnosis and personalized care.
            </p>
          </div>
        </div>
        <div className="mt-10 border-t border-white/10 pt-6 text-xs text-white/70">
          Physio AI is a student portfolio project.
        </div>
      </div>
    </footer>
  )
}
