import { Link } from 'react-router-dom'
import { EXERCISES } from '../exercises/library'

const STEPS = [
  { title: 'Choose your exercise', desc: 'Pick from a small library of common movements.' },
  { title: 'Position your camera', desc: "We'll show you exactly how to frame your body for accurate tracking." },
  { title: 'AI detects your body movement', desc: 'Pose detection runs locally in your browser, in real time.' },
  { title: 'Perform the exercise', desc: 'Follow along with live skeleton tracking and rep counting.' },
  { title: 'Get real-time corrections', desc: 'Instant visual, text, and optional voice feedback on your form.' },
  { title: 'Track your progress', desc: 'See trends in form score, reps, and consistency over time.' },
]

const FEATURES = [
  { title: 'Real-time pose tracking', desc: 'Tracks shoulders, elbows, wrists, hips, knees and ankles using on-device computer vision.' },
  { title: 'Automatic rep counting', desc: 'A state-machine engine counts full, controlled repetitions — not jittery false counts.' },
  { title: 'Transparent form scoring', desc: 'Range of motion, alignment, control and stability combine into one explainable score.' },
  { title: 'Voice + visual feedback', desc: 'Get corrections as they happen, on-screen and optionally spoken aloud.' },
]

export default function Landing() {
  return (
    <div>
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-6 pb-16 pt-16 sm:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <span className="badge mb-4">AI-Powered Physiotherapy</span>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-ink-900 sm:text-5xl lg:text-6xl">
              Recover Smarter.<br />Move Better.<br /><span className="text-brand-600">With AI.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-ink-500">
              Real-time AI-powered physiotherapy guidance using nothing more than your camera.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link to="/register" className="btn-primary px-6 py-3 text-base">Start Free</Link>
              <Link to="/exercises" className="btn-secondary px-6 py-3 text-base">Explore Exercises</Link>
            </div>
            <p className="mt-6 text-xs text-ink-500">
              No wearables. No sensors. Just your existing laptop or phone camera.
            </p>
          </div>
          <div className="card flex aspect-video items-center justify-center bg-gradient-to-br from-brand-50 to-white text-6xl" aria-hidden="true">
            🧍‍♂️📷🦴
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-ink-900/[0.02] py-16">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="mb-10 text-center text-3xl font-extrabold text-ink-900">How It Works</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="card">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                  {i + 1}
                </div>
                <h3 className="font-semibold text-ink-900">{s.title}</h3>
                <p className="mt-1 text-sm text-ink-500">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Features */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <h2 className="mb-10 text-center text-3xl font-extrabold text-ink-900">AI Features</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="card">
              <h3 className="font-semibold text-ink-900">{f.title}</h3>
              <p className="mt-1 text-sm text-ink-500">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Exercise Library preview */}
      <section className="bg-ink-900/[0.02] py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mb-10 flex items-end justify-between">
            <h2 className="text-3xl font-extrabold text-ink-900">Exercise Library</h2>
            <Link to="/exercises" className="text-sm font-semibold text-brand-700">View all →</Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {EXERCISES.slice(0, 3).map((ex) => (
              <div key={ex.id} className="card">
                <div className="mb-3 flex h-24 items-center justify-center rounded-lg bg-brand-50 text-4xl">
                  {ex.imageEmoji}
                </div>
                <h3 className="font-bold text-ink-900">{ex.name}</h3>
                <p className="mt-1 text-sm text-ink-500">{ex.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Physio AI */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <h2 className="mb-10 text-center text-3xl font-extrabold text-ink-900">Why Physio AI</h2>
        <div className="grid gap-6 sm:grid-cols-3">
          <div className="card"><h3 className="font-semibold">Accessible</h3><p className="mt-1 text-sm text-ink-500">No expensive sensors or wearables — just the camera you already have.</p></div>
          <div className="card"><h3 className="font-semibold">Private by design</h3><p className="mt-1 text-sm text-ink-500">Pose analysis runs on your device. Video is never uploaded or stored.</p></div>
          <div className="card"><h3 className="font-semibold">Built to guide, not diagnose</h3><p className="mt-1 text-sm text-ink-500">Movement feedback and progress tracking. It does not replace professional care.</p></div>
        </div>
      </section>

      {/* Safety */}
      <section className="mx-auto max-w-4xl px-6 pb-16">
        <div className="card border-amber-200 bg-amber-50">
          <h3 className="font-semibold text-amber-900">Safety & Disclaimer</h3>
          <p className="mt-2 text-sm text-amber-900/80">
            Physio AI provides exercise guidance and movement feedback. It is not a substitute for
            professional medical or physiotherapy advice. Always consult a qualified physiotherapist
            or healthcare professional for diagnosis and personalized medical advice. The exercises and thresholds have
            not been reviewed by a physiotherapist. Stop immediately if you experience pain.
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-brand-600 py-16 text-center text-white">
        <h2 className="text-3xl font-extrabold">Ready to move better?</h2>
        <p className="mt-2 text-brand-50">Start your first AI-guided session in under a minute.</p>
        <Link to="/register" className="mt-6 inline-flex rounded-xl bg-white px-6 py-3 text-base font-semibold text-brand-700 hover:bg-brand-50">
          Start Free
        </Link>
      </section>
    </div>
  )
}
