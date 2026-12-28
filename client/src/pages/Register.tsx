import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/authContextValue'
import { DEMO_MODE, getApiErrorMessage } from '../services/api'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [age, setAge] = useState(30)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await register(name, email, password, age, notes || undefined)
      navigate('/dashboard')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not create your account. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-6 py-16">
      <h1 className="text-2xl font-extrabold text-ink-900">Create your account</h1>
      <p className="mt-1 text-sm text-ink-500">Save your sessions and follow your progress.</p>
      {DEMO_MODE && (
        <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">
          Demo mode: no backend configured — this creates a local demo session only.
        </p>
      )}
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <label className="block text-sm font-medium text-ink-700">
          Full name
          <input required maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)}
            className="field" />
        </label>
        <label className="block text-sm font-medium text-ink-700">
          Email
          <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
            className="field" />
        </label>
        <label className="block text-sm font-medium text-ink-700">
          Age
          <input required type="number" min={12} max={120} value={age} onChange={(e) => setAge(Number(e.target.value))}
            className="field" />
        </label>
        <label className="block text-sm font-medium text-ink-700">
          Physical or recovery notes (optional)
          <textarea maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
            className="field" />
        </label>
        <label className="block text-sm font-medium text-ink-700">
          Password
          <input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)}
            className="field" />
        </label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-500">
        Already have an account? <Link to="/login" className="font-semibold text-brand-700">Log in</Link>
      </p>
    </div>
  )
}
