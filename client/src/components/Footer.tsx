export default function Footer() {
  return (
    <footer className="border-t border-ink-900/5 bg-ink-900 text-white">
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <div className="mb-3 flex items-center gap-2 text-lg font-extrabold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-white">P</span>
              Physio AI
            </div>
            <p className="text-sm text-white/60">
              Real-time AI-powered physiotherapy guidance using nothing more than your camera.
            </p>
          </div>
          <div>
            <h4 className="mb-3 text-sm font-semibold text-white/80">Product</h4>
            <ul className="space-y-2 text-sm text-white/60">
              <li>Exercise Library</li>
              <li>Dashboard</li>
              <li>Personalized Plans</li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-sm font-semibold text-white/80">Company</h4>
            <ul className="space-y-2 text-sm text-white/60">
              <li>About</li>
              <li>Privacy</li>
              <li>Contact</li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-sm font-semibold text-white/80">Safety</h4>
            <p className="text-sm text-white/60">
              Physio AI provides exercise guidance and movement feedback. It is not a substitute for
              professional medical or physiotherapy advice. Always consult a qualified physiotherapist
              or healthcare professional for diagnosis and personalized care.
            </p>
          </div>
        </div>
        <div className="mt-10 border-t border-white/10 pt-6 text-xs text-white/40">
          © {new Date().getFullYear()} Physio AI. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
